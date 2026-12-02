import { api } from "../../../core/api/api.ts";
import { VOTE } from "../../../core/api/endpoints.ts";
import { getSessionUser } from "../../../core/auth/session.ts";
import { openAuthPromptModal } from "../../../shared/components/authPromptModal.ts";
import { buildInlinePostMedia } from "../../../shared/components/postMedia.ts";
import { openSaveToVaultModal } from "../../../shared/components/saveToVaultModal.ts";
import { showToast } from "../../../shared/components/toast.ts";
import { SPRING_PRESETS, springPop } from "../../../shared/utils/spring.ts";
import { courseBadgeClass } from "../../../shared/utils/courseColors.ts";
import {
	htmlToText,
	htmlToTextSnippet,
} from "../../../shared/utils/htmlToText.ts";
import { applyVoteChange, readVote, type VoteType } from "../post-contract.ts";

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
	isAnnouncement?: boolean;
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

export function formatRelativeTime(iso?: string): string {
	if (!iso) return "";
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return "";
	const diffMs = Date.now() - date.getTime();
	const diffMin = Math.floor(diffMs / 60000);
	const diffHr = Math.floor(diffMin / 60);
	const diffDay = Math.floor(diffHr / 24);
	if (diffMin < 1) return "just now";
	if (diffMin < 60) return `${diffMin} ${diffMin === 1 ? "min" : "mins"} ago`;
	if (diffHr < 24) return `${diffHr} ${diffHr === 1 ? "hour" : "hours"} ago`;
	if (diffDay < 7) return `${diffDay} ${diffDay === 1 ? "day" : "days"} ago`;
	return date.toLocaleDateString("en-US", {
		month: "short",
		day: "numeric",
		year: "numeric",
	});
}

let cardMenuListenersBound = false;

function closeCardMenus() {
	document
		.querySelectorAll<HTMLElement>("[data-card-menu]")
		.forEach((menu) => {
			const panel = menu.querySelector<HTMLElement>(
				"[data-card-menu-panel]",
			);
			const trigger = menu.querySelector<HTMLButtonElement>(
				"[data-card-menu-trigger]",
			);
			if (!panel || panel.hidden) return;
			panel.hidden = true;
			trigger?.setAttribute("aria-expanded", "false");
		});
}

function ensureCardMenuListeners() {
	if (cardMenuListenersBound || typeof document === "undefined") return;
	cardMenuListenersBound = true;
	document.addEventListener("click", (event) => {
		const target = event.target instanceof Element ? event.target : null;
		if (!target) return;
		const trigger = target.closest<HTMLButtonElement>(
			"[data-card-menu-trigger]",
		);
		if (trigger) {
			const menu = trigger.closest<HTMLElement>("[data-card-menu]");
			const panel = menu?.querySelector<HTMLElement>(
				"[data-card-menu-panel]",
			);
			if (!panel) return;
			const willOpen = panel.hidden;
			closeCardMenus();
			panel.hidden = !willOpen;
			trigger.setAttribute("aria-expanded", String(willOpen));
			return;
		}
		if (!target.closest("[data-card-menu]")) {
			closeCardMenus();
		}
	});
	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape") closeCardMenus();
	});
	document.addEventListener(
		"pointermove",
		(event) => {
			const target = event.target instanceof Element ? event.target : null;
			const card = target?.closest<HTMLElement>(".arca-card-interactive");
			if (!card) return;
			const rect = card.getBoundingClientRect();
			card.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
			card.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
		},
		{ passive: true },
	);
}

function appendHighlightedText(
	target: HTMLElement,
	text: string,
	query?: string,
) {
	const trimmed = query?.trim();
	if (!trimmed) {
		target.textContent = text;
		return;
	}
	const terms = Array.from(
		new Set(
			trimmed
				.split(/\s+/)
				.map((t) => t.trim())
				.filter((t) => t.length >= 2),
		),
	);
	if (!terms.length) {
		target.textContent = text;
		return;
	}
	const escaped = terms
		.sort((a, b) => b.length - a.length)
		.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
	const regex = new RegExp(`(${escaped.join("|")})`, "gi");

	let lastIndex = 0;
	let match: RegExpExecArray | null;
	while ((match = regex.exec(text)) !== null) {
		if (match.index > lastIndex) {
			target.append(document.createTextNode(text.slice(lastIndex, match.index)));
		}
		const mark = document.createElement("mark");
		mark.className =
			"rounded-xs bg-fg-link/20 px-0.5 text-fg1";
		mark.textContent = match[0];
		target.append(mark);
		lastIndex = regex.lastIndex;
	}
	if (lastIndex < text.length) {
		target.append(document.createTextNode(text.slice(lastIndex)));
	}
}

