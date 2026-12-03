import { ApiError, api, apiUrl } from "../../core/api/api.ts";
import { FILE, POST, USER } from "../../core/api/endpoints.ts";
import { normalizePost, normalizePosts } from "../../core/api/normalizers.ts";
import { getSessionUser, type SessionUser } from "../../core/auth/session.ts";
import { resolveUserMediaUrl } from "../../shared/utils/userMedia.ts";
import { header } from "../../shared/components/header.ts";
import {
	pageWatermark,
	setPageWatermark,
} from "../../shared/components/pageWatermark.ts";
import { extractYoutubeId } from "../../shared/components/link.ts";
import {
	createImageCarousel,
	createLinkCard,
	createYoutubeEmbedCard,
	formatFileSize,
	parseHttpUrl,
} from "../../shared/components/postMedia.ts";
import { isImageFileName } from "./post-contract.ts";
import { showToast } from "../../shared/components/toast.ts";
import { bindYoutubeLinks } from "../../shared/handlers/youtubeHandler.ts";
import { initIcons } from "../../shared/icons.ts";
import {
	courseBadgeClass,
	getCourseAbbreviation,
	getCourseAccentHex,
	getCourseDotClass,
	getCourseGlowColor,
} from "../../shared/utils/courseColors.ts";
import { htmlToText } from "../../shared/utils/htmlToText.ts";
import {
	formatRelativeTime,
	postHref,
	type CommunityPost,
} from "./components/communityPost.ts";
import { mountPostActions, postStatusLabel } from "./components/postActions.ts";

