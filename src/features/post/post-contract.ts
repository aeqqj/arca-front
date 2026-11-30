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
const MAX_BYTES = 10 * 1024 * 1024;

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
