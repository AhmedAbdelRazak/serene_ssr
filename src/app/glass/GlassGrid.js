"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import OptimizedImage from "@/legacy_frontend/components/OptimizedImage";
import { trackCommerceItemSelection, useCommerceItemList } from "@/lib/commerce-views";
import styles from "./glass.module.css";

const widths = [256, 384, 640, 750];

export default function GlassGrid({ products, name, type }) {
	const [sort, setSort] = useState("featured");
	const items = useMemo(() => {
		if (sort === "featured") return products;
		const direction = sort === "low" ? 1 : -1;
		return [...products].sort((a, b) => direction * (a.price - b.price));
	}, [products, sort]);
	const listId = type ? `glass-${type}` : "glass";
	const listRef = useCommerceItemList(items, listId, name);

	return (
		<>
			<div className={styles.toolbar}>
				<span>{items.length} {items.length === 1 ? "design" : "designs"} in stock</span>
				<select aria-label="Sort glass products" value={sort} onChange={(e) => setSort(e.target.value)}>
					<option value="featured">Featured</option>
					<option value="low">Price, low to high</option>
					<option value="high">Price, high to low</option>
				</select>
			</div>
			<ul className={styles.grid} ref={listRef}>
				{items.map((item, index) => (
					<li key={item._id}>
						<Link className={styles.card} href={item.href} prefetch={false}
							onClick={() => trackCommerceItemSelection(item, listId, name, { index })}>
							<div className={styles.image}>
								<OptimizedImage src={item.image} alt="" widths={widths}
									sizes="(max-width: 600px) 46vw, (max-width: 950px) 31vw, (max-width: 1440px) 23vw, 324px"
									loading={index < 2 ? "eager" : "lazy"}
									fetchPriority={index === 0 ? "high" : undefined} />
							</div>
							<h2>{item.productName}</h2>
							{item.height > 0 && item.width > 0 && (
								<span className={styles.size}>{item.height}″ tall × {item.width}″ wide</span>
							)}
							<div className={styles.price}>
								<strong>${item.price.toFixed(2)}</strong>
								{item.listPrice > item.price && <del>${item.listPrice.toFixed(2)}</del>}
								<span aria-hidden="true">→</span>
							</div>
						</Link>
					</li>
				))}
			</ul>
		</>
	);
}
