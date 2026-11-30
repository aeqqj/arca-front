import {
	htmlToText,
	htmlToTextSnippet,
} from "../../../shared/utils/htmlToText.ts";

export type CommunityPost = {
	id: number;
	postId?: number;
	version?: number;
	userId?: number;
	departmentId?: number;
	departmentName?: string;
	status?: string;
	rejectionReason?: string | null;
	isLatestVersion?: boolean;
	title?: string;
	content?: string;
	firstName?: string;
	lastName?: string;
	postTag?: string | null;
	subjects?: { id: number; name: string }[];
	createdAt?: string;
	updatedAt?: string;
	upvoteCount?: number;
	downvoteCount?: number;
	links?: { url: string; label?: string | null; position?: number }[];
	files?: {
		id: number;
		fileName: string;
		fileType?: string;
		fileSize?: number;
	}[];
};

export function postHref(rowId: number, sample = false): string {
	return `/post-page?${sample ? "sample" : "id"}=${encodeURIComponent(rowId)}`;
}

export function createPostCard(
	post: CommunityPost,
	detail = false,
): HTMLElement {
	const article = document.createElement("article");
	article.className =
		"flex min-w-0 flex-col gap-3 rounded-md border border-border bg-bg2 p-4 sm:p-5";
	article.dataset.postId = String(post.id);

	const meta = document.createElement("div");
	meta.className =
		"flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg4";
	const names = [post.firstName?.trim(), post.lastName?.trim()].filter(
		Boolean,
	);
	if (names.length) {
		const avatar = document.createElement("span");
		avatar.setAttribute("aria-hidden", "true");
		avatar.className =
			"grid size-7 shrink-0 place-items-center rounded-full border border-fg-link/15 bg-fg-link/10 font-semibold text-fg-link";
		avatar.textContent = names
			.map((name) => Array.from(name ?? "")[0])
			.join("")
			.toUpperCase();
		meta.append(avatar);
	}
	const author = document.createElement(post.userId ? "a" : "span");
	author.className = "font-medium text-fg2";
	if (author instanceof HTMLAnchorElement) {
		author.href = `/profile?id=${encodeURIComponent(String(post.userId))}`;
		author.classList.add("hover:text-fg-link", "hover:underline");
	}
	author.textContent = names.join(" ") || "Unknown author";
	meta.append(author);
	if (post.createdAt) {
		const value = new Date(post.createdAt);
		if (!Number.isNaN(value.getTime())) {
			const date = document.createElement("time");
			date.dateTime = post.createdAt;
			date.textContent = value.toLocaleDateString("en-US", {
				month: "short",
				day: "numeric",
				year: "numeric",
			});
			meta.append(date);
		}
	}

	const title = document.createElement(detail ? "h1" : "h2");
	title.className = `font-semibold leading-snug text-fg1 [overflow-wrap:anywhere] ${detail ? "text-2xl" : "text-lg"}`;
	const titleText = post.title || "Untitled post";
	if (detail) {
		title.textContent = titleText;
	} else {
		const link = document.createElement("a");
		link.href = postHref(post.id);
		link.className =
			"hover:text-fg-link hover:underline focus-visible:underline";
		link.textContent = titleText;
		title.append(link);
	}
	article.append(meta, title);

	if (post.content) {
		const body = document.createElement("p");
		body.className =
			"whitespace-pre-wrap text-sm leading-6 text-fg3 [overflow-wrap:anywhere]";
		body.textContent = detail
			? htmlToText(post.content)
			: htmlToTextSnippet(post.content);
		if (body.textContent) article.append(body);
	}

	const footer = document.createElement("div");
	footer.className =
		"flex flex-wrap items-center justify-between gap-2 pt-1 text-xs";
	const votes = document.createElement("span");
	votes.className = "text-fg4";
	votes.dataset.postVotes = "";
	setVoteSummary(votes, post.upvoteCount ?? 0, post.downvoteCount ?? 0);
	footer.append(votes);
	const tags = post.subjects?.map(({ name }) => name).filter(Boolean);
	const labels = tags?.length ? tags : post.postTag ? [post.postTag] : [];
	if (labels.length) {
		const group = document.createElement("div");
		group.className = "flex min-w-0 flex-wrap gap-1";
		for (const label of labels) {
			const tag = document.createElement("span");
			tag.className =
				"max-w-full rounded-full border border-fg-link/20 bg-fg-link/10 px-2.5 py-1 text-fg-link [overflow-wrap:anywhere]";
			tag.textContent = label;
			group.append(tag);
		}
		footer.append(group);
	}
	article.append(footer);
	return article;
}

export function setVoteSummary(element: HTMLElement, up: number, down: number) {
	const text = `${up} ${up === 1 ? "upvote" : "upvotes"} · ${down} ${down === 1 ? "downvote" : "downvotes"}`;
	if (element.textContent !== text) element.textContent = text;
}
