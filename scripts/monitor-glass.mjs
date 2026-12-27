// Read-only storefront check. The scheduler can alert on a nonzero exit.
// node scripts/monitor-glass.mjs [--base-url https://serenejannat.com] [--sample 1] [--ids id1,id2]
import { pathToFileURL } from "node:url";

const STORE = "https://serenejannat.com";
const GROUPS = ["vases", "wind-chimes", "gazing-balls"];
const ID = /^[a-f0-9]{24}$/;
const PRODUCT = /^\/single-product\/[a-z0-9-]+\/[a-z0-9-]+\/([a-f0-9]{24})$/;

export function parseOptions(args) {
	const options = { baseUrl: STORE, ids: [], sample: 1 };
	for (let i = 0; i < args.length; i += 2) {
		const value = args[i + 1];
		if (!value) throw Error();
		switch (args[i]) {
			case "--base-url": {
				const url = new URL(value);
				const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
				if (url.username || url.password || url.pathname !== "/" || url.search || url.hash ||
					!(url.protocol === "https:" || (local && url.protocol === "http:"))) throw Error();
				options.baseUrl = url.origin;
				break;
			}
			case "--sample":
				if (!/^[1-5]$/.test(value)) throw Error();
				options.sample = Number(value);
				break;
			case "--ids":
				options.ids = [...new Set(value.split(","))];
				if (options.ids.length > 24 || !options.ids.every((id) => ID.test(id))) throw Error();
				break;
			default:
				throw Error();
		}
	}
	return options;
}

// Parse only the fixed XML and JSON-LD structures emitted by our own routes.
function tag(row, key) {
	const start = "<" + key + ">";
	const offset = row.indexOf(start);
	const end = row.indexOf("</" + key + ">", offset);
	return offset >= 0 && end > offset ? row.slice(offset + start.length, end).trim() : "";
}

function schema(html, type) {
	for (const block of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
		try {
			const data = JSON.parse(block[1]);
			if (data?.["@type"] === type) return data;
		} catch { /* Missing required schema is reported below. */ }
	}
}

function productPath(value, baseUrl) {
	try {
		const url = new URL(value, baseUrl);
		if (![baseUrl, STORE].includes(url.origin) || url.search || url.hash ||
			url.username || url.password || !PRODUCT.test(url.pathname)) return "";
		return url.pathname;
	} catch { return ""; }
}

export async function monitorGlass({ baseUrl = STORE, ids = [], sample = 1 } = {}, request = fetch, now = Date.now()) {
	const result = {
		ok: true, checkedAt: new Date(now).toISOString(), offers: 0, glass: 0,
		collections: {}, checkedProducts: [], issueCount: 0, issues: [],
	};
	function issue(code, target) {
		result.ok = false;
		result.issueCount++;
		if (result.issues.length < 12) result.issues.push({ code, target });
	}
	async function read(path, target) {
		try {
			const response = await request(baseUrl + path, {
				method: "GET", redirect: "error", signal: AbortSignal.timeout(15000),
				headers: { "User-Agent": "SereneJannat-CatalogMonitor/1.0" },
			});
			if (response.status !== 200) {
				issue("http_" + response.status, target);
				return "";
			}
			const text = await response.text();
			if (!text) issue("empty_response", target);
			return text;
		} catch {
			issue("request_failed", target);
			return "";
		}
	}

	const xml = await read("/merchant-center-feed.xml", "feed");
	if (!xml) return result;
	const glass = new Map();
	const allIds = new Set();
	for (const [row] of xml.matchAll(/<item>[\s\S]*?<\/item>/g)) {
		result.offers++;
		const id = tag(row, "g:id");
		if (!id || allIds.has(id)) issue("invalid_or_duplicate_id", "feed");
		allIds.add(id);
		if (!row.includes("<g:custom_label_2>glass</g:custom_label_2>")) continue;
		const target = ID.test(id) ? id : "feed";
		const path = productPath(tag(row, "link"), baseUrl);
		const type = tag(row, "g:custom_label_1");
		const price = tag(row, "g:sale_price") || tag(row, "g:price");
		if (!ID.test(id) || !path.endsWith("/" + id) || !/\bglass\b/i.test(tag(row, "title")) ||
			!type || (row.match(/<g:custom_label_2>/g) || []).length !== 1 ||
			tag(row, "g:custom_label_0") === "custom design" || row.includes("/pod-mockups/")) {
			issue("non_glass_or_invalid_link", target);
			continue;
		}
		if (tag(row, "g:availability") !== "in_stock") {
			issue("sold_out_glass_label", target);
			continue;
		}
		if (!/^\d+\.\d{2} USD$/.test(price) || !(parseFloat(price) > 0) || !tag(row, "g:image_link")) {
			issue("invalid_offer", target);
			continue;
		}
		glass.set(id, { path, type, price: parseFloat(price) });
	}
	result.glass = glass.size;
	if (!/<rss\b/.test(xml) || !/<\/channel>\s*<\/rss>\s*$/.test(xml) ||
		result.offers !== (xml.match(/<item>/g) || []).length || !glass.size) issue("invalid_feed", "feed");

	const selected = new Set();
	for (const id of ids) {
		if (glass.has(id)) selected.add(id);
		else issue("campaign_item_unavailable", id);
	}
	for (const group of ["all", ...GROUPS]) {
		const expected = [...glass.keys()].filter((id) => group === "all" || glass.get(id).type === group);
		if (!expected.length) issue("no_inventory", group);
		const html = await read(group === "all" ? "/glass" : "/glass?type=" + group, group);
		const entries = schema(html, "ItemList")?.itemListElement;
		const rows = Array.isArray(entries) ? entries : [];
		result.collections[group] = rows.length;
		const listed = new Set();
		for (const row of rows) {
			const path = productPath(row?.url, baseUrl);
			const id = path.split("/").at(-1);
			if (!expected.includes(id) || glass.get(id)?.path !== path || listed.has(id) ||
				!html.includes('href="' + path + '"')) {
				issue("collection_item_mismatch", group);
			}
			listed.add(id);
		}
		if (!rows.length || rows.length !== expected.length) issue("collection_count_mismatch", group);
		if (group !== "all") {
			for (let i = 0; i < Math.min(sample, expected.length); i++) {
				selected.add(expected[(Math.floor(now / 3600000) + i) % expected.length]);
			}
		}
	}

	for (const id of selected) {
		const item = glass.get(id);
		const html = await read(item.path, id);
		result.checkedProducts.push(id);
		if (!html) continue;
		const offer = schema(html, "Product")?.offers;
		if (!offer || productPath(offer.url, baseUrl) !== item.path ||
			offer.availability !== "https://schema.org/InStock" ||
			!/>[\s]*Add to Cart[\s]*</i.test(html)) issue("pdp_unavailable", id);
		if (offer && (offer.priceCurrency !== "USD" || Number(offer.price) !== item.price)) issue("pdp_price_mismatch", id);
	}
	return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	let options;
	try {
		options = parseOptions(process.argv.slice(2));
	} catch {
		console.log(JSON.stringify({ ok: false, error: "invalid_options" }));
		process.exitCode = 2;
	}
	if (options) {
		const report = await monitorGlass(options).catch(() => ({ ok: false, error: "monitor_failed" }));
		console.log(JSON.stringify(report));
		process.exitCode = report.ok ? 0 : 1;
	}
}
