import { ApiError, api } from "../../core/api/api.ts";

type Announcement = {
	title: string;
	body?: string | null;
	url?: string | null;
};

type TrendingPost = { id: number; title: string };

export function getAnnouncements() {
	return loadSidebarItems(
		() =>
			api.getCached<Announcement[]>(
				"/api/v1/announcements/active?limit=10",
			),
		import.meta.env.DEV
			? async () =>
					(await import("./sidebar-preview.ts")).sampleAnnouncements
			: undefined,
	);
}

export function getTrendingPosts() {
	return loadSidebarItems(
		async () => {
			const response = await api.getCached<{ content?: TrendingPost[] }>(
				"/api/v1/posts/trending?window=7d&limit=10",
			);
			return response.content ?? [];
		},
		import.meta.env.DEV
			? async () => (await import("./sidebar-preview.ts")).samplePosts
			: undefined,
	);
}

async function loadSidebarItems<T>(
	loadItems: () => Promise<T[]>,
	loadSample?: () => Promise<T[]>,
) {
	try {
		const items = await loadItems();
		if (items.length || !loadSample) return { items, sample: false };
	} catch (error) {
		if (!loadSample || !isUnavailable(error)) throw error;
	}
	return { items: await loadSample(), sample: true };
}

function isUnavailable(error: unknown) {
	return (
		error instanceof TypeError ||
		(error instanceof ApiError &&
			(error.status === 404 || error.status >= 500))
	);
}

export function showSampleLabel(container: HTMLElement, sample: boolean) {
	const label = container
		.closest("section")
		?.querySelector<HTMLElement>("[data-sample-label]");
	if (label) label.hidden = !sample;
}

export type { Announcement, TrendingPost };
