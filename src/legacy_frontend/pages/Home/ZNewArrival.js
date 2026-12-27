import { trackCommerceItemSelection, useCommerceItemList } from "@/lib/commerce-views";
import React, { useMemo, useCallback, useState } from "react";
import styled from "styled-components";
import Slider from "react-slick";
import { ShoppingCartOutlined } from "@ant-design/icons";
import { useCartContext } from "../../cart_context";
import { readProduct, gettingSpecificProducts } from "../../apiCore";
import { useHistory } from "react-router-dom";
import SlickBaseStyles from "../../components/SlickBaseStyles";
import OptimizedImage from "../../components/OptimizedImage";
import { resolveImageSources } from "../../utils/image";

const ZNewArrival = ({ newArrivalProducts }) => {
	const { openSidebar2, addToCart } = useCartContext();
	const history = useHistory();

	// -----------------------------
	// 1) Local state for lazy-load
	// -----------------------------
	// Start with the initial 5 from context
	const [arrivalList, setArrivalList] = useState(newArrivalProducts || []);
	const commerceListRef = useCommerceItemList(arrivalList, "new_arrivals", "New Arrivals");
	// Keep track of how many we have already loaded
	const [skip, setSkip] = useState(arrivalList.length);
	// Simple loading flag to prevent multiple fetches at once
	const [loadingOne, setLoadingOne] = useState(false);

	// We want at most 30 total
	const MAX_PRODUCTS = 30;
	const hasMore = arrivalList.length < MAX_PRODUCTS;

	// Function to fetch exactly ONE more product (if available).
	const fetchOneMoreProduct = useCallback(async () => {
		if (!hasMore) return; // Already have 30 or more
		setLoadingOne(true);
		try {
			// newArrivals=1 => (featured=0, newArrivals=1, customDesigns=0, etc.)
			// skip = how many we have so far, records=1 means fetch just one
			const data = await gettingSpecificProducts(
				0,
				1,
				0,
				0,
				0,
				1,
				skip,
				"",
				{ lite: true },
			);
			if (data && !data.error) {
				// If we got something back, append it
				if (data.length > 0) {
					setArrivalList((prev) => [...prev, ...data]);
					setSkip(skip + data.length);
				} else {
					// No more data from server
				}
			}
		} catch (err) {
			console.error(err);
		} finally {
			setLoadingOne(false);
		}
	}, [skip, hasMore]);

	// -----------------------------
	// 2) Slider Settings
	// -----------------------------
	// We'll override `afterChange` to detect when the user is near the end
	const settings = useMemo(
		() => ({
			dots: true,
			infinite: true,
			speed: 300,
			slidesToShow: 5,
			slidesToScroll: 1,
			autoplay: false,
			autoplaySpeed: 9000,
			centerMode: true,
			centerPadding: "60px",
			responsive: [
				{
					breakpoint: 1024,
					settings: {
						slidesToShow: 3,
						slidesToScroll: 1,
						infinite: true,
						dots: true,
					},
				},
				{
					breakpoint: 600,
					settings: {
						slidesToShow: 2,
						slidesToScroll: 1,
						centerPadding: "30px",
					},
				},
				{
					breakpoint: 480,
					settings: {
						slidesToShow: 1,
						slidesToScroll: 1,
						centerPadding: "25px",
					},
				},
			],
			afterChange: (currentSlide) => {
				// If we're loading or no more to fetch, stop
				if (loadingOne || !hasMore) return;

				// If we are near the end of the currently loaded items,
				// let's fetch one more product
				// "slidesToShow=5" means last index would be arrivalList.length - 5
				// but we can just check if currentSlide > arrivalList.length - 6
				if (currentSlide > arrivalList.length - 6) {
					fetchOneMoreProduct();
				}
			},
		}),
		[hasMore, loadingOne, arrivalList.length, fetchOneMoreProduct]
	);

	// -----------------------------
	// 3) Handlers
	// -----------------------------

	const handleCartIconClick = useCallback(
		async (product, e) => {
			e.stopPropagation();

			if (product.isPrintifyProduct && product.printifyProductDetails?.POD) {
				history.push(`/custom-gifts/${product._id}`);
				return;
			}

			try {
				const data3 = await readProduct(product._id);
				if (data3 && !data3.error) {
					openSidebar2();
					addToCart(product._id, null, 1, data3, product.productAttributes[0]);
				}
			} catch (error) {
				console.error(error);
			}
		},
		// eslint-disable-next-line
		[history, openSidebar2, addToCart]
	);

	const navigateToProduct = useCallback((product, index) => {
		trackCommerceItemSelection(product, "new_arrivals", "New Arrivals", { index });
		if (product.isPrintifyProduct && product.printifyProductDetails?.POD) {
			history.push("/custom-gifts/" + product._id);
			return;
		}
		history.push("/single-product/" + product.slug + "/" + product.category.categorySlug + "/" + product._id);
	}, [history]);

	// -----------------------------
	// 4) Render
	// -----------------------------
	return (
		<Container ref={commerceListRef}>
			<SlickBaseStyles />
			<ZNewArrivalWrapper>
				<h2>New Arrivals</h2>
				<Slider {...settings}>
					{arrivalList.map((product, i) => {
						const chosenProductAttributes = product.productAttributes?.[0];
						const images =
							chosenProductAttributes?.productImages ||
							product.thumbnailImage?.[0]?.images ||
							[];
						const firstImage = images[0];
						const { primary: primarySrc, fallback: fallbackSrc } =
							resolveImageSources(firstImage);

						const originalPrice = product.price || 0;
						const discountedPrice =
							product.priceAfterDiscount > 0
								? product.priceAfterDiscount
								: chosenProductAttributes?.priceAfterDiscount || 0;

						const originalPriceFixed = originalPrice.toFixed(2);
						const discountedPriceFixed = discountedPrice.toFixed(2);

						const totalQuantity =
							product.productAttributes?.reduce(
								(acc, attr) => acc + attr.quantity,
								0
							) || product.quantity;

						const isPOD =
							product.isPrintifyProduct && product.printifyProductDetails?.POD;

						return (
							<div key={i} className='slide'>
								<ProductCard onClick={() => navigateToProduct(product, i)}>
									<ImageContainer>
											{isPOD && <PodBadge>Custom Design 💖</PodBadge>}

											{totalQuantity > 0 ? (
												<CartIcon
													onClick={(e) => handleCartIconClick(product, e)}
												/>
											) : (
												<OutOfStockBadge>Out of Stock</OutOfStockBadge>
											)}

											<ImageWrapper>
												<ProductImage
													loading='lazy'
													src={primarySrc}
													fallbackSrc={fallbackSrc}
													alt={`${product.productName} - single view`}
													sizes='(max-width: 480px) 85vw, (max-width: 600px) 50vw, (max-width: 1024px) 33vw, 20vw'
													widths={[220, 320, 420, 540, 640]}
												/>
											</ImageWrapper>
									</ImageContainer>
									<ProductCardBody>
										<ProductTitle>{product.productName}</ProductTitle>
										<ProductPriceText>
											{originalPrice > discountedPrice ? (
												<>
													<OriginalPrice>${originalPriceFixed}</OriginalPrice>
													<DiscountedPrice>${discountedPriceFixed}</DiscountedPrice>
												</>
											) : (
												<DiscountedPrice>
													Price: ${discountedPriceFixed}
												</DiscountedPrice>
											)}
										</ProductPriceText>
									</ProductCardBody>
								</ProductCard>
							</div>
						);
					})}
				</Slider>
			</ZNewArrivalWrapper>
		</Container>
	);
};

