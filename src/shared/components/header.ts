import { getSessionUser, isAdmin } from "../../core/auth/session.ts";
import { ensureCommandPalette } from "./commandPalette.ts";
import { profileMenu } from "./profileMenu.ts";

export function header() {
	ensureCommandPalette();
	const user = getSessionUser();
	return /* HTML */ `
		<header
			class="grid shrink-0 grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 border-b border-border bg-bg1 px-4 py-2.5 text-fg1 sm:min-h-16 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-6 sm:px-6"
		>
			<div class="flex items-center gap-2">
				<button
					type="button"
					data-mobile-nav-trigger
					hidden
					aria-label="Open navigation menu"
					aria-expanded="false"
					class="grid size-9 shrink-0 place-items-center rounded-xs border border-border bg-bg2 text-fg2 transition-colors hover:bg-bg3 hover:text-fg1 lg:hidden"
				>
					<i data-lucide="menu" class="size-4.5" aria-hidden="true"></i>
				</button>
				<a
					href="/"
					class="inline-flex items-center text-xl font-bold tracking-tight text-fg1 transition-colors hover:text-fg2 sm:text-2xl"
				>
					arca
				</a>
			</div>
			<form
				action="/search"
				role="search"
				data-post-search
				class="col-span-2 row-start-2 flex h-10 w-full min-w-0 max-w-2xl items-center justify-self-center gap-2.5 rounded-xs border border-border bg-bg2/90 px-3 shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)] transition-colors focus-within:border-white/25 focus-within:bg-bg3 sm:col-span-1 sm:col-start-2 sm:row-start-1"
			>
				<button
					type="submit"
					aria-label="Submit search"
					class="grid size-6 shrink-0 place-items-center rounded-xs text-fg4 transition-colors hover:text-fg1"
				>
					<i
						data-lucide="search"
						class="size-4"
						aria-hidden="true"
					></i>
				</button>
				<input
					data-search-input
					name="q"
					maxlength="200"
					class="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-fg1 placeholder:text-fg-placeholder focus-visible:outline-none"
					type="search"
					aria-label="Search posts"
					placeholder="Search posts"
				/>
				<kbd
					aria-hidden="true"
					class="hidden shrink-0 rounded-xs border border-border bg-bg3 px-1.5 py-0.5 font-mono text-[11px] text-fg5 sm:inline-flex"
					>/</kbd
				>
			</form>
			<div
				class="col-start-2 row-start-1 flex items-center gap-1 text-fg3 sm:col-start-3 sm:gap-2"
			>
				${isAdmin(user)
					? `<a
					href="/admin"
					aria-label="Open admin"
					class="flex min-h-10 items-center gap-2 rounded-xs px-2 text-fg3 transition-colors hover:bg-bg3 hover:text-fg1 sm:px-2.5"
				>
					<i data-lucide="shield" class="size-4" aria-hidden="true"></i>
					<span class="hidden text-sm font-medium lg:inline"
						>Admin</span
					>
				</a>`
					: ""}
				<a
					href="/create-post"
					aria-label="Create post"
					class="flex min-h-10 items-center gap-2 rounded-xs px-2 text-fg3 transition-colors hover:bg-bg3 hover:text-fg1 sm:px-2.5"
				>
					<i
						data-lucide="circle-plus"
						class="size-4"
						aria-hidden="true"
					></i>
					<span class="hidden text-sm font-medium sm:inline"
						>Create</span
					>
				</a>
				<a
					href="/saved"
					aria-label="Saved posts"
					class="flex min-h-10 items-center gap-2 rounded-xs px-2 text-fg3 transition-colors hover:bg-bg3 hover:text-fg1 sm:px-2.5"
				>
					<i
						data-lucide="bookmark"
						class="size-4"
						aria-hidden="true"
					></i>
					<span class="hidden text-sm font-medium lg:inline"
						>Saved</span
					>
				</a>
				${profileMenu()}
			</div>
		</header>
	`;
}
