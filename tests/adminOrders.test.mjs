import assert from "node:assert/strict";
import test from "node:test";
import { orderTotals, paymentLabel, readOrderResponse } from "../src/legacy_frontend/Admin/adminOrders.mjs";

test("recognizes legacy and current completed payments separately from shipment state", () => {
	for (const paymentDetails of [
		{ payment: { status: "COMPLETED" } },
		{ status: "COMPLETED" },
		{ status: "succeeded" },
	]) {
		assert.equal(paymentLabel({ status: "In Process", paymentStatus: "In Process", paymentDetails }), "Paid");
	}
	assert.equal(paymentLabel({ paymentStatus: "Paid" }), "Paid");
	assert.equal(paymentLabel({ paymentStatus: "Refunded", paymentDetails: { status: "COMPLETED" } }), "Refunded");
	assert.equal(paymentLabel({ paymentDetails: { status: "PENDING" } }), "PENDING");
	assert.equal(paymentLabel({}), "Unknown");
});

test("list totals use the entire matching set and fall back to search rows", () => {
	const orders = [{ totalOrderQty: 2, totalAmountAfterDiscount: 0, totalAmount: 10 }];
	assert.deepEqual(orderTotals({ orders, totalAmount: 24.99, totalQuantity: 8, totalRecords: 3 }),
		{ totalAmount: 24.99, totalQuantity: 8, totalOrders: 3 });
	assert.deepEqual(orderTotals({ orders }), { totalAmount: 0, totalQuantity: 2, totalOrders: 1 });
});

test("order save requires a confirmed response for the intended order", async () => {
	const options = { orderId: "test-order" };
	for (const response of [
		Response.json({ error: "access denied" }, { status: 403 }),
		Response.json({ message: "Server error" }, { status: 500 }),
		Response.json({ _id: "another-order" }),
		new Response("<html>503</html>"),
	]) {
		await assert.rejects(readOrderResponse(response, options));
	}
	const saved = { _id: "test-order", status: "Shipped" };
	assert.deepEqual(await readOrderResponse(Response.json(saved), options), saved);
	const notificationFailed = Response.json(saved, { headers: { "X-Order-Notification": "failed" } });
	assert.equal((await readOrderResponse(notificationFailed, options)).notificationFailed, true);
	await assert.rejects(readOrderResponse(Response.json({ code: "CANCELLED_CHECK_STOCK" }, { status: 500 }), options), /inventory/);
});

test("an empty search is not an access error or a missing endpoint", async () => {
	const options = { search: true };
	assert.deepEqual(await readOrderResponse(
		Response.json({ message: "No orders found matching the query." }, { status: 404 }), options
	), []);
	await assert.rejects(readOrderResponse(new Response("Not found", { status: 404 }), options));
	await assert.rejects(readOrderResponse(Response.json({}, { status: 401 }), options), /Sign in/);
});