export function PostPage() {
	const app = document.querySelector<HTMLDivElement>("#app")!;
	const params = new URLSearchParams(location.search);
	const id = params.get("id");
	const previous = history.state?.from;
	const hasFeedHistory =
		typeof previous === "string" &&
		/^(?:\/|\/search)(?:\?[^#]*)?$/.test(previous);
	const from = hasFeedHistory ? previous : "/";
	const backLabel = from.startsWith("/search")
		? "Back to search"
		: "Back to feed";

	app.innerHTML = /* HTML */ `
		<div class="flex h-full flex-col">
			${header()}
			<div
				class="h-0.5 w-full shrink-0 bg-transparent"
				aria-hidden="true"
			>
				<div
					data-read-progress
					class="h-full w-0 bg-fg-link transition-[width] duration-75"
				></div>
			</div>
			<div class="community-scroll" data-post-scroll>
				<div
					class="mx-auto grid w-full max-w-[82rem] grid-cols-1 items-start gap-7 xl:grid-cols-[minmax(0,1fr)_22rem]"
				>
					<div
						class="flex min-w-0 flex-col gap-4 md:flex-row md:items-start md:gap-5"
					>
						<div
							class="flex shrink-0 flex-row flex-wrap items-center justify-between gap-2.5 md:sticky md:top-0 md:flex-col md:justify-start md:gap-3"
						>
							<a
								id="post-back"
								aria-label="${backLabel}"
								title="${backLabel}"
								class="grid size-10 shrink-0 place-items-center rounded-xs border border-border bg-bg2 text-fg2 transition-colors hover:bg-bg3 hover:text-fg1 md:size-12"
							>
								<i
									data-lucide="arrow-left"
									class="size-5"
									aria-hidden="true"
								></i>
							</a>
							<div
								id="post-action-rail"
								class="flex flex-row flex-wrap items-center gap-2 md:flex-col md:gap-3"
							></div>
						</div>
						<main
							id="post-detail"
							class="flex min-w-0 flex-1 flex-col gap-5"
						></main>
					</div>
					<aside
						id="post-author-rail"
						aria-label="Author information"
						class="flex min-w-0 flex-col gap-5 xl:sticky xl:top-0"
					></aside>
				</div>
				${pageWatermark("POST")}
			</div>
		</div>
	`;

	const back = app.querySelector<HTMLAnchorElement>("#post-back")!;
	const scrollContainer =
		app.querySelector<HTMLElement>("[data-post-scroll]")!;
	const progressBar = app.querySelector<HTMLElement>("[data-read-progress]")!;
	scrollContainer.addEventListener(
		"scroll",
		() => {
			const max =
				scrollContainer.scrollHeight - scrollContainer.clientHeight;
			const pct =
				max > 0
					? Math.min(
							100,
							Math.max(
								0,
								(scrollContainer.scrollTop / max) * 100,
							),
						)
					: 0;
			progressBar.style.width = `${pct}%`;
		},
		{ passive: true },
	);
	back.href = from;
	if (hasFeedHistory) {
		back.addEventListener("click", (event) => {
			if (
				event.button !== 0 ||
				event.metaKey ||
				event.ctrlKey ||
				event.shiftKey ||
				event.altKey
			)
				return;
			event.preventDefault();
			history.back();
		});
	}
	initIcons(app);

	const detail = app.querySelector<HTMLElement>("#post-detail")!;
	const rail = app.querySelector<HTMLElement>("#post-action-rail")!;
	const authorRail = app.querySelector<HTMLElement>("#post-author-rail")!;

	if (import.meta.env.DEV && params.has("sample")) {
		void loadSamplePost(detail, params.get("sample"));
		return;
	}
	if (!id || !/^[1-9]\d*$/.test(id)) {
		showMessage(detail, "Post not found.");
		return;
	}
	void loadPost(detail, rail, authorRail, id);
}

async function loadSamplePost(detail: HTMLElement, id: string | null) {
	const { samplePosts } = await import("../home/sidebar-preview.ts");
	if (!detail.isConnected) return;
	const post = samplePosts.find((item) => String(item.id) === id);
	if (!post) {
		showMessage(detail, "Sample post not found.");
		return;
	}
	const label = document.createElement("p");
	label.className = "text-sm text-fg4";
	label.textContent = "Sample post";
	const { article } = createSinglePostArticle(post);
	detail.replaceChildren(label, article);
}

async function loadPost(
	detail: HTMLElement,
	rail: HTMLElement,
	authorRail: HTMLElement,
	id: string,
) {
	detail.innerHTML = /* HTML */ `
		<div class="arca-card flex flex-col gap-5 p-6 sm:p-8" aria-busy="true">
			<span class="sr-only" role="status">Loading post…</span>
			<div class="flex items-center gap-3">
				<div class="arca-shimmer h-5 w-24 rounded-xs"></div>
				<div class="arca-shimmer h-4 w-36 rounded-xs"></div>
			</div>
			<div class="arca-shimmer h-8 w-3/4 rounded-xs"></div>
			<div class="flex flex-col gap-2.5">
				<div class="arca-shimmer h-4 w-full rounded-xs"></div>
				<div class="arca-shimmer h-4 w-11/12 rounded-xs"></div>
				<div class="arca-shimmer h-4 w-2/3 rounded-xs"></div>
			</div>
			<div class="arca-shimmer h-52 w-full rounded-xs"></div>
		</div>
	`;
	rail.replaceChildren();
	authorRail.replaceChildren();
	try {
		const post = normalizePost(await api.get<unknown>(POST.BY_ID(id)));
		if (!detail.isConnected) return;
		if (post.id !== Number(id)) throw new Error("Invalid post response");

		const { article, manageSlot, statusSlot } =
			createSinglePostArticle(post);
		addRevisionStatus(article, post);
		detail.replaceChildren(article);
		addResources(detail, post);
		bindYoutubeLinks(detail);
		initIcons(detail);

		void mountPostActions(
			{ rail, manageSlot, statusSlot },
			detail,
			post,
			() => {
				rail.replaceChildren();
				showMessage(detail, "Post deleted.");
				detail.querySelector("p")?.focus();
			},
		);

		if (post.userId) {
			void loadAuthorSidebar(authorRail, post);
		}
	} catch (error) {
		if (!detail.isConnected) return;
		if (error instanceof ApiError && error.status === 404) {
			showMessage(detail, "Post not found.");
			return;
		}
		showMessage(detail, "The post could not be loaded.");
		const retry = document.createElement("button");
		retry.type = "button";
		retry.className = "w-fit text-sm text-fg-link underline";
		retry.textContent = "Try again";
		retry.addEventListener(
			"click",
			() => void loadPost(detail, rail, authorRail, id),
		);
		detail.append(retry);
	}
}

function createSinglePostArticle(post: CommunityPost) {
	const article = document.createElement("article");
	article.className = "arca-card flex min-w-0 flex-col gap-5 p-4 sm:p-7";
	article.dataset.postId = String(post.id);

	const primaryCourse = post.subjects?.[0]?.name || post.postTag || undefined;
	const scrollEl = document.querySelector<HTMLElement>("[data-post-scroll]");
	if (scrollEl && primaryCourse) {
		scrollEl.style.setProperty(
			"--arca-glow",
			getCourseGlowColor(primaryCourse),
		);
		setPageWatermark(
			scrollEl,
			getCourseAbbreviation(primaryCourse),
			getCourseAccentHex(primaryCourse),
		);
	}
	const progressEl = document.querySelector<HTMLElement>(
		"[data-read-progress]",
	);
	if (progressEl && primaryCourse) {
		progressEl.className = `h-full w-0 transition-[width] duration-75 ${getCourseDotClass(primaryCourse)}`;
	}

	const headerRow = document.createElement("div");
	headerRow.className = "flex items-start justify-between gap-3";

	const authorBlock = document.createElement("div");
	authorBlock.className = "flex min-w-0 items-center gap-3.5";

	const names = [post.firstName?.trim(), post.lastName?.trim()].filter(
		Boolean,
	);
	const initials =
		names
			.map((name) => Array.from(name ?? "")[0])
			.join("")
			.toUpperCase() || "?";

	const avatar = document.createElement("span");
	avatar.setAttribute("aria-hidden", "true");
	avatar.className =
		"grid size-12 shrink-0 place-items-center rounded-xs border border-border bg-bg4 text-base font-semibold text-fg1";
	avatar.textContent = initials;

	const metaCopy = document.createElement("div");
	metaCopy.className = "flex min-w-0 flex-col gap-0.5";

	const author = document.createElement(post.userId ? "a" : "span");
	author.className = "truncate text-base font-medium text-fg1";
	if (author instanceof HTMLAnchorElement) {
		author.href = `/profile?id=${encodeURIComponent(String(post.userId))}`;
		author.classList.add("hover:text-fg-link", "hover:underline");
	}
	author.textContent = names.join(" ") || "Unknown author";
	metaCopy.append(author);

	if (post.createdAt) {
		const value = new Date(post.createdAt);
		if (!Number.isNaN(value.getTime())) {
			const date = document.createElement("time");
			date.dateTime = post.createdAt;
			date.className = "text-sm text-fg4";
			date.title = value.toLocaleString("en-US", {
				month: "short",
				day: "numeric",
				year: "numeric",
				hour: "numeric",
				minute: "2-digit",
			});
			date.textContent = formatRelativeTime(post.createdAt);
			metaCopy.append(date);
		}
	}

	authorBlock.append(avatar, metaCopy);

	const manageSlot = document.createElement("div");
	manageSlot.className = "flex shrink-0 flex-wrap items-center gap-2";

	headerRow.append(authorBlock, manageSlot);

	const title = document.createElement("h1");
	title.className =
		"text-2xl font-semibold leading-snug tracking-tight text-fg1 sm:text-[1.75rem] [overflow-wrap:anywhere]";
	title.textContent = post.title || "Untitled post";

	article.append(headerRow, title);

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
		group.className = "flex min-w-0 flex-wrap items-center gap-2 text-sm";
		if (isAnnouncementPost) {
			const badge = document.createElement("span");
			badge.className =
				"inline-flex items-center gap-1.5 rounded-xs border border-fg-link/35 bg-fg-link/12 px-2.5 py-0.5 text-xs font-medium text-fg-link";
			badge.innerHTML = `<i data-lucide="pin" class="size-3.5 shrink-0" aria-hidden="true"></i><span>Announcement</span>`;
			group.append(badge);
		}
		for (const label of labels) {
			const tag = document.createElement("span");
			tag.className = courseBadgeClass(label);
			tag.textContent = label;
			group.append(tag);
		}
		article.append(group);
	}

	if (post.content) {
		const renderedBody = renderPostBodyWithCodeBlocks(post.content);
		if (renderedBody.childNodes.length) article.append(renderedBody);
	}

	const statusSlot = document.createElement("div");
	statusSlot.className = "flex flex-wrap items-center gap-2 empty:hidden";
	article.append(statusSlot);

	return { article, manageSlot, statusSlot };
}

function renderPostBodyWithCodeBlocks(rawHtml: string): HTMLElement {
	const container = document.createElement("div");
	container.className = "flex flex-col gap-3.5";

	// Preserve Lexical inline <code> elements as backtick spans before htmlToText
	const withInlineMarkers = rawHtml.replace(
		/<code(?:\s[^>]*)?>([\s\S]*?)<\/code>/gi,
		(_m, inner: string) => `\`${inner}\``,
	);
	const plain = htmlToText(withInlineMarkers);
	if (!plain) return container;

	const codePattern = /```([\w+-]*)\n?([\s\S]*?)```/g;
	let lastIndex = 0;
	let match: RegExpExecArray | null;

	const appendProse = (text: string) => {
		const trimmed = text.trim();
		if (!trimmed) return;
		const p = document.createElement("p");
		p.className =
			"whitespace-pre-wrap text-base leading-7 text-fg3 [overflow-wrap:anywhere]";
		const inlineCodePattern = /`([^`\n]+)`/g;
		let pos = 0;
		let inlineMatch: RegExpExecArray | null;
		while ((inlineMatch = inlineCodePattern.exec(trimmed)) !== null) {
			if (inlineMatch.index > pos) {
				p.append(document.createTextNode(trimmed.slice(pos, inlineMatch.index)));
			}
			const codeEl = document.createElement("code");
			codeEl.className =
				"rounded-xs border border-border bg-bg3 px-1.5 py-0.5 font-mono text-[0.875em] text-fg1";
			codeEl.textContent = inlineMatch[1];
			p.append(codeEl);
			pos = inlineCodePattern.lastIndex;
		}
		if (pos < trimmed.length) {
			p.append(document.createTextNode(trimmed.slice(pos)));
		}
		container.append(p);
	};

	while ((match = codePattern.exec(plain)) !== null) {
		appendProse(plain.slice(lastIndex, match.index));
		const lang = match[1]?.trim() || "code";
		const codeText = match[2].replace(/\n$/, "");

		const block = document.createElement("div");
		block.className =
			"overflow-hidden rounded-xs border border-border bg-bg1/90";

		const bar = document.createElement("div");
		bar.className =
			"flex items-center justify-between border-b border-border bg-bg3/70 px-3 py-1.5";
		const langLabel = document.createElement("span");
		langLabel.className =
			"font-mono text-[11px] uppercase tracking-wider text-fg4";
		langLabel.textContent = lang;

		const copyBtn = document.createElement("button");
		copyBtn.type = "button";
		copyBtn.className =
			"inline-flex items-center gap-1 rounded-xs px-2 py-0.5 text-xs text-fg3 transition-colors hover:bg-bg4 hover:text-fg1";
		copyBtn.textContent = "Copy";
		copyBtn.addEventListener("click", () => {
			void navigator.clipboard
				?.writeText(codeText)
				.then(() => {
					copyBtn.textContent = "Copied!";
					setTimeout(() => {
						copyBtn.textContent = "Copy";
					}, 1600);
				})
				.catch(() => showToast("Could not copy code."));
		});

		bar.append(langLabel, copyBtn);

		const pre = document.createElement("pre");
		pre.className =
			"overflow-x-auto p-3.5 font-mono text-xs leading-6 text-fg2";
		const code = document.createElement("code");
		code.textContent = codeText;
		pre.append(code);

		block.append(bar, pre);
		container.append(block);
		lastIndex = codePattern.lastIndex;
	}

	appendProse(plain.slice(lastIndex));
	return container;
}

async function loadAuthorSidebar(container: HTMLElement, post: CommunityPost) {
	const userId = post.userId;
	if (!userId) return;

	const [userResult, postsResult] = await Promise.allSettled([
		api.get<SessionUser>(USER.BY_ID(String(userId))),
		api.get<unknown>(POST.BY_USER(String(userId))),
	]);
	if (!container.isConnected) return;

	const cards: HTMLElement[] = [];

	const author =
		userResult.status === "fulfilled" && userResult.value
			? userResult.value
			: null;
	const authorName = author
		? [author.first_name?.trim(), author.last_name?.trim()]
				.filter(Boolean)
				.join(" ") || "Community member"
		: [post.firstName?.trim(), post.lastName?.trim()]
				.filter(Boolean)
				.join(" ") || "Community member";

	cards.push(createAuthorMiniProfile(author, authorName, userId));

	if (
		postsResult.status === "fulfilled" &&
		Array.isArray(postsResult.value)
	) {
		try {
			const otherPosts = normalizePosts(postsResult.value)
				.filter((item) => item.id !== post.id)
				.slice(0, 5);
			if (otherPosts.length) {
				cards.push(
					createMoreFromAuthorCard(authorName, userId, otherPosts),
				);
			}
		} catch {
			// Ignore malformed author posts response
		}
	}

	container.replaceChildren(...cards);
}

function createAuthorMiniProfile(
	author: SessionUser | null,
	authorName: string,
	userId: number,
): HTMLElement {
	const card = document.createElement("section");
	card.className =
		"hidden overflow-hidden rounded-xs border border-border bg-bg2 md:block";

	const bannerWrap = document.createElement("div");
	bannerWrap.className = "relative";

	const sessionUser = getSessionUser();
	const effectiveCover =
		sessionUser && sessionUser.id === userId
			? sessionUser.cover_picture
			: author?.cover_picture;
	const effectiveAvatar =
		sessionUser && sessionUser.id === userId
			? sessionUser.profile_picture
			: author?.profile_picture;

	const cover = document.createElement("div");
	cover.className = "h-32 w-full bg-gradient-to-br from-bg3 via-bg4 to-bg3";
	const coverSrc = resolveUserMediaUrl(
		userId,
		"cover-picture",
		effectiveCover ?? null,
	);
	if (coverSrc) {
		const coverImg = document.createElement("img");
		coverImg.src = coverSrc;
		coverImg.alt = "";
		coverImg.className = "h-full w-full object-cover";
		coverImg.addEventListener("error", () => coverImg.remove(), {
			once: true,
		});
		cover.append(coverImg);
	}

	const avatar = document.createElement("a");
	avatar.href = `/profile?id=${encodeURIComponent(String(userId))}`;
	avatar.setAttribute("aria-label", `View ${authorName}'s profile`);
	avatar.className =
		"absolute -bottom-10 left-5 grid size-20 place-items-center overflow-hidden rounded-xs border border-border bg-bg4 text-xl font-semibold text-fg1 ring-4 ring-bg2";
	const initials =
		authorName
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part) => Array.from(part)[0])
			.join("")
			.toUpperCase() || "?";
	avatar.textContent = initials;
	const avatarSrc = resolveUserMediaUrl(
		userId,
		"profile-picture",
		effectiveAvatar ?? null,
	);
	if (avatarSrc) {
		const avatarImg = document.createElement("img");
		avatarImg.src = avatarSrc;
		avatarImg.alt = "";
		avatarImg.className = "size-full object-cover";
		avatarImg.addEventListener(
			"error",
			() => {
				avatarImg.remove();
				avatar.textContent = initials;
			},
			{ once: true },
		);
		avatar.replaceChildren(avatarImg);
	}

	bannerWrap.append(cover, avatar);

	const body = document.createElement("div");
	body.className = "flex flex-col gap-3 px-5 pb-5 pt-12";

	const nameLink = document.createElement("a");
	nameLink.href = `/profile?id=${encodeURIComponent(String(userId))}`;
	nameLink.className =
		"truncate text-lg font-semibold text-fg1 hover:text-fg-link hover:underline";
	nameLink.textContent = authorName;
	body.append(nameLink);

	const meta = [author?.course?.trim(), author?.department?.trim()]
		.filter(Boolean)
		.join(" · ");
	if (meta) {
		const metaEl = document.createElement("p");
		metaEl.className = "text-sm text-fg4 [overflow-wrap:anywhere]";
		metaEl.textContent = meta;
		body.append(metaEl);
	}

	if (author?.bio?.trim()) {
		const bio = document.createElement("p");
		bio.className =
			"whitespace-pre-wrap text-sm leading-6 text-fg3 [overflow-wrap:anywhere]";
		bio.textContent = author.bio.trim();
		body.append(bio);
	}

	if (author?.created_at) {
		const joinedDate = new Date(author.created_at);
		if (Number.isFinite(joinedDate.getTime())) {
			const joined = document.createElement("time");
			joined.dateTime = joinedDate.toISOString();
			joined.className = "pt-1 text-sm text-fg5";
			joined.textContent = `Joined ${joinedDate.toLocaleDateString(
				"en-US",
				{
					month: "long",
					day: "numeric",
					year: "numeric",
				},
			)}`;
			body.append(joined);
		}
	}

	card.append(bannerWrap, body);
	return card;
}

