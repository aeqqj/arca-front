export type VoteType = "UPVOTE" | "DOWNVOTE";

export function readVote(value: unknown): VoteType | null {
	if (value === undefined) return null; // HTTP 204
	if (typeof value === "object" && value !== null && "vote_type" in value) {
		const type = value.vote_type;
		if (type === "UPVOTE" || type === "DOWNVOTE") return type;
	}
	throw new Error("Invalid vote response.");
}

export function applyVoteChange(
	counts: { up: number; down: number },
	before: VoteType | null,
	after: VoteType | null,
) {
	return {
		up: Math.max(
			0,
			counts.up +
				Number(after === "UPVOTE") -
				Number(before === "UPVOTE"),
		),
		down: Math.max(
			0,
			counts.down +
				Number(after === "DOWNVOTE") -
				Number(before === "DOWNVOTE"),
		),
	};
}

export function revisionUpdate(
	original: { title?: string; content?: string },
	draft: { title: string; content: string; retainIds: number[] },
) {
	return {
		...(draft.title === (original.title ?? "")
			? {}
			: { title: draft.title }),
		...(draft.content === (original.content ?? "")
			? {}
			: { content: draft.content }),
		retain_attachment_ids: draft.retainIds,
	};
}

export const MAX_ATTACHMENTS = 3;
export const MAX_LINKS = 3;
export const MAX_IMAGE_ATTACHMENTS = 3;
const MAX_BYTES = 10 * 1024 * 1024;

export function isYoutubeLink(url: string): boolean {
	try {
		const parsed = new URL(
			/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url.trim())
				? url.trim()
				: `https://${url.trim()}`,
		);
		const host = parsed.hostname.replace(/^www\./i, "").toLowerCase();
		if (host === "youtu.be") return parsed.pathname.length > 1;
		if (host === "youtube.com" || host === "m.youtube.com") {
			if (parsed.pathname === "/watch" && parsed.searchParams.get("v"))
				return true;
			return /^\/(?:embed|shorts)\/[^/?#]+/.test(parsed.pathname);
		}
		return false;
	} catch {
		return false;
	}
}

export function isImageFileName(name: string, type = ""): boolean {
	return type.startsWith("image/") || /\.(?:jpe?g|png|webp|gif)$/i.test(name);
}

export function validateLinkAddition(
	existingUrls: readonly string[],
	candidateUrl: string,
	hasImageAttachment = false,
): string | undefined {
	const hasYoutube = existingUrls.some(isYoutubeLink);
	const candidateIsYoutube = isYoutubeLink(candidateUrl);

	if (hasYoutube) {
		return "Posts with a YouTube video can't include additional links. Remove the video first.";
	}
	if (candidateIsYoutube) {
		if (existingUrls.length > 0) {
			return "Remove existing links before adding a YouTube video.";
		}
		if (hasImageAttachment) {
			return "Remove image attachments before adding a YouTube video.";
		}
		return undefined;
	}
	if (existingUrls.length >= MAX_LINKS) {
		return `You can add up to ${MAX_LINKS} links.`;
	}
	return undefined;
}

export function validateImageRule(
	existingFiles: readonly { name: string; type?: string }[],
	candidate: { name: string; type?: string },
	hasYoutubeVideo: boolean,
): string | undefined {
	if (!isImageFileName(candidate.name, candidate.type)) return undefined;
	if (hasYoutubeVideo) {
		return "Posts with a YouTube video can't include image attachments.";
	}
	const existingImages = existingFiles.filter((f) =>
		isImageFileName(f.name, f.type),
	).length;
	if (existingImages >= MAX_IMAGE_ATTACHMENTS) {
		return `You can attach up to ${MAX_IMAGE_ATTACHMENTS} images per post.`;
	}
	return undefined;
}

export function validateAttachments(
	retainedCount: number,
	files: readonly Pick<File, "name" | "size">[],
): string | undefined {
	if (retainedCount + files.length > MAX_ATTACHMENTS) {
		return "Keep or add up to 3 attachments in total.";
	}
	let total = 0;
	for (const file of files) {
		if (!/\.(?:jpe?g|png|pdf)$/i.test(file.name)) {
			return "Choose JPEG, PNG, or PDF attachments.";
		}
		if (file.size === 0) return "Remove or replace empty files.";
		total += file.size;
	}
	if (total > MAX_BYTES)
		return "New attachments must total no more than 10 MiB.";
}

export function revisionUpload(
	rowId: number,
	files: readonly File[],
): FormData {
	const body = new FormData();
	body.set("post_id", String(rowId));
	for (const file of files) body.append("file", file);
	return body;
}
