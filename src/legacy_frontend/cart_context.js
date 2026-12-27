// cart_context.js
import React, {
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useReducer,
	useRef,
	useState,
} from "react";
import reducer from "./cart_reducer";
import { buildCartCommerceItem } from "@/lib/commerce-item";
import { trackCommerceEvent } from "@/lib/commerce-tracking";
import {
	ADD_TO_CART,
	REMOVE_CART_ITEM,
	TOGGLE_CART_ITEM_AMOUNT,
	CHANGE_COLOR,
	CHANGE_SIZE,
	CLEAR_CART,
	COUNT_CART_TOTALS,
	SIDEBAR_OPEN,
	SIDEBAR_CLOSE,
	SHIPPING_FEES,
	SHIPPING_DETAILS,
	SIDEBAR_OPEN2,
	SIDEBAR_CLOSE2,
	SIDEFILTERS_CLOSE,
	SIDEFILTERS_OPEN,
	SET_WEBSITE_SETUP,
	SET_LOADING,
	HYDRATE_CART,
} from "./actions";
import { useLegacyRouteBootstrap } from "./bootstrap/LegacyRouteBootstrapContext";

// Utility to load cart from localStorage
const getStoredCart = () => {
	if (typeof window === "undefined") {
		return [];
	}
	let cart = localStorage.getItem("cart");
	if (cart) {
		return JSON.parse(localStorage.getItem("cart"));
	} else {
		return [];
	}
};

// Initial state, leaving your existing fields intact.
// Added new fields for the data we fetch once on mount.
const initialState = {
	isSidebarOpen: false,
	isSidebarOpen2: false,
	isSideFilterOpen: false,
	cart: [],
	total_items: 0,
	total_amount: 0,
	shipping_fee: 0,
	shipmentChosen: {},

	// New fields for single-fetch data
	loading: false,
	websiteSetup: null,
	categories: [],
	subcategories: [],
	featuredProducts: [],
	newArrivalProducts: [],
	customDesignProducts: [],
};

const normalizeWebsiteSetup = (websiteSetup) => {
	const source =
		websiteSetup && typeof websiteSetup === "object" ? websiteSetup : {};
	return {
		...source,
		sereneJannatLogo: {
			public_id: "",
			url: "",
			...(source.sereneJannatLogo || {}),
		},
		aboutUsBanner: {
			...(source.aboutUsBanner || {}),
		},
		contactUsPage: {
			...(source.contactUsPage || {}),
		},
		homeMainBanners: Array.isArray(source.homeMainBanners)
			? source.homeMainBanners
			: [],
		returnsAndRefund:
			typeof source.returnsAndRefund === "string" ? source.returnsAndRefund : "",
		termsAndCondition:
			typeof source.termsAndCondition === "string"
				? source.termsAndCondition
				: "",
		aiAgentToRespond: Boolean(source.aiAgentToRespond),
		deactivateChatResponse: Boolean(source.deactivateChatResponse),
	};
};

const CartContext = React.createContext();

function getCartItemQuantities(cart) {
	const items = new Map();
	for (const entry of cart) {
		const item = buildCartCommerceItem(entry);
		if (!item) continue;
		const quantity = item.quantity + (items.get(item.item_id)?.quantity || 0);
		items.set(item.item_id, { ...item, quantity });
	}
	return items;
}

