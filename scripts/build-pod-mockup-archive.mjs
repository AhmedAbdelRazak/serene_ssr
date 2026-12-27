import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import sharp from "sharp";
import { POD_OCCASIONS } from "../src/lib/pod-occasions.js";
import { buildPodArtworkDocument, getPodArtworkFontSize, POD_DESIGN_STYLES } from "../src/lib/pod-artwork.mjs";
import { getPodCandlePrintPlacement } from "../src/lib/pod-candle-label.mjs";
import { formatPodGiftMessage } from "../src/lib/pod-occasion-messages.mjs";
import {
	DEFAULT_POD_MUG_CAMERA,
	getPodArtworkPlacement,
	getPodEditorSurfaceConfig,
	getPodMugMockupConfig,
	getPodProductKindForDefaultDesign,
	resolvePrintifySafeBounds,
	tunePodVisualPrintAreaFrame,
} from "../src/lib/pod-artwork-placement.mjs";
import { CANDLE_PRINT_FRAME, isLumientLabelCandle, projectPodCandleLabel } from "./project-pod-candle-label.mjs";

const WIDTH = 1200;
const HEIGHT = 1050;
const archiveStyles = POD_DESIGN_STYLES.map(({ id }) => id);
const occasionKey = (occasion) => occasion.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-");
const hash = (value) => createHash("sha256").update(value).digest("hex").slice(0, 18);
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

function getProductPhoto(product, variant, kind) {
	const images = product.printifyProductDetails.images.filter(({ src, variant_ids }) => {
		if (!variant_ids.some((id) => String(id) === String(variant.id))) return false;
		const url = new URL(src);
		return url.protocol === "https:" && url.hostname === "images-api.printify.com";
	});
	const camera = kind === "mug" ? DEFAULT_POD_MUG_CAMERA : "front";
	return images.find(({ src }) => new URL(src).searchParams.get("camera_label") === camera)?.src ||
		(kind === "mug" ? "" : images.find(({ position }) => position === "front")?.src);
}

async function createPhotoGroups(products, photos, version) {
	const index = {};
	const groups = new Map();
	for (const product of products) {
		const details = product.printifyProductDetails;
		const kind = getPodProductKindForDefaultDesign(product);
		const variants = details.variants.filter((variant) => variant.is_enabled !== false);
		const preferred = variants.find((variant) => variant.is_default && variant.is_available !== false) || variants[0];
		const colorValues = details.options.find((option) => /color/i.test(option.type || option.name))?.values || [];
		const defaultVariant = String(preferred.id);
		const photoGroups = {};
		for (const variant of variants) {
			const photo = getProductPhoto(product, variant, kind);
			if (!photo) throw new Error(`Missing the selected Printify camera for ${product._id}/${variant.id}`);
			const color = colorValues.find(({ id }) => variant.options.includes(id));
			const surfaceColor = color?.colors?.[0] || color?.title ||
				(kind === "mug" && /black/i.test(product.productName) ? "#181818" : "#faf7f0");
			// Scent is not visible in this front view. Share the file only after verifying identical photos.
			const photoIdentity = isLumientLabelCandle(product) ? hash(await downloadPrintifyPhoto(photo, photos)) : photo;
			const group = hash(`${product._id}|${photoIdentity}|${surfaceColor}`);
			photoGroups[variant.id] = group;
			if (!groups.has(group)) groups.set(group, { product, kind, photo, surfaceColor });
		}
		const defaultsGroup = photoGroups[defaultVariant];
		index[product._id] = {
			defaultVariant,
			variants: photoGroups,
			occasions: POD_OCCASIONS.map(occasionKey),
			styles: archiveStyles,
			defaultGroup: defaultsGroup,
			...(version ? { version } : {}),
		};
	}
	return { index, groups };
}

async function downloadPrintifyPhoto(src, workDirectory) {
	const file = join(workDirectory, hash(src) + ".png");
	try {
		return await readFile(file);
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
	}
	const response = await fetch(src, { signal: AbortSignal.timeout(20000), redirect: "error" });
	if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) {
		throw new Error(`Printify photo did not return an image (${response.status}): ${src}`);
	}
	const source = Buffer.from(await response.arrayBuffer());
	const photo = await sharp(source, { limitInputPixels: 30_000_000 })
		.rotate().resize(WIDTH, HEIGHT, { fit: "cover" }).flatten({ background: "white" }).png().toBuffer();
	await writeFile(file, photo);
	return photo;
}

