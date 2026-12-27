import React, { useCallback, useEffect, useMemo, useRef } from "react";
import {
	buildNextImageSrcSet,
	buildNextImageUrl,
	getStoreAssetUrl,
} from "../utils/image";

const DEFAULT_WIDTHS = [240, 360, 480, 600, 800, 1200];
const ENABLE_NEXT_IMAGE_PROXY =
	process.env.NEXT_PUBLIC_ENABLE_NEXT_IMAGE_PROXY === "true";

const toAbsoluteUrl = (url) => {
	if (!url) return "";
	if (/^https?:\/\//i.test(url)) return url;
	if (url.startsWith("//")) return `https:${url}`;
	if (url.startsWith("/")) {
		if (typeof window !== "undefined" && window.location?.origin) {
			return `${window.location.origin}${url}`;
		}
	}
	return url;
};

const isCloudinaryUrl = (url) =>
	typeof url === "string" && url.includes("res.cloudinary.com");

const isCloudinaryTransformToken = (token = "") =>
	/^[a-z]{1,3}_.+/i.test(`${token || ""}`.trim());

const isCloudinaryTransformationSegment = (segment = "") => {
	const normalized = `${segment || ""}`.trim();
	if (!normalized || /^v\d+$/i.test(normalized)) return false;
	const tokens = normalized.split(",").map((token) => token.trim()).filter(Boolean);
	if (!tokens.length) return false;
	return tokens.every((token) => isCloudinaryTransformToken(token));
};

const buildCloudinaryUrl = (url, width, format) => {
	const [prefix, rest] = url.split("/upload/");
	if (!rest) return url;

	const parts = rest.split("/");
	const first = parts[0];
	const isVersion = /^v\d+/.test(first);
	const hasTransform = !isVersion && isCloudinaryTransformationSegment(first);
	const tokens = hasTransform ? first.split(",") : [];

	const setOrAppendToken = (token, predicate) => {
		const index = tokens.findIndex(predicate);
		if (index >= 0) {
			tokens[index] = token;
		} else {
			tokens.push(token);
		}
	};

	setOrAppendToken(`w_${width}`, (token) => token.startsWith("w_"));
	// Preserve any existing quality directive; otherwise prefer eco mode.
	if (!tokens.some((token) => token.startsWith("q_"))) {
		tokens.push("q_auto:eco");
	}

	const formatIndex = tokens.findIndex((token) => token.startsWith("f_"));
	if (format === "webp") {
		if (formatIndex >= 0) {
			tokens[formatIndex] = "f_webp";
		} else {
			tokens.push("f_webp");
		}
	} else if (formatIndex < 0) {
		tokens.push("f_auto");
	}

	const transform = tokens.join(",");
	const newParts = hasTransform
		? [transform, ...parts.slice(1)]
		: [transform, ...parts];
	return `${prefix}/upload/${newParts.join("/")}`;
};

const buildOptimizedUrl = (url, width, format, { useFetch = true } = {}) => {
	if (!url) return "";
	const normalizedUrl = toAbsoluteUrl(url);
	if (isCloudinaryUrl(normalizedUrl)) {
		return buildCloudinaryUrl(normalizedUrl, width, format);
	}
	if (!useFetch) {
		return normalizedUrl;
	}
	return buildNextImageUrl(normalizedUrl, width);
};

const buildSrcSet = (url, widths, format) =>
	widths
		.map((width) => `${buildCloudinaryUrl(url, width, format)} ${width}w`)
		.join(", ");

const OptimizedImage = ({
	src,
	alt = "",
	className,
	style,
	widths = DEFAULT_WIDTHS,
	sizes,
	loading = "lazy",
	decoding = "async",
	fetchPriority,
	referrerPolicy = "strict-origin-when-cross-origin",
	fallbackSrc,
	enableFetchOptimization = false,
	...imgProps
}) => {
	const imageRef = useRef(null);
	const baseSrc = src || fallbackSrc || "";
	const storeAsset = getStoreAssetUrl(baseSrc);
	const fallback = toAbsoluteUrl(fallbackSrc || baseSrc);
	const safeWidths = Array.isArray(widths) && widths.length ? widths : DEFAULT_WIDTHS;
	const primaryWidth = safeWidths[0] || 480;
	const origin =
		typeof window !== "undefined" ? window.location.origin : "";
	const normalizedSrc = storeAsset || toAbsoluteUrl(baseSrc);
	const isCloudinarySource = isCloudinaryUrl(normalizedSrc);
	let isSameSite = false;

	if (origin && normalizedSrc) {
		try {
			const originHost = new URL(origin).hostname.replace(/^www\./i, "");
			const srcHost = new URL(normalizedSrc).hostname.replace(/^www\./i, "");
			isSameSite = originHost && srcHost && originHost === srcHost;
		} catch (err) {
			isSameSite = false;
		}
	}

	const optimizeStoreAsset = Boolean(
		sizes && storeAsset && /\.(avif|gif|jpe?g|png|webp)(?:[?#]|$)/i.test(storeAsset),
	);
	const useFetch =
		optimizeStoreAsset ||
		(ENABLE_NEXT_IMAGE_PROXY &&
			enableFetchOptimization &&
			!isSameSite &&
			!isCloudinarySource);

	const { srcSet, webpSrcSet, resolvedSrc, resolvedFallback } = useMemo(() => {
		if (!normalizedSrc) {
			return {
				srcSet: "",
				webpSrcSet: "",
				resolvedSrc: "",
				resolvedFallback: "",
			};
		}

		const resolved = buildOptimizedUrl(normalizedSrc, primaryWidth, "auto", {
			useFetch,
		});
		const optimizedFallback = !useFetch && fallback
			? buildOptimizedUrl(fallback, primaryWidth, "auto", { useFetch })
			: "";
		return {
			srcSet: useFetch
				? buildNextImageSrcSet(normalizedSrc, safeWidths)
				: isCloudinarySource
					? buildSrcSet(normalizedSrc, safeWidths, "auto")
					: "",
			webpSrcSet: isCloudinarySource
				? buildSrcSet(normalizedSrc, safeWidths, "webp")
				: "",
			resolvedSrc: resolved || optimizedFallback || fallback,
			resolvedFallback: useFetch
				? storeAsset || fallback
				: optimizedFallback || fallback,
		};
	}, [
		fallback,
		isCloudinarySource,
		normalizedSrc,
		primaryWidth,
		safeWidths,
		storeAsset,
		useFetch,
	]);

	const applyFallback = useCallback((img) => {
		if (!resolvedFallback) return;
		if (img.dataset.fallbackApplied === "true") {
			if (optimizeStoreAsset && fallback !== resolvedFallback && img.src !== fallback) {
				img.src = fallback;
			}
			return;
		}
		img.dataset.fallbackApplied = "true";
		img.removeAttribute("srcset");
		img.removeAttribute("sizes");
		if (img.parentElement?.tagName === "PICTURE") {
			img.parentElement.querySelectorAll("source").forEach((source) => {
				source.remove();
			});
		}
		img.src = resolvedFallback;
	}, [fallback, optimizeStoreAsset, resolvedFallback]);

	useEffect(() => {
		const img = imageRef.current;
		if (img?.complete && !img.naturalWidth) {
			applyFallback(img);
		}
	}, [applyFallback, normalizedSrc]);

	if (!baseSrc) {
		return null;
	}

	const handleError = (event) => applyFallback(event.currentTarget);

	if (!webpSrcSet) {
		return (
			<img
				{...imgProps}
				key={normalizedSrc}
				ref={imageRef}
				src={resolvedSrc || resolvedFallback || fallback}
				srcSet={srcSet || undefined}
				sizes={srcSet ? sizes : undefined}
				alt={alt}
				className={className}
				style={style}
				loading={loading}
				decoding={decoding}
				fetchPriority={fetchPriority}
				referrerPolicy={referrerPolicy}
				data-fallback={resolvedFallback || fallback}
				onError={handleError}
			/>
		);
	}

	return (
		<picture key={normalizedSrc} style={{ display: "block" }}>
			<source type='image/webp' srcSet={webpSrcSet} sizes={sizes} />
			<source type='image/jpeg' srcSet={srcSet} sizes={sizes} />
			<img
				{...imgProps}
				ref={imageRef}
				src={resolvedSrc || resolvedFallback || fallback}
				alt={alt}
				className={className}
				style={style}
				loading={loading}
				decoding={decoding}
				fetchPriority={fetchPriority}
				referrerPolicy={referrerPolicy}
				data-fallback={resolvedFallback || fallback}
				onError={handleError}
			/>
		</picture>
	);
};

export default OptimizedImage;
