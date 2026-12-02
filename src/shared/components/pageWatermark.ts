import { escapeHtml } from "../utils/escapeHtml.ts";

export function pageWatermark(label = "", color = "#f2f2f2"): string {
	return /* HTML */ `
		<div
			data-page-watermark
			aria-hidden="true"
			${label ? "" : "hidden"}
			class="pointer-events-none fixed right-8 bottom-4 z-0 hidden select-none font-bold leading-[0.82] tracking-tighter lg:block"
			style="font-size: clamp(4.75rem, 10vw, 8.75rem); opacity: 0.075; color: ${escapeHtml(color)};"
		>${escapeHtml(label)}</div>
	`;
}

export function setPageWatermark(
	root: ParentNode,
	label?: string,
	color = "#f2f2f2",
) {
	const el = root.querySelector<HTMLElement>("[data-page-watermark]");
	if (!el) return;
	if (!label) {
		el.hidden = true;
		el.textContent = "";
		return;
	}
	el.textContent = label;
	el.style.color = color;
	el.hidden = false;
}
