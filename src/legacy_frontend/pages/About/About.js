import React from "react";
import styled from "styled-components";
import { Helmet } from "react-helmet-async";
import { useCartContext } from "../../cart_context";
import { useLegacySeoEnabled } from "../../bootstrap/legacySeo";
import { getCloudinaryOptimizedUrl, resolveImageUrl } from "../../utils/image";

const About = () => {
	const { websiteSetup } = useCartContext();
	const legacySeoEnabled = useLegacySeoEnabled();

	const cleanedDescription = (websiteSetup?.aboutUsBanner?.paragraph || "").replace(/<br>/g, "");
	const plainDescription = cleanedDescription.replace(/<[^>]+>/g, "");
	const bannerUrl = resolveImageUrl(websiteSetup?.aboutUsBanner);

	return (
		<AboutPageWrapper className='container'>
			{websiteSetup?.aboutUsBanner?.paragraph && (
				<>
					{legacySeoEnabled ? <Helmet>
						<meta charSet='utf-8' />
						<title>Serene Jannat | About Us</title>
						<meta
							name='description'
							content={`Discover the story behind Serene Jannat Gift Shop. Learn about our commitment to providing the best gifts, candles, and glass items to show love to your loved ones. Our customer-first approach ensures the highest level of satisfaction. ${plainDescription}`}
						/>
						<meta
							name='keywords'
							content='Serene Jannat, about us, gift shop, candles, glass items, customer-first, best gifts, gift store, our story, commitment, satisfaction'
						/>
						<meta property='og:title' content='Serene Jannat | About Us' />
						<meta
							property='og:description'
							content={`Discover the story behind Serene Jannat Gift Shop. Learn about our commitment to providing the best gifts, candles, and glass items to show love to your loved ones. Our customer-first approach ensures the highest level of satisfaction. ${plainDescription}`}
						/>
						<meta property='og:image' content='%PUBLIC_URL%/logo192.png' />
						<meta property='og:url' content='https://serenejannat.com/about' />
						<meta property='og:type' content='website' />
						<meta property='og:locale' content='en_US' />
						<link rel='icon' href='/favicon.ico' />
						<link rel='canonical' href='https://serenejannat.com/about' />

						<script
							type='application/ld+json'
							dangerouslySetInnerHTML={{
								__html: JSON.stringify({
									"@context": "https://schema.org",
									"@type": "Organization",
									url: "https://serenejannat.com",
									name: "Serene Jannat",
									logo: "https://serenejannat.com/logo192.png",
									sameAs: [
										"https://www.facebook.com/profile.php?id=61575325586166",
									],
								}),
							}}
						/>
					</Helmet> : null}

					<div className='my-4'>
						<ImageWrapper>
							{bannerUrl ? (
								<img
									src={getCloudinaryOptimizedUrl(
										bannerUrl,
										{
											width: 1028,
										}
									)}
									decoding='async'
									alt=''
									style={{
										marginTop: "0px",
										objectFit: "cover",
										padding: "0px",
									}}
								/>
							) : (
								<img
									decoding='async'
									alt=''
									style={{
										marginTop: "0px",
										objectFit: "cover",
										padding: "0px",
									}}
									src='https://reydemos.b-cdn.net/london/wp-content/uploads/sites/8/2019/04/our-story-01.jpg'
								/>
							)}
						</ImageWrapper>

						<DescriptionWrapper>
							<div className='about-us'>
								<CollapseContainer>
									<div
										dangerouslySetInnerHTML={{ __html: cleanedDescription }}
									/>
								</CollapseContainer>
							</div>
						</DescriptionWrapper>
					</div>
				</>
			)}
		</AboutPageWrapper>
	);
};

export default About;

/* ----------------- STYLED COMPONENTS ----------------- */

const AboutPageWrapper = styled.section`
	background: var(--neutral-light);
	padding-bottom: 40px; /* Reduced the bottom padding */
	overflow: hidden;

	.title {
		font-weight: bolder;
		color: var(--primary-color);
		margin-bottom: 15px;
	}

	.about-title {
		font-size: 40px;
		font-weight: 600;
		color: var(--accent-color-2);
		margin-left: 0px; /* no forced left margin */
		margin-top: 15px; /* add a bit of top space if needed */

		@media (max-width: 1000px) {
			margin-top: 15px;
			text-align: left; /* remove center alignment on smaller screens too */
		}
	}

	.horizLine {
		border-bottom: var(--primary-color-dark) solid 5px;
		margin: 15px 0;
	}

	@media (max-width: 1000px) {
		padding-bottom: 20px;
		padding-top: 0px;

		.about-title {
			font-size: 32px;
			margin-left: 0;
		}
	}
`;

const ImageWrapper = styled.div`
	margin-bottom: 15px;

	img {
		width: 100%;
		max-width: 1028px;
		height: 50vh;
		border-radius: 8px;

		@media (max-width: 800px) {
			width: 100%;
			height: auto !important;
			border-radius: 8px;
		}
	}
`;

const DescriptionWrapper = styled.div`
	/* No forced centering or flex here */
	margin-top: 15px;
`;

const CollapseContainer = styled.div`
	width: 100%;
	margin: 0 auto; /* center horizontally only if smaller than container */
	/* or remove margin entirely if not needed */

	/* Slightly smaller spacing between paragraphs */
	p {
		margin: 0;
		padding: 0.2em 0; /* less spacing than default */
	}
`;