export function createPostCard(
	post: CommunityPost,
	detail = false,
	highlightQuery?: string,
): HTMLElement {
	ensureCardMenuListeners();

	const article = document.createElement("article");
	article.className = detail
		? "arca-card flex min-w-0 flex-col gap-3.5 p-4 sm:p-5"
		: "arca-card-interactive flex min-w-0 flex-col gap-3.5 p-4 sm:p-5";

	if (!detail && post.id > 0) {
		article.classList.add("cursor-pointer");
		article.addEventListener("click", (event) => {
			if (
				event.defaultPrevented ||
				event.button !== 0 ||
				event.metaKey ||
				event.ctrlKey ||
				event.shiftKey ||
				event.altKey
			) {
				return;
			}
			if (window.getSelection()?.toString().trim()) return;
			const target = event.target instanceof Element ? event.target : null;
			if (
				target?.closest(
					'a, button, input, textarea, select, iframe, form, [role="menu"], [role="menuitem"], [data-card-menu], [data-yt-thumb]',
				)
			) {
				return;
			}
			const fromPath = window.location.pathname.replace(/\/+$/, "") || "/";
			const from = fromPath + window.location.search;
			window.history.pushState({ from }, "", postHref(post.id));
			window.dispatchEvent(new PopStateEvent("popstate"));
		});
	}
	article.dataset.postId = String(post.id);
	if (!detail && post.id > 0) {
		article.dataset.postHref = postHref(post.id);
	}

	const headerRow = document.createElement("div");
	headerRow.className = "flex items-start gap-3.5";

	const names = [post.firstName?.trim(), post.lastName?.trim()].filter(
		Boolean,
	);
	const initials =
		names
			.map((name) => Array.from(name ?? "")[0])
			.join("")
			.toUpperCase() || "?";

	const avatar = document.createElement(post.userId ? "a" : "span");
	avatar.className =
		"mt-0.5 grid size-12 shrink-0 place-items-center rounded-xs border border-border bg-bg4 text-sm font-semibold text-fg1";
	if (avatar instanceof HTMLAnchorElement && post.userId) {
		avatar.href = `/profile?id=${encodeURIComponent(String(post.userId))}`;
		avatar.setAttribute("aria-label", `${names.join(" ") || "Author"} profile`);
	} else {
		avatar.setAttribute("aria-hidden", "true");
	}
	avatar.textContent = initials;

	const headMain = document.createElement("div");
	headMain.className = "flex min-w-0 flex-1 flex-col gap-1";

	const metaTop = document.createElement("div");
	metaTop.className = "flex items-center justify-between gap-2";

	const authorMeta = document.createElement("div");
	authorMeta.className =
		"flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs text-fg4";

	const author = document.createElement(post.userId ? "a" : "span");
	author.className = "truncate font-medium text-fg3";
	if (author instanceof HTMLAnchorElement && post.userId) {
		author.href = `/profile?id=${encodeURIComponent(String(post.userId))}`;
		author.classList.add("hover:text-fg-link", "hover:underline");
	}
	author.textContent = names.join(" ") || "Unknown author";
	authorMeta.append(author);

	const relTime = formatRelativeTime(post.createdAt);
	if (relTime && post.createdAt) {
		const sep = document.createElement("span");
		sep.className = "text-fg5";
		sep.textContent = "·";
		sep.setAttribute("aria-hidden", "true");
		const date = document.createElement("time");
		date.dateTime = post.createdAt;
		date.className = "text-fg5";
		date.textContent = relTime;
		authorMeta.append(sep, date);
	}

	metaTop.append(authorMeta);

	if (!detail) {
		metaTop.append(createCardMenu(post));
	}

	const title = document.createElement(detail ? "h1" : "h2");
	title.className = `font-semibold leading-snug text-fg1 [overflow-wrap:anywhere] ${detail ? "text-2xl" : "text-base sm:text-lg"}`;
	const titleText = post.title || "Untitled post";
	if (detail) {
		appendHighlightedText(title, titleText, highlightQuery);
	} else {
		const link = document.createElement("a");
		link.href = postHref(post.id);
		link.className =
			"hover:text-fg-link hover:underline focus-visible:underline";
		appendHighlightedText(link, titleText, highlightQuery);
		title.append(link);
	}

	headMain.append(metaTop, title);
	headerRow.append(avatar, headMain);
	article.append(headerRow);

	if (post.content) {
		const body = document.createElement("p");
		body.className =
			"whitespace-pre-wrap text-sm leading-6 text-fg3 [overflow-wrap:anywhere]";
		const snippet = detail
			? htmlToText(post.content)
			: htmlToTextSnippet(post.content);
		if (snippet) {
			appendHighlightedText(body, snippet, highlightQuery);
			article.append(body);
		}
	}

	if (!detail) {
		const media = buildInlinePostMedia(
			post.links,
			post.files,
			postHref(post.id),
		);
		if (media.length) article.append(...media);
	}

	const footer = document.createElement("div");
	footer.className =
		"flex flex-wrap items-center justify-between gap-3 pt-1 text-xs";

	if (detail) {
		const votes = document.createElement("span");
		votes.className = "text-fg4";
		votes.dataset.postVotes = "";
		setVoteSummary(votes, post.upvoteCount ?? 0, post.downvoteCount ?? 0);
		footer.append(votes);
	} else {
		const leftActions = document.createElement("div");
		leftActions.className = "flex items-center gap-2";
		leftActions.append(
			createFeedVotePill(post),
			createFeedShareButton(post),
			createFeedSaveButton(post),
		);
		footer.append(leftActions);
	}

	const isAnnouncementPost =
		Boolean(post.isAnnouncement) ||
		post.postTag?.toUpperCase() === "ANNOUNCEMENT";
	const tags = post.subjects?.map(({ name }) => name).filter(Boolean);
	const rawLabels = tags?.length ? tags : post.postTag ? [post.postTag] : [];
	const labels = rawLabels.filter(
		(l) => l.toUpperCase() !== "ANNOUNCEMENT",
	);
	if (isAnnouncementPost || labels.length) {
		const group = document.createElement("div");
		group.className = "flex min-w-0 flex-wrap items-center gap-1.5";
		if (isAnnouncementPost) {
			const badge = document.createElement("span");
			badge.className =
				"inline-flex items-center gap-1 rounded-xs border border-fg-link/35 bg-fg-link/12 px-2 py-0.5 text-xs font-medium text-fg-link";
			badge.innerHTML = `<i data-lucide="pin" class="size-3 shrink-0" aria-hidden="true"></i><span>Announcement</span>`;
			group.append(badge);
		}
		for (const label of labels) {
			const tag = document.createElement("span");
			tag.className = courseBadgeClass(label);
			tag.textContent = label;
			group.append(tag);
		}
		footer.append(group);
	}
	article.append(footer);
	return article;
}

