import { api } from "../../../../core/api/api.ts";
import { normalizePosts } from "../../../../core/api/normalizers.ts";
import { showToast } from "../../../../shared/components/toast.ts";
import {
	DEPARTMENTS,
	POSTS,
	SUBJECTS,
	moderationPayload,
	postSearchPath,
	requireList,
	type Department,
	type Subject,
} from "../../admin-contracts.ts";
import {
	PAGE_SIZE,
	actionButton,
	buttonClass,
	controlClass,
	dangerButtonClass,
	errorMessage,
	fieldValue,
	mountAdmin,
	openDialog,
	pageCount,
	pageHeader,
	refreshPendingBadge,
	renderMarkup,
	renderPagination,
	renderTableSkeleton,
	resultsMarkup,
	setOptions,
	showMessage,
} from "../../admin-ui.ts";
import { tableSearchBar } from "../../components/controls/tableSearchBar.ts";
import { postFullView } from "../../components/posts/postFullView.ts";
import {
	postAuthor,
	postSubjects,
	postsTable,
	updatePostTableSelection,
	type AdminPost,
} from "../../components/tables/postsTable.ts";

const filterMarkup = `<select class="${controlClass} w-full sm:w-auto" name="department_id" aria-label="Department" disabled></select>
	<select class="${controlClass} w-full sm:w-auto" name="subject_id" aria-label="Course" disabled></select>`;

