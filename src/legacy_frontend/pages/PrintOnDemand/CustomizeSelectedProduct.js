import React, { useEffect, useState, useRef, useMemo } from "react";
import styled from "styled-components";
import axios from "axios";
import { Link, useParams, useHistory, useLocation } from "react-router-dom";
import {
	Button,
	Row,
	Col,
	Typography,
	Input,
	Select,
	Skeleton,
	Popover,
	InputNumber,
	Modal,
	Spin,
} from "antd";
import Slider from "react-slick";
import { useDropzone } from "react-dropzone";
import {
	DeleteOutlined,
	FontColorsOutlined,
	BoldOutlined,
	ItalicOutlined,
	BgColorsOutlined,
	UpOutlined,
	DownOutlined,
	ShoppingCartOutlined,
	EditOutlined,
	CloudUploadOutlined,
	ReloadOutlined,
	CameraOutlined,
	EyeOutlined,
	PictureOutlined,
} from "@ant-design/icons";
import PrintifyCheckoutModal from "./PrintifyCheckoutModal";
import { cleanupPreviewCustomDesign } from "../../apiCore";
import { uploadPodArtwork } from "@/lib/upload-pod-artwork";
import { resizePodPhoto, removePodPhotoBackground } from "./podPhotoTools";
import SlickBaseStyles from "../../components/SlickBaseStyles";
import OptimizedImage from "../../components/OptimizedImage";

import { useCartContext } from "../../cart_context";
import { Rnd } from "react-rnd";
import { Helmet } from "react-helmet-async";
import { toast } from "react-toastify";

// GA 4
import ReactGA from "react-ga4";
import ReactPixel from "react-facebook-pixel";

import {
	buildPodSelectionFromVariant,
	findMatchingPodVariant,
	findPodProductOption,
	findPodProductOptionValue,
	getPodOptionValueLabel,
	normalizePodProduct,
	resolveInitialPodVariantSelection,
} from "@/lib/pod-product";
import {
	DEFAULT_POD_MUG_CAMERA,
	getPodArtworkPlacement,
	getPodEditorSurfaceConfig,
	getPodMugMockupConfig,
	getPodProductKindForDefaultDesign,
	normalizePrintAreaPosition,
	resolvePrintifySafeBounds,
	tunePodVisualPrintAreaFrame,
} from "@/lib/pod-artwork-placement.mjs";
import { buildCommerceItem } from "@/lib/commerce-item";
import { useCommerceItemView } from "@/lib/commerce-views";
import { getArchivedPodMockup, POD_CANDLE_PRODUCT_ID } from "@/lib/pod-mockup-archive";
import { getPodArtworkFontSize } from "@/lib/pod-artwork.mjs";
import { buildPodCandlePrintCanvas } from "@/lib/pod-candle-label.mjs";
import { useLegacySeoEnabled } from "../../bootstrap/legacySeo";
import { useLegacyRouteBootstrap } from "../../bootstrap/LegacyRouteBootstrapContext";

// Child tutorial/animation (temporarily disabled on the single POD page)
// import AnimationPODWalkThrough from "../MyAnimationComponents/AnimationPODWalkThrough";
import {
	POD_OCCASION_OPTIONS,
	buildPersonalizationSearch,
	resolvePodPersonalization,
	savePodPersonalization,
	buildGiftMessage,
} from "./podPersonalization";
import { getOccasionDesignPreset, POD_DEFAULT_DESIGN_STYLE } from "./podDesignPresets";
import PodDesignPicker from "./PodDesignPicker";
import PodArtworkText from "./PodArtworkText";
import PodCandleLabel from "./PodCandleLabel";
import {
	StudioLayout,
	StudioHeading,
	StudioCanvas,
	StudioCanvasLabel,
	StudioMockupButton,
	StudioControls,
	StudioPanel,
	StudioFields,
	StudioEditor,
	StudioEditorBody,
	StudioEditorActions,
	StudioPrimaryButton,
	StudioPurchase,
} from "./PodStudioView";

const { Title } = Typography;
const { Option } = Select;
const POD_ADVANCED_MODE_KEY = "podAdvancedModeEnabledV1";
const POD_DETAIL_IMAGE_WIDTHS = [360, 540, 720, 900];
const POD_DETAIL_IMAGE_SIZES = "(max-width: 800px) 100vw, 672px";
const POD_FONT_STYLESHEET =
	"https://fonts.googleapis.com/css2?family=Allura&family=Dancing+Script&family=Great+Vibes&family=Lobster&display=swap";

function getPrintifyPreviewDraft(data) {
	const previewProductId = data?.preview_product_id || data?.product_id;
	if (typeof previewProductId !== "string" || !/^[a-f0-9]{24}$/i.test(previewProductId)) return null;
	return { previewProductId, shopId: data.shop_id || null };
}

function isPrintifyPreviewImage(value) {
	if (typeof value !== "string") return false;
	try {
		const url = new URL(value);
		if (url.username || url.password) return false;
		if (url.origin === window.location.origin) return true;
		return url.protocol === "https:" && !url.port && (
			url.hostname === "images.printify.com" || url.hostname === "images-api.printify.com" ||
			url.hostname === "pfy-prod-image-storage.s3.us-east-2.amazonaws.com"
		);
	} catch {
		return false;
	}
}

function cleanupPrintifyPreviewDraft(draft) {
	if (!draft) return;
	void cleanupPreviewCustomDesign(draft.previewProductId, draft.shopId).catch((error) => {
		console.warn("Could not clean up the Printify preview draft.", error);
	});
}

function clampNumber(value, min, max) {
	return Math.min(max, Math.max(min, value));
}

async function renderCanvas(node, options) {
	const { default: capture } = await import("html2canvas");
	return capture(node, options);
}

let domToImageModulePromise = null;

async function getDomToImage() {
	if (typeof window === "undefined") {
		throw new Error("dom-to-image is only available in the browser.");
	}
	if (!domToImageModulePromise) {
		domToImageModulePromise = import("dom-to-image-more").then(
			(module) => module.default || module
		);
	}
	return domToImageModulePromise;
}

