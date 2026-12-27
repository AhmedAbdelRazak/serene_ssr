"use client";

import PublicPageFrame from "@/components/public/PublicPageFrame";
import PrivacyPolicy from "@/legacy_frontend/pages/PrivacyPolicy";

export default function PrivacyRouteClient({ initialRouteData = null }) {
	return (
		<PublicPageFrame
			routePath='/privacy-policy-terms-conditions'
			staticRoute
			initialRouteData={initialRouteData}
		>
			<PrivacyPolicy />
		</PublicPageFrame>
	);
}
