import { api } from "../../../core/api/api.ts";
import { POST, VAULT } from "../../../core/api/endpoints.ts";
import {
	normalizePost,
	normalizePosts,
} from "../../../core/api/normalizers.ts";
import { showToast } from "../../../shared/components/toast.ts";
import { bindYoutubeLinks } from "../../../shared/handlers/youtubeHandler.ts";
import { initIcons } from "../../../shared/icons.ts";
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

function createPostSkeleton() {
	const wrap = document.createElement("div");
	wrap.className = "flex flex-col gap-3";
	wrap.innerHTML = /* HTML */ `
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
				<span class="arca-shimmer h-3 w-2/3 rounded-xs"></span>
			</div>
		`,
		).join("")}
	`;
	return wrap;
}

function createEmptyCard(
	title: string,
	description: string,
	ctaHref: string,
	ctaLabel: string,
) {
	const card = document.createElement("div");
	card.className = "arca-card flex flex-col items-start gap-2.5 p-5 sm:p-6";
	const heading = document.createElement("p");
	heading.className = "text-sm font-medium text-fg1";
	heading.textContent = title;
	const copy = document.createElement("p");
	copy.className = "text-xs text-fg4";
	copy.textContent = description;
	const link = document.createElement("a");
	link.href = ctaHref;
	link.className =
		"mt-1 inline-flex min-h-9 items-center rounded-xs border border-border bg-bg3 px-3 text-xs font-medium text-fg1 transition-colors hover:border-white/20 hover:bg-bg4";
	link.textContent = ctaLabel;
	card.append(heading, copy, link);
	return card;
}

export async function loadProfilePosts(
	host: HTMLElement,
	userId: number,
	own: boolean,
) {
	host.replaceChildren(createPostSkeleton());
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
				own
					? createEmptyCard(
							"No posts yet",
							"Share lecture notes, code snippets, or study guides with your courses.",
							"/create-post",
							"Create your first post",
						)
					: message("No approved posts yet."),
			);
			return;
		}
		for (const post of posts) {
			const card = createPostCard(post);
			host.append(card);
		}
		bindYoutubeLinks(host);
		initIcons(host);
	} catch {
		host.replaceChildren(
			message("Could not load posts."),
			button("Retry", () => void loadProfilePosts(host, userId, own)),
		);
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
	section.className = "arca-card overflow-hidden";
	const preview = document.createElement("div");
	const form = document.createElement("form");
	form.className =
		"flex flex-col gap-2.5 border-t border-border bg-bg1/40 px-4 py-3.5 sm:px-5";
	const row = document.createElement("div");
	row.className = "flex flex-wrap items-end gap-2";
	const label = document.createElement("label");
	label.className = "flex min-w-44 flex-1 flex-col gap-1.5 text-xs font-medium text-fg3";
	label.textContent = "Saved label";
	const input = document.createElement("input");
	input.type = "text";
	input.maxLength = 255;
	input.value = entry.label ?? "";
	input.placeholder = "Add a label…";
	input.className =
		"min-h-10 min-w-0 rounded-xs border border-border bg-bg3 px-3 py-2 text-body-md font-normal text-fg1 placeholder:text-fg-placeholder focus-visible:border-fg3 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-fg4";
	label.append(input);
	const actions = document.createElement("div");
	actions.className = "flex flex-wrap gap-2";
	const save = document.createElement("button");
	save.type = "submit";
	save.className = profileButtonStyle;
	save.textContent = "Save";
	const remove = button("Remove", () => {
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
	remove.className =
		"inline-flex min-h-10 w-fit items-center justify-center rounded-xs border border-bad/35 bg-bad/5 px-3.5 py-2 text-body-md font-medium text-bad transition-colors hover:bg-bad/15 disabled:cursor-not-allowed disabled:opacity-50";
	const feedback = message("");
	feedback.classList.add("empty:hidden");
	actions.append(save, remove);
	row.append(label, actions);
	form.append(row, feedback);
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
			card.classList.remove(
				"arca-card-interactive",
				"arca-card",
				"border",
				"rounded-xs",
			);
			card.classList.add("bg-transparent");
			preview.className = "";
			preview.replaceChildren(card);
			bindYoutubeLinks(preview);
			initIcons(preview);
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