function normalizeVariantToken(value = "") {
	return `${value || ""}`.trim().toLowerCase().replace(/["']/g, "");
}

function normalizeColorToken(value = "") {
	const raw = `${value || ""}`.trim().toLowerCase();
	if (!raw) return "";
	const stripped = raw.startsWith("#") ? raw.slice(1) : raw;
	if (!/^[0-9a-f]{3,8}$/i.test(stripped)) {
		return raw.startsWith("#") ? raw : `#${raw}`;
	}
	if (stripped.length === 3 || stripped.length === 4) {
		return `#${stripped
			.split("")
			.map((char) => `${char}${char}`)
			.join("")}`;
	}
	return `#${stripped}`;
}

function normalizeSearchParamsString(search = "") {
	const params = new URLSearchParams(`${search || ""}`.replace(/^\?/, ""));
	const normalized = new URLSearchParams();
	[...params.entries()]
		.sort(([leftKey, leftValue], [rightKey, rightValue]) => {
			if (leftKey === rightKey) {
				return `${leftValue}`.localeCompare(`${rightValue}`);
			}
			return `${leftKey}`.localeCompare(`${rightKey}`);
		})
		.forEach(([key, value]) => {
			normalized.append(key, value);
		});
	const next = normalized.toString();
	return next ? `?${next}` : "";
}

function looksLikeHexColor(value = "") {
	return /^#?[0-9a-f]{3,8}$/i.test(`${value || ""}`.trim());
}

function getVariantTitleParts(variant = null) {
	return `${variant?.title || ""}`
		.split("/")
		.map((part) => part.trim())
		.filter(Boolean);
}

function formatPrintAreaLabel(position = "") {
	const safe = normalizePrintAreaPosition(position);
	if (!safe) return "Front";
	return safe
		.split("_")
		.map((token) => token.charAt(0).toUpperCase() + token.slice(1))
		.join(" ");
}

function getPodPlaceholderAspectRatio(placeholder = null) {
	const explicitRatio = Number(placeholder?.aspect_ratio || 0);
	if (explicitRatio > 0) return explicitRatio;
	const width = Number(placeholder?.width || 0);
	const height = Number(placeholder?.height || 0);
	if (width > 0 && height > 0) {
		return width / height;
	}
	return 0;
}

function parsePercentValue(value = "") {
	if (typeof value === "number" && Number.isFinite(value)) return value;
	const parsed = parseFloat(`${value || ""}`.replace("%", ""));
	return Number.isFinite(parsed) ? parsed : 0;
}

function formatPercentValue(value = 0) {
	return `${Number(value).toFixed(4).replace(/\.?0+$/, "")}%`;
}

function getCombinedElementBounds(elements = []) {
	const safeElements = Array.isArray(elements) ? elements.filter(Boolean) : [];
	if (!safeElements.length) return null;
	const minX = Math.min(...safeElements.map((item) => Number(item.x) || 0));
	const minY = Math.min(...safeElements.map((item) => Number(item.y) || 0));
	const maxX = Math.max(
		...safeElements.map(
			(item) => (Number(item.x) || 0) + Math.max(0, Number(item.width) || 0)
		)
	);
	const maxY = Math.max(
		...safeElements.map(
			(item) => (Number(item.y) || 0) + Math.max(0, Number(item.height) || 0)
		)
	);
	return {
		x: minX,
		y: minY,
		width: Math.max(0, maxX - minX),
		height: Math.max(0, maxY - minY),
	};
}

function fitFrameToPlaceholderAspectRatio(frame = {}, placeholder = null) {
	const aspectRatio = getPodPlaceholderAspectRatio(placeholder);
	if (!(aspectRatio > 0)) return frame;

	const regionTop = parsePercentValue(frame.top);
	const regionLeft = parsePercentValue(frame.left);
	const regionWidth = Math.max(0, parsePercentValue(frame.width));
	const regionHeight = Math.max(0, parsePercentValue(frame.height));
	if (!(regionWidth > 0) || !(regionHeight > 0)) return frame;

	let nextWidth = regionWidth;
	let nextHeight = nextWidth / aspectRatio;
	if (nextHeight > regionHeight) {
		nextHeight = regionHeight;
		nextWidth = nextHeight * aspectRatio;
	}

	const nextLeft = regionLeft + (regionWidth - nextWidth) / 2;
	const nextTop = regionTop + (regionHeight - nextHeight) / 2;
	return {
		top: formatPercentValue(nextTop),
		left: formatPercentValue(nextLeft),
		width: formatPercentValue(nextWidth),
		height: formatPercentValue(nextHeight),
	};
}

function shouldKeepBaseEditorFrame(product = {}, positionInput = "") {
	const kind = getPodProductKindForDefaultDesign(product);
	const position = normalizePrintAreaPosition(positionInput || "front");
	return (
		((kind === "apparel" ||
			kind === "hoodie" ||
			kind === "tote" ||
			kind === "bag" ||
			kind === "default") &&
			position === "front") ||
		(kind === "mug" && position === "front") ||
		(kind === "pillow" && position === "front") ||
		(kind === "magnet" && position === "front") ||
		(kind === "candle" && position === "front")
	);
}

function getPodPrintAreaFrame(product = {}, positionInput = "", placeholder = null, mugCamera) {
	const config = getPodEditorSurfaceConfig(product, positionInput, mugCamera);
	const baseFrame = {
		top: config.top,
		left: config.left,
		width: config.width,
		height: config.height,
	};
	if (shouldKeepBaseEditorFrame(product, positionInput)) {
		return baseFrame;
	}
	return fitFrameToPlaceholderAspectRatio(baseFrame, placeholder);
}

function getPodPrintifySafeInsetPercent(product = {}, positionInput = "") {
	return Number(getPodEditorSurfaceConfig(product, positionInput)?.clampInset || 0);
}

function getPodCaptureProjection(product = {}, positionInput = "", mugCamera) {
	const kind = getPodProductKindForDefaultDesign(product);
	const position = normalizePrintAreaPosition(positionInput || "front");
	if (kind === "mug" && position === "front") {
		return getPodMugMockupConfig(mugCamera).projection;
	}
	if (kind === "pillow" && position === "front") {
		return {
			x: 0.25,
			y: 0.5,
			scale: 0.56,
		};
	}
	if (kind === "bag" && position === "front") {
		const blueprintId = Number(product?.printifyProductDetails?.blueprint_id || 0);
		if (blueprintId === 326) {
			return {
				x: 0.5,
				y: 0.272,
				scale: 1.05,
			};
		}
		return {
			x: 0.5,
			y: 0.31,
			scale: 0.99,
		};
	}
	return null;
}

function getSupportedPrintAreaPositions(product = {}, variantLayouts = []) {
	const positions = new Set();
	const sourcePrintAreas = Array.isArray(product?.printifyProductDetails?.print_areas)
		? product.printifyProductDetails.print_areas
		: [];
	sourcePrintAreas.forEach((area) => {
		(area?.placeholders || []).forEach((placeholder) => {
			const position = normalizePrintAreaPosition(placeholder?.position || "");
			if (position) positions.add(position);
		});
	});
	(variantLayouts || []).forEach((variant) => {
		(variant?.placeholders || []).forEach((placeholder) => {
			const position = normalizePrintAreaPosition(placeholder?.position || "");
			if (position) positions.add(position);
		});
	});
	if (!positions.size) positions.add("front");
	const preferredOrder = [
		"front",
		"back",
		"left_chest",
		"right_chest",
		"left_sleeve",
		"right_sleeve",
		"neck",
	];
	return Array.from(positions).sort((left, right) => {
		const leftIndex = preferredOrder.indexOf(left);
		const rightIndex = preferredOrder.indexOf(right);
		if (leftIndex === -1 && rightIndex === -1) {
			return left.localeCompare(right);
		}
		if (leftIndex === -1) return 1;
		if (rightIndex === -1) return -1;
		return leftIndex - rightIndex;
	});
}

function getMockupCameraLabel(image = {}) {
	const explicit = `${image?.camera_label || image?.cameraLabel || ""}`.trim();
	if (explicit) return explicit.toLowerCase();
	const src = `${image?.src || ""}`;
	try {
		const url = new URL(src);
		const label = `${url.searchParams.get("camera_label") || ""}`.trim();
		if (label) return label.toLowerCase();
	} catch {}
	const match = src.toLowerCase().match(/camera_label=([a-z0-9_-]+)/i);
	return match?.[1] || "";
}

function scoreMockupImageForSurface(image = {}, positionInput = "", product = {}) {
	const cameraLabel = getMockupCameraLabel(image);
	const position = normalizePrintAreaPosition(positionInput || "front");
	const kind = getPodProductKindForDefaultDesign(product);
	let score = 0;

	if (position === "front" && cameraLabel === "front") score += 30;
	if (position === "back" && cameraLabel === "back") score += 30;
	if (position.includes("left") && cameraLabel.includes("left")) score += 18;
	if (position.includes("right") && cameraLabel.includes("right")) score += 18;
	if (position.includes("neck") && cameraLabel === "front") score += 14;
	if (cameraLabel.includes("angled")) score += kind === "mug" ? 10 : 2;
	if (kind === "mug" && (cameraLabel === "right" || cameraLabel === "left")) {
		score += 12;
	}
	if (/(inside|open|bottom)/.test(cameraLabel)) score -= 20;
	if (image?.is_default) score += 2;
	if (!cameraLabel && image?.is_default) score += 1;
	return score;
}

function clampElementPositionWithinBounds(x, y, width, height, bounds) {
	const safeWidth = Math.max(24, Number(width) || 0);
	const safeHeight = Math.max(24, Number(height) || 0);
	const minX = Number(bounds?.minX) || 0;
	const minY = Number(bounds?.minY) || 0;
	const maxX = Math.max(minX, (Number(bounds?.maxX) || 0) - safeWidth);
	const maxY = Math.max(minY, (Number(bounds?.maxY) || 0) - safeHeight);
	return {
		x: clampNumber(Number(x) || 0, minX, maxX),
		y: clampNumber(Number(y) || 0, minY, maxY),
	};
}

function clampElementRectWithinBounds(rect = {}, bounds) {
	const minX = Number(bounds?.minX) || 0;
	const minY = Number(bounds?.minY) || 0;
	const maxX = Number(bounds?.maxX) || minX;
	const maxY = Number(bounds?.maxY) || minY;
	const limitWidth = Math.max(24, maxX - minX);
	const limitHeight = Math.max(24, maxY - minY);
	const width = clampNumber(Math.max(24, Number(rect.width) || 24), 24, limitWidth);
	const height = clampNumber(Math.max(24, Number(rect.height) || 24), 24, limitHeight);
	const point = clampElementPositionWithinBounds(
		rect.x,
		rect.y,
		width,
		height,
		bounds
	);
	return {
		x: point.x,
		y: point.y,
		width,
		height,
	};
}

function normalizeElementRectsWithinBounds(elements = [], bounds) {
	return (Array.isArray(elements) ? elements : []).map((item) => {
		const clamped = clampElementRectWithinBounds(
			{
				x: item.x,
				y: item.y,
				width: item.width,
				height: item.height,
			},
			bounds
		);
		return {
			...item,
			x: clamped.x,
			y: clamped.y,
			width: clamped.width,
			height: clamped.height,
		};
	});
}

function buildTextElementStyle(el = {}) {
	const safeBackgroundColor = el.backgroundColor || "transparent";
	const hasGradient = typeof el.backgroundImage === "string" && el.backgroundImage.trim();
	const borderWidth = clampNumber(Number(el.borderWidth) || 0, 0, 12);
	const safePaddingX = clampNumber(Number(el.paddingX ?? 4), 0, 60);
	const safePaddingY = clampNumber(Number(el.paddingY ?? 4), 0, 40);
	const safeBorderRadius = clampNumber(Number(el.borderRadius) || 0, 0, 999);
	const shouldPreserveWords = Boolean(el.preventWordBreak);
	return {
		whiteSpace: "pre-wrap",
		overflowWrap: shouldPreserveWords ? "normal" : "break-word",
		wordBreak: shouldPreserveWords ? "normal" : "break-word",
		boxSizing: "border-box",
		color: el.color,
		backgroundColor: safeBackgroundColor,
		backgroundImage: hasGradient ? el.backgroundImage : "none",
		fontSize: el.fontSize,
		fontFamily: el.fontFamily,
		fontWeight: el.fontWeight,
		fontStyle: el.fontStyle,
		letterSpacing: el.letterSpacing || "normal",
		textShadow: el.textShadow || "none",
		borderRadius: safeBorderRadius,
		border: borderWidth
			? `${borderWidth}px solid ${el.borderColor || "transparent"}`
			: "none",
		boxShadow: el.boxShadow || "none",
		width: "100%",
		height: "100%",
		padding: `${safePaddingY}px ${safePaddingX}px`,
		display: "flex",
		alignItems: "center",
		justifyContent: "center",
		textAlign: "center",
		lineHeight: Number(el.lineHeight) || 1.2,
	};
}

function renderTextElementContent(el = {}) {
	if (el.artworkStyle) return <PodArtworkText element={el} />;
	const ornamentLeft = String(el.ornamentLeft || "").trim();
	const ornamentRight = String(el.ornamentRight || "").trim();
	const hasOrnaments = Boolean(ornamentLeft || ornamentRight);
	const shouldPreserveWords = Boolean(el.preventWordBreak);
	const ornamentStyle = {
		color: el.ornamentColor || "rgba(120, 80, 40, 0.5)",
		fontSize: "0.7em",
		fontWeight: 700,
		lineHeight: 1,
		flex: "0 0 auto",
	};
	const textSpanStyle = {
		padding: "0 8px",
		minWidth: 0,
		overflowWrap: shouldPreserveWords ? "normal" : "inherit",
		wordBreak: shouldPreserveWords ? "normal" : "inherit",
	};
	if (!hasOrnaments) return el.text;
	return (
		<>
			{ornamentLeft ? <span style={ornamentStyle}>{ornamentLeft}</span> : null}
			<span style={textSpanStyle}>{el.text}</span>
			{ornamentRight ? <span style={ornamentStyle}>{ornamentRight}</span> : null}
		</>
	);
}

/**
 * ------------------------------------------------------------------------
 * PERMISSION HELPER (camera fallback)
 * ------------------------------------------------------------------------
 */
/**
 * ------------------------------------------------------------------------
 * HELPER FUNCTIONS
 * ------------------------------------------------------------------------
 */
function stripHtmlTags(html) {
	if (!html) return "";
	return html.replace(/<[^>]*>?/gm, "");
}

function truncateText(text, wordLimit) {
	const words = text.split(/\s+/);
	if (words.length <= wordLimit) return text;
	return words.slice(0, wordLimit).join(" ") + "...";
}

function dataURLtoBlob(dataURL) {
	const [metadata, base64] = dataURL.split(",");
	const byteString = atob(base64);
	const mimeString = metadata.split(":")[1].split(";")[0];
	const buffer = new ArrayBuffer(byteString.length);
	const view = new Uint8Array(buffer);
	for (let i = 0; i < byteString.length; i++) {
		view[i] = byteString.charCodeAt(i);
	}
	return new Blob([buffer], { type: mimeString });
}

function compressCanvas(canvas, { mimeType = "image/png", quality = 1 } = {}) {
	const targetMime = mimeType;

	return new Promise((resolve, reject) => {
		/* Modern browsers â€“Â use toBlob (asynchronous, avoids memory bloat) */
		if (canvas.toBlob) {
			canvas.toBlob(
				(blob) => {
					if (!blob) {
						return reject(new Error("Canvas is empty or toBlob() failed."));
					}
					const reader = new FileReader();
					reader.onload = () => resolve(reader.result); // dataâ€‘URL string
					reader.onerror = (err) => reject(err);
					reader.readAsDataURL(blob);
				},
				targetMime,
				quality // ignored for PNG but harmless
			);
			return;
		}

		/* Fallback â€“ toDataURL then convert to Blob for parity */
		try {
			const dataURL = canvas.toDataURL(targetMime, quality);
			const blob = dataURLtoBlob(dataURL); // â† you already have this helper
			const reader = new FileReader();
			reader.onload = () => resolve(reader.result);
			reader.onerror = (err) => reject(err);
			reader.readAsDataURL(blob);
		} catch (err) {
			reject(err);
		}
	});
}

function configureCanvasRenderingQuality(context) {
	if (!context) return;
	context.imageSmoothingEnabled = true;
	if ("imageSmoothingQuality" in context) {
		context.imageSmoothingQuality = "high";
	}
}

function remapCanvasToAspectRatio(canvas, targetAspectRatio = 0) {
	const safeTargetAspectRatio = Number(targetAspectRatio) || 0;
	if (!canvas || !(safeTargetAspectRatio > 0)) return canvas;
	const sourceWidth = Math.max(1, Number(canvas.width) || 1);
	const sourceHeight = Math.max(1, Number(canvas.height) || 1);
	const currentAspectRatio = sourceWidth / sourceHeight;
	if (Math.abs(currentAspectRatio - safeTargetAspectRatio) <= 0.01) {
		return canvas;
	}
	const targetWidth =
		currentAspectRatio < safeTargetAspectRatio
			? Math.max(1, Math.round(sourceHeight * safeTargetAspectRatio))
			: sourceWidth;
	const targetHeight =
		currentAspectRatio > safeTargetAspectRatio
			? Math.max(1, Math.round(sourceWidth / safeTargetAspectRatio))
			: sourceHeight;
	const remappedCanvas = document.createElement("canvas");
	remappedCanvas.width = targetWidth;
	remappedCanvas.height = targetHeight;
	const context = remappedCanvas.getContext("2d");
	configureCanvasRenderingQuality(context);
	context.clearRect(0, 0, targetWidth, targetHeight);
	const drawX = Math.round((targetWidth - sourceWidth) / 2);
	const drawY = Math.round((targetHeight - sourceHeight) / 2);
	context.drawImage(canvas, drawX, drawY, sourceWidth, sourceHeight);
	return remappedCanvas;
}

function projectCanvasToPrintifyPlaceholder(
	canvas,
	{ targetAspectRatio = 0, projection = null } = {}
) {
	const safeTargetAspectRatio = Number(targetAspectRatio) || 0;
	const safeProjectionScale = Math.max(0.08, Number(projection?.scale) || 0);
	if (!canvas || !projection || !(safeProjectionScale > 0) || !(safeTargetAspectRatio > 0)) {
		return remapCanvasToAspectRatio(canvas, safeTargetAspectRatio);
	}
	const sourceWidth = Math.max(1, Number(canvas.width) || 1);
	const sourceHeight = Math.max(1, Number(canvas.height) || 1);
	const targetWidth = Math.max(1, Math.round(sourceWidth / safeProjectionScale));
	const targetHeight = Math.max(
		1,
		Math.round(targetWidth / safeTargetAspectRatio)
	);
	const drawWidth = Math.max(
		1,
		Math.round(targetWidth * safeProjectionScale)
	);
	const drawHeight = Math.max(
		1,
		Math.round(drawWidth / Math.max(0.08, sourceWidth / sourceHeight))
	);
	const drawX = Math.round(
		(Number(projection.x || 0.5) * targetWidth) - drawWidth / 2
	);
	const drawY = Math.round(
		(Number(projection.y || 0.5) * targetHeight) - drawHeight / 2
	);
	const projectedCanvas = document.createElement("canvas");
	projectedCanvas.width = targetWidth;
	projectedCanvas.height = targetHeight;
	const context = projectedCanvas.getContext("2d");
	configureCanvasRenderingQuality(context);
	context.clearRect(0, 0, targetWidth, targetHeight);
	// Project the raw print-area capture into the Printify placeholder once.
	context.drawImage(canvas, drawX, drawY, drawWidth, drawHeight);
	return projectedCanvas;
}

function getNonTransparentCanvasBounds(
	canvas,
	{ alphaThreshold = 8, padding = 2 } = {}
) {
	if (!canvas) return null;
	const width = Math.max(1, Number(canvas.width) || 1);
	const height = Math.max(1, Number(canvas.height) || 1);
	const context = canvas.getContext("2d", { willReadFrequently: true });
	if (!context) return null;
	const imageData = context.getImageData(0, 0, width, height).data;
	let minX = width;
	let minY = height;
	let maxX = -1;
	let maxY = -1;

	for (let y = 0; y < height; y += 1) {
		for (let x = 0; x < width; x += 1) {
			const alpha = imageData[(y * width + x) * 4 + 3];
			if (alpha <= alphaThreshold) continue;
			if (x < minX) minX = x;
			if (y < minY) minY = y;
			if (x > maxX) maxX = x;
			if (y > maxY) maxY = y;
		}
	}

	if (maxX < minX || maxY < minY) return null;
	const safePadding = Math.max(0, Math.round(Number(padding) || 0));
	const x = clampNumber(minX - safePadding, 0, width - 1);
	const y = clampNumber(minY - safePadding, 0, height - 1);
	const right = clampNumber(maxX + safePadding, 0, width - 1);
	const bottom = clampNumber(maxY + safePadding, 0, height - 1);
	return {
		x,
		y,
		width: Math.max(1, right - x + 1),
		height: Math.max(1, bottom - y + 1),
	};
}

function cropCanvasToBounds(canvas, bounds = null) {
	if (!canvas || !bounds) return canvas;
	const croppedCanvas = document.createElement("canvas");
	croppedCanvas.width = Math.max(1, Math.round(bounds.width) || 1);
	croppedCanvas.height = Math.max(1, Math.round(bounds.height) || 1);
	const context = croppedCanvas.getContext("2d");
	configureCanvasRenderingQuality(context);
	context.clearRect(0, 0, croppedCanvas.width, croppedCanvas.height);
	context.drawImage(
		canvas,
		bounds.x,
		bounds.y,
		bounds.width,
		bounds.height,
		0,
		0,
		croppedCanvas.width,
		croppedCanvas.height
	);
	return croppedCanvas;
}

function getProjectedPanelRect({
	sourceWidth = 0,
	sourceHeight = 0,
	targetAspectRatio = 0,
	projection = null,
} = {}) {
	const safeSourceWidth = Math.max(1, Number(sourceWidth) || 1);
	const safeSourceHeight = Math.max(1, Number(sourceHeight) || 1);
	const safeTargetAspectRatio = Number(targetAspectRatio) || 0;
	const safeProjectionScale = Math.max(0.08, Number(projection?.scale) || 0);
	if (!projection || !(safeTargetAspectRatio > 0) || !(safeProjectionScale > 0)) {
		return {
			left: 0,
			top: 0,
			width: 1,
			height: 1,
		};
	}
	const sourceAspectRatio = safeSourceWidth / safeSourceHeight;
	const width = safeProjectionScale;
	const height = width * safeTargetAspectRatio / Math.max(0.08, sourceAspectRatio);
	return {
		left: Number(projection?.x || 0.5) - width / 2,
		top: Number(projection?.y || 0.5) - height / 2,
		width,
		height,
	};
}

function getPodPlacementPanel(width, height, { placementMode, projection, targetAspectRatio }) {
	if (placementMode === "direct-wrap") return { left: 0, top: 0, width: 1, height: 1 };
	if (!projection || !(targetAspectRatio > 0)) return null;
	return getProjectedPanelRect({ sourceWidth: width, sourceHeight: height, projection, targetAspectRatio });
}

function getPodRasterCrop(bounds, width, height) {
	if (!bounds || !(bounds.width > 0 && bounds.height > 0)) return null;
	const x = Math.floor(bounds.x * width);
	const y = Math.floor(bounds.y * height);
	return {
		x,
		y,
		width: Math.max(1, Math.min(width, Math.ceil((bounds.x + bounds.width) * width)) - x),
		height: Math.max(1, Math.min(height, Math.ceil((bounds.y + bounds.height) * height)) - y),
	};
}

function buildPodBareCaptureAsset(rawCanvas, options = {}) {
	const width = options.sourceWidth || rawCanvas.width;
	const height = options.sourceHeight || rawCanvas.height;
	const panel = getPodPlacementPanel(width, height, options);
	if (panel) {
		const crop = options.capturedCrop ||
			getPodRasterCrop(options.contentBoundsNormalized, width, height) ||
			getNonTransparentCanvasBounds(rawCanvas);
		if (crop) {
			const uploadCanvas = options.capturedCrop ? rawCanvas : cropCanvasToBounds(rawCanvas, crop);
			return {
				uploadCanvas,
				placementParams: {
					x: clampNumber(panel.left + (crop.x + crop.width / 2) * panel.width / width, 0, 1),
					y: clampNumber(panel.top + (crop.y + crop.height / 2) * panel.height / height, 0, 1),
					scale: clampNumber(panel.width * crop.width / width, 0.18, 2.6),
					angle: 0,
				},
				designCoversPrintArea: false,
				isFullPrintAreaCapture: false,
				forceSourcePlacement: true,
			};
		}
	}
	return {
		uploadCanvas: projectCanvasToPrintifyPlaceholder(rawCanvas, options),
		placementParams: { x: 0.5, y: 0.5, scale: 1, angle: 0 },
		designCoversPrintArea: true,
		isFullPrintAreaCapture: true,
		forceSourcePlacement: false,
	};
}

async function uploadPrintCanvas(canvas) {
	const encode = (source) => new Promise((resolve, reject) => source.toBlob(
		(blob) => blob?.size ? resolve(blob) : reject(new Error("Print artwork could not be encoded.")),
		"image/png",
	));
	let reducedCanvas;
	try {
		let png = await encode(canvas);
		const targetBytes = 11 * 1024 * 1024;
		if (png.size > targetBytes) {
			const ratio = Math.sqrt(targetBytes / png.size) * 0.9;
			reducedCanvas = document.createElement("canvas");
			reducedCanvas.width = Math.max(1, Math.floor(canvas.width * ratio));
			reducedCanvas.height = Math.max(1, Math.floor(canvas.height * ratio));
			const context = reducedCanvas.getContext("2d");
			configureCanvasRenderingQuality(context);
			context.drawImage(canvas, 0, 0, reducedCanvas.width, reducedCanvas.height);
			png = await encode(reducedCanvas);
		}
		return await uploadPodArtwork(png);
	} finally {
		canvas.width = 1;
		canvas.height = 1;
		if (reducedCanvas) {
			reducedCanvas.width = 1;
			reducedCanvas.height = 1;
		}
	}
}

function shouldUseDirectWrapCapturePlacement(product = {}, positionInput = "") {
	const kind = getPodProductKindForDefaultDesign(product);
	const position = normalizePrintAreaPosition(positionInput || "front");
	if (!position) return false;
	return kind !== "bag" && kind !== "pillow" && kind !== "mug";
}

function getNormalizedContentBounds(
	elements = [],
	containerWidth = 0,
	containerHeight = 0
) {
	const safeWidth = Math.max(1, Number(containerWidth) || 1);
	const safeHeight = Math.max(1, Number(containerHeight) || 1);
	const combinedBounds = getCombinedElementBounds(elements.map((element) => {
		const angle = Number(element.rotation) * Math.PI / 180;
		if (!angle) return element;
		const sine = Math.abs(Math.sin(angle));
		const cosine = Math.abs(Math.cos(angle));
		const width = element.width * cosine + element.height * sine;
		const height = element.width * sine + element.height * cosine;
		return {
			x: element.x + (element.width - width) / 2,
			y: element.y + (element.height - height) / 2,
			width,
			height,
		};
	}));
	if (!(combinedBounds?.width > 0) || !(combinedBounds?.height > 0)) return null;
	const padX = Math.max(2, Math.round(combinedBounds.width * 0.02));
	const padY = Math.max(2, Math.round(combinedBounds.height * 0.04));
	const x = clampNumber(combinedBounds.x - padX, 0, safeWidth - 1);
	const y = clampNumber(combinedBounds.y - padY, 0, safeHeight - 1);
	const right = clampNumber(
		combinedBounds.x + combinedBounds.width + padX,
		0,
		safeWidth
	);
	const bottom = clampNumber(
		combinedBounds.y + combinedBounds.height + padY,
		0,
		safeHeight
	);
	return {
		x: x / safeWidth,
		y: y / safeHeight,
		width: Math.max(1, right - x) / safeWidth,
		height: Math.max(1, bottom - y) / safeHeight,
	};
}

function buildPodPlacementPrintAreas({
	variantId = null,
	position = "front",
	placementParams = {},
} = {}) {
	return [
		{
			variant_ids: variantId ? [variantId] : [],
			placeholders: [
				{
					position: normalizePrintAreaPosition(position || "front") || "front",
					images: [
						{
							type: "image/png",
							x: Number(placementParams?.x ?? 0.5),
							y: Number(placementParams?.y ?? 0.5),
							scale: Number(placementParams?.scale ?? 1),
							angle: Number(placementParams?.angle ?? 0),
						},
					],
				},
			],
		},
	];
}

async function convertHeicToJpegIfNeeded(file) {
	const fileType = file.type?.toLowerCase() || "";
	const fileName = file.name?.toLowerCase() || "";
	if (!/hei[cf]/i.test(fileType) && !/\.hei[cf]$/i.test(fileName)) {
		return file;
	}
	try {
		if (typeof window === "undefined") {
			return file;
		}
		const { default: heic2any } = await import("heic2any");
		const convertedBlob = await heic2any({
			blob: file,
			toType: "image/jpeg",
			quality: 0.9,
		});
		const convertedFile = new File(
			[Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob],
			file.name.replace(/\.hei[cf]$/i, ".jpg"),
			{
				type: "image/jpeg",
				lastModified: Date.now(),
			}
		);
		return convertedFile;
	} catch (err) {
		console.warn("HEIC conversion failed. Using original file:", err);
		return file;
	}
}

export default function CustomizeSelectedProduct() {
	const { productId, productSlug } = useParams();
	const history = useHistory();
	const location = useLocation();
	const routeBootstrap = useLegacyRouteBootstrap();
	const legacySeoEnabled = useLegacySeoEnabled();
	const initialPodBootstrap = useMemo(() => {
		if (
			routeBootstrap?.type === "pod-product" &&
			routeBootstrap?.productId === productId
		) {
			return routeBootstrap;
		}
			return null;
	}, [productId, routeBootstrap]);
	const initialBootstrapProductId = initialPodBootstrap?.productId || null;
	const hasInitialBootstrapProduct = Boolean(
		initialPodBootstrap?.product && initialBootstrapProductId === productId
	);
	const initialBootstrapColor = initialPodBootstrap?.selection?.color || "";
	const initialBootstrapSize = initialPodBootstrap?.selection?.size || "";
	const initialBootstrapScent = initialPodBootstrap?.selection?.scent || "";

	const initialPersonalization = resolvePodPersonalization(location.search);
	const [selectedOccasion, setSelectedOccasion] = useState(
		initialPersonalization.occasion
	);
	const [selectedGiftName, setSelectedGiftName] = useState(
		initialPersonalization.name
	);
	const [activePrintAreaPosition, setActivePrintAreaPosition] = useState("front");
	const [mugQuickPlacementPreset, setMugQuickPlacementPreset] = useState(DEFAULT_POD_MUG_CAMERA);
	const [advancedEditMode, setAdvancedEditMode] = useState(false);
	const [giftNameDraft, setGiftNameDraft] = useState(selectedGiftName);
	const [designStyles, setDesignStyles] = useState({});
	const [failedMockup, setFailedMockup] = useState("");
	const designStyle = designStyles[activePrintAreaPosition] || POD_DEFAULT_DESIGN_STYLE;

	useEffect(() => {
		setGiftNameDraft(selectedGiftName);
	}, [selectedGiftName]);

	const syncPersonalization = (occasion, name) => {
		const safe = savePodPersonalization({ occasion, name });
		setSelectedOccasion(safe.occasion);
		setSelectedGiftName(safe.name);
		return safe;
	};

	const handleAdvancedModeChange = (checked) => {
		setAdvancedEditMode(!!checked);
		try {
			localStorage.setItem(POD_ADVANCED_MODE_KEY, String(!!checked));
		} catch {
			// localStorage may be unavailable in strict privacy mode
		}
	};

	useEffect(() => {
		try {
			const stored = localStorage.getItem(POD_ADVANCED_MODE_KEY);
			if (stored !== null) setAdvancedEditMode(stored === "true");
		} catch {
			// Keep editing controls available when storage is unavailable.
		}
	}, []);

	function toPodSlug(name = "") {
		return (name || "custom-gift")
			.toLowerCase()
			.replace(/[^a-z0-9\s-]/g, "")
			.trim()
			.replace(/\s+/g, "-")
			.replace(/-+/g, "-");
	}

	function buildCanonicalVariantSearch({
		occasion = "",
		color = "",
		size = "",
		scent = "",
	} = {}) {
		const params = new URLSearchParams();
		if (occasion) params.set("occasion", occasion);
		if (color) params.set("color", color);
		if (size) params.set("size", size);
		if (scent) params.set("scent", scent);
		return params.toString();
	}

	function findProductOption(currentProduct, target = "") {
		return findPodProductOption(currentProduct, target);
	}

	function findProductOptionValue(currentProduct, target = "", requested = "") {
		return findPodProductOptionValue(currentProduct, target, requested);
	}

	function getOptionDisplayLabel(optionValue, fallback = "") {
		return getPodOptionValueLabel(optionValue) || `${fallback || ""}`.trim();
	}

	function getVariantSelectionFallbackLabel(
		matchingVariant,
		key,
		{ sizeLabel = "", scentLabel = "" } = {}
	) {
		const parts = getVariantTitleParts(matchingVariant);
		if (!parts.length) return "";
		if (key === "size") {
			const target = normalizeVariantToken(sizeLabel);
			return parts.find((part) => normalizeVariantToken(part) === target) || "";
		}
		if (key === "scent") {
			const target = normalizeVariantToken(scentLabel);
			return parts.find((part) => normalizeVariantToken(part) === target) || "";
		}

		const blocked = new Set(
			[sizeLabel, scentLabel]
				.map((entry) => normalizeVariantToken(entry))
				.filter(Boolean)
		);
		return parts.find((part) => !blocked.has(normalizeVariantToken(part))) || parts[0];
	}

	function getReadableColorLabel(optionValue, fallback = "", matchingVariant = null, context = {}) {
		const direct = getOptionDisplayLabel(optionValue, fallback);
		if (direct && !looksLikeHexColor(direct)) {
			return direct;
		}
		const variantFallback = getVariantSelectionFallbackLabel(
			matchingVariant,
			"color",
			context
		);
		if (variantFallback && !looksLikeHexColor(variantFallback)) {
			return variantFallback;
		}
		return direct;
	}

	function resolveClosestVariantSelection(currentProduct, requested = {}) {
		if (!currentProduct?.variants?.length) {
			return {
				color: requested.color || "",
				size: requested.size || "",
				scent: requested.scent || "",
			};
		}

		const bestVariant = findMatchingPodVariant(currentProduct, requested);
		return buildPodSelectionFromVariant(currentProduct, bestVariant, {
			color: requested.color || "",
			size: requested.size || "",
			scent: requested.scent || "",
		});
	}

	const [product, setProduct] = useState(() => initialPodBootstrap?.product || null);
	const [loading, setLoading] = useState(() => !initialPodBootstrap?.product);
	const [catalogLayout, setCatalogLayout] = useState(null);
	const [catalogLayoutResolved, setCatalogLayoutResolved] = useState(false);

	const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);

	// selected color, size, scent
	const [selectedColor, setSelectedColor] = useState(
		() => initialBootstrapColor
	);
	const [selectedSize, setSelectedSize] = useState(
		() => initialBootstrapSize
	);
	const [selectedScent, setSelectedScent] = useState(
		() => initialBootstrapScent
	);
	const messageApi = useMemo(
		() => ({
			success: (content) => toast.success(content),
			error: (content) => toast.error(content),
			warning: (content) => toast.warn(content),
			info: (content) => toast.info(content),
		}),
		[],
	);

	// Current text styling
	const [userText, setUserText] = useState("");
	const [textColor, setTextColor] = useState("#000000");
	const [fontFamily, setFontFamily] = useState("Arial");
	const [fontSize, setFontSize] = useState(24);
	const [fontWeight, setFontWeight] = useState("normal");
	const [fontStyle, setFontStyle] = useState("normal");
	const [borderRadius, setBorderRadius] = useState(0);

	// All design elements (text or images)
	const [elements, setElements] = useState([]);
	const [selectedElementId, setSelectedElementId] = useState(null);
	const selectedElement = useMemo(
		() => elements.find((item) => item.id === selectedElementId) || null,
		[elements, selectedElementId],
	);
	const [inlineEditId, setInlineEditId] = useState(null);
	const [inlineEditText, setInlineEditText] = useState("");

	useEffect(() => {
		if ((!advancedEditMode && !selectedElementId) || document.getElementById("serene-pod-fonts")) return;
		const link = document.createElement("link");
		link.id = "serene-pod-fonts";
		link.rel = "stylesheet";
		link.href = POD_FONT_STYLESHEET;
		document.head.appendChild(link);
	}, [advancedEditMode, selectedElementId]);

	const [order, setOrder] = useState({
		product_id: null,
		variant_id: null,
		customizations: { texts: [], images: [] },
		recipient: {
			name: "",
			address1: "",
			city: "",
			state: "",
			zip: "",
			country: "",
			phone: "",
			email: "",
		},
		shipping_method: "",
	});

	function buildSelectedVariantContext(currentProduct = product) {
		const colorOpt = findProductOption(currentProduct, "color");
		const sizeOpt = findProductOption(currentProduct, "size");
		const scentOpt = findProductOption(currentProduct, "scent");
		const colorValue = findProductOptionValue(
			currentProduct,
			"color",
			selectedColor
		);
		const sizeValue = findProductOptionValue(
			currentProduct,
			"size",
			selectedSize
		);
		const scentValue = findProductOptionValue(
			currentProduct,
			"scent",
			selectedScent
		);
		const matchingVariant = findMatchingPodVariant(currentProduct, {
			variantId: order.variant_id,
			color: selectedColor,
			size: selectedSize,
			scent: selectedScent,
		});

		let finalPrice = currentProduct?.price || 0;
		let finalPriceAfterDiscount =
			currentProduct?.priceAfterDiscount || finalPrice;
		let variantImage = "";
		if (matchingVariant) {
			finalPrice = matchingVariant.price / 100;
			finalPriceAfterDiscount = finalPrice;
			const matchImg = Array.isArray(currentProduct?.images)
				? currentProduct.images.find((img) =>
						Array.isArray(img?.variant_ids)
							? img.variant_ids.includes(matchingVariant.id)
							: false
				  )
				: null;
			if (matchImg?.src) {
				variantImage = matchImg.src;
			}
		}

		const sizeLabel = getOptionDisplayLabel(sizeValue, selectedSize);
		const scentLabel = getOptionDisplayLabel(scentValue, selectedScent);
		const colorLabel = getReadableColorLabel(
			colorValue,
			selectedColor,
			matchingVariant,
			{
				sizeLabel,
				scentLabel,
			}
		);

		return {
			colorOpt,
			sizeOpt,
			scentOpt,
			colorValue,
			sizeValue,
			scentValue,
			matchingVariant,
			finalPrice,
			finalPriceAfterDiscount,
			variantImage,
			colorLabel,
			sizeLabel,
			scentLabel,
		};
	}

	const selectedVariantContext = useMemo(
		() => buildSelectedVariantContext(product),
		[order.variant_id, product, selectedColor, selectedScent, selectedSize]
	);
	const commerceItem = useMemo(() => selectedVariantContext?.matchingVariant ? buildCommerceItem(product, {
		variant: selectedVariantContext.matchingVariant,
		occasion: selectedOccasion,
		price: selectedVariantContext.finalPriceAfterDiscount,
	}) : null, [product, selectedOccasion, selectedVariantContext]);
	useCommerceItemView(commerceItem);
	const activeVariantId =
		selectedVariantContext?.matchingVariant?.id || order.variant_id || null;
	const activeCatalogVariantLayout = useMemo(() => {
		const variants = Array.isArray(catalogLayout?.variants)
			? catalogLayout.variants
			: [];
		return (
			variants.find(
				(variant) => `${variant?.id ?? ""}`.trim() === `${activeVariantId ?? ""}`.trim()
			) || variants[0] || null
		);
	}, [activeVariantId, catalogLayout]);
	const availablePrintAreaPositions = useMemo(
		() =>
			getSupportedPrintAreaPositions(
				product || {},
				activeCatalogVariantLayout ? [activeCatalogVariantLayout] : []
			),
		[activeCatalogVariantLayout, product]
	);
	const activePlaceholderLayout = useMemo(() => {
		const position = normalizePrintAreaPosition(activePrintAreaPosition || "front");
		if (!activeCatalogVariantLayout) return null;
		if (activeCatalogVariantLayout?.placeholderMap?.[position]) {
			return activeCatalogVariantLayout.placeholderMap[position];
		}
		return (
			(activeCatalogVariantLayout.placeholders || []).find(
				(placeholder) =>
					normalizePrintAreaPosition(placeholder?.position || "") === position
			) || null
		);
	}, [activeCatalogVariantLayout, activePrintAreaPosition]);
	const artworkSurfaceColor =
		selectedVariantContext?.colorValue?.colors?.[0] ||
		selectedColor ||
		(getPodProductKindForDefaultDesign(product || {}) === "mug" && /black/i.test(product?.title || "")
			? "#181818"
			: "#faf7f0");
	const effectiveOccasionStylePreset = useMemo(
		() => getOccasionDesignPreset(selectedOccasion, designStyle, { surfaceColor: artworkSurfaceColor }),
		[selectedOccasion, designStyle, artworkSurfaceColor],
	);
	const basePrintAreaFrame = useMemo(
		() =>
			getPodPrintAreaFrame(
				product || {},
				activePrintAreaPosition,
				activePlaceholderLayout,
				mugQuickPlacementPreset,
			),
		[activePlaceholderLayout, activePrintAreaPosition, mugQuickPlacementPreset, product],
	);
	const printAreaFrame = useMemo(
		() =>
			tunePodVisualPrintAreaFrame(
				basePrintAreaFrame,
				product || {},
				activePrintAreaPosition
			),
		[activePrintAreaPosition, basePrintAreaFrame, product]
	);
	const printifySafeInsetPercent = useMemo(
		() => getPodPrintifySafeInsetPercent(product || {}, activePrintAreaPosition),
		[activePrintAreaPosition, product],
	);
	const activeProductKind = useMemo(
		() => getPodProductKindForDefaultDesign(product || {}),
		[product]
	);
	const isStripedCandle = product?._id === POD_CANDLE_PRODUCT_ID;
	const activeCaptureAspectRatio = useMemo(
		() => getPodPlaceholderAspectRatio(activePlaceholderLayout) ||
			(isStripedCandle ? 1.5 : activeProductKind === "mug" ? 1.94 : 0),
		[activePlaceholderLayout, activeProductKind, isStripedCandle]
	);
	const activeCaptureProjection = useMemo(
		() => getPodCaptureProjection(product || {}, activePrintAreaPosition, mugQuickPlacementPreset),
		[activePrintAreaPosition, mugQuickPlacementPreset, product]
	);
	const showCandleLabel = isStripedCandle &&
		activePrintAreaPosition === "front" && designStyle !== "scratch" &&
		elements.some((element) => element.type === "text" && element.artworkStyle);
	const printAreaHelperText = useMemo(() => {
		if (activeProductKind === "mug" && availablePrintAreaPositions.length <= 1) {
			return "Choose which face of the mug shows your design.";
		}
		if (availablePrintAreaPositions.length > 1) {
			return "Choose the placement you want to preview and send with this order.";
		}
		return "";
	}, [activeProductKind, availablePrintAreaPositions]);
	const shouldShowMugQuickPlacements = Boolean(
		activeProductKind === "mug" &&
		availablePrintAreaPositions.length <= 1
	);

	const [isMobile, setIsMobile] = useState(false);
	useEffect(() => {
		const handleResize = () => setIsMobile(window.innerWidth < 800);
		handleResize();
		window.addEventListener("resize", handleResize);
		return () => window.removeEventListener("resize", handleResize);
	}, []);

	useEffect(() => {
		setMugQuickPlacementPreset(DEFAULT_POD_MUG_CAMERA);
	}, [activePrintAreaPosition, activeProductKind, product?._id]);

	useEffect(() => {
		const normalizedSearch = normalizeSearchParamsString(location.search);
		if (lastAppliedPersonalizationSearchRef.current === normalizedSearch) {
			return;
		}
		lastAppliedPersonalizationSearchRef.current = normalizedSearch;
		if (lastRequestedPersonalizationSearchRef.current === normalizedSearch) {
			lastRequestedPersonalizationSearchRef.current = "";
		}
		const resolved = resolvePodPersonalization(location.search);
		setSelectedOccasion((prev) =>
			prev === resolved.occasion ? prev : resolved.occasion
		);
		setSelectedGiftName((prev) => (prev === resolved.name ? prev : resolved.name));
		savePodPersonalization(resolved);
	}, [location.search]);

	useEffect(() => {
		// Keep text-tool defaults aligned with the selected occasion preset.
		setTextColor((prev) =>
			prev === effectiveOccasionStylePreset.textColor
				? prev
				: effectiveOccasionStylePreset.textColor
		);
		setFontFamily((prev) =>
			prev === effectiveOccasionStylePreset.fontFamily
				? prev
				: effectiveOccasionStylePreset.fontFamily
		);
		setFontSize((prev) =>
			prev === effectiveOccasionStylePreset.fontSize
				? prev
				: effectiveOccasionStylePreset.fontSize
		);
		setFontWeight((prev) =>
			prev === effectiveOccasionStylePreset.fontWeight
				? prev
				: effectiveOccasionStylePreset.fontWeight
		);
		setFontStyle((prev) =>
			prev === effectiveOccasionStylePreset.fontStyle
				? prev
				: effectiveOccasionStylePreset.fontStyle
		);
		setBorderRadius((prev) =>
			prev === effectiveOccasionStylePreset.borderRadius
				? prev
				: effectiveOccasionStylePreset.borderRadius
		);
	}, [effectiveOccasionStylePreset]);

	const { addToCart, openSidebar2 } = useCartContext();


	// Refs for screenshot
	const sliderRef = useRef(null);
	const designOverlayRef = useRef(null);
	const bareDesignRef = useRef(null);
	const printAreaRef = useRef(null);
	const barePrintAreaRef = useRef(null);
	const elementsRef = useRef([]);
	const surfaceDraftsRef = useRef({});
	const activePrintAreaRef = useRef("front");
	const autoGeneratedSnapshotRef = useRef({});
	const lastAppliedPersonalizationSearchRef = useRef("");
	const lastRequestedPersonalizationSearchRef = useRef("");

	// For mobile text modal

	// For separate "gallery" vs "camera"
	const hiddenCameraInputRef = useRef(null);
	const copiedElementRef = useRef(null);
	const pasteCountRef = useRef(0);
	const frameContextMenuRef = useRef(null);
	const [frameContextMenu, setFrameContextMenu] = useState({
		visible: false,
		x: 0,
		y: 0,
		targetId: null,
	});

	// Desktop drag/drop
	const { getRootProps, getInputProps } = useDropzone({
		accept: {
			"image/*": [
				".jpg",
				".jpeg",
				".png",
				".gif",
				".webp",
				".heic",
				".HEIC",
				".heif",
				".HEIF",
			],
		},
		onDrop: (acceptedFiles) => {
			try {
				if (ReactGA && typeof ReactGA.event === "function") {
					ReactGA.event({
						category: "User Uploaded Image In Custom Design",
						action: "User Uploaded Image In Custom Design",
						label: "User Uploaded Image In Custom Design",
					});
					ReactPixel.track("CustomizeProduct", {
						content_name: product?.title || product?.productName,
						content_ids: commerceItem ? [commerceItem.item_id] : [],
						content_type: "product",
					});
				}
			} catch {}
			void (async () => {
				for (const file of acceptedFiles) await addImageElement(file);
			})();
		},
	});

	const [isAddToCartDisabled, setIsAddToCartDisabled] = useState(false);
	const [showTooltipForText, setShowTooltipForText] = useState(null);
	const [isRotating, setIsRotating] = useState(false);
	const rotationData = useRef({
		rotatingElementId: null,
		startAngle: 0,
		startRotation: 0,
	});
	const [defaultTextAdded, setDefaultTextAdded] = useState(false);


	const [uploadingImage, setUploadingImage] = useState(false);

	// Additional states to track user actions
	const [hasChangedSizeOrColor, setHasChangedSizeOrColor] = useState(false);

	useEffect(() => {
		surfaceDraftsRef.current = {};
		activePrintAreaRef.current = "front";
		autoGeneratedSnapshotRef.current = {};
		setDesignStyles({});
		setElements([]);
		setSelectedElementId(null);
		setInlineEditId(null);
		setInlineEditText("");
		setDefaultTextAdded(false);
		setIsDescriptionExpanded(false);
		setHasChangedSizeOrColor(false);
		setCatalogLayout(null);
		setCatalogLayoutResolved(false);
		setActivePrintAreaPosition("front");
		setSelectedColor(initialBootstrapColor);
		setSelectedSize(initialBootstrapSize);
		setSelectedScent(initialBootstrapScent);
		setOrder((prev) => ({
			...prev,
			product_id: productId || null,
			variant_id: null,
			customizations: { texts: [], images: [] },
		}));
	}, [productId]);

	/**
	 * ----------------------------------------------------------------
	 * 1) LOAD PRODUCT
	 * ----------------------------------------------------------------
	 */
	useEffect(() => {
		let isActive = true;

		const applyResolvedProduct = (rawProduct) => {
			if (!isActive) return false;
			const normalizedProduct = normalizePodProduct(rawProduct);
			if (!normalizedProduct) {
				messageApi.error("Product not found or no data returned.");
				setLoading(false);
				return false;
			}
			if (!normalizedProduct.variants.length) {
				messageApi.error("No valid variants with pricing were found.");
				setLoading(false);
				return false;
			}

			setProduct(normalizedProduct);
			setLoading(false);

			const canonicalSlug = toPodSlug(
				normalizedProduct.title || normalizedProduct.productName
			);
			if (canonicalSlug && canonicalSlug !== productSlug) {
				history.replace(
					`/custom-gifts/${canonicalSlug}/${productId}${location.search}`
				);
			}
			return true;
		};

		if (hasInitialBootstrapProduct) {
			applyResolvedProduct(initialPodBootstrap.product);
			return () => {
				isActive = false;
			};
		}

		setLoading(true);
		const fetchProduct = async () => {
			try {
				const response = await axios.get(
					`${process.env.REACT_APP_API_URL}/product/${productId}`
				);
				if (!response.data) {
					messageApi.error("Product not found or no data returned.");
					setLoading(false);
					return;
				}
				applyResolvedProduct(response.data);
			} catch (err) {
				console.error(err);
				messageApi.error("Failed to load product details.");
				setLoading(false);
			}
		};
		fetchProduct();
		return () => {
			isActive = false;
		};
	}, [hasInitialBootstrapProduct, history, productId, productSlug]);

	useEffect(() => {
		let cancelled = false;
		if (!product?._id || !product?.printifyProductDetails?.POD) {
			setCatalogLayout(null);
			setCatalogLayoutResolved(true);
			return undefined;
		}
		setCatalogLayoutResolved(false);

		const fetchCatalogLayout = async () => {
			try {
				const response = await axios.get(
					`${process.env.REACT_APP_API_URL}/pod/layout/${product._id}`
				);
				if (!cancelled) {
					setCatalogLayout(response?.data || null);
				}
			} catch (error) {
				console.warn("Failed loading POD layout metadata:", error);
				if (!cancelled) {
					setCatalogLayout(null);
				}
			} finally {
				if (!cancelled) {
					setCatalogLayoutResolved(true);
				}
			}
		};

		fetchCatalogLayout();
		return () => {
			cancelled = true;
		};
	}, [product?._id, product?.printifyProductDetails?.POD]);

	useEffect(() => {
		if (!product) return;
		const queryParams = new URLSearchParams(location.search);
		const resolvedSelection = resolveInitialPodVariantSelection(product, {
			color: queryParams.get("color") || "",
			size: queryParams.get("size") || "",
			scent: queryParams.get("scent") || "",
		});

		if ((resolvedSelection.color || "") !== selectedColor) {
			setSelectedColor(resolvedSelection.color || "");
		}
		if ((resolvedSelection.size || "") !== selectedSize) {
			setSelectedSize(resolvedSelection.size || "");
		}
		if ((resolvedSelection.scent || "") !== selectedScent) {
			setSelectedScent(resolvedSelection.scent || "");
		}
	}, [location.search, product]);

	useEffect(() => {
		if (!availablePrintAreaPositions.length) return;
		if (!availablePrintAreaPositions.includes(activePrintAreaPosition)) {
			setActivePrintAreaPosition(
				availablePrintAreaPositions.includes("front")
					? "front"
					: availablePrintAreaPositions[0]
			);
		}
	}, [activePrintAreaPosition, availablePrintAreaPositions]);

	useEffect(() => {
		elementsRef.current = elements;
		if (!activePrintAreaRef.current) return;
		surfaceDraftsRef.current[activePrintAreaRef.current] = elements.map((element) => ({
			...element,
		}));
	}, [elements]);

	useEffect(() => {
		if (!activePrintAreaPosition) return;
		const previousPosition = activePrintAreaRef.current;
		if (previousPosition && previousPosition !== activePrintAreaPosition) {
			surfaceDraftsRef.current[previousPosition] = elements.map((element) => ({
				...element,
			}));
		}
		activePrintAreaRef.current = activePrintAreaPosition;
		const draft = surfaceDraftsRef.current[activePrintAreaPosition];
		const nextElements = Array.isArray(draft)
			? draft.map((element) => ({ ...element }))
			: [];
		setElements((prev) => {
			const prevComparable = JSON.stringify(prev);
			const nextComparable = JSON.stringify(nextElements);
			return prevComparable === nextComparable ? prev : nextElements;
		});
		setSelectedElementId(null);
		setInlineEditId(null);
		setInlineEditText("");
		setDefaultTextAdded((prev) =>
			prev === (nextElements.length > 0) ? prev : nextElements.length > 0
		);
	}, [activePrintAreaPosition]);

	function applyDesignStyle(style) {
		if (style === designStyle) return;
		const position = activePrintAreaPosition;
		const previous = JSON.parse(autoGeneratedSnapshotRef.current[position] || "[]");
		const untouched = new Map(previous.map((layer) => [layer.id, JSON.stringify(layer)]));
		setElements((current) =>
			current.filter((layer) => untouched.get(layer.id) !== JSON.stringify(layer))
		);
		autoGeneratedSnapshotRef.current[position] = "[]";
		setDesignStyles((current) => ({ ...current, [position]: style }));
		setSelectedElementId(null);
		setInlineEditId(null);
		setDefaultTextAdded(style === "scratch");
		if (style === "scratch") handleAdvancedModeChange(true);
	}

	function rememberAutoGeneratedSnapshot(
		positionInput = activePrintAreaPosition,
		elementsInput = []
	) {
		const position = normalizePrintAreaPosition(positionInput || "front");
		autoGeneratedSnapshotRef.current[position] = JSON.stringify(
			Array.isArray(elementsInput) ? elementsInput : []
		);
	}

	function buildDefaultArtwork(id = Date.now()) {
		const frame = printAreaRef.current?.getBoundingClientRect();
		if (!(frame?.width > 0 && frame?.height > 0)) return null;
		const bounds = resolvePrintifySafeBounds(frame.width, frame.height, printifySafeInsetPercent);
		const box = getPodArtworkPlacement(activeProductKind, bounds, activePrintAreaPosition);
		const preset = effectiveOccasionStylePreset;
		const text = buildGiftMessage(selectedOccasion, selectedGiftName);
		const compact = box.width / box.height > 2.7;
		return {
			id,
			type: "text",
			text,
			color: preset.textColor,
			fontFamily: preset.fontFamily,
			fontWeight: preset.fontWeight,
			fontStyle: preset.fontStyle,
			fontSize: getPodArtworkFontSize({ ...box, message: text, occasion: selectedOccasion, name: selectedGiftName, style: preset.artworkStyle, compact }),
			letterSpacing: preset.letterSpacing,
			artworkStyle: preset.artworkStyle,
			artworkAccentColor: preset.artworkAccentColor,
			artworkSurfaceColor,
			artworkOccasion: selectedOccasion,
			artworkName: selectedGiftName,
			artworkCompact: compact,
			paddingX: 0,
			paddingY: 0,
			rotation: 0,
			...box,
			isAutoGenerated: true,
			autoKind: "message",
		};
	}

	useEffect(() => {
		if (!product || !catalogLayoutResolved || designStyle === "scratch") return;
		const frame = printAreaRef.current;
		if (!frame) return;
		const position = normalizePrintAreaPosition(activePrintAreaPosition);
		let frameId;
		const syncArtwork = () => {
			window.cancelAnimationFrame(frameId);
			frameId = window.requestAnimationFrame(() => {
				setElements((current) => {
					const snapshot = JSON.parse(autoGeneratedSnapshotRef.current[position] || "[]")[0];
					const layer = current.find((entry) => entry.autoKind === "message");
					const untouched = layer && snapshot && JSON.stringify(layer) === JSON.stringify(snapshot);
					if ((layer && !untouched) || (!layer && defaultTextAdded)) return current;
					const fresh = buildDefaultArtwork(layer?.id);
					if (!fresh || (untouched && JSON.stringify(fresh) === JSON.stringify(layer))) return current;
					rememberAutoGeneratedSnapshot(position, [fresh]);
					return layer
						? current.map((entry) => entry.id === layer.id ? fresh : entry)
						: [fresh, ...current];
				});
			});
		};
		syncArtwork();
		const observer = typeof ResizeObserver === "function" ? new ResizeObserver(syncArtwork) : null;
		observer?.observe(frame);
		return () => {
			observer?.disconnect();
			window.cancelAnimationFrame(frameId);
		};
	}, [
		activePrintAreaPosition,
		activeProductKind,
		catalogLayoutResolved,
		defaultTextAdded,
		designStyle,
		effectiveOccasionStylePreset,
		printAreaFrame,
		printifySafeInsetPercent,
		product,
		selectedGiftName,
		selectedOccasion,
	]);

	useEffect(() => {
		if (!defaultTextAdded && elements.some((entry) => entry.autoKind === "message")) {
			setDefaultTextAdded(true);
		}
	}, [defaultTextAdded, elements]);

	/**
	 * 3) Whenever color/size/scent changes => update variant_id
	 */
	useEffect(() => {
		if (!product) return;
		const matchingVariant = findMatchingPodVariant(product, {
			color: selectedColor,
			size: selectedSize,
			scent: selectedScent,
		});
		const nextVariantId = matchingVariant?.id || null;
		setOrder((prev) =>
			prev.variant_id === nextVariantId
				? prev
				: { ...prev, variant_id: nextVariantId }
		);
	}, [product, selectedColor, selectedSize, selectedScent]);

	useEffect(() => {
		if (!product) return;
		const safe = savePodPersonalization({
			occasion: selectedOccasion,
			name: selectedGiftName,
		});
		const nextSearch = buildPersonalizationSearch(safe, {
			color: selectedColor || undefined,
			size: selectedSize || undefined,
			scent: selectedScent || undefined,
		});
		const normalizedNextSearch = normalizeSearchParamsString(nextSearch);
		const normalizedCurrentSearch = normalizeSearchParamsString(location.search);
		if (normalizedNextSearch === normalizedCurrentSearch) {
			lastRequestedPersonalizationSearchRef.current = "";
			return;
		}
		if (lastRequestedPersonalizationSearchRef.current === normalizedNextSearch) {
			return;
		}
		lastRequestedPersonalizationSearchRef.current = normalizedNextSearch;
		if (normalizedNextSearch !== normalizedCurrentSearch) {
			history.replace({ pathname: location.pathname, search: nextSearch });
		}
	}, [
		history,
		location.pathname,
		location.search,
		product,
		selectedColor,
		selectedGiftName,
		selectedOccasion,
		selectedScent,
		selectedSize,
	]);

	useEffect(() => {
		if (!product?.variants?.length) return;
		const resolved = resolveClosestVariantSelection(product, {
			color: selectedColor,
			size: selectedSize,
			scent: selectedScent,
		});
		if (resolved.color && resolved.color !== selectedColor) {
			setSelectedColor(resolved.color);
		}
		if (resolved.size !== selectedSize) {
			setSelectedSize(resolved.size || "");
		}
		if (resolved.scent !== selectedScent) {
			setSelectedScent(resolved.scent || "");
		}
	}, [product, selectedColor, selectedSize, selectedScent]);

	// If user changes color/size/scent => setHasChanged
	useEffect(() => {
		if (
			!hasChangedSizeOrColor &&
			(selectedColor || selectedSize || selectedScent)
		) {
			setHasChangedSizeOrColor(true);
		}
	}, [selectedColor, selectedSize, selectedScent, hasChangedSizeOrColor]);

	/**
	 * We already have "variantExistsForOption" for size:
	 */
	function variantExistsForOption(sizeObj, colorTitle, scentTitle) {
		if (!product) return false;

		function numOrStr(val) {
			return typeof val === "number" ? val : parseInt(val, 10);
		}

		let chosenColorId = null;
		if (colorTitle) {
			const colorVal = findProductOptionValue(product, "color", colorTitle);
			if (!colorVal) return false;
			chosenColorId = numOrStr(colorVal.id);
		}

		let sizeValId = sizeObj ? numOrStr(sizeObj.id) : null;
		let chosenScentId = null;
		if (scentTitle) {
			const scVal = findProductOptionValue(product, "scent", scentTitle);
			if (scVal) chosenScentId = numOrStr(scVal.id);
		}

		return product.variants.some((v) => {
			const varIds = v.options.map(numOrStr);
			if (chosenColorId != null && !varIds.includes(chosenColorId)) {
				return false;
			}
			if (sizeValId != null && !varIds.includes(sizeValId)) {
				return false;
			}
			if (chosenScentId != null && !varIds.includes(chosenScentId)) {
				return false;
			}
			return true;
		});
	}

	function variantExistsForScent(scentObj, colorTitle, sizeTitle) {
		if (!product) return false;

		function numOrStr(val) {
			return typeof val === "number" ? val : parseInt(val, 10);
		}

		let chosenColorId = null;
		if (colorTitle) {
			const colorVal = findProductOptionValue(product, "color", colorTitle);
			if (!colorVal) return false;
			chosenColorId = numOrStr(colorVal.id);
		}
		let chosenSizeId = null;
		if (sizeTitle) {
			const sizeVal = findProductOptionValue(product, "size", sizeTitle);
			if (sizeVal) chosenSizeId = numOrStr(sizeVal.id);
		}
		let thisScentId = scentObj ? numOrStr(scentObj.id) : null;
		if (!thisScentId) return false;

		return product.variants.some((v) => {
			const varIds = v.options.map(numOrStr);

			if (chosenColorId != null && !varIds.includes(chosenColorId)) {
				return false;
			}
			if (chosenSizeId != null && !varIds.includes(chosenSizeId)) {
				return false;
			}
			if (!varIds.includes(thisScentId)) {
				return false;
			}
			return true;
		});
	}

	/**
	 * 4) IMAGE UPLOAD LOGIC
	 */
	function handleBlankAreaDoubleClick(e) {
		// Reserved hook for future tutorial interactions.
		if (!e.target.closest(".rnd-element")) return;
	}

	const addImageElement = async (file) => {
		if (!file || !printAreaRef.current) return;
		if (/^video\//i.test(file.type) || /\.mov$/i.test(file.name || "")) {
			messageApi.warning("Choose a photo rather than a video or Live Photo.");
			return;
		}
		if (file.size > 30 * 1024 * 1024) {
			messageApi.warning("Choose an image under 30 MB.");
			return;
		}
		setUploadingImage(true);
		try {
			let photo = await convertHeicToJpegIfNeeded(file);
			if (!["image/jpeg", "image/png", "image/webp"].includes(photo.type) || photo.size > 12 * 1024 * 1024) {
				photo = await resizePodPhoto(photo);
			}
			const { public_id, url } = await uploadPodArtwork(photo);
			await addImageElementToCanvas(public_id, url);
		} catch (error) {
			messageApi.error(error.message || "This photo could not be added. Try another image.");
		} finally {
			setUploadingImage(false);
		}
	};

	function getImageNaturalSize(url) {
		return new Promise((resolve, reject) => {
			const img = new Image();
			img.crossOrigin = "anonymous";
			img.onload = () =>
				resolve({
					width: Math.max(1, Number(img.naturalWidth) || 1),
					height: Math.max(1, Number(img.naturalHeight) || 1),
				});
			img.onerror = reject;
			img.src = url;
		});
	}

	async function addImageElementToCanvas(public_id, url) {
		if (!printAreaRef.current) return;
		const boundingRect = printAreaRef.current.getBoundingClientRect();
		const safeBounds = resolvePrintifySafeBounds(
			boundingRect.width,
			boundingRect.height,
			printifySafeInsetPercent
		);
		const safeWidth = Math.max(80, safeBounds.maxX - safeBounds.minX);
		const safeHeight = Math.max(80, safeBounds.maxY - safeBounds.minY);
		let naturalWidth = 1;
		let naturalHeight = 1;
		try {
			const naturalSize = await getImageNaturalSize(url);
			naturalWidth = naturalSize.width;
			naturalHeight = naturalSize.height;
		} catch {
			naturalWidth = 1;
			naturalHeight = 1;
		}

		const ratio = Math.max(0.1, naturalWidth / naturalHeight);
		const maxStartWidth = Math.max(90, safeWidth * 0.58);
		const maxStartHeight = Math.max(90, safeHeight * 0.58);
		let imgWidth = maxStartWidth;
		let imgHeight = imgWidth / ratio;
		if (imgHeight > maxStartHeight) {
			imgHeight = maxStartHeight;
			imgWidth = imgHeight * ratio;
		}
		imgWidth = clampNumber(imgWidth, 72, safeWidth);
		imgHeight = clampNumber(imgHeight, 72, safeHeight);
		const centerX = safeBounds.minX + (safeWidth - imgWidth) / 2;
		const centerY = safeBounds.minY + (safeHeight - imgHeight) / 2;

		const newId = Date.now();

		const newImgEl = {
			id: newId,
			type: "image",
			src: url,
			public_id,
			rotation: 0,
			x: centerX,
			y: centerY,
			width: imgWidth,
			height: imgHeight,
			borderRadius: 0,
			originalSrc: url,
			removedBgSrc: "",
			bgRemoved: false,
			wasReset: false,
		};
		setElements((prev) => [...prev, newImgEl]);
		setSelectedElementId(newId);
	}

	/**
	 * 5) TEXT + ELEMENT EDITING
	 */
	function addTextElement(textValue, fromRightSide = false) {
		const finalText = textValue ? textValue.trim() : userText.trim();
		if (!finalText) {
			messageApi.warning("Please enter some text first.");
			return;
		}
		if (!printAreaRef.current) return;

		const boundingRect = printAreaRef.current.getBoundingClientRect();
		const safeBounds = resolvePrintifySafeBounds(
			boundingRect.width,
			boundingRect.height,
			printifySafeInsetPercent
		);
		const safeWidth = Math.max(80, safeBounds.maxX - safeBounds.minX);
		const safeHeight = Math.max(80, safeBounds.maxY - safeBounds.minY);
		const boxWidth = clampNumber(
			safeWidth * (isMobile ? 0.72 : 0.48),
			120,
			safeWidth
		);
		const boxHeight = clampNumber(
			safeHeight * (isMobile ? 0.22 : 0.18),
			64,
			safeHeight
		);
		const centerX = safeBounds.minX + (safeWidth - boxWidth) / 2;
		const centerY = safeBounds.minY + (safeHeight - boxHeight) / 2;

		const newId = Date.now();
		const newEl = {
			id: newId,
			type: "text",
			text: finalText,
			color: textColor,
			backgroundColor: "transparent",
			fontFamily,
			fontSize,
			fontWeight,
			fontStyle,
			borderRadius,
			rotation: 0,
			x: centerX,
			y: centerY,
			width: boxWidth,
			height: boxHeight,
			wasReset: false,
			isAutoGenerated: false,
		};
		setElements((prev) => [...prev, newEl]);
		setSelectedElementId(newId);
		setShowTooltipForText(newId);
	}

	function handleElementClick(el) {
		setElements((prev) => {
			const current = prev.find((item) => item.id === el.id) || el;
			const rest = prev.filter((item) => item.id !== el.id);
			return [...rest, current];
		});
		setSelectedElementId(el.id);

		const currentElement =
			elementsRef.current.find((item) => item.id === el.id) || el;
		if (el.type === "text") {
			setUserText(currentElement.text || "");
			setTextColor(currentElement.color || "#000000");
			setFontFamily(currentElement.fontFamily || "Arial");
			setFontSize(currentElement.fontSize || 24);
			setFontWeight(currentElement.fontWeight || "normal");
			setFontStyle(currentElement.fontStyle || "normal");
			setBorderRadius(currentElement.borderRadius || 0);
		} else if (currentElement.type === "image") {
			setBorderRadius(currentElement.borderRadius || 0);
		}
	}

	function handleTextDoubleClick(el) {
		setInlineEditText(el.text || "");
		setInlineEditId(el.id);
	}

	const lastTapTime = useRef(0);
	function handleTextTouchEnd(el) {
		if (!isMobile) return;
		const now = Date.now();
		if (now - lastTapTime.current < 300) {
			handleTextDoubleClick(el);
		}
		lastTapTime.current = now;
	}

	function handleInlineEditSave(elId) {
		setElements((prev) =>
			prev.map((item) =>
				item.id === elId
					? { ...item, text: inlineEditText, isAutoGenerated: false }
					: item
			)
		);
		setInlineEditId(null);
	}

	function deleteSelectedElement(elementId) {
		setElements((current) => current.filter((layer) => layer.id !== elementId));
		setSelectedElementId(null);
	}

	const [showCenterGuides, setShowCenterGuides] = useState({
		vertical: false,
		horizontal: false,
	});
	const [elementAlignmentGuides, setElementAlignmentGuides] = useState({
		vertical: null,
		horizontal: null,
	});
	const [forceDragRelease, setForceDragRelease] = useState(false);
	const dragSessionRef = useRef(false);
	const dragReleaseTimerRef = useRef(null);
	const dragPositionRafRef = useRef(null);
	const dragPositionPendingRef = useRef(null);
	const dragLastPositionRef = useRef({
		elementId: null,
		x: null,
		y: null,
	});
	const dragGeometryRef = useRef({
		ready: false,
		containerCenterX: 0,
		containerCenterY: 0,
		safeBounds: null,
	});
	const centerGuideStateRef = useRef({ vertical: false, horizontal: false });
	const centerGuidePendingRef = useRef({ vertical: false, horizontal: false });
	const centerGuideRafRef = useRef(null);
	const elementGuideStateRef = useRef({ vertical: null, horizontal: null });
	const elementGuidePendingRef = useRef({ vertical: null, horizontal: null });
	const elementGuideRafRef = useRef(null);
	const hideFrameContextMenuRef = useRef(() => {});
	const copyFrameToClipboardRef = useRef(() => false);
	const pasteFrameFromClipboardRef = useRef(() => null);
	const hideCenterGuidesImmediateRef = useRef(() => {});
	const getActivePrintifySafeBoundsRef = useRef(() => null);
	const commitElementDragPositionRef = useRef(() => {});
	const clearPendingDragPositionRafRef = useRef(() => {});
	const onRotationEndRef = useRef(() => {});

	function queueCenterGuides(nextGuides) {
		const next = {
			vertical: Boolean(nextGuides?.vertical),
			horizontal: Boolean(nextGuides?.horizontal),
		};
		centerGuidePendingRef.current = next;
		if (centerGuideRafRef.current) return;
		centerGuideRafRef.current = window.requestAnimationFrame(() => {
			centerGuideRafRef.current = null;
			const pending = centerGuidePendingRef.current;
			const current = centerGuideStateRef.current;
			if (
				current.vertical === pending.vertical &&
				current.horizontal === pending.horizontal
			) {
				return;
			}
			centerGuideStateRef.current = pending;
			setShowCenterGuides(pending);
		});
	}

	function queueElementAlignmentGuides(nextGuides) {
		const next = {
			vertical:
				Number.isFinite(Number(nextGuides?.vertical))
					? Number(nextGuides.vertical)
					: null,
			horizontal:
				Number.isFinite(Number(nextGuides?.horizontal))
					? Number(nextGuides.horizontal)
					: null,
		};
		elementGuidePendingRef.current = next;
		if (elementGuideRafRef.current) return;
		elementGuideRafRef.current = window.requestAnimationFrame(() => {
			elementGuideRafRef.current = null;
			const pending = elementGuidePendingRef.current;
			const current = elementGuideStateRef.current;
			if (
				current.vertical === pending.vertical &&
				current.horizontal === pending.horizontal
			) {
				return;
			}
			elementGuideStateRef.current = pending;
			setElementAlignmentGuides(pending);
		});
	}

	function hideCenterGuidesImmediate() {
		if (centerGuideRafRef.current) {
			window.cancelAnimationFrame(centerGuideRafRef.current);
			centerGuideRafRef.current = null;
		}
		if (elementGuideRafRef.current) {
			window.cancelAnimationFrame(elementGuideRafRef.current);
			elementGuideRafRef.current = null;
		}
		centerGuidePendingRef.current = { vertical: false, horizontal: false };
		elementGuidePendingRef.current = { vertical: null, horizontal: null };
		const current = centerGuideStateRef.current;
		const currentElementGuides = elementGuideStateRef.current;
		if (
			!current.vertical &&
			!current.horizontal &&
			currentElementGuides.vertical == null &&
			currentElementGuides.horizontal == null
		) {
			return;
		}
		centerGuideStateRef.current = { vertical: false, horizontal: false };
		elementGuideStateRef.current = { vertical: null, horizontal: null };
		setShowCenterGuides({ vertical: false, horizontal: false });
		setElementAlignmentGuides({ vertical: null, horizontal: null });
	}
	hideCenterGuidesImmediateRef.current = hideCenterGuidesImmediate;

	function hideFrameContextMenu() {
		setFrameContextMenu((prev) =>
			prev.visible ? { ...prev, visible: false } : prev
		);
	}
	hideFrameContextMenuRef.current = hideFrameContextMenu;

	function openFrameContextMenu(event, targetId = null) {
		if (isMobile) return;
		setFrameContextMenu({
			visible: true,
			x: event.clientX,
			y: event.clientY,
			targetId,
		});
	}

	function getActivePrintifySafeBounds() {
		if (!printAreaRef.current) return null;
		const rect = printAreaRef.current.getBoundingClientRect();
		return resolvePrintifySafeBounds(
			rect.width,
			rect.height,
			printifySafeInsetPercent
		);
	}
	getActivePrintifySafeBoundsRef.current = getActivePrintifySafeBounds;

	function didElementGeometryChange(previousElements = [], nextElements = []) {
		if (previousElements.length !== nextElements.length) return true;
		for (let index = 0; index < previousElements.length; index += 1) {
			const previous = previousElements[index];
			const next = nextElements[index];
			if (
				previous?.id !== next?.id ||
				previous?.x !== next?.x ||
				previous?.y !== next?.y ||
				previous?.width !== next?.width ||
				previous?.height !== next?.height
			) {
				return true;
			}
		}
		return false;
	}

	async function normalizeDesignElementsForCapture() {
		const currentElements = Array.isArray(elementsRef.current)
			? elementsRef.current
			: [];
		const last = dragLastPositionRef.current;
		if (
			last?.elementId &&
			Number.isFinite(last.x) &&
			Number.isFinite(last.y)
		) {
			clearPendingDragPositionRafRef.current();
			commitElementDragPositionRef.current(last.elementId, last.x, last.y);
			dragLastPositionRef.current = { elementId: null, x: null, y: null };
		}
		dragSessionRef.current = false;
		dragGeometryRef.current.ready = false;
		hideCenterGuidesImmediateRef.current();
		if (rotationData.current.rotatingElementId) {
			onRotationEndRef.current();
		}

		await waitForNextPaint(1);
		const safeBounds = getActivePrintifySafeBoundsRef.current();
		if (!safeBounds) return currentElements;

		const normalizedElements = normalizeElementRectsWithinBounds(
			currentElements,
			safeBounds
		);
		if (!didElementGeometryChange(currentElements, normalizedElements)) {
			return currentElements;
		}

		elementsRef.current = normalizedElements;
		setElements(normalizedElements);
		await waitForNextPaint(2);
		return normalizedElements;
	}

	function clearPendingDragPositionRaf() {
		if (dragPositionRafRef.current) {
			window.cancelAnimationFrame(dragPositionRafRef.current);
			dragPositionRafRef.current = null;
		}
		dragPositionPendingRef.current = null;
	}
	clearPendingDragPositionRafRef.current = clearPendingDragPositionRaf;

	function commitElementDragPosition(elementId, x, y) {
		if (!Number.isFinite(x) || !Number.isFinite(y) || !elementId) return;
		setElements((prev) =>
			prev.map((item) => {
				if (item.id !== elementId) return item;
				const safeBounds = getActivePrintifySafeBounds();
				if (!safeBounds) {
					if (item.x === x && item.y === y) return item;
					return { ...item, x, y };
				}
				const clamped = clampElementPositionWithinBounds(
					x,
					y,
					item.width,
					item.height,
					safeBounds
				);
				if (item.x === clamped.x && item.y === clamped.y) return item;
				return { ...item, x: clamped.x, y: clamped.y };
			})
		);
	}
	commitElementDragPositionRef.current = commitElementDragPosition;

	function queueDragPositionCommit(elementId, x, y) {
		dragPositionPendingRef.current = { elementId, x, y };
		dragLastPositionRef.current = { elementId, x, y };
		if (dragPositionRafRef.current) return;
		dragPositionRafRef.current = window.requestAnimationFrame(() => {
			dragPositionRafRef.current = null;
			const pending = dragPositionPendingRef.current;
			dragPositionPendingRef.current = null;
			if (!pending) return;
			commitElementDragPosition(pending.elementId, pending.x, pending.y);
		});
	}

	function captureCurrentDragGeometry() {
		if (!printAreaRef.current) {
			dragGeometryRef.current = {
				ready: false,
				containerCenterX: 0,
				containerCenterY: 0,
				safeBounds: null,
			};
			return;
		}
		const printAreaBounds = printAreaRef.current.getBoundingClientRect();
		const safeBounds = resolvePrintifySafeBounds(
			printAreaBounds.width,
			printAreaBounds.height,
			printifySafeInsetPercent
		);
		const containerCenterX = safeBounds
			? safeBounds.minX + (safeBounds.maxX - safeBounds.minX) / 2
			: printAreaBounds.width / 2;
		const containerCenterY = safeBounds
			? safeBounds.minY + (safeBounds.maxY - safeBounds.minY) / 2
			: printAreaBounds.height / 2;
		dragGeometryRef.current = {
			ready: true,
			containerCenterX,
			containerCenterY,
			safeBounds,
		};
	}

	function copyFrameToClipboard(frame, { notify = true } = {}) {
		if (!frame) return false;
		copiedElementRef.current = JSON.parse(JSON.stringify(frame));
		pasteCountRef.current = 0;
		if (notify) messageApi.success("Frame copied.");
		return true;
	}
	copyFrameToClipboardRef.current = copyFrameToClipboard;

	function pasteFrameFromClipboard({
		anchorClientX = null,
		anchorClientY = null,
		notify = true,
	} = {}) {
		const source = copiedElementRef.current;
		if (!source) {
			if (notify) messageApi.warning("Copy a frame first.");
			return null;
		}

		const width = Math.max(24, Number(source.width) || 160);
		const height = Math.max(24, Number(source.height) || 90);
		const offset = 16 + Math.min(5, pasteCountRef.current) * 8;
		let nextX = Number(source.x) + offset;
		let nextY = Number(source.y) + offset;

		if (printAreaRef.current) {
			const rect = printAreaRef.current.getBoundingClientRect();
			if (
				Number.isFinite(anchorClientX) &&
				Number.isFinite(anchorClientY)
			) {
				nextX = anchorClientX - rect.left - width / 2;
				nextY = anchorClientY - rect.top - height / 2;
			}
			const safeBounds = resolvePrintifySafeBounds(
				rect.width,
				rect.height,
				printifySafeInsetPercent
			);
			const clampedPoint = clampElementPositionWithinBounds(
				nextX,
				nextY,
				width,
				height,
				safeBounds
			);
			nextX = clampedPoint.x;
			nextY = clampedPoint.y;
		}

		const newElementId = Date.now() + Math.floor(Math.random() * 1000);
		const cloned = {
			...source,
			id: newElementId,
			x: nextX,
			y: nextY,
			width,
			height,
			wasReset: false,
			isAutoGenerated: false,
		};
		delete cloned.autoKind;

		setElements((prev) => [...prev, cloned]);
		setSelectedElementId(newElementId);
		pasteCountRef.current += 1;
		if (notify) messageApi.success("Frame pasted.");
		return newElementId;
	}
	pasteFrameFromClipboardRef.current = pasteFrameFromClipboard;

	function handleElementContextMenu(event, frame) {
		event.preventDefault();
		event.stopPropagation();
		if (!frame?.id) return;
		setSelectedElementId(frame.id);
		openFrameContextMenu(event, frame.id);
	}

	function handlePrintAreaContextMenu(event) {
		event.preventDefault();
		openFrameContextMenu(event, selectedElementId || null);
	}

	function handleContextMenuCopy() {
		const frameId = frameContextMenu.targetId || selectedElementId;
		const target = elements.find((item) => item.id === frameId);
		if (!target) {
			messageApi.warning("Select a frame to copy.");
			hideFrameContextMenu();
			return;
		}
		copyFrameToClipboard(target);
		hideFrameContextMenu();
	}

	function handleContextMenuPaste() {
		pasteFrameFromClipboard({
			anchorClientX: frameContextMenu.x,
			anchorClientY: frameContextMenu.y,
		});
		hideFrameContextMenu();
	}

	function handleMobileDuplicateFrame() {
		if (!isMobile) return;
		const selected = elements.find((item) => item.id === selectedElementId);
		if (!selected) {
			messageApi.warning("Select a frame first.");
			return;
		}
		copyFrameToClipboard(selected, { notify: false });
		pasteFrameFromClipboard({ notify: false });
		messageApi.success("Frame duplicated.");
	}

	function updateDesignElement(elId, updater) {
		if (!elId) return;
		setElements((prev) =>
			prev.map((item) => {
				if (item.id !== elId) return item;
				const updated =
					typeof updater === "function" ? updater(item) : { ...item, ...updater };
				const geometryChanged =
					updated.x !== item.x ||
					updated.y !== item.y ||
					updated.width !== item.width ||
					updated.height !== item.height;
				if (!geometryChanged) return updated;

				const safeBounds = getActivePrintifySafeBoundsRef.current();
				if (!safeBounds) return updated;
				const clamped = clampElementRectWithinBounds(
					{
						x: updated.x,
						y: updated.y,
						width: updated.width,
						height: updated.height,
					},
					safeBounds
				);
				return {
					...updated,
					x: clamped.x,
					y: clamped.y,
					width: clamped.width,
					height: clamped.height,
				};
			})
		);
	}

	function scaleSelectedElement(factor = 1) {
		updateDesignElement(selectedElementId, (item) => {
			const safeFactor = clampNumber(Number(factor) || 1, 0.65, 1.35);
			const nextWidth = Math.max(24, item.width * safeFactor);
			const nextHeight = Math.max(24, item.height * safeFactor);
			return {
				...item,
				x: item.x + (item.width - nextWidth) / 2,
				y: item.y + (item.height - nextHeight) / 2,
				width: nextWidth,
				height: nextHeight,
				isAutoGenerated: false,
			};
		});
	}

	function adjustSelectedTextFont(delta = 0) {
		updateDesignElement(selectedElementId, (item) => {
			if (item.type !== "text") return item;
			const nextFontSize = clampNumber(
				(Number(item.fontSize) || 24) + delta,
				8,
				96
			);
			setFontSize(nextFontSize);
			return {
				...item,
				fontSize: nextFontSize,
				isAutoGenerated: false,
			};
		});
	}

	function adjustSelectedBorderRadius(delta = 0) {
		updateDesignElement(selectedElementId, (item) => {
			const nextRadius = clampNumber(
				(Number(item.borderRadius) || 0) + delta,
				0,
				999
			);
			setBorderRadius(nextRadius);
			return {
				...item,
				borderRadius: nextRadius,
				isAutoGenerated: false,
			};
		});
	}

	function renderMobileSelectedFrameControls() {
		if (!isMobile || !selectedElement) return null;
		const isText = selectedElement.type === "text";
		return (
			<MobileFrameControls
				className='noScreenshot pod-mobile-frame-controls'
				onMouseDown={(event) => event.stopPropagation()}
				onTouchStart={(event) => event.stopPropagation()}
			>
				<MobileFrameControlsHeader>
					<span>{isText ? "Selected Text" : "Selected Image"}</span>
					<MobileFrameControlsHeaderActions>
						<Button size='small' onClick={() => setSelectedElementId(null)}>
							Done
						</Button>
						<Button
							size='small'
							icon={<DeleteOutlined />}
							danger
							onClick={() => deleteSelectedElement(selectedElement.id)}
						>
							Delete
						</Button>
					</MobileFrameControlsHeaderActions>
				</MobileFrameControlsHeader>
				<MobileFrameControlGrid>
					<Button onClick={() => scaleSelectedElement(0.88)}>Smaller</Button>
					<Button onClick={() => scaleSelectedElement(1.12)}>Larger</Button>
					<Button
						onClick={() => {
							copyFrameToClipboard(selectedElement, { notify: false });
							pasteFrameFromClipboard({ notify: false });
						}}
					>
						Duplicate
					</Button>
					<Button onClick={() => handleResetStyling(selectedElement.id)}>
						Reset
					</Button>
				</MobileFrameControlGrid>

				{isText ? (
					<>
						<MobileFrameControlGrid>
							<Button
								icon={<DownOutlined />}
								onClick={() => adjustSelectedTextFont(-2)}
							>
								Font Size
							</Button>
							<Button
								icon={<UpOutlined />}
								onClick={() => adjustSelectedTextFont(2)}
							>
								Font Size
							</Button>
							<MobileColorField>
								<span>Color</span>
								<Input
									type='color'
									aria-label='Text color'
									value={selectedElement.color || "#000000"}
									onChange={(event) => {
										const nextColor = event.target.value;
										setTextColor(nextColor);
										updateDesignElement(selectedElement.id, {
											color: nextColor,
											isAutoGenerated: false,
										});
									}}
								/>
							</MobileColorField>
							<MobileColorField>
								<span>Fill</span>
								<Input
									type='color'
									aria-label='Fill color'
									value={
										selectedElement.backgroundColor &&
										selectedElement.backgroundColor !== "transparent"
											? selectedElement.backgroundColor
											: "#ffffff"
									}
									onChange={(event) =>
										updateDesignElement(selectedElement.id, {
											backgroundColor: event.target.value,
											backgroundImage: "none",
											isAutoGenerated: false,
										})
									}
								/>
							</MobileColorField>
						</MobileFrameControlGrid>
						<Select
							aria-label='Font family'
							value={selectedElement.fontFamily || "Arial"}
							onChange={(value) => {
								setFontFamily(value);
								updateDesignElement(selectedElement.id, {
									fontFamily: value,
									isAutoGenerated: false,
								});
							}}
						>
							<Option value='Arial'>Arial</Option>
							<Option value='Times New Roman'>Times New Roman</Option>
							<Option value='Courier'>Courier</Option>
							<Option value='Georgia'>Georgia</Option>
							<Option value='Verdana'>Verdana</Option>
							<Option value='Allura'>Allura</Option>
							<Option value='Dancing Script'>Dancing Script</Option>
							<Option value='Great Vibes'>Great Vibes</Option>
							<Option value='Lobster'>Lobster</Option>
						</Select>
					</>
				) : (
					<MobileFrameControlGrid>
						<Button onClick={() => adjustSelectedBorderRadius(-8)}>
							Less Round
						</Button>
						<Button onClick={() => adjustSelectedBorderRadius(8)}>
							More Round
						</Button>
						<Button onClick={() => handleRemoveBgToggle(selectedElement.id)}>
							{selectedElement.bgRemoved ? "Restore original" : "Remove background"}
						</Button>
					</MobileFrameControlGrid>
				)}
			</MobileFrameControls>
		);
	}


	useEffect(() => {
		if (!frameContextMenu.visible) return undefined;
		const hideOnOutsidePointer = (event) => {
			if (frameContextMenuRef.current?.contains(event.target)) return;
			hideFrameContextMenuRef.current();
		};
		const hideOnEscape = (event) => {
			if (event.key === "Escape") hideFrameContextMenuRef.current();
		};
		const hideOnViewportChange = () => hideFrameContextMenuRef.current();

		document.addEventListener("mousedown", hideOnOutsidePointer);
		document.addEventListener("touchstart", hideOnOutsidePointer, {
			passive: true,
		});
		window.addEventListener("resize", hideOnViewportChange);
		window.addEventListener("scroll", hideOnViewportChange, true);
		window.addEventListener("keydown", hideOnEscape);

		return () => {
			document.removeEventListener("mousedown", hideOnOutsidePointer);
			document.removeEventListener("touchstart", hideOnOutsidePointer);
			window.removeEventListener("resize", hideOnViewportChange);
			window.removeEventListener("scroll", hideOnViewportChange, true);
			window.removeEventListener("keydown", hideOnEscape);
		};
	}, [frameContextMenu.visible]);

	useEffect(() => {
		const safeBounds = getActivePrintifySafeBoundsRef.current();
		if (!safeBounds) return;
		setElements((prev) => {
			let changed = false;
			const next = prev.map((item) => {
				const clamped = clampElementRectWithinBounds(
					{
						x: item.x,
						y: item.y,
						width: item.width,
						height: item.height,
					},
					safeBounds
				);
				if (
					clamped.x === item.x &&
					clamped.y === item.y &&
					clamped.width === item.width &&
					clamped.height === item.height
				) {
					return item;
				}
				changed = true;
				return {
					...item,
					x: clamped.x,
					y: clamped.y,
					width: clamped.width,
					height: clamped.height,
				};
			});
			return changed ? next : prev;
		});
	}, [printifySafeInsetPercent, printAreaFrame, product?._id]);

	function handleRndDrag(e, data, elId) {
		const theElement = elements.find((x) => x.id === elId);
		if (!theElement) return;
		if (!dragGeometryRef.current.ready) {
			captureCurrentDragGeometry();
		}
		const geometry = dragGeometryRef.current;
		const safeBounds = geometry.safeBounds;
		if (!safeBounds) return;
		const clampedPoint = clampElementPositionWithinBounds(
			data.x,
			data.y,
			theElement.width,
			theElement.height,
			safeBounds
		);

		const elementCenterX = clampedPoint.x + theElement.width / 2;
		const elementCenterY = clampedPoint.y + theElement.height / 2;
		const isCenteredVertically =
			Math.abs(elementCenterX - geometry.containerCenterX) < 6;
		const isCenteredHorizontally =
			Math.abs(elementCenterY - geometry.containerCenterY) < 6;
		queueCenterGuides({
			vertical: isCenteredVertically,
			horizontal: isCenteredHorizontally,
		});
		const alignmentThreshold = 6;
		const movingAnchorsX = [
			clampedPoint.x,
			clampedPoint.x + theElement.width / 2,
			clampedPoint.x + theElement.width,
		];
		const movingAnchorsY = [
			clampedPoint.y,
			clampedPoint.y + theElement.height / 2,
			clampedPoint.y + theElement.height,
		];
		let bestVerticalGuide = null;
		let bestVerticalDiff = Infinity;
		let bestHorizontalGuide = null;
		let bestHorizontalDiff = Infinity;
		elements
			.filter((item) => item.id !== elId)
			.forEach((item) => {
				const candidateAnchorsX = [
					item.x,
					item.x + item.width / 2,
					item.x + item.width,
				];
				const candidateAnchorsY = [
					item.y,
					item.y + item.height / 2,
					item.y + item.height,
				];
				movingAnchorsX.forEach((movingAnchorX) => {
					candidateAnchorsX.forEach((candidateAnchorX) => {
						const diff = Math.abs(movingAnchorX - candidateAnchorX);
						if (diff <= alignmentThreshold && diff < bestVerticalDiff) {
							bestVerticalDiff = diff;
							bestVerticalGuide = candidateAnchorX;
						}
					});
				});
				movingAnchorsY.forEach((movingAnchorY) => {
					candidateAnchorsY.forEach((candidateAnchorY) => {
						const diff = Math.abs(movingAnchorY - candidateAnchorY);
						if (diff <= alignmentThreshold && diff < bestHorizontalDiff) {
							bestHorizontalDiff = diff;
							bestHorizontalGuide = candidateAnchorY;
						}
					});
				});
			});
		queueElementAlignmentGuides({
			vertical: bestVerticalGuide,
			horizontal: bestHorizontalGuide,
		});
		queueDragPositionCommit(elId, clampedPoint.x, clampedPoint.y);
	}

	function handleRndDragStop(e, data, elId) {
		dragSessionRef.current = false;
		dragGeometryRef.current.ready = false;
		hideCenterGuidesImmediate();
		clearPendingDragPositionRaf();
		commitElementDragPosition(elId, data.x, data.y);
		if (isMobile) setSelectedElementId(elId);
		dragLastPositionRef.current = { elementId: null, x: null, y: null };
	}

	function handleRndResizeStop(e, direction, ref, delta, position, elId) {
		const newWidth = parseInt(ref.style.width, 10);
		const newHeight = parseInt(ref.style.height, 10);
		setElements((prev) =>
			prev.map((item) =>
				item.id === elId
					? (() => {
							const safeBounds = getActivePrintifySafeBounds();
							if (!safeBounds) {
								return {
									...item,
									x: position.x,
									y: position.y,
									width: newWidth,
									height: newHeight,
								};
							}
							const clamped = clampElementRectWithinBounds(
								{
									x: position.x,
									y: position.y,
									width: newWidth,
									height: newHeight,
								},
								safeBounds
							);
							return {
								...item,
								x: clamped.x,
								y: clamped.y,
								width: clamped.width,
								height: clamped.height,
							};
						})()
					: item
			)
		);
	}

	const DRAGGABLE_REGION_CLASS = "drag-handle";

	function onRotationStart(evt, elId) {
		evt.stopPropagation();
		evt.preventDefault();
		rotationData.current.rotatingElementId = elId;
		const el = elements.find((x) => x.id === elId);
		if (!el) return;
		setIsRotating(true);

		const printAreaBounds = printAreaRef.current.getBoundingClientRect();
		const centerX = printAreaBounds.left + el.x + el.width / 2;
		const centerY = printAreaBounds.top + el.y + el.height / 2;

		const pointer = getPointerXY(evt);
		const angleToPointer = Math.atan2(pointer.y - centerY, pointer.x - centerX);
		rotationData.current.startAngle = angleToPointer;
		rotationData.current.startRotation = el.rotation || 0;

		document.addEventListener("mousemove", onRotationMove, { passive: false });
		document.addEventListener("touchmove", onRotationMove, { passive: false });
		document.addEventListener("mouseup", onRotationEnd, { passive: false });
		document.addEventListener("touchend", onRotationEnd, { passive: false });
	}

	function onRotationMove(evt) {
		const { rotatingElementId, startAngle, startRotation } =
			rotationData.current;
		if (!rotatingElementId) return;
		evt.preventDefault();

		const el = elements.find((x) => x.id === rotatingElementId);
		if (!el) return;

		const printAreaBounds = printAreaRef.current.getBoundingClientRect();
		const centerX = printAreaBounds.left + el.x + el.width / 2;
		const centerY = printAreaBounds.top + el.y + el.height / 2;

		const pointer = getPointerXY(evt);
		const angleNow = Math.atan2(pointer.y - centerY, pointer.x - centerX);
		const diff = angleNow - startAngle;
		const newRotationDeg = startRotation + diff * (180 / Math.PI);

		setElements((prev) =>
			prev.map((item) =>
				item.id === rotatingElementId
					? { ...item, rotation: newRotationDeg }
					: item
			)
		);
	}

	function onRotationEnd() {
		setIsRotating(false);
		rotationData.current = {
			rotatingElementId: null,
			startAngle: 0,
			startRotation: 0,
		};
		document.removeEventListener("mousemove", onRotationMove);
		document.removeEventListener("touchmove", onRotationMove);
		document.removeEventListener("mouseup", onRotationEnd);
		document.removeEventListener("touchend", onRotationEnd);
	}
	onRotationEndRef.current = onRotationEnd;

	useEffect(() => {
		const hardStopDragSession = (event) => {
			if (!dragSessionRef.current && !rotationData.current.rotatingElementId) return;
			const last = dragLastPositionRef.current;
			if (
				dragSessionRef.current &&
				last?.elementId &&
				Number.isFinite(last.x) &&
				Number.isFinite(last.y)
			) {
				clearPendingDragPositionRafRef.current();
				commitElementDragPositionRef.current(last.elementId, last.x, last.y);
			}
			dragSessionRef.current = false;
			dragGeometryRef.current.ready = false;
			dragLastPositionRef.current = { elementId: null, x: null, y: null };
			hideCenterGuidesImmediateRef.current();
			if (rotationData.current.rotatingElementId) {
				onRotationEndRef.current();
			}
			const eventType = String(event?.type || "").toLowerCase();
			const shouldForceRelease = eventType === "touchcancel" || eventType === "blur";
			if (shouldForceRelease) {
				setForceDragRelease(true);
				if (dragReleaseTimerRef.current) {
					clearTimeout(dragReleaseTimerRef.current);
				}
				dragReleaseTimerRef.current = setTimeout(() => {
					setForceDragRelease(false);
				}, 0);
			}
		};

		window.addEventListener("mouseup", hardStopDragSession, true);
		window.addEventListener("pointerup", hardStopDragSession, true);
		window.addEventListener("touchend", hardStopDragSession, true);
		window.addEventListener("touchcancel", hardStopDragSession, true);
		window.addEventListener("blur", hardStopDragSession);

		return () => {
			window.removeEventListener("mouseup", hardStopDragSession, true);
			window.removeEventListener("pointerup", hardStopDragSession, true);
			window.removeEventListener("touchend", hardStopDragSession, true);
			window.removeEventListener("touchcancel", hardStopDragSession, true);
			window.removeEventListener("blur", hardStopDragSession);
			clearPendingDragPositionRafRef.current();
			if (dragReleaseTimerRef.current) {
				clearTimeout(dragReleaseTimerRef.current);
			}
			if (centerGuideRafRef.current) {
				window.cancelAnimationFrame(centerGuideRafRef.current);
			}
		};
	}, []);

	function getPointerXY(evt) {
		if (evt.touches && evt.touches.length > 0) {
			return { x: evt.touches[0].clientX, y: evt.touches[0].clientY };
		}
		return { x: evt.clientX, y: evt.clientY };
	}

	function getVariantPrice() {
		if (!product || !product.variants) return 0;
		const matchingVariant = findMatchingPodVariant(product, {
			variantId: order.variant_id,
			color: selectedColor,
			size: selectedSize,
			scent: selectedScent,
		});
		if (matchingVariant && typeof matchingVariant.price === "number") {
			return parseFloat(matchingVariant.price / 100);
		}
		if (typeof product.price === "number") {
			return parseFloat(product.price);
		}
		return 0;
	}
	const displayedPrice = `$${getVariantPrice().toFixed(2)}`;

	// Filter the images based on color
	const filteredImages = useMemo(() => {
		if (!product) return [];
		const colorOpt = findProductOption(product, "color");
		const sourceImages = Array.isArray(product.images) ? product.images : [];
		const sortBySurface = (images) =>
			[...images]
				.sort(
					(left, right) =>
						scoreMockupImageForSurface(right, activePrintAreaPosition, product) -
						scoreMockupImageForSurface(left, activePrintAreaPosition, product)
				)
				.slice(0, 6);
		if (activeProductKind === "mug") {
			const variantPhotos = sourceImages.filter((image) =>
				image.variant_ids?.some((id) => String(id) === String(activeVariantId))
			);
			const photos = variantPhotos.length ? variantPhotos : sourceImages;
			const selectedPhoto = photos.find((image) => getMockupCameraLabel(image) === mugQuickPlacementPreset);
			return selectedPhoto
				? [selectedPhoto, ...sortBySurface(photos.filter((image) => image.src !== selectedPhoto.src))].slice(0, 6)
				: sortBySurface(photos);
		}
		if (!selectedColor || !colorOpt) {
			return sortBySurface(sourceImages);
		}
		function numOrStr(x) {
			return typeof x === "number" ? x : parseInt(x, 10);
		}
		const colorVal = findProductOptionValue(product, "color", selectedColor);
		if (!colorVal) return sortBySurface(sourceImages);

		const matchingVars = product.variants.filter((v) => {
			const varIds = v.options.map(numOrStr);
			return varIds.includes(numOrStr(colorVal.id));
		});
		const matchingIds = matchingVars.map((mv) => mv.id);
		const filtered = sourceImages.filter((img) =>
			img.variant_ids.some((id) => matchingIds.includes(id))
		);
		return filtered.length ? sortBySurface(filtered) : sortBySurface(sourceImages);
	}, [activePrintAreaPosition, activeProductKind, activeVariantId, mugQuickPlacementPreset, product, selectedColor]);

	const sliderSettings = {
		ref: sliderRef,
		dots: true,
		adaptiveHeight: true,
		infinite: false,
		speed: 500,
		slidesToShow: 1,
		slidesToScroll: 1,
		initialSlide: 0,
		draggable: false,
		swipe: false,
		touchMove: false,
	};
	useEffect(() => {
		if (sliderRef.current) {
			sliderRef.current.slickGoTo(0);
		}
	}, [filteredImages]);

	// Keep order updated
	useEffect(() => {
		const texts = elements
			.filter((el) => el.type === "text")
			.map((el) => ({
				text: el.text,
				color: el.color,
				background_color: el.backgroundColor,
				font_family: el.fontFamily,
				font_size: el.fontSize,
				font_weight: el.fontWeight,
				font_style: el.fontStyle,
				border_radius: el.borderRadius,
				rotation: el.rotation,
				position: { x: el.x, y: el.y },
				was_reset: el.wasReset || false,
			}));
		const images = elements
			.filter((el) => el.type === "image")
			.map((el) => ({
				image_url: el.src,
				position: { x: el.x, y: el.y },
				width: el.width,
				height: el.height,
				rotation: el.rotation,
				border_radius: el.borderRadius || 0,
				bg_removed: el.bgRemoved || false,
				was_reset: el.wasReset || false,
			}));
		setOrder((prev) => ({
			...prev,
			customizations: { texts, images },
		}));
	}, [elements]);

	// Global click => deselect
	useEffect(() => {
		function handleGlobalClick(e) {
			if (!selectedElementId) return;
			if (
				e.target.closest(".rnd-element") ||
				e.target.closest(".text-toolbar") ||
				e.target.closest(".image-toolbar") ||
				e.target.closest(".pod-mobile-toolbar") ||
				e.target.closest(".pod-mobile-frame-controls") ||
				e.target.closest(".ant-popover") ||
				e.target.closest(".ant-select-dropdown") ||
				e.target.closest(".ant-dropdown")
			) {
				return;
			}
			setSelectedElementId(null);
		}
		document.addEventListener("mousedown", handleGlobalClick);
		document.addEventListener("touchstart", handleGlobalClick);
		return () => {
			document.removeEventListener("mousedown", handleGlobalClick);
			document.removeEventListener("touchstart", handleGlobalClick);
		};
	}, [selectedElementId]);

	const [isCheckoutModalVisible, setIsCheckoutModalVisible] = useState(false);
	const [previewModal, setPreviewModal] = useState(null);
	const [previewCapturePending, setPreviewCapturePending] = useState(false);
	const [printifyPreviewPending, setPrintifyPreviewPending] = useState(false);
	const visiblePreviewRef = useRef(null);
	const previewCaptureRef = useRef(null);
	const printifyRequestRef = useRef(null);
	const previewDraftRef = useRef(null);
	const previewMountedRef = useRef(false);
	const isPrintifyPreview = previewModal?.request.mode === "printify";
	const isPreviewLoading = previewModal?.status === "loading";
	const previewImages = previewModal?.images || [];
	const isLocalPreviewFallback = isPrintifyPreview && previewModal.status === "unavailable" && previewImages.length > 0;

	function releasePreviewDraft() {
		const draft = previewDraftRef.current;
		previewDraftRef.current = null;
		cleanupPrintifyPreviewDraft(draft);
	}

	function handleClosePreviewModal() {
		visiblePreviewRef.current = null;
		setPreviewModal(null);
		releasePreviewDraft();
	}

	const handlePreviewModalAddToCart = async () => {
		const request = visiblePreviewRef.current;
		const added = await handleAddToCart();
		if (added && visiblePreviewRef.current === request) handleClosePreviewModal();
	};

	function trackPreviewDesignClick(variantContext = {}) {
		const rawTrackingPayload = {
			content_name: product?.title || product?.productName || "Custom gift",
			content_ids: commerceItem ? [commerceItem.item_id] : [],
			content_type: "product",
			currency: "USD",
			value: Number.parseFloat(`${displayedPrice || ""}`.replace(/[^0-9.]/g, "")) || undefined,
			variant_id:
				variantContext?.matchingVariant?.id || order?.variant_id || undefined,
			occasion: selectedOccasion || undefined,
			color: selectedColor || undefined,
			size: selectedSize || undefined,
			scent: selectedScent || undefined,
			print_area: activePrintAreaPosition || undefined,
			design_text_layers: elements.filter((item) => item.type === "text").length,
			design_image_layers: elements.filter((item) => item.type === "image").length,
		};
		const trackingPayload = {};
		Object.keys(rawTrackingPayload).forEach((key) => {
			const value = rawTrackingPayload[key];
			if (value == null) return;
			if (Array.isArray(value) && value.length === 0) return;
			trackingPayload[key] = value;
		});

		try {
			if (typeof window !== "undefined" && typeof window.gtag === "function") {
				window.gtag("event", "preview_design_click", {
					event_category: "Print On Demand",
					label: trackingPayload.content_name,
					...trackingPayload,
				});
			} else if (ReactGA && typeof ReactGA.event === "function") {
				ReactGA.event({
					category: "Print On Demand",
					action: "preview_design_click",
					label: trackingPayload.content_name,
					value: trackingPayload.value,
				});
			}
		} catch {}

		try {
			if (ReactPixel && typeof ReactPixel.trackCustom === "function") {
				ReactPixel.trackCustom("PreviewDesignClicked", trackingPayload);
			} else if (ReactPixel && typeof ReactPixel.track === "function") {
				ReactPixel.track("CustomizeProduct", {
					...trackingPayload,
					action: "Preview Design Clicked",
				});
			}
		} catch {}
	}

	useEffect(() => {
		previewMountedRef.current = true;
		setPreviewModal(null);
		setPreviewCapturePending(false);
		return () => {
			previewMountedRef.current = false;
			visiblePreviewRef.current = null;
			previewCaptureRef.current = null;
			releasePreviewDraft();
		};
	}, [productId]);

	async function handleAddToCart() {
		if (previewCaptureRef.current) return false;
		/* â”€â”€ StepÂ 0: remove default placeholder text, if still present â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
		setElements((prev) => {
			const next = prev.filter(
				(el) =>
					!(el.type === "text" && el.text.trim() === "Start typing here...")
			);
			elementsRef.current = next;
			return next;
		});
		// wait a tick so the DOM reflects the removal before capture
		await new Promise((res) => setTimeout(res, 50));

		/* â”€â”€ early guards â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
		if (isAddToCartDisabled) return false;
		const variantContext = buildSelectedVariantContext(product);
		const resolvedVariantId =
			variantContext?.matchingVariant?.id || order.variant_id || null;
		if (!resolvedVariantId) {
			messageApi.warning("Please select required options before adding to cart.");
			return false;
		}
		setIsAddToCartDisabled(true);
		const captureElements = await normalizeDesignElementsForCapture();

		/* â”€â”€ StepÂ 1: deselect everything (so outlines arenâ€™t captured) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
		const previouslySelected = selectedElementId;
		setSelectedElementId(null);
		await new Promise((res) => setTimeout(res, 50));

		/* â”€â”€ StepÂ 2: try to capture screenshots (html2canvas â†’ domâ€‘toâ€‘image) â”€â”€â”€â”€ */
		let bareUrl, finalUrl;
		let bareCaptureAsset = null;
		try {
			const screenshotOptions = {
				scale: isMobile ? 2 : 3,
				useCORS: true,
				allowTaint: false,
				ignoreElements: (el) => el.classList?.contains("noScreenshot"),
				backgroundColor: null,
			};

			/* bare printâ€‘area only */
			const bareCaptureNode = getBareDesignCaptureNode();
			if (!bareCaptureNode) {
				throw new Error("Design capture area is not ready yet.");
			}
			bareCaptureAsset = await capturePrintArtwork(bareCaptureNode, captureElements, screenshotOptions);
			bareUrl = (await uploadPrintCanvas(bareCaptureAsset.uploadCanvas)).url;

			/* final overlay (base image + user elements) */
			await prepareCaptureNode(designOverlayRef.current);
			const finalCanvas = await renderCanvas(
				designOverlayRef.current,
				screenshotOptions
			);
			const finalDataURL = await compressCanvas(finalCanvas, {
				mimeType: "image/jpeg",
				quality: 0.9,
			});
			const finalUpload = await uploadPodArtwork(finalDataURL);
			finalUrl = finalUpload.url;
		} catch (errHtml) {
			console.warn("html2canvas failed, falling back â€¦", errHtml);
			try {
				const domOptions = {
					quality: 0.9,
					bgcolor: null,
					style: { transform: "scale(2)", transformOrigin: "top left" },
					filter: (node) => !node.classList?.contains("noScreenshot"),
				};

				const domtoimage = await getDomToImage();
				if (!bareUrl) {
					const bareCaptureNode = getBareDesignCaptureNode();
					if (!bareCaptureNode) {
						throw new Error("Design capture area is not ready yet.");
					}
					await prepareCaptureNode(bareCaptureNode);
					const bareCaptureRect = bareCaptureNode.getBoundingClientRect();
					const contentBoundsNormalized = getNormalizedContentBounds(
						captureElements,
						bareCaptureRect.width,
						bareCaptureRect.height
					);
					const bareBlob = await domtoimage.toBlob(
						bareCaptureNode,
						domOptions
					);
					bareCaptureAsset = withCandleLabel(buildPodBareCaptureAsset(
						await blobToCanvas(bareBlob),
						{
							targetAspectRatio: activeCaptureAspectRatio,
							projection: activeCaptureProjection,
							contentBoundsNormalized,
							placementMode: shouldUseDirectWrapCapturePlacement(
								product || {},
								activePrintAreaPosition
							)
								? "direct-wrap"
								: "projected",
						}
					));
					const bareCanvas = bareCaptureAsset?.uploadCanvas;
					const bareDataURL = await compressCanvas(bareCanvas, {
						mimeType: "image/png",
						quality: 1,
					});
					bareUrl = (
						await uploadPodArtwork(bareDataURL)
					).url;
				}

				await prepareCaptureNode(designOverlayRef.current);
				const finalBlob = await domtoimage.toBlob(
					designOverlayRef.current,
					domOptions
				);
				const finalCanvas = await blobToCanvas(finalBlob);
				const finalDataURL = await compressCanvas(finalCanvas, {
					mimeType: "image/jpeg",
					quality: 0.9,
				});
				finalUrl = (
					await uploadPodArtwork(finalDataURL)
				).url;
			} catch (errDom) {
				console.error("All screenshot attempts failed.", errDom);
				messageApi.error(
					"Screenshot attempts failed. Please refresh the page or try another device."
				);
				setSelectedElementId(previouslySelected);
				setIsAddToCartDisabled(false);
				return false;
			}
		}

		/* â”€â”€ guard: both URLs must exist â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
		if (!bareUrl || !finalUrl) {
			messageApi.error(
				"Screenshot attempts failed. Please refresh the page or try another device."
			);
			setSelectedElementId(previouslySelected);
			setIsAddToCartDisabled(false);
			return false;
		}

		/* â”€â”€ StepÂ 3: rebuild variantâ€‘price info, assemble customDesign payload â”€â”€ */
		const {
			colorValue,
			sizeValue,
			scentValue,
			matchingVariant,
			finalPrice,
			finalPriceAfterDiscount,
			variantImage,
			colorLabel,
			sizeLabel,
			scentLabel,
		} = variantContext;
		const customDesign = {
			bareScreenshotUrl: bareUrl,
			finalScreenshotUrl: finalUrl,
			mockupPreviewUrl: finalUrl,
			mockupPreviewImages: [finalUrl],
			originalPrintifyImageURL: variantImage,
			occasion: selectedOccasion,
			giftName: selectedGiftName,
			designStyle,
			giftMessage: designStyle === "scratch" ? "" : buildGiftMessage(selectedOccasion, selectedGiftName),
			size: sizeLabel,
			color: colorLabel,
			scent: scentLabel,
			printArea: activePrintAreaPosition,
			isFullPrintAreaCapture:
				bareCaptureAsset?.isFullPrintAreaCapture !== false,
			placementParams:
				bareCaptureAsset?.placementParams || {
					x: 0.5,
					y: 0.5,
					scale: 1,
					angle: 0,
				},
			PrintifyProductId: product.printifyProductDetails?.id || null,
			variantId: matchingVariant?.id || order.variant_id || null,
			variantSku: matchingVariant?.sku || "",
			variantTitle: matchingVariant?.title || "",
			customizations: JSON.parse(
				JSON.stringify(order.customizations || { texts: [], images: [] })
			),
			elements: captureElements.map((element) => ({
				id: element.id,
				type: element.type,
				text: element.text || "",
				src: element.src || "",
				x: element.x,
				y: element.y,
				width: element.width,
				height: element.height,
				rotation: element.rotation || 0,
				color: element.color || "",
				backgroundColor: element.backgroundColor || "",
				fontFamily: element.fontFamily || "",
				fontSize: element.fontSize || 0,
				fontWeight: element.fontWeight || "",
				fontStyle: element.fontStyle || "",
				borderRadius: element.borderRadius || 0,
				bgRemoved: !!element.bgRemoved,
				wasReset: !!element.wasReset,
			})),
			variants: {
				color: colorValue
					? {
							...colorValue,
							label: colorLabel,
					  }
					: null,
				size: sizeValue
					? {
							...sizeValue,
							label: sizeLabel,
					  }
					: null,
				scent: scentValue
					? {
							...scentValue,
							label: scentLabel,
					  }
					: null,
			},
		};

		const chosenProductAttributes = {
			SubSKU: String(Date.now()),
			color: colorLabel,
			size: sizeLabel,
			scent: scentLabel,
			variantId: matchingVariant?.id || order.variant_id || null,
			variantSku: matchingVariant?.sku || "",
			quantity: 999,
			productImages: [{ url: finalUrl }],
			price: finalPrice,
			priceAfterDiscount: finalPriceAfterDiscount,
		};

		/* â”€â”€ StepÂ 4: push to cart & emit analytics â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
		addToCart(
			product._id,
			colorLabel || selectedColor,
			1,
			product,
			chosenProductAttributes,
			customDesign
		);

		openSidebar2();
		messageApi.success("Added to cart with custom design!");

		/* â”€â”€ finally: restore selection & button state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
		setSelectedElementId(previouslySelected);
		setIsAddToCartDisabled(false);
		return true;
	}

	function updatePreview(request, updates) {
		setPreviewModal((modal) => modal?.request === request ? { ...modal, ...updates } : modal);
	}

	function finishPreviewCapture(request, previousSelection) {
		if (previewCaptureRef.current !== request) return;
		previewCaptureRef.current = null;
		setPreviewCapturePending(false);
		setSelectedElementId(previousSelection);
	}

	async function renderLocalPreview(screenshotOptions) {
		const node = designOverlayRef.current;
		if (!node) throw new Error("The product preview is still loading.");
		await prepareCaptureNode(node);
		let canvas;
		try {
			canvas = await renderCanvas(node, { ...screenshotOptions, backgroundColor: "#ffffff" });
		} catch {
			const domToImage = await getDomToImage();
			const blob = await domToImage.toBlob(node, {
				bgcolor: "#ffffff",
				filter: (element) => !element.classList?.contains("noScreenshot"),
			});
			canvas = await blobToCanvas(blob);
		}
		try {
			return await compressCanvas(canvas, { mimeType: "image/jpeg", quality: 0.9 });
		} finally {
			canvas.width = 1;
			canvas.height = 1;
		}
	}

	async function capturePrintifyPreviewArtwork(captureElements, screenshotOptions) {
		const node = getBareDesignCaptureNode();
		if (!node) throw new Error("The print area is still loading.");
		try {
			return await capturePrintArtwork(node, captureElements, screenshotOptions);
		} catch {
			const domToImage = await getDomToImage();
			await prepareCaptureNode(node);
			const { width, height } = node.getBoundingClientRect();
			const blob = await domToImage.toBlob(node, {
				quality: 1,
				bgcolor: null,
				style: { transform: "scale(2)", transformOrigin: "top left" },
				filter: (element) => !element.classList?.contains("noScreenshot"),
			});
			const canvas = await blobToCanvas(blob);
			const asset = withCandleLabel(buildPodBareCaptureAsset(canvas, {
				targetAspectRatio: activeCaptureAspectRatio,
				projection: activeCaptureProjection,
				contentBoundsNormalized: getNormalizedContentBounds(captureElements, width, height),
				placementMode: shouldUseDirectWrapCapturePlacement(product, activePrintAreaPosition) ? "direct-wrap" : "projected",
			}));
			if (asset.uploadCanvas !== canvas) {
				canvas.width = 1;
				canvas.height = 1;
			}
			return asset;
		}
	}

	async function requestPrintifyPreview(request, resolvedVariantId, artwork) {
		updatePreview(request, { message: "Preparing your artwork…" });
		const { url: bareUrl } = await uploadPrintCanvas(artwork.uploadCanvas);
		if (visiblePreviewRef.current !== request) return;

		updatePreview(request, { message: "Generating Printify mockups…" });
		// Keep observing the response after a modal close so a late draft ID can be cleaned up.
		const { data } = await axios.post(
			`${process.env.REACT_APP_API_URL}/preview-custom-design`,
			{
				blueprint_id: product.printifyProductDetails?.blueprint_id,
				print_provider_id: product.printifyProductDetails?.print_provider_id,
				variant_id: resolvedVariantId,
				design_image_url: bareUrl,
				bare_design_image_url: bareUrl,
				design_covers_print_area: artwork.designCoversPrintArea !== false,
				design_is_full_print_area_capture: artwork.isFullPrintAreaCapture !== false,
				force_source_placement: Boolean(artwork.forceSourcePlacement),
				preferred_position: activePrintAreaPosition,
				title: product.title || product.productName,
				print_areas: artwork.designCoversPrintArea === false
					? buildPodPlacementPrintAreas({
						variantId: resolvedVariantId,
						position: activePrintAreaPosition,
						placementParams: artwork.placementParams,
					})
					: product.printifyProductDetails?.print_areas || [],
			},
			{ timeout: 45000 }
		);
		const draft = getPrintifyPreviewDraft(data);
		if (visiblePreviewRef.current !== request) {
			cleanupPrintifyPreviewDraft(draft);
			return;
		}
		const images = data?.success !== false && Array.isArray(data?.preview_images)
			? [...new Set(data.preview_images.filter(isPrintifyPreviewImage))].slice(0, 3)
			: [];
		if (!images.length) {
			cleanupPrintifyPreviewDraft(draft);
			throw new Error("Printify returned no mockup images.");
		}
		previewDraftRef.current = draft;
		updatePreview(request, { status: "ready", images });
	}

	async function showPrintifyPreviewFallback(request, previousSelection, screenshotOptions) {
		previewCaptureRef.current = request;
		setPreviewCapturePending(true);
		setSelectedElementId(null);
		updatePreview(request, { message: "Preparing your local preview…" });
		try {
			const image = await renderLocalPreview(screenshotOptions);
			updatePreview(request, { status: "unavailable", images: image ? [image] : [] });
		} catch {
			updatePreview(request, { status: "unavailable" });
		} finally {
			finishPreviewCapture(request, previousSelection);
		}
	}

	async function handlePreviewDesign(mode = "local") {
		const fromPrintify = mode === "printify";
		if (visiblePreviewRef.current || previewCaptureRef.current || isAddToCartDisabled || uploadingImage ||
			(fromPrintify && printifyRequestRef.current)) return;

		const variantContext = buildSelectedVariantContext(product);
		const resolvedVariantId = variantContext?.matchingVariant?.id || order.variant_id || null;
		if (!resolvedVariantId) {
			messageApi.warning("Please select required options before previewing.");
			return;
		}
		trackPreviewDesignClick(variantContext);

		const request = { mode };
		visiblePreviewRef.current = request;
		previewCaptureRef.current = request;
		setPreviewCapturePending(true);
		if (fromPrintify) {
			printifyRequestRef.current = request;
			setPrintifyPreviewPending(true);
		}
		setPreviewModal({ request, status: "loading", images: [], message: "Preparing your design…" });

		const previouslySelected = selectedElementId;
		const screenshotOptions = {
			scale: isMobile ? 2 : 3,
			useCORS: true,
			allowTaint: false,
			ignoreElements: (element) => element.classList?.contains("noScreenshot"),
			backgroundColor: null,
		};
		try {
			let captured;
			try {
				const captureElements = await normalizeDesignElementsForCapture();
				if (visiblePreviewRef.current !== request) return;
				setSelectedElementId(null);
				await new Promise((resolve) => setTimeout(resolve, 50));
				if (visiblePreviewRef.current !== request) return;
				captured = fromPrintify
					? await capturePrintifyPreviewArtwork(captureElements, screenshotOptions)
					: await renderLocalPreview(screenshotOptions);
			} finally {
				finishPreviewCapture(request, previouslySelected);
			}
			if (visiblePreviewRef.current !== request) {
				if (captured?.uploadCanvas) {
					captured.uploadCanvas.width = 1;
					captured.uploadCanvas.height = 1;
				}
				return;
			}
			if (fromPrintify) {
				await requestPrintifyPreview(request, resolvedVariantId, captured);
			} else {
				updatePreview(request, captured ? { status: "ready", images: [captured] } : { status: "unavailable" });
			}
		} catch (error) {
			if (visiblePreviewRef.current === request) {
				console.warn("Could not prepare the gift preview.", error?.message);
				if (fromPrintify) {
					await showPrintifyPreviewFallback(request, previouslySelected, screenshotOptions);
				} else {
					updatePreview(request, { status: "unavailable" });
				}
			}
		} finally {
			if (printifyRequestRef.current === request) {
				printifyRequestRef.current = null;
				if (previewMountedRef.current) setPrintifyPreviewPending(false);
			}
		}
	}

	useEffect(() => {
		const isTypingTarget = (target) => {
			if (!target) return false;
			const tag = String(target.tagName || "").toLowerCase();
			if (tag === "input" || tag === "textarea" || tag === "select") return true;
			if (target.isContentEditable) return true;
			return false;
		};

		const handleCopyPasteShortcuts = (event) => {
			const withModifier = event.ctrlKey || event.metaKey;
			if (!withModifier) return;
			if (isTypingTarget(event.target)) return;

			const key = String(event.key || "").toLowerCase();
			if (key === "c") {
				const selected = elements.find((item) => item.id === selectedElementId);
				if (!selected) return;
				event.preventDefault();
				copyFrameToClipboardRef.current(selected);
				hideFrameContextMenuRef.current();
				return;
			}

			if (key === "v") {
				event.preventDefault();
				pasteFrameFromClipboardRef.current();
				hideFrameContextMenuRef.current();
			}
		};

		window.addEventListener("keydown", handleCopyPasteShortcuts);
		return () => {
			window.removeEventListener("keydown", handleCopyPasteShortcuts);
		};
	}, [elements, selectedElementId]);

	async function blobToCanvas(blob) {
		return new Promise((resolve, reject) => {
			const img = new Image();
			const url = URL.createObjectURL(blob);
			img.onload = () => {
				const canvas = document.createElement("canvas");
				canvas.width = img.width;
				canvas.height = img.height;
				const ctx = canvas.getContext("2d", { willReadFrequently: true });
				ctx.drawImage(img, 0, 0);
				URL.revokeObjectURL(url);
				resolve(canvas);
			};
			img.onerror = (err) => {
				URL.revokeObjectURL(url);
				reject(err);
			};
			img.src = url;
		});
	}

	async function waitForImagesReady(rootNode) {
		if (!rootNode || typeof rootNode.querySelectorAll !== "function") return;
		const imageNodes = Array.from(rootNode.querySelectorAll("img"));
		if (!imageNodes.length) return;

		await Promise.all(
			imageNodes.map(
				(img) =>
					new Promise((resolve) => {
						if (img.complete && (img.naturalWidth || 0) > 0) {
							resolve();
							return;
						}
						let settled = false;
						const finish = () => {
							if (settled) return;
							settled = true;
							img.removeEventListener("load", finish);
							img.removeEventListener("error", finish);
							resolve();
						};
						img.addEventListener("load", finish);
						img.addEventListener("error", finish);
						setTimeout(finish, 2500);
					}),
			),
		);
	}

	async function waitForFontsReady() {
		if (typeof document === "undefined" || !document.fonts?.ready) return;
		try {
			await document.fonts.ready;
		} catch {}
	}

	async function waitForNextPaint(frames = 2) {
		const totalFrames = Math.max(1, Number(frames) || 1);
		for (let index = 0; index < totalFrames; index += 1) {
			await new Promise((resolve) => {
				window.requestAnimationFrame(() => resolve());
			});
		}
	}

	async function capturePrintArtwork(node, layers, screenshotOptions) {
		await prepareCaptureNode(node);
		const { width, height } = node.getBoundingClientRect();
		if (!(width > 0 && height > 0)) throw new Error("The print area is still loading.");
		const options = {
			targetAspectRatio: activeCaptureAspectRatio,
			projection: activeCaptureProjection,
			contentBoundsNormalized: getNormalizedContentBounds(layers, width, height),
			placementMode: shouldUseDirectWrapCapturePlacement(product, activePrintAreaPosition)
				? "direct-wrap"
				: "projected",
		};
		const panel = getPodPlacementPanel(width, height, options);
		const crop = panel && getPodRasterCrop(options.contentBoundsNormalized, width, height);
		const rasterWidth = crop?.width || width;
		const rasterHeight = crop?.height || height;
		const providerWidth = Number(activePlaceholderLayout?.width) || 3400;
		const placementScale = crop ? clampNumber(panel.width * crop.width / width, 0.18, 2.6) : 1;
		const pixelBudget = layers.some(({ type }) => type === "image") ? 8_000_000 : 12_000_000;
		const scale = Math.min(
			providerWidth * placementScale / rasterWidth,
			4096 / Math.max(rasterWidth, rasterHeight),
			Math.sqrt(pixelBudget / (rasterWidth * rasterHeight)),
		);
		const raster = await renderCanvas(node, { ...screenshotOptions, ...(crop || {}), scale });
		if (!raster.width || !raster.height) throw new Error("Print artwork could not be rendered.");
		const asset = buildPodBareCaptureAsset(raster, {
			...options,
			...(crop && { sourceWidth: width, sourceHeight: height, capturedCrop: crop }),
		});
		if (asset.uploadCanvas !== raster) {
			raster.width = 1;
			raster.height = 1;
		}
		return withCandleLabel(asset);
	}

	function withCandleLabel(asset) {
		if (!showCandleLabel) return asset;
		const labelCanvas = buildPodCandlePrintCanvas(
			asset.uploadCanvas,
			asset.placementParams,
			activePlaceholderLayout?.width,
			activeCaptureAspectRatio,
		);
		asset.uploadCanvas.width = 1;
		asset.uploadCanvas.height = 1;
		return {
			uploadCanvas: labelCanvas,
			placementParams: { x: 0.5, y: 0.5, scale: 1, angle: 0 },
			designCoversPrintArea: true,
			isFullPrintAreaCapture: true,
			forceSourcePlacement: false,
		};
	}

	function getBareDesignCaptureNode() {
		return barePrintAreaRef.current || printAreaRef.current || bareDesignRef.current;
	}

	function syncBareDesignOverlaySize() {
		const liveOverlay = designOverlayRef.current;
		const bareOverlay = bareDesignRef.current;
		if (!liveOverlay || !bareOverlay) return;
		const rect = liveOverlay.getBoundingClientRect();
		const width = Math.round(rect.width || 0);
		const height = Math.round(rect.height || 0);
		if (!(width > 0) || !(height > 0)) return;
		bareOverlay.style.width = `${width}px`;
		bareOverlay.style.height = `${height}px`;
	}

	async function prepareCaptureNode(node) {
		if (!node) return;
		syncBareDesignOverlaySize();
		await waitForNextPaint(2);
		await waitForFontsReady();
		await waitForImagesReady(node);
		await waitForNextPaint(2);
	}

	async function handleRemoveBgToggle(elementId) {
		const image = elementsRef.current.find((layer) => layer.id === elementId && layer.type === "image");
		if (!image || uploadingImage) return;
		let processed = image.removedBgSrc;
		if (!image.bgRemoved && !processed) {
			setUploadingImage(true);
			try {
				const imageWithoutBackground = await removePodPhotoBackground(image.originalSrc);
				processed = (await uploadPodArtwork(imageWithoutBackground)).url;
			} catch (error) {
				messageApi.warning(error.message || "This background could not be removed.");
				return;
			} finally {
				setUploadingImage(false);
			}
		}
		setElements((current) => current.map((layer) => layer.id === elementId
			? {
				...layer,
				removedBgSrc: processed,
				bgRemoved: !image.bgRemoved,
				src: image.bgRemoved ? image.originalSrc : processed,
			}
			: layer));
	}

	function buildResetElementState(item = {}) {
		if (!item?.id) return item;
		if (item.type === "text" && item.autoKind === "message" && designStyle !== "scratch") {
			const draft = buildDefaultArtwork(item.id);
			if (draft) return { ...draft, wasReset: true };
		}

		if (item.type === "text") {
			return {
				...item,
				rotation: 0,
				color: effectiveOccasionStylePreset.textColor || "#000000",
				backgroundColor: "transparent",
				backgroundImage: "none",
				fontFamily: effectiveOccasionStylePreset.fontFamily || "Arial",
				fontSize: effectiveOccasionStylePreset.fontSize || 24,
				fontWeight: effectiveOccasionStylePreset.fontWeight || "normal",
				fontStyle: effectiveOccasionStylePreset.fontStyle || "normal",
				letterSpacing: effectiveOccasionStylePreset.letterSpacing || "normal",
				textShadow: "none",
				borderRadius: 0,
				borderColor: "transparent",
				borderWidth: 0,
				boxShadow: "none",
				paddingX: 4,
				paddingY: 4,
				lineHeight: 1.2,
				ornamentLeft: "",
				ornamentRight: "",
				wasReset: true,
				isAutoGenerated: false,
			};
		}

		return {
			...item,
			rotation: 0,
			borderRadius: 0,
			wasReset: true,
			isAutoGenerated: false,
		};
	}

	function syncEditorStateFromElement(item = {}) {
		if (item.type !== "text") {
			setBorderRadius(item.borderRadius || 0);
			return;
		}
		setUserText(item.text || "");
		setTextColor(item.color || "#000000");
		setFontFamily(item.fontFamily || "Arial");
		setFontSize(item.fontSize || 24);
		setFontWeight(item.fontWeight || "normal");
		setFontStyle(item.fontStyle || "normal");
		setBorderRadius(item.borderRadius || 0);
	}

	function handleResetStyling(elId) {
		const currentElement = elementsRef.current.find((item) => item.id === elId);
		const resetElement = buildResetElementState(currentElement || {});
		if (resetElement?.id === elId) {
			syncEditorStateFromElement(resetElement);
		}
		setElements((prev) =>
			prev.map((item) => {
				if (item.id !== elId) return item;
				return resetElement?.id === elId
					? resetElement
					: buildResetElementState(item);
			})
		);
	}

	useEffect(() => {
		if (selectedElementId) {
			const el = elements.find((e) => e.id === selectedElementId);
			if (el && el.type === "text") {
				setShowTooltipForText(selectedElementId);
				const timer = setTimeout(() => setShowTooltipForText(null), 5000);
				return () => clearTimeout(timer);
			}
		}
		setShowTooltipForText(null);
	}, [selectedElementId, elements]);

	if (loading) {
		return (
			<CustomizeWrapper>
				<SlickBaseStyles />
				<Skeleton active />
			</CustomizeWrapper>
		);
	}
	if (!product) {
		return (
			<CustomizeWrapper>
				<SlickBaseStyles />
				<Title level={3} style={{ textAlign: "center" }}>
					Product not found.
				</Title>
			</CustomizeWrapper>
		);
	}

	const productDescription = stripHtmlTags(product.description || "");
	const descriptionWordLimit = isMobile ? 18 : 30;
	const shouldTruncate = productDescription.split(/\s+/).length > descriptionWordLimit;
	const displayedDescription =
		shouldTruncate && !isDescriptionExpanded
			? truncateText(productDescription, descriptionWordLimit)
			: productDescription;

	const seoSlug = toPodSlug(product.title || product.productName);
	const canonicalVariantSearch = buildCanonicalVariantSearch({
		occasion: selectedOccasion,
		color: selectedColor,
		size: selectedSize,
		scent: selectedScent,
	});
	const canonicalUrl = `https://serenejannat.com/custom-gifts/${seoSlug}/${productId}${
		canonicalVariantSearch ? `?${canonicalVariantSearch}` : ""
	}`;
	const personalizationLine = buildGiftMessage(selectedOccasion, selectedGiftName);
	const metaVariantLabel = [selectedOccasion, selectedColor, selectedSize, selectedScent]
		.filter(Boolean)
		.join(" / ");
	const metaTitle = metaVariantLabel
		? `${product.title || product.productName} | ${metaVariantLabel} | Serene Jannat`
		: `${product.title || product.productName} | Serene Jannat`;
	const rawMetaDescription =
		product.printifyProductDetails?.description ||
		product.description ||
		"Customize this product with your own designs!";
	const normalizedMetaDescription = stripHtmlTags(rawMetaDescription)
		.replace(/\s+/g, " ")
		.trim();
	const metaDescriptionBase = `${normalizedMetaDescription} Personalized for ${selectedOccasion}. ${personalizationLine} Customers can further customize color, size, scent, and artwork on the product page.`;
	const metaDescription =
		metaDescriptionBase.length > 155
			? `${metaDescriptionBase.slice(0, 152).trim()}...`
			: metaDescriptionBase;
	const metaKeywords = [
		"Print On Demand",
		"Custom Gift",
		selectedOccasion,
		`${selectedOccasion} gifts`,
		selectedColor,
		selectedSize,
		selectedScent,
		"Personalized Gifts USA",
	]
		.filter(Boolean)
		.join(", ");
	const metaImage =
		filteredImages?.[0]?.src ||
		product.images?.[0]?.src ||
		product.thumbnailImage?.[0]?.images?.[0]?.url ||
		"https://serenejannat.com/logo192.png";
	const schemaPrice = Number(String(displayedPrice || "").replace(/[^0-9.]/g, "")) || 0;
	const snapshot = autoGeneratedSnapshotRef.current[activePrintAreaPosition];
	const freshDesign = elements.length === 0 ? !defaultTextAdded : JSON.stringify(elements) === snapshot;
	const archivedImage = !selectedGiftName && !advancedEditMode && freshDesign && designStyle !== "scratch" &&
		(activeProductKind !== "mug" || mugQuickPlacementPreset === DEFAULT_POD_MUG_CAMERA) && !selectedElementId && !inlineEditId
		? getArchivedPodMockup(product._id, activeVariantId, selectedOccasion, designStyle, activePrintAreaPosition)
		: "";
	const showArchivedImage = Boolean(archivedImage && archivedImage !== failedMockup);

	// color/size/scent option objects:
		const colorOpt = findProductOption(product, "color");
		const sizeOpt = findProductOption(product, "size");
		const scentOpt = findProductOption(product, "scent");

	return (
		<CustomizeWrapper>
			<SlickBaseStyles />
			{legacySeoEnabled ? <Helmet>
				<title>{metaTitle}</title>
				<meta name='description' content={metaDescription} />
				<meta name='keywords' content={metaKeywords} />
				<link rel='canonical' href={canonicalUrl} />
				<meta property='og:title' content={metaTitle} />
				<meta property='og:description' content={metaDescription} />
				<meta property='og:image' content={metaImage} />
				<meta property='og:url' content={canonicalUrl} />
				<meta property='og:type' content='product' />
				<meta name='twitter:card' content='summary_large_image' />
				<meta name='twitter:title' content={metaTitle} />
				<meta name='twitter:description' content={metaDescription} />
				<meta name='twitter:image' content={metaImage} />
				<meta name='twitter:url' content={canonicalUrl} />
				<script
					type='application/ld+json'
					dangerouslySetInnerHTML={{
						__html: JSON.stringify({
							"@context": "https://schema.org",
							"@type": "Product",
							name: product.title || product.productName,
							description: metaDescription,
							image: [metaImage],
							brand: {
								"@type": "Brand",
								name: "Serene Jannat",
							},
							offers: {
								"@type": "Offer",
								priceCurrency: "USD",
								price: schemaPrice.toFixed(2),
								availability: "https://schema.org/InStock",
								url: canonicalUrl,
							},
							additionalProperty: [
								{
									"@type": "PropertyValue",
									name: "Occasion",
									value: selectedOccasion,
								},
								selectedColor
									? {
											"@type": "PropertyValue",
											name: "Color",
											value: selectedColor,
										}
									: null,
								selectedSize
									? {
											"@type": "PropertyValue",
											name: "Size",
											value: selectedSize,
										}
									: null,
								selectedScent
									? {
											"@type": "PropertyValue",
											name: "Scent",
											value: selectedScent,
										}
									: null,
								{
									"@type": "PropertyValue",
									name: "Personalization",
									value: personalizationLine,
								},
								{
									"@type": "PropertyValue",
									name: "Customization",
									value:
										"Shoppers can further customize the final product on the product page.",
								},
							].filter(Boolean),
						}),
					}}
				/>
				<script
					type='application/ld+json'
					dangerouslySetInnerHTML={{
						__html: JSON.stringify({
							"@context": "https://schema.org",
							"@type": "Organization",
							url: "https://serenejannat.com",
							name: "Serene Jannat",
							logo: "https://serenejannat.com/logo192.png",
							sameAs: [
								"https://www.facebook.com/profile.php?id=61575325586166",
							],
						}),
					}}
				/>
			</Helmet> : null}

			<StudioLayout>
				<StudioHeading>
					<Link to='/custom-gifts'>&lsaquo; All personalized gifts</Link>
					<h1>{product.title || product.productName}</h1>
					{displayedDescription && (
						<p>
							{displayedDescription}{" "}
							{shouldTruncate && (
								<button type='button' aria-expanded={isDescriptionExpanded} onClick={() => setIsDescriptionExpanded((expanded) => !expanded)}>
									{isDescriptionExpanded ? "Show less" : "Read more"}
								</button>
							)}
						</p>
					)}
				</StudioHeading>
				<StudioCanvas aria-label='Product preview'>
					<StudioCanvasLabel>
						<div>
							<strong>Live preview</strong>
							<span>{activeProductKind === "mug" ? getPodMugMockupConfig(mugQuickPlacementPreset).label : formatPrintAreaLabel(activePrintAreaPosition)}</span>
						</div>
						<StudioMockupButton
							type='button'
							aria-haspopup='dialog'
							aria-busy={printifyPreviewPending}
							onClick={() => void handlePreviewDesign("printify")}
							disabled={printifyPreviewPending || previewCapturePending || isAddToCartDisabled || uploadingImage || !elements.length}
						>
							<PictureOutlined aria-hidden='true' /> Printify mockups
						</StudioMockupButton>
					</StudioCanvasLabel>
					<StyledSlider {...sliderSettings}>
						{filteredImages.map((image, idx) => {
							if (idx > 0) {
								return (
									<SlideImageWrapper key={image.src}>
										<ProductMockupImage
											src={image.src}
											alt={`${product.title}-${idx}`}
											width={720}
											height={720}
											loading='lazy'
											decoding='async'
											sizes={POD_DETAIL_IMAGE_SIZES}
											widths={POD_DETAIL_IMAGE_WIDTHS}
											enableFetchOptimization
										/>
									</SlideImageWrapper>
								);
							}
							// First slide => customization
							return (
								<div key='design-preview'>
									<DesignOverlay ref={designOverlayRef}>
										{showArchivedImage ? (
											<OverlayImage as='img'
												src={archivedImage}
												alt={`${product.title} with the ${selectedOccasion} design`}
												width={1200}
												height={1050}
												fetchPriority='high'
												onError={() => setFailedMockup(archivedImage)}
											/>
										) : <OverlayImage
											src={image.src}
											alt={`${product.title} - ${formatPrintAreaLabel(activePrintAreaPosition)}`}
											width={720}
											height={720}
											loading='eager'
											fetchPriority='high'
											decoding='async'
											sizes={POD_DETAIL_IMAGE_SIZES}
											widths={POD_DETAIL_IMAGE_WIDTHS}
											enableFetchOptimization
											crossOrigin='anonymous'
										/>}
										{showCenterGuides.horizontal && (
											<HorizontalCenterIndicator />
										)}
										{(showCenterGuides.vertical ||
											showCenterGuides.horizontal) && <CenterGuideDot />}
										<PrintArea
											id='print-area'
											ref={printAreaRef}
											$editing={advancedEditMode || Boolean(selectedElementId)}
											style={showArchivedImage ? { ...printAreaFrame, opacity: 0 } : printAreaFrame}
											onDoubleClick={handleBlankAreaDoubleClick}
											onContextMenu={handlePrintAreaContextMenu}
										>
											{showCandleLabel && !showArchivedImage && <PodCandleLabel />}
											{showCenterGuides.vertical && <CenterIndicator />}
											{elementAlignmentGuides.vertical != null && (
												<ElementVerticalAlignmentIndicator
													style={{
														left: `${elementAlignmentGuides.vertical}px`,
													}}
												/>
											)}
											{elementAlignmentGuides.horizontal != null && (
												<ElementHorizontalAlignmentIndicator
													style={{
														top: `${elementAlignmentGuides.horizontal}px`,
													}}
												/>
											)}
											{elementAlignmentGuides.vertical != null &&
												elementAlignmentGuides.horizontal != null && (
													<ElementAlignmentGuideDot
														style={{
															left: `${elementAlignmentGuides.vertical}px`,
															top: `${elementAlignmentGuides.horizontal}px`,
														}}
													/>
												)}
											{advancedEditMode && <DottedOverlay className='noScreenshot' />}
											{renderDesignElements()}
										</PrintArea>
										{frameContextMenu.visible && (
											<FrameContextMenu
												ref={frameContextMenuRef}
												style={{
													top: frameContextMenu.y,
													left: frameContextMenu.x,
												}}
											>
												<FrameContextMenuItem
													type='button'
													onClick={handleContextMenuCopy}
													disabled={
														!elements.some(
															(item) =>
																item.id ===
																(frameContextMenu.targetId || selectedElementId)
														)
													}
												>
													Copy frame
												</FrameContextMenuItem>
												<FrameContextMenuItem
													type='button'
													onClick={handleContextMenuPaste}
													disabled={!copiedElementRef.current}
												>
													Paste frame
												</FrameContextMenuItem>
											</FrameContextMenu>
										)}
									</DesignOverlay>
								</div>
							);
						})}
					</StyledSlider>
					{renderMobileSelectedFrameControls()}
				</StudioCanvas>
				<StudioControls>
					<StudioPanel aria-labelledby='pod-design-heading'>
						<h2 id='pod-design-heading'>Design your gift</h2>
						<StudioFields>
							<label>
								Occasion
								<select value={selectedOccasion} onChange={(event) => syncPersonalization(event.target.value, giftNameDraft)}>
									{POD_OCCASION_OPTIONS.map((item) => (
										<option key={item.value} value={item.value}>{item.value}</option>
									))}
								</select>
							</label>
							<label>
								Name (optional)
								<input
									type='text'
									value={giftNameDraft}
									maxLength={40}
									placeholder='Enter a name'
									onChange={(event) => setGiftNameDraft(event.target.value)}
									onBlur={() => {
										const { name } = syncPersonalization(selectedOccasion, giftNameDraft);
										setGiftNameDraft(name);
									}}
									onKeyDown={(event) => {
										if (event.key === "Enter") event.currentTarget.blur();
									}}
								/>
							</label>
						</StudioFields>
						<PodDesignPicker
							occasion={selectedOccasion}
							name={selectedGiftName}
							surfaceColor={artworkSurfaceColor}
							value={designStyle === "scratch" ? "blank" : designStyle}
							onChange={applyDesignStyle}
							onStartFromScratch={() => applyDesignStyle("scratch")}
						/>
					</StudioPanel>

					{[colorOpt, sizeOpt, scentOpt].some((option) => option?.values?.length) && (
						<StudioPanel aria-labelledby='pod-options-heading'>
							<h2 id='pod-options-heading'>Product options</h2>
							<StudioFields>
								{[
									{ label: "Color", option: colorOpt, value: selectedColor, onChange: setSelectedColor },
									{ label: "Size", option: sizeOpt, value: selectedSize, onChange: setSelectedSize,
										unavailable: (item) => !variantExistsForOption(item, selectedColor, selectedScent) },
									{ label: "Scent", option: scentOpt, value: selectedScent, onChange: setSelectedScent,
										unavailable: (item) => !variantExistsForScent(item, selectedColor, selectedSize) },
								].filter(({ option }) => option?.values?.length).map(({ label, option, value, onChange, unavailable }) => (
									<label key={label}>
										{label}
										<select value={value} onChange={(event) => {
											onChange(event.target.value);
											setHasChangedSizeOrColor(true);
										}}>
											{option.values.map((item) => {
												const optionValue = label === "Color" ? getOptionDisplayLabel(item, item.title) : item.title;
												return <option key={item.id || item.title} value={optionValue} disabled={unavailable?.(item)}>{optionValue}</option>;
											})}
										</select>
									</label>
								))}
							</StudioFields>
						</StudioPanel>
					)}

					{(availablePrintAreaPositions.length > 1 || printAreaHelperText || shouldShowMugQuickPlacements) && (
						<StudioPanel aria-labelledby='pod-placement-heading'>
							<h2 id='pod-placement-heading'>Print placement</h2>
							{availablePrintAreaPositions.length > 1 && (
								<PrintSurfaceButtons aria-label='Print area' role='group'>
									{availablePrintAreaPositions.map((position) => (
										<PrintSurfaceButton
											key={position}
											type='button'
											$active={activePrintAreaPosition === position}
											aria-pressed={activePrintAreaPosition === position}
											onClick={() => setActivePrintAreaPosition(position)}
										>
											{formatPrintAreaLabel(position)}
										</PrintSurfaceButton>
									))}
								</PrintSurfaceButtons>
							)}
							{shouldShowMugQuickPlacements && (
								<PrintSurfaceButtons aria-label='Mug placement' role='group'>
									{["left", "front", "right"].map((position) => (
										<PrintSurfaceButton
											key={position}
											type='button'
											$active={mugQuickPlacementPreset === position}
											aria-pressed={mugQuickPlacementPreset === position}
											onClick={() => setMugQuickPlacementPreset(position)}
										>
											{getPodMugMockupConfig(position).label}
										</PrintSurfaceButton>
									))}
								</PrintSurfaceButtons>
							)}
							{printAreaHelperText && <p>{printAreaHelperText}</p>}
						</StudioPanel>
					)}

					<StudioEditor open={advancedEditMode} onToggle={(event) => {
						if (event.currentTarget.open !== advancedEditMode) handleAdvancedModeChange(event.currentTarget.open);
					}}>
						<summary>Add your own text or image</summary>
						<StudioEditorBody>
							<p>Select artwork on the preview to move, resize, or edit it.</p>
							<Input.TextArea
								aria-label='Custom text'
								placeholder='Type a message'
								value={userText}
								onChange={(event) => setUserText(event.target.value)}
								autoSize={{ minRows: 2, maxRows: 5 }}
							/>
							<StudioEditorActions>
								<Button type='default' icon={<EditOutlined />} onClick={() => addTextElement(null, true)}>
									Add text
								</Button>
								{isMobile && (
									<Button type='default' icon={<CameraOutlined />} onClick={() => hiddenCameraInputRef.current?.click()}>
										Take photo
									</Button>
								)}
							</StudioEditorActions>
							<input
								type='file'
								aria-label='Take a photo'
								accept='image/*'
								capture='environment'
								ref={hiddenCameraInputRef}
								hidden
								onChange={(event) => {
									const [photo] = event.target.files || [];
									if (photo) void addImageElement(photo);
									event.target.value = "";
								}}
							/>
							<UploadZone {...getRootProps()}>
								<input {...getInputProps({ "aria-label": "Upload custom image" })} />
								<p><CloudUploadOutlined aria-hidden='true' /> Choose an image or drop it here</p>
							</UploadZone>
						</StudioEditorBody>
					</StudioEditor>

					{designStyle === "scratch" && !elements.length && <p role='status'>Add text or an image to preview your own design.</p>}
					<StudioPurchase className='noScreenshot'>
						<strong aria-label='Price'>{displayedPrice}</strong>
						<PreviewDesignButton
							type='default'
							icon={<EyeOutlined />}
							aria-haspopup='dialog'
							onClick={() => void handlePreviewDesign("local")}
							disabled={previewCapturePending || isAddToCartDisabled || uploadingImage || !elements.length}
						>
							Preview
						</PreviewDesignButton>
						<StudioPrimaryButton
							type='primary'
							icon={<ShoppingCartOutlined />}
							onClick={handleAddToCart}
							disabled={isAddToCartDisabled || previewCapturePending || uploadingImage || !elements.length}
						>
							{isAddToCartDisabled ? "Adding..." : "Add to cart"}
						</StudioPrimaryButton>
					</StudioPurchase>
				</StudioControls>
			</StudioLayout>

			<Modal
				title={isPrintifyPreview ? "Printify mockups" : "Preview your gift"}
				open={Boolean(previewModal)}
				onCancel={handleClosePreviewModal}
				footer={[
					<StudioPrimaryButton
						key='add-to-cart'
						type='primary'
						icon={<ShoppingCartOutlined />}
						onClick={handlePreviewModalAddToCart}
						disabled={isPreviewLoading || previewCapturePending || isAddToCartDisabled || uploadingImage}
					>
						{isAddToCartDisabled ? "Processing..." : "Add to Cart"}
					</StudioPrimaryButton>,
					<Button key='close' onClick={handleClosePreviewModal}>Close</Button>,
				]}
				width={920}
				destroyOnHidden
			>
				{isPreviewLoading ? (
					<PreviewLoadingWrap role='status' aria-live='polite'>
						<Spin size='large' />
						<PreviewStatusText>{previewModal.message}</PreviewStatusText>
					</PreviewLoadingWrap>
				) : previewImages.length === 0 ? (
					<PreviewFallback>
						<PreviewStatusText role='status'>
							{isPrintifyPreview ? "Printify mockups are unavailable right now." : "We couldn’t render this preview. Please try again."}
						</PreviewStatusText>
						{isPrintifyPreview && (
							<Button onClick={() => {
								handleClosePreviewModal();
								void handlePreviewDesign("local");
							}}>View local preview</Button>
						)}
					</PreviewFallback>
				) : (
				<>
					{isLocalPreviewFallback && (
						<PreviewStatusText role='status'>Printify mockups are unavailable right now. Showing your local preview.</PreviewStatusText>
					)}
					<PreviewImagesGrid>
						{previewImages.map((imageUrl, index) => (
							<PreviewImageCard key={imageUrl}>
								<img
									src={imageUrl}
									alt={isPrintifyPreview && !isLocalPreviewFallback ? `Printify mockup ${index + 1} of your gift` : "Local preview of your gift"}
									referrerPolicy='no-referrer'
									onError={() => setPreviewModal((modal) => modal?.request === previewModal.request
										? { ...modal, images: modal.images.filter((url) => url !== imageUrl) }
										: modal)}
								/>
							</PreviewImageCard>
						))}
					</PreviewImagesGrid>
				</>
				)}
			</Modal>

			{uploadingImage && (
				<UploadOverlay>
					<Spin spinning size='large' tip='Uploading image...'>
						<div style={{ minHeight: 120 }} />
					</Spin>
				</UploadOverlay>
			)}

			{/* BARE DESIGN (for screenshot) */}
			<BareDesignOverlay ref={bareDesignRef}>
				<BarePrintArea
					id='bare-print-area'
					ref={barePrintAreaRef}
					style={printAreaFrame}
				>
					{elements.map((el) => (
						<div
							key={el.id}
							style={{
								position: "absolute",
								left: el.x,
								top: el.y,
								width: el.width,
								height: el.height,
							}}
						>
							<div
								style={{
									width: "100%",
									height: "100%",
									transform: `rotate(${el.rotation || 0}deg)`,
									transformOrigin: "center center",
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
								}}
							>
								{el.type === "text" ? (
									<div
										style={buildTextElementStyle(el)}
									>
										{renderTextElementContent(el)}
									</div>
								) : (
									<img
										src={el.src}
										alt='Custom'
										crossOrigin='anonymous'
										style={{
											width: "100%",
											height: "100%",
											objectFit: "contain",
											borderRadius: clampNumber(
												Number(el.borderRadius) || 0,
												0,
												999,
											),
										}}
									/>
								)}
							</div>
						</div>
					))}
				</BarePrintArea>
			</BareDesignOverlay>

			<PrintifyCheckoutModal
				open={isCheckoutModalVisible}
				onClose={() => setIsCheckoutModalVisible(false)}
				order={order}
				setOrder={setOrder}
				product={product}
			/>
		</CustomizeWrapper>
	);

	/**
	 * Renders the draggable design elements in the main â€œprintAreaâ€
	 */
	function renderDesignElements() {
		return elements.map((el) => {
			if (el.type === "text" && !selectedElementId && !inlineEditId) {
				return (
					<div
						key={el.id}
						style={{ position: "absolute", left: el.x, top: el.y, width: el.width, height: el.height }}
						onClick={() => {
							if (advancedEditMode || isMobile) handleElementClick(el);
						}}
						onDoubleClick={(event) => {
							event.stopPropagation();
							handleAdvancedModeChange(true);
							handleTextDoubleClick(el);
						}}
						onTouchEnd={() => handleTextTouchEnd(el)}
					>
						<div style={{ ...buildTextElementStyle(el), transform: `rotate(${el.rotation || 0}deg)` }}>
							{renderTextElementContent(el)}
						</div>
					</div>
				);
			}
			const isSelected = el.id === selectedElementId;
			const dragEnabled =
				!forceDragRelease && (advancedEditMode || isMobile || el.type === "image");
			const resizeHandleSize = isMobile ? "32px" : "20px";
			return (
				<Rnd
					key={el.id}
					className='rnd-element'
					bounds='#print-area'
					position={{ x: el.x, y: el.y }}
					size={{ width: el.width, height: el.height }}
					enableResizing={
						advancedEditMode || isMobile
							? {
									topLeft: true,
									topRight: true,
									bottomLeft: true,
									bottomRight: true,
								}
							: false
					}
					disableDragging={!dragEnabled}
					handleStyles={{
						topLeft: { width: resizeHandleSize, height: resizeHandleSize },
						topRight: { width: resizeHandleSize, height: resizeHandleSize },
						bottomLeft: { width: resizeHandleSize, height: resizeHandleSize },
						bottomRight: { width: resizeHandleSize, height: resizeHandleSize },
					}}
					onDragStart={() => {
						dragSessionRef.current = true;
						captureCurrentDragGeometry();
						if (dragEnabled && !isMobile) setSelectedElementId(el.id);
					}}
					onDrag={(e, data) => handleRndDrag(e, data, el.id)}
					onDragStop={(e, data) => handleRndDragStop(e, data, el.id)}
					onResizeStart={() =>
						(advancedEditMode || isMobile) && setSelectedElementId(el.id)
					}
					onResizeStop={(e, dir, ref, delta, pos) =>
						handleRndResizeStop(e, dir, ref, delta, pos, el.id)
					}
					dragHandleClassName={
						dragEnabled ? DRAGGABLE_REGION_CLASS : undefined
					}
					cancel='.rotate-handle, .text-toolbar, .image-toolbar, .text-toolbar *, .image-toolbar *'
					style={{
						border: isSelected && (advancedEditMode || isMobile)
							? "1px dashed var(--text-color-dark)"
							: "1px dashed transparent",
						position: "absolute",
					}}
					onContextMenu={(event) => handleElementContextMenu(event, el)}
					onMouseDown={() => {
						if (!isMobile) handleElementClick(el);
					}}
					onClick={(event) => {
						if (!isMobile) return;
						event.stopPropagation();
						handleElementClick(el);
					}}
				>
					<div
						className={DRAGGABLE_REGION_CLASS}
						style={{
							width: "100%",
							height: "100%",
							cursor: dragEnabled ? "move" : "default",
							touchAction: "none",
							transform: `rotate(${el.rotation || 0}deg)`,
							transformOrigin: "center center",
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
						}}
					>
						{el.type === "text" ? (
							inlineEditId === el.id ? (
								<InlineEditContainer>
									<Input.TextArea
										value={inlineEditText}
										onChange={(e) => setInlineEditText(e.target.value)}
										autoFocus
										onBlur={() => handleInlineEditSave(el.id)}
										autoSize={{ minRows: 2, maxRows: 6 }}
									/>
									<InlineEditButtons>
										<Button
											type='primary'
											size='small'
											onMouseDown={(e) => e.preventDefault()}
											onClick={() => handleInlineEditSave(el.id)}
											style={{ marginRight: 8 }}
										>
											Save
										</Button>
										<Button
											size='small'
											onMouseDown={(e) => e.preventDefault()}
											onClick={() => setInlineEditId(null)}
										>
											Cancel
										</Button>
									</InlineEditButtons>
								</InlineEditContainer>
							) : (
								<TextElement
									onDoubleClick={() => handleTextDoubleClick(el)}
									onTouchEnd={() => handleTextTouchEnd(el)}
									style={{
										...buildTextElementStyle(el),
										userSelect: "none",
									}}
								>
									{renderTextElementContent(el)}
								</TextElement>
							)
						) : (
							<ImageElement
								src={el.src}
								alt='Custom'
								crossOrigin='anonymous'
								style={{
									width: "100%",
									height: "100%",
									objectFit: "contain",
									borderRadius: clampNumber(
										Number(el.borderRadius) || 0,
										0,
										999,
									),
									userSelect: "none",
								}}
							/>
						)}
					</div>

					{isSelected && (advancedEditMode || isMobile) && (
						<RotateHandle
							className='rotate-handle'
							onMouseDown={(evt) => onRotationStart(evt, el.id)}
							onTouchStart={(evt) => onRotationStart(evt, el.id)}
							title='Rotate this element'
							style={{ touchAction: "none" }}
						>
							<ReloadOutlined />
						</RotateHandle>
					)}

					{isSelected &&
						el.type === "text" &&
						showTooltipForText === el.id &&
						!isRotating && (
							<DoubleClickTooltip>
								{isMobile
									? "Double-tap to edit text"
									: "Double-click to edit text"}
							</DoubleClickTooltip>
						)}

					{isSelected && el.type === "text" && !isRotating && (
						<TextToolbarContainer className='text-toolbar'>
							<TextToolbar>
								<ToolbarRowOne>
									<Button
										size='small'
										icon={<DownOutlined />}
										onClick={() => {
											const newSize = Math.max(el.fontSize - 1, 8);
											setElements((prev) =>
												prev.map((item) =>
													item.id === el.id
														? { ...item, fontSize: newSize }
														: item
												)
											);
										}}
									/>
									<span
										style={{
											fontWeight: "bold",
											background: "black",
											padding: "2px",
											borderRadius: "10px",
											color: "lightgrey",
										}}
									>
										{el.fontSize}
									</span>
									<Button
										size='small'
										icon={<UpOutlined />}
										onClick={() => {
											const newSize = Math.min(el.fontSize + 1, 72);
											setElements((prev) =>
												prev.map((item) =>
													item.id === el.id
														? { ...item, fontSize: newSize }
														: item
												)
											);
										}}
									/>
									<Popover
										content={
											<>
												<span
													style={{ fontSize: "0.75rem", fontWeight: "bold" }}
												>
													Click to choose color
												</span>
												<Input
													type='color'
													aria-label='Text color'
													defaultValue={el.color || "#000000"}
													onChange={(ev) => {
														const newColor = ev.target.value;
														setElements((prev) =>
															prev.map((item) =>
																item.id === el.id
																	? { ...item, color: newColor }
																	: item
															)
														);
														setTextColor(newColor);
													}}
												/>
											</>
										}
										trigger='click'
										placement='top'
									>
										<FontColorsOutlined
											style={{ cursor: "pointer", color: el.color }}
											title='Change Font Color'
										/>
									</Popover>
									<Popover
										content={
											<>
												<span
													style={{ fontSize: "0.75rem", fontWeight: "bold" }}
												>
													Click to choose color
												</span>
												<Input
													type='color'
													aria-label='Fill color'
													defaultValue={
														el.backgroundColor &&
														el.backgroundColor !== "transparent"
															? el.backgroundColor
															: "#ffffff"
													}
													onChange={(ev) => {
														const newBg = ev.target.value;
														setElements((prev) =>
															prev.map((item) =>
																item.id === el.id
																	? {
																			...item,
																			backgroundColor: newBg,
																			backgroundImage: "none",
																			isAutoGenerated: false,
																		}
																	: item
															)
														);
													}}
												/>
											</>
										}
										trigger='click'
										placement='top'
									>
										<BgColorsOutlined
											style={{ cursor: "pointer" }}
											title='BG Color'
										/>
									</Popover>
									<FontFamilySelect
										aria-label='Font family'
										value={el.fontFamily}
										onChange={(value) => {
											setElements((prev) =>
												prev.map((item) =>
													item.id === el.id
														? { ...item, fontFamily: value }
														: item
												)
											);
										}}
										placeholder='Font'
										allowClear
									>
										<Option value='Arial' style={{ fontFamily: "Arial" }}>
											Arial
										</Option>
										<Option
											value='Times New Roman'
											style={{ fontFamily: "Times New Roman" }}
										>
											Times New Roman
										</Option>
										<Option value='Courier' style={{ fontFamily: "Courier" }}>
											Courier
										</Option>
										<Option value='Georgia' style={{ fontFamily: "Georgia" }}>
											Georgia
										</Option>
										<Option value='Verdana' style={{ fontFamily: "Verdana" }}>
											Verdana
										</Option>
										<Option value='Allura' style={{ fontFamily: "Allura" }}>
											Allura
										</Option>
										<Option
											value='Dancing Script'
											style={{ fontFamily: "Dancing Script" }}
										>
											Dancing Script
										</Option>
										<Option
											value='Great Vibes'
											style={{ fontFamily: "Great Vibes" }}
										>
											Great Vibes
										</Option>
										<Option value='Lobster' style={{ fontFamily: "Lobster" }}>
											Lobster
										</Option>
									</FontFamilySelect>
								</ToolbarRowOne>

								<ToolbarRowTwo>
									<BoldOutlined
										onClick={() => {
											const newWeight =
												el.fontWeight === "bold" ? "normal" : "bold";
											setElements((prev) =>
												prev.map((item) =>
													item.id === el.id
														? { ...item, fontWeight: newWeight }
														: item
												)
											);
											setFontWeight(newWeight);
										}}
									/>
									<ItalicOutlined
										onClick={() =>
											setElements((prev) =>
												prev.map((item) =>
													item.id === el.id
														? {
																...item,
																fontStyle:
																	item.fontStyle === "italic"
																		? "normal"
																		: "italic",
															}
														: item
												)
											)
										}
										style={{
											fontStyle:
												el.fontStyle === "italic" ? "italic" : "normal",
											fontWeight: "bold",
										}}
										title='Toggle Italic'
									/>
									<InputNumber
										min={0}
										max={999}
										value={el.borderRadius}
										onChange={(value) =>
											setElements((prev) =>
												prev.map((item) =>
													item.id === el.id
														? {
																...item,
																borderRadius: clampNumber(
																	Number(value) || 0,
																	0,
																	999,
																),
															}
														: item
												)
											)
										}
										size='small'
										style={{ width: 60 }}
										placeholder='Radius'
										title='Border Radius'
									/>
									<NoBgSpan
										onClick={() => {
											setElements((prev) =>
												prev.map((item) =>
													item.id === el.id
														? { ...item, backgroundColor: "transparent" }
														: item
												)
											);
										}}
									>
										NoBackground
									</NoBgSpan>
									<DeleteIcon
										onClick={() => deleteSelectedElement(el.id)}
										title='Delete'
									>
										<DeleteOutlined />
									</DeleteIcon>
								</ToolbarRowTwo>
								<ToolbarRowReset>
									<ResetIcon
										onClick={() => handleResetStyling(el.id)}
										title='Reset styling'
									>
										<ReloadOutlined />
									</ResetIcon>
								</ToolbarRowReset>
							</TextToolbar>
						</TextToolbarContainer>
					)}

					{isSelected && el.type === "image" && !isRotating && (
						<ImageToolbarContainer className='image-toolbar'>
							<ImageToolbar>
								<ToolbarRowImage>
									<InputNumber
										min={0}
										max={999}
										value={el.borderRadius || 0}
										onChange={(value) => {
											const safeRadius = clampNumber(
												Number(value) || 0,
												0,
												999,
											);
											setElements((prev) =>
												prev.map((item) =>
													item.id === el.id
														? { ...item, borderRadius: safeRadius }
														: item
												)
											);
											setBorderRadius(safeRadius);
										}}
										size='small'
										style={{ width: 80 }}
										placeholder='Radius'
										title='Border Radius'
									/>
									<RemoveBgButton onClick={() => handleRemoveBgToggle(el.id)}>
										{el.bgRemoved ? "Restore original" : "Remove background"}
									</RemoveBgButton>
									<DeleteIcon
										onClick={() => deleteSelectedElement(el.id)}
										title='Delete Image'
									>
										<DeleteOutlined />
									</DeleteIcon>
								</ToolbarRowImage>
								<ToolbarRowReset>
									<ResetIcon
										onClick={() => handleResetStyling(el.id)}
										title='Reset styling'
									>
										<ReloadOutlined />
									</ResetIcon>
								</ToolbarRowReset>
							</ImageToolbar>
						</ImageToolbarContainer>
					)}
				</Rnd>
			);
		});
	}
}

