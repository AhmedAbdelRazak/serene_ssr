import sharp from "sharp";

export const CANDLE_PRINT_FRAME = { width: 900, height: 600 };

export function isLumientLabelCandle(product) {
	const { blueprint_id: blueprintId, print_provider_id: providerId } = product.printifyProductDetails;
	return Number(blueprintId) === 1048 && Number(providerId) === 219;
}

function assertCandleArtworkFits(label, { width, height }) {
	const insetX = Math.ceil(width * 0.035);
	const insetY = Math.ceil(height * 0.035);
	let hasArtwork = false;
	for (let y = 0; y < height; y += 1) {
		for (let x = 0; x < width; x += 1) {
			// The translucent stripe substrate stays below this alpha threshold.
			if (label[(y * width + x) * 4 + 3] < 128) continue;
			if (x < insetX || x >= width - insetX || y < insetY || y >= height - insetY) {
				throw new Error("Candle artwork exceeds the safe inset on the flat print label.");
			}
			hasArtwork = true;
		}
	}
	if (!hasArtwork) throw new Error("The candle print label is missing its occasion artwork.");
}

export async function projectPodCandleLabel(photo, artwork) {
	const { data: base, info: { width, height } } = await sharp(photo).removeAlpha().toColourspace("srgb").raw()
		.toBuffer({ resolveWithObject: true });
	const { data: label, info: source } = await sharp(artwork).toColourspace("srgb").ensureAlpha().raw()
		.toBuffer({ resolveWithObject: true });
	if (width !== 1200 || ![1050, 1200].includes(height) || source.width !== CANDLE_PRINT_FRAME.width || source.height !== CANDLE_PRINT_FRAME.height) {
		throw new Error("The candle mockup requires the calibrated 1200-pixel front photo and 900 × 600 artwork.");
	}
	assertCandleArtworkFits(label, source);

	const cropTop = (1200 - height) / 2;
	const left = 346;
	const top = 490 - cropTop;
	const labelWidth = 508;
	const labelHeight = 446;
	const projected = Buffer.alloc(labelWidth * labelHeight * 4);
	const halfAngle = 1.28;
	const horizontalExtent = Math.sin(halfAngle);

	for (let row = 0; row < labelHeight; row += 1) {
		const imageY = row + top;
		const paintY = imageY + cropTop;
		for (let column = 0; column < labelWidth; column += 1) {
			const imageX = column + left;
			const offsetX = imageX - 599.5;
			let v = Math.min(1, Math.max(0, (paintY - 514) / 419));
			let angle = 0;
			let upper = 0;
			let lower = 0;
			// Account for the few pixels of taper from lid to base.
			for (let pass = 0; pass < 2; pass += 1) {
				angle = Math.asin(Math.min(1, Math.max(-1, offsetX / (263 - 6 * v))));
				const curve = 1 - Math.cos(angle);
				upper = 514 - 30 * curve;
				lower = 933 - 63 * curve;
				v = Math.min(1, Math.max(0, (paintY - upper) / (lower - upper)));
			}
			const radius = 263 - 6 * v;
			const edgeDistance = Math.min(radius * horizontalExtent - Math.abs(offsetX), paintY - upper, lower - paintY);
			if (edgeDistance < -0.5) continue;

			const u = Math.min(1, Math.max(0, 0.5 + angle / (2 * halfAngle)));
			const x = Math.round(u * (source.width - 1));
			const y = Math.round(v * (source.height - 1));
			const printPixel = (y * source.width + x) * 4;
			const projectionPixel = (row * labelWidth + column) * 4;
			const photoPixel = (imageY * width + imageX) * 3;
			// Keep the provider photo's soft shading on the adhesive paper.
			const lighting = Math.min(1.035, (base[photoPixel] + base[photoPixel + 1] + base[photoPixel + 2]) / (3 * 239));
			for (let channel = 0; channel < 3; channel += 1) {
				projected[projectionPixel + channel] = Math.min(255, Math.round(label[printPixel + channel] * lighting));
			}
			projected[projectionPixel + 3] = Math.round(label[printPixel + 3] * Math.min(1, edgeDistance + 0.5));
		}
	}
	const input = await sharp(projected, { raw: { width: labelWidth, height: labelHeight, channels: 4 } }).png().toBuffer();
	return { input, left, top };
}