export const CartProvider = ({ children }) => {
	const routeBootstrap = useLegacyRouteBootstrap();
	const initialWebsiteSetup = routeBootstrap?.websiteSetup || null;
	const [hasHydratedCart, setHasHydratedCart] = useState(false);
	const [state, dispatch] = useReducer(
		reducer,
		initialWebsiteSetup,
		(websiteSetup) => ({
			...initialState,
			websiteSetup: websiteSetup || initialState.websiteSetup,
		})
	);
	const previousCart = useRef(state.cart);
	const pendingCartEvents = useRef(new Set());
	useEffect(() => {
		const before = previousCart.current;
		previousCart.current = state.cart;
		const names = Array.from(pendingCartEvents.current);
		pendingCartEvents.current.clear();
		if (!hasHydratedCart || !names.length) return;
		const previous = getCartItemQuantities(before);
		const next = getCartItemQuantities(state.cart);
		for (const name of names) {
			const [larger, smaller] = name === "add_to_cart" ? [next, previous] : [previous, next];
			const items = Array.from(larger.values()).map((item) => ({
				...item,
				quantity: item.quantity - (smaller.get(item.item_id)?.quantity || 0),
			})).filter(({ quantity }) => quantity > 0);
			if (items.length) void trackCommerceEvent({
				name,
				items,
				value: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
			});
		}
	}, [hasHydratedCart, state.cart]);

	// ------------------------------------
	// 1) Existing Cart Logic (unchanged)
	// ------------------------------------
	const openSidebar = useCallback(() => {
		dispatch({ type: SIDEBAR_OPEN });
	}, []);
	const closeSidebar = useCallback(() => {
		dispatch({ type: SIDEBAR_CLOSE });
	}, []);

	const openSidebar2 = useCallback(() => {
		dispatch({ type: SIDEBAR_OPEN2 });
	}, []);
	const closeSidebar2 = useCallback(() => {
		dispatch({ type: SIDEBAR_CLOSE2 });
	}, []);

	const openSideFilter = useCallback(() => {
		dispatch({ type: SIDEFILTERS_OPEN });
	}, []);
	const closeSideFilter = useCallback(() => {
		dispatch({ type: SIDEFILTERS_CLOSE });
	}, []);

	// add to cart
	// NOTE: We add a new argument "customDesign" for POD
	const addToCart = useCallback((
		id,
		color,
		amount,
		product,
		chosenProductAttributes,
		customDesign // <-- new optional parameter
	) => {
		pendingCartEvents.current.add("add_to_cart");
		dispatch({
			type: ADD_TO_CART,
			payload: {
				id,
				color,
				amount,
				product,
				chosenProductAttributes,
				customDesign,
			},
		});
	}, []);

	const isSameCartEntry = (item, id, size, color) =>
		item.id === id &&
		(item.size?.toLowerCase() ?? "") + " " + (item.color?.toLowerCase() ?? "") ===
			(size?.toLowerCase() ?? "") + " " + (color?.toLowerCase() ?? "");

	const cleanupPreviewForCartItem = useCallback(async (cartItem) => {
		const previewProductId = cartItem?.customDesign?.previewProductId;
		if (!previewProductId) return;

		const previewShopId =
			cartItem?.customDesign?.previewShopId ||
			cartItem?.printifyProductDetails?.shop_id;
		try {
			const { cleanupPreviewCustomDesign } = await import("./apiCore");
			await cleanupPreviewCustomDesign(previewProductId, previewShopId);
		} catch (error) {
			console.warn("Failed to clean preview product from cart removal:", error);
		}
	}, []);

	// remove item
	const removeItem = useCallback(async (id, size, color) => {
		const itemsToRemove = state.cart.filter((item) =>
			isSameCartEntry(item, id, size, color)
		);
		await Promise.allSettled(
			itemsToRemove.map((item) => cleanupPreviewForCartItem(item))
		);
		pendingCartEvents.current.add("remove_from_cart");
		dispatch({ type: REMOVE_CART_ITEM, payload: { id, size, color } });
	}, [cleanupPreviewForCartItem, state.cart]);

	// toggle amount
	const toggleAmount = useCallback((id, value, chosenAttribute, newMax) => {
		pendingCartEvents.current.add(value === "inc" ? "add_to_cart" : "remove_from_cart");
		dispatch({
			type: TOGGLE_CART_ITEM_AMOUNT,
			payload: { id, value, chosenAttribute, newMax },
		});
	}, []);

	// clear cart
	const clearCart = useCallback(async () => {
		const itemsWithPreview = state.cart.filter(
			(item) => !!item?.customDesign?.previewProductId
		);
		await Promise.allSettled(
			itemsWithPreview.map((item) => cleanupPreviewForCartItem(item))
		);
		dispatch({ type: CLEAR_CART });
	}, [cleanupPreviewForCartItem, state.cart]);

	// change color
	const changeColor = useCallback((
		id,
		color,
		size,
		chosenColorImage,
		quantity,
		prevColor
	) => {
		dispatch({
			type: CHANGE_COLOR,
			payload: { id, color, size, chosenColorImage, quantity, prevColor },
		});
	}, []);

	// change Size
	const changeSize = useCallback((id, size, color, quantity, prevSize) => {
		dispatch({
			type: CHANGE_SIZE,
			payload: { id, size, color, quantity, prevSize },
		});
	}, []);

	const addShipmentFee = useCallback((ShippingPrice) => {
		dispatch({ type: SHIPPING_FEES, payload: { ShippingPrice } });
	}, []);

	const addShipmentDetails = useCallback((chosenShipmentDetails) => {
		dispatch({ type: SHIPPING_DETAILS, payload: { chosenShipmentDetails } });
	}, []);

	useEffect(() => {
		dispatch({ type: HYDRATE_CART, payload: getStoredCart() });
		setHasHydratedCart(true);
	}, []);

	// Keep totals in sync with localStorage
	useEffect(() => {
		dispatch({ type: COUNT_CART_TOTALS });
		if (!hasHydratedCart) {
			return;
		}
		localStorage.setItem("cart", JSON.stringify(state.cart));
	}, [hasHydratedCart, state.cart]);

	// ------------------------------------
	// 2) Fetch Once on Mount
	// ------------------------------------
	useEffect(() => {
		const fetchData = async () => {
			if (state.websiteSetup) {
				dispatch({ type: SET_LOADING, payload: false });
				return;
			}
			try {
				// Turn on loading
				dispatch({ type: SET_LOADING, payload: true });

				// (A) Website setup
				const { getWebsiteSetup } = await import("./apiCore");
				const websiteData = await getWebsiteSetup();
				dispatch({ type: SET_WEBSITE_SETUP, payload: websiteData });

				// (B) Categories & Subcategories
				// const categoriesData = await gettingCategoriesAndSubcategories();
				// if (categoriesData?.error) {
				// 	console.log(categoriesData.error);
				// } else {
				// 	dispatch({
				// 		type: SET_CATEGORIES_SUBCATEGORIES,
				// 		payload: {
				// 			categories: categoriesData.categories || [],
				// 			subcategories: categoriesData.subcategories || [],
				// 		},
				// 	});
				// }

				// // (C) Featured Products => { featured:1, newArrivals:0, customDesigns:0, sortByRate:0, offers:0, records:5, skip=0 }
				// const featuredData = await gettingSpecificProducts(1, 0, 0, 0, 0, 6);
				// if (featuredData?.error) {
				// 	console.log(featuredData.error);
				// } else {
				// 	// Sort by date descending
				// 	const sortedFeatured = featuredData.sort(
				// 		(a, b) => new Date(b.createdAt) - new Date(a.createdAt)
				// 	);
				// 	dispatch({ type: SET_FEATURED_PRODUCTS, payload: sortedFeatured });
				// }

				// // (D) New Arrival Products => { featured=0, newArrivals=1, ... }
				// const newArrivalData = await gettingSpecificProducts(0, 1, 0, 0, 0, 6);
				// if (newArrivalData?.error) {
				// 	console.log(newArrivalData.error);
				// } else {
				// 	dispatch({
				// 		type: SET_NEW_ARRIVAL_PRODUCTS,
				// 		payload: newArrivalData,
				// 	});
				// }

				// // (E) Custom Design Products => { featured=0, newArrivals=0, customDesigns=1, ... }
				// const customDesignData = await gettingSpecificProducts(
				// 	0,
				// 	0,
				// 	1,
				// 	0,
				// 	0,
				// 	6
				// );
				// if (customDesignData?.error) {
				// 	console.log(customDesignData.error);
				// } else {
				// 	dispatch({
				// 		type: SET_CUSTOM_DESIGN_PRODUCTS,
				// 		payload: customDesignData,
				// 	});
				// }
			} catch (error) {
				console.error("Error fetching data in CartContext: ", error);
			} finally {
				// Turn off loading
				dispatch({ type: SET_LOADING, payload: false });
			}
		};

		fetchData();
	}, [state.websiteSetup]);

	// ------------------------------------
	// 3) Provide the Context
	// ------------------------------------
	const safeWebsiteSetup = useMemo(
		() => normalizeWebsiteSetup(state.websiteSetup),
		[state.websiteSetup]
	);

	const cartContextValue = useMemo(
		() => ({
			...state,
			websiteSetup: safeWebsiteSetup,
			addToCart,
			removeItem,
			toggleAmount,
			clearCart,
			openSidebar,
			closeSidebar,
			openSidebar2,
			closeSidebar2,
			openSideFilter,
			closeSideFilter,
			addShipmentFee,
			addShipmentDetails,
			changeColor,
			changeSize,
		}),
		[
			addShipmentDetails,
			addShipmentFee,
			addToCart,
			changeColor,
			changeSize,
			clearCart,
			closeSideFilter,
			closeSidebar,
			closeSidebar2,
			openSideFilter,
			openSidebar,
			openSidebar2,
			removeItem,
			safeWebsiteSetup,
			state,
			toggleAmount,
		]
	);

	return (
		<CartContext.Provider
			value={cartContextValue}
		>
			{children}
		</CartContext.Provider>
	);
};

// make sure use
export const useCartContext = () => {
	return useContext(CartContext);
};
