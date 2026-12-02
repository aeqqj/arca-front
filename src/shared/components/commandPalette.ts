import { api } from "../../core/api/api.ts";
import { SUBJECT } from "../../core/api/endpoints.ts";
import { getSessionUser, isAdmin } from "../../core/auth/session.ts";
import { buildFeedUrl } from "../handlers/searchNavigation.ts";
import { initIcons } from "../icons.ts";
import { getCourseDotClass } from "../utils/courseColors.ts";

type Course = { id: number; name: string };
type PaletteItem = {
	label: string;
	hint?: string;
	href: string;
	dotClass?: string;
	icon?: string;
};

let bound = false;

function isTypingTarget(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	const tag = target.tagName;
	return (
		tag === "INPUT" ||
		tag === "TEXTAREA" ||
		tag === "SELECT" ||
		target.isContentEditable
	);
}

function navigateTo(href: string) {
	window.history.pushState({}, "", href);
	window.dispatchEvent(new PopStateEvent("popstate"));
}

function getOrCreateDialog(): HTMLDialogElement {
	let dialog = document.getElementById(
		"arca-command-palette",
	) as HTMLDialogElement | null;
	if (dialog) return dialog;

	dialog = document.createElement("dialog");
	dialog.id = "arca-command-palette";
	dialog.setAttribute("aria-label", "Quick command palette");
	dialog.className =
		"arca-modal mt-[12vh] w-[min(34rem,calc(100%-2rem))]";
	dialog.innerHTML = /* HTML */ `
		<div class="flex flex-col">
			<div
				class="flex items-center gap-2.5 border-b border-border px-3.5 py-3"
			>
				<i
					data-lucide="search"
					class="size-4 shrink-0 text-fg4"
					aria-hidden="true"
				></i>
				<input
					type="text"
					data-palette-input
					aria-label="Jump to course or action"
					placeholder="Jump to a course, page, or search posts…"
					class="min-w-0 flex-1 bg-transparent text-sm text-fg1 placeholder:text-fg-placeholder focus-visible:outline-none"
				/>
				<kbd
					class="rounded-xs border border-border bg-bg3 px-1.5 py-0.5 font-mono text-[10px] text-fg4"
					>ESC</kbd
				>
			</div>
			<div
				data-palette-list
				role="listbox"
				class="max-h-80 overflow-y-auto p-1.5"
			></div>
			<div
				class="flex items-center justify-between border-t border-border bg-bg1/60 px-3.5 py-2 text-[11px] text-fg5"
			>
				<span>↑↓ Navigate · ↵ Open</span>
				<span>Ctrl+K / ⌘K</span>
			</div>
		</div>
	`;

	dialog.addEventListener("click", (event) => {
		if (event.target === dialog) dialog.close();
	});

	document.body.append(dialog);
	initIcons(dialog);
	return dialog;
}

