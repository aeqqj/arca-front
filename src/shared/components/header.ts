import avatarPlaceholder from "/dog.png";
import { apiUrl } from "../../core/api/api.ts";
import { getSessionUser, isAdmin } from "../../core/auth/session.ts";
import { escapeHtml } from "../utils/escapeHtml.ts";

export function header() {
	const user = getSessionUser();
	const avatar = user?.profile_picture
		? apiUrl(`/api/v1/user/${user.id}/profile-picture`)
		: avatarPlaceholder;
	return /* HTML */ `
		<header
			class="grid shrink-0 grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 border-b border-border bg-bg1 px-4 py-2 text-fg1 sm:min-h-16 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-6 sm:px-6"
		>
			<a href="/" class="text-2xl font-bold text-fg1 cursor-pointer"
				>arca</a
			>
			<form
				action="/search"
				role="search"
				data-post-search
				class="col-span-2 row-start-2 flex w-full min-w-0 max-w-2xl items-center justify-self-center gap-2 rounded-md border border-border bg-bg3 px-3 focus-within:border-fg4 sm:col-span-1 sm:col-start-2 sm:row-start-1"
			>
				<input
					data-search-input
					name="q"
					maxlength="200"
					class="min-w-0 flex-1 py-2 text-sm text-fg1"
					type="search"
					aria-label="Search posts"
					placeholder="Search posts"
				/>
				<button
					type="submit"
					aria-label="Submit search"
					class="grid size-8 shrink-0 place-items-center rounded text-fg4 hover:text-fg1"
				>
					<i
						data-lucide="search"
						class="size-4"
						aria-hidden="true"
					></i>
				</button>
			</form>
			<div
				class="col-start-2 row-start-1 flex items-center gap-2 text-fg2 sm:col-start-3"
			>
				${isAdmin(user)
					? `<a
					href="/admin"
					aria-label="Open admin"
					class="flex min-h-10 items-center gap-2 rounded-md px-2.5 hover:bg-bg5"
				>
					<i data-lucide="shield" class="w-4 h-4 text-fg3"></i>
					<span class="hidden text-sm font-medium lg:inline"
						>Admin</span
					>
				</a>`
					: ""}
				<a
					href="/profile?tab=saved"
					aria-label="Saved posts"
					class="grid min-h-10 min-w-10 place-items-center rounded-md hover:bg-bg5"
				>
					<i
						data-lucide="bookmark"
						class="size-4"
						aria-hidden="true"
					></i>
				</a>
				<a
					href="/create-post"
					aria-label="Create post"
					class="flex min-h-10 items-center gap-1.5 rounded-md bg-fg1 px-2.5 text-bg1 hover:bg-fg2"
				>
					<i data-lucide="plus" class="size-4" aria-hidden="true"></i>
					<span class="text-sm font-medium"
						>Create<span class="hidden lg:inline"> post</span></span
					>
				</a>
				<a href="/profile" aria-label="Open profile">
					<img
						src="${escapeHtml(avatar)}"
						alt=""
						class="w-8 h-8 rounded-full"
					/>
				</a>
				${user
					? `<button type="button" data-logout aria-label="Sign out" title="Sign out" class="grid min-h-10 min-w-10 place-items-center rounded-md hover:bg-bg5 disabled:opacity-60"><i data-lucide="log-out" class="size-4" aria-hidden="true"></i></button>`
					: ""}
			</div>
		</header>
	`;
}
