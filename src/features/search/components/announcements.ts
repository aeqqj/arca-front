import {
	getAnnouncements,
	showSampleLabel,
	type Announcement,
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
		renderAnnouncements(container, items);
	} catch {
		showSampleLabel(container, false);
		renderMessage(container, "Announcements couldn’t load.");
	}
}

function renderAnnouncements(container: HTMLElement, items: Announcement[]) {
	if (items.length === 0) {
		renderMessage(container, "No announcements right now.");
		return;
	}

	container.replaceChildren(
		...items.map((item) => {
			const wrapper = document.createElement("div");
			wrapper.className = "flex flex-col gap-1";
			const title = document.createElement(
				item.url && isHttpUrl(item.url) ? "a" : "p",
			);
			title.className = "link";
			title.textContent = item.title;
			if (title instanceof HTMLAnchorElement && item.url) {
				title.href = item.url;
				title.target = "_blank";
				title.rel = "noreferrer";
			}
			wrapper.append(title);
			if (item.body) {
				const body = document.createElement("p");
				body.className = "text-fg5 whitespace-pre-wrap";
				body.textContent = item.body;
				wrapper.append(body);
			}
			return wrapper;
		}),
	);
}

function renderMessage(container: HTMLElement, message: string) {
	const status = document.createElement("p");
	status.className = "text-fg4";
	status.setAttribute("role", "status");
	status.textContent = message;
	container.replaceChildren(status);
}

function isHttpUrl(value: string): boolean {
	try {
		const url = new URL(value);
		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}