function createFeedVotePill(post: CommunityPost): HTMLElement {
	const pill = document.createElement("div");
	pill.className =
		"inline-flex h-9 items-center gap-1 rounded-xs border border-border bg-bg3 px-1";
	pill.setAttribute("role", "group");
	pill.setAttribute("aria-label", "Vote on post");

	const upvote = document.createElement("button");
	upvote.type = "button";
	upvote.className =
		"grid size-7 place-items-center rounded-xs text-fg3 transition-colors hover:bg-bg4 hover:text-good disabled:opacity-40";
	upvote.setAttribute("aria-label", "Upvote");
	upvote.setAttribute("aria-pressed", "false");
	const upIcon = document.createElement("i");
	upIcon.dataset.lucide = "arrow-up";
	upIcon.className = "size-4";
	upIcon.setAttribute("aria-hidden", "true");
	upvote.append(upIcon);

	const score = document.createElement("span");
	score.className =
		"min-w-7 text-center font-mono text-xs font-semibold tabular-nums text-fg2";
	score.setAttribute("aria-live", "polite");

	const downvote = document.createElement("button");
	downvote.type = "button";
	downvote.className =
		"grid size-7 place-items-center rounded-xs text-fg3 transition-colors hover:bg-bg4 hover:text-bad disabled:opacity-40";
	downvote.setAttribute("aria-label", "Downvote");
	downvote.setAttribute("aria-pressed", "false");
	const downIcon = document.createElement("i");
	downIcon.dataset.lucide = "arrow-down";
	downIcon.className = "size-4";
	downIcon.setAttribute("aria-hidden", "true");
	downvote.append(downIcon);

	let counts = { up: post.upvoteCount ?? 0, down: post.downvoteCount ?? 0 };
	let vote: VoteType | null = null;
	let busy = false;

	const render = () => {
		const net = counts.up - counts.down;
		score.textContent = String(net);
		score.title = `${counts.up} upvotes · ${counts.down} downvotes`;
		score.classList.toggle("text-good", vote === "UPVOTE");
		score.classList.toggle("text-bad", vote === "DOWNVOTE");
		score.classList.toggle("text-fg2", vote === null);
		pill.classList.toggle("border-good/35", vote === "UPVOTE");
		pill.classList.toggle("bg-good/10", vote === "UPVOTE");
		pill.classList.toggle("border-bad/35", vote === "DOWNVOTE");
		pill.classList.toggle("bg-bad/10", vote === "DOWNVOTE");
		pill.classList.toggle("bg-bg3", vote === null);

		upvote.disabled = busy;
		downvote.disabled = busy;
		upvote.setAttribute("aria-pressed", String(vote === "UPVOTE"));
		downvote.setAttribute("aria-pressed", String(vote === "DOWNVOTE"));
		upvote.classList.toggle("text-good", vote === "UPVOTE");
		downvote.classList.toggle("text-bad", vote === "DOWNVOTE");
	};
	render();

	const handleVote = async (type: VoteType) => {
		if (!getSessionUser()) {
			openAuthPromptModal("vote on posts");
			return;
		}
		if (busy) return;
		busy = true;
		render();
		try {
			let next: VoteType | null = null;
			if (vote === type) {
				await api.delete(VOTE.BY_POST(String(post.id)));
			} else {
				next = readVote(
					await api.post<unknown>(VOTE.BASE, {
						post_id: post.id,
						vote_type: type,
					}),
				);
			}
			if (!pill.isConnected) return;
			counts = applyVoteChange(counts, vote, next);
			vote = next;
			springPop(type === "UPVOTE" ? upvote : downvote, {
				scaleFrom: 0.9,
				config: SPRING_PRESETS.stiff,
			});
			springPop(score, { scaleFrom: 0.92, config: SPRING_PRESETS.stiff });
		} catch {
			if (pill.isConnected) {
				showToast("Could not update vote. Try again.", "error");
			}
		} finally {
			if (pill.isConnected) {
				busy = false;
				render();
			}
		}
	};

	upvote.addEventListener("click", () => void handleVote("UPVOTE"));
	downvote.addEventListener("click", () => void handleVote("DOWNVOTE"));

	pill.append(upvote, score, downvote);
	return pill;
}

