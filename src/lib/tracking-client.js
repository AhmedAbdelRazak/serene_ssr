"use client";

import { GOOGLE_ANALYTICS_ID, FACEBOOK_PIXEL_ID } from "./config";
import {
	canSendAnalytics,
	canSendMarketing,
	canMeasureGoogleAds,
	getGooglePageContext,
} from "./tracking-consent";

function googleConsent(analytics, measureAds = false) {
	return {
		analytics_storage: analytics ? "granted" : "denied",
		ad_storage: measureAds ? "granted" : "denied",
		ad_user_data: measureAds ? "granted" : "denied",
		ad_personalization: "denied",
	};
}

function queueGoogleCommand() {
	window.dataLayer.push(arguments);
}

export function configureGoogleAnalytics(measurementId, analytics) {
	if (!measurementId || typeof window === "undefined") return;
	const measureAds = analytics && canMeasureGoogleAds();
	window["ga-disable-" + measurementId] = !analytics;
	if (!analytics && window.__sereneGaMeasurementId !== measurementId) return;

	if (window.__sereneGaMeasurementId !== measurementId) {
		window.dataLayer = window.dataLayer || [];
		window.gtag = function gtag(command, ...args) {
			if (command === "event") {
				if (!canSendAnalytics()) return;
				queueGoogleCommand(command, args[0], {
					...args[1],
					...getGooglePageContext(),
				});
				return;
			}
			queueGoogleCommand(command, ...args);
		};
		window.gtag("consent", "default", googleConsent(false));
		window.gtag("consent", "update", googleConsent(analytics, measureAds));
		window.gtag("js", new Date());
		window.gtag("config", measurementId, {
			send_page_view: false,
			allow_google_signals: false,
			allow_ad_personalization_signals: false,
			...getGooglePageContext(),
		});
		window.__sereneGaMeasurementId = measurementId;
		window.__sereneGaAllowed = analytics;
		window.__sereneGaAdsAllowed = measureAds;
		return;
	}

	if (window.__sereneGaAllowed !== analytics || window.__sereneGaAdsAllowed !== measureAds) {
		window.gtag("consent", "update", googleConsent(analytics, measureAds));
		window.__sereneGaAllowed = analytics;
		window.__sereneGaAdsAllowed = measureAds;
	}
}

export function configureMetaPixel(pixelId, marketing) {
	if (!pixelId || typeof window === "undefined") return;
	if (!marketing && window.__sereneFbPixelId !== pixelId) return;

	if (window.__sereneFbPixelId !== pixelId) {
		const fbq = function fbq(command) {
			if (/^track/.test(command) && !canSendMarketing()) return;
			if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
			else fbq.queue.push(arguments);
		};
		fbq.push = fbq;
		fbq.loaded = true;
		fbq.version = "2.0";
		fbq.queue = [];
		window.fbq = fbq;
		window._fbq = fbq;
		fbq("consent", "grant");
		fbq("set", "autoConfig", false, pixelId);
		fbq("init", pixelId);
		window.__sereneFbPixelId = pixelId;
		window.__sereneFbAllowed = marketing;
		return;
	}

	if (window.__sereneFbAllowed !== marketing) {
		window.fbq("consent", marketing ? "grant" : "revoke");
		window.__sereneFbAllowed = marketing;
	}
}

export function prepareTrackingQueues() {
	const analytics = Boolean(GOOGLE_ANALYTICS_ID && canSendAnalytics());
	const marketing = Boolean(FACEBOOK_PIXEL_ID && canSendMarketing());
	configureGoogleAnalytics(GOOGLE_ANALYTICS_ID, analytics);
	configureMetaPixel(FACEBOOK_PIXEL_ID, marketing);
	return { analytics, marketing };
}

export function trackAnalyticsEvent(eventName, params = {}) {
	if (!prepareTrackingQueues().analytics) return false;
	window.gtag("event", eventName, params);
	return true;
}

export function trackMarketingEvent(eventName, params = {}, options = {}, custom = false) {
	if (!prepareTrackingQueues().marketing) return false;
	window.fbq(custom ? "trackCustom" : "track", eventName, params, options);
	return true;
}

export function trackPageView({ analytics = true, marketing = true } = {}) {
	return {
		analytics: analytics && trackAnalyticsEvent("page_view"),
		marketing: marketing && trackMarketingEvent("PageView"),
	};
}
