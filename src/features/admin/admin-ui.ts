import { initIcons } from "../../shared/icons.ts";
import { pageWatermark } from "../../shared/components/pageWatermark.ts";
import { pagination } from "./components/controls/pagination.ts";
import { adminHeader } from "./components/layout/adminHeader.ts";
import { adminSideBar } from "./components/layout/adminSideBar.ts";

export const PAGE_SIZE = 15;
export const controlClass =
	"arca-select min-w-0 text-body-md";
export const buttonClass =
	"inline-flex min-h-10 items-center justify-center rounded-xs border border-border bg-bg2 px-3.5 py-2 text-body-md font-medium text-fg2 transition-colors hover:bg-bg3 focus-visible:outline focus-visible:outline-fg4 disabled:opacity-40";

export function pageHeader(title: string, subtitle: string, actions = "") {
	return /* HTML */ `
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div class="min-w-0">
				<h2 class="text-2xl font-semibold tracking-tight text-fg1">
					${escapeHtml(title)}
				</h2>
				<p class="mt-1 text-body-md text-fg4">
					${escapeHtml(subtitle)}
				</p>
			</div>
			${actions ? `<div class="flex flex-wrap items-center gap-2.5">${actions}</div>` : ""}
		</div>
	`;
}

export function escapeHtml(value: unknown): string {
	return String(value ?? "")
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");
}

// Render only authored templates whose dynamic text/attributes were escaped first.
export function renderMarkup(node: HTMLElement, markup: string) {
	const range = document.createRange();
	range.selectNodeContents(node);
	node.replaceChildren(range.createContextualFragment(markup));
}

export function mountAdmin(title: string, content: string): HTMLElement {
	const app = document.querySelector<HTMLDivElement>("#app")!;
	renderMarkup(
		app,
		`<div class="h-full flex">${adminSideBar()}
		<div class="flex flex-col flex-1 min-w-0">${adminHeader(title)}
		<main class="admin-page-content">${content}${pageWatermark(title.toUpperCase())}</main></div></div>`,
	);
	const root = app.querySelector("main")!;
	initIcons(app);
	return root;
}

export function resultsMarkup(title: string) {
	return `<div data-message class="text-body-md text-fg3" role="status"></div>
		<div data-table class="admin-table-container" role="region" aria-label="${escapeHtml(title)} table" tabindex="0"></div>
		<div data-pagination></div>`;
}

export function actionButton(
	label: string,
	onClick: (button: HTMLButtonElement) => void,
) {
	const button = document.createElement("button");
	button.type = "button";
	button.className = buttonClass;
	button.textContent = label;
	button.addEventListener("click", () => onClick(button));
	return button;
}

export function showMessage(
	node: HTMLElement,
	message: string,
	retry?: () => void,
) {
	node.textContent = message;
	if (retry) {
		const retryButton = actionButton("Retry", retry);
		retryButton.classList.add("ml-2");
		node.append(retryButton);
	}
}

export function errorMessage(error: unknown) {
	return error instanceof Error ? error.message : "Request failed.";
}

export function setOptions(
	select: HTMLSelectElement,
	label: string,
	options: { value: string; label: string }[],
) {
	const previous = select.value;
	select.replaceChildren(
		new Option(label, ""),
		...options.map((option) => new Option(option.label, option.value)),
	);
	if (options.some((option) => option.value === previous))
		select.value = previous;
}

export function distinctOptions(values: (string | null | undefined)[]) {
	return [
		...new Set(values.filter((value): value is string => Boolean(value))),
	]
		.sort((a, b) => a.localeCompare(b))
		.map((value) => ({ value, label: value }));
}

export function pageCount(total: number) {
	return Math.max(1, Math.ceil(total / PAGE_SIZE));
}

export function renderPagination(
	node: HTMLElement,
	currentPage: number,
	totalItems: number,
	changePage: (page: number) => void,
) {
	renderMarkup(
		node,
		pagination({
			currentPage,
			totalItems,
			pageSize: PAGE_SIZE,
			showPageNumbers: pageCount(totalItems) <= 7,
		}),
	);
	node.querySelectorAll<HTMLButtonElement>("button[data-page]").forEach(
		(button) =>
			button.addEventListener("click", () => {
				const page = Number(button.dataset.page);
				if (!button.disabled && page !== currentPage) changePage(page);
			}),
	);
}

export function formatDate(value?: string | null) {
	const date = value ? new Date(value) : null;
	return date && Number.isFinite(date.getTime())
		? date.toLocaleDateString()
		: "—";
}

export function openDialog(root: HTMLElement, title: string) {
	const dialog = document.createElement("dialog");
	dialog.className =
		"arca-modal max-h-[90dvh] w-[min(32rem,calc(100%-2rem))] overflow-auto p-5";
	dialog.setAttribute("aria-labelledby", "admin-dialog-title");
	renderMarkup(
		dialog,
		`<div class="flex flex-col gap-4"><h2 id="admin-dialog-title" class="border-b border-border pb-3 text-lg font-semibold tracking-tight text-fg1">${escapeHtml(title)}</h2>
		<div data-body class="flex flex-col gap-3"></div><p role="status" data-status class="text-body-md empty:hidden"></p>
		<div class="flex justify-end gap-2 pt-1" data-footer></div></div>`,
	);
	const body = dialog.querySelector<HTMLElement>("[data-body]")!;
	const status = dialog.querySelector<HTMLElement>("[data-status]")!;
	dialog
		.querySelector("[data-footer]")!
		.append(actionButton("Close", () => dialog.close()));
	let busy = false;
	dialog.addEventListener("cancel", (event) => {
		if (busy) event.preventDefault();
	});
	dialog.addEventListener("close", () => dialog.remove());
	root.append(dialog);
	// Let the caller add the dialog's inputs before the browser chooses initial focus.
	queueMicrotask(() => {
		if (dialog.isConnected) dialog.showModal();
	});
	async function perform(
		request: () => Promise<unknown>,
		onSuccess: () => void,
		closeOnSuccess = true,
	) {
		if (busy) return;
		busy = true;
		const controls = [
			...dialog.querySelectorAll<
				| HTMLInputElement
				| HTMLButtonElement
				| HTMLSelectElement
				| HTMLTextAreaElement
			>("input, button, select, textarea"),
		].filter((control) => !control.disabled);
		controls.forEach((control) => {
			control.disabled = true;
		});
		showMessage(status, "Saving…");
		try {
			await request();
		} catch (error) {
			showMessage(status, errorMessage(error));
			return;
		} finally {
			busy = false;
			controls.forEach((control) => {
				control.disabled = false;
			});
		}
		if (!dialog.isConnected) return;
		if (closeOnSuccess) dialog.close();
		else showMessage(status, "");
		onSuccess();
	}
	return { body, status, perform };
}

export function field(
	label: string,
	name: string,
	value = "",
	options: { required?: boolean; type?: string; maxLength?: number } = {},
) {
	return `<label class="flex flex-col gap-1 text-body-md">${escapeHtml(label)}
		<input class="${controlClass}" name="${name}" type="${options.type ?? "text"}" value="${escapeHtml(value)}" ${options.required ? "required" : ""} ${options.maxLength ? `maxlength="${options.maxLength}"` : ""} /></label>`;
}

export function fieldValue(form: FormData, name: string) {
	return String(form.get(name) ?? "").trim();
}
