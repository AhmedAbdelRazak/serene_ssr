"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { GOOGLE_ANALYTICS_ID, FACEBOOK_PIXEL_ID } from "@/lib/config";
import { prepareTrackingQueues } from "@/lib/tracking-client";
import {
	canSendMarketing,
	isTrackingPagePath,
	subscribeTrackingConsent,
} from "@/lib/tracking-consent";
import RouteTracker from "./RouteTracker";
import TrackingPreferences from "./TrackingPreferences";

export default function AnalyticsScripts() {
	const pathname = usePathname();
	const search = useSearchParams()?.toString() || "";
	const [enabled, setEnabled] = useState({ analytics: false, marketing: false, ads: false });

	useEffect(() => {
		const update = () => {
			const { analytics, marketing } = prepareTrackingQueues();
			const ads = pathname === "/" && canSendMarketing();
			if (ads || window.adsbygoogle) {
				window.adsbygoogle = window.adsbygoogle || [];
				window.adsbygoogle.pauseAdRequests = ads ? 0 : 1;
			}
			setEnabled((previous) =>
				previous.analytics === analytics && previous.marketing === marketing &&
				previous.ads === ads ? previous : { analytics, marketing, ads }
			);
		};
		update();
		return subscribeTrackingConsent(update);
	}, [pathname, search]);

	if (!isTrackingPagePath(pathname)) return null;

	return (
		<>
			<TrackingPreferences />
			{enabled.analytics && (
				<Script
					id='serene-ga-script'
					src={"https://www.googletagmanager.com/gtag/js?id=" + GOOGLE_ANALYTICS_ID}
					strategy='afterInteractive'
				/>
			)}
			{enabled.marketing && (
				<Script
					id='serene-fb-pixel-script'
					src='https://connect.facebook.net/en_US/fbevents.js'
					strategy='afterInteractive'
				/>
			)}
			{enabled.ads && (
				<Script
					id='serene-adsense-script'
					src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6980713140793330'
					strategy='afterInteractive'
					crossOrigin='anonymous'
				/>
			)}
			<RouteTracker pathname={pathname} search={search} enabled={enabled} />
		</>
	);
}
