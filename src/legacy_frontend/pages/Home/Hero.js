import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import SlickBaseStyles from "../../components/SlickBaseStyles";
import { getHomeHeroImage, isGlassHero } from "@/lib/storefront-media";

const HERO_IMAGE_WIDTH = 1920;
const HERO_IMAGE_HEIGHT = 997;
const SlickSlider = lazy(() => import("react-slick"));

const Hero = ({ websiteSetup }) => {
	const [autoplayEnabled, setAutoplayEnabled] = useState(false);
	const [carouselEnabled, setCarouselEnabled] = useState(false);
	const banners = websiteSetup?.homeMainBanners || [];
	const bannerItems = banners.length
		? banners
		: [
				{
					title: "Serene Jannat Gifts",
					subTitle: "",
					buttonTitle: "Shop gifts",
					btnBackgroundColor: "#000",
					pageRedirectURL: "/our-products",
				},
			];

	useEffect(() => {
		if (bannerItems.length <= 1) {
			setCarouselEnabled(true);
			return undefined;
		}
		if (typeof window === "undefined") return undefined;

		setCarouselEnabled(false);

		const isMobileViewport = window.matchMedia("(max-width: 768px)").matches;
		if (!isMobileViewport) {
			const frameId = window.requestAnimationFrame(() => {
				setCarouselEnabled(true);
			});
			return () => {
				window.cancelAnimationFrame(frameId);
			};
		}

		let enabled = false;
		const enableCarousel = () => {
			if (enabled) return;
			enabled = true;
			setCarouselEnabled(true);
			window.removeEventListener("pointerdown", enableCarousel);
			window.removeEventListener("keydown", enableCarousel);
			window.removeEventListener("touchstart", enableCarousel);
			window.removeEventListener("scroll", enableCarousel);
		};

		window.addEventListener("pointerdown", enableCarousel, {
			once: true,
			passive: true,
		});
		window.addEventListener("keydown", enableCarousel, {
			once: true,
			passive: true,
		});
		window.addEventListener("touchstart", enableCarousel, {
			once: true,
			passive: true,
		});
		window.addEventListener("scroll", enableCarousel, {
			once: true,
			passive: true,
		});
		const timeoutId = window.setTimeout(enableCarousel, 12000);
		return () => {
			window.clearTimeout(timeoutId);
			window.removeEventListener("pointerdown", enableCarousel);
			window.removeEventListener("keydown", enableCarousel);
			window.removeEventListener("touchstart", enableCarousel);
			window.removeEventListener("scroll", enableCarousel);
		};
	}, [bannerItems.length]);

	useEffect(() => {
		if (bannerItems.length <= 1) {
			setAutoplayEnabled(false);
			return undefined;
		}
		if (typeof window === "undefined") return undefined;
		let enabled = false;
		const enableAutoplay = () => {
			if (enabled) return;
			enabled = true;
			setAutoplayEnabled(true);
			window.removeEventListener("pointerdown", enableAutoplay);
			window.removeEventListener("keydown", enableAutoplay);
			window.removeEventListener("touchstart", enableAutoplay);
			window.removeEventListener("scroll", enableAutoplay);
		};

		window.addEventListener("pointerdown", enableAutoplay, {
			once: true,
			passive: true,
		});
		window.addEventListener("keydown", enableAutoplay, {
			once: true,
			passive: true,
		});
		window.addEventListener("touchstart", enableAutoplay, {
			once: true,
			passive: true,
		});
		window.addEventListener("scroll", enableAutoplay, {
			once: true,
			passive: true,
		});
		const timeoutId = window.setTimeout(enableAutoplay, 12000);
		return () => {
			window.clearTimeout(timeoutId);
			window.removeEventListener("pointerdown", enableAutoplay);
			window.removeEventListener("keydown", enableAutoplay);
			window.removeEventListener("touchstart", enableAutoplay);
			window.removeEventListener("scroll", enableAutoplay);
		};
	}, [bannerItems.length]);

	const settings = useMemo(
		() => ({
			dots: true,
			infinite: bannerItems.length > 1,
			speed: 500,
			slidesToShow: 1,
			slidesToScroll: 1,
			autoplay: autoplayEnabled && bannerItems.length > 1,
			autoplaySpeed: 10000,
			arrows: true,
		}),
		[autoplayEnabled, bannerItems.length]
	);

	const renderSlide = (banner, idx) => {
		const {
			title,
			subTitle,
			buttonTitle,
			btnBackgroundColor,
			pageRedirectURL,
		} = banner;

		const isFirstSlide = idx === 0;
		const image = getHomeHeroImage(banners[idx], idx);

		if (isGlassHero(banners[idx], idx)) {
			return (
				<GlassSlide key={idx} data-glass-hero>
					<img
						{...image}
						alt='Amber vase with a rippled gray rim beside a mint and amber glass bowl'
						loading='eager'
						fetchPriority='high'
						decoding='async'
						width={1774}
						height={887}
					/>
					<GlassCopy>
						<h2>Glass for <span>your home</span></h2>
						<p>Find a vase or bowl that catches the light.</p>
						<div>
							<a href='/glass'>Shop glass</a>
							{buttonTitle && pageRedirectURL && <a href={pageRedirectURL}>{buttonTitle}</a>}
						</div>
					</GlassCopy>
				</GlassSlide>
			);
		}

		return (
			<Slide key={idx}>
				<BannerImageWrapper>
					<img
						{...image}
						alt=''
						loading={isFirstSlide ? "eager" : "lazy"}
						fetchPriority={isFirstSlide ? "high" : undefined}
						decoding='async'
						width={HERO_IMAGE_WIDTH}
						height={HERO_IMAGE_HEIGHT}
					/>
				</BannerImageWrapper>

				<BannerContent>
					{title && <h2>{title}</h2>}
					{subTitle && <p>{subTitle}</p>}
					{buttonTitle && (
						<a
							href={pageRedirectURL || "#"}
							style={{ backgroundColor: btnBackgroundColor || "#000" }}
							className='banner-btn'
						>
							{buttonTitle}
						</a>
					)}
				</BannerContent>
			</Slide>
		);
	};

	return (
		<HeroSection $glass={isGlassHero(banners[0])}>
			<SlickBaseStyles />
			<SliderContainer>
				{bannerItems.length > 1 && carouselEnabled ? (
					<Suspense fallback={renderSlide(bannerItems[0], 0)}>
						<SlickSlider {...settings}>
							{bannerItems.map((banner, idx) => renderSlide(banner, idx))}
						</SlickSlider>
					</Suspense>
				) : (
					renderSlide(bannerItems[0], 0)
				)}
			</SliderContainer>
		</HeroSection>
	);
};

