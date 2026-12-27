import { getCloudinaryOptimizedUrl } from "@/legacy_frontend/utils/image";

const MIGRATED_MEDIA_PATH = "/assets/cloudinary-migrated/janat_ecommerce/";
const FIRST_HERO = "04d62d2d2ce90ae47fc732162db48ec6";
const GLASS_HERO = "62abb150402c1b9f157166461e8ead9e";
const HERO_VARIANTS = {
	[FIRST_HERO]: [480, 768, 1024],
	[GLASS_HERO]: [680, 1024, 1360, 1774],
	"930aaa0f909d229005305a1139b38f04": [480, 865],
	"62323d442501126633739304cfcaa782": [480, 960, 1536],
};

export const STOREFRONT_LOGO = "/storefront-media/6461b94422535c9ef3d655ea64ebcc7e-441.webp";

function isDisabledCloudinaryUrl(url) {
	return /^https?:\/\/res\.cloudinary\.com\/infiniteapps\//i.test(url);
}

function getConfiguredUrl(image) {
	return [image?.url, image?.cloudinary_url, image?.cloudinaryUrl]
		.map((url) => typeof url === "string" ? url.trim() : "")
		.find((url) => url && !isDisabledCloudinaryUrl(url));
}

export function getStorefrontLogo(websiteSetup) {
	const url = getConfiguredUrl(websiteSetup?.sereneJannatLogo);
	return !url || url.endsWith(`${MIGRATED_MEDIA_PATH}6461b94422535c9ef3d655ea64ebcc7e.png`)
		? STOREFRONT_LOGO
		: url;
}

// Replace only the original first banner. A newly uploaded photo, edited
// message, new destination or reordered carousel keeps its configured slide.
export function isGlassHero(banner, index = 0) {
	if (index !== 0) return false;
	if (!banner) return true;
	return Boolean(
		getConfiguredUrl(banner)?.endsWith(`${MIGRATED_MEDIA_PATH}${FIRST_HERO}.jpg`) &&
		banner.title === "Serene Jannat Gifts" && !banner.subTitle &&
		banner.buttonTitle === "Check Our Offers" && banner.btnBackgroundColor === "#3f3f3f" &&
		banner.pageRedirectURL === "https://serenejannat.com/our-products?offers=jannatoffers"
	);
}

export function getHomeHeroImage(banner, index = 0) {
	const url = getConfiguredUrl(banner);
	const assetId = isGlassHero(banner, index) ? GLASS_HERO : url
		? url.match(/\/assets\/cloudinary-migrated\/janat_ecommerce\/([a-f0-9]{32})\.jpg$/i)?.[1]
		: FIRST_HERO;
	const widths = HERO_VARIANTS[assetId];
	if (widths) {
		const variantUrl = (width) => `/storefront-media/${assetId}-${width}.webp`;
		return {
			src: variantUrl(widths[0]),
			srcSet: widths.map((width) => `${variantUrl(width)} ${width}w`).join(", "),
			sizes: assetId === GLASS_HERO
				? "(max-width: 480px) 176vw, (max-width: 639px) 840px, (min-width: 1532px) 1480px, 96vw"
				: "100vw",
		};
	}

	if (url.includes("res.cloudinary.com")) {
		const variantUrl = (width) => getCloudinaryOptimizedUrl(url, { width });
		return {
			src: variantUrl(480),
			srcSet: [480, 768, 960, 1280].map((width) => `${variantUrl(width)} ${width}w`).join(", "),
			sizes: "100vw",
		};
	}

	return { src: url };
}
