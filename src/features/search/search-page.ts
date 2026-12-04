import { ApiError, api } from "../../core/api/api.ts";
import { USER } from "../../core/api/endpoints.ts";
import { normalizePosts } from "../../core/api/normalizers.ts";
import {
	getSessionUser,
	isAdmin,
	type SessionUser,
} from "../../core/auth/session.ts";
import { header } from "../../shared/components/header.ts";
import {
	bindCourseNavigation,
	sideBar,
} from "../../shared/components/sideBar.ts";
import {
	buildFeedUrl,
	getSearchPage,
	getSearchQuery,
	getSearchSort,
	getSubjectId,
	type SearchSort,
} from "../../shared/handlers/searchNavigation.ts";
import { initIcons } from "../../shared/icons.ts";
import {
	pageWatermark,
	setPageWatermark,
} from "../../shared/components/pageWatermark.ts";
import { bindYoutubeLinks } from "../../shared/handlers/youtubeHandler.ts";
import {
	getCourseAbbreviation,
	getCourseAccentHex,
} from "../../shared/utils/courseColors.ts";
import { attachAuthorAvatar } from "../../shared/utils/userMedia.ts";
import { createPostCard } from "../post/components/communityPost.ts";
import * as homeAnnouncements from "../home/components/announcements.ts";
import * as homeTrending from "../home/components/trending.ts";
import * as searchAnnouncements from "./components/announcements.ts";
import * as searchTrending from "./components/trending.ts";

type PostSearchResponse = {
	content?: unknown[];
	total_elements?: number;
	total_pages?: number;
};

export function SearchPage() {
	renderFeed("/search");
}

