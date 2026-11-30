import { api } from "../../../core/api/api.ts";
import { POST, VAULT, VOTE } from "../../../core/api/endpoints.ts";
import {
	normalizePost,
	normalizePosts,
} from "../../../core/api/normalizers.ts";
import { getCurrentUser, isAdmin } from "../../../core/auth/session.ts";
import { showToast } from "../../../shared/components/toast.ts";
import { applyVoteChange, readVote, type VoteType } from "../post-contract.ts";
import {
	postHref,
	setVoteSummary,
	type CommunityPost,
} from "./communityPost.ts";
import { createPostEdit } from "./postEdit.ts";

export async function mountPostActions(
	card: HTMLElement,
	detail: HTMLElement,
	post: CommunityPost,
	onDelete: () => void,
) {
	const bar = document.createElement("div");
	bar.className =
		"flex flex-wrap items-center gap-2 border-t border-border pt-3 text-sm";
	const status = message("status");
	status.textContent = "Loading post actions…";
	bar.append(status);
	card.append(bar);

	async function loadSession(force = false) {
		let user: Awaited<ReturnType<typeof getCurrentUser>>;
		try {
			user = await getCurrentUser(force);
		} catch {
			user = null;
		}
		if (!bar.isConnected) return;
		bar.replaceChildren();
		if (!user) {
			const retry = actionButton("Retry");
			status.textContent =
				"Could not verify your session for post actions.";
			bar.append(status, retry);
			retry.addEventListener("click", () => {
				retry.disabled = true;
				status.textContent = "Loading post actions…";
				void loadSession(true);
			});
			return;
		}

		addVoteControls(bar, card, post);
		addSaveControl(bar, post.id);
		const refreshHistory = addHistory(detail, post);
		if (
			(post.userId !== undefined && post.userId === user.id) ||
			isAdmin(user)
		) {
			addManagement(bar, detail, post, refreshHistory, onDelete);
		}
	}

	await loadSession();
}

function addVoteControls(
	bar: HTMLElement,
	card: HTMLElement,
	post: CommunityPost,
) {
	const row = String(post.id);
	let approved = post.status === "APPROVED";
	const upvote = actionButton("Upvote");
	const downvote = actionButton("Downvote");
	const retry = actionButton("Reload vote");
	const error = message("alert");
	let vote: VoteType | null = null;
	let counts = { up: post.upvoteCount ?? 0, down: post.downvoteCount ?? 0 };
	const summary = card.querySelector<HTMLElement>("[data-post-votes]")!;
	summary.setAttribute("aria-live", "polite");
	const types = [
		[upvote, "UPVOTE"],
		[downvote, "DOWNVOTE"],
	] as const;
	let ready = false;
	const group = document.createElement("div");
	group.className = "flex flex-wrap items-center gap-2";
	group.setAttribute("role", "group");
	group.setAttribute("aria-label", "Vote on this revision");
	group.append(upvote, downvote, retry, error);
	bar.append(group);

	function render(busy: boolean) {
		for (const [button, type] of types) {
			const active = vote === type;
			button.setAttribute("aria-pressed", String(active));
			button.title = active ? `Remove your ${type.toLowerCase()}` : "";
			button.disabled = busy || !ready || (!approved && !active);
		}
		retry.hidden = busy || ready;
		setVoteSummary(summary, counts.up, counts.down);
		group.hidden = !approved && ready && vote === null;
	}

	async function load(refreshCounts = false) {
		render(true);
		error.textContent = "";
		try {
			const [response, updated] = await Promise.all([
				api.get<unknown>(VOTE.MY_VOTE(row)),
				refreshCounts
					? api
							.get<unknown>(POST.BY_ID(row))
							.then(
								(value): CommunityPost => normalizePost(value),
							)
					: undefined,
			]);
			if (!group.isConnected) return;
			vote = readVote(response);
			if (updated) {
				approved = updated.status === "APPROVED";
				counts = {
					up: updated.upvoteCount ?? 0,
					down: updated.downvoteCount ?? 0,
				};
			}
			ready = true;
		} catch {
			if (group.isConnected)
				error.textContent = "Could not check your vote.";
		} finally {
			if (group.isConnected) render(false);
		}
	}

	retry.addEventListener("click", () => void load(true));
	for (const [button, type] of types) {
		button.addEventListener("click", async () => {
			if (button.disabled) return;
			render(true);
			try {
				let next: VoteType | null = null;
				if (vote === type) {
					await api.delete(VOTE.BY_POST(row));
				} else {
					next = readVote(
						await api.post<unknown>(VOTE.BASE, {
							post_id: post.id,
							vote_type: type,
						}),
					);
				}
				if (!group.isConnected) return;
				counts = applyVoteChange(counts, vote, next);
				vote = next;
			} catch {
				if (!group.isConnected) return;
				ready = false;
				error.textContent =
					"Could not confirm your vote. Reload it before trying again.";
			} finally {
				if (group.isConnected) render(false);
			}
		});
	}
	void load();
}

