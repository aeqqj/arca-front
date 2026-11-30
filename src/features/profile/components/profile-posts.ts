import { api } from "../../../core/api/api.ts";
import { POST, VAULT } from "../../../core/api/endpoints.ts";
import {
	normalizePost,
	normalizePosts,
} from "../../../core/api/normalizers.ts";
import { showToast } from "../../../shared/components/toast.ts";
import {
	createPostCard,
	postHref,
} from "../../post/components/communityPost.ts";
import { readVaultEntries, type VaultEntry } from "../profile-data.ts";
import { profileButtonStyle } from "./profile.ts";

function message(text: string) {
	const element = document.createElement("p");
	element.className = "text-body-md text-fg4";
	element.setAttribute("role", "status");
	element.textContent = text;
	return element;
}

function button(text: string, action: () => void) {
	const control = document.createElement("button");
	control.type = "button";
	control.className = profileButtonStyle;
	control.textContent = text;
	control.addEventListener("click", action);
	return control;
}

export async function loadProfilePosts(
	host: HTMLElement,
	userId: number,
	own: boolean,
) {
	host.replaceChildren(message("Loading posts…"));
	try {
		const raw = await api.get<unknown>(
			own ? `${POST.BASE}/mine` : POST.BY_USER(String(userId)),
		);
		if (!host.isConnected) return;
		if (!Array.isArray(raw)) throw new Error("Invalid posts response.");
		const posts = normalizePosts(raw);
		host.replaceChildren();
		if (!posts.length) {
			host.append(
				message(
					own
						? "You haven’t published or submitted any posts yet."
						: "No approved posts yet.",
				),
			);
			return;
		}
		for (const post of posts) {
			const card = createPostCard(post);
			if (own) {
				const { status, rejectionReason } = post;
				const name =
					typeof status === "string" ? postStatusLabel(status) : "";
				if (name) {
					const badge = message(name);
					badge.removeAttribute("role");
					badge.className =
						"w-fit rounded-xs border border-border bg-bg3 px-2 py-1 text-body-sm text-fg3";
					card.prepend(badge);
				}
				if (status === "REJECTED" && rejectionReason?.trim()) {
					const reason = document.createElement("p");
					reason.className =
						"whitespace-pre-wrap border-t border-border pt-3 text-body-md text-fg3 [overflow-wrap:anywhere]";
					reason.textContent = `Rejection reason: ${rejectionReason}`;
					card.append(reason);
				}
			}
			host.append(card);
		}
	} catch {
		host.replaceChildren(
			message("Could not load posts."),
			button("Retry", () => void loadProfilePosts(host, userId, own)),
		);
	}
}

function postStatusLabel(status: string) {
	switch (status) {
		case "PENDING_APPROVAL":
			return "Pending approval";
		case "REJECTED":
			return "Rejected";
		case "APPROVED":
			return "Approved";
		default:
			return "";
	}
}

const savedBatchSize = 8;

export async function loadSavedPosts(host: HTMLElement) {
	host.replaceChildren(message("Loading saved posts…"));
	try {
		const entries = readVaultEntries(await api.get<unknown>(VAULT.USER));
		if (!host.isConnected) return;
		host.replaceChildren();
		const empty = message("You haven’t saved any posts yet.");
		const list = document.createElement("div");
		list.className = "flex flex-col gap-4";
		let offset = 0;
		let count = entries.length;
		const more = button("Show more saved posts", appendBatch);
		host.append(empty, list, more);
		appendBatch();

		function appendBatch() {
			empty.hidden = count !== 0;
			const batch = entries.slice(offset, offset + savedBatchSize);
			offset += batch.length;
			more.hidden = offset >= entries.length;
			for (const entry of batch) {
				list.append(
					createSavedEntry(entry, () => {
						count--;
						empty.hidden = count !== 0;
					}),
				);
			}
		}
	} catch {
		host.replaceChildren(
			message("Could not load saved posts."),
			button("Retry", () => void loadSavedPosts(host)),
		);
	}
}

function createSavedEntry(entry: VaultEntry, onRemove: () => void) {
	const section = document.createElement("div");
	section.className =
		"overflow-hidden rounded-md border border-border bg-bg2";
	const preview = document.createElement("div");
	const form = document.createElement("form");
	form.className =
		"flex flex-col gap-2 border-t border-border px-4 py-3 sm:px-5";
	const label = document.createElement("label");
	label.className = "flex flex-col gap-1.5 text-body-md";
	label.textContent = "Saved label";
	const input = document.createElement("input");
	input.type = "text";
	input.maxLength = 255;
	input.value = entry.label ?? "";
	input.placeholder = "Add a label…";
	input.className =
		"min-w-0 rounded-xs border border-border bg-bg3 px-3 py-2 text-fg1";
	label.append(input);
	const actions = document.createElement("div");
	actions.className = "flex flex-wrap gap-2";
	const save = document.createElement("button");
	save.type = "submit";
	save.className = profileButtonStyle;
	save.textContent = "Save label";
	const remove = button("Remove from saved", () => {
		if (!window.confirm("Remove this post from your saved posts?")) return;
		void mutate(async () => {
			await api.delete(
				`${VAULT.REMOVE}?${new URLSearchParams({ postId: String(entry.post_id) })}`,
			);
			const next =
				(
					section.nextElementSibling ?? section.previousElementSibling
				)?.querySelector<HTMLElement>("a, button, input") ??
				section
					.closest("[data-profile-page]")
					?.querySelector<HTMLElement>(
						"[aria-current=page][data-profile-tab]",
					);
			onRemove();
			section.remove();
			if (next?.isConnected) next.focus();
			return "Post removed from saved posts.";
		});
	});
	const feedback = message("");
	feedback.classList.add("empty:hidden");
	actions.append(save, remove);
	form.append(label, actions, feedback);
	section.append(preview, form);

	form.addEventListener("submit", (event) => {
		event.preventDefault();
		const newLabel = input.value.trim() || null;
		void mutate(async () => {
			const result = await api.put<VaultEntry>(VAULT.EDIT, {
				post_id: entry.post_id,
				new_label: newLabel,
			});
			input.value = result.label ?? "";
			return "Label saved.";
		});
	});

	async function mutate(action: () => Promise<string>) {
		if (save.disabled) return;
		save.disabled = remove.disabled = input.disabled = true;
		feedback.classList.remove("text-bad");
		feedback.textContent = "Saving…";
		try {
			const success = await action();
			feedback.textContent = "";
			showToast(success);
		} catch {
			feedback.classList.add("text-bad");
			feedback.textContent =
				"Could not update this saved post. Try again.";
		} finally {
			save.disabled = remove.disabled = input.disabled = false;
		}
	}

	async function loadPreview() {
		preview.className = "flex flex-col gap-2 p-4 sm:p-5";
		preview.replaceChildren(message("Loading post preview…"));
		try {
			const post = normalizePost(
				await api.get<unknown>(POST.BY_ID(String(entry.post_id))),
			);
			if (post.id !== entry.post_id)
				throw new Error("Invalid post preview.");
			if (!section.isConnected) return;
			const card = createPostCard(post);
			card.classList.remove("border", "rounded-md");
			preview.className = "";
			preview.replaceChildren(card);
		} catch {
			const link = document.createElement("a");
			link.href = postHref(entry.post_id);
			link.className = "link w-fit text-body-md underline";
			link.textContent = "Open post";
			preview.replaceChildren(
				message("Could not load this post preview."),
				link,
				button("Retry preview", () => void loadPreview()),
			);
		}
	}

	void loadPreview();
	return section;
}
