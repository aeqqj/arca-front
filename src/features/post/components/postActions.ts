import { api } from "../../../core/api/api.ts";
import { POST, VAULT, VOTE } from "../../../core/api/endpoints.ts";
import { normalizePost } from "../../../core/api/normalizers.ts";
import { getCurrentUser, isAdmin } from "../../../core/auth/session.ts";
import { openAuthPromptModal } from "../../../shared/components/authPromptModal.ts";
import { showToast } from "../../../shared/components/toast.ts";
import { openSaveToVaultModal } from "../../../shared/components/saveToVaultModal.ts";
import { initIcons } from "../../../shared/icons.ts";
import { SPRING_PRESETS, springPop } from "../../../shared/utils/spring.ts";
import { applyVoteChange, readVote, type VoteType } from "../post-contract.ts";
import type { CommunityPost } from "./communityPost.ts";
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

		if (
			(post.userId !== undefined && post.userId === user.id) ||
			isAdmin(user)
		) {
			addManagement(manageSlot, statusSlot, detail, post, onDelete);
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

	const upvote = railIconButton("arrow-up", "Upvote", "good");
	const score = document.createElement("span");
	score.className =
		"min-w-8 text-center text-sm font-semibold tabular-nums text-fg2";
	score.setAttribute("aria-live", "polite");
	const downvote = railIconButton("arrow-down", "Downvote", "bad");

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
	let submitting = false;

	group.append(upvote, score, downvote);
	rail.append(group);
	statusSlot.append(retry, error);

	function render(loading: boolean) {
		for (const [button, type] of types) {
			const active = vote === type;
			button.setAttribute("aria-pressed", String(active));
			button.title = active
				? `Remove your ${type.toLowerCase()}`
				: type === "UPVOTE"
					? "Upvote"
					: "Downvote";
			button.disabled = loading || !ready || (!approved && !active);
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
		retry.hidden = loading || ready;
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
			if (button.disabled || submitting) return;
			const prevVote = vote;
			const prevCounts = { ...counts };
			const optimisticNext: VoteType | null =
				vote === type ? null : type;
			counts = applyVoteChange(prevCounts, prevVote, optimisticNext);
			vote = optimisticNext;
			submitting = true;
			render(false);
			springPop(button, {
				scaleFrom: 0.9,
				config: SPRING_PRESETS.stiff,
			});
			springPop(score, {
				scaleFrom: 0.92,
				config: SPRING_PRESETS.stiff,
			});
			try {
				let confirmed: VoteType | null = null;
				if (prevVote === type) {
					await api.delete(VOTE.BY_POST(row));
				} else {
					confirmed = readVote(
						await api.post<unknown>(VOTE.BASE, {
							post_id: post.id,
							vote_type: type,
						}),
					);
				}
				if (!group.isConnected) return;
				if (confirmed !== optimisticNext) {
					counts = applyVoteChange(prevCounts, prevVote, confirmed);
					vote = confirmed;
				}
			} catch {
				if (!group.isConnected) return;
				counts = prevCounts;
				vote = prevVote;
				ready = false;
				error.textContent =
					"Could not confirm your vote. Reload it before trying again.";
			} finally {
				submitting = false;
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

function openDeletePostModal(postTitle: string): Promise<boolean> {
	return new Promise((resolve) => {
		document.getElementById("arca-delete-post-dialog")?.remove();
		const dialog = document.createElement("dialog");
		dialog.id = "arca-delete-post-dialog";
		dialog.setAttribute("aria-labelledby", "delete-post-heading");
		dialog.className = "arca-modal w-[min(26rem,calc(100%-2rem))]";
		dialog.innerHTML = /* HTML */ `
			<div class="flex flex-col">
				<header
					class="flex items-start justify-between gap-4 border-b border-border px-5 py-4"
				>
					<div class="flex items-start gap-3">
						<span
							class="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xs border border-bad/30 bg-bad/10 text-bad"
							aria-hidden="true"
						>
							<i data-lucide="circle-alert" class="size-4"></i>
						</span>
						<div class="min-w-0">
							<h2
								id="delete-post-heading"
								class="text-base font-semibold tracking-tight text-fg1"
							>
								Delete post?
							</h2>
							<p
								data-delete-post-copy
								class="mt-1 text-xs leading-relaxed text-fg4"
							></p>
						</div>
					</div>
					<button
						type="button"
						data-delete-cancel
						aria-label="Cancel"
						class="grid size-8 shrink-0 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg3 hover:text-fg1"
					>
						<i data-lucide="x" class="size-4" aria-hidden="true"></i>
					</button>
				</header>
				<div class="flex items-center justify-end gap-2 px-5 py-4">
					<button
						type="button"
						data-delete-cancel
						class="inline-flex min-h-9 items-center justify-center rounded-xs border border-border bg-bg2 px-4 text-xs font-medium text-fg2 transition-colors hover:bg-bg3 hover:text-fg1"
					>
						Cancel
					</button>
					<button
						type="button"
						data-delete-confirm
						class="inline-flex min-h-9 items-center justify-center rounded-xs border border-bad/40 bg-bad/15 px-4 text-xs font-medium text-bad transition-colors hover:border-bad/60 hover:bg-bad/25"
					>
						Delete post
					</button>
				</div>
			</div>
		`;
		dialog.querySelector("[data-delete-post-copy]")!.textContent =
			`This will permanently delete “${postTitle || "Untitled post"}” and its attachments. This action cannot be undone.`;

		document.body.append(dialog);
		initIcons(dialog);
		dialog.showModal();

		let settled = false;
		const finish = (confirmed: boolean) => {
			if (settled) return;
			settled = true;
			if (dialog.open) dialog.close();
			dialog.remove();
			resolve(confirmed);
		};
		dialog
			.querySelectorAll("[data-delete-cancel]")
			.forEach((btn) =>
				btn.addEventListener("click", () => finish(false)),
			);
		dialog
			.querySelector("[data-delete-confirm]")
			?.addEventListener("click", () => finish(true));
		dialog.addEventListener("cancel", (event) => {
			event.preventDefault();
			finish(false);
		});
		dialog.addEventListener("click", (event) => {
			if (event.target === dialog) finish(false);
		});
	});
}

function addManagement(
	manageSlot: HTMLElement,
	statusSlot: HTMLElement,
	detail: HTMLElement,
	post: CommunityPost,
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
				button.textContent = "Pending review";
				button.disabled = true;
				const badge = document.createElement("span");
				badge.className =
					"inline-flex items-center gap-1.5 rounded-xs border border-fg-link/30 bg-fg-link/10 px-2.5 py-1 text-xs font-medium text-fg-link";
				badge.textContent =
					"Edited · Submitted for review (pending approval)";
				statusSlot.append(badge);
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
		if (remove.disabled) return;
		const confirmed = await openDeletePostModal(post.title || "");
		if (!confirmed || !remove.isConnected) return;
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

function railIconButton(
	icon: string,
	label: string,
	hoverTone?: "good" | "bad",
): HTMLButtonElement {
	const button = document.createElement("button");
	button.type = "button";
	const hoverText =
		hoverTone === "good"
			? "hover:text-good"
			: hoverTone === "bad"
				? "hover:text-bad"
				: "hover:text-fg1";
	button.className = `grid size-9 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg3 ${hoverText} disabled:opacity-40`;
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
		"grid size-10 shrink-0 place-items-center rounded-xs border border-border bg-bg2 text-fg3 transition-colors hover:bg-bg3 hover:text-fg1 disabled:opacity-40 md:size-12";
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
