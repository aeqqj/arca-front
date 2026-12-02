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
	errorMessage,
	fieldValue,
	mountAdmin,
	openDialog,
	pageCount,
	pageHeader,
	renderMarkup,
	renderPagination,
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

const filterMarkup = `<select class="${controlClass}" name="department_id" aria-label="Department" disabled></select>
	<select class="${controlClass}" name="subject_id" aria-label="Course" disabled></select>`;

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
				<form class="flex flex-wrap items-center gap-3">
					<div class="flex-1 min-w-48">${tableSearchBar({ id: "posts-search", placeholder: pending ? "Search pending posts…" : "Search title or content…" })}</div>
					${filterMarkup}
					${
						pending
							? ""
							: `<select name="status" class="${controlClass}" aria-label="Post status">
						<option value="APPROVED">Approved</option><option value="PENDING_APPROVAL">Pending approval</option>
						<option value="REJECTED">Rejected</option><option value="SUPERSEDED">Superseded</option></select>`
					}
					<select name="sort" class="${controlClass}" aria-label="Sort posts">
						${pending ? '<option value="oldest">Oldest first</option><option value="newest">Newest first</option>' : '<option value="">Best match / newest</option><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="vote_score">Highest vote score</option>'}
					</select><button type="submit" class="${buttonClass}">Search</button>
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
				'<p class="p-6 text-center text-body-md text-fg5">Select a post to preview</p>',
			);
			return;
		}
		const actions = document.createElement("div");
		actions.className =
			"flex flex-wrap gap-2 border-t border-border p-4 sm:p-6";
		const done = (success: string) => {
			showToast(success);
			pendingPosts = null;
			void load();
		};
		if (post.status === "PENDING_APPROVAL") {
			actions.append(
				actionButton("Approve", () => moderate(root, post, true, done)),
				actionButton("Reject", () => moderate(root, post, false, done)),
			);
		}
		actions.append(
			actionButton("Delete post", () => deletePost(root, post, done)),
		);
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
		table.hidden = true;
		table.replaceChildren();
		pagination.replaceChildren();
		const loading = pending ? "pending posts" : "posts";
		showMessage(message, `Loading ${loading}…`);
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
		applyFilters();
	});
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

export function moderate(
	root: HTMLElement,
	post: AdminPost,
	approved: boolean,
	done: (message: string) => void,
) {
	const { body, perform } = openDialog(
		root,
		approved ? "Approve post" : "Reject post",
	);
	const question = document.createElement("p");
	question.textContent = approved
		? `Make “${post.title || "Untitled post"}” visible to users?`
		: `Reject “${post.title || "Untitled post"}”?`;
	body.append(question);
	const form = document.createElement("form");
	form.className = "flex flex-col items-start gap-3";
	renderMarkup(
		form,
		`${approved ? "" : `<label class="flex w-full flex-col gap-1 text-body-md">Rejection reason (optional)<textarea name="reason" class="${controlClass}" rows="4"></textarea></label>`}
		<button type="submit" class="${buttonClass}">${approved ? "Approve post" : "Reject post"}</button>`,
	);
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
}

function deletePost(
	root: HTMLElement,
	post: AdminPost,
	done: (message: string) => void,
) {
	const { body, perform } = openDialog(root, "Delete post");
	const question = document.createElement("p");
	question.textContent = `Delete “${post.title || "Untitled post"}” and all of its versions?`;
	body.append(
		question,
		actionButton("Delete all versions", () => {
			void perform(
				() => api.delete(`${POSTS}/${post.id}`),
				() => done("Post deleted."),
			);
		}),
	);
}