async function openPalette() {
	const dialog = getOrCreateDialog();
	if (dialog.open) return;

	const input = dialog.querySelector<HTMLInputElement>(
		"[data-palette-input]",
	)!;
	const list = dialog.querySelector<HTMLElement>("[data-palette-list]")!;
	input.value = "";
	dialog.showModal();
	input.focus();

	let courses: Course[] = [];
	let activeIndex = 0;
	let currentItems: PaletteItem[] = [];

	const baseActions = (): PaletteItem[] => {
		const user = getSessionUser();
		const items: PaletteItem[] = [
			{ label: "Home feed", hint: "All courses", href: "/", icon: "layout-grid" },
			{ label: "Create post", hint: "Share notes", href: "/create-post", icon: "circle-plus" },
			{ label: "Saved posts", hint: "Vault", href: "/saved", icon: "bookmark" },
			{ label: "My profile", hint: "Account", href: "/profile", icon: "circle-user-round" },
		];
		if (isAdmin(user)) {
			items.push({
				label: "Admin dashboard",
				hint: "Moderation",
				href: "/admin",
				icon: "shield",
			});
		}
		return items;
	};

	const renderList = () => {
		const q = input.value.trim().toLowerCase();
		const actions = baseActions().filter(
			(item) =>
				!q ||
				item.label.toLowerCase().includes(q) ||
				item.hint?.toLowerCase().includes(q),
		);
		const matchingCourses: PaletteItem[] = courses
			.filter((c) => !q || c.name.toLowerCase().includes(q))
			.slice(0, 10)
			.map((c) => ({
				label: c.name,
				hint: "Course",
				href: buildFeedUrl("/", { subjectId: String(c.id) }),
				dotClass: getCourseDotClass(c.name),
			}));

		const items: PaletteItem[] = [];
		if (q) {
			items.push({
				label: `Search posts for “${input.value.trim()}”`,
				hint: "Search",
				href: buildFeedUrl("/search", { query: input.value.trim() }),
				icon: "search",
			});
		}
		items.push(...matchingCourses, ...actions);
		currentItems = items;
		if (activeIndex >= items.length) activeIndex = 0;

		list.replaceChildren();
		if (!items.length) {
			const empty = document.createElement("p");
			empty.className = "px-3 py-6 text-center text-xs text-fg4";
			empty.textContent = "No matching courses or actions.";
			list.append(empty);
			return;
		}

		items.forEach((item, index) => {
			const btn = document.createElement("button");
			btn.type = "button";
			btn.setAttribute("role", "option");
			btn.setAttribute("aria-selected", String(index === activeIndex));
			btn.className = `flex w-full items-center gap-2.5 rounded-xs px-3 py-2 text-left text-sm transition-colors ${
				index === activeIndex
					? "bg-white/[0.08] text-fg1"
					: "text-fg3 hover:bg-white/[0.04] hover:text-fg1"
			}`;

			if (item.dotClass) {
				const dot = document.createElement("span");
				dot.className = `size-2 shrink-0 rounded-full ${item.dotClass}`;
				dot.setAttribute("aria-hidden", "true");
				btn.append(dot);
			} else if (item.icon) {
				const icon = document.createElement("i");
				icon.dataset.lucide = item.icon;
				icon.className = "size-4 shrink-0 text-fg4";
				icon.setAttribute("aria-hidden", "true");
				btn.append(icon);
			}

			const label = document.createElement("span");
			label.className = "min-w-0 flex-1 truncate";
			label.textContent = item.label;
			btn.append(label);

			if (item.hint) {
				const hint = document.createElement("span");
				hint.className = "shrink-0 text-[11px] text-fg5";
				hint.textContent = item.hint;
				btn.append(hint);
			}

			btn.addEventListener("mouseenter", () => {
				activeIndex = index;
				renderList();
			});
			btn.addEventListener("click", () => {
				dialog.close();
				navigateTo(item.href);
			});
			list.append(btn);
		});
		initIcons(list);
	};

	const onInput = () => {
		activeIndex = 0;
		renderList();
	};
	const onKeyDown = (event: KeyboardEvent) => {
		if (!currentItems.length) return;
		if (event.key === "ArrowDown") {
			event.preventDefault();
			activeIndex = (activeIndex + 1) % currentItems.length;
			renderList();
		} else if (event.key === "ArrowUp") {
			event.preventDefault();
			activeIndex =
				(activeIndex - 1 + currentItems.length) % currentItems.length;
			renderList();
		} else if (event.key === "Enter") {
			event.preventDefault();
			const selected = currentItems[activeIndex];
			if (selected) {
				dialog.close();
				navigateTo(selected.href);
			}
		}
	};

	input.addEventListener("input", onInput);
	input.addEventListener("keydown", onKeyDown);
	dialog.addEventListener(
		"close",
		() => {
			input.removeEventListener("input", onInput);
			input.removeEventListener("keydown", onKeyDown);
		},
		{ once: true },
	);

	renderList();
	try {
		const loaded = await api.getCached<Course[]>(SUBJECT.BASE);
		if (Array.isArray(loaded) && dialog.open) {
			courses = loaded;
			renderList();
		}
	} catch {
		// Keep actions available even if courses fail to load.
	}
}

export function ensureCommandPalette() {
	if (bound || typeof document === "undefined") return;
	bound = true;

	document.addEventListener("keydown", (event) => {
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
			event.preventDefault();
			void openPalette();
			return;
		}
		if (
			event.key === "/" &&
			!event.metaKey &&
			!event.ctrlKey &&
			!event.altKey &&
			!isTypingTarget(event.target)
		) {
			const search = document.querySelector<HTMLInputElement>(
				"[data-search-input]",
			);
			if (search) {
				event.preventDefault();
				search.focus();
				search.select();
			}
		}
	});
}
