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

const MAX_PRODUCTS = 30;

const ZFeaturedProducts = ({ featuredProducts }) => {
	const { openSidebar2, addToCart } = useCartContext();
	const history = useHistory();

	// -----------------------------------------------
	// 1) Local State for Lazy Loading
	// -----------------------------------------------
	// Start with however many featuredProducts come from context (often 5).
	const [featuredList, setFeaturedList] = useState(featuredProducts || []);
	const commerceListRef = useCommerceItemList(featuredList, "featured_products", "Featured Products");
	// Keep track of how many we've loaded so far:
	const [skip, setSkip] = useState(featuredList.length);
	// Prevent multiple simultaneous fetches
	const [loadingOne, setLoadingOne] = useState(false);

	const hasMore = featuredList.length < MAX_PRODUCTS;

	// Function to fetch exactly 1 more featured product, if available
	const fetchOneMoreFeatured = useCallback(async () => {
		if (!hasMore || loadingOne) return; // no more needed or already loading
		setLoadingOne(true);

		try {
			// featured=1 => newArrivals=0 => customDesigns=0 => sortByRate=0 => offers=0 => records=1
			// skip = how many we've already loaded
			const data = await gettingSpecificProducts(
				1,
				0,
				0,
				0,
				0,
				1,
				skip,
				"",
				{ lite: true },
			);
			if (data && !data.error) {
				if (data.length > 0) {
					// Append the new product(s)
					setFeaturedList((prev) => [...prev, ...data]);
					setSkip(skip + data.length);
				}
			}
		} catch (err) {
			console.error(err);
		} finally {
			setLoadingOne(false);
		}
	}, [skip, hasMore, loadingOne]);

	// -----------------------------------------------
	// 2) Main Slider Settings
	// -----------------------------------------------
	const settings = useMemo(
		() => ({
			dots: true,
			infinite: true,
			speed: 300,
			slidesToShow: 5,
			slidesToScroll: 1,
			autoplay: false,
			autoplaySpeed: 8000,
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
				// If near the end, fetch one more
				// e.g. if we have 10 items, the last slide index is 9
				// we can trigger if currentSlide >= featuredList.length - 3, etc.
				if (!hasMore || loadingOne) return;
				if (currentSlide > featuredList.length - 6) {
					fetchOneMoreFeatured();
				}
			},
		}),
		[featuredList.length, hasMore, loadingOne, fetchOneMoreFeatured]
	);

	// -----------------------------------------------
	// 3) Inner Image Slider Settings
	// -----------------------------------------------
	const imageSettings = useMemo(
		() => ({
			dots: true,
			infinite: true,
			speed: 1500,
			slidesToShow: 1,
			slidesToScroll: 1,
			autoplay: true,
			autoplaySpeed: 4000,
		}),
		[]
	);

	// -----------------------------------------------
	// 4) Handlers
	// -----------------------------------------------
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
		[history, openSidebar2, addToCart]
	);

	const navigateToProduct = useCallback((product, index) => {
		trackCommerceItemSelection(product, "featured_products", "Featured Products", { index });
		if (product.isPrintifyProduct && product.printifyProductDetails?.POD) {
			history.push("/custom-gifts/" + product._id);
			return;
		}
		history.push("/single-product/" + product.slug + "/" + product.category.categorySlug + "/" + product._id);
	}, [history]);

	// -----------------------------------------------
	// 5) Render
	// -----------------------------------------------
	return (
		<Container ref={commerceListRef}>
			<SlickBaseStyles />
			<ZFeaturedProductsWrapper>
				<h2>Featured Products</h2>
				<Slider {...settings}>
					{featuredList.map((product, i) => {
						const chosenProductAttributes = product.productAttributes[0];
						const images =
							chosenProductAttributes?.productImages ||
							product.thumbnailImage?.[0]?.images ||
							[];
						const {
							primary: singlePrimarySrc,
							fallback: singleFallbackSrc,
						} = resolveImageSources(images[0]);

						// Original & discounted prices
						const originalPrice =
							chosenProductAttributes?.price || product.price || 0;
						const discountedPrice =
							product.priceAfterDiscount > 0
								? product.priceAfterDiscount
								: chosenProductAttributes?.priceAfterDiscount || 0;

						const originalPriceFixed = originalPrice.toFixed(2);
						const discountedPriceFixed = discountedPrice.toFixed(2);

						const discountPercentage =
							originalPrice > 0
								? ((originalPrice - discountedPrice) / originalPrice) * 100
								: 0;

						const totalQuantity =
							product.productAttributes.reduce(
								(acc, attr) => acc + attr.quantity,
								0
							) || product.quantity;

						const isPOD =
							product.isPrintifyProduct && product.printifyProductDetails?.POD;

						return (
							<div key={i} className='slide'>
								<ProductCard onClick={() => navigateToProduct(product, i)}>
									<ImageContainer>
											{/* Discount badge if applicable */}
											{discountPercentage > 0 && (
												<DiscountBadge>
													{discountPercentage.toFixed(0)}% OFF!
												</DiscountBadge>
											)}

											{/* POD badge if applicable */}
											{isPOD && <PodBadge>Custom Design 💖</PodBadge>}

											{/* In-stock vs out-of-stock */}
											{totalQuantity > 0 ? (
												<CartIcon
													onClick={(e) => handleCartIconClick(product, e)}
												/>
											) : (
												<OutOfStockBadge>Out of Stock</OutOfStockBadge>
											)}

											{images.length > 1 ? (
												<Slider {...imageSettings}>
													{images.map((img, index) => {
														const { primary: primarySrc, fallback: fallbackSrc } =
															resolveImageSources(img);
														return (
														<ImageWrapper key={index}>
															<ProductImage
																src={primarySrc}
																fallbackSrc={fallbackSrc}
																alt={`${product.productName} - view ${index + 1}`}
																sizes='(max-width: 480px) 85vw, (max-width: 600px) 50vw, (max-width: 1024px) 33vw, 20vw'
																widths={[220, 320, 420, 540, 640]}
																loading='lazy'
															/>
														</ImageWrapper>
														);
													})}
												</Slider>
											) : (
												<ImageWrapper>
													<ProductImage
														src={singlePrimarySrc}
														fallbackSrc={singleFallbackSrc}
														alt={`${product.productName} - single view`}
														sizes='(max-width: 480px) 85vw, (max-width: 600px) 50vw, (max-width: 1024px) 33vw, 20vw'
														widths={[220, 320, 420, 540, 640]}
														loading='lazy'
													/>
												</ImageWrapper>
											)}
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
			</ZFeaturedProductsWrapper>
		</Container>
	);
};

export default ZFeaturedProducts;

/* =================== STYLES =================== */
const Container = styled.div`
	background: var(--serene-surface);
	padding: 10px;
	border-radius: 5px;
	margin-top: 50px;
	margin-bottom: 50px;
`;

const ZFeaturedProductsWrapper = styled.div`
	max-width: 1400px;
	margin: auto;

	h2 {
		font-weight: bold;
		text-align: center;
		margin-bottom: 40px;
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
	box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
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
		box-shadow: 0 6px 8px rgba(0, 0, 0, 0.15);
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

const CartIcon = styled(ShoppingCartOutlined)`
	position: absolute;
	top: 20px;
	right: 20px;
	font-size: 24px;
	color: var(--accent-color-3);
	background-color: rgba(0, 0, 0, 0.5);
	border-radius: 50%;
	padding: 3px;
	cursor: pointer;
	z-index: 10;

	&:hover {
		color: var(--accent-color-3-dark);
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

const DiscountBadge = styled.div`
	position: absolute;
	top: 15px;
	left: 15px;
	background-color: var(--secondary-color-darker);
	color: var(--button-font-color);
	padding: 5px 10px;
	border-radius: 5px;
	font-weight: bold;
	z-index: 10;
`;

const OriginalPrice = styled.span`
	color: var(--secondary-color);
	text-decoration: line-through;
	margin-right: 8px;
`;

const DiscountedPrice = styled.span`
	color: var(--text-color-primary);
`;

/* === New custom design badge for POD === */
const PodBadge = styled.div`
	position: absolute;
	top: 45px; /* below the discount badge so they don't overlap */
	left: 15px;
	background-color: #ffd4e2;
	color: #5b2337;
	border: 1px solid #d79ab0;
	padding: 4px 8px;
	border-radius: 4px;
	font-weight: bold;
	font-size: 0.8rem;
	z-index: 11; /* ensure it's above discount badge if needed */
	box-shadow: 0 0 3px rgba(0, 0, 0, 0.3);
`;
