import {
	getPodArtworkTheme,
	normalizePodDesignStyle,
	POD_DESIGN_STYLES,
} from "@/lib/pod-artwork.mjs";

export const POD_DEFAULT_DESIGN_STYLE = "signature";
export { normalizePodDesignStyle, POD_DESIGN_STYLES };

export function getOccasionDesignPreset(occasion, styleInput, { surfaceColor } = {}) {
	const theme = getPodArtworkTheme(occasion, styleInput, surfaceColor);
	return {
		artworkStyle: theme.style,
		artworkOccasion: theme.occasionKey,
		artworkAccentColor: theme.accentColor,
		artworkSurfaceColor: theme.surfaceColor,
		fontFamily: theme.fontFamily,
		fontWeight: theme.fontWeight,
		fontStyle: "normal",
		fontSize: 28,
		letterSpacing: theme.letterSpacing,
		textColor: theme.textColor,
		backgroundColor: "transparent",
		messageGradientStart: "transparent",
		messageGradientEnd: "transparent",
		messageBorderColor: "transparent",
		messageBorderWidth: 0,
		borderRadius: 0,
		paddingX: 0,
		paddingY: 0,
		textShadow: "none",
		messageShadow: "none",
		accentIcon: theme.mark,
		accentTextColor: theme.accentColor,
		accentBackgroundColor: "transparent",
		accentBackgroundColor2: "transparent",
		accentBorderColor: "transparent",
		accentBorderWidth: 0,
		accentShadow: "none",
		ornamentLeft: "",
		ornamentRight: "",
		ornamentColor: theme.accentColor,
	};
}
