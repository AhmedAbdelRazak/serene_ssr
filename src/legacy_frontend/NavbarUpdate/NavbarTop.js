import React, {
	useState,
	useCallback,
	useMemo,
	lazy,
	memo,
	Suspense,
	useEffect,
} from "react";
import styled from "styled-components";

import { FaBars, FaUserPlus } from "react-icons/fa";
import { AiOutlineShoppingCart } from "react-icons/ai";
import { Link, useHistory } from "react-router-dom";
import { isAuthenticated, signout } from "../auth";
import { useCartContext } from "../cart_context";
import { useLegacyRouteBootstrap } from "../bootstrap/LegacyRouteBootstrapContext";
import { getStorefrontLogo, STOREFRONT_LOGO } from "@/lib/storefront-media";
import {
	buildCloudinarySrcSet,
	getCloudinaryOptimizedUrl,
} from "../utils/image";

const Sidebar = lazy(() => import("./Sidebar"));
const SidebarCart = lazy(() => import("./SidebarCart"));
const LOGO_WIDTHS = [220, 320, 441];
const LOGO_SIZES = "(max-width: 768px) 180px, 348px";

const NavbarTop = memo(({ cartDrawerOnDesktop = false }) => {
	const [isSidebarOpen, setIsSidebarOpen] = useState(false);
	const [activeLink, setActiveLink] = useState("");
	const [isMobileViewport, setIsMobileViewport] = useState(false);
	const [authState, setAuthState] = useState(null);

	const { openSidebar2, isSidebarOpen2, total_items, websiteSetup } =
		useCartContext();
	const routeBootstrap = useLegacyRouteBootstrap();
	const navigate = useHistory();
	const user = authState?.user || null;
	const logoSetup = websiteSetup?.sereneJannatLogo ? websiteSetup : routeBootstrap?.websiteSetup;
	const bootstrapLogoUrl = getStorefrontLogo(logoSetup);
	const [resolvedLogoUrl, setResolvedLogoUrl] = useState(bootstrapLogoUrl);

	// Memoize the first name
	const firstName = useMemo(() => {
		return user && user.name ? user.name.split(" ")[0] : "";
	}, [user]);

	// Memoize nav link click handler
	const handleNavLinkClick = useCallback((link) => {
		setActiveLink(link);
		setIsSidebarOpen(false);
	}, []);

	// Memoize signout handler
	const handleSignout = useCallback(() => {
		signout(() => {
			navigate.push("/");
			setTimeout(() => {
				window.location.reload(false);
			}, 500);
		});
	}, [navigate]);

	// If we have a Cloudinary logo URL, generate an optimized version + WebP version
	const originalLogoUrl = resolvedLogoUrl || STOREFRONT_LOGO;
	const hasCloudinaryLogo = originalLogoUrl.includes("res.cloudinary.com");
	const optimizedLogoUrl = getCloudinaryOptimizedUrl(originalLogoUrl, {
		width: 320,
		quality: "auto:eco",
	});
	const logoSrcSet = hasCloudinaryLogo
		? buildCloudinarySrcSet(originalLogoUrl, LOGO_WIDTHS, {
				quality: "auto:eco",
			})
		: "";
	const webpLogoSrcSet = hasCloudinaryLogo
		? buildCloudinarySrcSet(originalLogoUrl, LOGO_WIDTHS, {
				format: "webp",
				quality: "auto:eco",
			})
		: "";

	useEffect(() => {
		setAuthState(isAuthenticated() || null);
	}, []);

	useEffect(() => {
		setResolvedLogoUrl(bootstrapLogoUrl);
	}, [bootstrapLogoUrl]);

	useEffect(() => {
		if (typeof window === "undefined" || cartDrawerOnDesktop) return undefined;
		const mediaQuery = window.matchMedia("(max-width: 768px)");
		const syncViewport = () => {
			setIsMobileViewport(mediaQuery.matches);
		};

		syncViewport();
		if (typeof mediaQuery.addEventListener === "function") {
			mediaQuery.addEventListener("change", syncViewport);
			return () => {
				mediaQuery.removeEventListener("change", syncViewport);
			};
		}

		mediaQuery.addListener(syncViewport);
		return () => {
			mediaQuery.removeListener(syncViewport);
		};
	}, [cartDrawerOnDesktop]);

	return (
		<>
			{isSidebarOpen && <Overlay onClick={() => setIsSidebarOpen(false)} />}
			<MobileTopSpacer />

			<NavbarTopWrapper id='serene-navbar-top' aria-label='Account and cart'>
				{/* Hamburger menu icon (mobile) */}
				<MobileNavButton
					type='button'
					aria-label='Open menu'
					aria-expanded={isSidebarOpen}
					onClick={() => setIsSidebarOpen(true)}
				>
					<FaBars aria-hidden='true' />
				</MobileNavButton>

				<Link to='/' style={{ textDecoration: "none", display: "flex" }}>
					<picture>
						{webpLogoSrcSet ? (
							<source
								srcSet={webpLogoSrcSet}
								type='image/webp'
								sizes={LOGO_SIZES}
							/>
						) : null}
						<Logo
							src={optimizedLogoUrl}
							srcSet={logoSrcSet || undefined}
							sizes={logoSrcSet ? LOGO_SIZES : undefined}
							alt='Serene Jannat Shop'
							width={441}
							height={111}
							decoding='async'
							onError={() => setResolvedLogoUrl(STOREFRONT_LOGO)}
						/>
					</picture>
				</Link>

				{/* Nav links (desktop) */}
				<NavLinks>
					{/* Admin user */}
					{user && user.name && user.role === 1 && (
						<>
							<NavLink
								as={Link}
								to='/admin/dashboard'
								onClick={() => handleNavLinkClick("/admin/dashboard")}
								className={activeLink === "/admin/dashboard" ? "active" : ""}
							>
								<FaUserPlus /> Hello {firstName}
							</NavLink>
							<NavLink
								as={Link}
								to='#signout'
								onClick={(e) => {
									e.preventDefault();
									handleSignout();
								}}
							>
								Signout
							</NavLink>
						</>
					)}

					{/* Seller user */}

					{user && user.name && user.role === 2000 && (
						<>
							<NavLink
								as={Link}
								to='/seller/dashboard'
								onClick={() => handleNavLinkClick("/seller/dashboard")}
								className={activeLink === "/seller/dashboard" ? "active" : ""}
							>
								<FaUserPlus /> Hello {firstName}
							</NavLink>
							<NavLink
								as={Link}
								to='#signout'
								onClick={(e) => {
									e.preventDefault();
									handleSignout();
								}}
							>
								Signout
							</NavLink>
						</>
					)}

					{/* Regular user */}
					{user && user.name && user.role === 0 && (
						<>
							<FaUserPlus />
							<NavLink
								as={Link}
								to='/dashboard'
								onClick={() => handleNavLinkClick("/dashboard")}
								className={activeLink === "/dashboard" ? "active" : ""}
							>
								Hello {firstName}
							</NavLink>
							<NavLink
								as={Link}
								to='#signout'
								onClick={(e) => {
									e.preventDefault();
									handleSignout();
								}}
							>
								Signout
							</NavLink>
						</>
					)}

					{/* Not logged in */}
					{(!user || !user.name) && (
						<>
							<NavLink
								as={Link}
								to='/signin'
								onClick={() => handleNavLinkClick("/signin")}
								className={activeLink === "/signin" ? "active" : ""}
							>
								Login
							</NavLink>
							<NavLink
								as={Link}
								to='/signup'
								onClick={() => handleNavLinkClick("/signup")}
								className={activeLink === "/signup" ? "active" : ""}
							>
								Register
							</NavLink>
							<NavLink
								as={Link}
								to='/sellingagent/signup'
								onClick={() => handleNavLinkClick("/sellingagent/signup")}
								className={
									activeLink === "/sellingagent/signup" ? "active" : ""
								}
							>
								Register as a Seller
							</NavLink>
						</>
					)}
				</NavLinks>

				{/* Cart icon (mobile) */}
				<MobileNavButton
					type='button'
					aria-label='Open cart'
					aria-expanded={isSidebarOpen2}
					onClick={openSidebar2}
				>
					<AiOutlineShoppingCart aria-hidden='true' />
				</MobileNavButton>
				{total_items > 0 && <Badge>{total_items}</Badge>}
			</NavbarTopWrapper>

			{/* Sidebar overlays */}
			{isSidebarOpen ? (
				<Suspense fallback={null}>
					<Sidebar
						isSidebarOpen={isSidebarOpen}
						setIsSidebarOpen={setIsSidebarOpen}
						handleNavLinkClick={handleNavLinkClick}
						activeLink={activeLink}
						setActiveLink={setActiveLink}
					/>
				</Suspense>
			) : null}
			{isSidebarOpen2 && (cartDrawerOnDesktop || isMobileViewport) ? (
				<Suspense fallback={null}>
					<SidebarCart wide={cartDrawerOnDesktop} />
				</Suspense>
			) : null}
		</>
	);
});

