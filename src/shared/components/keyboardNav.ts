import { initIcons } from "../icons.ts";

let bound = false;
let focusedCard: HTMLElement | null = null;

function isTypingTarget(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	if (target.isContentEditable) return true;
	const tag = target.tagName;
	return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function setFocusedCard(card: HTMLElement | null) {
	if (focusedCard && focusedCard !== card) {
		focusedCard.classList.remove(
			"ring-1",
			"ring-fg-link/50",
			"border-fg-link/40",
		);
		focusedCard.removeAttribute("data-kb-active");
	}
	focusedCard = card;
	if (card) {
		card.classList.add("ring-1", "ring-fg-link/50", "border-fg-link/40");
		card.setAttribute("data-kb-active", "true");
		card.scrollIntoView({ block: "nearest", behavior: "smooth" });
	}
}

function getVisibleCards(): HTMLElement[] {
	return Array.from(
		document.querySelectorAll<HTMLElement>("article[data-post-href]"),
	).filter((el) => el.offsetParent !== null);
}

export function openShortcutsModal(): void {
	const existing = document.getElementById("arca-shortcuts-dialog");
	if (existing instanceof HTMLDialogElement) {
		if (existing.open) {
			existing.close();
			existing.remove();
		}
		return;
	}

	const dialog = document.createElement("dialog");
	dialog.id = "arca-shortcuts-dialog";
	dialog.setAttribute("aria-labelledby", "shortcuts-heading");
	dialog.className = "arca-modal w-[min(28rem,calc(100%-2rem))]";
	dialog.innerHTML = /* HTML */ `
		<div class="flex flex-col">
			<header
				class="flex items-center justify-between gap-3 border-b border-border px-5 py-4"
			>
				<div class="flex items-center gap-2.5">
					<i
						data-lucide="keyboard"
						class="size-4 text-fg3"
						aria-hidden="true"
					></i>
					<h2
						id="shortcuts-heading"
						class="text-base font-semibold tracking-tight text-fg1"
					>
						Keyboard shortcuts
					</h2>
				</div>
				<button
					type="button"
					data-shortcuts-close
					aria-label="Close shortcuts"
					class="grid size-8 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg3 hover:text-fg1"
				>
					<i data-lucide="x" class="size-4" aria-hidden="true"></i>
				</button>
			</header>
			<dl class="divide-y divide-border px-5 py-2 text-sm">
				<div class="flex items-center justify-between py-2.5">
					<dt class="text-fg3">Command palette</dt>
					<dd
						class="flex items-center gap-1 font-mono text-xs text-fg2"
					>
						<kbd
							class="rounded-xs border border-border bg-bg3 px-1.5 py-0.5"
							>Ctrl</kbd
						>
						<span>+</span>
						<kbd
							class="rounded-xs border border-border bg-bg3 px-1.5 py-0.5"
							>K</kbd
						>
					</dd>
				</div>
				<div class="flex items-center justify-between py-2.5">
					<dt class="text-fg3">Focus search</dt>
					<dd class="font-mono text-xs text-fg2">
						<kbd
							class="rounded-xs border border-border bg-bg3 px-1.5 py-0.5"
							>/</kbd
						>
					</dd>
				</div>
				<div class="flex items-center justify-between py-2.5">
					<dt class="text-fg3">Next / previous post</dt>
					<dd
						class="flex items-center gap-1 font-mono text-xs text-fg2"
					>
						<kbd
							class="rounded-xs border border-border bg-bg3 px-1.5 py-0.5"
							>j</kbd
						>
						<kbd
							class="rounded-xs border border-border bg-bg3 px-1.5 py-0.5"
							>k</kbd
						>
					</dd>
				</div>
				<div class="flex items-center justify-between py-2.5">
					<dt class="text-fg3">Open highlighted post</dt>
					<dd class="font-mono text-xs text-fg2">
						<kbd
							class="rounded-xs border border-border bg-bg3 px-1.5 py-0.5"
							>Enter</kbd
						>
					</dd>
				</div>
				<div class="flex items-center justify-between py-2.5">
					<dt class="text-fg3">Save highlighted post to Vault</dt>
					<dd class="font-mono text-xs text-fg2">
						<kbd
							class="rounded-xs border border-border bg-bg3 px-1.5 py-0.5"
							>s</kbd
						>
					</dd>
				</div>
				<div class="flex items-center justify-between py-2.5">
					<dt class="text-fg3">Lightbox previous / next image</dt>
					<dd
						class="flex items-center gap-1 font-mono text-xs text-fg2"
					>
						<kbd
							class="rounded-xs border border-border bg-bg3 px-1.5 py-0.5"
							>←</kbd
						>
						<kbd
							class="rounded-xs border border-border bg-bg3 px-1.5 py-0.5"
							>→</kbd
						>
					</dd>
				</div>
				<div class="flex items-center justify-between py-2.5">
					<dt class="text-fg3">Show / hide shortcuts</dt>
					<dd class="font-mono text-xs text-fg2">
						<kbd
							class="rounded-xs border border-border bg-bg3 px-1.5 py-0.5"
							>?</kbd
						>
					</dd>
				</div>
			</dl>
		</div>
	`;

	document.body.append(dialog);
	initIcons(dialog);
	dialog.showModal();

	const close = () => {
		if (dialog.open) dialog.close();
		dialog.remove();
	};
	dialog
		.querySelector("[data-shortcuts-close]")
		?.addEventListener("click", close);
	dialog.addEventListener("cancel", (event) => {
		event.preventDefault();
		close();
	});
	dialog.addEventListener("click", (event) => {
		if (event.target === dialog) close();
	});
}

export function initKeyboardNav(): void {
	if (bound) return;
	bound = true;

	document.addEventListener("keydown", (event) => {
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		if (isTypingTarget(event.target)) return;
		if (document.querySelector("dialog[open]")) {
			if (event.key === "?") {
				const shortcuts = document.getElementById(
					"arca-shortcuts-dialog",
				);
				if (shortcuts instanceof HTMLDialogElement && shortcuts.open) {
					event.preventDefault();
					shortcuts.close();
					shortcuts.remove();
				}
			}
			return;
		}

		if (event.key === "?") {
			event.preventDefault();
			openShortcutsModal();
			return;
		}

		if (event.key === "j" || event.key === "k") {
			const cards = getVisibleCards();
			if (!cards.length) return;
			event.preventDefault();
			const currentIdx = focusedCard ? cards.indexOf(focusedCard) : -1;
			const nextIdx =
				event.key === "j"
					? currentIdx < cards.length - 1
						? currentIdx + 1
						: 0
					: currentIdx > 0
						? currentIdx - 1
						: cards.length - 1;
			setFocusedCard(cards[nextIdx] ?? null);
			return;
		}

		if (event.key === "Escape" && focusedCard) {
			setFocusedCard(null);
			return;
		}

		if (event.key === "Enter" && focusedCard?.isConnected) {
			const link =
				focusedCard.querySelector<HTMLAnchorElement>(
					'a[href^="/post"]',
				);
			if (link) {
				event.preventDefault();
				link.click();
			}
			return;
		}

		if (event.key === "s" && focusedCard?.isConnected) {
			const saveBtn =
				focusedCard.querySelector<HTMLButtonElement>(
					"[data-feed-save]",
				);
			if (saveBtn) {
				event.preventDefault();
				saveBtn.click();
			}
		}
	});
}
