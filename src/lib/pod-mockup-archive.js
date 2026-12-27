import archive from "./data/pod-mockups-v4.json";
import candleArchive from "./data/pod-candle-mockups-v6.json";

export const POD_CANDLE_PRODUCT_ID = "680a7bc8f0b2fd0437cfdbc8";

export function getPodMockupOccasionKey(occasion = "") {
	return String(occasion || "Birthday").trim().toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-");
}

export function getArchivedPodMockup(productId, variantId, occasion, style = "signature", position = "front", format = "webp") {
	if (position !== "front" || !Object.hasOwn(archive, productId)) return "";
	const original = archive[productId];
	const id = String(variantId || original.defaultVariant);
	const occasionKey = getPodMockupOccasionKey(occasion);
	const override = productId === POD_CANDLE_PRODUCT_ID ? candleArchive[productId] : null;
	const product = override?.variants[id] && override.occasions.includes(occasionKey) && override.styles.includes(style)
		? override
		: original;
	const group = product.variants[id];
	if (!group || !product.occasions.includes(occasionKey) || !product.styles.includes(style)) return "";
	return `/pod-mockups/${product.version || "v4"}/${group}/${occasionKey}-${style}.${format === "jpg" ? "jpg" : "webp"}`;
}
