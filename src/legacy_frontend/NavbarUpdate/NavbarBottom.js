import React, { Suspense, lazy } from "react";
import styled from "styled-components";
import { AiOutlineShoppingCart } from "react-icons/ai";
import { Link, useLocation } from "react-router-dom";
import { useCartContext } from "../cart_context";

const SidebarCart = lazy(() => import("./SidebarCart"));

const SHOP_LINKS = [
	{ href: "/", label: "Home" },
	{ href: "/glass", label: "Glass" },
	{ href: "/our-products", label: "Products", detailPrefix: "/single-product/" },
	{ href: "/custom-gifts", label: "Print on Demand" },
	{ href: "/about", label: "About" },
	{ href: "/contact", label: "Contact Us" },
];

export default function NavbarBottom({ showCartDrawer = true } = {}) {
	const { pathname } = useLocation();
	const { openSidebar2, isSidebarOpen2, total_items } = useCartContext();

	return (
		<>
			<NavbarBottomWrapper id='serene-shop-nav' aria-label='Shop'>
				<NavLinks>
					{SHOP_LINKS.map(({ href, label, detailPrefix }) => {
						const active =
							pathname === href ||
							(href !== "/" && pathname.startsWith(href + "/")) ||
							(detailPrefix && pathname.startsWith(detailPrefix));
						return (
							<StyledNavLink
								key={href}
								to={href}
								aria-current={active ? "page" : undefined}
							>
								{label}
							</StyledNavLink>
						);
					})}
				</NavLinks>

				<CartIconWrapper>
					<CartButton
						type='button'
						aria-label='Open cart'
						aria-expanded={isSidebarOpen2}
						onClick={openSidebar2}
					>
						<AiOutlineShoppingCart aria-hidden='true' />
					</CartButton>
					{total_items > 0 && <Badge>{total_items}</Badge>}
				</CartIconWrapper>
			</NavbarBottomWrapper>

			{showCartDrawer && isSidebarOpen2 ? (
				<Suspense fallback={null}>
					<SidebarCart wide />
				</Suspense>
			) : null}
		</>
	);
}

const NavbarBottomWrapper = styled.nav`
	display: grid;
	grid-template-columns: 44px minmax(0, 1fr) 44px;
	align-items: center;
	min-height: var(--serene-shop-header-height);
	padding: 0.4rem clamp(1rem, 6vw, 5rem);
	position: sticky;
	top: 0;
	width: 100%;
	z-index: 1150;
	background: var(--serene-nav);
	border-bottom: 1px solid #527464;
	box-shadow: 0 5px 16px rgba(15, 42, 32, 0.17), inset 0 1px rgba(255, 234, 192, 0.29);
	color: var(--serene-on-dark);

	@media (max-width: 768px) {
		display: none;
	}
`;

const NavLinks = styled.div`
	grid-column: 2;
	display: flex;
	justify-content: center;
	align-items: center;
	gap: clamp(4px, 1.45vw, 20px);
`;

const StyledNavLink = styled(Link)`
	color: inherit;
	text-decoration: none;
	white-space: nowrap;
	font-size: clamp(0.83rem, 1.3vw, 1rem);
	font-weight: 700;
	line-height: 1.2;
	padding: 11px clamp(8px, 1.25vw, 18px);
	border-radius: 999px;
	transition: background-color 0.18s ease, color 0.18s ease;

	&:hover {
		background-color: var(--serene-control-on-dark);
	}

	&[aria-current="page"] {
		background: var(--serene-active);
		color: var(--serene-ink);
		box-shadow: inset 0 1px rgba(255, 255, 255, 0.77), 0 2px 9px rgba(12, 31, 24, 0.2);
	}

	&:focus-visible {
		outline: 2px solid var(--serene-focus-on-dark);
		outline-offset: 3px;
	}
`;

const CartIconWrapper = styled.div`
	grid-column: 3;
	position: relative;
	display: flex;
	align-items: center;
	margin-left: auto;
`;

const CartButton = styled.button`
	display: grid;
	place-items: center;
	width: 44px;
	height: 44px;
	padding: 0;
	border: 1px solid var(--serene-edge-on-dark);
	border-radius: 50%;
	background: var(--serene-control-on-dark);
	color: inherit;
	cursor: pointer;

	&:hover {
		background: var(--serene-active);
		color: var(--serene-ink);
	}

	&:focus-visible {
		outline: 2px solid var(--serene-focus-on-dark);
		outline-offset: 3px;
	}

	svg {
		width: 24px;
		height: 24px;
	}
`;

const Badge = styled.span`
	position: absolute;
	top: -5px;
	right: -6px;
	background: var(--serene-active);
	color: var(--serene-ink);
	border-radius: 999px;
	padding: 2px 6px;
	font-size: 12px;
	font-weight: 700;
	pointer-events: none;
`;
