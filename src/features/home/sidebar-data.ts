import { ApiError, api } from "../../core/api/api.ts";
import { POST } from "../../core/api/endpoints.ts";
import { normalizePosts } from "../../core/api/normalizers.ts";
import { htmlToTextSnippet } from "../../shared/utils/htmlToText.ts";
import { postHref } from "../post/components/communityPost.ts";

type Announcement = {
	id: number;
	title: string;
	body?: string | null;
};

type TrendingPost = { id: number; title: string };

type PostSearchEnvelope = { content?: unknown[] };

export function getAnnouncements() {
	return loadSidebarItems(
		async () => {
			const response = await api.getCached<PostSearchEnvelope>(
				`${POST.SEARCH}?sort=newest&page=0&size=20`,
			);
			const posts = normalizePosts(response.content ?? []);
			return posts
				.filter(
					(post) =>
						Boolean(post.isAnnouncement) ||
						post.postTag?.toUpperCase() === "ANNOUNCEMENT",
				)
				.slice(0, 5)
				.map((post) => ({
					id: post.id,
					title: post.title?.trim() || "Untitled announcement",
					body: post.content
						? htmlToTextSnippet(post.content, 110) || null
						: null,
				}));
		},
		import.meta.env.DEV
			? async () =>
					(await import("./sidebar-preview.ts")).sampleAnnouncements
			: undefined,
		false,
	);
}

export function getTrendingPosts() {
	return loadSidebarItems(
		async () => {
			const response = await api.getCached<PostSearchEnvelope>(
				`${POST.SEARCH}?sort=vote_score&page=0&size=10`,
			);
			const posts = normalizePosts(response.content ?? []);
			return posts.slice(0, 5).map((post) => ({
				id: post.id,
				title: post.title?.trim() || "Untitled post",
			}));
		},
		import.meta.env.DEV
			? async () => (await import("./sidebar-preview.ts")).samplePosts
			: undefined,
	);
}

async function loadSidebarItems<T>(
	loadItems: () => Promise<T[]>,
	loadSample?: () => Promise<T[]>,
	sampleWhenEmpty = true,
) {
	try {
		const items = await loadItems();
		if (items.length || !loadSample || !sampleWhenEmpty) {
			return { items, sample: false };
		}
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

export function renderAnnouncementItems(
	container: HTMLElement,
	items: Announcement[],
	sample: boolean,
) {
	if (items.length === 0) {
		renderSidebarStatus(container, "No announcements right now.");
		return;
	}

	container.replaceChildren(
		...items.map((item) => {
			const wrapper = document.createElement("div");
			wrapper.className = "flex flex-col gap-1";

			const title = document.createElement("a");
			title.href = postHref(item.id, sample);
			title.className = "link font-medium text-fg2 hover:text-fg-link";
			title.textContent = item.title;
			wrapper.append(title);

			if (item.body) {
				const body = document.createElement("p");
				body.className = "text-fg5 whitespace-pre-wrap";
				body.textContent = item.body;
				wrapper.append(body);
			}
			return wrapper;
		}),
	);
}

export function renderSidebarStatus(container: HTMLElement, message: string) {
	const status = document.createElement("p");
	status.className = "text-fg4";
	status.setAttribute("role", "status");
	status.textContent = message;
	container.replaceChildren(status);
}

export type { Announcement, TrendingPost };