/**
 * ------------------------------------------------------------------------
 * STYLED COMPONENTS
 * ------------------------------------------------------------------------
 */
const CustomizeWrapper = styled.section`
	min-height: 75vh;
	padding: clamp(15px, 3.4vw, 56px) clamp(12px, 4vw, 62px) 42px;
	background:
		radial-gradient(ellipse at 12% 3%, #fffdf4, transparent 52%),
		radial-gradient(ellipse at 88% 8%, #edf1e8, transparent 48%),
		linear-gradient(150deg, #f7f7ef, #fcfcf7 68%);
	overflow-x: clip;
`;

const StyledSlider = styled(Slider)`
	&.slick-slider {
		position: relative;
		display: block;
		box-sizing: border-box;
		user-select: none;
		touch-action: pan-y;
		-webkit-tap-highlight-color: transparent;
	}

	width: 100%;
	max-width: 100%;
	overflow: hidden;

	.slick-list {
		position: relative;
		display: block;
		width: 100%;
		overflow: hidden;
		margin: 0;
		padding: 0;
	}

	.slick-track {
		position: relative;
		top: 0;
		left: 0;
		display: block;
		margin-left: auto;
		margin-right: auto;
	}

	.slick-track::before,
	.slick-track::after {
		display: table;
		content: "";
	}

	.slick-track::after {
		clear: both;
	}

	.slick-slide {
		display: none;
		float: left;
		height: 100%;
		min-height: 1px;
		text-align: center;
		outline: none;
	}

	&.slick-initialized .slick-slide {
		display: block;
	}

	.slick-dots {
		position: static;
		padding: 4px 0 0;
		min-height: 32px;
	}

	.slick-dots li {
		margin-inline: 5px;
	}

	.slick-dots button:focus-visible {
		outline: 2px solid #614734;
		outline-offset: 2px;
	}

	@media (max-width: 800px) {
		.slick-list,
		.slick-slide,
		.slick-slide > div {
			max-width: 100%;
		}

		.slick-track {
			max-width: none;
		}

		.slick-slide {
			float: left;
		}

		.slick-slide > div {
			width: 100%;
		}

		.slick-prev {
			left: 4px;
			z-index: 5;
		}

		.slick-next {
			right: 4px;
			z-index: 5;
		}
	}
`;

