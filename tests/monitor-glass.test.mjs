import test from "node:test";
import assert from "node:assert/strict";
import { monitorGlass, parseOptions } from "../scripts/monitor-glass.mjs";

const groups = ["vases", "wind-chimes", "gazing-balls", "vases", "bowls"];
const ids = groups.map((_, i) => String(i + 1).repeat(24));
const links = ids.map((id, i) => "/single-product/glass-" + groups[i] + "/home-decor/" + id);
const schema = (data) => '<script type="application/ld+json">' + JSON.stringify(data) + '</script>';
const feed = "<rss><channel>" + ids.map((id, i) =>
	"<item><g:id>" + id + "</g:id><g:custom_label_2>glass</g:custom_label_2>" +
	"<g:custom_label_1>" + groups[i] + "</g:custom_label_1><title>Glass piece</title>" +
	"<link>" + links[i] + "</link><g:availability>in_stock</g:availability>" +
	"<g:price>29.99 USD</g:price><g:sale_price>24.99 USD</g:sale_price>" +
	"<g:image_link>https://serenejannat.com/assets/photo.jpg</g:image_link></item>",
).join("") + "<item><g:id>pod-item</g:id><g:custom_label_2>print-on-demand</g:custom_label_2></item></channel></rss>";

function mockStore(mutate = (text) => text) {
	return async (url, options) => {
		const { pathname, origin, searchParams } = new URL(url);
		assert.equal(options.method, "GET");
		assert.equal(options.redirect, "error");
		assert.equal(origin, "https://serenejannat.com");
		let text;
		if (pathname === "/merchant-center-feed.xml") {
			text = feed;
		} else if (pathname === "/glass") {
			const type = searchParams.get("type");
			const items = links.filter((url, i) => !type || groups[i] === type);
			text = schema({ "@type": "ItemList", itemListElement: items.map((url) => ({ url })) }) +
				items.map((url) => '<a href="' + url + '">Glass</a>').join("");
		} else if (links.includes(pathname)) {
			text = schema({ "@type": "Product", offers: {
				url: pathname, price: "24.99", priceCurrency: "USD", availability: "https://schema.org/InStock",
			} }) + "<button><!-- -->Add to Cart</button>";
		} else throw Error("Unexpected path");
		return new Response(mutate(text, pathname));
	};
}

test("checks the collections and rotating samples, with explicit item coverage", async () => {
	const report = await monitorGlass({ ids: [ids[4]] }, mockStore(), 0);
	assert.equal(report.ok, true);
	assert.equal(report.offers, 6);
	assert.equal(report.glass, 5);
	assert.deepEqual(report.checkedProducts, [ids[4], ids[0], ids[1], ids[2]]);
	const nextHour = await monitorGlass({}, mockStore(), 3600000);
	assert.equal(nextHour.checkedProducts[0], ids[3]);
});

test("alerts on stock, POD leaks, invalid destinations and missing campaign inventory", async () => {
	const report = await monitorGlass({ ids: [ids[0]] }, mockStore((text) => text
		.replace("in_stock", "out_of_stock")
		.replace("print-on-demand", "glass")
		.replace(links[4], "https://other.example" + links[4])), 0);
	assert.equal(report.ok, false);
	assert.ok(report.issues.some((i) => i.code === "sold_out_glass_label"));
	assert.equal(report.issues.filter((i) => i.code === "non_glass_or_invalid_link").length, 2);
	assert.ok(report.issues.some((i) => i.code === "campaign_item_unavailable"));
	assert.ok(report.issues.some((i) => i.code === "collection_item_mismatch"));
});

test("alerts on broken collections, missing cart buttons and sale price discrepancies", async () => {
	const report = await monitorGlass({}, mockStore((text) => text
		.replace("ItemList", "BrokenList")
		.replace('"price":"24.99"', '"price":"29.99"')
		.replace("Add to Cart", "Out of stock")), 0);
	assert.equal(report.ok, false);
	for (const code of ["collection_count_mismatch", "pdp_unavailable", "pdp_price_mismatch"]) {
		assert.ok(report.issues.some((i) => i.code === code));
	}
});

test("diagnostics are bounded and never include response bodies or raw errors", async () => {
	const timeout = await monitorGlass({}, async () => { throw Error("sensitive error"); });
	assert.equal(timeout.ok, false);
	assert.doesNotMatch(JSON.stringify(timeout), /sensitive/);
	const invalid = await monitorGlass({}, async () => new Response(
		"<item><g:id>sensitive</g:id><g:custom_label_2>glass</g:custom_label_2></item>".repeat(200),
	));
	assert.equal(invalid.issues.length, 12);
	assert.ok(invalid.issueCount > 12);
	assert.doesNotMatch(JSON.stringify(invalid), /sensitive/);
});

test("validates CLI options before making any requests", () => {
	assert.deepEqual(parseOptions(["--base-url", "http://127.0.0.1:3100", "--ids", ids[1], "--sample", "2"]),
		{ baseUrl: "http://127.0.0.1:3100", ids: [ids[1]], sample: 2 });
	assert.throws(() => parseOptions(["--ids", "bad"]));
	assert.throws(() => parseOptions(["--sample", "0"]));
	assert.throws(() => parseOptions(["--base-url", "https://user@example.org"]));
});