function createFeedShareButton(post: CommunityPost): HTMLButtonElement {
	const button = document.createElement("button");
	button.type = "button";
	button.className =
		"grid size-9 place-items-center rounded-xs border border-border bg-bg3 text-fg3 transition-colors hover:bg-bg4 hover:text-fg1";
	button.setAttribute("aria-label", "Copy post link");
	button.title = "Copy post link";
	const icon = document.createElement("i");
	icon.dataset.lucide = "square-arrow-out-up-right";
	icon.className = "size-4";
	icon.setAttribute("aria-hidden", "true");
	button.append(icon);
	button.addEventListener("click", async () => {
		try {
			const fullUrl = new URL(
				postHref(post.id),
				window.location.origin,
			).href;
			await navigator.clipboard.writeText(fullUrl);
			springPop(button, { scaleFrom: 0.9, config: SPRING_PRESETS.stiff });
			showToast("Post link copied.");
		} catch {
			showToast("Could not copy link.", "error");
		}
	});
	return button;
}

function createFeedSaveButton(post: CommunityPost): HTMLButtonElement {
	const button = document.createElement("button");
	button.type = "button";
	button.dataset.feedSave = "";
	button.setAttribute("aria-label", "Save post to vault");
	button.title = "Save to Vault";
	button.className =
		"grid size-9 place-items-center rounded-xs border border-border bg-bg3 text-fg3 transition-colors hover:bg-bg4 hover:text-fg1";
	button.innerHTML = `<i data-lucide="bookmark" class="size-4" aria-hidden="true"></i>`;

	button.addEventListener("click", () => {
		if (!getSessionUser()) {
			openAuthPromptModal("save posts to your vault");
			return;
		}
		if (post.id <= 0) return;
		void openSaveToVaultModal(post.id, {
			onChanged(saved) {
				button.classList.toggle("text-fg-link", saved);
				button.classList.toggle("text-fg3", !saved);
				button.classList.toggle("border-fg-link/35", saved);
				button.classList.toggle("border-border", !saved);
				const svg = button.querySelector("svg");
				svg?.classList.toggle("fill-current", saved);
				springPop(button, {
					scaleFrom: 0.9,
					config: SPRING_PRESETS.stiff,
				});
			},
		});
	});
	return button;
}

