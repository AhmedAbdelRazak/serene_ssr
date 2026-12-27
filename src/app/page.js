import HomeRouteClient from "@/components/public/routes/HomeRouteClient";
import SeoCrawlSupport from "@/components/seo/SeoCrawlSupport";
import {
	getCategoriesAndSubcategories,
	getSpecificProducts,
	getWebsiteSetupData,
} from "@/lib/api";
import { preload } from "react-dom";
import { createMetadata } from "@/lib/seo";
import { getHomeHeroImage } from "@/lib/storefront-media";
import { buildProductPath, getProductDisplayName } from "@/lib/product-helpers";

export const revalidate = 300;

export const metadata = createMetadata({
	title: "Serene Jannat | Glass Decor and Personalized Gifts",
	description:
		"Shop glass vases, decorative bowls and wind chimes, or create a personalized gift for a special occasion.",
	pathname: "/",
});

function preloadHomeHero(heroAsset) {
	preload(heroAsset.src, {
		as: "image",
		...(heroAsset.srcSet
			? {
					imageSrcSet: heroAsset.srcSet,
					imageSizes: heroAsset.sizes || "100vw",
				}
			: {}),
		fetchPriority: "high",
	});
}

function buildHomeSeoLinks({
	categories = [],
	featuredProducts = [],
	newArrivalProducts = [],
	customDesignProducts = [],
} = {}) {
	const links = [
		{ href: "/glass", label: "Shop glass decor" },
		{ href: "/our-products", label: "Shop all products" },
		{ href: "/custom-gifts", label: "Personalized custom gifts" },
		{ href: "/about", label: "About Serene Jannat" },
		{ href: "/contact", label: "Contact us" },
	];

	for (const category of categories.slice(0, 6)) {
		const categoryId = `${category?._id || ""}`.trim();
		const categorySlug = `${category?.categorySlug || ""}`.trim();
		const categoryName = `${category?.categoryName || ""}`.trim();
		if (!categoryId || !categoryName) continue;
		const params = new URLSearchParams();
		params.set("category", categoryId);
		if (categorySlug) params.set("categorySlug", categorySlug);
		links.push({
			href: `/our-products?${params.toString()}`,
			label: categoryName,
		});
	}

	for (const product of [
		...featuredProducts,
		...newArrivalProducts,
		...customDesignProducts,
	].slice(0, 10)) {
		const href = buildProductPath(product);
		const label = getProductDisplayName(product);
		if (href && href !== "/" && label) {
			links.push({ href, label });
		}
	}

	const seen = new Set();
	return links.filter((link) => {
		if (!link.href || seen.has(link.href)) return false;
		seen.add(link.href);
		return true;
	});
}

export default async function HomePage() {
	const [
		websiteSetupResult,
		categoriesResult,
		featuredProductsResult,
		newArrivalProductsResult,
		customDesignProductsResult,
	] = await Promise.allSettled([
		getWebsiteSetupData({ revalidate: 600 }),
		getCategoriesAndSubcategories({ revalidate: 1800 }),
		getSpecificProducts({ featured: 1, records: 6, lite: true, revalidate: 300 }),
		getSpecificProducts({
			newArrivals: 1,
			records: 6,
			lite: true,
			revalidate: 300,
		}),
		getSpecificProducts({
			customDesigns: 1,
			records: 6,
			lite: true,
			revalidate: 300,
		}),
	]);

	const websiteSetup =
		websiteSetupResult.status === "fulfilled" ? websiteSetupResult.value : null;
	preloadHomeHero(getHomeHeroImage(websiteSetup?.homeMainBanners?.[0]));
	const categoriesPayload =
		categoriesResult.status === "fulfilled" ? categoriesResult.value : null;
	const categories = Array.isArray(categoriesPayload?.categories) ? categoriesPayload.categories : [];
	const featuredProducts =
		featuredProductsResult.status === "fulfilled" &&
		Array.isArray(featuredProductsResult.value)
			? [...featuredProductsResult.value].sort(
					(a, b) => new Date(b?.createdAt || 0) - new Date(a?.createdAt || 0)
				)
			: [];
	const newArrivalProducts =
		newArrivalProductsResult.status === "fulfilled" &&
		Array.isArray(newArrivalProductsResult.value)
			? newArrivalProductsResult.value
			: [];
	const customDesignProducts =
		customDesignProductsResult.status === "fulfilled" &&
		Array.isArray(customDesignProductsResult.value)
			? customDesignProductsResult.value
			: [];

	const hasHomeBootstrap =
		Boolean(websiteSetup) ||
		Boolean(categories.length) ||
		Boolean(featuredProducts.length) ||
		Boolean(newArrivalProducts.length) ||
		Boolean(customDesignProducts.length);

	const initialRouteData = hasHomeBootstrap
		? {
				type: "home",
				websiteSetup,
				categories,
				subcategories: Array.isArray(categoriesPayload?.subcategories)
					? categoriesPayload.subcategories
					: [],
				featuredProducts,
				newArrivalProducts,
				customDesignProducts,
			}
		: null;
	const seoLinks = buildHomeSeoLinks({
		categories,
		featuredProducts,
		newArrivalProducts,
		customDesignProducts,
	});

	return (
		<HomeRouteClient initialRouteData={initialRouteData}>
			<SeoCrawlSupport
				title='Explore the shop'
				links={seoLinks.slice(0, 10)}
				headingLevel={2}
				compact
				visuallyHidden={false}
			/>
		</HomeRouteClient>
	);
}
