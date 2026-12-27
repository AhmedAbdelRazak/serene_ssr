import { trackAnalyticsEvent } from "../tracking-client";

function normalizeEventName(action = "") {
	return String(action || "event").trim().toLowerCase()
		.replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") || "event";
}

const ReactGA = {
	initialize() {},
	send(payload) {
		if (!payload || typeof payload !== "object" || payload.hitType === "pageview") return;
		trackAnalyticsEvent(normalizeEventName(payload.event || payload.action), payload);
	},
	event(payload) {
		if (!payload || typeof payload !== "object") return;
		trackAnalyticsEvent(normalizeEventName(payload.action || payload.event), {
			event_category: payload.category,
			event_label: payload.label,
			value: payload.value,
		});
	},
};

export default ReactGA;
