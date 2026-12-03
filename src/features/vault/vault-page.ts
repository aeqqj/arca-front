import { api } from "../../core/api/api.ts";
import { POST, VAULT } from "../../core/api/endpoints.ts";
import { normalizePost } from "../../core/api/normalizers.ts";
import { header } from "../../shared/components/header.ts";
import { pageWatermark } from "../../shared/components/pageWatermark.ts";
import { showToast } from "../../shared/components/toast.ts";
import { bindYoutubeLinks } from "../../shared/handlers/youtubeHandler.ts";
import { initIcons } from "../../shared/icons.ts";
import {
	announcements,
	loadAnnouncements,
} from "../home/components/announcements.ts";
import { loadTrending, trending } from "../home/components/trending.ts";
import { createPostCard, postHref } from "../post/components/communityPost.ts";
import { readVaultEntries, type VaultEntry } from "../profile/profile-data.ts";

const ALL_FILTER = "__all__";
const UNLABELED_FILTER = "__unlabeled__";

export function VaultPage() {
	const app = document.querySelector<HTMLDivElement>("#app")!;
	app.innerHTML = /* HTML */ `
		<div class="flex h-full flex-col">
			${header()}
			<div class="community-shell">
				<aside class="course-rail" aria-label="Saved collections">
					<h2 class="sr-only">Collections</h2>
					<nav
						aria-label="Filter saved posts by label"
						class="flex flex-col gap-1"
						data-vault-filters
					></nav>
				</aside>
				<div data-vault-drawer-root hidden>
					<div data-vault-drawer-backdrop class="arca-drawer-backdrop"></div>
					<aside
						role="dialog"
						aria-modal="true"
						aria-label="Saved collections"
						class="arca-drawer-panel"
					>
						<div
							class="flex h-14 shrink-0 items-center justify-between border-b border-border px-4"
						>
							<div class="flex items-baseline gap-2.5">
								<span class="text-lg font-bold tracking-tight text-fg1"
									>arca</span
								>
								<span class="text-xs font-medium text-fg4">Collections</span>
							</div>
							<button
								type="button"
								data-vault-drawer-close
								aria-label="Close collections menu"
								class="grid size-8 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg3 hover:text-fg1"
							>
								<i data-lucide="x" class="size-4" aria-hidden="true"></i>
							</button>
						</div>
						<nav
							aria-label="Filter saved posts by label mobile"
							class="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4"
							data-vault-filters-mobile
						></nav>
					</aside>
				</div>
				<div class="community-scroll text-fg1">
					<div class="feed-layout gap-x-6 gap-y-4">
						<div
							class="flex flex-wrap items-baseline justify-between gap-2 xl:col-start-1 xl:row-start-1"
						>
							<h1 class="text-lg font-semibold text-fg1">
								Saved
							</h1>
							<p
								data-vault-summary
								class="text-xs text-fg4"
							></p>
						</div>
						<main
							aria-label="Saved posts"
							data-vault-list
							class="flex min-w-0 flex-col gap-4 xl:col-start-1 xl:row-start-2"
						></main>
						<aside
							class="feed-rail xl:col-start-2 xl:row-start-2"
							aria-label="Announcements and trending"
						>
							${announcements()} ${trending()}
						</aside>
					</div>
					${pageWatermark("VAULT")}
				</div>
			</div>
		</div>
	`;

	initIcons(app);
	void loadAnnouncements(app);
	void loadTrending(app);

	const filterNav = app.querySelector<HTMLElement>("[data-vault-filters]")!;
	const mobileFilterNav = app.querySelector<HTMLElement>(
		"[data-vault-filters-mobile]",
	);
	const drawerTrigger = app.querySelector<HTMLButtonElement>(
		"[data-mobile-nav-trigger]",
	);
	const drawerRoot = app.querySelector<HTMLElement>(
		"[data-vault-drawer-root]",
	);
	const drawerBackdrop = app.querySelector<HTMLElement>(
		"[data-vault-drawer-backdrop]",
	);
	const drawerClose = app.querySelector<HTMLButtonElement>(
		"[data-vault-drawer-close]",
	);
	const summary = app.querySelector<HTMLElement>("[data-vault-summary]")!;
	const listHost = app.querySelector<HTMLElement>("[data-vault-list]")!;

	const setDrawerOpen = (open: boolean) => {
		if (!drawerRoot) return;
		drawerRoot.hidden = !open;
		drawerTrigger?.setAttribute("aria-expanded", String(open));
	};

	if (drawerTrigger && drawerRoot) {
		drawerTrigger.hidden = false;
		drawerTrigger.setAttribute("aria-label", "Open collections menu");
		drawerTrigger.addEventListener("click", () =>
			setDrawerOpen(Boolean(drawerRoot.hidden)),
		);
		drawerBackdrop?.addEventListener("click", () => setDrawerOpen(false));
		drawerClose?.addEventListener("click", () => setDrawerOpen(false));
		const onKeyDown = (event: KeyboardEvent) => {
			if (!drawerRoot.isConnected) {
				document.removeEventListener("keydown", onKeyDown);
				return;
			}
			if (event.key === "Escape" && !drawerRoot.hidden) {
				setDrawerOpen(false);
				drawerTrigger.focus();
			}
		};
		document.addEventListener("keydown", onKeyDown);
	}

	let entries: VaultEntry[] = [];
	let activeFilter = ALL_FILTER;

	function getLabelGroups() {
		const counts = new Map<string, number>();
		let unlabeled = 0;
		for (const entry of entries) {
			const clean = entry.label?.trim();
			if (clean) {
				counts.set(clean, (counts.get(clean) ?? 0) + 1);
			} else {
				unlabeled++;
			}
		}
		return {
			labels: [...counts.entries()].sort((a, b) =>
				a[0].localeCompare(b[0]),
			),
			unlabeled,
		};
	}

	function filteredEntries(): VaultEntry[] {
		if (activeFilter === ALL_FILTER) return entries;
		if (activeFilter === UNLABELED_FILTER) {
			return entries.filter((e) => !e.label?.trim());
		}
		return entries.filter((e) => e.label?.trim() === activeFilter);
	}

	function renderFilters() {
		const { labels, unlabeled } = getLabelGroups();
		const options: { id: string; label: string; count: number }[] = [
			{ id: ALL_FILTER, label: "All saved", count: entries.length },
			...labels.map(([name, count]) => ({
				id: name,
				label: name,
				count,
			})),
		];
		if (unlabeled > 0) {
			options.push({
				id: UNLABELED_FILTER,
				label: "Unlabeled",
				count: unlabeled,
			});
		}
		if (!options.some((opt) => opt.id === activeFilter)) {
			activeFilter = ALL_FILTER;
		}

		const buildFilterButton = (
			opt: { id: string; label: string; count: number },
			closeOnSelect: boolean,
		) => {
			const active = opt.id === activeFilter;
			const btn = document.createElement("button");
			btn.type = "button";
			btn.className =
				"flex w-full items-center justify-between gap-2 rounded-xs border-l-2 border-transparent px-3 py-2 text-left text-[15px] leading-snug text-fg4 transition-colors hover:bg-white/[0.03] hover:text-fg2 aria-[current=page]:border-fg1 aria-[current=page]:bg-white/[0.05] aria-[current=page]:font-medium aria-[current=page]:text-fg1";
			if (active) btn.setAttribute("aria-current", "page");

			const nameSpan = document.createElement("span");
			nameSpan.className = "min-w-0 truncate";
			nameSpan.textContent = opt.label;
			const countSpan = document.createElement("span");
			countSpan.className =
				"shrink-0 font-mono text-xs tabular-nums text-fg5";
			countSpan.textContent = String(opt.count);

			btn.append(nameSpan, countSpan);
			btn.addEventListener("click", () => {
				activeFilter = opt.id;
				if (closeOnSelect) setDrawerOpen(false);
				renderFilters();
				renderList();
			});
			return btn;
		};

		filterNav.replaceChildren();
		mobileFilterNav?.replaceChildren();
		for (const opt of options) {
			filterNav.append(buildFilterButton(opt, false));
			mobileFilterNav?.append(buildFilterButton(opt, true));
		}
	}

	function renderList() {
		const visible = filteredEntries();
		const labelTitle =
			activeFilter === ALL_FILTER
				? "All saved"
				: activeFilter === UNLABELED_FILTER
					? "Unlabeled"
					: activeFilter;
		summary.textContent = `${labelTitle} · ${visible.length} ${visible.length === 1 ? "post" : "posts"}`;

		listHost.replaceChildren();
		if (!visible.length) {
			const empty = document.createElement("div");
			empty.className =
				"arca-card flex flex-col items-start gap-2.5 p-5 sm:p-6";
			const heading = document.createElement("p");
			heading.className = "text-sm font-medium text-fg1";
			heading.textContent =
				entries.length === 0
					? "Your vault is empty"
					: "No saved posts in this collection";
			const copy = document.createElement("p");
			copy.className = "text-xs text-fg4";
			copy.textContent =
				entries.length === 0
					? "Bookmark study guides and lecture notes from the feed to find them quickly here."
					: "Try another collection or view all saved posts.";
			const cta = document.createElement("a");
			cta.href = "/";
			cta.className =
				"mt-1 inline-flex min-h-9 items-center rounded-xs border border-border bg-bg3 px-3 text-xs font-medium text-fg1 transition-colors hover:border-white/20 hover:bg-bg4";
			cta.textContent = "Browse feed";
			empty.append(heading, copy, cta);
			listHost.append(empty);
			return;
		}

		visible.forEach((entry, index) => {
			const card = createVaultCard(entry, {
				onLabelChanged(nextLabel) {
					entry.label = nextLabel;
					renderFilters();
					if (activeFilter !== ALL_FILTER) renderList();
				},
				onRemoved() {
					entries = entries.filter(
						(item) => item.post_id !== entry.post_id,
					);
					renderFilters();
					renderList();
				},
			});
			card.classList.add("arca-stagger-in");
			card.style.animationDelay = `${Math.min(index * 45, 220)}ms`;
			listHost.append(card);
		});
		initIcons(listHost);
	}

	async function loadVault() {
		listHost.innerHTML = /* HTML */ `
			<p class="sr-only" role="status">Loading saved posts…</p>
			<div
				class="arca-card flex flex-col gap-3.5 p-4 sm:p-5"
				aria-hidden="true"
			>
				<div class="flex items-start gap-3">
					<span
						class="arca-shimmer size-12 shrink-0 rounded-xs"
					></span>
					<div class="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
						<span class="arca-shimmer h-2.5 w-32 rounded-xs"></span>
						<span class="arca-shimmer h-4 w-3/4 rounded-xs"></span>
					</div>
				</div>
				<span class="arca-shimmer h-3 w-full rounded-xs"></span>
				<span class="arca-shimmer h-3 w-2/3 rounded-xs"></span>
			</div>
		`;
		try {
			entries = readVaultEntries(await api.get<unknown>(VAULT.USER));
			if (!listHost.isConnected) return;
			renderFilters();
			renderList();
		} catch {
			if (!listHost.isConnected) return;
			const err = document.createElement("div");
			err.className = "arca-card flex flex-col items-start gap-3 p-5";
			const p = document.createElement("p");
			p.className = "text-sm text-fg3";
			p.textContent = "Could not load your saved posts.";
			const retry = document.createElement("button");
			retry.type = "button";
			retry.className =
				"inline-flex min-h-9 items-center rounded-xs border border-border bg-bg3 px-3 text-xs font-medium text-fg1 hover:bg-bg4";
			retry.textContent = "Retry";
			retry.addEventListener("click", () => void loadVault());
			err.append(p, retry);
			listHost.replaceChildren(err);
		}
	}

	void loadVault();
}

