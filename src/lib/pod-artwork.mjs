import { POD_OCCASION_DRAWINGS } from "./pod-occasion-illustrations.mjs";
import { renderPodCandleLabelSvg } from "./pod-candle-label.mjs";

export const POD_ARTWORK_REVISION = 3;

export const POD_DESIGN_STYLES = [
	{ id: "signature", label: "Signature", description: "Playful script and illustrated keepsakes" },
	{ id: "garden", label: "Garden", description: "Storybook details and classic serif type" },
	{ id: "nocturne", label: "Nocturne", description: "Bold lettering and graphic accents" },
];

const PALETTES = {
	champagne: { ink: "#512c25", accent: "#93550f", pale: "#fff0d7", glow: "#efc483", detail: "#c04b44", bright: "#f6a695" },
	rose: { ink: "#651b3b", accent: "#a23b60", pale: "#ffe9ef", glow: "#f8adc6", detail: "#bc5259", bright: "#f48a99" },
	lilac: { ink: "#452b66", accent: "#7351a0", pale: "#f5eaff", glow: "#dfbffd", detail: "#b45277", bright: "#f5a5cf" },
	slate: { ink: "#233c72", accent: "#45679e", pale: "#eaf2ff", glow: "#b6d0ff", detail: "#a05a26", bright: "#f5c475" },
	sage: { ink: "#20513c", accent: "#3f775e", pale: "#e9f5e7", glow: "#ade1bf", detail: "#ba623b", bright: "#f6a572" },
	pine: { ink: "#155240", accent: "#34776a", pale: "#e4f5e8", glow: "#a8ddce", detail: "#a53246", bright: "#f68d9d" },
};

const OCCASION_ART = {
	birthday: { palette: "champagne", mark: "\u2726" },
	anniversary: { palette: "rose", mark: "\u2665\uFE0E" },
	wedding: { palette: "champagne", mark: "\u25C7" },
	graduation: { palette: "slate", mark: "\u2726" },
	"baby shower": { palette: "sage", mark: "\u2727", accent: "#8e492b", glow: "#f3bb82" },
	"bridal shower": { palette: "lilac", mark: "\u2766" },
	housewarming: { palette: "sage", mark: "\u2302" },
	"mother's day": { palette: "rose", mark: "\u273F" },
	"father's day": { palette: "slate", mark: "\u25C6" },
	"valentine's day": { palette: "rose", mark: "\u2665\uFE0E" },
	ramadan: { palette: "pine", mark: "\u263E" },
	eid: { palette: "pine", mark: "\u2727" },
	christmas: { palette: "pine", mark: "\u2736", accent: "#176451", glow: "#91d3b7" },
	thanksgiving: { palette: "champagne", mark: "\u2766" },
	retirement: { palette: "slate", mark: "\u2726" },
	"get well soon": { palette: "sage", mark: "\u273F" },
	"new baby": { palette: "lilac", mark: "\u2727" },
	"just because": { palette: "champagne", mark: "\u2661" },
};

const SYSTEM_SERIF = "Georgia, 'Times New Roman', serif";
const BRAND_SANS = "'Montserrat', Arial, sans-serif";
const DESIGN_PROFILES = {
	signature: {
		fontFamily: "'Oleo Script', Georgia, serif",
		fontWeight: "700",
		letterSpacing: "0",
		headlineScale: 1.17,
		illustrationWidth: 4.55,
		illustrationStroke: 2.45,
		illustrationFill: 0.44,
	},
	garden: {
		fontFamily: SYSTEM_SERIF,
		fontWeight: "700",
		letterSpacing: "-0.025em",
		headlineScale: 1.05,
		illustrationWidth: 4.2,
		illustrationStroke: 2,
		illustrationFill: 0.38,
	},
	nocturne: {
		fontFamily: BRAND_SANS,
		fontWeight: "800",
		letterSpacing: "0.028em",
		headlineScale: 0.94,
		illustrationWidth: 4.65,
		illustrationStroke: 2.7,
		illustrationFill: 0.61,
		textTransform: "uppercase",
	},
};

const LIGHT_SURFACE = "#f6eee1";
const DARK_SURFACE = "#29313b";

export function normalizePodDesignStyle(value) {
	return Object.hasOwn(DESIGN_PROFILES, value) ? value : "signature";
}

export function resolvePodSurfaceColor(value) {
	const color = String(value || "").trim().toLowerCase();
	if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(color)) return color.slice(0, 7);
	if (/^#[0-9a-f]{3}$/.test(color)) return "#" + [...color.slice(1)].map((digit) => digit.repeat(2)).join("");
	if (/\b(white|ivory|natural|cream|light|sand|pastel|bone|mist|beige|heather grey|sport grey)\b/.test(color)) return LIGHT_SURFACE;
	if (/\b(black|navy|dark|charcoal|pepper|graphite|maroon|burgundy|forest|indigo|espresso|denim|chocolate|midnight|ink|oxblood|berry|purple|royal|red)\b/.test(color)) return DARK_SURFACE;
	return LIGHT_SURFACE;
}

