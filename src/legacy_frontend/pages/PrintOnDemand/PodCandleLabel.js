import { useId } from "react";
import { getPodCandleLabelGraphic } from "@/lib/pod-candle-label.mjs";

const graphic = getPodCandleLabelGraphic("mockup");

export default function PodCandleLabel() {
	const labelId = useId();
	return (
		<svg
			aria-hidden='true'
			data-candle-label=''
			viewBox={`0 0 ${graphic.size} ${graphic.size}`}
			preserveAspectRatio='none'
			style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
		>
			<defs>
				<clipPath id={labelId}>
					<path d={graphic.outline} />
				</clipPath>
			</defs>
			<path d={graphic.outline} fill={graphic.base} fillOpacity={graphic.baseOpacity} />
			<g clipPath={`url(#${labelId})`} fill={graphic.stripeColor}>
				{graphic.stripes.map(({ x, width, opacity }) => (
					<rect key={x} x={x} width={width} height={graphic.size} fillOpacity={opacity} />
				))}
			</g>
		</svg>
	);
}
