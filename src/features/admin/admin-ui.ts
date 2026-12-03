import { api } from "../../core/api/api.ts";
import { initIcons } from "../../shared/icons.ts";
import { pageWatermark } from "../../shared/components/pageWatermark.ts";
import { POSTS, requireList } from "./admin-contracts.ts";
import { pagination } from "./components/controls/pagination.ts";
import { adminHeader } from "./components/layout/adminHeader.ts";
import { adminSideBar } from "./components/layout/adminSideBar.ts";

export const PAGE_SIZE = 15;
export const controlClass =
	"arca-select min-w-0 text-body-md";
export const inputClass =
	"min-h-10 w-full min-w-0 rounded-xs border border-border bg-bg3 px-3 py-2 text-sm text-fg1 placeholder:text-fg-placeholder transition-colors hover:border-white/16 focus-visible:border-fg3 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-fg4 disabled:cursor-not-allowed disabled:opacity-50";
export const buttonClass =
	"inline-flex min-h-10 items-center justify-center rounded-xs border border-border bg-bg2 px-3.5 py-2 text-body-md font-medium text-fg2 transition-colors hover:bg-bg3 focus-visible:outline focus-visible:outline-fg4 disabled:opacity-40";
export const dangerButtonClass =
	"inline-flex min-h-10 items-center justify-center rounded-xs border border-bad/40 bg-bad/15 px-3.5 py-2 text-body-md font-medium text-bad transition-colors hover:border-bad/60 hover:bg-bad/25 focus-visible:outline focus-visible:outline-bad disabled:opacity-40";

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
	bindAdminDrawer(app);
	void refreshPendingBadge(app);
	return root;
}

function bindAdminDrawer(scope: ParentNode) {
	const trigger = scope.querySelector<HTMLButtonElement>(
		"[data-admin-nav-trigger]",
	);
	const drawerRoot = scope.querySelector<HTMLElement>(
		"[data-admin-drawer-root]",
	);
	if (!trigger || !drawerRoot) return;
	const backdrop = scope.querySelector<HTMLElement>(
		"[data-admin-drawer-backdrop]",
	);
	const closeBtn = scope.querySelector<HTMLButtonElement>(
		"[data-admin-drawer-close]",
	);
	const setOpen = (open: boolean) => {
		drawerRoot.hidden = !open;
		trigger.setAttribute("aria-expanded", String(open));
	};
	trigger.addEventListener("click", () =>
		setOpen(Boolean(drawerRoot.hidden)),
	);
	backdrop?.addEventListener("click", () => setOpen(false));
	closeBtn?.addEventListener("click", () => setOpen(false));
	drawerRoot
		.querySelectorAll("[data-admin-drawer-link]")
		.forEach((link) =>
			link.addEventListener("click", () => setOpen(false)),
		);
	const onKeyDown = (event: KeyboardEvent) => {
		if (!drawerRoot.isConnected) {
			document.removeEventListener("keydown", onKeyDown);
			return;
		}
		if (event.key === "Escape" && !drawerRoot.hidden) {
			setOpen(false);
			trigger.focus();
		}
	};
	document.addEventListener("keydown", onKeyDown);
}

export async function refreshPendingBadge(
	scope: ParentNode = document,
): Promise<void> {
	const badges = scope.querySelectorAll<HTMLElement>("[data-pending-badge]");
	if (!badges.length) return;
	try {
		const list = requireList(await api.get(`${POSTS}/pending`));
		badges.forEach((badge) => {
			if (!badge.isConnected) return;
			if (list.length > 0) {
				badge.textContent = String(list.length);
				badge.hidden = false;
			} else {
				badge.hidden = true;
			}
		});
	} catch {
		// Silently ignore if pending count cannot be fetched
	}
}

export function renderTableSkeleton(
	table: HTMLElement,
	columns = 5,
	rows = 6,
): void {
	table.hidden = false;
	const headerCells = Array.from(
		{ length: columns },
		() => `<th><div class="arca-shimmer h-3.5 w-20 rounded-xs"></div></th>`,
	).join("");
	const bodyRows = Array.from({ length: rows }, (_, r) => {
		const cells = Array.from({ length: columns }, (_, c) => {
			const width = c === 0 ? "w-10" : (r + c) % 2 === 0 ? "w-32" : "w-24";
			return `<td><div class="arca-shimmer h-4 ${width} rounded-xs"></div></td>`;
		}).join("");
		return `<tr>${cells}</tr>`;
	}).join("");
	renderMarkup(
		table,
		`<table class="data-table" aria-busy="true"><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table>`,
	);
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
		"arca-modal max-h-[90dvh] w-[min(30rem,calc(100%-2rem))] overflow-auto p-0";
	dialog.setAttribute("aria-labelledby", "admin-dialog-title");
	renderMarkup(
		dialog,
		`<div class="flex flex-col">
			<header class="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
				<h2 id="admin-dialog-title" class="text-base font-semibold tracking-tight text-fg1">${escapeHtml(title)}</h2>
				<button type="button" data-dialog-x aria-label="Close" class="grid size-8 shrink-0 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg3 hover:text-fg1">
					<i data-lucide="x" class="size-4" aria-hidden="true"></i>
				</button>
			</header>
			<div data-body class="flex flex-col gap-3 px-5 py-4 text-sm text-fg3"></div>
			<p role="status" data-status class="px-5 text-xs text-bad empty:hidden"></p>
			<div class="flex items-center justify-end gap-2 border-t border-border px-5 py-3.5" data-footer></div>
		</div>`,
	);
	const body = dialog.querySelector<HTMLElement>("[data-body]")!;
	const footer = dialog.querySelector<HTMLElement>("[data-footer]")!;
	const status = dialog.querySelector<HTMLElement>("[data-status]")!;
	const closeBtn = actionButton("Close", () => dialog.close());
	footer.append(closeBtn);
	dialog
		.querySelector("[data-dialog-x]")
		?.addEventListener("click", () => dialog.close());
	let busy = false;
	dialog.addEventListener("cancel", (event) => {
		if (busy) event.preventDefault();
	});
	dialog.addEventListener("click", (event) => {
		if (event.target === dialog && !busy) dialog.close();
	});
	dialog.addEventListener("close", () => dialog.remove());
	root.append(dialog);
	initIcons(dialog);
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
	return { body, footer, status, perform, close: () => dialog.close() };
}

export function field(
	label: string,
	name: string,
	value = "",
	options: { required?: boolean; type?: string; maxLength?: number } = {},
) {
	return `<label class="flex flex-col gap-1.5 text-xs font-medium text-fg3">${escapeHtml(label)}
		<input class="${inputClass}" name="${name}" type="${options.type ?? "text"}" value="${escapeHtml(value)}" ${options.required ? "required" : ""} ${options.maxLength ? `maxlength="${options.maxLength}"` : ""} /></label>`;
}

export function fieldValue(form: FormData, name: string) {
	return String(form.get(name) ?? "").trim();
}
