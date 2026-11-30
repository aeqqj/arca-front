import type { CommunityPost } from "../../../post/components/communityPost.ts";
import { escapeHtml, formatDate } from "../../admin-ui.ts";
import { tableEmptyRow } from "./tableEmptyRow.ts";

export type AdminPost = CommunityPost;

export function postAuthor(post: AdminPost) {
	return (
		`${post.firstName ?? ""} ${post.lastName ?? ""}`.trim() ||
		"Unknown author"
	);
}

export function postSubjects(post: AdminPost) {
	return (
		post.subjects
			?.map(({ name }) => name)
			.filter(Boolean)
			.join(", ") ||
		post.postTag ||
		"—"
	);
}

export function postsTable(posts: AdminPost[]) {
	return /* HTML */ ` <table class="data-table data-table--posts">
		<colgroup>
			<col class="w-[30%]" />
			<col class="w-[18%]" />
			<col class="w-[17%]" />
			<col class="w-[18%]" />
			<col class="w-[17%]" />
		</colgroup>
		<thead>
			<tr>
				<th>Title</th>
				<th>Author</th>
				<th>Department</th>
				<th>Courses</th>
				<th class="text-right">Created</th>
			</tr>
		</thead>
		<tbody>
			${posts.length === 0
				? tableEmptyRow(5, "No posts found")
				: posts
						.map(
							(post) => `
					<tr data-post-id="${escapeHtml(post.id)}">
						<td class="text-fg2 truncate"><button class="max-w-full truncate text-left hover:underline focus-visible:outline focus-visible:outline-fg4" type="button" aria-expanded="false" aria-controls="admin-post-preview">${escapeHtml(post.title || "Untitled post")}</button></td>
						<td class="text-fg3 truncate">${escapeHtml(postAuthor(post))}</td>
						<td class="text-fg3 truncate">${escapeHtml(post.departmentName || "—")}</td>
						<td class="text-fg3 truncate">${escapeHtml(postSubjects(post))}</td>
						<td class="text-right text-fg4 truncate">${formatDate(post.createdAt)}</td>
					</tr>`,
						)
						.join("")}
		</tbody>
	</table>`;
}

export function updatePostTableSelection(
	root: ParentNode,
	selectedId: number | null,
) {
	for (const row of root.querySelectorAll<HTMLTableRowElement>(
		"[data-post-id]",
	)) {
		const selected = Number(row.dataset.postId) === selectedId;
		row.classList.toggle("row-selected", selected);
		row.querySelector("button")?.setAttribute(
			"aria-expanded",
			String(selected),
		);
	}
}
