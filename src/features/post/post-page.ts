import { ApiError, api } from "../../core/api/api.ts";
import { FILE, POST } from "../../core/api/endpoints.ts";
import { normalizePost } from "../../core/api/normalizers.ts";
import { header } from "../../shared/components/header.ts";
import { showToast } from "../../shared/components/toast.ts";
import { initIcons } from "../../shared/icons.ts";
import {
	createPostCard,
	type CommunityPost,
} from "./components/communityPost.ts";
import { mountPostActions, postStatusLabel } from "./components/postActions.ts";

export function PostPage() {
	const app = document.querySelector<HTMLDivElement>("#app")!;
	const params = new URLSearchParams(location.search);
	const id = params.get("id");
	const previous = history.state?.from;
	const hasFeedHistory =
		typeof previous === "string" &&
		/^(?:\/|\/search)(?:\?[^#]*)?$/.test(previous);
	const from = hasFeedHistory ? previous : "/";
	app.innerHTML = /* HTML */ `
		<div class="flex h-full flex-col">
			${header()}
			<div class="community-scroll">
				<main class="mx-auto flex w-full max-w-3xl flex-col gap-4">
					<a
						id="post-back"
						class="inline-flex w-fit items-center gap-2 rounded text-sm font-medium text-fg-link hover:underline"
					>
						<i
							data-lucide="arrow-left"
							class="size-4"
							aria-hidden="true"
						></i>
						${from.startsWith("/search")
							? "Back to search"
							: "Back to feed"}
					</a>
					<div id="post-detail" class="flex flex-col gap-4"></div>
				</main>
			</div>
		</div>
	`;
	const back = app.querySelector<HTMLAnchorElement>("#post-back")!;
	back.href = from;
	if (hasFeedHistory) {
		back.addEventListener("click", (event) => {
			if (
				event.button !== 0 ||
				event.metaKey ||
				event.ctrlKey ||
				event.shiftKey ||
				event.altKey
			)
				return;
			event.preventDefault();
			history.back();
		});
	}
	initIcons(app);

	const detail = app.querySelector<HTMLElement>("#post-detail")!;
	if (import.meta.env.DEV && params.has("sample")) {
		void loadSamplePost(detail, params.get("sample"));
		return;
	}
	if (!id || !/^[1-9]\d*$/.test(id)) {
		showMessage(detail, "Post not found.");
		return;
	}
	void loadPost(detail, id);
}

async function loadSamplePost(detail: HTMLElement, id: string | null) {
	const { samplePosts } = await import("../home/sidebar-preview.ts");
	if (!detail.isConnected) return;
	const post = samplePosts.find((item) => String(item.id) === id);
	if (!post) {
		showMessage(detail, "Sample post not found.");
		return;
	}
	const label = document.createElement("p");
	label.className = "text-sm text-fg4";
	label.textContent = "Sample post";
	detail.replaceChildren(label, createPostCard(post, true));
}

async function loadPost(detail: HTMLElement, id: string) {
	showMessage(detail, "Loading post…");
	try {
		const post = normalizePost(await api.get<unknown>(POST.BY_ID(id)));
		if (!detail.isConnected) return;
		if (post.id !== Number(id)) throw new Error("Invalid post response");
		const card = createPostCard(post, true);
		addRevisionStatus(card, post);
		detail.replaceChildren(card);
		addResources(detail, post);
		// Load personal state only here, not on every feed/search card.
		void mountPostActions(card, detail, post, () => {
			showMessage(detail, "Post deleted.");
			detail.querySelector("p")?.focus();
		});
	} catch (error) {
		if (!detail.isConnected) return;
		if (error instanceof ApiError && error.status === 404) {
			showMessage(detail, "Post not found.");
			return;
		}
		showMessage(detail, "The post could not be loaded.");
		const retry = document.createElement("button");
		retry.type = "button";
		retry.className = "w-fit text-sm text-fg-link underline";
		retry.textContent = "Try again";
		retry.addEventListener("click", () => void loadPost(detail, id));
		detail.append(retry);
	}
}

function showMessage(detail: HTMLElement, text: string) {
	const message = document.createElement("p");
	message.className = "rounded-md border border-border p-4 text-sm text-fg3";
	message.setAttribute("role", "status");
	message.tabIndex = -1;
	message.textContent = text;
	detail.replaceChildren(message);
}

function addRevisionStatus(card: HTMLElement, post: CommunityPost) {
	if (!post.status || post.status === "APPROVED") return;
	const status = document.createElement("p");
	status.className =
		"rounded border border-border bg-bg3 p-2 text-sm text-fg3 [overflow-wrap:anywhere]";
	status.textContent = `${post.version === undefined ? "Revision" : `Version ${post.version}`} · ${postStatusLabel(post.status)}`;
	if (post.rejectionReason) status.append(`: ${post.rejectionReason}`);
	card.prepend(status);
}

function addResources(detail: HTMLElement, post: CommunityPost) {
	const links: HTMLAnchorElement[] = [];
	for (const item of post.links ?? []) {
		let url: URL;
		try {
			url = new URL(item.url);
		} catch {
			continue;
		}
		if (url.protocol !== "https:" && url.protocol !== "http:") continue;
		const link = document.createElement("a");
		link.href = url.href;
		link.target = "_blank";
		link.rel = "noopener noreferrer";
		link.className = "text-fg-link underline [overflow-wrap:anywhere]";
		link.textContent = item.label || url.href;
		links.push(link);
	}
	if (links.length) detail.append(resourceSection("Links", links));

	const files = post.files ?? [];
	if (!files.length) return;
	const buttons = files.map((file) => {
		const button = document.createElement("button");
		button.type = "button";
		button.className =
			"text-left text-fg-link underline [overflow-wrap:anywhere] disabled:opacity-60";
		button.textContent = file.fileName;
		button.addEventListener("click", async () => {
			if (button.disabled) return;
			button.disabled = true;
			try {
				const blob = await api.download(FILE.DOWNLOAD(String(file.id)));
				if (!button.isConnected) return;
				const download = document.createElement("a");
				download.href = URL.createObjectURL(blob);
				download.download = file.fileName;
				download.click();
				setTimeout(() => URL.revokeObjectURL(download.href), 1_000);
			} catch {
				if (button.isConnected) {
					showToast(
						"Could not download the attachment. Try again.",
						"error",
					);
				}
			} finally {
				if (button.isConnected) button.disabled = false;
			}
		});
		return button;
	});
	detail.append(resourceSection("Attachments", buttons));
}

function resourceSection(label: string, items: HTMLElement[]) {
	const section = document.createElement("section");
	section.className =
		"flex flex-col gap-2 rounded-md border border-border bg-bg2 p-4 text-sm sm:p-5";
	const heading = document.createElement("h2");
	heading.className = "text-base font-semibold text-fg1";
	heading.textContent = label;
	const list = document.createElement("ul");
	list.className = "space-y-2";
	for (const item of items) {
		const row = document.createElement("li");
		row.append(item);
		list.append(row);
	}
	section.append(heading, list);
	return section;
}
