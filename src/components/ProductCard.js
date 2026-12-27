"use client";

import Image from "next/image";
import Link from "next/link";
import { trackCommerceEvent } from "@/lib/commerce-tracking";

export default function ProductCard({
	commerceItem,
	title,
	priceText,
	href,
	imageUrl,
	isPod = false,
}) {
	const safeImage = imageUrl || "/logo512.png";

	const handleClick = () => {
		if (commerceItem) trackCommerceEvent({ name: "select_item", items: [commerceItem] });
	};

	return (
		<Link href={href} className='product-card' onClick={handleClick}>
			<div className='product-media'>
				<Image
					src={safeImage}
					alt={title}
					fill
					unoptimized
					sizes='(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 20vw'
					style={{ objectFit: "contain" }}
				/>
				{isPod ? <span className='pod-badge'>Custom Design</span> : null}
			</div>
			<div className='product-content'>
				<h3>{title}</h3>
				<p>{priceText}</p>
			</div>
		</Link>
	);
}