const DesignOverlay = styled.div`
	position: relative;
	margin: 0 auto;
	width: 100%;
	max-width: 800px;
	aspect-ratio: 8 / 7;
	border-radius: 16px;
	background-color: #ffffff;
	overflow: hidden;

	@media (max-width: 800px) {
		width: 100%;
		max-width: 100%;
		height: auto;
		overflow: visible;
		border-radius: 12px;
		touch-action: pan-y;
	}
`;

const PrintArea = styled.div`
	position: absolute;
	top: 20%;
	left: 20%;
	width: 60%;
	height: 75%;
	pointer-events: auto;
	z-index: 1;
	touch-action: ${({ $editing }) => $editing ? "none" : "pan-y pinch-zoom"};
`;

const DottedOverlay = styled.div`
	position: absolute;
	top: 0;
	left: 0;
	width: 100%;
	height: 100%;
	border: 2px dashed rgba(0, 0, 0, 0.2);
	pointer-events: none;
	z-index: 2;
`;

const PrintifyGridOverlay = styled.div`
	position: absolute;
	inset: 0;
	pointer-events: none;
	z-index: 2;
`;

const PrintifySafeZone = styled.div`
	position: absolute;
	border: 1px dashed rgba(32, 91, 63, 0.35);
	border-radius: 2px;
	background: transparent;
`;

