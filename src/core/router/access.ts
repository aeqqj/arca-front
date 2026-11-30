import type { SessionUser } from "../auth/session.ts";

/** Return navigation is same-origin only and must not loop back into authentication. */
export function safeReturnPath(value: string | null): string {
	if (
		!value ||
		!value.startsWith("/") ||
		value.startsWith("//") ||
		/[\\\u0000-\u0020]/.test(value)
	)
		return "/";
	const path = value.split(/[?#]/, 1)[0];
	if (path?.startsWith("/auth/") || path === "/reset-password") return "/";
	return value;
}

export function routeDecision(
	access: "public" | "authenticated" | "admin" | undefined,
	user: Pick<SessionUser, "roles"> | null,
): "allow" | "signin" | "forbidden" {
	if (access === "public") return "allow";
	if (!user) return "signin";
	if (access === "admin" && !user.roles.includes("ROLE_ADMIN"))
		return "forbidden";
	return "allow";
}