export default Hero;

/* ============== Styled Components ============== */

const HeroSection = styled.section`
	--serene-hero-height: clamp(260px, 48vw, 650px);
	width: min(1480px, calc(100% - clamp(16px, 4vw, 52px)));
	margin: clamp(8px, 2vw, 24px) auto 0;
	overflow: hidden;
	border-radius: clamp(14px, 2vw, 26px);
	box-shadow: 0 14px 36px rgba(72, 43, 25, 0.12);

	@media (max-width: 768px) {
		margin-top: 8px;
	}

	@media (max-width: 639px) {
		${({ $glass }) => $glass && "--serene-hero-height: calc(154px + min(88vw, 420px));"}
	}
`;

const SliderContainer = styled.div`
	width: 100%;
	height: 100%;
	position: relative; /* for absolutely positioned arrows */

	.slick-slider {
		width: 100%;
		height: 100%;
	}

	.slick-dots {
		bottom: 10px;
		left: 50%;
		width: max-content;
		padding: 0 5px;
		transform: translateX(-50%);
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.9);
	}

	.slick-dots li {
		margin: 0 2px;
	}

	.slick-prev,
	.slick-next {
		top: 50%;
		transform: translateY(-50%);
		width: 44px;
		height: 44px;
		z-index: 10; /* ensures arrows are over slides */
		background: var(--serene-card);
		border: 1px solid var(--serene-border);
		border-radius: 50%;
		font-size: 0;
		line-height: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		opacity: 0.92;
		transition: opacity 0.3s ease;
		cursor: pointer;
	}

	.slick-prev:hover,
	.slick-next:hover {
		opacity: 1;
	}

	.slick-prev:focus-visible,
	.slick-next:focus-visible {
		outline: 2px solid var(--serene-focus);
		outline-offset: 2px;
	}

	.slick-prev {
		left: 10px;
	}

	.slick-next {
		right: 10px;
	}

	.slick-prev:before,
	.slick-next:before {
		font-family: inherit;
		font-size: 30px;
		line-height: 1;
		opacity: 1;
		color: var(--serene-ink);
	}
	.slick-prev:before {
		content: "<";
	}
	.slick-next:before {
		content: ">";
	}

	.slick-dots li button:before {
		content: "\\2022";
		font-family: inherit;
		font-size: 13px;
		line-height: 1;
		color: var(--serene-muted);
		opacity: 1;
	}

	.slick-dots li.slick-active button:before {
		color: var(--serene-ink);
		font-size: 18px;
	}

	.slick-dots li button:focus-visible {
		outline: 2px solid var(--serene-focus);
		border-radius: 50%;
	}

	@media (max-width: 768px) {
		.slick-prev,
		.slick-next {
			width: 34px;
			height: 34px;
		}
		.slick-prev:before,
		.slick-next:before {
			font-size: 16px;
		}
	}

	@media (max-width: 639px) {
		.slick-slider:has(.slick-active [data-glass-hero]) :is(.slick-prev, .slick-next) {
			top: auto;
			bottom: 6px;
			transform: none;
		}
	}
`;