const OverlayImage = styled(OptimizedImage)`
	display: block;
	width: 100%;
	height: 100%;
	object-fit: cover;
	position: absolute;
	top: 0;
	left: 0;
	z-index: 0;
	crossorigin: "anonymous";
`;

const ProductMockupImage = styled(OptimizedImage)`
	display: block;
	width: 80%;
	height: auto;
	max-width: 500px;
	object-fit: contain;
`;

const SlideImageWrapper = styled.div`
	display: flex !important;
	align-items: center;
	justify-content: center;
	min-height: 610px;
	background-color: #ffffff;
	cursor: pointer;

	img {
		width: 80%;
		height: auto;
		max-width: 500px;
	}

	> picture {
		display: flex !important;
		align-items: center;
		justify-content: center;
		width: 100%;
	}

	@media (max-width: 800px) {
		width: 100%;
		max-width: 100%;
		min-height: auto !important;
		padding-bottom: 0 !important;

		img {
			width: 100%;
			max-width: 100%;
		}
	}
`;

const MobileFrameControls = styled.div`
	display: flex;
	flex-direction: column;
	gap: 10px;
	width: 100%;
	padding: 10px;
	border: 1px solid #e8ddd3;
	border-radius: 12px;
	background: #ffffff;
	box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.75);

	.ant-select {
		width: 100%;
	}

	@media (max-width: 800px) {
		position: relative;
		z-index: 20;
		width: 100%;
		max-height: none;
		overflow: visible;
		margin: 12px 0 18px;
		padding: 12px;
		border-radius: 16px;
		box-shadow: 0 14px 28px rgba(0, 0, 0, 0.12);
	}
`;

