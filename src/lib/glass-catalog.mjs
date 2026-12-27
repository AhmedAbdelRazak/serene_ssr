// Product IDs are shared by the store and both catalog feeds. Titles, copy and
// display order are editorial. Stock, images and prices always come from the API.
const highlights = new Map([
	[
		"668881f07c77e46961b309e1",
		["Green Glass Jellyfish Wind Chime", "Gold flecks catch the light in the green glass dome. Four twisted glass tendrils hang below it. The chime measures 10 inches from top to bottom."],
	],
	[
		"6681b17a0916c8dd33b3a7d8",
		["Blue & Turquoise Mosaic Glass Bowl", "Patches of turquoise, deep blue and white wrap around this round glass bowl. Small flecks of gold glint between them. At 6.5 inches across, it fits on a side table or a narrow console."],
	],
	[
		"67f87b209bca40bb228ec70f",
		["Amber & Gray Blown Glass Vase", "Amber glass rises in soft vertical folds to a smoky gray, rippled rim. The vase stands 11.25 inches tall. Give it a spot near a window to see the colors change with the light."],
	],
	[
		"6805b5197c56d1de4b1985e8",
		["Blue, Green & Yellow Blown Glass Gazing Ball", "Swirls of blue, light green and yellow wrap around this 9-inch glass sphere. Turn it to find your favorite mix of colors."],
	],
	[
		"669331925e796e948f7f951f",
		["Blue Glass Jellyfish Wind Chime", "A translucent ocean-blue dome sits above slender, curling glass tendrils. This hanging jellyfish measures 9 inches tall and 4 inches across."],
	],
	[
		"6681b2970916c8dd33b3a81a",
		["White & Gray Glass Donut Vase", "Gray speckles fade to white around an open center. This ring-shaped vase stands 8.75 inches tall and measures just 2.75 inches deep, a good fit for a mantel or narrow shelf."],
	],
	[
		"67fb0ee1d9fdc47959405fcb",
		["Blue, Black & Gold Blown Glass Bowl", "Bands of blue and black sweep around this round bowl, crossed by slender streaks of gold. It measures 8 inches across and 7 inches tall."],
	],
	[
		"6805ab287c56d1de4b198585",
		["Red & Orange Blown Glass Gazing Ball", "Warm red and orange patterns curve around this 9-inch blown glass sphere. Its glossy surface reflects the light and colors around it."],
	],
	[
		"66861ec483fb21620aa20b19",
		["Light Blue Mosaic Glass Bowl", "Light blue and white glass meet tiny flecks of gold in this round decorative bowl. It measures 5.25 inches across and 5 inches tall."],
	],
	[
		"66860cea83fb21620aa206a7",
		["Mint & Amber Blown Glass Bowl", "A pale mint rim meets a deep amber base in this two-tone glass bowl. The rounded shape measures 7 inches across and 6 inches tall."],
	],
	[
		"6684c4b783fb21620aa1ff18",
		["Smoky Gray Blown Glass Bowl", "A smoky gray gradient darkens toward the base of this round glass bowl. It measures 8 inches across and 7 inches tall."],
	],
	[
		"66860fd283fb21620aa20732",
		["Smoky Gray & Amber Blown Glass Bowl", "The glossy glass shades from dark amber at the base to smoky gray at the rim. This round decorative bowl measures 7 inches across and 6 inches tall."],
	],
	[
		"6688348d62cf1c18f9bd09f4",
		["Asymmetrical Blue & Green Glass Bowl", "One side of the rim rises above the other. Blue, green and gold swirls follow the curve of the glass. The bowl measures 6.25 inches across."],
	],
	[
		"66874ac862cf1c18f9bd0221",
		["White & Gray Round Glass Bowl", "Wisps of gray trace the curve of this white glass bowl. Its soft, neutral colors work well on a wood table or a painted shelf. It measures 8 inches across and 7 inches tall."],
	],
	[
		"66874ee562cf1c18f9bd03cd",
		["Taupe & Brown Round Glass Bowl", "A textured surface adds depth to the warm taupe and brown glass. This round bowl measures 8 inches across and 7 inches tall."],
	],
	[
		"67f9c8dcd9fdc479594052b5",
		["Blue-Green Blown Glass Pumpkin", "A curled amber stem tops the ribbed teal glass. This small decorative pumpkin measures 5 inches across."],
	],
	[
		"66949fc68604721a6bbb0024",
		["White & Gray Swirl Glass Vase", "Fine gray lines swirl across white glass and follow the curve of the vase toward its narrow opening. It stands 11 inches tall."],
	],
	[
		"6695c2971234416259e85390",
		["Turquoise Multicolor Retro Glass Vase", "A turquoise swirl circles the slender neck. Red, orange and black speckles cover the rounded base of this 11.5-inch vase."],
	],
	[
		"6695c7ca1234416259e854fb",
		["Tall Marbled Retro Glass Vase", "Brown, amber and cream swirl through this tall glass vase. At 19 inches high, it pairs well with long decorative reeds."],
	],
]);

export const glassTypes = [
	["vases", "Vases"],
	["bowls", "Bowls"],
	["wind-chimes", "Wind chimes"],
	["gazing-balls", "Gazing balls"],
	["birdhouses", "Birdhouses"],
	["decor", "Home accents"],
	["seasonal", "Seasonal"],
];

export function isGlassProduct(product) {
	return Boolean(
		product?._id &&
		/\bglass\b/i.test(product.productName) &&
		!product.isPrintifyProduct && !product.printifyProductDetails?.POD &&
		!product.isPod && !product.POD && !product.isPrintOnDemand &&
		product.category?.categorySlug !== "custom-design"
	);
}

export function isAvailableGlass(product) {
	return isGlassProduct(product) &&
		product.activeProduct !== false && product.activeProductBySeller !== false &&
		product.category?.categoryStatus === true &&
		Number(product.quantity) > 0;
}

export function getGlassCopy(product) {
	return isGlassProduct(product) ? highlights.get(product._id) : undefined;
}

export function getGlassType(product) {
	const name = getGlassCopy(product)?.[0] || product.productName;
	if (/\bvase\b/i.test(name)) return "vases";
	if (/\bbowl\b/i.test(name)) return "bowls";
	if (/\bwind\s*chime\b/i.test(name)) return "wind-chimes";
	if (/\bgazing ball\b/i.test(name)) return "gazing-balls";
	if (/\bbirdhouse\b/i.test(name)) return "birdhouses";
	if (/\b(pumpkin|christmas|gourd)\b/i.test(name)) return "seasonal";
	return "decor";
}

const displayOrder = Array.from(highlights.keys());
function glassRank(product) {
	if (getGlassType(product) === "seasonal") return displayOrder.length + 1;
	const index = displayOrder.indexOf(product._id);
	return index < 0 ? displayOrder.length : index;
}

export function featuredGlassFirst(a, b) {
	return glassRank(a) - glassRank(b) || a.productName.localeCompare(b.productName);
}

// The checkout uses priceAfterDiscount whenever positive, including legacy
// records where it exceeds the list price. Never advertise a cheaper price.
export function catalogListPrice(listPrice, effectivePrice) {
	return Math.max(Number(listPrice) || 0, effectivePrice);
}