export default NavbarTop;

const NavbarTopWrapper = styled.nav`
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 0.5rem clamp(1rem, 6vw, 5rem);
	background: var(--serene-header);
	border-bottom: 1px solid var(--serene-border);
	box-shadow: inset 0 1px rgba(255, 255, 255, 0.75);
	position: relative;
	z-index: 1200;

	@media (max-width: 768px) {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		width: 100%;
		min-height: var(--serene-mobile-header-height);
		z-index: 1250;
		padding: 0.5rem;
		box-shadow: 0 4px 16px rgba(26, 64, 47, 0.13);
	}
`;

const MobileTopSpacer = styled.div`
	display: none;

	@media (max-width: 768px) {
		display: block;
		height: var(--serene-mobile-header-height);
	}
`;

const Logo = styled.img`
	display: block;
	height: 48px;
	width: auto;
	cursor: pointer;
	object-fit: cover !important;
`;

const MobileNavButton = styled.button`
	display: grid;
	place-items: center;
	width: 44px;
	height: 44px;
	padding: 0;
	border: 1px solid #8fae9d;
	border-radius: 50%;
	background: var(--serene-emphasis);
	cursor: pointer;
	color: var(--serene-on-dark);

	&:focus-visible {
		outline: 2px solid var(--serene-focus);
		outline-offset: 2px;
	}

	svg {
		width: 21px;
		height: 21px;
	}

	@media (min-width: 769px) {
		display: none;
	}
`;

const NavLinks = styled.div`
	display: flex;
	gap: 1rem;
	align-items: center;
	font-weight: bold;

	@media (max-width: 768px) {
		display: none;
	}
`;

const NavLink = styled.a`
	color: var(--serene-ink);
	text-decoration: none;
	font-size: 0.92rem;
	font-weight: 700;
	text-underline-offset: 4px;
	&:hover {
		color: var(--serene-focus);
		text-decoration: underline;
	}
	&:focus-visible {
		outline: 2px solid var(--serene-focus);
		outline-offset: 3px;
	}
`;

const Overlay = styled.div`
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background-color: rgba(0, 0, 0, 0.5);
	z-index: 5;
`;

const Badge = styled.span`
	position: absolute;
	top: 0px;
	right: 0px;
	background: var(--serene-emphasis);
	color: var(--serene-on-dark);
	border-radius: 50%;
	padding: 1px 6px;
	font-size: 12px;
	font-weight: bold;

	@media (min-width: 769px) {
		display: none;
	}
`;
