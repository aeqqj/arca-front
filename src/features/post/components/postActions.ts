import { api } from "../../../core/api/api.ts";
import { POST, VAULT, VOTE } from "../../../core/api/endpoints.ts";
import {
	normalizePost,
	normalizePosts,
} from "../../../core/api/normalizers.ts";
import { getCurrentUser, isAdmin } from "../../../core/auth/session.ts";
import { openAuthPromptModal } from "../../../shared/components/authPromptModal.ts";
import { showToast } from "../../../shared/components/toast.ts";
import { openSaveToVaultModal } from "../../../shared/components/saveToVaultModal.ts";
import { initIcons } from "../../../shared/icons.ts";
import { SPRING_PRESETS, springPop } from "../../../shared/utils/spring.ts";
import { applyVoteChange, readVote, type VoteType } from "../post-contract.ts";
import {
	postHref,
	type CommunityPost,
} from "./communityPost.ts";
import { createPostEdit } from "./postEdit.ts";

export interface PostActionSlots {
	rail: HTMLElement;
	manageSlot: HTMLElement;
	statusSlot: HTMLElement;
}

export async function mountPostActions(
	slots: PostActionSlots,
	detail: HTMLElement,
	post: CommunityPost,
	onDelete: () => void,
) {
	const { rail, manageSlot, statusSlot } = slots;
	statusSlot.textContent = "";

	async function loadSession(force = false) {
		let user: Awaited<ReturnType<typeof getCurrentUser>>;
		try {
			user = await getCurrentUser(force);
		} catch {
			user = null;
		}
		if (!rail.isConnected) return;
		rail.replaceChildren();
		manageSlot.replaceChildren();
		statusSlot.replaceChildren();

		if (!user) {
			const group = document.createElement("div");
			group.className =
				"flex flex-row items-center gap-1.5 rounded-xs border border-border bg-bg2 p-1.5 md:w-12 md:flex-col md:gap-2 md:py-2.5";
			group.setAttribute("role", "group");
			group.setAttribute("aria-label", "Vote on this revision");

			const upvote = railIconButton("arrow-up", "Sign in to upvote");
			const score = document.createElement("span");
			score.className =
				"min-w-8 text-center text-sm font-semibold tabular-nums text-fg2";
			score.textContent = String(
				(post.upvoteCount ?? 0) - (post.downvoteCount ?? 0),
			);
			const downvote = railIconButton(
				"arrow-down",
				"Sign in to downvote",
			);
			upvote.addEventListener("click", () =>
				openAuthPromptModal("vote on posts"),
			);
			downvote.addEventListener("click", () =>
				openAuthPromptModal("vote on posts"),
			);
			group.append(upvote, score, downvote);
			rail.append(group);
			addShareControl(rail);

			const saveBtn = railStandaloneButton(
				"bookmark",
				"Sign in to save post",
			);
			saveBtn.addEventListener("click", () =>
				openAuthPromptModal("save posts to your vault"),
			);
			rail.append(saveBtn);
			initIcons(rail);
			return;
		}

		addVoteControls(rail, statusSlot, post);
		addShareControl(rail);
		addSaveControl(rail, statusSlot, post.id);
		initIcons(rail);

		const refreshHistory = addHistory(detail, post);
		if (
			(post.userId !== undefined && post.userId === user.id) ||
			isAdmin(user)
		) {
			addManagement(
				manageSlot,
				statusSlot,
				detail,
				post,
				refreshHistory,
				onDelete,
			);
		}
	}

	await loadSession();
}