async function startRenderer(executable, profile) {
	const chrome = spawn(executable, [
		"--headless=new", "--disable-gpu", "--no-first-run", "--disable-background-networking",
		"--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank",
	], { stdio: "ignore", windowsHide: true });
	let port;
	for (let attempts = 0; !port && attempts < 120; attempts += 1) {
		const value = await readFile(join(profile, "DevToolsActivePort"), "utf8").catch(() => "");
		port = Number(value.split("\n")[0]);
		if (!port) await pause(100);
	}
	if (!port) {
		chrome.kill();
		throw new Error("Headless Chrome failed to start.");
	}
	const version = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
	const socket = new WebSocket(version.find((target) => target.type === "page").webSocketDebuggerUrl);
	await new Promise((done, fail) => {
		socket.addEventListener("open", done, { once: true });
		socket.addEventListener("error", fail, { once: true });
	});
	let nextId = 0;
	const pending = new Map();
	socket.addEventListener("message", ({ data }) => {
		const { id, result, error } = JSON.parse(data);
		const call = pending.get(id);
		if (!call) return;
		pending.delete(id);
		if (error) call.reject(new Error(error.message));
		else call.resolve(result);
	});
	function send(method, params = {}) {
		const id = ++nextId;
		return new Promise((resolveCall, rejectCall) => {
			pending.set(id, { resolve: resolveCall, reject: rejectCall });
			socket.send(JSON.stringify({ id, method, params }));
		});
	}
	await send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
	return {
		async render(html, width, height) {
			await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
			const { exceptionDetails } = await send("Runtime.evaluate", {
				expression: `document.open(); document.write(${JSON.stringify(html)}); document.close(); document.fonts.ready`,
				awaitPromise: true,
			});
			if (exceptionDetails) throw new Error(exceptionDetails.text);
			const { data } = await send("Page.captureScreenshot", { format: "png", fromSurface: true });
			return Buffer.from(data, "base64");
		},
		close() {
			socket.close();
			chrome.kill();
		},
	};
}

function getEditorPlacement(product, kind) {
	const config = getPodEditorSurfaceConfig(product, "front");
	const frame = tunePodVisualPrintAreaFrame(config, product, "front");
	const editorWidth = WIDTH * parseFloat(frame.width) / 100;
	const editorHeight = HEIGHT * parseFloat(frame.height) / 100;
	const bounds = resolvePrintifySafeBounds(editorWidth, editorHeight, config.clampInset);
	const box = getPodArtworkPlacement(kind, bounds, "front");
	return { frame, editorWidth, editorHeight, box };
}

function getPhotoArtworkBox(product, kind) {
	const { frame, box } = getEditorPlacement(product, kind);
	return {
		left: Math.round(WIDTH * parseFloat(frame.left) / 100 + box.x),
		top: Math.round(HEIGHT * parseFloat(frame.top) / 100 + box.y),
		width: Math.round(box.width),
		height: Math.round(box.height),
	};
}