const Slide = styled.div`
	position: relative;
	width: 100%;
	height: var(--serene-hero-height);
`;

const GlassSlide = styled(Slide)`
	overflow: hidden;
	background: #f8efdf;

	img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	@media (max-width: 639px) {
		img {
			position: absolute;
			bottom: 0;
			height: calc(100% - 154px);
			object-position: right center;
			mask-image: linear-gradient(transparent, black 12%);
		}
	}

	@media (max-width: 480px) {
		img { object-position: 95% center; }
	}
`;

const GlassCopy = styled.div`
	position: absolute;
	left: 10%;
	top: 47%;
	transform: translateY(-50%);
	width: 38%;
	color: #153c30;

	h2 {
		margin: 0;
		font: 500 clamp(38px, 6.3vw, 96px)/1 Georgia, serif;
		letter-spacing: -.045em;
		color: inherit;
	}
	h2 span { display: block; }

	p {
		margin: clamp(12px, 1.6vw, 24px) 0;
		font-size: clamp(.9rem, 1.45vw, 1.3rem);
		line-height: 1.45;
		text-wrap: balance;
	}

	div {
		display: flex;
		align-items: center;
		gap: clamp(12px, 1.7vw, 25px);
	}

	a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		font-size: clamp(.8rem, 1.2vw, 1rem);
		font-weight: 600;
		color: inherit;
		text-decoration: underline;
		text-underline-offset: 4px;
	}

	a:first-child {
		background: #194935;
		color: #fffaf0;
		padding: clamp(12px, 1.1vw, 17px) clamp(14px, 2.25vw, 34px);
		border-radius: 999px;
		text-decoration: none;
		font-weight: 700;
	}

	a:hover { text-decoration-thickness: 2px; }
	a:first-child:hover { background: #102f24; }
	a:focus-visible { outline: 2px solid #153c30; outline-offset: 3px; }

	@media (max-width: 639px) {
		inset: 18px 10px auto;
		transform: none;
		width: auto;
		text-align: center;
		h2 { font-size: clamp(28px, 8.8vw, 42px); }
		h2 span { display: inline; }
		p { margin: 8px auto 10px; font-size: .88rem; line-height: 1.35; }
		div { justify-content: center; gap: 18px; }
		a:first-child { padding: 12px 18px; }
	}
`;

/**
 * Instead of styled.img, we wrap a normal <img> inside:
 * This ensures "fetchpriority" won't trigger styled-components warnings.
 */
const BannerImageWrapper = styled.div`
	width: 100%;
	height: var(--serene-hero-height);
	overflow: hidden;

	img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
`;

const BannerContent = styled.div`
	position: absolute;
	top: 50%;
	left: 10%;
	transform: translateY(-50%);
	color: var(--serene-ink);
	min-width: 40%;
	background: linear-gradient(135deg, rgba(255, 253, 247, 0.97), rgba(242, 244, 235, 0.91));
	border: 1px solid rgba(255, 253, 247, 0.84);
	box-shadow: 0 10px 30px rgba(39, 52, 41, 0.16);
	padding: clamp(12px, 2vw, 28px);
	border-radius: 20px;
	text-align: center;

	h2 {
		font-size: 5rem;
		margin-bottom: 1rem;
		font-family: "Allison", cursive;
		font-weight: bolder;
	}

	p {
		font-size: 1.2rem;
		line-height: 1.4;
		margin-bottom: 1rem;
	}

	.banner-btn {
		display: inline-block;
		color: var(--serene-on-dark);
		text-decoration: none;
		padding: 0.75rem 1.5rem;
		border: 1px solid var(--serene-focus);
		border-radius: 999px;
		background: var(--serene-emphasis);
		font-weight: bold;
		transition: all 0.3s ease;
		&:hover {
			text-decoration: underline;
			text-underline-offset: 4px;
		}
		&:focus-visible {
			outline: 2px solid var(--serene-focus);
			outline-offset: 3px;
		}
	}

	@media (max-width: 992px) {
		max-width: 60%;
		h2 {
			font-size: 4rem;
		}
		p {
			font-size: 1rem;
		}
	}

	@media (max-width: 768px) {
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		min-width: 78%;
		padding: 11px 10px;
		border-radius: 14px;

		h2 {
			font-size: 3rem;
		}
		p {
			font-size: 0.9rem;
		}
		.banner-btn {
			font-size: .85rem;
			padding: 11px 8px;
		}
	}
`;
