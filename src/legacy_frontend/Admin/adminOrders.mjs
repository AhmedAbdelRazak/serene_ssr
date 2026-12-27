// Legacy Square orders use a nested status, Stripe and PayPal store it at the root.
export function paymentLabel(order) {
	const recorded = String(order.paymentStatus || "").trim();
	const processor = String(
		order.paymentDetails?.payment?.status || order.paymentDetails?.status || ""
	).trim();
	if (/refunded|reversed|disputed|chargeback/i.test(recorded)) return recorded;
	if (/^(completed|succeeded|paid)$/i.test(processor)) return "Paid";
	if (processor) return processor;
	return recorded || "Unknown";
}

export async function readOrderResponse(response, { search = false, orderId } = {}) {
	if (response.status === 401 || response.status === 403) {
		throw new Error("Order access denied. Sign in again with your admin account.");
	}
	const data = await response.json().catch(() => null);
	if (search && response.status === 404 && data?.message === "No orders found matching the query.") {
		return [];
	}
	if (response.status === 409) {
		throw new Error("This order has changed. Refresh the list before editing it again.");
	}
	if (data?.code === "CANCELLED_CHECK_STOCK") {
		throw new Error("Order cancelled. Check inventory manually before relisting.");
	}
	if (!response.ok || !data || data.error ||
		(orderId ? data._id !== orderId : !Array.isArray(search ? data : data.orders))) {
		throw new Error(orderId
			? "Could not confirm this change. Refresh the order before trying again."
			: "Could not load orders. Please try again.");
	}
	if (orderId && response.headers.get("X-Order-Notification") === "failed") {
		return { ...data, notificationFailed: true };
	}
	return data;
}

export function orderTotals(result) {
	const { orders } = result;
	return {
		totalOrders: result.totalRecords ?? orders.length,
		totalAmount: result.totalAmount ?? orders.reduce(
			(sum, order) => sum + Number(order.totalAmountAfterDiscount ?? order.totalAmount ?? 0), 0
		),
		totalQuantity: result.totalQuantity ?? orders.reduce(
			(sum, order) => sum + Number(order.totalOrderQty ?? 0), 0
		),
	};
}