function luminance(value) {
	const channels = [1, 3, 5].map((start) => {
		const channel = parseInt(value.slice(start, start + 2), 16) / 255;
		return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	});
	return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

export function getArtworkContrast(first, second) {
	const a = luminance(first);
	const b = luminance(second);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function contrastSafeInk(ink, surface) {
	if (getArtworkContrast(ink, surface) >= 4.5) return ink;
	return getArtworkContrast("#000000", surface) >= getArtworkContrast("#ffffff", surface)
		? "#000000"
		: "#ffffff";
}

function contrastSafeDetail(detail, accent, surface) {
	return getArtworkContrast(detail, surface) >= 3 ? detail : accent;
}

export function getPodArtworkTheme(occasion, styleInput, surfaceInput) {
	const style = normalizePodDesignStyle(styleInput);
	const requestedOccasion = String(occasion || "").trim().toLowerCase();
	const occasionKey = Object.hasOwn(OCCASION_ART, requestedOccasion) ? requestedOccasion : "birthday";
	const design = OCCASION_ART[occasionKey];
	const palette = PALETTES[design.palette];
	const surfaceColor = resolvePodSurfaceColor(surfaceInput);
	const darkSurface = luminance(surfaceColor) < 0.179;
	const primaryInk = darkSurface
		? palette.pale
		: style === "nocturne"
			? "#272731"
			: palette.ink;
	const accentInk = darkSurface ? (design.glow || palette.glow) : (design.accent || palette.accent);
	const accentColor = contrastSafeInk(accentInk, surfaceColor);
	return {
		...DESIGN_PROFILES[style],
		style,
		occasionKey,
		surfaceColor,
		mark: design.mark,
		textColor: contrastSafeInk(primaryInk, surfaceColor),
		accentColor,
		detailColor: contrastSafeDetail(darkSurface ? palette.bright : palette.detail, accentColor, surfaceColor),
	};
}

export const ARTWORK_LOCKUP_STYLE = {
	display: "flex",
	flexDirection: "column",
	alignItems: "center",
	justifyContent: "center",
	gap: "0.08em",
	width: "100%",
	maxWidth: "100%",
	lineHeight: 1,
	textAlign: "center",
};

export const ARTWORK_LINE_STYLE = {
	display: "block",
	maxWidth: "100%",
	whiteSpace: "pre-wrap",
	overflowWrap: "anywhere",
};

export const ARTWORK_COPY_STYLE = {
	display: "flex",
	flexDirection: "column",
	alignItems: "center",
	gap: "0.08em",
	minWidth: 0,
	maxWidth: "100%",
};

const OCCASION_LAYOUTS = { signature: 0, garden: 1, nocturne: 2 };
const ILLUSTRATION_VIEWBOX = "0 0 100 56";

function getArtworkDrawing(occasion) {
	const key = String(occasion || "").trim().toLowerCase();
	return Object.hasOwn(POD_OCCASION_DRAWINGS, key) ? POD_OCCASION_DRAWINGS[key] : POD_OCCASION_DRAWINGS.birthday;
}

function getArtworkIllustration(design, style, drawing, position, compact, ink, accent, detail) {
	const variant = drawing.styles?.[style] || drawing;
	const width = position === "side" ? (compact ? 2.55 : 3.03) : design.illustrationWidth;
	const accentColor = accent || ink;
	return {
		viewBox: ILLUSTRATION_VIEWBOX,
		width,
		height: width * 0.56,
		order: position === "interlude" ? 1 : undefined,
		paths: [
			{ d: variant.fill, fill: accentColor, fillOpacity: design.illustrationFill },
			{ d: variant.detail, fill: detail || accentColor },
			{ d: variant.ink, stroke: ink, strokeWidth: design.illustrationStroke },
			{ d: variant.accent, stroke: detail || accentColor, strokeWidth: design.illustrationStroke * 0.78 },
		].filter(({ d }) => d),
	};
}

function getArtworkMessageParts(message, name, promoteName) {
	if (message.includes("\n")) return { headline: message };
	const safeName = String(name || "").trim();
	const nameIndex = safeName ? message.lastIndexOf(safeName) : -1;
	const nameFits = nameIndex > 3 && /^[.!?]*$/.test(message.slice(nameIndex + safeName.length));
	const dedication = nameFits ? message.slice(nameIndex) : "";
	const main = nameFits ? message.slice(0, nameIndex).trimEnd() : message;
	if (promoteName && dedication) return { lead: main, headline: dedication };
	const leadSplit = main.match(/^(Congrats on your|Congrats(?:,[^\n]+?)? -|Happy|Merry|Celebrating|Showered with|Home sweet|Welcome,?|Grateful for|Get well|Made with|Ramadan|Eid)\s+(.+)$/i);
	return {
		lead: leadSplit?.[1] || "",
		headline: leadSplit?.[2] || main,
		dedication,
	};
}

export function buildPodArtworkLockup({
	message,
	occasion,
	name,
	style,
	compact = false,
	color,
	accentColor,
	detailColor,
	fontFamily,
	fontWeight,
	fontStyle,
	letterSpacing,
} = {}) {
	const safeMessage = String(message || "").trim();
	const normalizedStyle = normalizePodDesignStyle(style);
	const design = DESIGN_PROFILES[normalizedStyle];
	const drawing = getArtworkDrawing(occasion);
	const { lead, headline, dedication } = getArtworkMessageParts(safeMessage, name, drawing.promoteName);
	const preferredPosition = drawing.layout[OCCASION_LAYOUTS[normalizedStyle]];
	const position = compact ? "side" : preferredPosition === "interlude" && !lead ? "stack" : preferredPosition;
	const side = position === "side";
	const interlude = position === "interlude";
	const reverse = normalizedStyle === "nocturne";
	const illustration = getArtworkIllustration(design, normalizedStyle, drawing, position, compact, color, accentColor, detailColor);
	const wrapperStyle = {
		...ARTWORK_LOCKUP_STYLE,
		flexDirection: side ? (reverse ? "row-reverse" : "row") : position === "below" ? "column-reverse" : "column",
		gap: side ? "0.40em" : "0.13em",
	};
	const copyStyle = interlude ? { display: "contents", gap: wrapperStyle.gap } : {
		...ARTWORK_COPY_STYLE,
		alignItems: side ? (reverse ? "flex-end" : "flex-start") : "center",
		textAlign: side ? (reverse ? "right" : "left") : "center",
		gap: normalizedStyle === "nocturne" ? "0.15em" : "0.10em",
	};
	const mainTypography = {
		color,
		fontFamily: fontFamily || design.fontFamily,
		fontWeight: fontWeight || design.fontWeight,
		fontStyle: fontStyle || "normal",
		letterSpacing: letterSpacing ?? design.letterSpacing,
		textTransform: design.textTransform,
	};
	const supporting = {
		color: accentColor || color,
		fontFamily: BRAND_SANS,
		fontWeight: normalizedStyle === "garden" ? "600" : "750",
		fontSize: normalizedStyle === "nocturne" ? "0.55em" : "0.52em",
		lineHeight: 1.2,
		letterSpacing: interlude ? "0.21em" : "0.115em",
		textTransform: "uppercase",
	};
	return {
		rows: [
			lead && { text: lead, style: supporting },
			{ text: headline || safeMessage, style: {
				...mainTypography,
				fontSize: (compact ? design.headlineScale * 0.93 : design.headlineScale) + "em",
				lineHeight: 1.03,
				order: interlude ? 2 : undefined,
			} },
			dedication && { text: dedication, style: { ...supporting, fontSize: "0.49em", letterSpacing: "0.06em", textTransform: "none", order: interlude ? 3 : undefined } },
		].filter(Boolean),
		illustration,
		position,
		wrapperStyle,
		copyStyle,
	};
}

function estimateArtworkLineWidth({ text, style }) {
	const raw = style.textTransform === "uppercase" ? text.toUpperCase() : text;
	const spacing = Number.parseFloat(style.letterSpacing) || 0;
	const width = (char) => {
		if (/\s|[iIl1.,:!;|'’]/.test(char)) return 0.30;
		if (/[MW@%]/.test(char)) return 0.92;
		if (/[A-Z]/.test(char)) return 0.71;
		if (/[a-z0-9?\-]/.test(char)) return 0.54;
		return 0.92;
	};
	return Math.max(...raw.split("\n").map((line) =>
		Array.from(line).reduce((length, char) => length + width(char) + spacing, 0)
	)) * (Number.parseFloat(style.fontSize) || 1);
}

export function getPodArtworkFontSize({ width, height, message, occasion, style, name, compact = false } = {}) {
	const layout = buildPodArtworkLockup({ message, occasion, style, name, compact });
	const copyWidth = Math.max(1, ...layout.rows.map(estimateArtworkLineWidth));
	const side = layout.position === "side";
	const gap = Number.parseFloat(layout.wrapperStyle.gap);
	const copyGap = Number.parseFloat(layout.copyStyle.gap);
	const wide = side ? copyWidth + layout.illustration.width + gap : Math.max(layout.illustration.width, copyWidth);
	const textHeight = layout.rows.reduce((sum, row) =>
		sum + row.text.split("\n").length * parseFloat(row.style.fontSize) * row.style.lineHeight, 0) +
		Math.max(0, layout.rows.length - 1) * copyGap;
	const tall = side
		? Math.max(textHeight, layout.illustration.height)
		: textHeight + layout.illustration.height + gap;
	return Math.max(1, Math.floor(Math.min(Number(width) / Math.max(1, wide), Number(height) / Math.max(1, tall)) * 0.86) || 1);
}

export function getArtworkIllustrationStyle(illustration) {
	return { display: "block", flexShrink: 0, width: illustration.width + "em", height: illustration.height + "em", order: illustration.order };
}

function escapeHtml(value) {
	return String(value ?? "").replace(/[&<>"']/g, (char) => ({
		"&": "&amp;",
		"<": "&lt;",
		">": "&gt;",
		"\"": "&quot;",
		"'": "&#39;",
	})[char]);
}

function serializeInlineStyle(style) {
	return Object.entries(style)
		.filter(([, value]) => value !== undefined)
		.map(([key, value]) => key.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase()) + ":" + value)
		.join(";");
}

export function buildPodArtworkDocument({
	message,
	occasion,
	name,
	style,
	surfaceColor,
	width,
	height,
	designWidth,
	designHeight,
	centerX = 0.5,
	centerY = 0.5,
	compact: compactInput,
	candleLabel,
	fontSize: fontSizeInput,
	fontCss = "",
} = {}) {
	const w = Math.max(1, Math.min(12000, Math.round(Number(width)) || 1));
	const h = Math.max(1, Math.min(12000, Math.round(Number(height)) || 1));
	const compact = typeof compactInput === "boolean" ? compactInput : w / h > 2.7;
	const designW = Math.max(1, Math.min(w, Number(designWidth) || w * (compact ? 0.87 : 0.72)));
	const designH = Math.max(1, Math.min(h, Number(designHeight) || h * (compact ? 0.72 : 0.55)));
	const x = Math.min(1, Math.max(0, Number(centerX) || 0)) * w;
	const y = Math.min(1, Math.max(0, Number(centerY) || 0)) * h;
	const art = getPodArtworkTheme(occasion, style, surfaceColor);
	const layout = buildPodArtworkLockup({
		message,
		occasion,
		name,
		style,
		compact,
		color: art.textColor,
		accentColor: art.accentColor,
		detailColor: art.detailColor,
	});
	const fontSize = Number.isFinite(fontSizeInput) && fontSizeInput > 0
		? fontSizeInput
		: getPodArtworkFontSize({ width: designW, height: designH, message, occasion, style, name, compact });
	const rows = layout.rows.map(({ text, style: typography }) =>
		'<span style="' + escapeHtml(serializeInlineStyle({ ...ARTWORK_LINE_STYLE, ...typography })) + '">' + escapeHtml(text) + "</span>"
	).join("");
	const draw = layout.illustration;
	const illustration = '<svg aria-hidden="true" viewBox="' + draw.viewBox + '" style="' +
		serializeInlineStyle(getArtworkIllustrationStyle(draw)) + '" fill="none" stroke-linejoin="round" stroke-linecap="round">' +
		draw.paths.map((path) => "<path " + Object.entries(path)
			.filter(([, value]) => value !== undefined)
			.map(([key, value]) => key.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase()) + '="' + escapeHtml(value) + '"')
			.join(" ") + "/>").join("") + "</svg>";
	const copy = '<span style="' + serializeInlineStyle(layout.copyStyle) + '">' + rows + "</span>";
	const label = candleLabel
		? '<div class="candle-label">' + renderPodCandleLabelSvg(candleLabel) + "</div>"
		: "";
	const labelCss = label ? ".candle-label{position:absolute;inset:0}.candle-label svg{width:100%;height:100%;display:block;}" : "";
	return '<!doctype html><html><head><meta charset="utf-8"><style>' + fontCss +
		labelCss + 'html,body{margin:0;padding:0;background:transparent;}body{position:relative;width:' + w + 'px;height:' + h + 'px;overflow:hidden;}main{position:absolute;display:flex;align-items:center;left:' + x + 'px;top:' + y + 'px;width:' + designW +
		'px;height:' + designH + 'px;transform:translate(-50%,-50%);font-size:' + Math.max(1, fontSize) + 'px;box-sizing:border-box;}</style></head><body>' + label + '<main><div style="' +
		serializeInlineStyle(layout.wrapperStyle) + '">' + illustration + copy + '</div></main></body></html>';
}
