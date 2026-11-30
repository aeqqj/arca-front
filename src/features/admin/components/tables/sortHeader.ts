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
		<button type="button" class="text-left focus-visible:outline focus-visible:outline-fg4">${escapeHtml(label)}${active ? `<i data-lucide="${icon}" class="inline ml-1 size-3" aria-hidden="true"></i>` : ""}</button>
	</th>`;
}
