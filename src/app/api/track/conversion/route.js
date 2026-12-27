import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { API_ORIGIN, FACEBOOK_PIXEL_ID, SITE_URL } from "@/lib/config";
import { parseTrackingConsent, TRACKING_CONSENT_COOKIE } from "@/lib/tracking-consent";

const EVENTS = new Set(["ViewContent", "AddToCart", "AddToWishlist", "InitiateCheckout", "AddPaymentInfo"]);
const SITE_ORIGIN = new URL(SITE_URL).origin;
const MAX_BODY_LENGTH = 24_000;
const EVENT_ID = /^[a-z0-9_-]{8,120}$/i;
const CONTENT_ID = /^[a-z0-9_-]{1,100}$/i;
const COOKIE_ID = /^fb\.\d\.\d{10,16}\.[a-z0-9_-]{1,500}$/i;
const SHOP_PATH = /^\/(?:$|(?:custom-gifts|single-product|our-products|cart|contact)(?:\/|$))/;
const requests = new Map();

function allowRequest(clientIp) {
	const minute = Math.floor(Date.now() / 60_000);
	const key = clientIp || "unavailable";
	const entry = requests.get(key);
	if (entry?.minute === minute) return ++entry.count <= 90;
	if (requests.size >= 4096) {
		for (const [address, saved] of requests) {
			if (saved.minute < minute) requests.delete(address);
		}
		if (requests.size >= 4096) return false;
	}
	requests.set(key, { minute, count: 1 });
	return true;
}

function cookieValue(request, name) {
	return request.cookies.get(name)?.value || "";
}

function isLoopback(url) {
	return ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
}

function acceptedOrigin(request) {
	const origin = request.headers.get("origin");
	if (!origin || request.headers.get("sec-fetch-site") === "cross-site") return "";
	if (origin === SITE_ORIGIN) return origin;
	const route = new URL(request.url);
	return isLoopback(route) && origin === route.origin ? origin : "";
}

function numberWithin(value, maximum) {
	return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= maximum;
}

function normalizeEvent(body, request, origin, clientIpAddress) {
	if (!body || !EVENTS.has(body.eventName) || typeof body.eventId !== "string" || !EVENT_ID.test(body.eventId)) return null;
	if (!numberWithin(body.value, 1_000_000) || body.currency !== "USD") return null;
	if (!Array.isArray(body.contents) || body.contents.length < 1 || body.contents.length > 100) return null;
	const contents = body.contents.map((item) => {
		if (!item || typeof item.id !== "string" || !CONTENT_ID.test(item.id) ||
			!Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 1000 ||
			!numberWithin(item.item_price, 1_000_000)) return null;
		return { id: item.id, quantity: item.quantity, item_price: item.item_price };
	});
	if (contents.some((item) => !item)) return null;
	const path = body.sourcePath;
	if (typeof path !== "string" || path.length > 700 || !SHOP_PATH.test(path)) return null;
	const source = new URL(path, origin);
	if (source.origin !== origin || !SHOP_PATH.test(source.pathname)) return null;
	const clientUserAgent = request.headers.get("user-agent")?.slice(0, 500);
	if (!clientUserAgent) return null;
	const fbp = cookieValue(request, "_fbp");
	const fbc = cookieValue(request, "_fbc");
	return {
		browserPixelId: FACEBOOK_PIXEL_ID,
		eventName: body.eventName,
		eventId: body.eventId,
		eventSourceUrl: `${SITE_ORIGIN}${source.pathname}`,
		currency: body.currency,
		value: body.value,
		contents,
		clientUserAgent,
		...(clientIpAddress ? { clientIpAddress } : {}),
		...(COOKIE_ID.test(fbp) ? { fbp } : {}),
		...(COOKIE_ID.test(fbc) ? { fbc } : {}),
	};
}

export async function POST(request) {
	const origin = acceptedOrigin(request);
	if (!origin) return new Response(null, { status: 403 });
	const consent = parseTrackingConsent(cookieValue(request, TRACKING_CONSENT_COOKIE), {
		globalPrivacyControl: request.headers.get("sec-gpc") === "1",
	});
	if (!consent.marketing) return new Response(null, { status: 204 });
	const secret = process.env.TRACKING_RELAY_SECRET;
	if (!secret || secret.length < 32 || !FACEBOOK_PIXEL_ID) return new Response(null, { status: 204 });
	if (!request.headers.get("content-type")?.startsWith("application/json")) return new Response(null, { status: 415 });
	if (Number(request.headers.get("content-length")) > MAX_BODY_LENGTH) return new Response(null, { status: 413 });
	const ip = request.headers.get("cf-connecting-ip") || "";
	const clientIpAddress = isIP(ip) ? ip : "";
	if (!allowRequest(clientIpAddress)) return new Response(null, { status: 429 });
	let normalized;
	try {
		const text = await request.text();
		if (Buffer.byteLength(text) > MAX_BODY_LENGTH) return new Response(null, { status: 413 });
		normalized = normalizeEvent(JSON.parse(text), request, origin, clientIpAddress);
	} catch {
		return new Response(null, { status: 400 });
	}
	if (!normalized) return new Response(null, { status: 400 });
	const body = JSON.stringify(normalized);
	const timestamp = String(Math.floor(Date.now() / 1000));
	const signature = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
	try {
		const relayOrigin = process.env.TRACKING_RELAY_ORIGIN || API_ORIGIN;
		const response = await fetch(new URL("/api/facebookpixel/conversionapi", relayOrigin), {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				"x-serene-tracking-timestamp": timestamp,
				"x-serene-tracking-signature": signature,
			},
			body,
			cache: "no-store",
			redirect: "error",
			signal: AbortSignal.timeout(4500),
		});
		return new Response(null, { status: response.ok ? 204 : 502 });
	} catch {
		return new Response(null, { status: 502 });
	}
}