function createVaultCard(
	entry: VaultEntry,
	callbacks: {
		onLabelChanged: (nextLabel: string | null) => void;
		onRemoved: () => void;
	},
) {
	const host = document.createElement("div");
	host.className = "min-w-0";

	let editing = false;
	let busy = false;

	function mountVaultControls(card: HTMLElement) {
		const footer = card.lastElementChild as HTMLElement | null;
		if (!footer) return;

		// Replace the generic feed save button with the active Vault bookmark button
		const leftActions = footer.firstElementChild as HTMLElement | null;
		if (leftActions) {
			leftActions.querySelector("[data-feed-save]")?.remove();
			const unsaveBtn = document.createElement("button");
			unsaveBtn.type = "button";
			unsaveBtn.setAttribute("aria-label", "Remove from saved");
			unsaveBtn.title = "Remove from saved";
			unsaveBtn.className =
				"grid size-9 place-items-center rounded-xs border border-border bg-bg3 text-fg-link transition-colors hover:border-bad/40 hover:bg-bad/10 hover:text-bad disabled:opacity-50";
			unsaveBtn.innerHTML = `<i data-lucide="bookmark" class="size-4 fill-current" aria-hidden="true"></i>`;
			unsaveBtn.addEventListener("click", async () => {
				if (busy) return;
				busy = true;
				unsaveBtn.disabled = true;
				try {
					await api.delete(
						`${VAULT.REMOVE}?${new URLSearchParams({ postId: String(entry.post_id) })}`,
					);
					host.remove();
					callbacks.onRemoved();
					showToast("Removed from saved posts.");
				} catch {
					showToast("Could not remove post.", "error");
					busy = false;
					unsaveBtn.disabled = false;
				}
			});
			leftActions.append(unsaveBtn);
		}

		// Right-side tags container: place saved label pill to the left of the subject badge
		let rightGroup = footer.children[1] as HTMLElement | undefined;
		if (!rightGroup) {
			rightGroup = document.createElement("div");
			rightGroup.className =
				"flex min-w-0 flex-wrap items-center gap-1.5";
			footer.append(rightGroup);
		} else {
			rightGroup.classList.add("items-center");
		}

		const labelSlot = document.createElement("span");
		labelSlot.className = "inline-flex items-center";
		rightGroup.prepend(labelSlot);

		const renderLabelSlot = () => {
			labelSlot.replaceChildren();
			if (editing) {
				const form = document.createElement("form");
				form.className = "inline-flex items-center gap-1";

				const input = document.createElement("input");
				input.type = "text";
				input.maxLength = 255;
				input.value = entry.label ?? "";
				input.placeholder = "Label…";
				input.ariaLabel = "Saved label";
				input.disabled = busy;
				input.className =
					"h-7 w-28 rounded-xs border border-border bg-bg3 px-2 text-xs text-fg1 placeholder:text-fg-placeholder focus-visible:border-fg3 focus-visible:outline-none";

				const saveBtn = document.createElement("button");
				saveBtn.type = "submit";
				saveBtn.disabled = busy;
				saveBtn.ariaLabel = "Save label";
				saveBtn.className =
					"grid size-7 place-items-center rounded-xs bg-fg1 text-bg1 transition-colors hover:bg-fg2 disabled:opacity-50";
				saveBtn.innerHTML = `<i data-lucide="check" class="size-3.5" aria-hidden="true"></i>`;

				const cancelBtn = document.createElement("button");
				cancelBtn.type = "button";
				cancelBtn.disabled = busy;
				cancelBtn.ariaLabel = "Cancel";
				cancelBtn.className =
					"grid size-7 place-items-center rounded-xs border border-border bg-bg3 text-fg4 transition-colors hover:bg-bg4 hover:text-fg1";
				cancelBtn.innerHTML = `<i data-lucide="x" class="size-3.5" aria-hidden="true"></i>`;
				cancelBtn.addEventListener("click", () => {
					editing = false;
					renderLabelSlot();
				});

				form.addEventListener("submit", async (event) => {
					event.preventDefault();
					if (busy) return;
					busy = true;
					renderLabelSlot();
					try {
						const nextLabel = input.value.trim() || null;
						const result = await api.put<VaultEntry>(VAULT.EDIT, {
							post_id: entry.post_id,
							new_label: nextLabel,
						});
						entry.label = result?.label ?? nextLabel;
						editing = false;
						callbacks.onLabelChanged(entry.label ?? null);
						showToast("Label updated.");
					} catch {
						showToast("Could not save label.", "error");
					} finally {
						busy = false;
						if (labelSlot.isConnected) renderLabelSlot();
					}
				});

				form.append(input, saveBtn, cancelBtn);
				labelSlot.append(form);
				initIcons(labelSlot);
				queueMicrotask(() => input.focus());
				return;
			}

			const hasLabel = Boolean(entry.label?.trim());
			const pill = document.createElement("button");
			pill.type = "button";
			pill.title = hasLabel ? "Edit saved label" : "Add saved label";
			pill.className = hasLabel
				? "inline-flex items-center gap-1.5 rounded-xs border border-border bg-bg3 px-2.5 py-1 text-xs font-medium text-fg2 transition-colors hover:border-white/20 hover:bg-bg4 hover:text-fg1"
				: "inline-flex items-center gap-1 rounded-xs border border-dashed border-border bg-transparent px-2 py-1 text-xs text-fg4 transition-colors hover:border-white/20 hover:bg-bg3 hover:text-fg2";
			pill.innerHTML = hasLabel
				? `<span></span><i data-lucide="pencil" class="size-3 text-fg5" aria-hidden="true"></i>`
				: `<i data-lucide="plus" class="size-3" aria-hidden="true"></i><span>Label</span>`;
			if (hasLabel) {
				pill.querySelector("span")!.textContent = entry.label!.trim();
			}
			pill.addEventListener("click", () => {
				editing = true;
				renderLabelSlot();
			});
			labelSlot.append(pill);
			initIcons(labelSlot);
		};

		renderLabelSlot();
	}

	async function loadPreview() {
		host.innerHTML = /* HTML */ `
			<div
				class="arca-card flex flex-col gap-3 p-4 sm:p-5"
				aria-busy="true"
			>
				<span class="sr-only" role="status">Loading post…</span>
				<div class="flex items-center justify-between gap-3">
					<div class="arca-shimmer h-4 w-36 rounded-xs"></div>
					<div class="arca-shimmer h-5 w-20 rounded-xs"></div>
				</div>
				<div class="arca-shimmer h-5 w-2/3 rounded-xs"></div>
				<div class="arca-shimmer h-4 w-full rounded-xs"></div>
			</div>
		`;
		try {
			const post = normalizePost(
				await api.get<unknown>(POST.BY_ID(String(entry.post_id))),
			);
			if (post.id !== entry.post_id)
				throw new Error("Invalid post preview.");
			if (!host.isConnected) return;
			const card = createPostCard(post);
			mountVaultControls(card);
			host.replaceChildren(card);
			bindYoutubeLinks(host);
			initIcons(host);
		} catch {
			const card = document.createElement("div");
			card.className = "arca-card p-4 sm:p-5";
			const link = document.createElement("a");
			link.href = postHref(entry.post_id);
			link.className = "link text-xs underline";
			link.textContent = "Open post";
			card.append(link);
			host.replaceChildren(card);
		}
	}

	void loadPreview();
	return host;
}
