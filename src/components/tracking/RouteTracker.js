"use client";

import { useEffect, useRef } from "react";
import { trackPageView } from "@/lib/tracking-client";

export default function RouteTracker({ pathname, search, enabled }) {
	const previous = useRef({ key: "", analytics: false, marketing: false });

	useEffect(() => {
		const key = pathname;
		if (previous.current.key !== key) {
			previous.current = { key, analytics: false, marketing: false };
		}
		const tracked = trackPageView({
			analytics: enabled.analytics && !previous.current.analytics,
			marketing: enabled.marketing && !previous.current.marketing,
		});
		previous.current.analytics ||= tracked.analytics;
		previous.current.marketing ||= tracked.marketing;
	}, [pathname, search, enabled]);

	return null;
}
