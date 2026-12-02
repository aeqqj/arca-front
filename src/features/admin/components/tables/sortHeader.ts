import { escapeHtml } from "../../admin-ui.ts";

export function sortHeader(
	label: string,
	field: string,
	sort: { field: string; direction: "asc" | "desc" },
) {
	const active = sort.field === field;
	const icon = sort.direction === "asc" ? "arrow-up" : "arrow-down";
	const ariaSort = sort.direction === "asc" ? "ascending" : "descending";
	return `<th data-sort="${escapeHtml(field)}"${active ? ` aria-sort="${ariaSort}"` : ""}>
		<button type="button" class="inline-flex items-center gap-1 whitespace-nowrap text-left focus-visible:outline focus-visible:outline-fg4">${escapeHtml(label)}${active ? `<i data-lucide="${icon}" class="size-3 shrink-0" aria-hidden="true"></i>` : ""}</button>
	</th>`;
}
