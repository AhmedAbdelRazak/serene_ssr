import { formatPodGiftMessage } from "@/lib/pod-occasion-messages.mjs";
import {
	POD_DEFAULT_OCCASION,
	POD_OCCASIONS,
} from "@/lib/pod-occasions";

export { POD_DEFAULT_OCCASION, POD_OCCASIONS };

export const POD_DEFAULT_NAME = "";

const POD_OCCASION_ICONS = {
	Birthday: "\u{1F382}",
	Anniversary: "\u{1F49E}",
	Wedding: "\u{1F48D}",
	Graduation: "\u{1F393}",
	"Baby Shower": "\u{1F37C}",
	"Bridal Shower": "\u{1F470}",
	Housewarming: "\u{1F3E1}",
	"Mother's Day": "\u{1F339}",
	"Father's Day": "\u{1F9D4}",
	"Valentine's Day": "\u{2764}\u{FE0F}",
	Ramadan: "\u{1F319}",
	Eid: "\u{2728}",
	Christmas: "\u{1F384}",
	Thanksgiving: "\u{1F983}",
	Retirement: "\u{1F334}",
	"Get Well Soon": "\u{1F490}",
	"New Baby": "\u{1F476}",
	"Just Because": "\u{1F381}",
};

export const POD_OCCASION_OPTIONS = POD_OCCASIONS.map((value) => ({
	value,
	icon: POD_OCCASION_ICONS[value] || "",
}));

export const POD_PERSONALIZATION_STORAGE_KEY = "podPersonalizationPrefsV1";
export const POD_ONBOARDING_LAST_SHOWN_KEY = "podOnboardingLastShownAt";

const occasionLookup = new Map(
	POD_OCCASION_OPTIONS.flatMap((option) => {
		const value = option.value;
		const normalized = value.toLowerCase();
		const slug = value
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/(^-|-$)/g, "");
		return [
			[normalized, value],
			[slug, value],
		];
	})
);

function normalizeOccasion(value) {
	if (!value || typeof value !== "string") return POD_DEFAULT_OCCASION;
	const trimmed = safeDecodeQueryValue(value).trim();
	if (!trimmed) return POD_DEFAULT_OCCASION;
	const exact = occasionLookup.get(trimmed.toLowerCase());
	return exact || POD_DEFAULT_OCCASION;
}

function safeDecodeQueryValue(value) {
	if (typeof value !== "string") return "";
	try {
		return decodeURIComponent(value.replace(/\+/g, "%20"));
	} catch {
		return value.replace(/\+/g, " ");
	}
}

function sanitizeName(value) {
	if (typeof value !== "string") return POD_DEFAULT_NAME;
	const decoded = safeDecodeQueryValue(value);
	const cleaned = decoded.replace(/[\r\n\t]/g, " ").trim();
	if (!cleaned) return POD_DEFAULT_NAME;
	return cleaned.slice(0, 40);
}

export function sanitizePersonalization(input = {}) {
	return {
		occasion: normalizeOccasion(input.occasion),
		name: sanitizeName(input.name),
	};
}

export function getOccasionOption(occasion) {
	const normalized = normalizeOccasion(occasion);
	return (
		POD_OCCASION_OPTIONS.find((option) => option.value === normalized) ||
		POD_OCCASION_OPTIONS[0]
	);
}

export function getStoredPodPersonalization() {
	try {
		const raw = localStorage.getItem(POD_PERSONALIZATION_STORAGE_KEY);
		if (!raw) return null;
		return sanitizePersonalization(JSON.parse(raw));
	} catch {
		return null;
	}
}

export function savePodPersonalization(input = {}) {
	const safe = sanitizePersonalization(input);
	try {
		localStorage.setItem(POD_PERSONALIZATION_STORAGE_KEY, JSON.stringify(safe));
	} catch {
		// no-op: localStorage may be unavailable in private mode
	}
	return safe;
}

export function hasStoredPodPersonalization() {
	try {
		const raw = localStorage.getItem(POD_PERSONALIZATION_STORAGE_KEY);
		if (!raw) return false;
		const parsed = JSON.parse(raw);
		if (!parsed || typeof parsed !== "object") return false;
		const safe = sanitizePersonalization(parsed);
		return (
			safe.occasion !== POD_DEFAULT_OCCASION || safe.name !== POD_DEFAULT_NAME
		);
	} catch {
		return false;
	}
}

export function parsePersonalizationFromSearch(search = "") {
	const params = new URLSearchParams(search);
	const occasionFromUrl = params.get("occasion");
	const nameFromUrl = params.get("name");

	// If URL contains no personalization keys at all, return null and fallback to storage/defaults.
	if (!occasionFromUrl && !nameFromUrl) return null;
	return sanitizePersonalization({
		occasion: occasionFromUrl || POD_DEFAULT_OCCASION,
		name: nameFromUrl || "",
	});
}

export function resolvePodPersonalization(search = "") {
	const fromUrl = parsePersonalizationFromSearch(search);
	if (fromUrl) return fromUrl;
	const fromStorage = getStoredPodPersonalization();
	return fromStorage || sanitizePersonalization({});
}

export function buildPersonalizationSearch(input = {}, extras = {}) {
	const safe = sanitizePersonalization(input);
	const params = new URLSearchParams();
	params.set("occasion", safe.occasion);
	if (safe.name) {
		params.set("name", safe.name);
	}

	Object.entries(extras).forEach(([key, value]) => {
		if (value !== undefined && value !== null && `${value}`.trim() !== "") {
			params.set(key, value);
		}
	});

	return `?${params.toString()}`;
}

export function buildGiftMessage(occasion, name) {
	const safe = sanitizePersonalization({ occasion, name });
	return formatPodGiftMessage(safe.occasion, safe.name);
}

export function shouldShowPodModalNow() {
	try {
		const lastShown = Number(localStorage.getItem(POD_ONBOARDING_LAST_SHOWN_KEY));
		if (!Number.isFinite(lastShown)) return true;
		const twentyFourHoursMs = 24 * 60 * 60 * 1000;
		return Date.now() - lastShown >= twentyFourHoursMs;
	} catch {
		return true;
	}
}

export function markPodModalShown() {
	try {
		localStorage.setItem(POD_ONBOARDING_LAST_SHOWN_KEY, String(Date.now()));
	} catch {
		// no-op
	}
}