export function renderPostsScreen(pending: boolean) {
	const title = pending ? "Pending Posts" : "Posts";
	const subtitle = pending
		? "Review submitted posts awaiting moderation before they go live."
		: "Search, filter, and moderate published and archived posts.";
	const headerActions = pending
		? `<button type="button" class="${buttonClass} gap-2" data-refresh>
				<i data-lucide="refresh-cw" class="size-4 text-fg4" aria-hidden="true"></i>
				Refresh queue
			</button>`
		: "";
	const root = mountAdmin(
		title,
		`<div class="admin-content-stack flex w-full flex-col gap-6">
		${pageHeader(title, subtitle, headerActions)}
		<div class="admin-post-table-layout">
			<div class="flex min-w-0 flex-col gap-5">
				<form class="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
					<div class="flex w-full items-center gap-2 sm:min-w-52 sm:flex-1">
						<div class="min-w-0 flex-1">${tableSearchBar({ id: "posts-search", placeholder: pending ? "Search pending posts…" : "Search title or content…" })}</div>
						<button type="submit" class="${buttonClass} shrink-0 sm:hidden">Search</button>
					</div>
					<div class="grid w-full grid-cols-2 gap-2.5 sm:contents">
						${filterMarkup}
						${
							pending
								? ""
								: `<select name="status" class="${controlClass} w-full sm:w-auto" aria-label="Post status">
							<option value="APPROVED">Approved</option><option value="PENDING_APPROVAL">Pending approval</option>
							<option value="REJECTED">Rejected</option><option value="SUPERSEDED">Superseded</option></select>`
						}
						<select name="sort" class="${controlClass} w-full sm:w-auto ${pending ? "col-span-2 sm:col-span-1" : ""}" aria-label="Sort posts">
							${pending ? '<option value="oldest">Oldest first</option><option value="newest">Newest first</option>' : '<option value="">Best match / newest</option><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="vote_score">Highest vote score</option>'}
						</select>
					</div>
					<button type="submit" class="${buttonClass} hidden sm:inline-flex">Search</button>
				</form>
				<div data-filter-status role="status" class="text-body-md text-fg3"></div>
				${resultsMarkup(title)}
			</div>
			<aside id="admin-post-preview" aria-label="Post preview" class="min-h-24 min-w-0 border border-border bg-bg2 rounded-xs overflow-y-auto"${pending ? "" : " hidden"}></aside>
		</div>
	</div>`,
	);
	const form = root.querySelector("form")!;
	const table = root.querySelector<HTMLElement>("[data-table]")!;
	const message = root.querySelector<HTMLElement>("[data-message]")!;
	const filterStatus = root.querySelector<HTMLElement>(
		"[data-filter-status]",
	)!;
	const pagination = root.querySelector<HTMLElement>("[data-pagination]")!;
	const preview = root.querySelector<HTMLElement>("aside")!;
	const search = form.querySelector<HTMLInputElement>("input[type=search]")!;
	search.maxLength = 200;
	search.setAttribute(
		"aria-label",
		pending ? "Search pending posts" : "Search post title or content",
	);
	let page = 1;
	let revision = 0;
	let pendingPosts: AdminPost[] | null = null;
	let currentRows: AdminPost[] = [];
	let appliedQuery = "";
	let selection: AdminPost | null = null;

	function select(post: AdminPost | null) {
		selection = post;
		preview.hidden = !pending && !post;
		preview.classList.toggle("admin-post-preview", !preview.hidden);
		updatePostTableSelection(table, post?.id ?? null);
		if (!post) {
			renderMarkup(
				preview,
				`<p class="p-6 text-center text-body-md text-fg5">${
					pending
						? "Select a post to preview · j/k navigate · a approve · r reject"
						: "Select a post to preview"
				}</p>`,
			);
			return;
		}
		const actions = document.createElement("div");
		actions.className =
			"flex flex-wrap gap-2 border-t border-border p-4 sm:p-6";
		const done = (success: string) => {
			showToast(success);
			pendingPosts = null;
			void refreshPendingBadge();
			void load();
		};
		if (post.status === "PENDING_APPROVAL") {
			const approveBtn = actionButton("Approve", () =>
				moderate(root, post, true, done),
			);
			const rejectBtn = actionButton("Reject", () =>
				moderate(root, post, false, done),
			);
			rejectBtn.className = dangerButtonClass;
			actions.append(approveBtn, rejectBtn);
		}
		const deleteBtn = actionButton("Delete post", () =>
			deletePost(root, post, done),
		);
		deleteBtn.className = dangerButtonClass;
		actions.append(deleteBtn);
		preview.replaceChildren(postFullView(post), actions);
	}

	async function load() {
		const version = ++revision;
		const filters = {
			...(Object.fromEntries(new FormData(form)) as Record<
				string,
				string
			>),
			q: appliedQuery,
		};
		select(null);
		currentRows = [];
		pagination.replaceChildren();
		const loading = pending ? "pending posts" : "posts";
		showMessage(message, "");
		renderTableSkeleton(table, 5, 6);
		try {
			let rows: AdminPost[];
			let total: number;
			if (pending) {
				const all =
					pendingPosts ??
					normalizePosts(
						requireList(await api.get(`${POSTS}/pending`)),
					);
				if (version !== revision || !root.isConnected) return;
				pendingPosts = all;
				const matched = filterPending(all, filters);
				total = matched.length;
				page = Math.min(page, pageCount(total));
				rows = matched.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
			} else {
				const result = await api.get<{
					content: unknown;
					total_elements: number;
				}>(postSearchPath(page, PAGE_SIZE, filters));
				if (version !== revision || !root.isConnected) return;
				if (
					!Number.isSafeInteger(result?.total_elements) ||
					result.total_elements < 0
				)
					throw new Error("Unexpected post search response.");
				total = result.total_elements;
				if (page > pageCount(total)) {
					page = pageCount(total);
					void load();
					return;
				}
				rows = normalizePosts(requireList(result.content));
			}
			currentRows = rows;
			table.hidden = false;
			renderMarkup(table, postsTable(rows));
			renderPagination(pagination, page, total, (next) => {
				page = next;
				void load();
			});
			showMessage(message, "");
			for (const row of table.querySelectorAll<HTMLTableRowElement>(
				"[data-post-id]",
			)) {
				row.addEventListener("click", () => {
					const post = rows.find(
						({ id }) => String(id) === row.dataset.postId,
					);
					if (post) select(selection?.id === post.id ? null : post);
				});
			}
		} catch (error) {
			if (version !== revision || !root.isConnected) return;
			showMessage(
				message,
				`Could not load ${loading}: ${errorMessage(error)}`,
				() => void load(),
			);
		}
	}

	function applyFilters() {
		appliedQuery = search.value.trim();
		page = 1;
		void load();
	}
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		applyFilters();
	});
	form.addEventListener("change", (event) => {
		if (event.target instanceof HTMLSelectElement) applyFilters();
	});
	search.addEventListener("search", () => {
		if (!search.value && appliedQuery) applyFilters();
	});
	root.querySelector("[data-refresh]")?.addEventListener("click", () => {
		pendingPosts = null;
		void refreshPendingBadge();
		applyFilters();
	});

	if (pending) {
		const onKeyDown = (event: KeyboardEvent) => {
			if (!root.isConnected) {
				document.removeEventListener("keydown", onKeyDown);
				return;
			}
			if (event.ctrlKey || event.metaKey || event.altKey) return;
			if (document.querySelector("dialog[open]")) return;
			const target = event.target;
			if (
				target instanceof HTMLElement &&
				(target.isContentEditable ||
					target.tagName === "INPUT" ||
					target.tagName === "TEXTAREA" ||
					target.tagName === "SELECT")
			) {
				return;
			}
			if ((event.key === "j" || event.key === "k") && currentRows.length) {
				event.preventDefault();
				const idx = selection
					? currentRows.findIndex((p) => p.id === selection?.id)
					: -1;
				const nextIdx =
					event.key === "j"
						? idx < currentRows.length - 1
							? idx + 1
							: 0
						: idx > 0
							? idx - 1
							: currentRows.length - 1;
				select(currentRows[nextIdx] ?? null);
			} else if (
				event.key === "a" &&
				selection?.status === "PENDING_APPROVAL"
			) {
				event.preventDefault();
				moderate(root, selection, true, (msg) => {
					showToast(msg);
					pendingPosts = null;
					void refreshPendingBadge();
					void load();
				});
			} else if (
				event.key === "r" &&
				selection?.status === "PENDING_APPROVAL"
			) {
				event.preventDefault();
				moderate(root, selection, false, (msg) => {
					showToast(msg);
					pendingPosts = null;
					void refreshPendingBadge();
					void load();
				});
			}
		};
		document.addEventListener("keydown", onKeyDown);
	}

	void loadPostOptions(form, filterStatus);
	void load();
}

