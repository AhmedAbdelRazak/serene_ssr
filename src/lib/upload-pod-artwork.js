const SUPPORTED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

export async function uploadPodArtwork(source) {
	let image = source;
	if (typeof source === "string" && /^data:image\/(?:png|jpeg|webp);base64,/i.test(source)) {
		image = await (await fetch(source)).blob();
	}
	if (!(image instanceof Blob) || !image.size || !SUPPORTED_TYPES.has(image.type)) {
		throw new Error("Choose a PNG, JPEG, or WebP image.");
	}
	if (image.size > MAX_UPLOAD_BYTES) {
		throw new Error("Choose an image under 12 MB.");
	}

	const response = await fetch("/api/pod/artwork", {
		method: "POST",
		headers: { "Content-Type": image.type },
		body: image,
		credentials: "same-origin",
		redirect: "error",
	});
	const result = await response.json().catch(() => null);
	if (!response.ok || !result?.public_id || !result?.url) {
		throw new Error(result?.error || "Your image couldn't be uploaded. Please try again.");
	}
	return result;
}
