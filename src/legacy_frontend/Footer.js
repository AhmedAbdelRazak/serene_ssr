import React from "react";
import styled from "styled-components";
import { Link } from "react-router-dom";
import { FaFacebookF } from "react-icons/fa";
import { STOREFRONT_LOGO } from "@/lib/storefront-media";

export default function Footer() {
	return (
		<Wrapper>
			<ContentWrapper>
				<FooterMain>
					<BrandDetails>
						<BrandLink to='/'>
							<img src={STOREFRONT_LOGO} alt='Serene Jannat home' width={441} height={111} loading='lazy' decoding='async' />
						</BrandLink>
						<ContactInfo>
							<a href='mailto:sally.abdelrazak@serenejannat.com'>sally.abdelrazak@serenejannat.com</a>
							<a href='tel:+19515657568'>(951) 565-7568</a>
						</ContactInfo>
					</BrandDetails>
					<FooterNavigation>
						<MenuWrapper aria-label='Store links'>
							<FooterLink to='/our-products'>Shop</FooterLink>
							<FooterLink to='/custom-gifts'>Personalized gifts</FooterLink>
							<FooterLink to='/about'>About</FooterLink>
							<FooterLink to='/contact'>Contact</FooterLink>
						</MenuWrapper>
						<Icon
							href='https://www.facebook.com/profile.php?id=61575325586166'
							target='_blank'
							rel='noopener noreferrer'
							aria-label='Facebook'
						>
							<FaFacebookF aria-hidden='true' />
						</Icon>
					</FooterNavigation>
				</FooterMain>
				<FooterBase>
					<PolicyLinks aria-label='Store policies'>
						<FooterLink to='/privacy-policy-terms-conditions'>Terms &amp; conditions</FooterLink>
						<FooterLink to='/cookie-policy'>Cookie policy and settings</FooterLink>
						<FooterLink to='/return-refund-policy'>Returns &amp; refunds</FooterLink>
					</PolicyLinks>
					<Copyright>© {new Date().getFullYear()} Serene Jannat</Copyright>
				</FooterBase>
			</ContentWrapper>
		</Wrapper>
	);
}

const Wrapper = styled.footer`
	background: var(--serene-footer);
	color: var(--serene-on-dark);
	border-top: 1px solid #738e7d;
	box-shadow: inset 0 1px rgba(244, 219, 166, 0.27);
	width: 100%;
	padding: clamp(32px, 5vw, 64px) clamp(18px, 5vw, 64px) 24px;

	a:focus-visible {
		outline: 2px solid var(--serene-focus-on-dark);
		outline-offset: 4px;
	}
`;

const ContentWrapper = styled.div`
	max-width: 1230px;
	margin-inline: auto;
`;

const FooterMain = styled.div`
	display: flex;
	justify-content: space-between;
	align-items: center;
	flex-wrap: wrap;
	gap: 28px 40px;
	padding-bottom: clamp(23px, 4vw, 40px);
`;

const BrandDetails = styled.div`
	display: grid;
	justify-items: start;
	gap: 13px;
	min-width: 0;
`;

const BrandLink = styled(Link)`
	display: inline-flex;
	padding: 8px 12px;
	border: 1px solid #eedbb6;
	border-radius: 10px;
	background: var(--serene-header);

	img {
		display: block;
		width: 170px;
		height: auto;
	}
`;

const FooterNavigation = styled.div`
	display: grid;
	justify-items: end;
	gap: 17px;

	@media (max-width: 760px) {
		justify-items: start;
	}
`;

const MenuWrapper = styled.nav`
	display: flex;
	flex-wrap: wrap;
	gap: 10px clamp(16px, 3vw, 32px);
	font-size: 0.95rem;
`;

const FooterLink = styled(Link)`
	color: inherit;
	font-weight: 700;
	text-underline-offset: 4px;

	&:hover {
		color: var(--serene-focus-on-dark);
		text-decoration: underline;
	}
`;

const Icon = styled.a`
	display: grid;
	place-items: center;
	width: 44px;
	height: 44px;
	border: 1px solid var(--serene-edge-on-dark);
	border-radius: 50%;
	background: var(--serene-control-on-dark);
	color: inherit;
	font-size: 18px;

	&:hover {
		background: var(--serene-active);
		color: var(--serene-ink);
	}
`;

const ContactInfo = styled.div`
	display: grid;
	color: var(--serene-muted-on-dark);
	font-size: 0.9rem;
	line-height: 1.65;
	overflow-wrap: anywhere;

	a:hover {
		color: var(--serene-focus-on-dark);
		text-decoration: underline;
	}
`;

const FooterBase = styled.div`
	display: flex;
	flex-wrap: wrap;
	justify-content: space-between;
	align-items: center;
	gap: 14px 24px;
	border-top: 1px solid rgba(218, 232, 217, 0.28);
	padding-top: 18px;
	color: var(--serene-muted-on-dark);
`;

const PolicyLinks = styled.nav`
	display: flex;
	flex-wrap: wrap;
	gap: 10px 23px;
	font-size: 0.83rem;
`;

const Copyright = styled.div`
	font-size: 0.75rem;
	line-height: 1.45;
`;
