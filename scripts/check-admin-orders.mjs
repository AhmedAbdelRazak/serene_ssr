// Run after building and starting the local storefront, e.g.
// node scripts/check-admin-orders.mjs 3419
// Uses the existing backend Puppeteer dependency. All API calls are mocked.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(new URL("../../serene_backend/package.json", import.meta.url));
const puppeteer = require("puppeteer");
const port = Number(process.argv[2] || 3000);
assert(Number.isInteger(port) && port > 0 && port <= 65535);
const origin = `http://127.0.0.1:${port}`;
const route = readFileSync(new URL("../src/legacy_frontend/auth/AdminRoute.js", import.meta.url), "utf8");
const ownerId = route.match(/user\._id !== "([a-f0-9]{24})"/)?.[1];
assert(ownerId, "Update the synthetic owner fixture if the admin route changes.");

const order = {
	_id: "fixture",
	status: "In Process",
	invoiceNumber: "TEST-INVOICE",
	customerDetails: { name: "Demo Shopper", city: "Sample City" },
	productsNoVariable: [{ name: "Glass vase", ordered_quantity: 1, price: 29.99 }],
	paymentDetails: { status: "COMPLETED" },
	chosenShippingOption: { shippingPrice: 10 },
	totalAmount: 39.99,
	totalAmountAfterDiscount: 37.99,
	totalOrderQty: 1,
	createdAt: "2026-12-27T11:22:00Z",
};

async function check(browser, mode) {
	const context = await browser.createBrowserContext();
	const page = await context.newPage();
	const errors = [];
	const calls = [];
	page.setDefaultTimeout(12000);
	page.on("pageerror", (error) => errors.push(error.message));
	await page.setViewport(mode === "mobile"
		? { width: 390, height: 844, isMobile: true, hasTouch: true }
		: { width: 1440, height: 900 });
	if (mode !== "guest") {
		await page.evaluateOnNewDocument((_id) => {
			localStorage.setItem("jwt", JSON.stringify({ user: { _id, role: 1 }, token: "test-only" }));
		}, ownerId);
	}
	await page.setRequestInterception(true);
	page.on("request", (request) => {
		const url = new URL(request.url());
		const path = url.pathname;
		if (url.origin !== origin) return request.abort();
		if (request.method() === "GET" &&
			(path === "/admin" || path === "/signin" || path.startsWith("/_next/static/"))) {
			return request.continue();
		}
		if (!path.startsWith("/api/")) return request.abort();
		const json = (body, status = 200) => request.respond({
			status, contentType: "application/json", body: JSON.stringify(body),
		});
		if (path.startsWith("/api/list-of-orders-aggregated/")) {
			calls.push("list");
			return json({ orders: [order], totalRecords: 1, totalAmount: 37.99, totalQuantity: 1 });
		}
		if (path.startsWith("/api/single-order/")) {
			const shouldFail = !calls.includes("update");
			calls.push("update");
			if (shouldFail) return json({ error: "Test failure" }, 500);
			return json({ ...order, ...JSON.parse(request.postData()) });
		}
		if (path.startsWith("/api/search-for-order/")) {
			calls.push("search");
			return json(Array.from({ length: 31 }, (_, index) => ({
				...order,
				_id: `match-${index}`,
				invoiceNumber: `MATCH-${String(index).padStart(2, "0")}`,
			})));
		}
		return json([]);
	});

	const textVisible = (text) => page.waitForFunction(
		(value) => document.body.innerText.includes(value), {}, text
	);
	const clickText = async (selector, text) => {
		const target = await page.waitForFunction(
			(sel, value) => [...document.querySelectorAll(sel)].find((el) => el.innerText?.trim() === value),
			{}, selector, text
		);
		await target.evaluate((el) => el.click());
	};
	try {
		await page.goto(`${origin}/admin`, { waitUntil: "domcontentloaded" });
		if (mode === "guest") {
			await page.waitForFunction(() => location.pathname === "/signin" && document.querySelector('input[type="password"]'));
			assert.deepEqual(calls, []);
		} else {
			await textVisible("TEST-INVOICE");
			assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
			await clickText("tbody span", "Details");
			await page.waitForSelector(".ant-modal-content");
			assert(await page.$eval(".ant-modal-content", (modal) =>
				modal.innerText.includes("Paid") && modal.innerText.includes("37.99") &&
				modal.scrollWidth <= modal.offsetWidth));
			await page.evaluate(() => {
				const edit = document.querySelector('.ant-modal-content svg[style*="pointer"]');
				edit.dispatchEvent(new MouseEvent("click", { bubbles: true }));
			});
			const field = 'input[placeholder="Enter Tracking Number"]';
			await page.waitForSelector(field);
			await page.type(field, "TESTCODE");
			await clickText(".ant-modal-footer button", "Save");
			await textVisible("Could not confirm");
			await clickText(".ant-modal-footer button", "Save");
			await textVisible("Tracking number saved.");
			assert.equal(calls.filter((c) => c === "update").length, 2);
			await page.waitForFunction(() =>
				[...document.querySelectorAll(".ant-modal-wrap")].filter((el) => el.offsetWidth).length === 1);
			await page.click(".ant-modal-close");
			await page.waitForFunction(() => !document.querySelector(".ant-modal-content"));

			await clickText("[role=tab]", "Orders History");
			const search = 'input[placeholder="Search all orders"]';
			await page.waitForSelector(search);
			await page.type(search, "A+B#");
			await page.keyboard.press("Enter");
			await textVisible("MATCH-00");
			await page.evaluate(() => document.querySelector(".ant-tabs-tabpane-active .ant-pagination-item-2").click());
			await textVisible("MATCH-30");
			await clickText(".ant-tabs-tabpane-active tbody span", "Details");
			await page.waitForFunction(() => document.querySelector(".ant-modal-title")?.innerText.includes("MATCH-30"));
			await page.click(".ant-modal-close");
			await page.waitForFunction(() => !document.querySelector(".ant-modal-content"));
			await textVisible("MATCH-30");
			assert.equal(calls.filter((c) => c === "search").length, 1);
			await page.evaluate(() => window.history.back());
			await page.waitForFunction(() => document.querySelector(".ant-tabs-tab-active")?.innerText.includes("Orders In Progress"));
		}
		assert.deepEqual(errors, []);
		console.log(`Admin orders passed (${mode})`);
	} finally {
		await context.close();
	}
}

const browser = await puppeteer.launch({ headless: true, args: ["--disable-background-networking"] });
try {
	for (const mode of ["guest", "desktop", "mobile"]) await check(browser, mode);
} finally {
	await browser.close();
}
