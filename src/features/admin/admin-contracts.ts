export const ADMIN_USERS = "/api/v1/admin/users";
export const BANNED_EMAILS = "/api/v1/admin/banned-emails";
export const SUBJECTS = "/api/v1/subject";
export const DEPARTMENTS = "/api/v1/departments";
export const POSTS = "/api/v1/posts";

export interface AdminUser {
	id: number;
	first_name: string | null;
	last_name: string | null;
	email: string;
	roles: string[];
	department: string | null;
	course: string | null;
	bio: string | null;
	created_at?: string;
}

export interface BannedEmail {
	email: string;
	reason: string | null;
	created_at: string;
}

export interface Department {
	id: number;
	name: string;
	school_name?: string;
}

export interface Subject {
	id: number;
	name: string;
	code: string;
	aliases: string[] | null;
	departments: Department[];
	created_at?: string;
}

export function requireList<T>(value: unknown): T[] {
	if (!Array.isArray(value)) throw new Error("Unexpected list response.");
	return value as T[];
}

export function subjectPayload(
	name: string,
	code: string,
	aliases: string,
	departmentIds: number[],
) {
	return {
		name,
		code,
		aliases: [
			...new Set(
				aliases
					.split("\n")
					.map((alias) => alias.trim())
					.filter(Boolean),
			),
		],
		department_ids: departmentIds,
	};
}

export function moderationPayload(approved: boolean, reason?: string) {
	return approved
		? { approved }
		: { approved, rejection_reason: reason?.trim() || undefined };
}

export function postSearchPath(
	page: number,
	size: number,
	filters: Record<string, string>,
) {
	const query = new URLSearchParams({
		page: String(page - 1),
		size: String(size),
	});
	for (const [key, value] of Object.entries(filters)) {
		if (value.trim()) query.set(key, value.trim());
	}
	return `${POSTS}/search?${query}`;
}