function addVoteControls(
	rail: HTMLElement,
	statusSlot: HTMLElement,
	post: CommunityPost,
) {
	const row = String(post.id);
	let approved = post.status === "APPROVED";

	const group = document.createElement("div");
	group.className =
		"flex flex-row items-center gap-1.5 rounded-xs border border-border bg-bg2 p-1.5 md:w-12 md:flex-col md:gap-2 md:py-2.5";
	group.setAttribute("role", "group");
	group.setAttribute("aria-label", "Vote on this revision");

	const upvote = railIconButton("arrow-up", "Upvote");
	const score = document.createElement("span");
	score.className =
		"min-w-8 text-center text-sm font-semibold tabular-nums text-fg2";
	score.setAttribute("aria-live", "polite");
	const downvote = railIconButton("arrow-down", "Downvote");

	const retry = inlineButton("Reload vote");
	retry.hidden = true;
	const error = message("alert");

	let vote: VoteType | null = null;
	let counts = { up: post.upvoteCount ?? 0, down: post.downvoteCount ?? 0 };
	const types = [
		[upvote, "UPVOTE"],
		[downvote, "DOWNVOTE"],
	] as const;
	let ready = false;

	group.append(upvote, score, downvote);
	rail.append(group);
	statusSlot.append(retry, error);

	function render(busy: boolean) {
		for (const [button, type] of types) {
			const active = vote === type;
			button.setAttribute("aria-pressed", String(active));
			button.title = active
				? `Remove your ${type.toLowerCase()}`
				: type === "UPVOTE"
					? "Upvote"
					: "Downvote";
			button.disabled = busy || !ready || (!approved && !active);
			button.classList.toggle("text-good", type === "UPVOTE" && active);
			button.classList.toggle("text-bad", type === "DOWNVOTE" && active);
			button.classList.toggle("text-fg4", !active);
		}
		const net = counts.up - counts.down;
		score.textContent = String(net);
		score.title = `${counts.up} upvotes · ${counts.down} downvotes`;
		score.classList.toggle("text-good", vote === "UPVOTE");
		score.classList.toggle("text-bad", vote === "DOWNVOTE");
		score.classList.toggle("text-fg2", vote === null);
		retry.hidden = busy || ready;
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
				springPop(button, {
					scaleFrom: 0.9,
					config: SPRING_PRESETS.stiff,
				});
				springPop(score, {
					scaleFrom: 0.92,
					config: SPRING_PRESETS.stiff,
				});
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

function addShareControl(rail: HTMLElement) {
	const button = railStandaloneButton(
		"square-arrow-out-up-right",
		"Copy post link",
	);
	button.addEventListener("click", async () => {
		try {
			await navigator.clipboard.writeText(window.location.href);
			springPop(button, { scaleFrom: 0.9, config: SPRING_PRESETS.stiff });
			showToast("Post link copied.");
		} catch {
			showToast("Could not copy link.", "error");
		}
	});
	rail.append(button);
}

function addSaveControl(
	rail: HTMLElement,
	statusSlot: HTMLElement,
	rowId: number,
) {
	const button = railStandaloneButton("bookmark", "Checking saved status…");
	const error = message("alert");
	rail.append(button);
	statusSlot.append(error);
	let saved: boolean | undefined;

	async function load() {
		button.disabled = true;
		button.setAttribute("aria-label", "Checking saved status…");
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
		const label =
			saved === undefined
				? "Reload saved status"
				: saved
					? "Unsave post"
					: "Save post";
		button.setAttribute("aria-label", label);
		button.title = label;
		button.setAttribute("aria-pressed", String(Boolean(saved)));
		button.classList.toggle("border-fg-link/45", Boolean(saved));
		button.classList.toggle("bg-fg-link/10", Boolean(saved));
		button.classList.toggle("text-fg-link", Boolean(saved));
	}

	button.addEventListener("click", () => {
		if (button.disabled) return;
		if (saved === undefined) {
			void load();
			return;
		}
		error.textContent = "";
		void openSaveToVaultModal(rowId, {
			onChanged(nextSaved) {
				saved = nextSaved;
				if (button.isConnected) {
					render();
					springPop(button, {
						scaleFrom: 0.9,
						config: SPRING_PRESETS.stiff,
					});
				}
			},
		});
	});
	void load();
}

function addHistory(detail: HTMLElement, post: CommunityPost) {
	const { id: currentRowId, postId } = post;
	if (!postId) return () => {};
	const history = document.createElement("details");
	history.className =
		"rounded-xs border border-border bg-bg2 p-4 text-sm sm:p-5";
	const summary = document.createElement("summary");
	summary.className =
		"cursor-pointer rounded-xs font-semibold text-fg1 focus-visible:outline-fg-link";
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
			const retry = inlineButton("Retry");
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
	manageSlot: HTMLElement,
	statusSlot: HTMLElement,
	detail: HTMLElement,
	post: CommunityPost,
	onRevision: () => void,
	onDelete: () => void,
) {
	const remove = inlineButton("Delete");
	remove.className =
		"min-h-9 rounded-xs border border-bad/35 px-3 text-sm font-medium text-bad transition-colors hover:bg-bad/10 disabled:opacity-60";
	const error = message("alert");
	let edit: HTMLButtonElement | undefined;
	let editor: ReturnType<typeof createPostEdit> | undefined;
	if (post.status === "APPROVED") {
		const button = inlineButton("Edit");
		button.className =
			"min-h-9 rounded-xs border border-border px-3 text-sm font-medium text-fg2 transition-colors hover:bg-bg3 disabled:opacity-60";
		const editPanel = createPostEdit(
			post,
			() => {
				button.textContent = "View revision";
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
		manageSlot.append(button);
		detail.querySelector("article")?.after(editPanel.panel);
	}
	manageSlot.append(remove);
	statusSlot.append(error);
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
				remove.textContent = "Delete";
			}
		}
	});
}

function railIconButton(icon: string, label: string): HTMLButtonElement {
	const button = document.createElement("button");
	button.type = "button";
	button.className =
		"grid size-9 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg3 hover:text-fg1 disabled:opacity-40";
	button.setAttribute("aria-label", label);
	button.title = label;
	const i = document.createElement("i");
	i.dataset.lucide = icon;
	i.className = "size-5";
	i.setAttribute("aria-hidden", "true");
	button.append(i);
	return button;
}

function railStandaloneButton(icon: string, label: string): HTMLButtonElement {
	const button = document.createElement("button");
	button.type = "button";
	button.className =
		"grid size-12 shrink-0 place-items-center rounded-xs border border-border bg-bg2 text-fg3 transition-colors hover:bg-bg3 hover:text-fg1 disabled:opacity-40";
	button.setAttribute("aria-label", label);
	button.title = label;
	const i = document.createElement("i");
	i.dataset.lucide = icon;
	i.className = "size-5";
	i.setAttribute("aria-hidden", "true");
	button.append(i);
	return button;
}

function inlineButton(label: string) {
	const button = document.createElement("button");
	button.type = "button";
	button.className =
		"min-h-8 rounded-xs border border-border px-2.5 text-xs text-fg2 hover:bg-bg3 disabled:opacity-60";
	button.textContent = label;
	return button;
}

function message(role: "alert" | "status") {
	const node = document.createElement("p");
	node.className = `text-xs ${role === "alert" ? "text-bad" : "text-fg3"} empty:hidden`;
	node.setAttribute("role", role);
	return node;
}

export function postStatusLabel(status: string) {
	return (
		status.charAt(0).toUpperCase() +
		status.slice(1).toLowerCase().replaceAll("_", " ")
	);
}