export default ZNewArrival;

/* ==== STYLES (unchanged) ==== */

const Container = styled.div`
	background: var(--serene-surface);
	padding: 10px;
	border-radius: 5px;
	margin-top: 50px;
	margin-bottom: 50px;
`;

const ZNewArrivalWrapper = styled.div`
	max-width: 1400px;
	margin: auto;

	h2 {
		font-weight: bold;
		text-align: center;
		margin-bottom: 40px;
		color: var(--text-color-dark);
	}

	.slick-slide {
		padding: 10px;
		box-sizing: border-box;
	}

	.slick-dots {
		bottom: -30px;
	}

	.slick-prev:before,
	.slick-next:before {
		color: var(--text-color-dark);
	}

	.slick-dots li button:before {
		color: var(--text-color-dark);
	}

	.slick-dots {
		display: none !important;
	}

	@media (max-width: 900px) {
		.slick-arrow,
		.slick-prev {
			display: none !important;
		}
	}
`;

const ProductCard = styled.article`
	border-radius: 10px;
	overflow: hidden;
	box-shadow: var(--box-shadow-light);
	transition:
		transform 0.3s ease,
		box-shadow 0.3s ease;
	position: relative;
	text-transform: capitalize;
	max-height: 400px;
	min-height: 400px;
	background: var(--serene-card);
	display: flex;
	flex-direction: column;
	cursor: pointer;

	@media (max-width: 700px) {
		max-height: 500px;
		min-height: 500px;
	}

	&:hover {
		transform: translateY(-10px);
		box-shadow: var(--box-shadow-dark);
	}
`;

const ProductCardBody = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 10px 12px 14px;
	text-align: center;
`;

const ProductTitle = styled.h3`
	margin: 0;
	font-size: 1rem;
	font-weight: 600;
	line-height: 1.35;
	min-height: calc(1.35em * 2);
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	overflow: hidden;
`;

const ProductPriceText = styled.div`
	min-height: 24px;
	display: flex;
	align-items: baseline;
	justify-content: center;
	flex-wrap: wrap;
	gap: 6px;
`;

const ImageContainer = styled.div`
	position: relative;
`;

const ImageWrapper = styled.div`
	width: 100%;
	height: 300px;
	overflow: hidden;
	border-radius: 10px 10px 0 0;

	@media (max-width: 700px) {
		height: 400px;
	}
`;

const ProductImage = styled(OptimizedImage)`
	width: 100%;
	height: 100%;
	object-fit: cover;
	object-position: center;
`;

const PodBadge = styled.div`
	position: absolute;
	top: 12px;
	left: 12px;
	background-color: #ffd4e2;
	color: #5b2337;
	border: 1px solid #d79ab0;
	padding: 4px 8px;
	border-radius: 4px;
	font-weight: bold;
	font-size: 0.8rem;
	z-index: 20;
	box-shadow: 0 0 3px rgba(0, 0, 0, 0.3);
`;

const CartIcon = styled(ShoppingCartOutlined)`
	position: absolute;
	top: 20px;
	right: 20px;
	font-size: 24px;
	color: var(--neutral-light);
	background-color: rgba(0, 0, 0, 0.5);
	border-radius: 50%;
	padding: 3px;
	cursor: pointer;
	z-index: 10;

	&:hover {
		color: var(--secondary-color-dark);
	}
`;

const OutOfStockBadge = styled.div`
	position: absolute;
	top: 10px;
	right: 10px;
	font-size: 13px;
	color: grey;
	background-color: #ffc6c6;
	border-radius: 5px;
	padding: 5px 10px;
	z-index: 10;
	font-style: italic;
	font-weight: bold;
`;

const OriginalPrice = styled.span`
	color: var(--secondary-color);
	text-decoration: line-through;
	margin-right: 8px;
`;

const DiscountedPrice = styled.span`
	color: var(--text-color-primary);
`;