function filterPending(posts: AdminPost[], filters: Record<string, string>) {
	const query = filters.q?.toLowerCase() ?? "";
	return posts
		.filter(
			(post) =>
				(!filters.department_id ||
					String(post.departmentId) === filters.department_id) &&
				(!filters.subject_id ||
					post.subjects?.some(
						({ id }) => String(id) === filters.subject_id,
					)) &&
				[
					post.title,
					postAuthor(post),
					post.departmentName,
					postSubjects(post),
				]
					.join(" ")
					.toLowerCase()
					.includes(query),
		)
		.sort((a, b) => {
			const comparison =
				(Date.parse(a.createdAt ?? "") || 0) -
					(Date.parse(b.createdAt ?? "") || 0) || a.id - b.id;
			return filters.sort === "newest" ? -comparison : comparison;
		});
}

async function loadPostOptions(form: HTMLFormElement, status: HTMLElement) {
	const departments = form.querySelector<HTMLSelectElement>(
		'select[name="department_id"]',
	)!;
	const subjects = form.querySelector<HTMLSelectElement>(
		'select[name="subject_id"]',
	)!;
	setOptions(departments, "All departments", []);
	setOptions(subjects, "All courses", []);
	showMessage(status, "Loading filters…");
	try {
		const [departmentData, subjectData] = await Promise.all([
			api.get(DEPARTMENTS),
			api.get(SUBJECTS),
		]);
		if (!form.isConnected) return;
		setOptions(
			departments,
			"All departments",
			requireList<Department>(departmentData)
				.sort((a, b) => a.name.localeCompare(b.name))
				.map(({ id, name, school_name }) => ({
					value: String(id),
					label: school_name ? `${name} · ${school_name}` : name,
				})),
		);
		setOptions(
			subjects,
			"All courses",
			requireList<Subject>(subjectData)
				.sort((a, b) => a.name.localeCompare(b.name))
				.map(({ id, code, name }) => ({
					value: String(id),
					label: `${code} · ${name}`,
				})),
		);
		departments.disabled = false;
		subjects.disabled = false;
		showMessage(status, "");
	} catch (error) {
		showMessage(
			status,
			`Could not load department and course filters: ${errorMessage(error)}`,
			() => void loadPostOptions(form, status),
		);
	}
}

const REJECTION_PRESETS = [
	"Off-topic",
	"Duplicate post",
	"Incomplete notes",
	"Policy violation",
];