export function renderFeed(path: "/" | "/search") {
	const app = document.querySelector<HTMLDivElement>("#app")!;
	const isSearch = path === "/search";
	const query = isSearch ? getSearchQuery() : "";
	const subjectId = getSubjectId();
	const sort = getSearchSort();
	const actualSort =
		sort && (sort !== "relevance" || query)
			? sort
			: query
				? "relevance"
				: "newest";
	const page = getSearchPage();
	const tab: "posts" | "profiles" =
		isSearch &&
		new URLSearchParams(window.location.search).get("tab") === "profiles"
			? "profiles"
			: "posts";
	const announcementModule = isSearch
		? searchAnnouncements
		: homeAnnouncements;
	const trendingModule = isSearch ? searchTrending : homeTrending;

	app.replaceChildren(
		document.createRange().createContextualFragment(/* HTML */ `
			<div class="flex h-full flex-col">
				${header()}
				<div class="community-shell">
					${sideBar()}
					<div class="community-scroll">
						<div class="feed-layout gap-x-6 gap-y-4">
							<div class="min-w-0 xl:col-start-1 xl:row-start-1">
								${isSearch
									? `<div
									class="flex flex-col gap-3 border-b border-border pb-4"
								>
									<div class="flex flex-wrap items-center justify-between gap-3">
										<div class="min-w-0">
											<h1
												class="text-xl font-semibold text-fg1"
											>
												Search results
											</h1>
											<p
												id="feed-query"
												class="mt-1 text-sm text-fg4 [overflow-wrap:anywhere]"
											></p>
										</div>
										<div class="flex flex-wrap items-center gap-2.5">
											<div
												role="tablist"
												aria-label="Search result type"
												class="inline-flex rounded-xs border border-border bg-bg2 p-0.5 text-xs"
											>
												<button
													type="button"
													data-search-tab="posts"
													role="tab"
													aria-selected="${tab === "posts"}"
													class="${tab === "posts" ? "rounded-xs bg-fg1 px-3 py-1.5 font-medium text-bg1 transition-colors" : "rounded-xs px-3 py-1.5 font-medium text-fg4 transition-colors hover:text-fg1"}"
												>
													Posts
												</button>
												<button
													type="button"
													data-search-tab="profiles"
													role="tab"
													aria-selected="${tab === "profiles"}"
													class="${tab === "profiles" ? "rounded-xs bg-fg1 px-3 py-1.5 font-medium text-bg1 transition-colors" : "rounded-xs px-3 py-1.5 font-medium text-fg4 transition-colors hover:text-fg1"}"
												>
													Profiles
												</button>
											</div>
											<div class="flex items-center gap-2"${tab === "profiles" ? " hidden" : ""}>
												<label
													for="feed-sort"
													class="text-sm text-fg4"
													>Sort by</label
												>
												<select
													id="feed-sort"
													class="arca-select"
												>
													${query
														? '<option value="relevance">Relevant</option>'
														: ""}
													<option value="newest">
														Recent
													</option>
													<option value="oldest">
														Oldest
													</option>
													<option value="vote_score">
														Top
													</option>
												</select>
											</div>
										</div>
									</div>
								</div>`
									: `<div
									class="flex flex-wrap items-center justify-between gap-3"
								>
									<h1 class="sr-only">Community feed</h1>
									<div class="flex items-center gap-2">
										<label for="feed-sort" class="sr-only"
											>Sort posts</label
										>
										<select
											id="feed-sort"
											class="arca-select-ghost"
										>
											<option value="newest">
												Recent
											</option>
											<option value="oldest">
												Oldest
											</option>
											<option value="vote_score">
												Top
											</option>
										</select>
									</div>
									<p
										id="feed-query"
										class="ml-auto text-right text-xs text-fg4 [overflow-wrap:anywhere]"
									></p>
								</div>`}
							</div>
							<main
								id="${isSearch
									? "search-results"
									: "home-posts"}"
								class="flex min-w-0 flex-col gap-3 xl:col-start-1 xl:row-start-2"
								data-feed-results
							></main>
							<aside
								class="feed-rail xl:col-start-2 xl:row-start-2"
								aria-label="Announcements and trending"
							>
								${announcementModule.announcements()}
								${trendingModule.trending()}
							</aside>
						</div>
						${pageWatermark(isSearch ? "SEARCH" : "ALL")}
					</div>
				</div>
			</div>
		`),
	);

	const searchInput = app.querySelector<HTMLInputElement>(
		"[data-search-input]",
	)!;
	searchInput.value = query;
	const summary = app.querySelector("#feed-query")!;
	let scope = query
		? `Results for “${query}”`
		: subjectId
			? "Selected course"
			: "All courses";
	let totalPosts: number | undefined;
	const unit = tab === "profiles" ? ["profile", "profiles"] : ["post", "posts"];
	const updateSummary = () => {
		summary.textContent =
			totalPosts === undefined
				? scope
				: `${scope} · ${totalPosts} ${totalPosts === 1 ? unit[0] : unit[1]}`;
	};
	updateSummary();
	const sortInput = app.querySelector<HTMLSelectElement>("#feed-sort")!;
	sortInput.value = actualSort;
	const url = (nextPage = 0, nextSort: SearchSort = actualSort) =>
		buildFeedUrl(path, {
			query,
			subjectId,
			page: nextPage,
			sort: nextSort,
		});
	sortInput.addEventListener("change", () => {
		history.pushState({}, "", url(0, sortInput.value as SearchSort));
		dispatchEvent(new PopStateEvent("popstate"));
		app.querySelector<HTMLElement>("#feed-sort")?.focus();
	});

	if (isSearch) {
		app.querySelectorAll<HTMLButtonElement>("[data-search-tab]").forEach(
			(btn) => {
				btn.addEventListener("click", () => {
					const nextTab = btn.dataset.searchTab;
					if (nextTab === tab) return;
					const base = buildFeedUrl("/search", {
						query,
						subjectId,
						sort: nextTab === "posts" ? sort : undefined,
					});
					const nextUrl =
						nextTab === "profiles"
							? `${base}${base.includes("?") ? "&" : "?"}tab=profiles`
							: base;
					history.pushState({}, "", nextUrl);
					dispatchEvent(new PopStateEvent("popstate"));
				});
			},
		);
	}

	const results = app.querySelector<HTMLElement>("[data-feed-results]")!;
	const params = new URLSearchParams({
		sort: actualSort,
		page: String(page),
		size: "20",
	});
	if (query) params.set("q", query);
	if (subjectId) params.set("subject_id", subjectId);

	async function loadProfileResults() {
		showLoading(results);
		results.setAttribute("aria-busy", "true");
		try {
			const needle = query.trim().toLowerCase();
			type ProfileHit = {
				id: number;
				name: string;
				meta?: string;
				profilePicture?: string | null;
			};
			let profiles: ProfileHit[] = [];

			if (isAdmin(getSessionUser())) {
				const users = await api.getCached<SessionUser[]>(USER.BASE);
				profiles = users
					.map((user) => {
						const name = [user.first_name, user.last_name]
							.map((v) => v?.trim())
							.filter(Boolean)
							.join(" ");
						const meta = [user.course?.trim(), user.department?.trim()]
							.filter(Boolean)
							.join(" · ");
						return {
							id: user.id,
							name: name || "Community member",
							meta: meta || user.email,
							profilePicture: user.profile_picture,
							hay: `${name} ${user.email ?? ""} ${meta}`.toLowerCase(),
						};
					})
					.filter((item) => !needle || item.hay.includes(needle));
			} else {
				const baseParams = new URLSearchParams({
					sort: "newest",
					page: "0",
					size: "50",
				});
				if (subjectId) baseParams.set("subject_id", subjectId);
				const queries: Promise<PostSearchResponse>[] = [
					api.getCached<PostSearchResponse>(
						`/api/v1/posts/search?${baseParams}`,
					),
				];
				if (query) {
					const qParams = new URLSearchParams(baseParams);
					qParams.set("q", query);
					queries.push(
						api.getCached<PostSearchResponse>(
							`/api/v1/posts/search?${qParams}`,
						),
					);
				}
				const responses = await Promise.all(queries);
				const byUser = new Map<number, ProfileHit>();
				for (const res of responses) {
					for (const post of normalizePosts(res.content ?? [])) {
						if (!post.userId || byUser.has(post.userId)) continue;
						const name = [post.firstName, post.lastName]
							.map((v) => v?.trim())
							.filter(Boolean)
							.join(" ");
						if (!name) continue;
						if (needle && !name.toLowerCase().includes(needle))
							continue;
						byUser.set(post.userId, {
							id: post.userId,
							name,
							meta: post.departmentName?.trim() || undefined,
						});
					}
				}
				profiles = Array.from(byUser.values());
			}

			if (!results.isConnected) return;
			totalPosts = profiles.length;
			syncSummaryAndBanner();
			if (!profiles.length) {
				showStatus(
					results,
					"No matching profiles",
					"Try another name or switch back to Posts.",
					"search",
					makeLink(
						buildFeedUrl("/search", { query, subjectId }),
						"View matching posts",
					),
				);
				return;
			}

			results.replaceChildren(
				...profiles.map((profile, index) => {
					const card = document.createElement("a");
					card.href = `/profile?id=${encodeURIComponent(String(profile.id))}`;
					card.className =
						"arca-card-interactive arca-stagger-in flex items-center justify-between gap-3.5 p-4";
					card.style.animationDelay = `${Math.min(index, 6) * 35}ms`;

					const left = document.createElement("div");
					left.className = "flex min-w-0 items-center gap-3.5";

					const avatar = document.createElement("span");
					avatar.className =
						"grid size-12 shrink-0 place-items-center overflow-hidden rounded-xs border border-border bg-bg4 text-sm font-semibold text-fg1";
					const initials =
						profile.name
							.split(/\s+/)
							.filter(Boolean)
							.slice(0, 2)
							.map((part) => Array.from(part)[0])
							.join("")
							.toUpperCase() || "?";
					attachAuthorAvatar(
						avatar,
						profile.id,
						initials,
						profile.profilePicture,
					);

					const textWrap = document.createElement("div");
					textWrap.className = "min-w-0";
					const nameEl = document.createElement("p");
					nameEl.className =
						"truncate text-base font-semibold text-fg1";
					nameEl.textContent = profile.name;
					textWrap.append(nameEl);
					if (profile.meta) {
						const metaEl = document.createElement("p");
						metaEl.className = "truncate text-xs text-fg4";
						metaEl.textContent = profile.meta;
						textWrap.append(metaEl);
					}

					left.append(avatar, textWrap);

					const arrow = document.createElement("i");
					arrow.dataset.lucide = "arrow-right";
					arrow.className = "size-4 shrink-0 text-fg5";
					arrow.setAttribute("aria-hidden", "true");

					card.append(left, arrow);
					return card;
				}),
			);
			initIcons(results);
		} catch {
			if (!results.isConnected) return;
			const retry = document.createElement("button");
			retry.type = "button";
			retry.textContent = "Try again";
			retry.addEventListener("click", loadFeed);
			showStatus(
				results,
				"Profiles could not be loaded",
				"The user directory is temporarily unavailable.",
				"search",
				retry,
			);
		} finally {
			results.removeAttribute("aria-busy");
		}
	}

	async function loadResults() {
		showLoading(results);
		results.setAttribute("aria-busy", "true");
		try {
			const response = await api.getCached<PostSearchResponse>(
				`/api/v1/posts/search?${params}`,
			);
			if (!results.isConnected) return;
			const totalPages = response.total_pages ?? 0;
			if (
				page > 0 &&
				totalPages <= page &&
				response.total_pages !== undefined
			) {
				history.replaceState({}, "", url(Math.max(0, totalPages - 1)));
				dispatchEvent(new PopStateEvent("popstate"));
				return;
			}
			const posts = normalizePosts(response.content ?? []);
			totalPosts = response.total_elements;
			syncSummaryAndBanner();
			if (posts.length) {
				results.replaceChildren(
					...posts.map((post, index) => {
						const card = createPostCard(post, false, query);
						card.classList.add("arca-stagger-in");
						card.style.animationDelay = `${Math.min(index, 6) * 35}ms`;
						return card;
					}),
				);
				bindYoutubeLinks(results);
				initIcons(results);
			} else {
				if (query || subjectId) {
					showStatus(
						results,
						"No matching posts",
						"Try another search or clear the current filters.",
						"search",
						makeLink(buildFeedUrl(path, {}), "Clear filters"),
					);
				} else {
					showStatus(
						results,
						"No posts yet",
						"Ask a question or share something from class.",
						"file-text",
						makeLink("/create-post", "Write the first post"),
					);
				}
			}
			if (totalPages > 1) {
				results.append(pagination(page, totalPages, url));
			}
		} catch (error) {
			if (!results.isConnected) return;
			if (error instanceof ApiError && error.status === 401) {
				const signIn = makeLink("/auth/signin", "Sign in");
				showStatus(
					results,
					"Sign in to view posts",
					"Use your Arca account to see the community feed.",
					"file-text",
					signIn,
				);
			} else {
				const retry = document.createElement("button");
				retry.type = "button";
				retry.textContent = "Try again";
				retry.addEventListener("click", loadFeed);
				showStatus(
					results,
					"Posts could not be loaded",
					"The feed is temporarily unavailable. Try again to reload posts and updates.",
					"file-text",
					retry,
				);
			}
		} finally {
			results.removeAttribute("aria-busy");
		}
	}

	const syncSummaryAndBanner = () => {
		updateSummary();
	};

	const loadCourses = bindCourseNavigation(app, path, (course) => {
		if (!course) {
			setPageWatermark(app, isSearch ? "SEARCH" : "ALL");
			return;
		}
		scope = query ? `Results for “${query}” in ${course}` : course;
		setPageWatermark(
			app,
			getCourseAbbreviation(course),
			getCourseAccentHex(course),
		);
		syncSummaryAndBanner();
	});
	function loadFeed() {
		if (tab === "profiles") {
			void loadProfileResults();
		} else {
			void loadResults();
		}
		void loadCourses?.();
		void announcementModule.loadAnnouncements(app);
		void trendingModule.loadTrending(app);
	}
	initIcons(app);
	loadFeed();
}

