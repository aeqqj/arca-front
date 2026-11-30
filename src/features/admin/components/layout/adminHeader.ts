import avatarPlaceholder from "/dog.png";
import { apiUrl } from "../../../../core/api/api.ts";
import { getSessionUser } from "../../../../core/auth/session.ts";
import { escapeHtml } from "../../../../shared/utils/escapeHtml.ts";

export function adminHeader(title: string = "Dashboard") {
	const user = getSessionUser();
	const avatar = user?.profile_picture
		? apiUrl(`/api/v1/user/${user.id}/profile-picture`)
		: avatarPlaceholder;
	return /* HTML */ `
		<header
			class="flex h-16 w-full shrink-0 items-center justify-between gap-2 border-b border-border bg-bg1 px-3 sm:px-5 lg:px-8"
		>
			<p class="text-sm font-medium text-fg1 sm:text-base">
				<span class="hidden text-fg4 sm:inline">Admin / </span
				>${escapeHtml(title)}
			</p>
			<div class="flex shrink-0 items-center gap-2">
				<a href="/profile" aria-label="Open profile">
					<img
						src="${escapeHtml(avatar)}"
						alt=""
						width="32"
						height="32"
						class="size-8 rounded-full"
					/>
				</a>
				<button
					type="button"
					data-logout
					aria-label="Sign out"
					title="Sign out"
					class="grid min-h-10 min-w-10 place-items-center rounded-md text-fg3 hover:bg-bg5 disabled:opacity-60"
				>
					<i
						data-lucide="log-out"
						class="size-4"
						aria-hidden="true"
					></i>
				</button>
			</div>
		</header>
	`;
}
