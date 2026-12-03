import { api } from "../../../../core/api/api.ts";
import { normalizePosts } from "../../../../core/api/normalizers.ts";
import { initIcons } from "../../../../shared/icons.ts";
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
	<input type="hidden" name="subject_id" value="" />
	<button type="button" data-course-picker-btn disabled class="inline-flex min-h-10 w-full items-center justify-between gap-2 rounded-xs border border-border bg-bg3 px-3 py-2 text-left text-body-md text-fg1 transition-colors hover:border-white/16 hover:bg-bg4 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:max-w-56">
		<span data-course-picker-label class="truncate">All courses</span>
		<i data-lucide="chevron-down" class="size-3.5 shrink-0 text-fg4" aria-hidden="true"></i>
	</button>`;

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
					<div class="w-full sm:min-w-52 sm:flex-1">
						${tableSearchBar({ id: "posts-search", placeholder: pending ? "Search pending posts…" : "Search title or content…" })}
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
	let searchTimer: number | undefined;
	search.addEventListener("input", () => {
		window.clearTimeout(searchTimer);
		searchTimer = window.setTimeout(() => {
			if (search.value.trim() !== appliedQuery) applyFilters();
		}, 280);
	});
	search.addEventListener("search", () => {
		window.clearTimeout(searchTimer);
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

	void loadPostOptions(form, filterStatus, root, applyFilters);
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

function openAdminCourseFilterModal(
	root: HTMLElement,
	subjects: { value: string; label: string }[],
	currentValue: string,
	onPick: (value: string, label: string) => void,
) {
	document.getElementById("admin-course-filter-dialog")?.remove();
	const dialog = document.createElement("dialog");
	dialog.id = "admin-course-filter-dialog";
	dialog.setAttribute("aria-labelledby", "admin-course-filter-heading");
	dialog.className =
		"arca-modal max-h-[82dvh] w-[min(32rem,calc(100%-2rem))] p-0";
	renderMarkup(
		dialog,
		`<div class="flex max-h-[82dvh] flex-col">
			<header class="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
				<h2 id="admin-course-filter-heading" class="text-base font-semibold tracking-tight text-fg1">Filter by course</h2>
				<button type="button" data-close-course-filter aria-label="Close" class="grid size-8 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg3 hover:text-fg1">
					<i data-lucide="x" class="size-4" aria-hidden="true"></i>
				</button>
			</header>
			<div class="border-b border-border px-5 py-3">
				<div class="flex items-center gap-2 rounded-xs border border-border bg-bg3 px-3 py-2 focus-within:border-white/25">
					<i data-lucide="search" class="size-4 shrink-0 text-fg4" aria-hidden="true"></i>
					<input type="search" data-course-modal-search placeholder="Search courses…" aria-label="Search courses" class="min-w-0 flex-1 bg-transparent text-sm text-fg1 placeholder:text-fg-placeholder focus-visible:outline-none" />
				</div>
			</div>
			<div data-course-modal-list class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3"></div>
		</div>`,
	);

	const close = () => {
		if (dialog.open) dialog.close();
		dialog.remove();
	};
	const list = dialog.querySelector<HTMLElement>("[data-course-modal-list]")!;
	const searchInput = dialog.querySelector<HTMLInputElement>(
		"[data-course-modal-search]",
	)!;

	const renderList = (query = "") => {
		const q = query.trim().toLowerCase();
		const all = [{ value: "", label: "All courses" }, ...subjects].filter(
			(opt) => !q || opt.label.toLowerCase().includes(q),
		);
		list.replaceChildren();
		if (!all.length) {
			const empty = document.createElement("p");
			empty.className = "py-6 text-center text-xs text-fg4";
			empty.textContent = "No matching courses.";
			list.append(empty);
			return;
		}
		for (const opt of all) {
			const active = opt.value === currentValue;
			const btn = document.createElement("button");
			btn.type = "button";
			btn.className = `flex w-full items-center justify-between gap-2 rounded-xs px-3 py-2 text-left text-sm transition-colors ${
				active
					? "bg-bg4 font-medium text-fg1"
					: "text-fg3 hover:bg-bg3 hover:text-fg1"
			}`;
			const labelSpan = document.createElement("span");
			labelSpan.className = "min-w-0 truncate";
			labelSpan.textContent = opt.label;
			btn.append(labelSpan);
			if (active) {
				const check = document.createElement("i");
				check.dataset.lucide = "check";
				check.className = "size-4 shrink-0 text-fg1";
				check.setAttribute("aria-hidden", "true");
				btn.append(check);
			}
			btn.addEventListener("click", () => {
				onPick(opt.value, opt.label);
				close();
			});
			list.append(btn);
		}
		initIcons(list);
	};

	searchInput.addEventListener("input", () => renderList(searchInput.value));
	dialog
		.querySelector("[data-close-course-filter]")
		?.addEventListener("click", close);
	dialog.addEventListener("cancel", (event) => {
		event.preventDefault();
		close();
	});
	dialog.addEventListener("click", (event) => {
		if (event.target === dialog) close();
	});

	root.append(dialog);
	initIcons(dialog);
	renderList();
	dialog.showModal();
	searchInput.focus();
}

async function loadPostOptions(
	form: HTMLFormElement,
	status: HTMLElement,
	root: HTMLElement,
	onChanged: () => void,
) {
	const departments = form.querySelector<HTMLSelectElement>(
		'select[name="department_id"]',
	)!;
	const subjectInput = form.querySelector<HTMLInputElement>(
		'input[name="subject_id"]',
	)!;
	const courseBtn = form.querySelector<HTMLButtonElement>(
		"[data-course-picker-btn]",
	)!;
	const courseLabel = form.querySelector<HTMLElement>(
		"[data-course-picker-label]",
	)!;
	setOptions(departments, "All departments", []);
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
		const subjectOptions = requireList<Subject>(subjectData)
			.sort((a, b) => a.name.localeCompare(b.name))
			.map(({ id, code, name }) => ({
				value: String(id),
				label: `${code} · ${name}`,
			}));
		courseBtn.disabled = false;
		courseBtn.onclick = () => {
			openAdminCourseFilterModal(
				root,
				subjectOptions,
				subjectInput.value,
				(value, label) => {
					subjectInput.value = value;
					courseLabel.textContent = label;
					onChanged();
				},
			);
		};
		departments.disabled = false;
		showMessage(status, "");
	} catch (error) {
		showMessage(
			status,
			`Could not load department and course filters: ${errorMessage(error)}`,
			() => void loadPostOptions(form, status, root, onChanged),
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
