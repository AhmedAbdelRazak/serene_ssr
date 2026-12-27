const ARTWORK_REGIONS = {
	apparel: { width: 0.99, height: 0.65, center: 0.42 },
	hoodie: { width: 0.97, height: 0.62, center: 0.40 },
	tote: { width: 0.94, height: 0.70, center: 0.61 },
	bag: { width: 0.88, height: 0.88, center: 0.52 },
	mug: { width: 0.91, height: 0.87, center: 0.51 },
	pillow: { width: 0.68, height: 0.79, center: 0.50 },
	magnet: { width: 0.91, height: 0.89, center: 0.50 },
	candle: { width: 0.98, height: 0.87, center: 0.56 },
	default: { width: 0.86, height: 0.62, center: 0.50 },
};

export function getPodArtworkPlacement(kind, bounds, position = "front") {
	const region = ARTWORK_REGIONS[kind] || ARTWORK_REGIONS.default;
	const availableWidth = bounds.maxX - bounds.minX;
	const availableHeight = bounds.maxY - bounds.minY;
	const width = availableWidth * region.width;
	const height = availableHeight * region.height;
	const center = position === "front" || position === "back" ? region.center : 0.5;
	return {
		x: bounds.minX + (availableWidth - width) / 2,
		y: bounds.minY + Math.max(0, Math.min(availableHeight - height, availableHeight * center - height / 2)),
		width,
		height,
	};
}

export function getPodProductKindForDefaultDesign(product = {}) {
	const normalizedName = `${product?.title || product?.productName || ""}`.toLowerCase();
	if (
		normalizedName.includes("t-shirt") ||
		normalizedName.includes("tee") ||
		(normalizedName.includes("shirt") &&
			!normalizedName.includes("sweatshirt"))
	) {
		return "apparel";
	}
	if (
		normalizedName.includes("hoodie") ||
		normalizedName.includes("sweatshirt") ||
		normalizedName.includes("pullover")
	) {
		return "hoodie";
	}
	if (normalizedName.includes("tote")) return "tote";
	if (normalizedName.includes("weekender") || normalizedName.includes("bag")) {
		return "bag";
	}
	if (normalizedName.includes("mug")) return "mug";
	if (normalizedName.includes("pillow")) return "pillow";
	if (normalizedName.includes("magnet")) return "magnet";
	if (normalizedName.includes("candle")) return "candle";
	return "default";
}

export function normalizePrintAreaPosition(value = "") {
	return `${value || ""}`
		.trim()
		.toLowerCase()
		.replace(/\s+/g, "_");
}

export const DEFAULT_POD_MUG_CAMERA = "right";

// Camera labels indicate the visible handle. Wrap coordinates control Printify placement.
const MUG_MOCKUP_VIEW = {
	left: { left: "38.33%", wrapX: 0.181, label: "Handle left" },
	front: { left: "32.29%", wrapX: 0.5, label: "Center wrap" },
	right: { left: "26.25%", wrapX: 0.819, label: "Handle right" },
};

export function getPodMugMockupConfig(camera = DEFAULT_POD_MUG_CAMERA) {
	const view = MUG_MOCKUP_VIEW[camera] || MUG_MOCKUP_VIEW[DEFAULT_POD_MUG_CAMERA];
	return {
		label: view.label,
		frame: { top: "30.95%", left: view.left, width: "35.42%", height: "41.43%", clampInset: 3 },
		projection: { x: view.wrapX, y: 0.5, scale: 0.35 },
	};
}

