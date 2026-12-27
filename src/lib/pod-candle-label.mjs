const LABEL_SIZE = 1000;
const LABEL_BASE = "#e9dcc1";
const STRIPE_COLOR = "#9b804e";

// The photo is a curved jar. The print provider receives the flat label.
const LABEL_OUTLINE = {
	mockup: "M24 137Q500 213 976 137L967 945Q500 1053 33 945Z",
	print: "M20 22H980V978H20Z",
};

const STRIPES = Array.from({ length: 10 }, (_, index) => {
	const x = 6 + index * 103;
	const emphasis = Math.abs(index - 4.5) / 4.5;
	return [
		{ x, width: 31, opacity: 0.045 + emphasis * 0.07 },
		{ x: x + 37, width: 4, opacity: 0.06 + emphasis * 0.08 },
	];
}).flat();

export function getPodCandleLabelGraphic(view = "print") {
	return {
		size: LABEL_SIZE,
		outline: LABEL_OUTLINE[view === "mockup" ? "mockup" : "print"],
		base: LABEL_BASE,
		baseOpacity: 0.31,
		stripeColor: STRIPE_COLOR,
		stripes: STRIPES,
	};
}

export function renderPodCandleLabelSvg(view = "print") {
	const { size, outline, base, baseOpacity, stripeColor, stripes } = getPodCandleLabelGraphic(view);
	const bands = stripes.map(({ x, width, opacity }) => (
		`<rect x="${x}" width="${width}" height="${size}" fill-opacity="${opacity}"/>`
	)).join("");
	return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" preserveAspectRatio="none"><defs><clipPath id="candle-label-outline"><path d="${outline}"/></clipPath></defs><path d="${outline}" fill="${base}" fill-opacity="${baseOpacity}"/><g clip-path="url(#candle-label-outline)" fill="${stripeColor}">${bands}</g></svg>`;
}

export function paintPodCandleLabel(context, width, height) {
	const { size, outline, base, baseOpacity, stripeColor, stripes } = getPodCandleLabelGraphic();
	context.save();
	context.scale(width / size, height / size);
	const label = new Path2D(outline);
	context.clip(label);
	context.fillStyle = base;
	context.globalAlpha = baseOpacity;
	context.fillRect(0, 0, size, size);
	context.fillStyle = stripeColor;
	for (const stripe of stripes) {
		context.globalAlpha = stripe.opacity;
		context.fillRect(stripe.x, 0, stripe.width, size);
	}
	context.restore();
}

export function getPodCandlePrintPlacement({ x = 0.5, y = 0.5, scale = 1 } = {}) {
	// Invert the measured front mockup around the center of the physical label.
	return {
		x: 0.5 + (x - 0.5) * 0.76,
		y: 0.5 + (y - 0.614) * 1.075,
		scale: scale * 0.76,
	};
}

export function buildPodCandlePrintCanvas(artwork, placement, placeholderWidth, placeholderAspect) {
	const originalScale = Number(placement?.scale) || 1;
	const ratio = Number(placeholderAspect) || 1.5;
	const width = Math.min(4096, Math.max(Number(placeholderWidth) || 900, Math.round(artwork.width / originalScale)));
	const height = Math.round(width / ratio);
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d");
	context.imageSmoothingQuality = "high";
	paintPodCandleLabel(context, width, height);

	const { x, y, scale } = getPodCandlePrintPlacement(placement);
	const drawWidth = width * scale;
	const drawHeight = drawWidth * artwork.height / artwork.width;
	const centerX = x * width;
	const centerY = y * height;
	context.drawImage(artwork, centerX - drawWidth / 2, centerY - drawHeight / 2, drawWidth, drawHeight);
	return canvas;
}
