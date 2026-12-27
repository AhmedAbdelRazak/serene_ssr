export const TRACKING_CONSENT_COOKIE = "serene_tracking";
export const TRACKING_CONSENT_EVENT = "serene-tracking-consent";
const TRACKING_PREFERENCES_EVENT = "serene-tracking-preferences";
let preferencesRequested = false;

const TRACKING_CHOICES = new Set(["none", "analytics", "marketing", "all"]);
const PRIVATE_ROUTES = [
	"/admin", "/seller", "/dashboard", "/signin", "/signup", "/sellingagent",
	"/payment-link", "/forgot", "/reset", "/order-taker", "/operations",
];
const MARKETING_QUERY_KEYS = new Set([
	"occasion", "size", "color", "scent", "page", "category", "categoryslug",
	"view", "style", "variant", "variantid", "offers", "shipping",
	"utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
	"gclid", "fbclid", "msclkid",
]);
const CAMPAIGN_PARAMETERS = {
	utm_id: "campaign_id",
	utm_source: "campaign_source",
	utm_medium: "campaign_medium",
	utm_campaign: "campaign_name",
	utm_content: "campaign_content",
	utm_term: "campaign_term",
};
const GOOGLE_CLICK_KEYS = ["gclid", "gbraid", "wbraid"];
const GOOGLE_AD_KEYS = new Set([...GOOGLE_CLICK_KEYS, "gad_source", "gad_campaignid", "gclsrc"]);

export function parseTrackingConsent(value, { globalPrivacyControl = false } = {}) {
	return {
		analytics: value === "analytics" || value === "all",
		marketing: !globalPrivacyControl && (value === "marketing" || value === "all"),
	};
}

export function hasGlobalPrivacyControl() {
	return typeof navigator !== "undefined" && navigator.globalPrivacyControl === true;
}

export function getStoredTrackingConsent() {
	if (typeof document === "undefined") return null;
	try {
		const prefix = TRACKING_CONSENT_COOKIE + "=";
		const field = document.cookie.split(";").map((part) => part.trim())
			.find((part) => part.startsWith(prefix));
		const value = field?.slice(prefix.length);
		return TRACKING_CHOICES.has(value) ? value : null;
	} catch {
		return null;
	}
}

export function getTrackingConsent() {
	return parseTrackingConsent(getStoredTrackingConsent(), {
		globalPrivacyControl: hasGlobalPrivacyControl(),
	});
}

export function setTrackingConsent({ analytics = false, marketing = false } = {}) {
	if (typeof window === "undefined") return;
	const permittedMarketing = marketing && !hasGlobalPrivacyControl();
	const value = analytics ? (permittedMarketing ? "all" : "analytics") :
		permittedMarketing ? "marketing" : "none";
	const secure = window.location.protocol === "https:" ? "; Secure" : "";
	document.cookie = `${TRACKING_CONSENT_COOKIE}=${value}; Path=/; Max-Age=15552000; SameSite=Lax${secure}`;
	window.dispatchEvent(new Event(TRACKING_CONSENT_EVENT));
}

export function subscribeTrackingConsent(onChange) {
	window.addEventListener(TRACKING_CONSENT_EVENT, onChange);
	window.addEventListener("focus", onChange);
	window.addEventListener("hashchange", onChange);
	document.addEventListener("visibilitychange", onChange);
	return () => {
		window.removeEventListener(TRACKING_CONSENT_EVENT, onChange);
		window.removeEventListener("focus", onChange);
		window.removeEventListener("hashchange", onChange);
		document.removeEventListener("visibilitychange", onChange);
	};
}

export function openTrackingPreferences() {
	if (typeof window !== "undefined") {
		preferencesRequested = true;
		window.dispatchEvent(new Event(TRACKING_PREFERENCES_EVENT));
	}
}

export function subscribeTrackingPreferences(onOpen) {
	const open = () => {
		preferencesRequested = false;
		onOpen();
	};
	window.addEventListener(TRACKING_PREFERENCES_EVENT, open);
	if (preferencesRequested) open();
	return () => window.removeEventListener(TRACKING_PREFERENCES_EVENT, open);
}

export function isTrackingPagePath(pathname) {
	const path = String(pathname || "").toLowerCase();
	return path.startsWith("/") && !PRIVATE_ROUTES.some(
		(prefix) => path === prefix || path.startsWith(prefix + "/") || path.startsWith(prefix + "-"),
	);
}

function isSafeMarketingUrl(url) {
	return isTrackingPagePath(url.pathname) && [...url.searchParams.entries()].every(([key, value]) => {
		if (key === "step" && url.pathname === "/cart") return /^[123]$/.test(value);
		if (key === "type" && url.pathname === "/glass") {
			return /^(vases|bowls|wind-chimes|gazing-balls|birdhouses|decor|seasonal)$/.test(value);
		}
		return MARKETING_QUERY_KEYS.has(key.toLowerCase()) && !value.includes("@");
	});
}

export function canSendAnalytics() {
	return typeof window !== "undefined" &&
		isTrackingPagePath(window.location.pathname) && getTrackingConsent().analytics;
}

export function canSendMarketing() {
	if (typeof window === "undefined" || !getTrackingConsent().marketing) return false;
	try {
		const current = new URL(window.location.href);
		if (!isSafeMarketingUrl(current) || current.hash) return false;
		const referrer = document.referrer ? new URL(document.referrer) : null;
		return !referrer || (isSafeMarketingUrl(referrer) && !referrer.hash);
	} catch {
		return false;
	}
}

// Google gets a sanitized page URL, never the raw query or a Meta identifier.
// Require both choices for Ads measurement on the GA4 stream.
export function canMeasureGoogleAds() {
	if (!canSendAnalytics() || !getTrackingConsent().marketing) return false;
	try {
		const url = new URL(window.location.href);
		if (url.hash) return false;
		for (const key of GOOGLE_AD_KEYS) url.searchParams.delete(key);
		url.searchParams.delete("utm_id");
		return isSafeMarketingUrl(url);
	} catch {
		return false;
	}
}

export function getGooglePageContext() {
	const page = getTrackingPageContext();
	if (!canMeasureGoogleAds()) return page;
	const query = new URLSearchParams(window.location.search);
	const clicks = new URLSearchParams();
	for (const key of GOOGLE_CLICK_KEYS) {
		const values = query.getAll(key);
		if (values.length === 1 && /^[a-z0-9_-]{10,256}$/i.test(values[0])) {
			clicks.set(key, values[0]);
		}
	}
	if (clicks.size) page.page_location += "?" + clicks.toString();
	return page;
}

export function getTrackingPageContext() {
	if (typeof window === "undefined") return {};
	const { pathname, origin, search } = window.location;
	let referrer = "";
	try {
		const url = document.referrer && new URL(document.referrer);
		if (url && /^https?:$/.test(url.protocol)) referrer = url.origin;
	} catch {}
	const searchParams = new URLSearchParams(search);
	const campaign = {};
	for (const [query, field] of Object.entries(CAMPAIGN_PARAMETERS)) {
		const value = searchParams.get(query)?.trim() || "";
		if (/^[a-z0-9 _.-]{1,80}$/i.test(value) && !/\d{8,}/.test(value)) campaign[field] = value;
	}
	return { page_path: pathname, page_location: origin + pathname, page_referrer: referrer, ...campaign };
}
