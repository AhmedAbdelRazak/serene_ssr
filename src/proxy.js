import { NextResponse } from "next/server";

const LOCAL_HOST_PATTERN = /^(localhost|127\.0\.0\.1|\[::1\]|::1)(:\d+)?$/i;
const STOREFRONT_HOST = "serenejannat.com";

function getFirstHeaderValue(value = "") {
	return `${value || ""}`.split(",")[0].trim();
}

function isLocalHost(host = "") {
	return LOCAL_HOST_PATTERN.test(getFirstHeaderValue(host));
}

function getCloudflareVisitorScheme(request) {
	try {
		const scheme = JSON.parse(request.headers.get("cf-visitor") || "null")?.scheme;
		return scheme === "http" || scheme === "https" ? scheme : "";
	} catch {
		return "";
	}
}

export function proxy(request) {
	const host = getFirstHeaderValue(
		request.headers.get("x-forwarded-host") || request.headers.get("host")
	).toLowerCase();
	const forwardedProto = getFirstHeaderValue(
		request.headers.get("x-forwarded-proto")
	).toLowerCase();
	const requestProto = request.nextUrl.protocol.replace(":", "").toLowerCase();
	const proto = forwardedProto || requestProto;
	const isWwwStorefront = host === `www.${STOREFRONT_HOST}`;
	// Nginx sets X-Forwarded-Proto to HTTPS for tunnel traffic.
	const isHttpStorefront =
		host === STOREFRONT_HOST && (getCloudflareVisitorScheme(request) || proto) === "http";
	if (isWwwStorefront || isHttpStorefront) {
		const url = new URL(`https://${STOREFRONT_HOST}`);
		url.pathname = request.nextUrl.pathname;
		url.search = request.nextUrl.search;
		return NextResponse.redirect(url, 308);
	}

	if (host && host !== STOREFRONT_HOST && !isLocalHost(host) && proto === "http") {
		const url = request.nextUrl.clone();
		url.protocol = "https:";
		return NextResponse.redirect(url, 308);
	}

	return NextResponse.next();
}

export const config = {
	matcher: [
		"/((?!api/|backend-api/|socket\\.io/|_next/static|_next/image|favicon.ico|logo192.png|manifest.json).*)",
	],
};
