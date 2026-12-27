import assert from "node:assert/strict";
import test from "node:test";
import {
	catalogListPrice,
	featuredGlassFirst,
	getGlassCopy,
	getGlassType,
	isAvailableGlass,
} from "../src/lib/glass-catalog.mjs";
import { formatGlassShipping, getNationwideShippingPrice } from "../src/lib/catalog-shipping.js";
import { LOCAL_SHIPPING_OPTION_IDS } from "../src/lib/checkout-shipping.js";

const bowl = {
	_id: "6681b17a0916c8dd33b3a7d8",
	productName: "glass bowl blue, turquoise, white, gold",
	category: { categorySlug: "home-decor", categoryStatus: true },
	quantity: 3,
};

test("the glass label and collection require actual available glass", () => {
	assert.equal(isAvailableGlass(bowl), true);
	for (const overrides of [
		{ quantity: 0 }, { quantity: -1 }, { quantity: undefined },
		{ activeProduct: false }, { activeProductBySeller: false },
		{ category: { categoryStatus: false } },
		{ category: { categorySlug: "custom-design", categoryStatus: true } },
		{ isPrintifyProduct: true }, { printifyProductDetails: { POD: true } },
		{ productName: "scented candle" }, { productName: "glassware print" },
	]) {
		assert.equal(isAvailableGlass({ ...bowl, ...overrides }), false);
	}
});

test("glass groups use product names across the store categories", () => {
	for (const [name, type] of [
		["glass bowl", "bowls"], ["glass vase", "vases"],
		["glass windchime", "wind-chimes"], ["glass wind chime", "wind-chimes"],
		["glass gazing ball", "gazing-balls"], ["glass birdhouse", "birdhouses"],
		["glass pumpkin", "seasonal"], ["glass candle holder", "decor"],
	]) {
		assert.equal(getGlassType({ ...bowl, _id: "other", productName: name }), type);
	}
	assert.equal(getGlassType({ ...bowl, _id: "6695c2971234416259e85390", productName: "glass retro glass multicolor" }), "vases");
	assert.equal(getGlassCopy({ ...bowl, isPrintifyProduct: true }), undefined);
	const seasonal = { ...bowl, _id: "seasonal", productName: "glass pumpkin" };
	assert.ok(featuredGlassFirst(bowl, seasonal) < 0);
});

test("an inverted sale price never understates the amount payable", () => {
	assert.equal(catalogListPrice(42.99, 49.99), 49.99);
	assert.equal(catalogListPrice(29.99, 24.99), 29.99);
	assert.equal(catalogListPrice(undefined, 10), 10);
});

test("the advertised shipping rate excludes local, invalid and disabled options", () => {
	const carrier = { carrierName: "USPS", carrierStatus: true, shippingPrice_Unit: "USD", shippingPrice: 10 };
	const excluded = [
		{ ...carrier, carrierName: "Pickup", shippingPrice: 0 },
		{ ...carrier, carrierName: "Local delivery", shippingPrice: 5 },
		{ ...carrier, _id: LOCAL_SHIPPING_OPTION_IDS[0], shippingPrice: 1 },
		{ ...carrier, carrierStatus: false, shippingPrice: 2 },
		{ ...carrier, shippingPrice_Unit: "EUR", shippingPrice: 3 },
		{ ...carrier, shippingPrice: "" },
	];
	assert.equal(getNationwideShippingPrice(excluded), null);
	assert.equal(getNationwideShippingPrice([...excluded, carrier]), 10);
	assert.match(formatGlassShipping(10), /\$10 for one piece/);
	assert.match(formatGlassShipping(null), /checkout/);
});
