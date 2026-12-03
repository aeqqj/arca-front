import { api, getAuthSessionVersion, hasAuthSession } from "../api/api.ts";

export interface SessionUser {
	id: number;
	first_name: string;
	last_name: string;
	email: string;
	course?: string | null;
	department?: string | null;
	bio?: string | null;
	profile_picture?: string | null;
	cover_picture?: string | null;
	created_at?: string;
	updated_at?: string;
	roles: string[];
}

let user: SessionUser | null = null;
let loaded = false;
let version = -1;
let generation = 0;
let pending: Promise<SessionUser | null> | null = null;

export function invalidateSessionUser() {
	user = null;
	loaded = false;
	pending = null;
	version = getAuthSessionVersion();
	generation += 1;
}

function synchronize() {
	if (version !== getAuthSessionVersion() || !hasAuthSession()) {
		invalidateSessionUser();
	}
}

export function getSessionUser(): SessionUser | null {
	synchronize();
	return user;
}

export function isSignedIn(): boolean {
	synchronize();
	return Boolean(user || hasAuthSession());
}

export function patchSessionUser(patch: Partial<SessionUser>): void {
	synchronize();
	if (user) {
		user = { ...user, ...patch };
	}
}

export function isAdmin(
	current: SessionUser | null = getSessionUser(),
): boolean {
	return current?.roles.includes("ROLE_ADMIN") ?? false;
}

export function parseSessionUser(value: unknown): SessionUser {
	if (typeof value !== "object" || value === null) {
		throw new Error("Invalid current-user response.");
	}
	const data = value as Record<string, unknown>;
	if (
		typeof data.id !== "number" ||
		!Number.isSafeInteger(data.id) ||
		data.id < 1 ||
		typeof data.email !== "string" ||
		!Array.isArray(data.roles) ||
		!data.roles.every((role) => typeof role === "string")
	) {
		throw new Error("Invalid current-user response.");
	}
	return {
		id: data.id,
		email: data.email,
		first_name: typeof data.first_name === "string" ? data.first_name : "",
		last_name: typeof data.last_name === "string" ? data.last_name : "",
		roles: data.roles as string[],
		...optionalProfileFields(data),
	};
}

function optionalProfileFields(data: Record<string, unknown>) {
	const fields = [
		"course",
		"department",
		"bio",
		"profile_picture",
		"cover_picture",
		"created_at",
		"updated_at",
	] as const;
	const result: Partial<Record<(typeof fields)[number], string>> = {};
	for (const key of fields) {
		if (typeof data[key] === "string") result[key] = data[key];
	}
	return result;
}

export async function getCurrentUser(
	force = false,
): Promise<SessionUser | null> {
	synchronize();
	if (!hasAuthSession()) return null;
	if (force) invalidateSessionUser();
	if (loaded) return user;
	if (pending) return pending;
	const expectedGeneration = generation;
	const expectedVersion = getAuthSessionVersion();
	const request = api.get<unknown>("/api/v1/user/me").then((value) => {
		if (
			expectedGeneration !== generation ||
			expectedVersion !== getAuthSessionVersion()
		)
			return null;
		user = parseSessionUser(value);
		loaded = true;
		return user;
	});
	pending = request;
	try {
		return await request;
	} finally {
		if (pending === request) pending = null;
	}
}

window.addEventListener("arca:session-changed", invalidateSessionUser);
window.addEventListener("storage", (event) => {
	if (
		event.key === null ||
		event.key === "accessToken" ||
		event.key === "refreshToken"
	) {
		invalidateSessionUser();
		window.dispatchEvent(new PopStateEvent("popstate"));
	}
});
