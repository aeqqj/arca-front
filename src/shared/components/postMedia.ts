import githubIcon from "/github.svg";
import { api, apiUrl } from "../../core/api/api.ts";
import { FILE } from "../../core/api/endpoints.ts";
import { isImageFileName } from "../../features/post/post-contract.ts";
import { extractYoutubeId } from "./link.ts";
import { openImageLightbox } from "./imageLightbox.ts";
import {
	animateSpring,
	SPRING_PRESETS,
	type SpringHandle,
} from "../utils/spring.ts";

export function parseHttpUrl(raw: string): URL | null {
	const trimmed = raw.trim();
	if (!trimmed || trimmed.startsWith("//")) return null;
	const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
		? trimmed
		: `https://${trimmed}`;
	try {
		const url = new URL(candidate);
		return url.protocol === "https:" || url.protocol === "http:"
			? url
			: null;
	} catch {
		return null;
	}
}

export function createYoutubeEmbedCard(
	videoId: string,
	label: string | null | undefined,
	href: string,
	showCaption = true,
): HTMLElement {
	const wrapper = document.createElement("div");
	wrapper.className = "flex flex-col gap-1.5";

	const thumb = document.createElement("button");
	thumb.type = "button";
	thumb.className =
		"group relative aspect-video w-full overflow-hidden rounded-xs border border-border bg-bg4 transition-colors hover:bg-bg5/80";
	thumb.dataset.videoId = videoId;
	thumb.dataset.ytThumb = "";
	thumb.setAttribute("aria-label", `Play YouTube video: ${label || href}`);

	const img = document.createElement("img");
	img.src = `https://img.youtube.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
	img.alt = label || "YouTube video thumbnail";
	img.loading = "lazy";
	img.className = "h-full w-full object-cover";

	const overlay = document.createElement("div");
	overlay.className =
		"absolute inset-0 flex items-center justify-center bg-gradient-to-t from-black/45 via-black/20 to-black/15 transition-colors group-hover:from-black/35 group-hover:via-black/10";
	const playBadge = document.createElement("span");
	playBadge.className =
		"grid size-14 place-items-center rounded-xs border border-white/15 bg-bg1/80 text-fg1 shadow-lg backdrop-blur-xs transition-transform duration-200 group-hover:scale-105 group-hover:bg-bg1";
	const playIcon = document.createElement("i");
	playIcon.dataset.lucide = "play";
	playIcon.className = "size-6 translate-x-0.5 text-fg1";
	playIcon.setAttribute("aria-hidden", "true");
	playBadge.append(playIcon);
	overlay.append(playBadge);

	thumb.append(img, overlay);
	wrapper.append(thumb);

	if (showCaption) {
		const caption = document.createElement("a");
		caption.href = href;
		caption.target = "_blank";
		caption.rel = "noopener noreferrer";
		caption.className =
			"w-fit text-xs text-fg-link hover:underline [overflow-wrap:anywhere]";
		caption.textContent = label || href;
		wrapper.append(caption);
	}

	return wrapper;
}

function parseGithubRepo(url: URL): { owner: string; repo: string } | null {
	const host = url.hostname.replace(/^www\./i, "").toLowerCase();
	if (host !== "github.com") return null;
	const parts = url.pathname.split("/").filter(Boolean);
	if (parts.length < 2) return null;
	return { owner: parts[0], repo: parts[1] };
}

export function createLinkCard(
	url: URL,
	label: string | null | undefined,
): HTMLAnchorElement {
	const gh = parseGithubRepo(url);
	if (gh) {
		const card = document.createElement("a");
		card.href = url.href;
		card.target = "_blank";
		card.rel = "noopener noreferrer";
		card.className =
			"flex w-full min-w-0 items-start gap-3 rounded-xs border border-border bg-bg3/80 p-4 transition-all hover:border-white/16 hover:bg-bg4";

		const iconBox = document.createElement("div");
		iconBox.className =
			"grid size-9 shrink-0 place-items-center rounded-xs bg-bg-icon";
		const img = document.createElement("img");
		img.src = githubIcon;
		img.alt = "";
		img.className = "size-5";
		iconBox.append(img);

		const textBox = document.createElement("div");
		textBox.className = "flex min-w-0 flex-1 flex-col gap-1";

		const repoRow = document.createElement("div");
		repoRow.className = "flex min-w-0 items-center text-xs";
		const ownerSpan = document.createElement("span");
		ownerSpan.className = "truncate text-fg4";
		ownerSpan.textContent = `${gh.owner}/`;
		const repoSpan = document.createElement("span");
		repoSpan.className = "truncate font-medium text-fg-link";
		repoSpan.textContent = gh.repo;
		repoRow.append(ownerSpan, repoSpan);

		const desc = document.createElement("p");
		desc.className = "line-clamp-2 text-sm text-fg3";
		desc.textContent = label?.trim() || url.href;

		textBox.append(repoRow, desc);
		card.append(iconBox, textBox);
		return card;
	}

	const card = document.createElement("a");
	card.href = url.href;
	card.target = "_blank";
	card.rel = "noopener noreferrer";
	card.className =
		"flex w-full min-w-0 items-center gap-3 rounded-xs border border-border bg-bg3/80 p-3.5 transition-all hover:border-white/16 hover:bg-bg4";

	const iconBox = document.createElement("div");
	iconBox.className =
		"grid size-9 shrink-0 place-items-center rounded-xs bg-bg-icon text-fg-icon";
	const icon = document.createElement("i");
	icon.dataset.lucide = "link2";
	icon.className = "size-4";
	icon.setAttribute("aria-hidden", "true");
	iconBox.append(icon);

	const textBox = document.createElement("div");
	textBox.className = "flex min-w-0 flex-1 flex-col";
	const title = document.createElement("p");
	title.className = "truncate text-sm font-medium text-fg2";
	title.textContent = label || url.href;
	const host = document.createElement("p");
	host.className = "truncate text-xs text-fg4";
	host.textContent = url.hostname.replace(/^www\./i, "");
	textBox.append(title, host);

	const external = document.createElement("i");
	external.dataset.lucide = "square-arrow-out-up-right";
	external.className = "size-4 shrink-0 text-fg4";
	external.setAttribute("aria-hidden", "true");

	card.append(iconBox, textBox, external);
	return card;
}

export function formatFileSize(bytes?: number): string {
	if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) {
		return "";
	}
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function createAttachmentChips(
	files: { id: number; fileName: string; fileSize?: number }[],
	postHrefUrl: string,
): HTMLElement {
	const grid = document.createElement("div");
	grid.className = "grid grid-cols-1 gap-2 sm:grid-cols-2";
	for (const file of files) {
		const chip = document.createElement("a");
		chip.href = postHrefUrl;
		chip.className =
			"flex min-w-0 items-center gap-2.5 rounded-xs border border-border bg-bg4 px-3 py-2.5 transition-colors hover:bg-bg5/80";

		const iconBox = document.createElement("div");
		iconBox.className =
			"grid size-8 shrink-0 place-items-center rounded-xs bg-bg-icon text-fg-icon";
		const icon = document.createElement("i");
		icon.dataset.lucide = "file-text";
		icon.className = "size-4";
		icon.setAttribute("aria-hidden", "true");
		iconBox.append(icon);

		const meta = document.createElement("div");
		meta.className = "flex min-w-0 flex-1 flex-col";
		const name = document.createElement("p");
		name.className = "truncate text-xs font-medium text-fg2";
		name.textContent = file.fileName;
		meta.append(name);

		const size = formatFileSize(file.fileSize);
		if (size) {
			const sub = document.createElement("p");
			sub.className = "truncate text-[11px] text-fg4";
			sub.textContent = size;
			meta.append(sub);
		}

		chip.append(iconBox, meta);
		grid.append(chip);
	}
	return grid;
}

export interface CarouselImageItem {
	src: string;
	alt: string;
	downloadPath?: string;
}

export function createImageCarousel(
	items: readonly CarouselImageItem[],
): HTMLElement {
	const wrapper = document.createElement("div");
	wrapper.className =
		"group/carousel relative w-full overflow-hidden rounded-xs border border-border bg-bg1";

	const makeImg = (
		item: CarouselImageItem,
		index: number,
		onFirstLoad?: (w: number, h: number) => void,
	) => {
		const slide = document.createElement("div");
		slide.className =
			"flex h-full w-full shrink-0 snap-center items-center justify-center bg-bg1";
		const img = document.createElement("img");
		img.alt = item.alt;
		img.loading = index === 0 ? "eager" : "lazy";
		img.draggable = false;
		img.className =
			"max-h-full max-w-full cursor-zoom-in select-none object-contain";
		img.addEventListener("click", (event) => {
			if (dragged) return;
			event.preventDefault();
			event.stopPropagation();
			openImageLightbox(items, index);
		});
		img.addEventListener("load", () => {
			img.classList.add("arca-focus-media");
			if (
				index === 0 &&
				onFirstLoad &&
				img.naturalWidth > 0 &&
				img.naturalHeight > 0
			) {
				onFirstLoad(img.naturalWidth, img.naturalHeight);
			}
		});
		let triedAuth = false;
		img.addEventListener("error", () => {
			if (!triedAuth && item.downloadPath) {
				triedAuth = true;
				void api
					.download(item.downloadPath)
					.then((blob) => {
						if (!blob.size || !img.isConnected) return;
						img.src = URL.createObjectURL(blob);
					})
					.catch(() => {});
			}
		});
		img.src = item.src;
		slide.append(img);
		return slide;
	};

	let dragged = false;

	if (items.length <= 1) {
		if (items[0]) {
			const single = makeImg(items[0], 0);
			const singleImg = single.querySelector("img");
			if (singleImg)
				singleImg.className =
					"max-h-[75vh] w-full cursor-zoom-in select-none object-contain";
			wrapper.append(single);
		}
		return wrapper;
	}

	const track = document.createElement("div");
	track.className =
		"no-scrollbar flex max-h-[75vh] w-full cursor-grab select-none snap-x snap-mandatory overflow-x-auto scroll-smooth active:cursor-grabbing";
	track.style.aspectRatio = "16 / 9";
	items.forEach((item, index) =>
		track.append(
			makeImg(item, index, (w, h) => {
				track.style.aspectRatio = `${w} / ${h}`;
			}),
		),
	);
	wrapper.append(track);

	let current = 0;

	const counter = document.createElement("span");
	counter.className =
		"pointer-events-none absolute top-2.5 right-2.5 z-10 rounded-xs border border-white/15 bg-bg1/85 px-2 py-0.5 font-mono text-[11px] tabular-nums text-fg2 backdrop-blur-xs";
	counter.textContent = `1 / ${items.length}`;

	const prevBtn = document.createElement("button");
	prevBtn.type = "button";
	prevBtn.setAttribute("aria-label", "Previous image");
	prevBtn.className =
		"absolute top-1/2 left-2.5 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-xs border border-white/15 bg-bg1/85 text-fg1 backdrop-blur-xs transition-all hover:border-white/30 hover:bg-bg1 disabled:pointer-events-none disabled:opacity-0";
	prevBtn.innerHTML = `<i data-lucide="arrow-left" class="size-4" aria-hidden="true"></i>`;

	const nextBtn = document.createElement("button");
	nextBtn.type = "button";
	nextBtn.setAttribute("aria-label", "Next image");
	nextBtn.className =
		"absolute top-1/2 right-2.5 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-xs border border-white/15 bg-bg1/85 text-fg1 backdrop-blur-xs transition-all hover:border-white/30 hover:bg-bg1 disabled:pointer-events-none disabled:opacity-0";
	nextBtn.innerHTML = `<i data-lucide="arrow-right" class="size-4" aria-hidden="true"></i>`;

	const dotsWrap = document.createElement("div");
	dotsWrap.className =
		"absolute bottom-2.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-xs border border-white/10 bg-bg1/80 px-2 py-1 backdrop-blur-xs";
	const dots = items.map((_, index) => {
		const dot = document.createElement("button");
		dot.type = "button";
		dot.setAttribute("aria-label", `View image ${index + 1}`);
		dot.className =
			"size-1.5 rounded-full transition-all bg-white/30 hover:bg-white/60";
		dot.addEventListener("click", (event) => {
			event.stopPropagation();
			scrollToIndex(index);
		});
		dotsWrap.append(dot);
		return dot;
	});

	const updateUI = () => {
		counter.textContent = `${current + 1} / ${items.length}`;
		prevBtn.disabled = current <= 0;
		nextBtn.disabled = current >= items.length - 1;
		dots.forEach((dot, idx) => {
			dot.className =
				idx === current
					? "h-1.5 w-3.5 rounded-full bg-fg1 transition-all"
					: "size-1.5 rounded-full bg-white/30 transition-all hover:bg-white/60";
		});
	};

	let activeSpring: SpringHandle | null = null;
	const scrollToIndex = (index: number) => {
		current = Math.max(0, Math.min(items.length - 1, index));
		const slideWidth = track.clientWidth;
		const target = current * slideWidth;
		activeSpring?.cancel();
		track.classList.remove("snap-x", "snap-mandatory", "scroll-smooth");
		activeSpring = animateSpring({
			from: track.scrollLeft,
			to: target,
			config: { ...SPRING_PRESETS.snappy, precision: 0.5 },
			onUpdate(value) {
				track.scrollLeft = value;
			},
			onComplete() {
				track.scrollLeft = target;
				track.classList.add("snap-x", "snap-mandatory");
				activeSpring = null;
			},
		});
		updateUI();
	};

	prevBtn.addEventListener("click", (event) => {
		event.stopPropagation();
		scrollToIndex(current - 1);
	});
	nextBtn.addEventListener("click", (event) => {
		event.stopPropagation();
		scrollToIndex(current + 1);
	});

	let scrollTimer: number | undefined;
	track.addEventListener(
		"scroll",
		() => {
			window.clearTimeout(scrollTimer);
			scrollTimer = window.setTimeout(() => {
				const w = track.clientWidth;
				if (w > 0) {
					const idx = Math.round(track.scrollLeft / w);
					if (idx !== current && idx >= 0 && idx < items.length) {
						current = idx;
						updateUI();
					}
				}
			}, 60);
		},
		{ passive: true },
	);

	// Mouse click-and-drag support
	track.addEventListener("pointerdown", (event) => {
		if (event.pointerType !== "mouse" || event.button !== 0) return;
		activeSpring?.cancel();
		activeSpring = null;
		dragged = false;
		const startX = event.clientX;
		const startScroll = track.scrollLeft;
		track.setPointerCapture(event.pointerId);
		track.classList.remove("snap-x", "snap-mandatory", "scroll-smooth");

		const onMove = (moveEvent: PointerEvent) => {
			const dx = moveEvent.clientX - startX;
			if (Math.abs(dx) > 5) dragged = true;
			track.scrollLeft = startScroll - dx;
		};

		const onEnd = (endEvent: PointerEvent) => {
			if (track.hasPointerCapture(endEvent.pointerId)) {
				track.releasePointerCapture(endEvent.pointerId);
			}
			track.removeEventListener("pointermove", onMove);
			track.removeEventListener("pointerup", onEnd);
			track.removeEventListener("pointercancel", onEnd);
			track.classList.add("snap-x", "snap-mandatory", "scroll-smooth");

			const dx = endEvent.clientX - startX;
			const threshold = Math.min(80, track.clientWidth * 0.15);
			if (dx < -threshold && current < items.length - 1) {
				scrollToIndex(current + 1);
			} else if (dx > threshold && current > 0) {
				scrollToIndex(current - 1);
			} else {
				scrollToIndex(current);
			}
		};

		track.addEventListener("pointermove", onMove);
		track.addEventListener("pointerup", onEnd);
		track.addEventListener("pointercancel", onEnd);
	});

	wrapper.addEventListener(
		"click",
		(event) => {
			if (dragged) {
				dragged = false;
				event.preventDefault();
				event.stopPropagation();
			}
		},
		true,
	);

	updateUI();
	wrapper.append(counter, prevBtn, nextBtn, dotsWrap);
	return wrapper;
}

export function buildInlinePostMedia(
	links: { url: string; label?: string | null }[] | undefined,
	files:
		| {
				id: number;
				fileName: string;
				fileType?: string;
				fileSize?: number;
		  }[]
		| undefined,
	postHrefUrl: string,
): HTMLElement[] {
	const elements: HTMLElement[] = [];
	const embeds: HTMLElement[] = [];
	const cards: HTMLElement[] = [];

	for (const item of links ?? []) {
		const url = parseHttpUrl(item.url);
		if (!url) continue;
		const youtubeId = extractYoutubeId(url.href);
		if (youtubeId) {
			embeds.push(
				createYoutubeEmbedCard(youtubeId, item.label, url.href, false),
			);
		} else {
			cards.push(createLinkCard(url, item.label));
		}
	}

	const imageFiles = (files ?? []).filter((f) =>
		isImageFileName(f.fileName, f.fileType),
	);
	const otherFiles = (files ?? []).filter(
		(f) => !isImageFileName(f.fileName, f.fileType),
	);

	if (embeds.length) {
		const group = document.createElement("div");
		group.className = "flex flex-col gap-3";
		group.append(...embeds);
		elements.push(group);
	}
	if (imageFiles.length) {
		elements.push(
			createImageCarousel(
				imageFiles.map((f) => {
					const downloadPath = FILE.DOWNLOAD(String(f.id));
					return {
						src: apiUrl(downloadPath),
						alt: f.fileName,
						downloadPath,
					};
				}),
			),
		);
	}
	if (cards.length) {
		const group = document.createElement("div");
		group.className = "flex flex-col gap-2";
		group.append(...cards);
		elements.push(group);
	}
	if (otherFiles.length) {
		elements.push(createAttachmentChips(otherFiles, postHrefUrl));
	}
	return elements;
}
