"use client";

import { GOOGLE_ANALYTICS_ID } from "./config";
import { canSendAnalytics, canSendMarketing, getTrackingPageContext } from "./tracking-consent";
import { prepareTrackingQueues } from "./tracking-client";

const META_EVENTS = {
	view_item: "ViewContent",
	add_to_cart: "AddToCart",
	add_to_wishlist: "AddToWishlist",
	begin_checkout: "InitiateCheckout",
	add_payment_info: "AddPaymentInfo",
	purchase: "Purchase",
};

function commerceValue(value) {
	const number = Number(value);
	return Number.isFinite(number) && number >= 0 ? Math.round(number * 100) / 100 : 0;
}

function eventKey(name) {
	return globalThis.crypto?.randomUUID?.() || `${name}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function trackCommerceEvent({ name, items = [], value, analyticsValue, currency = "USD", eventId, channels, ...parameters } = {}) {
	if (typeof window === "undefined" || !/^[a-z][a-z0-9_]{1,39}$/.test(name || "")) return "";
	const ready = prepareTrackingQueues();
	const analytics = ready.analytics && channels?.analytics !== false;
	const marketing = ready.marketing && channels?.marketing !== false;
	if (!analytics && !marketing) return "";

	const id = eventId || eventKey(name);
	const validItems = Array.isArray(items) ? items.filter((item) => item?.item_id) : [];
	const total = commerceValue(value ?? validItems.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0));
	const page = getTrackingPageContext();
	if (analytics && typeof window.gtag === "function") {
		try {
			window.gtag("event", name, {
				...parameters,
				...page,
				currency,
				value: analyticsValue == null ? total : commerceValue(analyticsValue),
				...(validItems.length > 0 ? { items: validItems } : {}),
			});
		} catch {
			// Analytics availability does not control the shopping flow.
		}
	}

	const eventName = Object.hasOwn(META_EVENTS, name) ? META_EVENTS[name] : "";
	if (!marketing || !eventName || !validItems.length) return id;
	const contents = validItems.map((item) => ({
		id: item.item_id,
		quantity: Number(item.quantity) || 1,
		...(item.price != null && { item_price: commerceValue(item.price) }),
	}));
	const customData = {
		content_type: "product",
		content_ids: contents.map((item) => item.id),
		contents,
		num_items: contents.reduce((sum, item) => sum + item.quantity, 0),
		currency,
		value: total,
	};
	if (typeof window.fbq === "function") {
		try {
			window.fbq("track", eventName, customData, { eventID: id });
		} catch {
			// A browser tag failure still allows the consented server event.
		}
	}
	if (eventName !== "Purchase" && process.env.META_RELAY_READY === "true") {
		// The production proxy sends /api/* directly to the store backend.
		void fetch("/storefront-events/conversion", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ eventName, eventId: id, sourcePath: page.page_path, currency, value: total, contents }),
			keepalive: true,
			credentials: "same-origin",
			cache: "no-store",
		}).catch(() => {});
	}
	return id;
}

function readCookie(name) {
	return document.cookie.split(/;\s*/).find((cookie) => cookie.startsWith(`${name}=`))?.slice(name.length + 1) || "";
}

function getAnalyticsIdentifiers() {
	return new Promise((resolve) => {
		if (!GOOGLE_ANALYTICS_ID || typeof window.gtag !== "function") return resolve({});
		const values = {};
		let pending = 2;
		const timeout = window.setTimeout(() => resolve({ ...values }), 125);
		for (const [field, key] of [["client_id", "gaClientId"], ["session_id", "gaSessionId"]]) {
			window.gtag("get", GOOGLE_ANALYTICS_ID, field, (value) => {
				if (value) values[key] = value;
				if (--pending === 0) {
					window.clearTimeout(timeout);
					resolve(values);
				}
			});
		}
	});
}

export async function readCheckoutTracking() {
	if (typeof window === "undefined") return undefined;
	try {
		const analyticsAllowed = canSendAnalytics();
		const marketingAllowed = canSendMarketing();
		if (!analyticsAllowed && !marketingAllowed) return undefined;
		const identifiers = analyticsAllowed ? await getAnalyticsIdentifiers() : {};
		const analytics = analyticsAllowed && canSendAnalytics();
		const marketing = marketingAllowed && canSendMarketing();
		if (!analytics && !marketing) return undefined;
		return {
			analyticsConsent: analytics,
			adsConsent: marketing,
			...(analytics ? identifiers : {}),
			...(marketing ? { fbp: readCookie("_fbp"), fbc: readCookie("_fbc") } : {}),
			eventSourceUrl: getTrackingPageContext().page_location,
		};
	} catch {
		return undefined;
	}
}
