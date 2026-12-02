import githubIcon from "/github.svg";
import { extractYoutubeId } from "./link.ts";

export function parseHttpUrl(raw: string): URL | null {
	const trimmed = raw.trim();
	if (!trimmed || trimmed.startsWith("//")) return null;
	const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
		? trimmed
		: `https://${trimmed}`;
	try {
		const url = new URL(candidate);
		return url.protocol === "https:" || url.protocol === "http:"
			? url
			: null;
	} catch {
		return null;
	}
}

export function createYoutubeEmbedCard(
	videoId: string,
	label: string | null | undefined,
	href: string,
	showCaption = true,
): HTMLElement {
	const wrapper = document.createElement("div");
	wrapper.className = "flex flex-col gap-1.5";

	const thumb = document.createElement("button");
	thumb.type = "button";
	thumb.className =
		"group relative aspect-video w-full overflow-hidden rounded-xs border border-border bg-bg4 transition-colors hover:bg-bg5/80";
	thumb.dataset.videoId = videoId;
	thumb.dataset.ytThumb = "";
	thumb.setAttribute("aria-label", `Play YouTube video: ${label || href}`);

	const img = document.createElement("img");
	img.src = `https://img.youtube.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
	img.alt = label || "YouTube video thumbnail";
	img.loading = "lazy";
	img.className = "h-full w-full object-cover";

	const overlay = document.createElement("div");
	overlay.className =
		"absolute inset-0 flex items-center justify-center bg-gradient-to-t from-black/45 via-black/20 to-black/15 transition-colors group-hover:from-black/35 group-hover:via-black/10";
	const playBadge = document.createElement("span");
	playBadge.className =
		"grid size-14 place-items-center rounded-xs border border-white/15 bg-bg1/80 text-fg1 shadow-lg backdrop-blur-xs transition-transform duration-200 group-hover:scale-105 group-hover:bg-bg1";
	const playIcon = document.createElement("i");
	playIcon.dataset.lucide = "play";
	playIcon.className = "size-6 translate-x-0.5 text-fg1";
	playIcon.setAttribute("aria-hidden", "true");
	playBadge.append(playIcon);
	overlay.append(playBadge);

	thumb.append(img, overlay);
	wrapper.append(thumb);

	if (showCaption) {
		const caption = document.createElement("a");
		caption.href = href;
		caption.target = "_blank";
		caption.rel = "noopener noreferrer";
		caption.className =
			"w-fit text-xs text-fg-link hover:underline [overflow-wrap:anywhere]";
		caption.textContent = label || href;
		wrapper.append(caption);
	}

	return wrapper;
}

function parseGithubRepo(url: URL): { owner: string; repo: string } | null {
	const host = url.hostname.replace(/^www\./i, "").toLowerCase();
	if (host !== "github.com") return null;
	const parts = url.pathname.split("/").filter(Boolean);
	if (parts.length < 2) return null;
	return { owner: parts[0], repo: parts[1] };
}

export function createLinkCard(
	url: URL,
	label: string | null | undefined,
): HTMLAnchorElement {
	const gh = parseGithubRepo(url);
	if (gh) {
		const card = document.createElement("a");
		card.href = url.href;
		card.target = "_blank";
		card.rel = "noopener noreferrer";
		card.className =
			"flex w-full min-w-0 items-start gap-3 rounded-xs border border-border bg-bg3/80 p-4 transition-all hover:border-white/16 hover:bg-bg4";

		const iconBox = document.createElement("div");
		iconBox.className =
			"grid size-9 shrink-0 place-items-center rounded-xs bg-bg-icon";
		const img = document.createElement("img");
		img.src = githubIcon;
		img.alt = "";
		img.className = "size-5";
		iconBox.append(img);

		const textBox = document.createElement("div");
		textBox.className = "flex min-w-0 flex-1 flex-col gap-1";

		const repoRow = document.createElement("div");
		repoRow.className = "flex min-w-0 items-center text-xs";
		const ownerSpan = document.createElement("span");
		ownerSpan.className = "truncate text-fg4";
		ownerSpan.textContent = `${gh.owner}/`;
		const repoSpan = document.createElement("span");
		repoSpan.className = "truncate font-medium text-fg-link";
		repoSpan.textContent = gh.repo;
		repoRow.append(ownerSpan, repoSpan);

		const desc = document.createElement("p");
		desc.className = "line-clamp-2 text-sm text-fg3";
		desc.textContent = label?.trim() || url.href;

		textBox.append(repoRow, desc);
		card.append(iconBox, textBox);
		return card;
	}

	const card = document.createElement("a");
	card.href = url.href;
	card.target = "_blank";
	card.rel = "noopener noreferrer";
	card.className =
		"flex w-full min-w-0 items-center gap-3 rounded-xs border border-border bg-bg3/80 p-3.5 transition-all hover:border-white/16 hover:bg-bg4";

	const iconBox = document.createElement("div");
	iconBox.className =
		"grid size-9 shrink-0 place-items-center rounded-xs bg-bg-icon text-fg-icon";
	const icon = document.createElement("i");
	icon.dataset.lucide = "link2";
	icon.className = "size-4";
	icon.setAttribute("aria-hidden", "true");
	iconBox.append(icon);

	const textBox = document.createElement("div");
	textBox.className = "flex min-w-0 flex-1 flex-col";
	const title = document.createElement("p");
	title.className = "truncate text-sm font-medium text-fg2";
	title.textContent = label || url.href;
	const host = document.createElement("p");
	host.className = "truncate text-xs text-fg4";
	host.textContent = url.hostname.replace(/^www\./i, "");
	textBox.append(title, host);

	const external = document.createElement("i");
	external.dataset.lucide = "square-arrow-out-up-right";
	external.className = "size-4 shrink-0 text-fg4";
	external.setAttribute("aria-hidden", "true");

	card.append(iconBox, textBox, external);
	return card;
}

export function formatFileSize(bytes?: number): string {
	if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) {
		return "";
	}
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function createAttachmentChips(
	files: { id: number; fileName: string; fileSize?: number }[],
	postHrefUrl: string,
): HTMLElement {
	const grid = document.createElement("div");
	grid.className = "grid grid-cols-1 gap-2 sm:grid-cols-2";
	for (const file of files) {
		const chip = document.createElement("a");
		chip.href = postHrefUrl;
		chip.className =
			"flex min-w-0 items-center gap-2.5 rounded-xs border border-border bg-bg4 px-3 py-2.5 transition-colors hover:bg-bg5/80";

		const iconBox = document.createElement("div");
		iconBox.className =
			"grid size-8 shrink-0 place-items-center rounded-xs bg-bg-icon text-fg-icon";
		const icon = document.createElement("i");
		icon.dataset.lucide = "file-text";
		icon.className = "size-4";
		icon.setAttribute("aria-hidden", "true");
		iconBox.append(icon);

		const meta = document.createElement("div");
		meta.className = "flex min-w-0 flex-1 flex-col";
		const name = document.createElement("p");
		name.className = "truncate text-xs font-medium text-fg2";
		name.textContent = file.fileName;
		meta.append(name);

		const size = formatFileSize(file.fileSize);
		if (size) {
			const sub = document.createElement("p");
			sub.className = "truncate text-[11px] text-fg4";
			sub.textContent = size;
			meta.append(sub);
		}

		chip.append(iconBox, meta);
		grid.append(chip);
	}
	return grid;
}

export function buildInlinePostMedia(
	links: { url: string; label?: string | null }[] | undefined,
	files: { id: number; fileName: string; fileSize?: number }[] | undefined,
	postHrefUrl: string,
): HTMLElement[] {
	const elements: HTMLElement[] = [];
	const embeds: HTMLElement[] = [];
	const cards: HTMLElement[] = [];

	for (const item of links ?? []) {
		const url = parseHttpUrl(item.url);
		if (!url) continue;
		const youtubeId = extractYoutubeId(url.href);
		if (youtubeId) {
			embeds.push(createYoutubeEmbedCard(youtubeId, item.label, url.href));
		} else {
			cards.push(createLinkCard(url, item.label));
		}
	}

	if (embeds.length) {
		const group = document.createElement("div");
		group.className = "flex flex-col gap-3";
		group.append(...embeds);
		elements.push(group);
	}
	if (cards.length) {
		const group = document.createElement("div");
		group.className = "flex flex-col gap-2";
		group.append(...cards);
		elements.push(group);
	}
	if (files?.length) {
		elements.push(createAttachmentChips(files, postHrefUrl));
	}
	return elements;
}
