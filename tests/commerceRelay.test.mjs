import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

process.env.NEXT_PUBLIC_FACEBOOK_PIXEL_ID = "fixture";
process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_MEASUREMENTID = "";
const hooks = registerHooks({
	resolve(specifier, context, next) {
		if (specifier.startsWith("./") && !specifier.endsWith(".js")) return next(specifier + ".js", context);
		return next(specifier, context);
	},
});
const { trackCommerceEvent } = await import("../src/lib/commerce-tracking.js");
hooks.deregister();

test("marketing consent and a configured relay are both required for a server event", async (t) => {
	const send = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
	const event = { name: "add_to_cart", items: [{item_id: "test-product", price: 25, quantity: 1}] };
	globalThis.window = { location: new URL("https://example.test/cart") };
	globalThis.document = { cookie: "serene_tracking=all", referrer: "" };
	process.env.META_RELAY_READY = "false";
	trackCommerceEvent(event);
	assert.ok(window.fbq.queue.some(([action, name]) => action === "track" && name === "AddToCart"));
	assert.equal(send.mock.callCount(), 0);

	process.env.META_RELAY_READY = "true";
	document.cookie = "serene_tracking=none";
	trackCommerceEvent(event);
	assert.equal(send.mock.callCount(), 0);
	document.cookie = "serene_tracking=all";
	trackCommerceEvent({ ...event, name: "purchase" });
	assert.equal(send.mock.callCount(), 0);
	const id = trackCommerceEvent(event);
	assert.equal(send.mock.callCount(), 1);
	const [url, request] = send.mock.calls[0].arguments;
	assert.equal(url, "/storefront-events/conversion");
	assert.equal(JSON.parse(request.body).eventId, id);
});
