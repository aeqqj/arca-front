import { initIcons } from "../../shared/icons.ts";
import { showToast } from "../../shared/components/toast.ts";
import {
	PAGE_SIZE,
	errorMessage,
	pageCount,
	renderMarkup,
	renderPagination,
	showMessage,
} from "./admin-ui.ts";

type Sort = { field: string; direction: "asc" | "desc" };

export function localTable<Row>(
	root: HTMLElement,
	label: string,
	options: {
		fetch: () => Promise<Row[]>;
		filter: (row: Row) => boolean;
		sortValue: (row: Row, field: string) => string | number;
		onData?: (rows: Row[]) => void;
		template: (rows: Row[], sort: Sort) => string;
		bind: (
			table: HTMLElement,
			rows: Row[],
			sortBy: (field: string) => void,
		) => void;
	},
) {
	const table = root.querySelector<HTMLElement>("[data-table]")!;
	const message = root.querySelector<HTMLElement>("[data-message]")!;
	const pagination = root.querySelector<HTMLElement>("[data-pagination]")!;
	let rows: Row[] | null = null;
	let page = 1;
	let revision = 0;
	let sort: Sort = { field: "id", direction: "asc" };

	function render() {
		if (!rows) return;
		const matched = rows.filter(options.filter).sort((a, b) => {
			const left = options.sortValue(a, sort.field);
			const right = options.sortValue(b, sort.field);
			const comparison =
				typeof left === "number" && typeof right === "number"
					? left - right
					: String(left).localeCompare(String(right), undefined, {
							sensitivity: "base",
							numeric: true,
						});
			return sort.direction === "asc" ? comparison : -comparison;
		});
		page = Math.min(pageCount(matched.length), page);
		const visible = matched.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
		table.hidden = false;
		renderMarkup(table, options.template(visible, sort));
		initIcons(table);
		options.bind(table, visible, (field) => {
			sort = {
				field,
				direction:
					sort.field === field && sort.direction === "asc"
						? "desc"
						: "asc",
			};
			page = 1;
			render();
			table
				.querySelector<HTMLButtonElement>(
					`[data-sort="${CSS.escape(field)}"] button`,
				)
				?.focus();
		});
		renderPagination(pagination, page, matched.length, (next) => {
			page = next;
			render();
		});
	}

	async function load(success?: string) {
		if (success) showToast(success);
		const version = ++revision;
		rows = null;
		table.hidden = true;
		table.replaceChildren();
		pagination.replaceChildren();
		showMessage(message, `Loading ${label}…`);
		try {
			const result = await options.fetch();
			if (version !== revision || !root.isConnected) return;
			options.onData?.(result);
			rows = result;
			render();
			showMessage(message, "");
		} catch (error) {
			if (version !== revision || !root.isConnected) return;
			showMessage(
				message,
				`Could not load ${label}: ${errorMessage(error)}`,
				() => void load(),
			);
		}
	}

	for (const control of root.querySelectorAll(
		"[data-filter], input[type=search]",
	)) {
		control.addEventListener(
			control instanceof HTMLInputElement ? "input" : "change",
			() => {
				page = 1;
				render();
			},
		);
	}
	return { load };
}
