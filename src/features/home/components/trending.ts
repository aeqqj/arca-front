import { postHref } from "../../post/components/communityPost.ts";
import {
	getTrendingPosts,
	showSampleLabel,
	type TrendingPost,
} from "../sidebar-data.ts";

export function trending() {
	return /* HTML */ `
		<section
			data-home-module="trending"
			hidden
			class="w-full min-w-0 px-1 py-2 flex flex-col gap-3.5"
		>
			<div class="flex gap-2 items-center">
				<h2 class="text-fg1 text-title-md font-semibold">Trending</h2>
				<span
					data-sample-label
					hidden
					class="ml-auto shrink-0 text-xs text-fg4"
					>Sample data</span
				>
			</div>
			<div
				id="home-trending"
				class="flex flex-col gap-4 text-body-md text-fg3"
			></div>
		</section>
	`;
}

export async function loadTrending(root: ParentNode = document) {
	const container = root.querySelector<HTMLElement>("#home-trending");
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
		...items.map((item, index) => {
			const title = document.createElement("a");
			title.href = postHref(item.id, sample);
			title.className =
				"group flex items-baseline gap-2.5 text-fg3 transition-colors hover:text-fg1";

			const num = document.createElement("span");
			num.className =
				"shrink-0 font-mono text-xs tabular-nums text-fg5 transition-colors group-hover:text-fg-link";
			num.textContent = String(index + 1).padStart(2, "0");

			const label = document.createElement("span");
			label.className = "min-w-0 leading-snug";
			label.textContent = item.title;

			title.append(num, label);
			return title;
		}),
	);
}