function createMoreFromAuthorCard(
	authorName: string,
	userId: number,
	posts: CommunityPost[],
): HTMLElement {
	const card = document.createElement("section");
	card.className =
		"flex flex-col gap-4 rounded-xs border border-border bg-bg2 p-5 sm:p-6";

	const heading = document.createElement("h2");
	heading.className = "text-base font-semibold text-fg1";
	heading.append("More from ");
	const authorLink = document.createElement("a");
	authorLink.href = `/profile?id=${encodeURIComponent(String(userId))}`;
	authorLink.className = "text-fg-link hover:underline";
	authorLink.textContent = authorName;
	heading.append(authorLink);

	const list = document.createElement("div");
	list.className = "flex flex-col gap-3.5";
	for (const item of posts) {
		const link = document.createElement("a");
		link.href = postHref(item.id);
		link.className =
			"text-sm leading-6 text-fg3 transition-colors hover:text-fg-link [overflow-wrap:anywhere]";
		link.textContent = item.title || "Untitled post";
		list.append(link);
	}

	card.append(heading, list);
	return card;
}

function showMessage(detail: HTMLElement, text: string) {
	const message = document.createElement("p");
	message.className = "rounded-xs border border-border p-4 text-sm text-fg3";
	message.setAttribute("role", "status");
	message.tabIndex = -1;
	message.textContent = text;
	detail.replaceChildren(message);
}

