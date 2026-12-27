import { getPodCatalogItemId, getRegularCatalogItemId } from "./catalog-item-id";
import { POD_DEFAULT_OCCASION } from "./pod-occasions";
import { findMatchingPodVariant, normalizePodProduct } from "./pod-product";
import {
	findBestProductAttribute,
	getPodOccasions,
	getPodVariantSelections,
	getProductPrice,
	isPodProduct,
} from "./product-helpers";

function resolvePodOccasion(product, occasion) {
	const options = getPodOccasions(product);
	const token = String(occasion || "").trim().toLowerCase();
	return options.find((value) => value.toLowerCase() === token) ||
		options.find((value) => value === POD_DEFAULT_OCCASION) || options[0] || POD_DEFAULT_OCCASION;
}

function resolvePodSelection(product, selection, variant) {
	const explicitSelection = selection.variantId || selection.variantSku;
	const source = variant || (explicitSelection ? null : findMatchingPodVariant(normalizePodProduct(product), selection));
	const variantId = String(source?.id || selection.variantId || "");
	const variantSku = String(source?.sku || selection.variantSku || "");
	const selections = getPodVariantSelections(product);
	return selections.find((entry) => variantId && entry.variantId === variantId) ||
		selections.find((entry) => variantSku && entry.variantSku === variantSku) ||
		(variantId || variantSku ? { ...selection, variantId, variantSku, price: source?.price } : null) ||
		selections.find((entry) => entry.isDefault) || selections[0] || { token: "default" };
}

function getPrice(price, attribute, variant, product) {
	const variantPrice = Number(variant?.price);
	const variantAmount = Number.isInteger(variantPrice) && variantPrice >= 100 ? variantPrice / 100 : variantPrice;
	const regularPrice = Number(attribute?.priceAfterDiscount) > 0 ? attribute.priceAfterDiscount : attribute?.price;
	const effective = price ?? regularPrice ?? (variantAmount > 0 ? variantAmount : getProductPrice(product));
	return Math.max(0, Number(effective) || 0);
}

export function buildCommerceItem(product = {}, {
	attribute,
	variant,
	selection = {},
	occasion,
	quantity = 1,
	price,
} = {}) {
	const productId = product?._id || product?.productId || product?.id;
	if (!productId) return null;

	const pod = isPodProduct(product);
	const selectedAttribute = attribute && Object.keys(attribute).length
		? attribute
		: pod ? null : findBestProductAttribute(product, selection);
	const selectedVariant = pod ? resolvePodSelection(product, selection, variant) : null;
	const attributes = Array.isArray(product.productAttributes) ? product.productAttributes : [];
	const attributeIndex = Math.max(0, attributes.findIndex((entry) =>
		entry === selectedAttribute ||
		(selectedAttribute?.SubSKU && entry?.SubSKU === selectedAttribute.SubSKU) ||
		(selectedAttribute?.PK && entry?.PK === selectedAttribute.PK)
	));
	const chosenOccasion = pod ? resolvePodOccasion(product, occasion) : "";
	const choices = selectedVariant || selectedAttribute || selection;
	return {
		item_id: pod
			? getPodCatalogItemId(productId, selectedVariant, chosenOccasion)
			: getRegularCatalogItemId(productId, selectedAttribute, attributeIndex),
		item_name: product.productName || product.name || product.title || "",
		item_variant: [choices.color, choices.size, choices.scent, chosenOccasion].filter(Boolean).join(" / "),
		price: getPrice(price, selectedAttribute, selectedVariant, product),
		quantity: Math.max(1, Number(quantity) || 1),
	};
}

function buildStoredCommerceItem(item = {}, attribute, quantity) {
	if (!item) return null;
	const { customDesign, allProductDetailsIncluded } = item;
	const product = allProductDetailsIncluded || {
		_id: item.productId || item._id || item.id,
		productName: item.name,
		printifyProductDetails: item.printifyProductDetails || (customDesign ? { POD: true } : null),
	};
	const selection = {
		color: attribute?.color || customDesign?.color || item.color,
		size: attribute?.size || customDesign?.size || item.size,
		scent: attribute?.scent || customDesign?.scent || item.scent,
		variantId: attribute?.variantId || customDesign?.variantId,
		variantSku: attribute?.variantSku || customDesign?.variantSku,
	};
	return buildCommerceItem(product, {
		attribute,
		selection,
		occasion: customDesign?.occasion,
		quantity,
		price: item.priceAfterDiscount ?? item.price,
	});
}

export function buildCartCommerceItem(item) {
	return buildStoredCommerceItem(item, item?.chosenProductAttributes, item?.amount);
}

export function buildOrderCommerceItem(item) {
	return buildStoredCommerceItem(item, item?.chosenAttributes, item?.ordered_quantity);
}
