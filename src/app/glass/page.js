import { cache } from "react";
import Link from "next/link";
import PublicPageFrame from "@/components/public/PublicPageFrame";
import JsonLd from "@/components/seo/JsonLd";
import { getStoreAssetUrl } from "@/legacy_frontend/utils/image";
import { getFilteredProducts, getShippingOptions } from "@/lib/api";
import { absoluteUrl } from "@/lib/config";
import { createMetadata, itemListSchema } from "@/lib/seo";
import { featuredGlassFirst, getGlassType, glassTypes, isAvailableGlass } from "@/lib/glass-catalog.mjs";
import { formatGlassShipping, getNationwideShippingPrice } from "@/lib/catalog-shipping";
import {
	buildProductPath,
	getPrimaryProductImage,
	getProductDisplayName,
	getProductPrice,
	isPodProduct,
} from "@/lib/product-helpers";
import GlassGrid from "./GlassGrid";
import styles from "./glass.module.css";

// The filtered API caps pages at 60 items. Keep full catalog records on the
// server and pass only card fields through the client boundary.
const getGlassCards = cache(async () => {
	const records = 60;
	const getPage = (page) => getFilteredProducts({
		filters: "searchTerm=glass", records, page, revalidate: 30,
	});
	const first = await getPage(1);
	const pages = Math.ceil(first.totalRecords / records);
	const products = new Map();
	for (let page = 1; page <= Math.max(1, pages); page++) {
		const batch = page === 1 ? first : await getPage(page);
		for (const product of batch.products) {
			if (isAvailableGlass(product) && !isPodProduct(product)) {
				products.set(product._id, product);
			}
		}
	}
	return [...products.values()].sort(featuredGlassFirst).map((product) => ({
		_id: product._id,
		productName: getProductDisplayName(product),
		href: buildProductPath(product),
		image: getStoreAssetUrl(product.thumbnailImage?.[0]?.images?.[0]?.url) ||
			getPrimaryProductImage(product),
		type: getGlassType(product),
		price: getProductPrice(product),
		listPrice: Number(product.price),
		height: Number(product.geodata?.height) || null,
		width: Number(product.geodata?.width) || null,
	})).filter((item) => item.price > 0 && item.image);
});

function collection(type) {
	const selected = glassTypes.find(([key]) => key === type);
	return {
		key: selected?.[0] || "",
		name: selected?.[0] === "seasonal" ? "Seasonal glass decor"
			: selected ? `Glass ${selected[1].toLowerCase()}` : "Glass for your home",
		href: selected ? `/glass?type=${selected[0]}` : "/glass",
	};
}

export async function generateMetadata({ searchParams }) {
	const { key, name } = collection((await searchParams)?.type);
	const cards = await getGlassCards().catch(() => []);
	const first = cards.find((item) => !key || item.type === key);
	return createMetadata({
		title: `${name} | Serene Jannat`,
		description: "Shop in-stock glass vases, decorative bowls, jellyfish wind chimes and gazing balls. See each piece’s dimensions, price and shipping options.",
		pathname: "/glass",
		searchParams: key ? { type: key } : null,
		image: first?.image,
		noindex: !first,
	});
}

export default async function GlassPage({ searchParams }) {
	const [params, cards, shipping] = await Promise.all([
		searchParams,
		getGlassCards().catch(() => null),
		getShippingOptions().catch(() => []),
	]);
	const { key, name, href } = collection(params?.type);
	const visible = (cards || []).filter((item) => !key || item.type === key);
	const schema = itemListSchema({
		name,
		url: absoluteUrl(href),
		items: visible.map((item) => ({
			name: item.productName, url: absoluteUrl(item.href), image: item.image,
		})),
	});

	return (
		<PublicPageFrame routePath="/glass">
			<JsonLd data={schema} />
			<section className={styles.collection} aria-labelledby="glass-title">
				<header className={styles.header}>
					<h1 id="glass-title">{name}</h1>
					<p>{formatGlassShipping(getNationwideShippingPrice(shipping))}</p>
				</header>
				<nav className={styles.filters} aria-label="Glass collections">
					{[["", "All glass"], ...glassTypes].map(([type, label]) => {
						if (type && type !== key && !cards?.some((item) => item.type === type)) return null;
						return (
							<Link key={type} href={collection(type).href} prefetch={false}
								aria-current={type === key ? "page" : undefined}>
								{label}
							</Link>
						);
					})}
				</nav>
				{visible.length ? (
					<GlassGrid products={visible} type={key} name={name} />
				) : (
					<div className={styles.empty}>
						<p>{cards ? "These pieces are currently sold out." : "We couldn’t load this collection."}</p>
						{cards && key
							? <Link href="/glass">Browse all glass</Link>
							: <a href="/our-products?searchTerm=glass">Search the shop for glass</a>}
					</div>
				)}
			</section>
		</PublicPageFrame>
	);
}
