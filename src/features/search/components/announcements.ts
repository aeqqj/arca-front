import {
	getAnnouncements,
	renderAnnouncementItems,
	renderSidebarStatus,
	showSampleLabel,
} from "../../home/sidebar-data.ts";

export function announcements() {
	return /* HTML */ `
		<section
			data-search-module="announcements"
			class="w-full min-w-0 rounded-xs border border-border bg-bg2 p-4 flex flex-col gap-3"
		>
			<div class="flex gap-2 items-center">
				<h2 class="text-fg2 text-title-md font-medium">
					Announcements
				</h2>
				<span
					data-sample-label
					hidden
					class="ml-auto shrink-0 text-xs text-fg4"
					>Sample data</span
				>
			</div>
			<div
				id="search-announcements"
				class="flex flex-col gap-4 text-body-md text-fg3"
			>
				<p class="text-fg4" role="status">Loading announcements…</p>
			</div>
		</section>
	`;
}

export async function loadAnnouncements(root: ParentNode = document) {
	const container = root.querySelector<HTMLElement>("#search-announcements");
	if (!container) return;

	try {
		const { items, sample } = await getAnnouncements();
		showSampleLabel(container, sample);
		renderAnnouncementItems(container, items, sample);
	} catch {
		showSampleLabel(container, false);
		renderSidebarStatus(container, "Announcements couldn’t load.");
	}
}
