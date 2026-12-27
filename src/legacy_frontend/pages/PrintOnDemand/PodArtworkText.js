import {
	ARTWORK_LINE_STYLE,
	buildPodArtworkLockup,
	getArtworkIllustrationStyle,
	getPodArtworkTheme,
} from "@/lib/pod-artwork.mjs";

export default function PodArtworkText({ element }) {
	const compact = typeof element.artworkCompact === "boolean" ? element.artworkCompact :
		(Number(element.width) > 0 && Number(element.height) > 0 &&
			Number(element.width) / Number(element.height) > 2.7);
	const theme = getPodArtworkTheme(element.artworkOccasion, element.artworkStyle, element.artworkSurfaceColor);
	const layout = buildPodArtworkLockup({
		message: element.text,
		occasion: element.artworkOccasion,
		name: element.artworkName,
		style: element.artworkStyle,
		compact,
		color: element.color || theme.textColor,
		accentColor: element.artworkAccentColor || theme.accentColor,
		detailColor: theme.detailColor,
		fontFamily: element.fontFamily,
		fontWeight: element.fontWeight,
		fontStyle: element.fontStyle,
		letterSpacing: element.letterSpacing,
	});
	const drawing = layout.illustration;

	return (
		<span style={layout.wrapperStyle}>
			<svg
				aria-hidden='true'
				viewBox={drawing.viewBox}
				fill='none'
				strokeLinejoin='round'
				strokeLinecap='round'
				style={getArtworkIllustrationStyle(drawing)}
			>
				{drawing.paths.map((path) => (
					<path key={path.d} {...path} />
				))}
			</svg>
			<span style={layout.copyStyle}>
				{layout.rows.map(({ text, style }, index) => (
					<span key={index} style={{ ...ARTWORK_LINE_STYLE, ...style }}>
						{text}
					</span>
				))}
			</span>
		</span>
	);
}
