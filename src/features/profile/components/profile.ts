import { apiUrl } from "../../../core/api/api.ts";
import type { SessionUser } from "../../../core/auth/session.ts";

export const profileButtonStyle =
	"min-h-10 w-fit rounded-xs border border-border bg-bg2 px-3 py-2 text-body-md hover:bg-bg4 disabled:cursor-not-allowed disabled:opacity-50";

export function profile() {
	return /* HTML */ `
		<div class="w-full min-w-0">
			<div class="relative">
				<div
					data-cover
					class="h-44 w-full rounded-xs border border-border bg-bg3 sm:h-64"
				></div>
				<div
					data-avatar
					class="absolute -bottom-10 left-4 grid size-20 place-items-center overflow-hidden rounded-xs border border-border bg-bg4 text-heading-lg font-medium sm:-bottom-14 sm:size-28"
				></div>
			</div>
			<div class="flex flex-col gap-2 p-4">
				<div
					data-profile-actions
					class="flex min-h-10 w-full justify-end sm:min-h-14"
				></div>
				<h1
					data-profile-name
					class="text-title-lg font-medium [overflow-wrap:anywhere]"
				></h1>
				<p
					data-profile-meta
					class="text-body-lg text-fg4 empty:hidden [overflow-wrap:anywhere]"
				></p>
				<p
					data-profile-bio
					class="whitespace-pre-wrap text-fg3 empty:hidden [overflow-wrap:anywhere]"
				></p>
				<div
					class="flex flex-wrap items-center gap-x-4 gap-y-1 text-body-md text-fg4"
				>
					<div
						data-profile-stats
						class="flex flex-wrap items-center gap-x-4 gap-y-1"
					></div>
					<time data-profile-joined hidden></time>
				</div>
			</div>
		</div>
	`;
}

function setPicture(
	slot: HTMLElement,
	path: string,
	storageKey: string | null | undefined,
	fallback: string,
	cover = false,
) {
	if (storageKey && slot.dataset.pictureKey === storageKey) return;
	slot.dataset.pictureKey = storageKey ?? "";
	slot.textContent = fallback;
	if (!storageKey) return;

	const img = document.createElement("img");
	img.alt = "";
	img.width = cover ? 672 : 112;
	img.height = cover ? 256 : 112;
	img.className = `size-full object-cover ${cover ? "rounded-xs object-top" : ""}`;
	img.addEventListener(
		"error",
		() => {
			if (img.parentElement !== slot) return;
			slot.textContent = fallback;
			delete slot.dataset.pictureKey;
		},
		{ once: true },
	);
	img.src = apiUrl(`${path}?v=${Date.now()}`);
	slot.replaceChildren(img);
}

export function updateProfileSummary(section: HTMLElement, user: SessionUser) {
	const names = [user.first_name?.trim(), user.last_name?.trim()].filter(
		Boolean,
	);
	section.querySelector("[data-profile-name]")!.textContent =
		names.join(" ") || "Community member";
	section.querySelector("[data-profile-meta]")!.textContent = [
		user.course?.trim(),
		user.department?.trim(),
	]
		.filter(Boolean)
		.join(" · ");
	section.querySelector("[data-profile-bio]")!.textContent = user.bio ?? "";

	const media = `/api/v1/user/${user.id}`;
	setPicture(
		section.querySelector<HTMLElement>("[data-avatar]")!,
		`${media}/profile-picture`,
		user.profile_picture,
		names
			.map((name) => Array.from(name ?? "")[0])
			.join("")
			.toLocaleUpperCase() || "?",
	);
	setPicture(
		section.querySelector<HTMLElement>("[data-cover]")!,
		`${media}/cover-picture`,
		user.cover_picture,
		"",
		true,
	);

	const joined = section.querySelector<HTMLTimeElement>(
		"[data-profile-joined]",
	)!;
	const date = user.created_at ? new Date(user.created_at) : null;
	joined.hidden = !date || !Number.isFinite(date.getTime());
	if (!joined.hidden && date) {
		joined.dateTime = date.toISOString();
		joined.textContent = `Joined ${new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" }).format(date)}`;
	}
}
