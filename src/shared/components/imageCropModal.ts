import { initIcons } from "../icons.ts";

export interface ImageCropOptions {
	title: string;
	aspect: number; // width / height (e.g. 1 for avatar, 3.5 for cover)
	outputWidth: number;
	outputHeight: number;
}

export function openImageCropModal(
	file: File,
	options: ImageCropOptions,
): Promise<File | null> {
	return new Promise((resolve) => {
		document.getElementById("arca-image-crop-dialog")?.remove();

		const objectUrl = URL.createObjectURL(file);
		const isSquare = Math.abs(options.aspect - 1) < 0.05;

		const dialog = document.createElement("dialog");
		dialog.id = "arca-image-crop-dialog";
		dialog.setAttribute("aria-labelledby", "image-crop-heading");
		dialog.className = "arca-modal w-[min(34rem,calc(100%-2rem))]";
		dialog.innerHTML = /* HTML */ `
			<div class="flex flex-col">
				<header
					class="flex items-start justify-between gap-4 border-b border-border px-5 py-4"
				>
					<div class="min-w-0">
						<h2
							id="image-crop-heading"
							class="text-base font-semibold tracking-tight text-fg1"
						></h2>
						<p class="mt-0.5 text-xs text-fg4">
							Drag to reposition and zoom to fit the frame.
						</p>
					</div>
					<button
						type="button"
						data-crop-cancel
						aria-label="Close crop dialog"
						class="grid size-8 shrink-0 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg3 hover:text-fg1"
					>
						<i data-lucide="x" class="size-4" aria-hidden="true"></i>
					</button>
				</header>

				<div class="flex flex-col gap-4 px-5 py-4">
					<div
						class="flex items-center justify-center overflow-hidden rounded-xs border border-border bg-bg1 p-4"
					>
						<div
							data-crop-frame
							class="relative cursor-grab overflow-hidden rounded-xs border border-white/25 bg-black select-none active:cursor-grabbing ${isSquare ? "size-64 sm:size-72" : "w-full"}"
							style="aspect-ratio: ${options.aspect};"
						>
							<img
								data-crop-img
								alt="Crop preview"
								draggable="false"
								class="pointer-events-none absolute top-1/2 left-1/2 max-w-none select-none"
							/>
							<div
								aria-hidden="true"
								class="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
							>
								<span class="border-r border-b border-white/15"></span>
								<span class="border-r border-b border-white/15"></span>
								<span class="border-b border-white/15"></span>
								<span class="border-r border-b border-white/15"></span>
								<span class="border-r border-b border-white/15"></span>
								<span class="border-b border-white/15"></span>
								<span class="border-r border-white/15"></span>
								<span class="border-r border-white/15"></span>
								<span></span>
							</div>
						</div>
					</div>

					<div class="flex items-center gap-3">
						<span class="text-xs text-fg4">Zoom</span>
						<input
							type="range"
							data-crop-zoom
							aria-label="Zoom"
							min="1"
							max="3"
							step="0.01"
							value="1"
							class="h-1.5 flex-1 cursor-pointer accent-fg1"
						/>
						<span
							data-crop-zoom-value
							class="w-10 text-right font-mono text-xs tabular-nums text-fg4"
							>1.0×</span
						>
					</div>

					<div
						class="flex items-center justify-end gap-2 border-t border-border pt-3"
					>
						<button
							type="button"
							data-crop-cancel
							class="inline-flex min-h-9 items-center justify-center rounded-xs border border-border bg-bg2 px-4 text-xs font-medium text-fg2 transition-colors hover:bg-bg3 hover:text-fg1"
						>
							Cancel
						</button>
						<button
							type="button"
							data-crop-apply
							class="inline-flex min-h-9 items-center justify-center rounded-xs bg-fg1 px-4 text-xs font-medium text-bg1 transition-colors hover:bg-fg2 disabled:opacity-50"
						>
							Apply crop
						</button>
					</div>
				</div>
			</div>
		`;

		dialog.querySelector("#image-crop-heading")!.textContent = options.title;
		document.body.append(dialog);
		initIcons(dialog);
		dialog.showModal();

		const frame = dialog.querySelector<HTMLElement>("[data-crop-frame]")!;
		const img = dialog.querySelector<HTMLImageElement>("[data-crop-img]")!;
		const zoomInput =
			dialog.querySelector<HTMLInputElement>("[data-crop-zoom]")!;
		const zoomLabel = dialog.querySelector<HTMLElement>(
			"[data-crop-zoom-value]",
		)!;
		const applyBtn =
			dialog.querySelector<HTMLButtonElement>("[data-crop-apply]")!;

		let settled = false;
		let baseScale = 1;
		let zoom = 1;
		let offsetX = 0;
		let offsetY = 0;
		let natW = 0;
		let natH = 0;

		const finish = (result: File | null) => {
			if (settled) return;
			settled = true;
			URL.revokeObjectURL(objectUrl);
			if (dialog.open) dialog.close();
			dialog.remove();
			resolve(result);
		};

		const clampOffsets = () => {
			const fw = frame.clientWidth;
			const fh = frame.clientHeight;
			const dispW = natW * baseScale * zoom;
			const dispH = natH * baseScale * zoom;
			const maxX = Math.max(0, (dispW - fw) / 2);
			const maxY = Math.max(0, (dispH - fh) / 2);
			offsetX = Math.max(-maxX, Math.min(maxX, offsetX));
			offsetY = Math.max(-maxY, Math.min(maxY, offsetY));
		};

		const renderTransform = () => {
			if (!natW || !natH) return;
			clampOffsets();
			const dispW = natW * baseScale * zoom;
			const dispH = natH * baseScale * zoom;
			img.style.width = `${dispW}px`;
			img.style.height = `${dispH}px`;
			img.style.transform = `translate(calc(-50% + ${offsetX}px), calc(-50% + ${offsetY}px))`;
			zoomLabel.textContent = `${zoom.toFixed(1)}×`;
		};

		img.addEventListener("load", () => {
			natW = img.naturalWidth;
			natH = img.naturalHeight;
			const fw = frame.clientWidth || 256;
			const fh = frame.clientHeight || 256;
			baseScale = Math.max(fw / natW, fh / natH);
			zoom = 1;
			offsetX = 0;
			offsetY = 0;
			renderTransform();
		});
		img.addEventListener("error", () => finish(null));
		img.src = objectUrl;

		zoomInput.addEventListener("input", () => {
			zoom = Number(zoomInput.value) || 1;
			renderTransform();
		});

		frame.addEventListener(
			"wheel",
			(event) => {
				event.preventDefault();
				const delta = event.deltaY < 0 ? 0.1 : -0.1;
				zoom = Math.max(1, Math.min(3, zoom + delta));
				zoomInput.value = zoom.toFixed(2);
				renderTransform();
			},
			{ passive: false },
		);

		frame.addEventListener("pointerdown", (event) => {
			if (event.button !== 0) return;
			event.preventDefault();
			const startX = event.clientX;
			const startY = event.clientY;
			const startOffX = offsetX;
			const startOffY = offsetY;
			frame.setPointerCapture(event.pointerId);

			const onMove = (moveEvent: PointerEvent) => {
				offsetX = startOffX + (moveEvent.clientX - startX);
				offsetY = startOffY + (moveEvent.clientY - startY);
				renderTransform();
			};
			const onUp = (upEvent: PointerEvent) => {
				if (frame.hasPointerCapture(upEvent.pointerId)) {
					frame.releasePointerCapture(upEvent.pointerId);
				}
				frame.removeEventListener("pointermove", onMove);
				frame.removeEventListener("pointerup", onUp);
				frame.removeEventListener("pointercancel", onUp);
			};
			frame.addEventListener("pointermove", onMove);
			frame.addEventListener("pointerup", onUp);
			frame.addEventListener("pointercancel", onUp);
		});

		dialog
			.querySelectorAll<HTMLButtonElement>("[data-crop-cancel]")
			.forEach((btn) => btn.addEventListener("click", () => finish(null)));
		dialog.addEventListener("cancel", (event) => {
			event.preventDefault();
			finish(null);
		});
		dialog.addEventListener("click", (event) => {
			if (event.target === dialog) finish(null);
		});

		applyBtn.addEventListener("click", () => {
			if (!natW || !natH) {
				finish(null);
				return;
			}
			applyBtn.disabled = true;
			const fw = frame.clientWidth;
			const fh = frame.clientHeight;
			const scale = baseScale * zoom;
			const dispW = natW * scale;
			const dispH = natH * scale;
			const imgLeft = fw / 2 - dispW / 2 + offsetX;
			const imgTop = fh / 2 - dispH / 2 + offsetY;

			const sx = Math.max(0, -imgLeft / scale);
			const sy = Math.max(0, -imgTop / scale);
			const sw = Math.min(natW - sx, fw / scale);
			const sh = Math.min(natH - sy, fh / scale);

			const canvas = document.createElement("canvas");
			canvas.width = options.outputWidth;
			canvas.height = options.outputHeight;
			const ctx = canvas.getContext("2d");
			if (!ctx) {
				finish(file);
				return;
			}
			ctx.imageSmoothingEnabled = true;
			ctx.imageSmoothingQuality = "high";
			ctx.drawImage(
				img,
				sx,
				sy,
				sw,
				sh,
				0,
				0,
				options.outputWidth,
				options.outputHeight,
			);

			const outType =
				file.type === "image/png" || file.type === "image/webp"
					? file.type
					: "image/jpeg";
			const ext =
				outType === "image/png"
					? "png"
					: outType === "image/webp"
						? "webp"
						: "jpg";
			const baseName = file.name.replace(/\.[^.]+$/, "") || "image";

			canvas.toBlob(
				(blob) => {
					if (!blob) {
						finish(file);
						return;
					}
					finish(
						new File([blob], `${baseName}.${ext}`, {
							type: outType,
						}),
					);
				},
				outType,
				0.92,
			);
		});
	});
}
