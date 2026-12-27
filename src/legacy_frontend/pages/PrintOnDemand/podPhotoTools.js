async function canvasFromImage(source, maxEdge) {
	const isBlob = source instanceof Blob;
	const url = isBlob ? URL.createObjectURL(source) : source;
	const image = new Image();
	image.crossOrigin = "anonymous";
	try {
		image.src = url;
		await image.decode();
		const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
		const canvas = document.createElement("canvas");
		canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
		canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
		const context = canvas.getContext("2d", { willReadFrequently: true });
		context.drawImage(image, 0, 0, canvas.width, canvas.height);
		return { canvas, context };
	} finally {
		if (isBlob) URL.revokeObjectURL(url);
	}
}

function canvasBlob(canvas, type) {
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) => blob ? resolve(blob) : reject(new Error("This image could not be converted.")),
			type,
			0.92
		);
	});
}

export async function resizePodPhoto(source, maxEdge = 2400) {
	const { canvas } = await canvasFromImage(source, maxEdge);
	return canvasBlob(canvas, source.type === "image/jpeg" ? "image/jpeg" : "image/png");
}

export async function removePodPhotoBackground(source) {
	const { canvas, context } = await canvasFromImage(source, 2000);
	const { width, height } = canvas;
	const image = context.getImageData(0, 0, width, height);
	const pixels = image.data;
	const total = width * height;
	const corners = [0, width - 1, total - width, total - 1];
	const [red, green, blue] = [0, 1, 2].map(
		(channel) => corners.reduce((sum, index) => sum + pixels[index * 4 + channel], 0) / corners.length
	);
	const isBackground = (index) => {
		const offset = index * 4;
		const dr = pixels[offset] - red;
		const dg = pixels[offset + 1] - green;
		const db = pixels[offset + 2] - blue;
		return dr * dr + dg * dg + db * db <= 52 * 52;
	};
	if (corners.some((index) => pixels[index * 4 + 3] < 248 || !isBackground(index))) {
		throw new Error("Use a photo with a plain, even background for this tool.");
	}

	// Clear only matching pixels connected to the outside of the image.
	const queue = new Uint32Array(total);
	let head = 0;
	let tail = 0;
	const enqueue = (index) => {
		const alpha = index * 4 + 3;
		if (pixels[alpha] === 0 || !isBackground(index)) return;
		pixels[alpha] = 0;
		queue[tail++] = index;
	};
	for (let x = 0; x < width; x++) {
		enqueue(x);
		enqueue(total - width + x);
	}
	for (let y = 1; y < height - 1; y++) {
		enqueue(y * width);
		enqueue(y * width + width - 1);
	}
	while (head < tail) {
		const index = queue[head++];
		if (index % width > 0) enqueue(index - 1);
		if (index % width < width - 1) enqueue(index + 1);
		if (index >= width) enqueue(index - width);
		if (index < total - width) enqueue(index + width);
	}
	if (tail === 0 || tail >= total * 0.96) {
		throw new Error("The background could not be separated without losing the artwork.");
	}
	context.putImageData(image, 0, 0);
	return canvasBlob(canvas, "image/png");
}
