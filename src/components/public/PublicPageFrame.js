"use client";

import { Suspense, useMemo } from "react";
import { Route } from "react-router-dom";
import { CartProvider } from "@/legacy_frontend/cart_context";
import { LegacyRouteBootstrapProvider } from "@/legacy_frontend/bootstrap/LegacyRouteBootstrapContext";
import PublicRouterBridge from "./PublicRouterBridge";
import PublicStorefrontShell from "./PublicStorefrontShell";

export default function PublicPageFrame({
	routePath,
	routeExact = true,
	staticRoute = false,
	initialRouteData = null,
	children,
}) {
	const bootstrapData = useMemo(
		() =>
			initialRouteData
				? { disableLegacySeo: true, ...initialRouteData }
				: { disableLegacySeo: true },
		[initialRouteData]
	);

	return (
		<LegacyRouteBootstrapProvider initialRouteData={bootstrapData}>
			<CartProvider>
				<Suspense fallback={null}>
					<PublicRouterBridge staticPath={staticRoute ? routePath : undefined}>
						<PublicStorefrontShell>
							<Route path={routePath} exact={routeExact}>
								{children}
							</Route>
						</PublicStorefrontShell>
					</PublicRouterBridge>
				</Suspense>
			</CartProvider>
		</LegacyRouteBootstrapProvider>
	);
}
