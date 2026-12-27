import React from "react";
import styled from "styled-components";
import { trackCommerceEvent } from "@/lib/commerce-tracking";
import OptimizedImage from "../../components/OptimizedImage";
import { resolveImageSources } from "../../utils/image";

const CATEGORY_IMAGE_WIDTHS = [240, 320, 420, 520, 640];
const CATEGORY_IMAGE_SIZES = `(max-width: 480px) 45vw,
	(max-width: 768px) 45vw,
	(max-width: 1024px) 30vw,
	18vw`;
const PREVIOUS_HOME_DECOR_PHOTO =
	"https://res.cloudinary.com/infiniteapps/image/upload/v1745968671/serene_janat/1745968670718.jpg";
const CURRENT_HOME_DECOR_PHOTO =
	"/assets/cloudinary-migrated/janat_ecommerce/455f1170ac9f16902a2e1f144c463435.jpg";

const ZCategories = ({ allCategories }) => {
	return (
		<Container>
			<ZCategoriesWrapper>
				{allCategories.map((category) => {
					// Determine the target URL based on the category's id.
					// Use category ObjectId in query for backend filtering + pagination consistency.
					const linkTarget = (() => {
						if (category._id === "679bb2a7dba50a58933d01eb") {
							return "/custom-gifts";
						}
						const params = new URLSearchParams();
						if (category?._id) {
							params.set("category", category._id);
						}
						if (category?.categorySlug) {
							params.set("categorySlug", category.categorySlug);
						}
						const serialized = params.toString();
						return serialized ? `/our-products?${serialized}` : "/our-products";
					})();

					const { primary, fallback } = resolveImageSources(category.thumbnail?.[0]);
					const imageUrl = primary === PREVIOUS_HOME_DECOR_PHOTO
						? CURRENT_HOME_DECOR_PHOTO
						: primary;

					return (
						<CategoryCard
							key={category.categorySlug}
							onClick={() => void trackCommerceEvent({ name: "select_category", category_name: category.categoryName })}
						>
							<a href={linkTarget}>
								{imageUrl && (
									<CategoryImageWrapper>
										<CategoryImage
											src={imageUrl}
											fallbackSrc={imageUrl === primary ? fallback : imageUrl}
											sizes={CATEGORY_IMAGE_SIZES}
											widths={CATEGORY_IMAGE_WIDTHS}
											alt=''
											width={640}
											height={360}
										/>
									</CategoryImageWrapper>
								)}
								<CategoryName>{category.categoryName}</CategoryName>
							</a>
						</CategoryCard>
					);
				})}
			</ZCategoriesWrapper>
		</Container>
	);
};

export default React.memo(ZCategories);

const Container = styled.div`
	background: var(--serene-surface);
	padding: clamp(8px, 2vw, 20px);
	border: 1px solid var(--serene-border);
	border-radius: 20px;
	margin: clamp(16px, 4vw, 44px) auto;
	width: min(1450px, calc(100% - clamp(16px, 4vw, 52px)));
	display: flex;
	justify-content: center;
	align-items: center;
`;

const ZCategoriesWrapper = styled.div`
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: 20px;
	width: 100%;
	max-width: 1200px;
	padding: 20px;
	margin: auto;

	@media (max-width: 480px) {
		gap: 10px;
		padding: 5px;
	}
`;

const CategoryCard = styled.div`
	border-radius: 14px;
	overflow: hidden;
	background: var(--serene-card);
	border: 1px solid var(--serene-border);
	box-shadow: 0 4px 12px rgba(72, 43, 25, 0.09);
	transition:
		transform 0.3s ease,
		box-shadow 0.3s ease;
	padding: 0 !important; /* Remove padding from the card */
	flex: 1 1 18%; /* Adjust the size of the cards */

	&:hover {
		transform: translateY(-4px);
		box-shadow: 0 8px 18px rgba(72, 43, 25, 0.14);
	}

	@media (max-width: 1024px) {
		flex: 1 1 28%;
	}

	@media (max-width: 768px) {
		flex: 1 1 45%;
	}

	@media (max-width: 480px) {
		flex: 1 1 calc(50% - 7px); /* Ensure 2 cards per row with 7px gap */
	}

	a {
		display: block;
		width: 100%;
		height: 100%;
		text-decoration: none;
		&:focus-visible {
			outline: 2px solid var(--serene-focus);
			outline-offset: -2px;
		}
	}
`;

const CategoryImageWrapper = styled.div`
	width: 100%;
	height: 170px;
	overflow: hidden;
	display: block;
	line-height: 0;

	picture {
		display: block;
		width: 100%;
		height: 100%;
	}
`;

const CategoryImage = styled(OptimizedImage)`
	display: block;
	width: 100%;
	height: 100%;
	object-fit: cover;
	object-position: center;
`;

const CategoryName = styled.h3`
	text-align: center;
	margin: 0;
	padding: 10px 0;
	color: var(--serene-ink);
	font-size: 16px;
	text-transform: capitalize;
	font-weight: bolder;
	cursor: pointer;

	&:hover {
		color: var(--serene-focus);
		text-decoration: underline;
	}

	@media (max-width: 1024px) {
		font-size: 14px;
	}
	@media (max-width: 768px) {
		font-size: 14px;
	}
	@media (max-width: 480px) {
		font-size: 14px;
	}
`;