function createCardMenu(post: CommunityPost): HTMLElement {
	const wrapper = document.createElement("div");
	wrapper.className = "relative shrink-0";
	wrapper.dataset.cardMenu = "";

	const trigger = document.createElement("button");
	trigger.type = "button";
	trigger.dataset.cardMenuTrigger = "";
	trigger.setAttribute("aria-haspopup", "menu");
	trigger.setAttribute("aria-expanded", "false");
	trigger.setAttribute("aria-label", "Post options");
	trigger.className =
		"grid size-7 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg4 hover:text-fg1";
	const icon = document.createElement("i");
	icon.dataset.lucide = "ellipsis";
	icon.className = "size-4";
	icon.setAttribute("aria-hidden", "true");
	trigger.append(icon);

	const panel = document.createElement("div");
	panel.dataset.cardMenuPanel = "";
	panel.setAttribute("role", "menu");
	panel.hidden = true;
	panel.className = "arca-menu absolute right-0 top-full z-30 mt-1.5 w-44";

	const openLink = document.createElement("a");
	openLink.href = postHref(post.id);
	openLink.setAttribute("role", "menuitem");
	openLink.className = "arca-menu-item min-h-8 text-xs";
	openLink.textContent = "Open post";
	openLink.addEventListener("click", closeCardMenus);

	const saveBtn = document.createElement("button");
	saveBtn.type = "button";
	saveBtn.setAttribute("role", "menuitem");
	saveBtn.className = "arca-menu-item min-h-8 text-xs";
	saveBtn.textContent = "Save post";
	saveBtn.addEventListener("click", () => {
		closeCardMenus();
		if (!getSessionUser()) {
			openAuthPromptModal("save posts to your vault");
			return;
		}
		if (post.id > 0) void openSaveToVaultModal(post.id);
	});

	const copyBtn = document.createElement("button");
	copyBtn.type = "button";
	copyBtn.setAttribute("role", "menuitem");
	copyBtn.className = "arca-menu-item min-h-8 text-xs";
	copyBtn.textContent = "Copy link";
	copyBtn.addEventListener("click", async () => {
		try {
			const fullUrl = new URL(
				postHref(post.id),
				window.location.origin,
			).href;
			await navigator.clipboard.writeText(fullUrl);
			showToast("Post link copied.");
			closeCardMenus();
		} catch {
			showToast("Could not copy link.", "error");
		}
	});

	panel.append(openLink, saveBtn, copyBtn);
	wrapper.append(trigger, panel);
	return wrapper;
}

export function setVoteSummary(element: HTMLElement, up: number, down: number) {
	const text = `${up} ${up === 1 ? "upvote" : "upvotes"} · ${down} ${down === 1 ? "downvote" : "downvotes"}`;
	if (element.textContent !== text) element.textContent = text;
}
