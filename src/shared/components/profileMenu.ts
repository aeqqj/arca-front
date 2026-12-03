import { apiUrl } from "../../core/api/api.ts";
import {
	getSessionUser,
	isSignedIn,
	type SessionUser,
} from "../../core/auth/session.ts";
import { escapeHtml } from "../utils/escapeHtml.ts";
import { openAuthPromptModal } from "./authPromptModal.ts";

let bound = false;

function closeAllMenus(returnFocus = false) {
	document
		.querySelectorAll<HTMLElement>("[data-profile-menu]")
		.forEach((menu) => {
			const trigger = menu.querySelector<HTMLButtonElement>(
				"[data-profile-menu-trigger]",
			);
			const panel = menu.querySelector<HTMLElement>(
				"[data-profile-menu-panel]",
			);
			if (!panel || panel.hidden) return;
			panel.hidden = true;
			trigger?.setAttribute("aria-expanded", "false");
			if (returnFocus) trigger?.focus();
		});
}

function ensureProfileMenuListeners() {
	if (bound || typeof document === "undefined") return;
	bound = true;

	document.addEventListener("click", (event) => {
		const target = event.target instanceof Element ? event.target : null;
		if (!target) return;

		const trigger = target.closest<HTMLButtonElement>(
			"[data-profile-menu-trigger]",
		);
		if (trigger) {
			if (!isSignedIn()) {
				openAuthPromptModal("access your profile and account");
				return;
			}
			const menu = trigger.closest<HTMLElement>("[data-profile-menu]");
			const panel = menu?.querySelector<HTMLElement>(
				"[data-profile-menu-panel]",
			);
			if (!panel) return;
			const willOpen = panel.hidden;
			closeAllMenus();
			panel.hidden = !willOpen;
			trigger.setAttribute("aria-expanded", String(willOpen));
			return;
		}

		if (target.closest('[data-profile-menu-panel] a[role="menuitem"]')) {
			closeAllMenus();
			return;
		}

		if (!target.closest("[data-profile-menu]")) {
			closeAllMenus();
		}
	});

	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape") closeAllMenus(true);
	});

	document.addEventListener(
		"error",
		(event) => {
			const target = event.target;
			if (
				target instanceof HTMLImageElement &&
				target.hasAttribute("data-profile-avatar-img")
			) {
				target.remove();
			}
		},
		true,
	);
}

function userInitials(user: SessionUser | null): string {
	if (!user) return "";
	const names = [user.first_name?.trim(), user.last_name?.trim()].filter(
		Boolean,
	);
	return (
		names
			.map((name) => Array.from(name ?? "")[0])
			.join("")
			.toLocaleUpperCase() || "?"
	);
}

function userDisplayName(user: SessionUser | null): string {
	if (!user) return "";
	return (
		[user.first_name?.trim(), user.last_name?.trim()]
			.filter(Boolean)
			.join(" ") || "Account"
	);
}

export function profileMenu(): string {
	ensureProfileMenuListeners();
	const user = getSessionUser();
	const initials = userInitials(user);
	const displayName = userDisplayName(user);
	const avatarSrc = user?.profile_picture
		? apiUrl(
				`/api/v1/user/${user.id}/profile-picture?v=${encodeURIComponent(user.profile_picture)}`,
			)
		: null;

	const fallbackMarkup = initials
		? `<span aria-hidden="true">${escapeHtml(initials)}</span>`
		: `<i data-lucide="circle-user-round" class="size-4 text-fg3" aria-hidden="true"></i>`;

	const avatarMarkup = `
		<span data-profile-avatar-slot class="relative grid size-8 place-items-center overflow-hidden rounded-xs border border-border bg-bg3 text-xs font-semibold text-fg1 transition-colors group-hover:border-fg4">
			${fallbackMarkup}
			${
				avatarSrc
					? `<img src="${escapeHtml(avatarSrc)}" alt="" width="32" height="32" data-profile-avatar-img class="absolute inset-0 size-full object-cover" />`
					: ""
			}
		</span>
	`;

	return /* HTML */ `
		<div class="relative" data-profile-menu>
			<button
				type="button"
				data-profile-menu-trigger
				aria-haspopup="menu"
				aria-expanded="false"
				aria-label="Account menu"
				class="group grid size-9 place-items-center rounded-xs transition-colors hover:bg-bg3"
			>
				${avatarMarkup}
			</button>
			<div
				data-profile-menu-panel
				role="menu"
				hidden
				class="arca-menu absolute right-0 top-full z-50 mt-2 w-52"
			>
				${user
					? `<div class="mb-1 border-b border-border px-2.5 py-2">
						<p class="truncate text-xs font-medium text-fg1">${escapeHtml(displayName)}</p>
						<p class="truncate text-xs text-fg4">${escapeHtml(user.email)}</p>
					</div>`
					: ""}
				<a
					href="/profile"
					role="menuitem"
					class="arca-menu-item"
				>
					<i
						data-lucide="circle-user-round"
						class="size-4 text-fg4"
						aria-hidden="true"
					></i>
					View profile
				</a>
				${user
					? `<button
						type="button"
						data-logout
						role="menuitem"
						class="arca-menu-item text-bad hover:bg-bad/10 hover:text-bad"
					>
						<i
							data-lucide="log-out"
							class="size-4"
							aria-hidden="true"
						></i>
						Sign out
					</button>`
					: ""}
			</div>
		</div>
	`;
}

export function refreshProfileMenuAvatar(user: SessionUser) {
	const slots = document.querySelectorAll<HTMLElement>(
		"[data-profile-avatar-slot]",
	);
	if (!slots.length) return;
	const initials = userInitials(user);
	const avatarSrc = user.profile_picture
		? apiUrl(`/api/v1/user/${user.id}/profile-picture?v=${Date.now()}`)
		: null;

	slots.forEach((slot) => {
		const existing = slot.querySelector<HTMLImageElement>(
			"[data-profile-avatar-img]",
		);
		existing?.remove();
		const fallback = slot.querySelector<HTMLElement>("span");
		if (fallback && initials) fallback.textContent = initials;
		if (!avatarSrc) return;
		const img = document.createElement("img");
		img.src = avatarSrc;
		img.alt = "";
		img.width = 32;
		img.height = 32;
		img.setAttribute("data-profile-avatar-img", "");
		img.className = "absolute inset-0 size-full object-cover";
		slot.append(img);
	});
}
