import { buildCartCommerceItem, buildOrderCommerceItem } from "@/lib/commerce-item";
import { trackCommerceEvent } from "@/lib/commerce-tracking";
import { canSendAnalytics } from "@/lib/tracking-consent";

const reportedPurchases = new Set();

function cartItems(cart = []) {
	return cart.map(buildCartCommerceItem).filter(Boolean);
}

function orderItems(order) {
	return [...(order?.productsNoVariable || []), ...(order?.chosenProductQtyWithVariables || [])]
		.map(buildOrderCommerceItem).filter(Boolean);
}

export function trackCheckoutStepView({ step, cart = [], currency = "USD" }) {
	if (!cart.length) return "";
	return trackCommerceEvent({ name: "checkout_step_view", checkout_step: step, item_count: cart.length, currency });
}

export function trackCheckoutContactInfoSubmitted({ cart = [], currency = "USD" }) {
	return trackCommerceEvent({ name: "checkout_contact_info_submitted", item_count: cart.length, currency });
}

export function trackCheckoutShippingInfoAdded({ cart, currency = "USD", shippingTier = "" }) {
	return trackCommerceEvent({ name: "add_shipping_info", items: cartItems(cart), currency, shipping_tier: shippingTier });
}

export function trackCheckoutInitiated({ cart, currency = "USD", channels }) {
	const items = cartItems(cart);
	if (!items.length) return "";
	return trackCommerceEvent({ name: "begin_checkout", items, currency, channels });
}

export function trackPaymentInfoAdded({ order, eventId, currency = "USD", paymentType = "PayPal" }) {
	return trackCommerceEvent({ name: "add_payment_info", items: orderItems(order), eventId, currency, payment_type: paymentType });
}

export function trackPurchaseCompleted(purchase) {
	if (!purchase?.transactionId || !purchase.eventId || reportedPurchases.has(purchase.transactionId)) return;
	// Allow the tag to flush before checkout navigates away. Always finish if
	// a tracker is blocked, unavailable, or throws after a successful payment.
	return new Promise((resolve) => {
		const timer = setTimeout(resolve, 750);
		const finish = () => {
			clearTimeout(timer);
			resolve();
		};
		try {
			const analytics = !purchase.ga4Server && canSendAnalytics();
			const eventId = trackCommerceEvent({
				name: "purchase",
				items: purchase.items,
				currency: purchase.currency,
				value: purchase.value,
				analyticsValue: purchase.analyticsValue,
				shipping: purchase.shipping,
				tax: purchase.tax,
				transaction_id: purchase.transactionId,
				eventId: purchase.eventId,
				channels: { analytics },
				...(analytics && { event_callback: finish, event_timeout: 650 }),
			});
			if (eventId) reportedPurchases.add(purchase.transactionId);
			if (!eventId || !analytics) finish();
		} catch {
			finish();
		}
	});
}