async function projectArtworkOnMug(artwork) {
	const { data, info: { width, height } } = await sharp(artwork).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	const output = Buffer.alloc(data.length);
	const halfAngle = 0.79;
	const horizontalRange = Math.sin(halfAngle);
	for (let x = 0; x < width; x += 1) {
		const position = 2 * x / (width - 1) - 1;
		const wrap = Math.asin(position * horizontalRange) / halfAngle;
		const sourceX = Math.round((wrap + 1) * (width - 1) / 2);
		const curve = Math.round(height * 0.034 * position ** 2);
		for (let y = 0; y < height - curve; y += 1) {
			const from = ((y + curve) * width + sourceX) * 4;
			const to = (y * width + x) * 4;
			data.copy(output, to, from, from + 4);
		}
	}
	return sharp(output, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

async function loadFonts() {
	const fonts = [
		["Oleo Script", "700", "oleo-script-v15-latin-700.woff2"],
		["Montserrat", "400 700", "montserrat-v31-latin.woff2"],
	];
	return (await Promise.all(fonts.map(async ([family, weight, file]) => {
		const source = await readFile(new URL(`../public/fonts/${file}`, import.meta.url));
		return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${source.toString("base64")}) format('woff2');}`;
	}))).join("\n");
}

async function writeCatalogJpegs(directory, groupIds) {
	const groups = (await readdir(directory, { withFileTypes: true }))
		.filter((entry) => entry.isDirectory() && /^[0-9a-f]{18}$/.test(entry.name) && (!groupIds || groupIds.has(entry.name)));
	let count = 0;
	for (const { name } of groups) {
		const group = join(directory, name);
		const files = (await readdir(group)).filter((file) => file.endsWith(".webp"));
		for (let offset = 0; offset < files.length; offset += 4) {
			await Promise.all(files.slice(offset, offset + 4).map((file) => sharp(join(group, file))
				.resize(WIDTH, WIDTH, { fit: "contain", background: "white" })
				.jpeg({ quality: 91, mozjpeg: true }).toFile(join(group, file.replace(/\.webp$/, ".jpg")))));
		}
		count += files.length;
	}
	if (!count) throw new Error("No archived store images to prepare for product feeds.");
	process.stdout.write(`Prepared ${count} square catalog JPEGs.\n`);
}

function getProviderArtworkFrame(product, kind, frame, editorWidth, editorHeight, box) {
	// Bags and pillows project the editor's visible panel into a larger production frame.
	const blueprintId = Number(product.printifyProductDetails.blueprint_id);
	const projection = kind === "mug"
		? getPodMugMockupConfig().projection
		: kind === "pillow"
		? { x: 0.25, y: 0.5, scale: 0.56 }
		: kind === "bag"
			? { x: 0.5, y: blueprintId === 326 ? 0.272 : 0.31, scale: blueprintId === 326 ? 1.05 : 0.99 }
			: null;
	const panelWidth = projection?.scale || 1;
	const panelHeight = projection ? panelWidth * (frame.width / frame.height) / (editorWidth / editorHeight) : 1;
	const artworkWidth = frame.width * Math.max(0.18, Math.min(2.6, panelWidth * box.width / editorWidth));
	return {
		centerX: (projection?.x ?? 0.5) + ((box.x + box.width / 2) / editorWidth - 0.5) * panelWidth,
		centerY: (projection?.y ?? 0.5) + ((box.y + box.height / 2) / editorHeight - 0.5) * panelHeight,
		designWidth: artworkWidth,
		designHeight: artworkWidth * box.height / box.width,
	};
}

function getProviderArtworkOptions(product, kind, frame, messageOptions) {
	const { editorWidth, editorHeight, box } = getEditorPlacement(product, kind);
	const compact = box.width / box.height > 2.7;
	const placement = getProviderArtworkFrame(product, kind, frame, editorWidth, editorHeight, box);
	const options = { ...messageOptions, width: frame.width, height: frame.height, ...placement, compact };
	if (!isLumientLabelCandle(product)) return options;
	const { x: centerX, y: centerY, scale } = getPodCandlePrintPlacement({ x: placement.centerX, y: placement.centerY });
	return {
		...options,
		centerX,
		centerY,
		designWidth: placement.designWidth * scale,
		designHeight: placement.designHeight * scale,
		candleLabel: "print",
		fontSize: scale * (frame.width / editorWidth) * getPodArtworkFontSize({
			...messageOptions, width: box.width, height: box.height, compact,
		}),
	};
}

async function writeProviderArtwork(renderer, productData, planFile, framesFile, fontCss) {
	const plan = JSON.parse(await readFile(planFile, "utf8"));
	const frames = JSON.parse(await readFile(framesFile, "utf8"));
	if (String(frames.shopId) !== String(plan.shopId)) throw new Error("Plan and frame shop mismatch.");
	for (const job of plan.jobs) {
		const { productId, sourceProductId, variantId, occasion: occasionSlug, designStyle: style, position } = job;
		if (position !== "front") throw new Error("This artwork generator only prepares the front print placement.");
		if (basename(job.artwork) !== job.artwork || !job.artwork.endsWith(".png")) throw new Error("Expected a PNG filename in the plan directory.");
		const product = productData.find(({ _id }) => _id === productId);
		const source = product?.printifyProductDetails;
		const frame = frames.products.find((item) => item.productId === productId && String(item.variantId) === String(variantId) && item.position === position);
		const occasion = POD_OCCASIONS.find((entry) => occasionKey(entry) === occasionSlug);
		if (!frame || frame.sourceProductId !== sourceProductId || source?.id !== sourceProductId || !occasion) {
			throw new Error(`Unverified placeholder or occasion for ${productId}/${variantId}.`);
		}
		const kind = getPodProductKindForDefaultDesign(product);
		const variants = source.variants.find(({ id }) => String(id) === String(variantId));
		const colorValues = source.options.find((option) => /color/i.test(option.type || option.name))?.values || [];
		const color = colorValues.find(({ id }) => variants.options.includes(id));
		const surfaceColor = color?.colors?.[0] || color?.title ||
			(kind === "mug" && /black/i.test(product.productName) ? "#181818" : "#faf7f0");
		const html = buildPodArtworkDocument(getProviderArtworkOptions(product, kind, frame, {
			message: formatPodGiftMessage(occasion), occasion, style, surfaceColor, fontCss,
		}));
		const png = await renderer.render(html, frame.width, frame.height);
		if (png.length > 4_800_000) throw new Error(`PNG for ${productId}/${variantId} is too large.`);
		await writeFile(join(dirname(planFile), job.artwork), png, { flag: "wx" });
		process.stdout.write(`Prepared ${job.artwork} with transparent ${frame.width} x ${frame.height} artwork.\n`);
	}
}

async function renderArchiveOverlay(renderer, base, product, kind, messageOptions) {
	if (isLumientLabelCandle(product)) {
		const { width, height } = CANDLE_PRINT_FRAME;
		const html = buildPodArtworkDocument(getProviderArtworkOptions(product, kind, CANDLE_PRINT_FRAME, messageOptions));
		const flatLabel = await renderer.render(html, width, height);
		return projectPodCandleLabel(base, flatLabel);
	}
	const { left, top, width, height } = getPhotoArtworkBox(product, kind);
	const html = buildPodArtworkDocument({ ...messageOptions, width, height, designWidth: width, designHeight: height });
	const rendered = await renderer.render(html, width, height);
	return { input: kind === "mug" ? await projectArtworkOnMug(rendered) : rendered, left, top };
}

async function main() {
	const [catalogFile, outputRoot, indexFile, chromePath, ...options] = process.argv.slice(2);
	if (!catalogFile || !outputRoot || !indexFile || !chromePath) {
		throw new Error("Usage: node scripts/build-pod-mockup-archive.mjs <catalog.json> <output folder> <index.json> <chrome executable> [--sample] [--blueprints id,id --archive-version vN]");
	}
	const sample = options.includes("--sample");
	const blueprintOption = options.indexOf("--blueprints");
	const blueprints = blueprintOption < 0 ? null : new Set(options[blueprintOption + 1]?.split(","));
	const versionOption = options.indexOf("--archive-version");
	const version = versionOption < 0 ? "" : options[versionOption + 1];
	if (versionOption >= 0 && !/^v[1-9]\d*$/.test(version || "")) throw new Error("Expected an archive version like v5.");
	const directory = resolve(outputRoot);
	if (options.includes("--catalog-jpeg")) {
		await writeCatalogJpegs(directory);
		return;
	}
	const productData = JSON.parse(await readFile(catalogFile, "utf8"));
	const profile = await mkdtemp(join(tmpdir(), "serene-mockup-renderer-"));
	const fontCss = await loadFonts();
	const photos = join(directory, "..", ".printify-source-photos");
	await mkdir(photos, { recursive: true });
	const renderer = await startRenderer(chromePath, profile);
	const completedGroups = new Set();
	let count = 0;
	try {
		const planIndex = options.indexOf("--provider-plan");
		const framesIndex = options.indexOf("--provider-frames");
		if (planIndex >= 0) {
			if (framesIndex < 0) throw new Error("A verified --provider-frames file is required.");
			await writeProviderArtwork(renderer, productData, options[planIndex + 1], options[framesIndex + 1], fontCss);
			return;
		}
		const products = blueprints ? productData.filter((product) => blueprints.has(String(product.printifyProductDetails.blueprint_id))) : productData;
		if (!products.length) throw new Error("No matching POD products in the catalog.");
		const { index, groups } = await createPhotoGroups(products, photos, version);
		for (const [groupId, { product, kind, photo, surfaceColor }] of groups) {
			if (sample && index[product._id].defaultGroup !== groupId) continue;
			const base = await downloadPrintifyPhoto(photo, photos);
			const destination = join(directory, groupId);
			await mkdir(destination, { recursive: true });
			for (const occasion of sample ? ["Christmas", "Baby Shower", "Anniversary"] : POD_OCCASIONS) {
				for (const style of archiveStyles) {
					const overlay = await renderArchiveOverlay(renderer, base, product, kind, {
						message: formatPodGiftMessage(occasion), occasion, style, surfaceColor,
						fontCss,
					});
					await sharp(base).composite([overlay]).webp({ quality: 88 })
						.toFile(join(destination, `${occasionKey(occasion)}-${style}.webp`));
					count += 1;
				}
			}
			process.stdout.write(`${count} images, including ${product.productName} (${groupId})\n`);
			completedGroups.add(groupId);
		}
		if (!sample) await writeCatalogJpegs(directory, completedGroups);
		if (!sample && (!blueprints || version)) {
			await mkdir(dirname(indexFile), { recursive: true });
			await writeFile(indexFile, JSON.stringify(index, null, "\t") + "\n");
		}
	} finally {
		renderer.close();
		if (dirname(resolve(profile)) === resolve(tmpdir()) && basename(profile).startsWith("serene-mockup-renderer-")) {
			await rm(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 }).catch(() => {});
		}
	}
}

main().catch((error) => {
	process.stderr.write(`${error.message}\n`);
	process.exitCode = 1;
});
