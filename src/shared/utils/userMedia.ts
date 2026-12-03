import { apiUrl } from "../../core/api/api.ts";
import { getSessionUser } from "../../core/auth/session.ts";

const failedAvatarUsers = new Set<number>();

if (typeof window !== "undefined") {
	window.addEventListener("arca:profile-updated", () => {
		const user = getSessionUser();
		if (user) failedAvatarUsers.delete(user.id);
	});
	window.addEventListener("arca:session-changed", () => {
		failedAvatarUsers.clear();
	});
}

export function resolveUserMediaUrl(
	userId: number,
	kind: "profile-picture" | "cover-picture",
	value?: string | null,
): string | null {
	if (value === null || value === "") return null;
	if (value && (value.startsWith("blob:") || value.startsWith("data:"))) {
		return value;
	}
	const base = `/api/v1/user/${userId}/${kind}`;
	return apiUrl(value ? `${base}?v=${encodeURIComponent(value)}` : base);
}

export function attachAuthorAvatar(
	avatar: HTMLElement,
	userId: number | undefined,
	initials: string,
	explicitPicture?: string | null,
) {
	avatar.textContent = initials;
	if (!userId || failedAvatarUsers.has(userId)) return;

	const sessionUser = getSessionUser();
	let src: string | null;
	if (sessionUser && sessionUser.id === userId) {
		src = resolveUserMediaUrl(
			userId,
			"profile-picture",
			sessionUser.profile_picture ?? null,
		);
	} else if (explicitPicture !== undefined) {
		src = resolveUserMediaUrl(userId, "profile-picture", explicitPicture);
	} else {
		src = resolveUserMediaUrl(userId, "profile-picture");
	}
	if (!src) return;

	avatar.classList.add("relative");
	const img = document.createElement("img");
	img.src = src;
	img.alt = "";
	img.loading = "lazy";
	img.decoding = "async";
	img.className = "absolute inset-0 size-full object-cover";
	img.addEventListener(
		"error",
		() => {
			failedAvatarUsers.add(userId);
			img.remove();
		},
		{ once: true },
	);
	avatar.append(img);
}
