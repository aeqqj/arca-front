export interface TableSearchBarOptions {
	id?: string;
	placeholder?: string;
	value?: string;
}

function escapeAttribute(value: string): string {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll('"', "&quot;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;");
}

export function tableSearchBar({
	id = "table-search",
	placeholder = "Search...",
	value = "",
}: TableSearchBarOptions = {}) {
	return /* HTML */ `
		<div class="relative w-full">
			<i
				data-lucide="search"
				class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-fg3"
			></i>
			<input
				id="${id}"
				type="search"
				value="${escapeAttribute(value)}"
				placeholder="${escapeAttribute(placeholder)}"
				aria-label="${escapeAttribute(
					placeholder.replace(/\.{3}$|…$/, ""),
				)}"
				class="min-h-10 w-full rounded-xs border border-border bg-bg1 py-2 pl-9 pr-3 text-body-md text-fg2 outline-none transition-colors placeholder:text-fg-placeholder hover:bg-bg2/90 focus:border-fg4/40"
			/>
		</div>
	`;
}
