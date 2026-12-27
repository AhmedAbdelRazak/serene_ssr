import { useEffect, useRef } from "react";
import { buildCommerceItem } from "./commerce-item";
import { trackCommerceEvent } from "./commerce-tracking";
import { prepareTrackingQueues } from "./tracking-client";
import { subscribeTrackingConsent } from "./tracking-consent";

export function useCommerceItemView(item) {
	const lastView = useRef({});
	useEffect(() => {
		if (!item?.item_id) return;
		if (lastView.current.itemId !== item.item_id) {
			lastView.current = { itemId: item.item_id, analytics: false, marketing: false };
		}
		const onView = () => {
			const view = lastView.current;
			const ready = prepareTrackingQueues();
			const channels = {
				analytics: ready.analytics && !view.analytics,
				marketing: ready.marketing && !view.marketing,
			};
			if (!channels.analytics && !channels.marketing) return;
			if (trackCommerceEvent({ name: "view_item", channels, items: [item], value: item.price })) {
				view.analytics ||= channels.analytics;
				view.marketing ||= channels.marketing;
			}
		};
		onView();
		return subscribeTrackingConsent(onView);
	}, [item]);
}

export function useCommerceItemList(products, listId, listName, occasion) {
	const listRef = useRef(null);
	const lastList = useRef("");
	useEffect(() => {
		if (!products?.length || !listRef.current) return;
		const onView = () => {
			if (!prepareTrackingQueues().analytics) return;
			const items = products.map((product, index) => {
				const item = buildCommerceItem(product, { occasion });
				return item ? { ...item, index, item_list_id: listId, item_list_name: listName } : null;
			}).filter(Boolean);
			const identity = items.map(({ item_id }) => item_id).join(",");
			if (!identity || lastList.current === identity) return;
			if (trackCommerceEvent({
				name: "view_item_list", channels: { analytics: true, marketing: false },
				items, item_list_id: listId, item_list_name: listName,
			})) {
				lastList.current = identity;
			}
		};
		if (typeof IntersectionObserver === "undefined") {
			onView();
			return subscribeTrackingConsent(onView);
		}
		let visible = false;
		const observer = new IntersectionObserver((entries) => {
			visible = entries.some((entry) => entry.isIntersecting);
			if (visible) onView();
		});
		observer.observe(listRef.current);
		const unsubscribe = subscribeTrackingConsent(() => {
			if (visible) onView();
		});
		return () => {
			observer.disconnect();
			unsubscribe();
		};
	}, [products, listId, listName, occasion]);
	return listRef;
}

export function trackCommerceItemSelection(product, listId, listName, { occasion, index } = {}) {
	const item = buildCommerceItem(product, { occasion });
	if (!item) return;
	void trackCommerceEvent({
		name: "select_item",
		items: [{ ...item, index, item_list_id: listId, item_list_name: listName }],
		item_list_id: listId,
		item_list_name: listName,
	});
}
