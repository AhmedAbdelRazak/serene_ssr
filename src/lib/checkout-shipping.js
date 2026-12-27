export const LOCAL_SHIPPING_OPTION_IDS = [
	"67ef156040130b857c44baa1",
	"67ef157340130b857c44baa5",
];

export function getPrintifyShippingBasePrice(productName = "") {
	const name = String(productName || "").toLowerCase();
	return name.includes("mug") || name.includes("candle") ? 8 : 6;
}

// Keep the pickup area aligned with services/checkoutPickup in the backend.
const localCities = [
	"san bernardino", "riverside", "redlands", "ontario", "fontana", "rancho cucamonga",
	"colton", "loma linda", "highland", "hesperia", "moreno valley", "crestline", "twin peaks",
	"big bear", "blue jay", "inland empire", "anaheim", "orange county", "banning", "upland",
	"chino", "montclair",
];

export function isAvailableShippingOption(option, cart, state, city, address) {
	if (!option?.carrierStatus || !option.carrierName || !Number.isFinite(option.shippingPrice) ||
		option.shippingPrice < 0) return false;
	const pickup = option.carrierName === "Pickup";
	if (!pickup && !LOCAL_SHIPPING_OPTION_IDS.includes(option._id)) return option.shippingPrice > 0;
	if (cart.some((item) => item.isPrintifyProduct) || !/^(california|ca)$/i.test(String(state).trim())) return false;
	const cityName = String(city).trim().toLowerCase();
	if (pickup) return localCities.includes(cityName);
	return localCities.some((name) => cityName.includes(name) || String(address).toLowerCase().includes(name));
}

export function getCheckoutShippingCost(option, cart) {
	const stockCount = cart.filter((item) => !item.isPrintifyProduct).length;
	if (option.carrierName === "Pickup" && option.shippingPrice === 0 && stockCount === cart.length) return 0;
	let price = stockCount ? option.shippingPrice + (stockCount - 1) * 3 : 0;
	for (const item of cart) {
		if (item.isPrintifyProduct) {
			price += getPrintifyShippingBasePrice(item.name) + 4 * Math.max(0, (item.amount || 1) - 1);
		}
	}
	if (new Set(cart.map((item) => item.storeId)).size > 1) price *= 1.75;
	return Math.round(price * 100) / 100;
}