const MobileFrameControlsHeader = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;

	span {
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--text-color-dark);
	}
`;

const MobileFrameControlsHeaderActions = styled.div`
	display: flex;
	align-items: center;
	gap: 8px;
	flex-shrink: 0;
`;

const MobileFrameControlGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 8px;

	> button {
		min-height: 40px;
	}
`;

const MobileColorField = styled.label`
	display: grid;
	grid-template-columns: auto 40px;
	align-items: center;
	gap: 8px;
	min-height: 40px;
	padding: 0 10px;
	border: 1px solid #d9d9d9;
	border-radius: 6px;
	background: #ffffff;
	font-size: 0.9rem;
	color: rgba(0, 0, 0, 0.88);

	.ant-input {
		width: 40px;
		height: 30px;
		padding: 2px;
	}
`;

const PrintSurfaceButtons = styled.div`
	display: flex;
	flex-wrap: wrap;
	gap: 10px;
`;

const PrintSurfaceButton = styled.button`
	border: 1px solid ${({ $active }) => ($active ? "#80937d" : "#e1e6dc")};
	background: ${({ $active }) =>
		$active
			? "linear-gradient(135deg, #eaf1e6, #dde9da)"
			: "linear-gradient(180deg, #ffffff, #fcfcf7)"};
	color: #354735;
	font-size: 0.92rem;
	font-weight: 700;
	line-height: 1;
	min-height: 44px;
	padding: 10px 14px;
	border-radius: 999px;
	cursor: pointer;
	transition:
		transform 0.18s ease,
		box-shadow 0.18s ease,
		border-color 0.18s ease,
		background 0.18s ease;
	box-shadow: ${({ $active }) =>
		$active
			? "0 5px 14px rgba(88, 118, 91, 0.16)"
			: "0 4px 12px rgba(0, 0, 0, 0.05)"};

	&:hover {
		transform: translateY(-1px);
		border-color: #8c9f88;
	}

	&:focus-visible {
		outline: 2px solid #547254;
		outline-offset: 2px;
	}
`;

