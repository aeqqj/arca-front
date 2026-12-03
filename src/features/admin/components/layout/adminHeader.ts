import { escapeHtml } from "../../../../shared/utils/escapeHtml.ts";
import { pageWatermark } from "../../../../shared/components/pageWatermark.ts";
import { profileMenu } from "../../../../shared/components/profileMenu.ts";

export function adminHeader(title: string = "Dashboard") {
	const watermarkLabel =
		title.trim().toLowerCase() === "dashboard"
			? "ADMIN"
			: title.trim().split(/\s+/)[0].toUpperCase();
	return /* HTML */ `
		<header
			class="flex h-14 w-full shrink-0 items-center justify-between gap-2 border-b border-border bg-bg1 px-4 sm:h-16 sm:px-6 lg:px-8"
		>
			<div class="flex min-w-0 items-center gap-2.5">
				<a
					href="/"
					aria-label="arca home"
					class="inline-flex items-baseline text-2xl font-bold tracking-tight text-fg1 transition-colors hover:text-fg2 lg:hidden"
				>
					a<span class="text-fg-link">.</span>
				</a>
				<h1 class="truncate text-sm font-medium text-fg1 sm:text-base">
					<span class="hidden text-fg4 sm:inline">Admin / </span
					>${escapeHtml(title)}
				</h1>
			</div>
			<div class="flex shrink-0 items-center gap-2">
				<a
					href="/"
					aria-label="Back to feed"
					class="inline-flex h-9 items-center gap-1.5 rounded-xs border border-border bg-bg2 px-2.5 text-xs font-medium text-fg3 transition-colors hover:bg-bg3 hover:text-fg1 lg:hidden"
				>
					<i data-lucide="arrow-left" class="size-3.5" aria-hidden="true"></i>
					<span>Feed</span>
				</a>
				${profileMenu()}
			</div>
		</header>
		${pageWatermark(watermarkLabel)}
	`;
}