function addSaveControl(bar: HTMLElement, rowId: number) {
	const button = actionButton("Checking saved status…");
	const error = message("alert");
	bar.append(button, error);
	let saved: boolean | undefined;

	async function load() {
		button.disabled = true;
		button.textContent = "Checking saved status…";
		error.textContent = "";
		try {
			const value = await api.get<unknown>(VAULT.CHECK(String(rowId)));
			if (typeof value !== "boolean")
				throw new Error("Invalid saved status");
			saved = value;
		} catch {
			if (button.isConnected)
				error.textContent = "Could not check if the post is saved.";
		} finally {
			if (button.isConnected) render();
		}
	}

	function render() {
		button.disabled = false;
		button.textContent =
			saved === undefined
				? "Reload saved status"
				: saved
					? "Unsave post"
					: "Save post";
	}

	button.addEventListener("click", async () => {
		if (button.disabled) return;
		if (saved === undefined) {
			void load();
			return;
		}
		button.disabled = true;
		button.textContent = saved ? "Removing…" : "Saving…";
		error.textContent = "";
		try {
			if (saved) await api.delete(`${VAULT.REMOVE}?postId=${rowId}`);
			else await api.post(VAULT.ADD, { post_id: rowId });
			saved = !saved;
			if (button.isConnected) {
				showToast(
					saved ? "Post saved." : "Post removed from saved posts.",
				);
			}
		} catch {
			saved = undefined;
			if (button.isConnected)
				error.textContent =
					"Could not confirm the change. Reload saved status before trying again.";
		} finally {
			if (button.isConnected) render();
		}
	});
	void load();
}

function addHistory(detail: HTMLElement, post: CommunityPost) {
	const { id: currentRowId, postId } = post;
	if (!postId) return () => {};
	const history = document.createElement("details");
	history.className =
		"rounded-md border border-border bg-bg2 p-4 text-sm sm:p-5";
	const summary = document.createElement("summary");
	summary.className =
		"cursor-pointer rounded font-semibold text-fg1 focus-visible:outline-fg-link";
	summary.textContent = "Revision history";
	const body = document.createElement("div");
	body.className = "mt-3 text-fg3";
	history.append(summary, body);
	detail.append(history);
	let request = 0;

	async function load() {
		const current = ++request;
		const status = message("status");
		status.textContent = "Loading revisions…";
		body.replaceChildren(status);
		try {
			const rows: CommunityPost[] = normalizePosts(
				await api.get<unknown>(POST.BY_HISTORY(String(postId))),
			);
			if (!body.isConnected || current !== request) return;
			const list = document.createElement("ul");
			list.className = "space-y-2";
			for (const row of rows.sort(
				(a, b) => (b.version ?? 0) - (a.version ?? 0),
			)) {
				const item = document.createElement("li");
				const title = `${row.version === undefined ? "Revision" : `Version ${row.version}`} · ${row.title || "Untitled post"}`;
				item.className = "[overflow-wrap:anywhere]";
				if (row.id === currentRowId) {
					item.setAttribute("aria-current", "true");
					item.textContent = `${title} (viewing)`;
				} else {
					const link = document.createElement("a");
					link.className = "text-fg-link underline";
					link.href = postHref(row.id);
					link.textContent = title;
					item.append(link);
				}
				if (row.status)
					item.append(` · ${postStatusLabel(row.status)}`);
				list.append(item);
			}
			if (rows.length) body.replaceChildren(list);
			else status.textContent = "No revisions are available.";
		} catch {
			if (!body.isConnected || current !== request) return;
			status.textContent = "Could not load revisions.";
			const retry = actionButton("Retry");
			retry.addEventListener("click", () => void load());
			body.append(retry);
		}
	}

	history.addEventListener("toggle", () => {
		if (history.open && history.isConnected) void load();
	});
	return () => {
		if (history.open && history.isConnected) void load();
	};
}

function addManagement(
	bar: HTMLElement,
	detail: HTMLElement,
	post: CommunityPost,
	onRevision: () => void,
	onDelete: () => void,
) {
	const remove = actionButton("Delete post");
	remove.classList.add("text-bad");
	const error = message("alert");
	let edit: HTMLButtonElement | undefined;
	let editor: ReturnType<typeof createPostEdit> | undefined;
	if (post.status === "APPROVED") {
		const button = actionButton("Edit post");
		const editPanel = createPostEdit(
			post,
			() => {
				button.textContent = "View submitted revision";
				onRevision();
			},
			(busy) => {
				remove.disabled = busy;
				button.disabled = busy;
			},
		);
		edit = button;
		editor = editPanel;
		button.addEventListener("click", () => editPanel.open(button));
		bar.append(button);
		detail.querySelector("article")?.after(editPanel.panel);
	}
	bar.append(remove, error);
	remove.addEventListener("click", async () => {
		if (
			remove.disabled ||
			!window.confirm("Delete this post and all its revisions?")
		)
			return;
		remove.disabled = true;
		if (edit) edit.disabled = true;
		editor?.lock(true);
		remove.textContent = "Deleting…";
		error.textContent = "";
		try {
			await api.delete(POST.BY_ID(String(post.id)));
			if (remove.isConnected) onDelete();
		} catch (cause) {
			if (remove.isConnected) {
				error.textContent = `Could not delete the post. ${cause instanceof Error ? cause.message : "Try again."}`;
			}
		} finally {
			if (remove.isConnected) {
				remove.disabled = false;
				if (edit) edit.disabled = false;
				editor?.lock(false);
				remove.textContent = "Delete post";
			}
		}
	});
}

function actionButton(label: string) {
	const button = document.createElement("button");
	button.type = "button";
	button.className =
		"min-h-9 rounded border border-border px-2.5 text-fg2 hover:bg-bg3 disabled:opacity-60 aria-pressed:border-fg-link/45 aria-pressed:bg-fg-link/10 aria-pressed:text-fg-link";
	button.textContent = label;
	return button;
}

function message(role: "alert" | "status") {
	const node = document.createElement("p");
	node.className = `${role === "alert" ? "text-bad" : "text-fg3"} empty:hidden`;
	node.setAttribute("role", role);
	return node;
}

export function postStatusLabel(status: string) {
	return (
		status.charAt(0).toUpperCase() +
		status.slice(1).toLowerCase().replaceAll("_", " ")
	);
}
