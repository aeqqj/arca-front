import { initIcons } from "../icons.ts";
import {
	animateSpring,
	SPRING_PRESETS,
	type SpringHandle,
} from "../utils/spring.ts";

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
		dialog.className =
			"arca-modal max-h-[92dvh] w-[min(38rem,calc(100%-1.5rem))] overflow-y-auto";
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
							Drag to reposition and scroll or slide to zoom.
						</p>
					</div>
					<button
						type="button"
						data-crop-cancel
						aria-label="Close crop dialog"
						class="grid size-8 shrink-0 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg3 hover:text-fg1"
					>
						<i
							data-lucide="x"
							class="size-4"
							aria-hidden="true"
						></i>
					</button>
				</header>

				<div class="flex flex-col gap-4 px-5 py-4">
					<div
						data-crop-stage
						class="relative flex h-64 w-full touch-none cursor-grab items-center justify-center overflow-hidden rounded-xs border border-border bg-black select-none active:cursor-grabbing sm:h-96"
					>
						<img
							data-crop-img
							alt="Crop preview"
							draggable="false"
							class="pointer-events-none absolute top-1/2 left-1/2 max-w-none select-none"
						/>
						<div
							data-crop-frame
							aria-hidden="true"
							class="pointer-events-none relative z-10 rounded-xs border border-white/80 ${isSquare
								? "size-52 sm:size-60"
								: "w-[88%]"}"
							style="aspect-ratio: ${options.aspect}; box-shadow: 0 0 0 9999px rgba(7, 7, 8, 0.72);"
						>
							<div
								class="absolute inset-0 grid grid-cols-3 grid-rows-3"
							>
								<span
									class="border-r border-b border-white/20"
								></span>
								<span
									class="border-r border-b border-white/20"
								></span>
								<span class="border-b border-white/20"></span>
								<span
									class="border-r border-b border-white/20"
								></span>
								<span
									class="border-r border-b border-white/20"
								></span>
								<span class="border-b border-white/20"></span>
								<span class="border-r border-white/20"></span>
								<span class="border-r border-white/20"></span>
								<span></span>
							</div>
							<span
								class="absolute -top-px -left-px size-3 border-t-2 border-l-2 border-white"
							></span>
							<span
								class="absolute -top-px -right-px size-3 border-t-2 border-r-2 border-white"
							></span>
							<span
								class="absolute -bottom-px -left-px size-3 border-b-2 border-l-2 border-white"
							></span>
							<span
								class="absolute -right-px -bottom-px size-3 border-r-2 border-b-2 border-white"
							></span>
						</div>
					</div>

					<div class="flex flex-wrap items-center gap-2">
						<span class="text-xs text-fg4">Zoom</span>
						<button
							type="button"
							data-crop-zoom-out
							aria-label="Zoom out"
							class="grid size-8 shrink-0 place-items-center rounded-xs border border-border bg-bg2 text-sm text-fg3 transition-colors hover:bg-bg3 hover:text-fg1 sm:size-7"
						>
							−
						</button>
						<input
							type="range"
							data-crop-zoom
							aria-label="Zoom"
							min="1"
							max="4"
							step="0.01"
							value="1"
							class="h-1.5 min-w-28 flex-1 cursor-pointer accent-fg1"
						/>
						<button
							type="button"
							data-crop-zoom-in
							aria-label="Zoom in"
							class="grid size-8 shrink-0 place-items-center rounded-xs border border-border bg-bg2 text-sm text-fg3 transition-colors hover:bg-bg3 hover:text-fg1 sm:size-7"
						>
							+
						</button>
						<span
							data-crop-zoom-value
							class="w-10 text-right font-mono text-xs tabular-nums text-fg4"
							>1.0×</span
						>
						<div class="ml-auto flex items-center gap-1.5">
							<button
								type="button"
								data-crop-rotate
								aria-label="Rotate 90 degrees clockwise"
								title="Rotate 90°"
								class="grid size-8 shrink-0 place-items-center rounded-xs border border-border bg-bg2 text-fg3 transition-colors hover:bg-bg3 hover:text-fg1 sm:size-7"
							>
								<i
									data-lucide="rotate-cw"
									class="size-3.5"
									aria-hidden="true"
								></i>
							</button>
							<button
								type="button"
								data-crop-reset
								aria-label="Reset crop"
								title="Reset (or double-click image)"
								class="inline-flex h-8 shrink-0 items-center justify-center rounded-xs border border-border bg-bg2 px-2.5 text-xs text-fg4 transition-colors hover:bg-bg3 hover:text-fg1 sm:h-7 sm:px-2"
							>
								Reset
							</button>
						</div>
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

		dialog.querySelector("#image-crop-heading")!.textContent =
			options.title;
		document.body.append(dialog);
		initIcons(dialog);
		dialog.showModal();

		const stage = dialog.querySelector<HTMLElement>("[data-crop-stage]")!;
		const frame = dialog.querySelector<HTMLElement>("[data-crop-frame]")!;
		const img = dialog.querySelector<HTMLImageElement>("[data-crop-img]")!;
		const zoomInput =
			dialog.querySelector<HTMLInputElement>("[data-crop-zoom]")!;
		const zoomOutBtn = dialog.querySelector<HTMLButtonElement>(
			"[data-crop-zoom-out]",
		)!;
		const zoomInBtn = dialog.querySelector<HTMLButtonElement>(
			"[data-crop-zoom-in]",
		)!;
		const rotateBtn =
			dialog.querySelector<HTMLButtonElement>("[data-crop-rotate]")!;
		const resetBtn =
			dialog.querySelector<HTMLButtonElement>("[data-crop-reset]")!;
		const zoomLabel = dialog.querySelector<HTMLElement>(
			"[data-crop-zoom-value]",
		)!;
		const applyBtn =
			dialog.querySelector<HTMLButtonElement>("[data-crop-apply]")!;

		let settled = false;
		let baseScale = 1;
		let zoom = 1;
		let targetZoom = 1;
		let rotation = 0;
		let zoomSpring: SpringHandle | null = null;
		let offsetX = 0;
		let offsetY = 0;
		let natW = 0;
		let natH = 0;

		const effectiveDims = () =>
			rotation % 180 === 0 ? { w: natW, h: natH } : { w: natH, h: natW };

		const recomputeBaseScale = () => {
			const fw = frame.clientWidth || 240;
			const fh = frame.clientHeight || 240;
			const { w, h } = effectiveDims();
			if (!w || !h) return;
			baseScale = Math.max(fw / w, fh / h);
		};

		const finish = (result: File | null) => {
			if (settled) return;
			settled = true;
			zoomSpring?.cancel();
			URL.revokeObjectURL(objectUrl);
			if (dialog.open) dialog.close();
			dialog.remove();
			resolve(result);
		};

		const clampOffsets = () => {
			const fw = frame.clientWidth;
			const fh = frame.clientHeight;
			const { w, h } = effectiveDims();
			const dispW = w * baseScale * zoom;
			const dispH = h * baseScale * zoom;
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
			img.style.transform = `translate(calc(-50% + ${offsetX}px), calc(-50% + ${offsetY}px)) rotate(${rotation}deg)`;
			zoomInput.value = zoom.toFixed(2);
			zoomLabel.textContent = `${zoom.toFixed(1)}×`;
		};

		const applyZoomImmediate = (nextZoom: number) => {
			const clamped = Math.max(1, Math.min(4, nextZoom));
			const ratio = clamped / zoom;
			zoom = clamped;
			offsetX *= ratio;
			offsetY *= ratio;
			renderTransform();
		};

		const animateZoomTo = (nextZoom: number) => {
			targetZoom = Math.max(1, Math.min(4, nextZoom));
			zoomSpring?.cancel();
			zoomSpring = animateSpring({
				from: zoom,
				to: targetZoom,
				config: { ...SPRING_PRESETS.snappy, precision: 0.002 },
				onUpdate(value) {
					applyZoomImmediate(value);
				},
				onComplete() {
					zoomSpring = null;
				},
			});
		};

		const resetCrop = () => {
			zoomSpring?.cancel();
			rotation = 0;
			recomputeBaseScale();
			zoom = 1;
			targetZoom = 1;
			offsetX = 0;
			offsetY = 0;
			renderTransform();
		};

		img.addEventListener("load", () => {
			natW = img.naturalWidth;
			natH = img.naturalHeight;
			resetCrop();
		});
		img.addEventListener("error", () => finish(null));
		img.src = objectUrl;

		zoomInput.addEventListener("input", () => {
			zoomSpring?.cancel();
			const val = Number(zoomInput.value) || 1;
			targetZoom = val;
			applyZoomImmediate(val);
		});
		zoomOutBtn.addEventListener("click", () =>
			animateZoomTo(targetZoom - 0.25),
		);
		zoomInBtn.addEventListener("click", () =>
			animateZoomTo(targetZoom + 0.25),
		);
		rotateBtn.addEventListener("click", () => {
			zoomSpring?.cancel();
			rotation = (rotation + 90) % 360;
			recomputeBaseScale();
			renderTransform();
		});
		resetBtn.addEventListener("click", resetCrop);
		stage.addEventListener("dblclick", resetCrop);

		stage.addEventListener(
			"wheel",
			(event) => {
				event.preventDefault();
				const delta = event.deltaY < 0 ? 0.16 : -0.16;
				animateZoomTo(targetZoom + delta);
			},
			{ passive: false },
		);

		stage.addEventListener("pointerdown", (event) => {
			if (event.button !== 0) return;
			event.preventDefault();
			const startX = event.clientX;
			const startY = event.clientY;
			const startOffX = offsetX;
			const startOffY = offsetY;
			stage.setPointerCapture(event.pointerId);

			const onMove = (moveEvent: PointerEvent) => {
				offsetX = startOffX + (moveEvent.clientX - startX);
				offsetY = startOffY + (moveEvent.clientY - startY);
				renderTransform();
			};
			const onUp = (upEvent: PointerEvent) => {
				if (stage.hasPointerCapture(upEvent.pointerId)) {
					stage.releasePointerCapture(upEvent.pointerId);
				}
				stage.removeEventListener("pointermove", onMove);
				stage.removeEventListener("pointerup", onUp);
				stage.removeEventListener("pointercancel", onUp);
			};
			stage.addEventListener("pointermove", onMove);
			stage.addEventListener("pointerup", onUp);
			stage.addEventListener("pointercancel", onUp);
		});

		dialog
			.querySelectorAll<HTMLButtonElement>("[data-crop-cancel]")
			.forEach((btn) =>
				btn.addEventListener("click", () => finish(null)),
			);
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
			const fw = frame.clientWidth || 240;
			const scale = baseScale * zoom;
			const dispW = natW * scale;
			const dispH = natH * scale;
			const k = options.outputWidth / fw;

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
			ctx.save();
			ctx.translate(
				options.outputWidth / 2 + offsetX * k,
				options.outputHeight / 2 + offsetY * k,
			);
			ctx.rotate((rotation * Math.PI) / 180);
			ctx.drawImage(
				img,
				(-dispW * k) / 2,
				(-dispH * k) / 2,
				dispW * k,
				dispH * k,
			);
			ctx.restore();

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