const POD_EDITOR_FRAME_CONFIG = {
	byBlueprint: {
		77: {
			front: { top: "24.2%", left: "35.25%", width: "28%", height: "35.28%", clampInset: 4 },
		},
		706: {
			front: { top: "27.7%", left: "32.1%", width: "34.56%", height: "43.52%", clampInset: 4 },
		},
		220: {
			front: { top: "17.56%", left: "18.59%", width: "64.48%", height: "63%", clampInset: 2 },
		},
		326: {
			front: { top: "38%", left: "20%", width: "60%", height: "54%", clampInset: 1 },
		},
		1048: {
			front: { top: "35%", left: "30%", width: "40%", height: "44%", clampInset: 2 },
		},
		1313: {
			front: { top: "50.8%", left: "35.4%", width: "29.21%", height: "34.29%", clampInset: 3 },
			back: { top: "28%", left: "27%", width: "46%", height: "54%", clampInset: 3 },
		},
		1464: {
			front: { top: "12%", left: "12%", width: "76%", height: "76%", clampInset: 1 },
		},
	},
	byKind: {
		apparel: {
			front: { top: "20%", left: "23%", width: "54%", height: "68%", clampInset: 4 },
			back: { top: "20%", left: "23%", width: "54%", height: "68%", clampInset: 4 },
		},
		hoodie: {
			front: { top: "23%", left: "25%", width: "50%", height: "63%", clampInset: 4 },
			back: { top: "20%", left: "23%", width: "54%", height: "69%", clampInset: 4 },
			left_sleeve: { top: "30%", left: "8%", width: "13%", height: "37%", clampInset: 4 },
			right_sleeve: { top: "30%", left: "79%", width: "13%", height: "37%", clampInset: 4 },
			neck: { top: "18%", left: "44%", width: "12%", height: "10%", clampInset: 2 },
		},
		tote: {
			front: { top: "28%", left: "27%", width: "46%", height: "54%", clampInset: 3 },
			back: { top: "28%", left: "27%", width: "46%", height: "54%", clampInset: 3 },
		},
		bag: {
			front: { top: "38%", left: "20%", width: "60%", height: "54%", clampInset: 1 },
		},
		mug: {
			front: { top: "28%", left: "18%", width: "64%", height: "50%", clampInset: 3 },
		},
		pillow: {
			front: { top: "30%", left: "29%", width: "42%", height: "42%", clampInset: 2 },
		},
		magnet: {
			front: { top: "12%", left: "12%", width: "76%", height: "76%", clampInset: 1 },
		},
		candle: {
			front: { top: "35%", left: "30%", width: "40%", height: "44%", clampInset: 2 },
		},
		default: {
			front: { top: "20%", left: "20%", width: "60%", height: "75%", clampInset: 3 },
		},
	},
};

export function getPodEditorSurfaceConfig(product = {}, positionInput = "", mugCamera = DEFAULT_POD_MUG_CAMERA) {
	const kind = getPodProductKindForDefaultDesign(product);
	const position = normalizePrintAreaPosition(positionInput || "front");
	if (kind === "mug" && position === "front") return getPodMugMockupConfig(mugCamera).frame;
	const blueprintId = Number(product?.printifyProductDetails?.blueprint_id || 0);
	const blueprintConfig = POD_EDITOR_FRAME_CONFIG.byBlueprint[blueprintId]?.[position];
	if (blueprintConfig) return blueprintConfig;
	const kindConfig = POD_EDITOR_FRAME_CONFIG.byKind[kind] || POD_EDITOR_FRAME_CONFIG.byKind.default;
	return kindConfig[position] || kindConfig.front || POD_EDITOR_FRAME_CONFIG.byKind.default.front;
}

export function tunePodVisualPrintAreaFrame(frame = {}, product = {}, positionInput = "") {
	const kind = getPodProductKindForDefaultDesign(product);
	const position = normalizePrintAreaPosition(positionInput || "front");
	if (kind !== "bag" || position !== "front") return frame;
	const blueprintId = Number(product?.printifyProductDetails?.blueprint_id || 0);
	const top = parsePercentValue(frame.top);
	const height = parsePercentValue(frame.height);
	const shrinkFactor = blueprintId === 326 ? 0.66 : 0.84;
	const nextHeight = clampNumber(
		height * shrinkFactor,
		8,
		Math.max(8, 100 - top)
	);
	const centerPreservingTop =
		blueprintId === 326
			? top + (height - nextHeight) * 0.57
			: top + (height - nextHeight) / 2;
	return {
		...frame,
		top: formatPercentValue(
			clampNumber(centerPreservingTop + (blueprintId === 326 ? 0.35 : 0.4), 0, 100 - nextHeight)
		),
		height: formatPercentValue(nextHeight),
	};
}

export function resolvePrintifySafeBounds(containerWidth, containerHeight, insetPercent = 0) {
	const width = Math.max(0, Number(containerWidth) || 0);
	const height = Math.max(0, Number(containerHeight) || 0);
	const safeInsetPercent = clampNumber(Number(insetPercent) || 0, 0, 45);
	const insetX = (width * safeInsetPercent) / 100;
	const insetY = (height * safeInsetPercent) / 100;
	return {
		minX: insetX,
		minY: insetY,
		maxX: Math.max(insetX, width - insetX),
		maxY: Math.max(insetY, height - insetY),
	};
}

function clampNumber(value, min, max) {
	return Math.min(max, Math.max(min, value));
}

function parsePercentValue(value = "") {
	if (typeof value === "number" && Number.isFinite(value)) return value;
	const parsed = parseFloat(`${value || ""}`.replace("%", ""));
	return Number.isFinite(parsed) ? parsed : 0;
}

function formatPercentValue(value = 0) {
	return `${Number(value).toFixed(4).replace(/\.?0+$/, "")}%`;
}
