import { trackCommerceItemSelection, useCommerceItemList } from "@/lib/commerce-views";
import { useCallback, useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import { Link, useHistory, useLocation } from "react-router-dom";

import { getPodProductSlug } from "@/lib/product-helpers";
import { getArchivedPodMockup } from "@/lib/pod-mockup-archive";
import PrintifyPageHelmet from "./PrintifyPageHelmet";
import { useLegacyRouteBootstrap } from "../../bootstrap/LegacyRouteBootstrapContext";
import OptimizedImage from "../../components/OptimizedImage";
import { fetchJson } from "../../utils/http";
import { resolveImageSources } from "../../utils/image";
import {
	POD_OCCASION_OPTIONS,
	resolvePodPersonalization,
	parsePersonalizationFromSearch,
	sanitizePersonalization,
	savePodPersonalization,
	buildPersonalizationSearch,
	buildGiftMessage,
} from "./podPersonalization";
import { getOccasionDesignPreset } from "./podDesignPresets";

const POD_LIFESTYLE_HINT_REGEX =
	/(lifestyle|model|wear|wearing|person|people|man|woman|male|female|on-model|on_model|studio)/i;
const POD_FLAT_HINT_REGEX =
	/(flat|blank|template|ghost|isolated|back|side|cutout)/i;

const GALLERY_PRODUCT_NAMES = {
	77: "Heavy Blend Hoodie",
	220: "Square Pillow",
	326: "Weekender Bag",
	478: "White Ceramic Mug",
	479: "Black Ceramic Mug",
	706: "Garment-Dyed Tee",
	1048: "Scented Soy Candle",
	1313: "Cotton Canvas Tote",
	1464: "Car Magnet",
};

function getPodProductPriority(product) {
	const name = product.productName?.toLowerCase() || "";
	if (name.includes("unisex garment-dyed t-shirt")) return 1;
	if (
		name.includes("bag") ||
		name.includes("shirt") ||
		name.includes("hoodie") ||
		name.includes("clothing")
	) {
		return 2;
	}
	if (name.includes("mug")) return 3;
	return 4;
}

function sortPodProducts(products = []) {
	return (Array.isArray(products) ? products : [])
		.slice()
		.sort((a, b) => getPodProductPriority(a) - getPodProductPriority(b));
}

function resolveOptimizedImageSources(image) {
	const { primary: primarySrc, fallback: fallbackSrc } = resolveImageSources(image);
	return { primarySrc, fallbackSrc };
}

function resolveOptimizedImageUrl(image) {
	const { primarySrc, fallbackSrc } = resolveOptimizedImageSources(image);
	return primarySrc || fallbackSrc || "";
}

function getPodCardKindByName(name = "") {
	const normalizedName = String(name || "").toLowerCase();
	if (
		normalizedName.includes("t-shirt") ||
		normalizedName.includes("tee") ||
		(normalizedName.includes("shirt") &&
			!normalizedName.includes("sweatshirt"))
	) {
		return "apparel";
	}
	if (
		normalizedName.includes("hoodie") ||
		normalizedName.includes("sweatshirt") ||
		normalizedName.includes("pullover")
	) {
		return "hoodie";
	}
	if (normalizedName.includes("mug")) return "mug";
	if (normalizedName.includes("tote")) return "tote";
	if (normalizedName.includes("weekender") || normalizedName.includes("bag")) {
		return "bag";
	}
	if (normalizedName.includes("pillow")) return "pillow";
	if (normalizedName.includes("magnet")) return "magnet";
	return "default";
}

function normalizePodPreviewOccasionKey(value = "") {
	return String(value || "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

function getStoredDefaultDesignImagesForOccasion(product, occasion) {
	const safeOccasionKey = normalizePodPreviewOccasionKey(occasion);
	if (!safeOccasionKey) return [];
	const attributes = Array.isArray(product?.productAttributes)
		? product.productAttributes
		: [];
	for (const attribute of attributes) {
		const defaultDesigns = Array.isArray(attribute?.defaultDesigns)
			? attribute.defaultDesigns
			: [];
		for (const entry of defaultDesigns) {
			const entryOccasion = normalizePodPreviewOccasionKey(
				entry?.occassion || entry?.occasion || "",
			);
			if (!entryOccasion || entryOccasion !== safeOccasionKey) continue;
			const images = Array.isArray(entry?.defaultDesignImages)
				? entry.defaultDesignImages
				: [];
			const resolvedImages = images
				.map((image) => {
					const src = resolveOptimizedImageUrl(image);
					return src ? `${src}`.trim() : "";
				})
				.filter(Boolean);
			if (resolvedImages.length) return resolvedImages;
		}
	}
	return [];
}

function getCardImageSources(product) {
	const firstVariantImages = product?.productAttributes?.[0]?.productImages || [];
	const fallbackImages = product?.thumbnailImage?.[0]?.images || [];
	const printifyImages = Array.isArray(product?.printifyProductDetails?.images)
		? product.printifyProductDetails.images
		: [];
	const exampleDesignImage =
		product?.productAttributes?.[0]?.exampleDesignImage || null;
	const productName = product?.productName?.toLowerCase() || "";
	const productKind = getPodCardKindByName(productName);
	const isWearable = productKind === "apparel" || productKind === "hoodie";
	const isMug = productKind === "mug";

	const candidates = [
		...firstVariantImages.map((raw, index) => ({
			raw,
			source: "variant",
			position: "",
			isDefault: index === 0,
			originalIndex: index,
		})),
		...fallbackImages.map((raw, index) => ({
			raw,
			source: "thumbnail",
			position: "",
			isDefault: index === 0,
			originalIndex: index,
		})),
		...printifyImages.map((raw, index) => ({
			raw: raw?.src || raw?.url || raw,
			source: "printify",
			position: String(raw?.position || raw?.placeholder || "").toLowerCase(),
			isDefault: Boolean(raw?.is_default),
			originalIndex: index,
		})),
	];

	const normalizedCandidates = [];
	const seen = new Set();
	for (let index = 0; index < candidates.length; index += 1) {
		const candidate = candidates[index];
		const { primarySrc, fallbackSrc } = resolveOptimizedImageSources(
			candidate.raw
		);
		const resolved = primarySrc || fallbackSrc;
		if (!resolved || seen.has(resolved)) continue;
		seen.add(resolved);
		normalizedCandidates.push({
			...candidate,
			index,
			primarySrc,
			fallbackSrc,
			resolved,
		});
	}

	const scored = normalizedCandidates
		.map((candidate) => {
			const srcLower = String(candidate.resolved || "").toLowerCase();
			const posLower = String(candidate.position || "").toLowerCase();
			let score = 0;

			if (candidate.source === "variant") score += 3;
			if (candidate.source === "printify") score += 2;
			if (candidate.isDefault) score += 2;
			if (posLower.includes("front")) score += 4;
			if (srcLower.includes("front")) score += 1;
			score += Math.max(0, 2 - candidate.index * 0.08);

			if (isWearable) {
				if (POD_LIFESTYLE_HINT_REGEX.test(srcLower) || POD_LIFESTYLE_HINT_REGEX.test(posLower)) {
					score += 14;
				}
				if (candidate.source === "printify" && !candidate.isDefault) {
					score += 4;
				}
				if (candidate.source === "printify" && candidate.isDefault) {
					score -= 2;
				}
				if (POD_FLAT_HINT_REGEX.test(srcLower)) {
					score -= 6;
				}
				if (posLower.includes("back")) {
					score -= 4;
				}
			}

			return { ...candidate, score };
		})
		.sort((a, b) => b.score - a.score);

	const preferredCandidate = scored[0] || null;
	const {
		primarySrc: examplePrimary,
		fallbackSrc: exampleFallback,
	} = resolveOptimizedImageSources(exampleDesignImage);
	let primarySrc = preferredCandidate?.primarySrc || preferredCandidate?.fallbackSrc;
	let fallbackSrc =
		preferredCandidate?.fallbackSrc ||
		preferredCandidate?.primarySrc ||
		exampleFallback ||
		examplePrimary;

	if (isMug) {
		primarySrc =
			examplePrimary ||
			primarySrc ||
			preferredCandidate?.fallbackSrc ||
			exampleFallback;
		fallbackSrc =
			exampleFallback ||
			primarySrc ||
			preferredCandidate?.fallbackSrc ||
			preferredCandidate?.primarySrc;
	} else if (!primarySrc) {
		primarySrc = examplePrimary || exampleFallback || null;
	}

	return {
		primarySrc,
		fallbackSrc,
		exampleSrc: examplePrimary || exampleFallback || null,
	};
}

const PrintifyAvailableProducts = () => {
	const routeBootstrap = useLegacyRouteBootstrap();
	const initialProducts = useMemo(
		() => sortPodProducts(routeBootstrap?.products || routeBootstrap?.payload?.products),
		[routeBootstrap?.payload?.products, routeBootstrap?.products],
	);
	const [fallbackCatalog, setFallbackCatalog] = useState(null);
	const products = initialProducts.length ? initialProducts : fallbackCatalog?.products || [];
	const isLoading = !initialProducts.length && fallbackCatalog === null;
	const history = useHistory();
	const location = useLocation();
	const initialPersonalization = parsePersonalizationFromSearch(location.search) || sanitizePersonalization({});
	const [podOccasion, setPodOccasion] = useState(initialPersonalization.occasion);
	const [podNameDraft, setPodNameDraft] = useState(initialPersonalization.name);
	const commerceListRef = useCommerceItemList(products, "custom_gifts", "Custom Gifts", podOccasion);
	const personalizedLine = buildGiftMessage(podOccasion, podNameDraft);
	const artwork = getOccasionDesignPreset(podOccasion);

	useEffect(() => {
		const resolved = resolvePodPersonalization(location.search);
		setPodOccasion(resolved.occasion);
		setPodNameDraft(resolved.name);
	}, [location.search]);

	useEffect(() => {
		if (initialProducts.length) return undefined;
		let active = true;
		async function loadCatalog() {
			const data = await fetchJson("/products/pod/print-on-demand-products?limit=30&lite=1");
			if (!active) return;
			setFallbackCatalog({
				products: sortPodProducts(data),
				hasError: !Array.isArray(data),
			});
		}
		loadCatalog();
		return () => {
			active = false;
		};
	}, [initialProducts.length]);

	const commitPersonalization = useCallback(
		(occasion, name) => {
			const saved = savePodPersonalization({ occasion, name });
			setPodOccasion(saved.occasion);
			setPodNameDraft(saved.name);
			const params = new URLSearchParams(location.search);
			params.set("occasion", saved.occasion);
			if (saved.name) params.set("name", saved.name);
			else params.delete("name");
			const search = "?" + params.toString();
			if (location.search !== search) history.replace({ pathname: location.pathname, search });
		},
		[history, location.pathname, location.search],
	);

	const handleProductClick = useCallback(
		(event, product, index) => {
			if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			savePodPersonalization({ occasion: podOccasion, name: podNameDraft });
			trackCommerceItemSelection(product, "custom_gifts", "Custom Gifts", { occasion: podOccasion, index });
		},
		[podOccasion, podNameDraft],
	);

	return (
		<Wrapper>
			<PrintifyPageHelmet products={products} />
			<HeroPanel>
				<HeroIntro>
					<SectionTitle>Personalized gifts</SectionTitle>
					<SectionSubtitle>Find a gift, then make it yours with a name, message, or photo.</SectionSubtitle>
				</HeroIntro>
				<PersonalizationCard onSubmit={(event) => event.preventDefault()}>
					<FieldGrid>
						<Field>
							<span>Occasion</span>
							<select value={podOccasion} onChange={(event) => commitPersonalization(event.target.value, podNameDraft)}>
								{POD_OCCASION_OPTIONS.map(({ value }) => (
									<option key={value} value={value}>{value}</option>
								))}
							</select>
						</Field>
						<Field>
							<span>Name (optional)</span>
							<input
								type='text'
								value={podNameDraft}
								onChange={(event) => setPodNameDraft(event.target.value)}
								onBlur={() => commitPersonalization(podOccasion, podNameDraft)}
								onKeyDown={(event) => {
									if (event.key === "Enter") event.currentTarget.blur();
								}}
								maxLength={40}
								placeholder='Example: Emma'
							/>
						</Field>
					</FieldGrid>
					<DesignSummary>
						<span>Message preview</span>
						<MessagePreview style={{
							color: artwork.textColor,
							fontFamily: artwork.fontFamily,
						}}>
							<span aria-hidden='true'>{artwork.accentIcon}</span>
							{personalizedLine}
						</MessagePreview>
					</DesignSummary>
				</PersonalizationCard>
			</HeroPanel>

			{isLoading || !products.length ? (
				<CatalogStatus role='status'>
					{isLoading
						? "Loading personalized gifts..."
						: fallbackCatalog?.hasError
							? "Personalized gifts are temporarily unavailable."
							: "No personalized gifts are available right now."}
				</CatalogStatus>
			) : (
				<GridContainer ref={commerceListRef} aria-label='Personalized gifts'>
					{products.map((product, index) => {
						const displayName = GALLERY_PRODUCT_NAMES[product.printifyProductDetails?.blueprint_id] || product.productName;
						const { primarySrc, fallbackSrc, exampleSrc } = getCardImageSources(product);
						const archiveSrc = getArchivedPodMockup(product._id, null, podOccasion);
						const source = archiveSrc || primarySrc || exampleSrc || fallbackSrc;
						const savedExample = !archiveSrc && (getStoredDefaultDesignImagesForOccasion(product, podOccasion)[0] || exampleSrc);
						const hasAlternateExample = savedExample && savedExample !== source;
						const href = "/custom-gifts/" + getPodProductSlug(product) + "/" + product._id +
							buildPersonalizationSearch({ occasion: podOccasion, name: podNameDraft });
						const price = Number(product.priceAfterDiscount ?? product.price);
						return (
							<Card key={product._id} to={href} onClick={(event) => handleProductClick(event, product, index)}>
								<ImageWrap>
									<ProductImage
										src={source}
										fallbackSrc={primarySrc || fallbackSrc || exampleSrc}
										alt={archiveSrc ? `${displayName} with the ${podOccasion} design` : ""}
										loading={index < 2 ? "eager" : "lazy"}
										fetchPriority={index === 0 ? "high" : undefined}
										sizes='(max-width: 680px) 46vw, (max-width: 1336px) 31vw, 410px'
										widths={[256, 384, 640, 750]}
										width={384}
										height={336}
										enableFetchOptimization
									/>
									{hasAlternateExample ? (
										<SavedExample aria-hidden='true'>
											<ProductImage
												src={savedExample}
												fallbackSrc={source}
												alt=''
												loading='lazy'
												sizes='(max-width: 680px) 46vw, (max-width: 1336px) 31vw, 410px'
												widths={[256, 384, 640]}
												width={384}
												height={384}
												enableFetchOptimization
											/>
											<ExampleCaption>Design example</ExampleCaption>
										</SavedExample>
									) : null}
								</ImageWrap>
								<CardBody>
									<ProductTitle title={product.productName}>{displayName}</ProductTitle>
									{Number.isFinite(price) && price > 0 ? (
										<ProductPrice>From <strong>{"$" + price.toFixed(2)}</strong></ProductPrice>
									) : null}
									<CustomizeLabel>Customize <span aria-hidden='true'>&rarr;</span></CustomizeLabel>
								</CardBody>
							</Card>
						);
					})}
				</GridContainer>
			)}
		</Wrapper>
	);
};

export default PrintifyAvailableProducts;

const Wrapper = styled.section`
	max-width: 1336px;
	margin-inline: auto;
	padding: clamp(1rem, 2.8vw, 2.6rem) clamp(0.85rem, 3vw, 2.25rem) clamp(2.5rem, 4vw, 4rem);
`;

const HeroPanel = styled.div`
	display: grid;
	grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
	gap: clamp(1rem, 3vw, 2.25rem);
	align-items: center;
	padding: clamp(1.15rem, 3.5vw, 3rem);
	margin-bottom: clamp(1rem, 2.5vw, 2rem);
	border: 1px solid var(--serene-border);
	border-radius: clamp(1rem, 2vw, 1.65rem);
	background: var(--serene-surface);
	box-shadow: inset 0 1px 0 #fff, 0 12px 32px rgba(32, 53, 45, 0.08);

	@media (max-width: 800px) {
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
	}
`;

const HeroIntro = styled.div`
	min-width: 0;
`;

const SectionTitle = styled.h1`
	margin: 0 0 0.35rem;
	color: var(--serene-ink);
	font-family: Georgia, "Times New Roman", serif;
	font-size: clamp(1.9rem, 4.3vw, 3.6rem);
	font-weight: 500;
	line-height: 1.05;
	letter-spacing: -0.035em;
`;

const SectionSubtitle = styled.p`
	max-width: 34ch;
	margin: 0;
	color: var(--serene-muted);
	font-size: clamp(0.88rem, 1.4vw, 1.02rem);
	line-height: 1.55;
`;

const PersonalizationCard = styled.form`
	min-width: 0;
	padding: clamp(0.75rem, 2vw, 1.15rem);
	border: 1px solid var(--serene-border);
	border-radius: 0.85rem;
	background: #ffffffd4;
`;

const FieldGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 0.65rem;

	@media (max-width: 365px) {
		grid-template-columns: minmax(0, 1fr);
	}
`;

const Field = styled.label`
	display: flex;
	flex-direction: column;
	gap: 0.3rem;
	min-width: 0;
	color: #3b493b;
	font-size: 0.78rem;
	font-weight: 700;

	input,
	select {
		box-sizing: border-box;
		width: 100%;
		min-width: 0;
		min-height: 44px;
		padding: 0.45rem 0.6rem;
		border: 1px solid #cbd2c5;
		border-radius: 0.55rem;
		background: #fff;
		color: #303b31;
		font: inherit;
		font-size: 1rem;
		font-weight: 500;
	}

	input::placeholder {
		color: #5b665b;
	}

	input:focus-visible,
	select:focus-visible {
		outline: 2px solid var(--serene-focus);
		outline-offset: 1px;
	}
`;

const DesignSummary = styled.div`
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.35rem 0.7rem;
	margin-top: 0.65rem;
	color: #4a594a;
	font-size: 0.72rem;
	font-weight: 700;
`;

const MessagePreview = styled.span`
	display: inline-flex;
	align-items: center;
	gap: 0.35em;
	max-width: 100%;
	padding: 0.12rem 0.5rem;
	border-inline-start: 1px solid #d7ddcf;
	font-size: 1.42rem;
	line-height: 1.1;
	overflow-wrap: anywhere;

	> span {
		font-family: Georgia, "Segoe UI Symbol", serif;
		font-size: 0.78rem;
	}
`;

const GridContainer = styled.div`
	--gallery-gap: clamp(0.55rem, 1.7vw, 1.15rem);
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: var(--gallery-gap);

	@media (max-width: 680px) {
		grid-template-columns: repeat(2, minmax(0, 1fr));

		> a:last-child:nth-child(odd) {
			grid-column: 1 / -1;
			width: calc((100% - var(--gallery-gap)) / 2);
			justify-self: center;
		}
	}
`;

const SavedExample = styled.div`
	display: none;
	position: absolute;
	inset: 0;
	background: #fffaf5;
	pointer-events: none;
`;

const Card = styled(Link)`
	display: flex;
	flex-direction: column;
	min-width: 0;
	overflow: hidden;
	border: 1px solid var(--serene-border);
	border-radius: clamp(0.65rem, 1.5vw, 1.05rem);
	background: var(--serene-card);
	color: var(--serene-ink);
	text-decoration: none;
	box-shadow: 0 5px 22px rgba(39, 57, 42, 0.05);

	&:focus-visible {
		outline: 2px solid var(--serene-focus);
		outline-offset: 3px;
	}

	&:hover,
	&:focus-visible {
		border-color: var(--serene-focus);
		color: var(--serene-ink);
		text-decoration: none;
	}

	@media (hover: hover) and (pointer: fine) {
		&:hover ${SavedExample},
		&:focus-visible ${SavedExample} {
			display: block;
		}
	}
`;

const ImageWrap = styled.div`
	position: relative;
	width: 100%;
	aspect-ratio: 8 / 7;
	overflow: hidden;
	background: #fff;
	border-bottom: 1px solid var(--serene-border);

	> picture,
	> div > picture {
		display: block;
		width: 100%;
		height: 100%;
	}
`;

const ProductImage = styled(OptimizedImage)`
	display: block;
	width: 100%;
	height: 100%;
	object-fit: contain;
`;

const ExampleCaption = styled.span`
	position: absolute;
	inset-inline-start: 0.55rem;
	bottom: 0.55rem;
	padding: 0.27rem 0.5rem;
	border: 1px solid #deccb8;
	border-radius: 0.35rem;
	background: #fffdf8;
	color: #4e3a2f;
	font-size: 0.69rem;
	font-weight: 700;
`;

const CardBody = styled.div`
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: 0.3rem;
	padding: clamp(0.65rem, 1.5vw, 1rem);
`;

const ProductTitle = styled.h2`
	display: -webkit-box;
	-webkit-line-clamp: 3;
	-webkit-box-orient: vertical;
	overflow: hidden;
	margin: 0;
	font-size: clamp(0.85rem, 1.4vw, 1.04rem);
	font-weight: 700;
	line-height: 1.35;
	text-transform: capitalize;
`;

const ProductPrice = styled.p`
	margin: 0 0 0.3rem;
	color: var(--serene-muted);
	font-size: 0.8rem;
`;

const CustomizeLabel = styled.span`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.35rem;
	margin-top: auto;
	min-height: 40px;
	padding: 0.4rem clamp(0.45rem, 1vw, 0.65rem);
	border: 1px solid var(--serene-border);
	border-radius: 0.55rem;
	background: var(--serene-surface);
	color: var(--serene-ink);
	box-shadow: inset 0 1px 0 #fff;
	font-size: 0.78rem;
	font-weight: 700;
`;

const CatalogStatus = styled.p`
	margin: 2rem 0;
	color: #536053;
	text-align: center;
`;
