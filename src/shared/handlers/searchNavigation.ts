export type SearchSort = "newest" | "oldest" | "relevance" | "vote_score";

type SearchNavigationOptions = {
	query?: string;
	page?: number;
	sort?: SearchSort;
	subjectId?: string;
	replace?: boolean;
};

const SEARCH_PATH = "/search";

document.addEventListener("submit", (event) => {
	if (!(event.target instanceof HTMLFormElement)) return;
	const form = event.target;
	if (!form.matches("[data-post-search]")) return;
	event.preventDefault();
	const query = String(new FormData(form).get("q") ?? "");
	const currentPath = location.pathname.replace(/\/+$/, "") || "/";
	const currentSort =
		currentPath === SEARCH_PATH ? getSearchSort() : undefined;
	navigateToSearch({
		query,
		sort:
			currentSort === "relevance" && !query.trim()
				? undefined
				: currentSort,
		subjectId:
			currentPath === SEARCH_PATH || currentPath === "/"
				? getSubjectId()
				: undefined,
	});
});

export function navigateToSearch(options: SearchNavigationOptions): boolean {
	const nextUrl = buildSearchUrl(options);
	const currentUrl = `${window.location.pathname}${window.location.search}`;
	if (nextUrl === currentUrl) return false;

	if (options.replace) {
		window.history.replaceState({}, "", nextUrl);
	} else {
		window.history.pushState({}, "", nextUrl);
	}
	window.dispatchEvent(new PopStateEvent("popstate"));
	return true;
}

export function getSearchQuery(): string {
	return (
		new URLSearchParams(window.location.search)
			.get("q")
			?.trim()
			.slice(0, 200) ?? ""
	);
}

export function getSearchSort(): SearchSort | undefined {
	const value = new URLSearchParams(window.location.search).get("sort");
	return isSearchSort(value) ? value : undefined;
}

export function getSubjectId(): string | undefined {
	const value = new URLSearchParams(window.location.search).get("subject");
	return value && /^[1-9]\d*$/.test(value) ? value : undefined;
}

export function getSearchPage(): number {
	const value = Number.parseInt(
		new URLSearchParams(window.location.search).get("page") ?? "0",
		10,
	);
	return Number.isInteger(value) && value > 0 ? value : 0;
}

export function buildSearchUrl({
	query,
	page,
	sort,
	subjectId,
}: SearchNavigationOptions): string {
	return buildFeedUrl(SEARCH_PATH, { query, page, sort, subjectId });
}

export function buildFeedUrl(
	path: "/" | "/search",
	{ query = "", page = 0, sort, subjectId }: SearchNavigationOptions,
): string {
	const params = new URLSearchParams();
	const normalizedQuery = query.trim().slice(0, 200);
	const normalizedPage = Number.isInteger(page) && page > 0 ? page : 0;

	if (normalizedQuery) params.set("q", normalizedQuery);
	if (sort) params.set("sort", sort);
	if (subjectId) params.set("subject", subjectId);
	if (normalizedPage > 0) params.set("page", String(normalizedPage));

	const search = params.toString();
	return `${path}${search ? `?${search}` : ""}`;
}

function isSearchSort(value: string | null): value is SearchSort {
	return (
		value === "newest" ||
		value === "oldest" ||
		value === "relevance" ||
		value === "vote_score"
	);
}