function addRevisionStatus(card: HTMLElement, post: CommunityPost) {
	if (!post.status || post.status === "APPROVED") return;
	const status = document.createElement("p");
	status.className =
		"rounded-xs border border-border bg-bg3 p-2.5 text-sm text-fg3 [overflow-wrap:anywhere]";
	status.textContent = `${post.version === undefined ? "Revision" : `Version ${post.version}`} · ${postStatusLabel(post.status)}`;
	if (post.rejectionReason) status.append(`: ${post.rejectionReason}`);
	card.prepend(status);
}

function addResources(detail: HTMLElement, post: CommunityPost) {
	const embeds: HTMLElement[] = [];
	const links: HTMLElement[] = [];
	let youtubeLinkEl: HTMLAnchorElement | undefined;
	for (const item of post.links ?? []) {
		const url = parseHttpUrl(item.url);
		if (!url) continue;
		const youtubeId = extractYoutubeId(url.href);
		if (youtubeId) {
			embeds.push(
				createYoutubeEmbedCard(youtubeId, item.label, url.href, false),
			);
			if (!youtubeLinkEl) {
				const ytLink = document.createElement("a");
				ytLink.href = url.href;
				ytLink.target = "_blank";
				ytLink.rel = "noopener noreferrer";
				ytLink.className =
					"ml-auto min-w-0 truncate text-right text-xs font-normal text-fg-link hover:underline";
				ytLink.textContent = item.label?.trim() || url.href;
				ytLink.title = url.href;
				youtubeLinkEl = ytLink;
			}
		} else {
			links.push(createLinkCard(url, item.label));
		}
	}
	const files = post.files ?? [];
	const imageFiles = files.filter((file) =>
		isImageFileName(file.fileName, file.fileType),
	);
	if (imageFiles.length) {
		embeds.push(
			createImageCarousel(
				imageFiles.map((file) => {
					const downloadPath = FILE.DOWNLOAD(String(file.id));
					return {
						src: apiUrl(downloadPath),
						alt: file.fileName,
						downloadPath,
					};
				}),
			),
		);
	}
	if (embeds.length)
		detail.append(
			resourceSection("Media", "play", embeds, false, youtubeLinkEl),
		);
	if (links.length) detail.append(resourceSection("Links", "link2", links));

	if (!files.length) return;
	const buttons = files.map((file) => {
		const button = document.createElement("button");
		button.type = "button";
		button.className =
			"flex min-w-0 items-center gap-3 rounded-xs border border-border bg-bg4 px-3.5 py-3 text-left transition-colors hover:bg-bg5/80 disabled:opacity-60";

		const iconBox = document.createElement("span");
		iconBox.className =
			"grid size-8 shrink-0 place-items-center rounded-xs bg-bg-icon text-fg-icon";
		const icon = document.createElement("i");
		icon.dataset.lucide = "file-text";
		icon.className = "size-4";
		icon.setAttribute("aria-hidden", "true");
		iconBox.append(icon);

		const copy = document.createElement("span");
		copy.className = "flex min-w-0 flex-1 flex-col";
		const name = document.createElement("span");
		name.className = "truncate text-sm font-medium text-fg2";
		name.textContent = file.fileName;
		copy.append(name);

		const size = formatFileSize(file.fileSize);
		if (size) {
			const sub = document.createElement("span");
			sub.className = "truncate text-xs text-fg4";
			sub.textContent = size;
			copy.append(sub);
		}

		button.append(iconBox, copy);
		button.addEventListener("click", async () => {
			if (button.disabled) return;
			button.disabled = true;
			try {
				const blob = await api.download(FILE.DOWNLOAD(String(file.id)));
				if (!button.isConnected) return;
				const download = document.createElement("a");
				download.href = URL.createObjectURL(blob);
				download.download = file.fileName;
				download.click();
				setTimeout(() => URL.revokeObjectURL(download.href), 1_000);
			} catch {
				if (button.isConnected) {
					showToast(
						"Could not download the attachment. Try again.",
						"error",
					);
				}
			} finally {
				if (button.isConnected) button.disabled = false;
			}
		});
		return button;
	});
	detail.append(resourceSection("Attachments", "paperclip", buttons, true));
}

function resourceSection(
	label: string,
	iconName: string,
	items: HTMLElement[],
	twoColumnGrid = false,
	headerRight?: HTMLElement,
) {
	const section = document.createElement("section");
	section.className =
		"flex flex-col gap-4 rounded-xs border border-border bg-bg2 p-4 text-sm sm:p-7";
	const headerRow = document.createElement("div");
	headerRow.className = "flex items-center justify-between gap-3";
	const heading = document.createElement("h2");
	heading.className =
		"flex shrink-0 items-center gap-2.5 text-lg font-semibold text-fg1";
	const icon = document.createElement("i");
	icon.dataset.lucide = iconName;
	icon.className = "size-5 text-fg4";
	icon.setAttribute("aria-hidden", "true");
	heading.append(icon, label);
	headerRow.append(heading);
	if (headerRight) headerRow.append(headerRight);

	const container = document.createElement("div");
	container.className = twoColumnGrid
		? "grid grid-cols-1 gap-3.5 sm:grid-cols-2"
		: "flex flex-col gap-3.5";
	container.append(...items);
	section.append(headerRow, container);
	return section;
}
