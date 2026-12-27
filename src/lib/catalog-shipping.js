import { LOCAL_SHIPPING_OPTION_IDS } from "./checkout-shipping.js";

export function getNationwideShippingPrice(options) {
  if (!Array.isArray(options)) return null;
  let lowestPrice = null;

  for (const option of options) {
    const name = String(option?.carrierName || "").trim();
    const currency = String(option?.shippingPrice_Unit || "").trim().toUpperCase();
    if (
      option?.carrierStatus !== true ||
      currency !== "USD" ||
      !name ||
      LOCAL_SHIPPING_OPTION_IDS.includes(option._id) ||
      /\b(pick[\s-]*up|local)\b/i.test(name)
    ) {
      continue;
    }

    const amount = option.shippingPrice;
    if (typeof amount !== "number" && !(typeof amount === "string" && amount.trim())) {
      continue;
    }
    const price = Number(amount);
    if (
      Number.isFinite(price) &&
      price >= 0 &&
      (lowestPrice === null || price < lowestPrice)
    ) {
      lowestPrice = price;
    }
  }

  return lowestPrice;
}

export function formatGlassShipping(price) {
  if (price == null || !Number.isFinite(price)) return "U.S. shipping calculated at checkout";
  const amount = price.toFixed(Number.isInteger(price) ? 0 : 2);
  return `U.S. shipping from $${amount} for one piece`;
}
