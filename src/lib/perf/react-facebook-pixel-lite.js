import { trackMarketingEvent } from "../tracking-client";

const ReactPixel = {
	init() {},
	pageView() {},
	track(eventName, data, options) {
		if (eventName) trackMarketingEvent(eventName, data, options);
	},
	trackCustom(eventName, data, options) {
		if (eventName) trackMarketingEvent(eventName, data, options, true);
	},
};

export default ReactPixel;