export function moderate(
	root: HTMLElement,
	post: AdminPost,
	approved: boolean,
	done: (message: string) => void,
) {
	const { body, footer, perform, close } = openDialog(
		root,
		approved ? "Approve post" : "Reject post",
	);
	const formId = `moderate-post-form-${post.id}`;
	const form = document.createElement("form");
	form.id = formId;
	form.className = "flex flex-col gap-3.5";

	const summary = document.createElement("div");
	summary.className =
		"rounded-xs border border-border bg-bg3/70 px-3.5 py-3 text-sm";
	const summaryTitle = document.createElement("p");
	summaryTitle.className = "font-medium text-fg1 [overflow-wrap:anywhere]";
	summaryTitle.textContent = post.title || "Untitled post";
	const summaryMeta = document.createElement("p");
	summaryMeta.className = "mt-1 text-xs text-fg4";
	summaryMeta.textContent = approved
		? "This post will be published and visible to all students."
		: "This post will be rejected and will not appear in the feed.";
	summary.append(summaryTitle, summaryMeta);
	form.append(summary);

	if (!approved) {
		const reasonWrap = document.createElement("div");
		reasonWrap.className = "flex w-full flex-col gap-2";
		renderMarkup(
			reasonWrap,
			`<div class="flex flex-wrap gap-1.5" data-reason-presets>
				${REJECTION_PRESETS.map(
					(preset) =>
						`<button type="button" data-preset="${preset}" class="rounded-xs border border-border bg-bg3 px-2.5 py-1 text-xs text-fg3 transition-colors hover:border-white/20 hover:bg-bg4 hover:text-fg1">${preset}</button>`,
				).join("")}
			</div>
			<label class="flex w-full flex-col gap-1.5 text-xs font-medium text-fg3">
				Rejection reason (optional)
				<textarea name="reason" rows="3" placeholder="Add an optional note for the author…" class="w-full resize-none rounded-xs border border-border bg-bg3 px-3 py-2 text-sm font-normal text-fg1 placeholder:text-fg-placeholder focus-visible:border-fg3 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-fg4"></textarea>
			</label>`,
		);
		const textarea =
			reasonWrap.querySelector<HTMLTextAreaElement>("textarea[name=reason]");
		reasonWrap
			.querySelectorAll<HTMLButtonElement>("[data-preset]")
			.forEach((btn) => {
				btn.addEventListener("click", () => {
					if (!textarea) return;
					textarea.value = btn.dataset.preset ?? "";
					textarea.focus();
				});
			});
		if (textarea) {
			queueMicrotask(() => textarea.focus());
		}
		form.append(reasonWrap);
	}

	form.addEventListener("submit", (event) => {
		event.preventDefault();
		const payload = moderationPayload(
			approved,
			fieldValue(new FormData(form), "reason"),
		);
		void perform(
			() => api.post(`${POSTS}/${post.id}/approve`, payload),
			() => done(approved ? "Post approved." : "Post rejected."),
		);
	});
	body.append(form);

	const cancelBtn = actionButton("Cancel", close);
	const submitBtn = document.createElement("button");
	submitBtn.type = "submit";
	submitBtn.setAttribute("form", formId);
	submitBtn.className = approved
		? "inline-flex min-h-10 items-center justify-center rounded-xs border border-good/40 bg-good/15 px-4 py-2 text-body-md font-medium text-good transition-colors hover:border-good/60 hover:bg-good/25 disabled:opacity-40"
		: dangerButtonClass;
	submitBtn.textContent = approved ? "Approve post" : "Reject post";
	footer.replaceChildren(cancelBtn, submitBtn);
}

function deletePost(
	root: HTMLElement,
	post: AdminPost,
	done: (message: string) => void,
) {
	const { body, footer, perform, close } = openDialog(root, "Delete post");
	const question = document.createElement("p");
	question.textContent = `Permanently delete “${post.title || "Untitled post"}” and all of its versions? This cannot be undone.`;
	const cancelBtn = actionButton("Cancel", close);
	const confirmBtn = actionButton("Delete all versions", () => {
		void perform(
			() => api.delete(`${POSTS}/${post.id}`),
			() => done("Post deleted."),
		);
	});
	confirmBtn.className = dangerButtonClass;
	body.append(question);
	footer.replaceChildren(cancelBtn, confirmBtn);
}
