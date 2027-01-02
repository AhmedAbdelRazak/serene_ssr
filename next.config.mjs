import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fallbackApiOrigin = "http://localhost:8101";

function trimTrailingSlash(value = "") {
	return `${value || ""}`.trim().replace(/\/+$/, "");
}

function stripApiSuffix(value = "") {
	const base = trimTrailingSlash(value);
	return base.replace(/\/api$/i, "");
}

function getUrlOrigin(value = "") {
	try {
		return new URL(value).origin;
	} catch {
		return "";
	}
}

function isAbsoluteUrl(value = "") {
	return /^https?:\/\//i.test(`${value || ""}`.trim());
}

function resolveApiProxyOrigin() {
	const explicitOrigin = trimTrailingSlash(
		process.env.API_PROXY_ORIGIN ||
			process.env.BACKEND_ORIGIN ||
			process.env.NEXT_PUBLIC_API_ORIGIN ||
			"",
	);
	if (isAbsoluteUrl(explicitOrigin)) return stripApiSuffix(explicitOrigin);

	const configuredOrigin = stripApiSuffix(
		process.env.NEXT_PUBLIC_API_URL_MAIN || process.env.NEXT_PUBLIC_API_URL || "",
	);
	const siteOrigin = getUrlOrigin(process.env.NEXT_PUBLIC_MAIN_URL || "");
	const apiOrigin = getUrlOrigin(configuredOrigin);

	if (isAbsoluteUrl(configuredOrigin) && (!siteOrigin || apiOrigin !== siteOrigin)) {
		return configuredOrigin;
	}

	return fallbackApiOrigin;
}

const apiOrigin = resolveApiProxyOrigin();

const nextConfig = {
	reactStrictMode: false,
	poweredByHeader: false,
	// Socket.IO uses a trailing slash even though storefront pages do not.
	skipTrailingSlashRedirect: true,
	compiler: {
		styledComponents: true,
	},
	experimental: {
		externalDir: true,
		webVitalsAttribution: ["CLS", "LCP", "INP"],
	},
	turbopack: {
		resolveAlias: {
			"react-ga4": "./src/lib/perf/react-ga4-lite.js",
			"react-facebook-pixel": "./src/lib/perf/react-facebook-pixel-lite.js",
		},
	},
	webpack: (config) => {
		config.resolve = config.resolve || {};
		config.resolve.alias = config.resolve.alias || {};
		config.resolve.alias["react-ga4"] = path.resolve(
			__dirname,
			"src/lib/perf/react-ga4-lite.js",
		);
		config.resolve.alias["react-facebook-pixel"] =
			path.resolve(__dirname, "src/lib/perf/react-facebook-pixel-lite.js");
		return config;
	},
	env: {
		// Only expose the feature flag. The relay credential stays on the server.
		META_RELAY_READY: String((process.env.TRACKING_RELAY_SECRET || "").length >= 32),
		REACT_APP_API_URL: "/api",
		REACT_APP_MAIN_URL: process.env.NEXT_PUBLIC_MAIN_URL || "",
		REACT_APP_GOOGLE_CLIENT_ID: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "",
		REACT_APP_GOOGLE_ANALYTICS_MEASUREMENTID:
			process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_MEASUREMENTID || "",
		REACT_APP_FACEBOOK_PIXEL_ID: process.env.NEXT_PUBLIC_FACEBOOK_PIXEL_ID || "",
	},
	images: {
		formats: ["image/webp"],
		remotePatterns: [
			{ protocol: "https", hostname: "res.cloudinary.com" },
			{ protocol: "https", hostname: "serenejannat.com" },
			{ protocol: "http", hostname: "serenejannat.com" },
			{ protocol: "https", hostname: "images-api.printify.com" },
			{ protocol: "http", hostname: "localhost" },
			{ protocol: "http", hostname: "127.0.0.1" },
			{
				protocol: "https",
				hostname: "pfy-prod-image-storage.s3.us-east-2.amazonaws.com",
			},
		],
	},
	async rewrites() {
		return [
			{
				source: "/api/:path*",
				destination: `${apiOrigin.replace(/\/+$/, "")}/api/:path*`,
			},
			{
				source: "/backend-api/:path*",
				destination: `${apiOrigin.replace(/\/+$/, "")}/api/:path*`,
			},
			{
				source: "/socket.io/",
				destination: `${apiOrigin}/socket.io/`,
			},
		];
	},
	async redirects() {
		return [
			{
				source: "/:path((?!socket\\.io(?:/|$)).+)/",
				destination: "/:path",
				permanent: true,
			},
		];
	},
	async headers() {
		return [
			// Cloudflare's email rewriting changes these React pages before hydration.
			{
				source: "/:page(about|contact|privacy-policy-terms-conditions|return-refund-policy)",
				headers: [{ key: "Cache-Control", value: "no-transform, s-maxage=1800, stale-while-revalidate=31534200" }],
			},
			{
				source: "/custom-gifts/:segments+",
				headers: [{ key: "Cache-Control", value: "no-transform, private, no-cache, no-store, max-age=0, must-revalidate" }],
			},
			{
				source: "/storefront-media/:file([a-f0-9]{32}-[0-9]+\\.webp)",
				headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }],
			},
			{
				source: "/fonts/:file((?:allison|montserrat|oleo-script)-v[0-9]+-[a-z-]+(?:-[0-9]+)?\\.woff2)",
				headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
			},
			{
				source: "/pod-mockups/:version(v[0-9]+)/:group([0-9a-f]{18})/:image([a-z0-9-]+\\.(?:webp|jpg))",
				headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
			},
			{
				source: "/logo192.png",
				headers: [
					{
						key: "Cache-Control",
						value: "public, max-age=31536000, immutable",
					},
				],
			},
			{
				source: "/:path*",
				headers: [
					{ key: "X-Content-Type-Options", value: "nosniff" },
					{ key: "X-Frame-Options", value: "SAMEORIGIN" },
					{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
					{
						key: "Permissions-Policy",
						value: "camera=(), microphone=(), geolocation=(), local-network-access=(), local-network=(), loopback-network=()",
					},
					{ key: "X-DNS-Prefetch-Control", value: "on" },
				],
			},
		];
	},
};

export default nextConfig;
