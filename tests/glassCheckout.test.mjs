import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

// Load the storefront's extensionless imports in Node without a browser,
// real tag scripts, network requests or a Next build.
process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_MEASUREMENTID = "G-FIXTURE";
process.env.NEXT_PUBLIC_FACEBOOK_PIXEL_ID = "";
const hooks = registerHooks({
	resolve(specifier, context, next) {
		if (specifier === "@/lib/commerce-item") {
			return { shortCircuit: true, url: "data:text/javascript,export const buildCartCommerceItem=x=>x,buildOrderCommerceItem=x=>x" };
		}
		if (specifier.startsWith("@/lib/")) {
			return next(new URL("../src/" + specifier.slice(2) + ".js", import.meta.url).href, context);
		}
		if (specifier.startsWith("./") && !specifier.endsWith(".js")) return next(specifier + ".js", context);
		return next(specifier, context);
	},
});
const consent = await import("../src/lib/tracking-consent.js");
const client = await import("../src/lib/tracking-client.js");
const { trackPurchaseCompleted } = await import("../src/legacy_frontend/pages/Checkout/checkoutAnalytics.js");
const { getCheckoutShippingCost, isAvailableShippingOption } = await import("../src/lib/checkout-shipping.js");
const { default: reducer } = await import("../src/legacy_frontend/cart_reducer.js");
const actions = await import("../src/legacy_frontend/actions.js");
hooks.deregister();

function browser(choice, path = "/cart?step=3", gpc = false) {
	globalThis.window = { location: new URL(path, "https://serenejannat.com") };
	globalThis.document = { cookie: "serene_tracking=" + choice, referrer: "https://example.test/search?q=private" };
	Object.defineProperty(navigator, "globalPrivacyControl", { configurable: true, value: gpc });
}
function updates() {
	return window.dataLayer.filter((c) => c[0] === "consent" && c[1] === "update").map((c) => c[2]);
}

test("Google attribution requires both choices, respects GPC and strips private queries", () => {
	const path = "/single-product/vase/home/1?gclid=GClick_012-123&gad_source=1&utm_source=google&utm_medium=cpc";
	for (const choice of ["", "none", "marketing"]) {
		browser(choice, path);
		assert.equal(client.trackAnalyticsEvent("page_view"), false);
		assert.equal(window.dataLayer, undefined);
	}
	for (const [choice, gpc] of [["analytics", false], ["all", true]]) {
		browser(choice, path, gpc);
		client.trackAnalyticsEvent("page_view");
		assert.equal(updates()[0].ad_storage, "denied");
		assert.equal(updates()[0].ad_user_data, "denied");
		assert.equal(window.dataLayer.at(-1)[2].page_location, "https://serenejannat.com/single-product/vase/home/1");
	}
	browser("all", path);
	client.trackAnalyticsEvent("page_view");
	assert.equal(window.dataLayer[0][1], "default");
	assert.equal(window.dataLayer[0][2].ad_storage, "denied");
	assert.deepEqual(updates()[0], {
		analytics_storage: "granted", ad_storage: "granted", ad_user_data: "granted", ad_personalization: "denied",
	});
	const page = window.dataLayer.at(-1)[2];
	assert.equal(page.page_location, "https://serenejannat.com/single-product/vase/home/1?gclid=GClick_012-123");
	assert.equal(page.campaign_source, "google");
	assert.equal(page.page_referrer, "https://example.test");
	assert.equal(consent.getTrackingPageContext().page_location.includes("gclid"), false);
	document.cookie = "serene_tracking=analytics";
	client.trackAnalyticsEvent("view_item");
	assert.equal(updates().at(-1).ad_user_data, "denied");
	assert.equal(window.dataLayer.at(-1)[2].page_location.includes("?"), false);
	document.cookie = "serene_tracking=none";
	assert.equal(client.trackAnalyticsEvent("add_to_cart"), false);
	assert.equal(updates().at(-1).analytics_storage, "denied");
});

