const MAX_FEED_IDENTIFIER_LENGTH = 50;

function toFeedIdToken(value = "") {
	if (typeof value === "symbol") return "";
	return `${value ?? ""}`.trim()
		.replace(/[^a-zA-Z0-9._-]+/g, "-")
		.replace(/-+/g, "-")
		.replace(/^-|-$/g, "");
}

function hashFeedToken(value) {
	let hash = 2166136261;
	for (const char of value) {
		hash ^= char.charCodeAt(0);
		hash = Math.imul(hash, 16777619);
	}
	return (hash >>> 0).toString(36);
}

function trimFeedToken(value, maxLength) {
	if (maxLength <= 0) return "";
	return toFeedIdToken(value).slice(0, maxLength).replace(/-+$/g, "");
}

function buildScopedFeedIdentifier(primary, secondary, scope) {
	const primaryToken = trimFeedToken(primary, 24) || "item";
	const secondaryToken = toFeedIdToken(secondary);
	const scopeToken = toFeedIdToken(scope);
	const raw = [primaryToken, secondaryToken, scopeToken].filter(Boolean).join("-");
	if (raw.length <= MAX_FEED_IDENTIFIER_LENGTH) return raw;

	const hash = hashFeedToken(raw).slice(0, 6);
	const secondaryMaxLength = MAX_FEED_IDENTIFIER_LENGTH - primaryToken.length - hash.length - 2;
	const compactSecondary = trimFeedToken(secondaryToken || scopeToken || "variant", secondaryMaxLength);
	return [primaryToken, compactSecondary, hash].filter(Boolean).join("-");
}

function getOccasionToken(occasion) {
	return toFeedIdToken(occasion || "custom") || "custom";
}

export function getPodCatalogItemId(productId, selection = {}, occasion, index = 0) {
	const variantIdentity = selection.variantSku || selection.variantId || selection.token || `${index + 1}`;
	return buildScopedFeedIdentifier(productId, variantIdentity, getOccasionToken(occasion));
}

export function getPodCatalogGroupId(productId, occasion) {
	return buildScopedFeedIdentifier(productId, getOccasionToken(occasion));
}

export function getRegularCatalogItemId(productId, attribute, index = 0) {
	if (!attribute) return String(productId);
	const variantToken = toFeedIdToken(attribute.SubSKU) || toFeedIdToken(attribute.PK) || `${index + 1}`;
	return buildScopedFeedIdentifier(productId, variantToken);
}
