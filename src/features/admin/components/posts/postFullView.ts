import avatarPlaceholder from "/dog.png";
import { api } from "../../../../core/api/api.ts";
import { htmlToText } from "../../../../shared/utils/htmlToText.ts";
import {
	actionButton,
	errorMessage,
	escapeHtml,
	formatDate,
	renderMarkup,
	showMessage,
} from "../../admin-ui.ts";
import {
	postAuthor,
	postSubjects,
	type AdminPost,
} from "../tables/postsTable.ts";

export function postFullView(post: AdminPost) {
	const view = document.createElement("article");
	view.className = "flex min-w-0 flex-col gap-4 p-4 sm:p-6";
	renderMarkup(
		view,
		`<div class="flex gap-4">
		<img src="${avatarPlaceholder}" alt="" class="size-12 rounded-xs shrink-0" />
		<div class="min-w-0"><p class="text-body-lg text-fg3 break-all">${escapeHtml(postAuthor(post))}</p>
			<p class="text-body-md text-fg4">${formatDate(post.createdAt)} · ${escapeHtml(post.status?.replaceAll("_", " ").toLowerCase() || "Unknown status")}</p></div>
		</div>
		<h2 class="text-title-lg font-medium text-fg2 [overflow-wrap:anywhere]">${escapeHtml(post.title || "Untitled post")}</h2>
		<p class="text-body-md text-fg4 [overflow-wrap:anywhere]">${escapeHtml(postSubjects(post))}</p>
		<p class="whitespace-pre-wrap text-body-lg text-fg3 [overflow-wrap:anywhere]">${escapeHtml(htmlToText(post.content ?? ""))}</p>
		${post.rejectionReason ? `<p class="text-body-md text-fg3 [overflow-wrap:anywhere]">Rejection reason: ${escapeHtml(post.rejectionReason)}</p>` : ""}`,
	);
	const attachments = document.createElement("div");
	attachments.className =
		"flex flex-col items-start gap-2 border-t border-border pt-4 text-body-md";
	const status = document.createElement("p");
	status.setAttribute("role", "status");
	for (const link of post.links ?? []) {
		try {
			const url = new URL(link.url);
			if (url.protocol !== "https:" && url.protocol !== "http:") continue;
			const anchor = document.createElement("a");
			anchor.href = url.href;
			anchor.target = "_blank";
			anchor.rel = "noopener noreferrer";
			anchor.className =
				"text-fg-link underline [overflow-wrap:anywhere]";
			anchor.textContent = link.label || url.href;
			attachments.append(anchor);
		} catch {
			/* Ignore invalid stored links. */
		}
	}
	for (const file of post.files ?? []) {
		if (!(file.id > 0)) continue;
		attachments.append(
			actionButton(
				`Download ${file.fileName || "attachment"}`,
				async (button) => {
					button.disabled = true;
					showMessage(status, "Downloading…");
					try {
						const blob = await api.download(
							`/api/v1/files/download/${file.id}`,
						);
						if (!view.isConnected) return;
						const url = URL.createObjectURL(blob);
						const anchor = document.createElement("a");
						anchor.href = url;
						anchor.download = file.fileName || "attachment";
						view.append(anchor);
						anchor.click();
						anchor.remove();
						window.setTimeout(() => URL.revokeObjectURL(url), 1000);
						showMessage(status, "");
					} catch (error) {
						showMessage(
							status,
							`Could not download attachment: ${errorMessage(error)}`,
						);
					} finally {
						button.disabled = false;
					}
				},
			),
		);
	}
	if (attachments.childElementCount) view.append(attachments, status);
	return view;
}
