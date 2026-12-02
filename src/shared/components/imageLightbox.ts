import { api } from "../../core/api/api.ts";
import { initIcons } from "../icons.ts";
import type { CarouselImageItem } from "./postMedia.ts";

export function openImageLightbox(
	items: readonly CarouselImageItem[],
	startIndex = 0,
): void {
	if (!items.length) return;
	document.getElementById("arca-image-lightbox")?.remove();

	let current = Math.max(0, Math.min(items.length - 1, startIndex));
	let zoomed = false;
	const createdUrls: string[] = [];

	const dialog = document.createElement("dialog");
	dialog.id = "arca-image-lightbox";
	dialog.setAttribute("aria-label", "Image viewer");
	dialog.className =
		"arca-modal h-[min(92dvh,58rem)] w-[min(96vw,76rem)] bg-bg1";
	dialog.innerHTML = /* HTML */ `
		<div class="flex h-full flex-col">
			<header
				class="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-bg2 px-4 py-3"
			>
				<div class="flex min-w-0 items-center gap-3">
					<span
						data-lb-counter
						class="shrink-0 rounded-xs border border-border bg-bg3 px-2 py-0.5 font-mono text-xs tabular-nums text-fg3"
					></span>
					<p
						data-lb-caption
						class="truncate text-sm font-medium text-fg1"
					></p>
				</div>
				<div class="flex shrink-0 items-center gap-1.5">
					<button
						type="button"
						data-lb-zoom
						class="inline-flex h-8 items-center gap-1.5 rounded-xs border border-border bg-bg3 px-2.5 text-xs font-medium text-fg3 transition-colors hover:bg-bg4 hover:text-fg1"
					>
						<i
							data-lucide="maximize-2"
							class="size-3.5"
							aria-hidden="true"
						></i>
						<span data-lb-zoom-label>Zoom</span>
					</button>
					<button
						type="button"
						data-lb-download
						aria-label="Download image"
						class="inline-flex h-8 items-center gap-1.5 rounded-xs border border-border bg-bg3 px-2.5 text-xs font-medium text-fg3 transition-colors hover:bg-bg4 hover:text-fg1"
					>
						<i
							data-lucide="download"
							class="size-3.5"
							aria-hidden="true"
						></i>
						<span class="hidden sm:inline">Download</span>
					</button>
					<button
						type="button"
						data-lb-close
						aria-label="Close image viewer"
						class="grid size-8 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg4 hover:text-fg1"
					>
						<i
							data-lucide="x"
							class="size-4"
							aria-hidden="true"
						></i>
					</button>
				</div>
			</header>

			<div
				data-lb-stage
				class="relative flex min-h-0 flex-1 items-center justify-center overflow-auto bg-bg1 p-4"
			>
				<img
					data-lb-img
					alt=""
					draggable="false"
					class="max-h-full max-w-full cursor-zoom-in rounded-xs object-contain transition-transform duration-200 select-none"
				/>
				<button
					type="button"
					data-lb-prev
					aria-label="Previous image"
					class="absolute top-1/2 left-3 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-xs border border-white/15 bg-bg2/90 text-fg1 backdrop-blur-xs transition-all hover:border-white/30 hover:bg-bg3 disabled:pointer-events-none disabled:opacity-0"
				>
					<i
						data-lucide="arrow-left"
						class="size-4"
						aria-hidden="true"
					></i>
				</button>
				<button
					type="button"
					data-lb-next
					aria-label="Next image"
					class="absolute top-1/2 right-3 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-xs border border-white/15 bg-bg2/90 text-fg1 backdrop-blur-xs transition-all hover:border-white/30 hover:bg-bg3 disabled:pointer-events-none disabled:opacity-0"
				>
					<i
						data-lucide="arrow-right"
						class="size-4"
						aria-hidden="true"
					></i>
				</button>
			</div>
		</div>
	`;

	document.body.append(dialog);
	initIcons(dialog);
	dialog.showModal();

	const counter = dialog.querySelector<HTMLElement>("[data-lb-counter]")!;
	const caption = dialog.querySelector<HTMLElement>("[data-lb-caption]")!;
	const img = dialog.querySelector<HTMLImageElement>("[data-lb-img]")!;
	const zoomBtn = dialog.querySelector<HTMLButtonElement>("[data-lb-zoom]")!;
	const zoomLabel = dialog.querySelector<HTMLElement>(
		"[data-lb-zoom-label]",
	)!;
	const downloadBtn =
		dialog.querySelector<HTMLButtonElement>("[data-lb-download]")!;
	const closeBtn =
		dialog.querySelector<HTMLButtonElement>("[data-lb-close]")!;
	const prevBtn = dialog.querySelector<HTMLButtonElement>("[data-lb-prev]")!;
	const nextBtn = dialog.querySelector<HTMLButtonElement>("[data-lb-next]")!;

	const close = () => {
		window.removeEventListener("keydown", onKeyDown);
		for (const url of createdUrls) URL.revokeObjectURL(url);
		if (dialog.open) dialog.close();
		dialog.remove();
	};

	const setZoom = (next: boolean) => {
		zoomed = next;
		img.classList.toggle("max-h-full", !zoomed);
		img.classList.toggle("max-w-full", !zoomed);
		img.classList.toggle("cursor-zoom-in", !zoomed);
		img.classList.toggle("cursor-zoom-out", zoomed);
		img.style.transform = zoomed ? "scale(1.65)" : "";
		img.style.transformOrigin = "center center";
		zoomLabel.textContent = zoomed ? "Fit" : "Zoom";
	};

	const renderSlide = () => {
		const item = items[current];
		if (!item) return;
		setZoom(false);
		counter.hidden = items.length <= 1;
		counter.textContent = `${current + 1} / ${items.length}`;
		caption.textContent = item.alt || "Image";
		prevBtn.disabled = current <= 0;
		nextBtn.disabled = current >= items.length - 1;

		img.classList.remove("arca-focus-media");
		void img.offsetWidth;
		img.alt = item.alt;
		let triedAuth = false;
		img.onerror = () => {
			if (!triedAuth && item.downloadPath) {
				triedAuth = true;
				void api
					.download(item.downloadPath)
					.then((blob) => {
						if (!blob.size || !dialog.isConnected) return;
						const url = URL.createObjectURL(blob);
						createdUrls.push(url);
						img.src = url;
					})
					.catch(() => {});
			}
		};
		img.onload = () => img.classList.add("arca-focus-media");
		img.src = item.src;
	};

	const onKeyDown = (event: KeyboardEvent) => {
		if (!dialog.open) return;
		if (event.key === "ArrowLeft" && current > 0) {
			event.preventDefault();
			current--;
			renderSlide();
		} else if (event.key === "ArrowRight" && current < items.length - 1) {
			event.preventDefault();
			current++;
			renderSlide();
		} else if (event.key === "Escape") {
			event.preventDefault();
			close();
		}
	};

	window.addEventListener("keydown", onKeyDown);
	prevBtn.addEventListener("click", () => {
		if (current > 0) {
			current--;
			renderSlide();
		}
	});
	nextBtn.addEventListener("click", () => {
		if (current < items.length - 1) {
			current++;
			renderSlide();
		}
	});
	zoomBtn.addEventListener("click", () => setZoom(!zoomed));
	img.addEventListener("click", () => setZoom(!zoomed));
	closeBtn.addEventListener("click", close);
	dialog.addEventListener("cancel", (event) => {
		event.preventDefault();
		close();
	});
	dialog.addEventListener("click", (event) => {
		if (event.target === dialog) close();
	});
	downloadBtn.addEventListener("click", async () => {
		const item = items[current];
		if (!item) return;
		try {
			const href = item.downloadPath
				? URL.createObjectURL(await api.download(item.downloadPath))
				: item.src;
			if (item.downloadPath) createdUrls.push(href);
			const link = document.createElement("a");
			link.href = href;
			link.download = item.alt || "image";
			link.click();
		} catch {
			window.open(item.src, "_blank", "noopener,noreferrer");
		}
	});

	renderSlide();
}