test("click identifiers are bounded and private pages never reach Google", () => {
	browser("all", "/glass?type=vases&gclid=Valid_012-345");
	assert.equal(consent.getGooglePageContext().page_location, "https://serenejannat.com/glass?gclid=Valid_012-345");
	browser("all", "/glass?type=unknown&gclid=Valid_012-345");
	assert.equal(consent.getGooglePageContext().page_location, "https://serenejannat.com/glass");
	for (const key of ["wbraid", "gbraid", "gclid"]) {
		browser("all", "/?gad_campaignid=123&" + key + "=Valid_012-345");
		assert.equal(consent.getGooglePageContext().page_location, "https://serenejannat.com/?" + key + "=Valid_012-345");
	}
	for (const query of [
		"gclid=sample%40example.com", "gclid=Valid_012-345&gclid=Duplicate_1",
		"gclid=Valid_012-345&name=Private", "gclid=Valid_012-345#private",
	]) {
		browser("all", "/?" + query);
		assert.equal(consent.getGooglePageContext().page_location, "https://serenejannat.com/");
	}
	browser("all", "/dashboard?gclid=Valid_012-345");
	assert.equal(client.trackAnalyticsEvent("purchase"), false);
	assert.equal(window.dataLayer, undefined);
});

test("paid checkout reports net merchandise once and defers to a configured GA4 server", async () => {
	browser("all");
	const purchase = {
		transactionId: "purchase-paypal-FIXTURE", eventId: "purchase-paypal-FIXTURE",
		currency: "USD", value: 35.99, analyticsValue: 25.99, shipping: 10,
		items: [{ item_id: "vase", quantity: 1, price: 25.99 }],
	};
	const completed = trackPurchaseCompleted(purchase);
	const event = window.dataLayer.at(-1);
	assert.equal(event[1], "purchase");
	assert.equal(event[2].value, 25.99);
	assert.equal(event[2].shipping, 10);
	assert.equal(event[2].transaction_id, purchase.transactionId);
	assert.deepEqual(event[2].items, purchase.items);
	event[2].event_callback();
	await completed;
	await trackPurchaseCompleted(purchase);
	await trackPurchaseCompleted({ ...purchase, transactionId: "server", eventId: "server", ga4Server: true });
	assert.equal(window.dataLayer.filter((c) => c[1] === "purchase").length, 1);
});

test("stock shipping, pickup eligibility and recalculated cart totals stay aligned", () => {
	const option = { _id: "ups", carrierName: "UPS", shippingPrice: 10, carrierStatus: true };
	const pickup = { ...option, carrierName: "Pickup", shippingPrice: 0 };
	const vase = { amount: 1, priceAfterDiscount: 25.99, storeId: "store" };
	const bowl = { amount: 1, priceAfterDiscount: 18.99, storeId: "store" };
	const print = { ...vase, isPrintifyProduct: true, name: "Mug", amount: 2 };
	assert.equal(getCheckoutShippingCost(option, [vase]), 10);
	assert.equal(getCheckoutShippingCost(option, [vase, bowl]), 13);
	assert.equal(getCheckoutShippingCost(option, [print]), 12);
	assert.equal(getCheckoutShippingCost(pickup, [vase, bowl]), 0);
	assert.equal(isAvailableShippingOption(pickup, [vase], "California", "Riverside"), true);
	assert.equal(isAvailableShippingOption(pickup, [vase], "California", "Fresno", "Riverside St"), false);
	assert.equal(isAvailableShippingOption(pickup, [vase], "Nevada", "Riverside"), false);
	assert.equal(isAvailableShippingOption(pickup, [vase, print], "California", "Riverside"), false);
	assert.equal(isAvailableShippingOption({ ...option, carrierStatus: false }, [vase]), false);
	const totals = reducer({ cart: [vase], shipmentChosen: option }, { type: actions.COUNT_CART_TOTALS });
	assert.equal(totals.total_amount, 35.99);
	assert.deepEqual(reducer(totals, { type: actions.CLEAR_CART }).shipmentChosen, {});
});