const PreviewDesignButton = styled(Button)`
	&&.ant-btn:not(:disabled) {
		border-color: var(--serene-border, #bcaa94);
		color: var(--serene-ink, #4a3526);
		background: var(--serene-card, linear-gradient(135deg, #fffdfa, #f7ebdc));
		font-weight: 700;
	}
	&&.ant-btn:not(:disabled):hover {
		border-color: #795b42;
		color: #39271c;
		background: #fff8ee;
	}
`;

const TextElement = styled.div`
	z-index: 2 !important;
`;
const ImageElement = styled.img``;

const TextToolbarContainer = styled.div`
	position: absolute;
	top: -150px;
	left: 0;
	z-index: 9999;

	@media (max-width: 800px) {
		display: none;
	}
`;

const TextToolbar = styled.div`
	display: flex;
	flex-direction: column;
	background: rgba(255, 255, 255, 0.9);
	border: 1px solid var(--border-color-light);
	border-radius: 4px;
	padding: 4px 8px;
	gap: 6px;
`;

const ToolbarRowOne = styled.div`
	display: flex;
	align-items: center;
	gap: 8px;
	margin-bottom: 4px;
`;

const ToolbarRowTwo = styled.div`
	display: flex;
	align-items: center;
	gap: 8px;
	margin-bottom: 4px;
`;

