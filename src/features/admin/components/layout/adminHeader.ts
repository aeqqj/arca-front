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
			class="flex h-16 w-full shrink-0 items-center justify-between gap-2 border-b border-border bg-bg1 px-4 sm:px-6 lg:px-8"
		>
			<h1 class="text-sm font-medium text-fg1 sm:text-base">
				<span class="hidden text-fg4 sm:inline">Admin / </span
				>${escapeHtml(title)}
			</h1>
			<div class="flex shrink-0 items-center gap-2">
				${profileMenu()}
			</div>
		</header>
		${pageWatermark(watermarkLabel)}
	`;
}