function showLoading(container: HTMLElement) {
	container.replaceChildren(
		document.createRange().createContextualFragment(/* HTML */ `
			<p class="sr-only" role="status">Loading posts…</p>
			${Array.from(
				{ length: 2 },
				() => `
			<div class="arca-card flex flex-col gap-3.5 p-4 sm:p-5" aria-hidden="true">
				<div class="flex items-start gap-3">
					<span class="arca-shimmer size-12 shrink-0 rounded-xs"></span>
					<div class="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
						<span class="arca-shimmer h-2.5 w-32 rounded-xs"></span>
						<span class="arca-shimmer h-4 w-3/4 rounded-xs"></span>
					</div>
				</div>
				<span class="arca-shimmer h-3 w-full rounded-xs"></span>
				<span class="arca-shimmer h-3 w-5/6 rounded-xs"></span>
				<div class="flex items-center justify-between pt-1">
					<span class="arca-shimmer h-9 w-28 rounded-xs"></span>
					<span class="arca-shimmer h-6 w-36 rounded-xs"></span>
				</div>
			</div>
		`,
			).join("")}
		`),
	);
}

function showStatus(
	container: HTMLElement,
	title: string,
	description: string,
	icon: "file-text" | "search",
	action: HTMLElement,
) {
	const status = document.createElement("div");
	status.className =
		"arca-card flex min-h-42 items-start gap-4 p-5 sm:p-6";
	const marker = document.createElement("span");
	marker.className =
		"grid size-9 shrink-0 place-items-center rounded-xs border border-border bg-bg4 text-fg-link";
	const glyph = document.createElement("i");
	glyph.dataset.lucide = icon;
	glyph.className = "size-4";
	glyph.setAttribute("aria-hidden", "true");
	marker.append(glyph);

	const content = document.createElement("div");
	content.className = "min-w-0";
	const message = document.createElement("div");
	message.setAttribute("role", "status");
	const heading = document.createElement("h2");
	heading.className = "text-base font-semibold text-fg1";
	heading.textContent = title;
	const text = document.createElement("p");
	text.className = "mt-1 text-sm leading-relaxed text-fg4";
	text.textContent = description;
	message.append(heading, text);
	action.className =
		"mt-4 inline-flex w-fit items-center rounded-xs border border-border bg-bg4 px-3 py-2 text-sm font-medium text-fg1 hover:bg-bg5";
	content.append(message, action);
	status.append(marker, content);
	container.replaceChildren(status);
	initIcons(status);
}

function pagination(
	page: number,
	totalPages: number,
	url: (nextPage: number) => string,
) {
	const nav = document.createElement("nav");
	nav.className =
		"flex flex-wrap items-center justify-between gap-2 py-1 text-sm text-fg4";
	nav.setAttribute("aria-label", "Posts pagination");
	const status = document.createElement("span");
	status.textContent = `Page ${page + 1} of ${totalPages}`;
	nav.append(
		pageLink("Previous", page > 0 ? url(page - 1) : undefined),
		status,
		pageLink("Next", page < totalPages - 1 ? url(page + 1) : undefined),
	);
	return nav;
}

function makeLink(href: string, label: string) {
	const link = document.createElement("a");
	link.href = href;
	link.textContent = label;
	link.className = "text-fg-link underline";
	return link;
}

function pageLink(label: string, href?: string) {
	if (href) return makeLink(href, label);
	const span = document.createElement("span");
	span.textContent = label;
	span.setAttribute("aria-disabled", "true");
	span.className = "text-fg5";
	return span;
}
