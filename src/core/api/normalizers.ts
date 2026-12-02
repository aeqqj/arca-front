import type { CommunityPost } from "../../features/post/components/communityPost.ts";

type JsonObject = Record<string, unknown>;

function object(value: unknown): JsonObject {
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		throw new Error("Invalid post response.");
	}
	return value as JsonObject;
}

function text(
	row: JsonObject,
	snake: string,
	camel = snake,
): string | undefined {
	const value = row[snake] ?? row[camel];
	return typeof value === "string" ? value : undefined;
}

function number(
	row: JsonObject,
	snake: string,
	camel = snake,
): number | undefined {
	const value = row[snake] ?? row[camel];
	return typeof value === "number" && Number.isFinite(value)
		? value
		: undefined;
}

function boolean(
	row: JsonObject,
	snake: string,
	camel = snake,
): boolean | undefined {
	const value = row[snake] ?? row[camel];
	return typeof value === "boolean" ? value : undefined;
}

function id(value: unknown): number {
	if (
		typeof value !== "number" ||
		!Number.isSafeInteger(value) ||
		value < 1
	) {
		throw new Error("Invalid post or attachment ID.");
	}
	return value;
}

function normalizeFiles(value: unknown): CommunityPost["files"] {
	if (!Array.isArray(value)) return [];
	return value.map((value) => {
		const file = object(value);
		return {
			id: id(file.id),
			fileName: text(file, "file_name", "fileName") ?? "Attachment",
			fileType: text(file, "file_type", "fileType"),
			fileSize: number(file, "file_size", "fileSize"),
		};
	});
}

function normalizeLinks(value: unknown): CommunityPost["links"] {
	if (!Array.isArray(value)) return [];
	return value.map((value) => {
		const link = object(value);
		return {
			url: text(link, "url") ?? "",
			label: text(link, "label") ?? null,
			position: number(link, "position"),
		};
	});
}

function normalizeSubjects(value: unknown): CommunityPost["subjects"] {
	if (!Array.isArray(value)) return [];
	return value.map((value) => {
		const subject = object(value);
		return { id: id(subject.id), name: text(subject, "name") ?? "" };
	});
}

/** Adapt the v1 snake_case wire contract without changing auth or paging envelopes. */
export function normalizePost(value: unknown): CommunityPost {
	const row = object(value);
	return {
		id: id(row.id),
		postId: number(row, "post_id", "postId"),
		version: number(row, "version"),
		userId: number(row, "user_id", "userId"),
		departmentId: number(row, "department_id", "departmentId"),
		departmentName: text(row, "department_name", "departmentName"),
		status: text(row, "status"),
		rejectionReason:
			text(row, "rejection_reason", "rejectionReason") ?? null,
		isLatestVersion: boolean(row, "is_latest_version", "isLatestVersion"),
		title: text(row, "title"),
		content: text(row, "content"),
		firstName: text(row, "first_name", "firstName"),
		lastName: text(row, "last_name", "lastName"),
		postTag: text(row, "post_tag", "postTag") ?? null,
		isAnnouncement: boolean(row, "is_announcement", "isAnnouncement"),
		createdAt: text(row, "created_at", "createdAt"),
		updatedAt: text(row, "updated_at", "updatedAt"),
		upvoteCount: number(row, "upvote_count", "upvoteCount"),
		downvoteCount: number(row, "downvote_count", "downvoteCount"),
		subjects: normalizeSubjects(row.subjects),
		links: normalizeLinks(row.links),
		files: normalizeFiles(row.files),
	};
}

export function normalizePosts(value: unknown): CommunityPost[] {
	if (!Array.isArray(value)) throw new Error("Invalid posts response.");
	return value.map(normalizePost);
}