const ToolbarRowReset = styled.div`
	display: flex;
	align-items: center;
	justify-content: flex-start;
	gap: 8px;
`;

const ResetIcon = styled.div`
	background: #f0f0f0;
	color: #666;
	border-radius: 4px;
	width: 24px;
	height: 24px;
	display: flex;
	align-items: center;
	justify-content: center;
	cursor: pointer;
	border: 1px solid #ccc;
`;

const DeleteIcon = styled.div`
	background: #ff4d4f;
	color: #fff;
	border-radius: 50%;
	width: 20px;
	height: 20px;
	display: flex;
	align-items: center;
	justify-content: center;
	cursor: pointer;
`;

const NoBgSpan = styled.span`
	font-size: 0.75rem;
	cursor: pointer;
	padding: 4px 6px;
	text-decoration: underline;
	font-weight: bold;
`;

const FontFamilySelect = styled(Select)`
	width: 130px;
	margin-left: 0 !important;

	.ant-select-selector {
		display: flex;
		align-items: center;
		height: 32px !important;
	}
`;

const UploadZone = styled.div`
	width: 100%;
	padding: 16px;
	border: 2px dashed var(--border-color-dark, #707070);
	border-radius: 8px;
	text-align: center;
	cursor: pointer;
	background-color: var(--neutral-light, #f7f4ef);

	&:hover {
		background-color: var(--neutral-light2, #e2e6f0);
	}
`;

const InlineEditContainer = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
`;

const InlineEditButtons = styled.div`
	display: flex;
	gap: 8px;
`;

const BareDesignOverlay = styled.div`
	position: absolute;
	top: -9999px;
	left: -9999px;
	width: 800px;
	height: 700px;
	background: transparent;
	overflow: visible;
`;

const BarePrintArea = styled.div`
	position: absolute;
	top: 20%;
	left: 20%;
	width: 60%;
	height: 75%;
	pointer-events: auto;
`;

const RotateHandle = styled.div`
	position: absolute;
	top: 50%;
	right: -25px;
	transform: translateY(-50%);
	cursor: grab;
	font-size: 16px;
	background: #fff;
	border: 1px solid #999;
	border-radius: 50%;
	width: 24px;
	height: 24px;
	display: flex;
	align-items: center;
	justify-content: center;
	z-index: 999;
	user-select: none;

	&:active {
		cursor: grabbing;
	}

	@media (max-width: 800px) {
		top: -18px;
		right: -18px;
		width: 34px;
		height: 34px;
		font-size: 16px;
		box-shadow: 0 4px 14px rgba(0, 0, 0, 0.16);
		touch-action: none;
	}
`;

const ImageToolbarContainer = styled.div`
	position: absolute;
	top: -90px;
	left: 0;
	z-index: 9999;

	@media (max-width: 800px) {
		display: none;
	}
`;

const ImageToolbar = styled.div`
	display: flex;
	flex-direction: column;
	background: rgba(255, 255, 255, 0.9);
	border: 1px solid var(--border-color-light);
	border-radius: 4px;
	padding: 4px 8px;
	gap: 6px;
`;

const ToolbarRowImage = styled.div`
	display: flex;
	align-items: center;
	gap: 8px;
`;

const RemoveBgButton = styled(Button)`
	background: #ffc069;
	border-color: #ffc069;
	color: #000;
	&:hover {
		background: #ffd591;
		border-color: #ffd591;
	}
`;

const DoubleClickTooltip = styled.div`
	position: absolute;
	top: calc(100%);
	left: 50%;
	transform: translateX(-50%) translateY(10px);
	background: #222;
	color: #fff;
	padding: 6px 10px;
	border-radius: 4px;
	font-size: 0.75rem;
	pointer-events: none;
	white-space: nowrap;
	z-index: 999999;
	opacity: 0;
	animation: tooltipFadeInOut 5s forwards;

	@keyframes tooltipFadeInOut {
		0% {
			opacity: 0;
		}
		10% {
			opacity: 1;
		}
		90% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
`;

const CenterIndicator = styled.div`
	position: absolute;
	top: 0;
	bottom: 0;
	width: 0;
	left: 50%;
	transform: translateX(-50%);
	pointer-events: none;
	z-index: 9999;
	border-left: 1px dashed rgba(222, 53, 32, 0.55);
`;

const HorizontalCenterIndicator = styled.div`
	position: absolute;
	left: 0;
	right: 0;
	height: 0;
	top: 50%;
	transform: translateY(-50%);
	pointer-events: none;
	z-index: 9999;
	border-top: 1px dashed rgba(222, 53, 32, 0.55);
`;

const CenterGuideDot = styled.div`
	position: absolute;
	left: 50%;
	top: 50%;
	width: 7px;
	height: 7px;
	transform: translate(-50%, -50%);
	border-radius: 50%;
	background: rgba(222, 53, 32, 0.75);
	box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.9);
	pointer-events: none;
	z-index: 10000;
`;

const ElementVerticalAlignmentIndicator = styled.div`
	position: absolute;
	top: 0;
	bottom: 0;
	width: 0;
	transform: translateX(-50%);
	pointer-events: none;
	z-index: 9998;
	border-left: 1px dashed rgba(53, 117, 222, 0.68);
`;

const ElementHorizontalAlignmentIndicator = styled.div`
	position: absolute;
	left: 0;
	right: 0;
	height: 0;
	transform: translateY(-50%);
	pointer-events: none;
	z-index: 9998;
	border-top: 1px dashed rgba(53, 117, 222, 0.68);
`;

const ElementAlignmentGuideDot = styled.div`
	position: absolute;
	width: 7px;
	height: 7px;
	transform: translate(-50%, -50%);
	border-radius: 50%;
	background: rgba(53, 117, 222, 0.82);
	box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.92);
	pointer-events: none;
	z-index: 9999;
`;

const FrameContextMenu = styled.div`
	position: fixed;
	min-width: 168px;
	background: #ffffff;
	border: 1px solid rgba(16, 24, 40, 0.14);
	border-radius: 10px;
	box-shadow: 0 8px 24px rgba(16, 24, 40, 0.2);
	padding: 6px;
	z-index: 1000001;
`;

const FrameContextMenuItem = styled.button`
	display: block;
	width: 100%;
	border: 0;
	background: transparent;
	padding: 8px 10px;
	border-radius: 8px;
	text-align: left;
	font-size: 0.9rem;
	color: #1f2937;
	cursor: pointer;

	&:hover:not(:disabled) {
		background: #f5f7fa;
	}

	&:disabled {
		color: #9ca3af;
		cursor: not-allowed;
	}
`;

const UploadOverlay = styled.div`
	position: fixed;
	top: 0;
	left: 0;
	width: 100%;
	height: 100%;
	background: rgba(128, 128, 128, 0.5);
	z-index: 9999999;
	display: flex;
	align-items: center;
	justify-content: center;
`;

const PreviewLoadingWrap = styled.div`
	min-height: 200px;
	display: flex;
	flex-direction: column;
	gap: 14px;
	align-items: center;
	justify-content: center;
`;

const PreviewFallback = styled.div`
	display: grid;
	justify-items: center;
	gap: 8px;
	padding: 16px 0;
`;

const PreviewStatusText = styled.p`
	margin: 0 0 8px;
	font-size: 0.95rem;
	color: var(--serene-muted);
	text-align: center;
`;

const PreviewImagesGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
	gap: 12px;
`;

const PreviewImageCard = styled.div`
	border: 1px solid var(--serene-border, #ebe0d4);
	border-radius: 12px;
	overflow: hidden;
	background: #fff;

	img {
		width: 100%;
		height: auto;
		display: block;
	}
`;

/*
const AnimationPODWalkThroughWrapper = styled.div`
	position: absolute;
	top: 50%;
	left: -80px;
	z-index: 1;

	@media (max-width: 700px) {
		left: -220px;
		top: 40%;

		.addCartWrapper {
			bottom: 20px !important;
			button {
				position: absolute;
				left: 180px;
				top: -90px;
				width: 200px !important;
			}
		}
	}
`;
*/


