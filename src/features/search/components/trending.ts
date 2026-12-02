import { postHref } from "../../post/components/communityPost.ts";
import {
	getTrendingPosts,
	showSampleLabel,
	type TrendingPost,
} from "../../home/sidebar-data.ts";

export function trending() {
	return /* HTML */ `
		<section
			data-search-module="trending"
			hidden
			class="w-full min-w-0 rounded-xs border border-border bg-bg2 p-4 flex flex-col gap-3"
		>
			<div class="flex gap-2 items-center">
				<h2 class="text-fg2 text-title-md font-medium">Trending</h2>
				<span
					data-sample-label
					hidden
					class="ml-auto shrink-0 text-xs text-fg4"
					>Sample data</span
				>
			</div>
			<div
				id="search-trending"
				class="flex flex-col gap-3 text-body-md text-fg3"
			></div>
		</section>
	`;
}

export async function loadTrending(root: ParentNode = document) {
	const container = root.querySelector<HTMLElement>("#search-trending");
	const section = container?.closest("section");
	if (!container || !section) return;

	try {
		const { items, sample } = await getTrendingPosts();
		renderTrending(container, items, sample);
		showSampleLabel(container, sample);
		section.hidden = !items.length;
	} catch {
		section.hidden = true;
	}
}

function renderTrending(
	container: HTMLElement,
	items: TrendingPost[],
	sample: boolean,
) {
	container.replaceChildren(
		...items.map((item) => {
			const title = document.createElement("a");
			title.href = postHref(item.id, sample);
			title.className = "link";
			title.textContent = item.title;
			return title;
		}),
	);
}
