import { api } from "../../core/api/api.ts";
import { VAULT } from "../../core/api/endpoints.ts";
import { readVaultEntries, type VaultEntry } from "../../features/profile/profile-data.ts";
import { initIcons } from "../icons.ts";
import { showToast } from "./toast.ts";

export interface SaveToVaultOptions {
	onChanged?: (saved: boolean, label: string | null) => void;
}

export async function openSaveToVaultModal(
	postId: number,
	options: SaveToVaultOptions = {},
) {
	document.getElementById("arca-save-vault-dialog")?.remove();

	const dialog = document.createElement("dialog");
	dialog.id = "arca-save-vault-dialog";
	dialog.setAttribute("aria-labelledby", "save-vault-heading");
	dialog.className = "arca-modal w-[min(28rem,calc(100%-2rem))]";
	dialog.innerHTML = /* HTML */ `
		<div class="flex flex-col">
			<header
				class="flex items-start justify-between gap-4 border-b border-border px-5 py-4"
			>
				<div class="min-w-0">
					<h2
						id="save-vault-heading"
						class="text-base font-semibold tracking-tight text-fg1"
					>
						Save to Vault
					</h2>
					<p
						data-vault-subtitle
						class="mt-0.5 text-xs text-fg4"
					>
						Choose a collection or create a new label.
					</p>
				</div>
				<button
					type="button"
					data-close-vault
					aria-label="Close save dialog"
					class="grid size-8 shrink-0 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg3 hover:text-fg1 disabled:opacity-40"
				>
					<i data-lucide="x" class="size-4" aria-hidden="true"></i>
				</button>
			</header>

			<div class="flex flex-col gap-4 px-5 py-4">
				<div data-collections-wrap class="flex flex-col gap-2">
					<p class="text-xs font-medium text-fg3">Collections</p>
					<div
						data-collections-list
						class="flex max-h-48 flex-col gap-1.5 overflow-y-auto"
					>
						<p class="py-2 text-xs text-fg4" role="status">
							Loading collections…
						</p>
					</div>
				</div>

				<form
					data-new-label-form
					class="flex flex-col gap-2 border-t border-border pt-4"
				>
					<label
						for="vault-new-label"
						class="text-xs font-medium text-fg3"
						>New label</label
					>
					<div class="flex items-center gap-2">
						<input
							id="vault-new-label"
							type="text"
							maxlength="255"
							placeholder="e.g. Midterms, Finals, Lab 3…"
							class="min-h-9 min-w-0 flex-1 rounded-xs border border-border bg-bg3 px-3 py-1.5 text-sm text-fg1 placeholder:text-fg-placeholder focus-visible:border-fg3 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-fg4 disabled:opacity-50"
						/>
						<button
							type="submit"
							class="inline-flex min-h-9 shrink-0 items-center justify-center rounded-xs bg-fg1 px-3.5 text-xs font-medium text-bg1 transition-colors hover:bg-fg2 disabled:opacity-50"
						>
							Save
						</button>
					</div>
				</form>

				<p
					data-vault-error
					role="alert"
					class="text-xs text-bad empty:hidden"
				></p>

				<div
					class="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3"
				>
					<button
						type="button"
						data-save-unlabeled
						class="inline-flex min-h-9 items-center rounded-xs border border-border bg-bg3 px-3 text-xs font-medium text-fg2 transition-colors hover:border-white/16 hover:bg-bg4 hover:text-fg1 disabled:opacity-50"
					>
						Save without label
					</button>
					<button
						type="button"
						data-remove-vault
						hidden
						class="inline-flex min-h-9 items-center gap-1.5 rounded-xs border border-bad/35 bg-bad/5 px-3 text-xs font-medium text-bad transition-colors hover:bg-bad/15 disabled:opacity-50"
					>
						<i data-lucide="x" class="size-3.5" aria-hidden="true"></i>
						Remove from saved
					</button>
				</div>
			</div>
		</div>
	`;

	document.body.append(dialog);
	initIcons(dialog);
	dialog.showModal();

	const subtitle = dialog.querySelector<HTMLElement>("[data-vault-subtitle]")!;
	const collectionsList = dialog.querySelector<HTMLElement>(
		"[data-collections-list]",
	)!;
	const newLabelForm = dialog.querySelector<HTMLFormElement>(
		"[data-new-label-form]",
	)!;
	const newLabelInput =
		dialog.querySelector<HTMLInputElement>("#vault-new-label")!;
	const saveUnlabeledBtn = dialog.querySelector<HTMLButtonElement>(
		"[data-save-unlabeled]",
	)!;
	const removeBtn = dialog.querySelector<HTMLButtonElement>(
		"[data-remove-vault]",
	)!;
	const closeBtn =
		dialog.querySelector<HTMLButtonElement>("[data-close-vault]")!;
	const errorEl = dialog.querySelector<HTMLElement>("[data-vault-error]")!;

	let busy = false;
	let existingEntry: VaultEntry | undefined;
	let labels: string[] = [];

	const setBusy = (next: boolean) => {
		busy = next;
		dialog
			.querySelectorAll<HTMLButtonElement | HTMLInputElement>(
				"button, input",
			)
			.forEach((el) => {
				el.disabled = next;
			});
	};

	const close = () => {
		if (busy) return;
		dialog.close();
	};

	closeBtn.addEventListener("click", close);
	dialog.addEventListener("click", (event) => {
		if (event.target === dialog) close();
	});
	dialog.addEventListener("cancel", (event) => {
		if (busy) event.preventDefault();
	});
	dialog.addEventListener("close", () => dialog.remove());

	const saveWithLabel = async (label: string | null) => {
		if (busy) return;
		setBusy(true);
		errorEl.textContent = "";
		try {
			if (!existingEntry) {
				await api.post(VAULT.ADD, { post_id: postId });
			}
			if (label !== null || existingEntry) {
				await api.put(VAULT.EDIT, {
					post_id: postId,
					new_label: label,
				});
			}
			options.onChanged?.(true, label);
			showToast(label ? `Saved to “${label}”.` : "Saved to Vault.");
			setBusy(false);
			dialog.close();
		} catch {
			errorEl.textContent = "Could not save this post. Try again.";
			setBusy(false);
		}
	};

	const renderCollections = () => {
		collectionsList.replaceChildren();
		if (!labels.length) {
			const empty = document.createElement("p");
			empty.className = "py-1 text-xs text-fg5";
			empty.textContent =
				"No collections yet — type a label below or save without one.";
			collectionsList.append(empty);
			return;
		}
		for (const name of labels) {
			const isCurrent = existingEntry?.label?.trim() === name;
			const btn = document.createElement("button");
			btn.type = "button";
			btn.className = `flex w-full items-center justify-between gap-2 rounded-xs border px-3 py-2 text-left text-sm transition-colors ${
				isCurrent
					? "border-white/25 bg-bg4 font-medium text-fg1"
					: "border-border bg-bg3/70 text-fg2 hover:border-white/16 hover:bg-bg4 hover:text-fg1"
			}`;

			const left = document.createElement("span");
			left.className = "flex min-w-0 items-center gap-2";
			left.innerHTML = `<i data-lucide="bookmark" class="size-3.5 shrink-0 text-fg4" aria-hidden="true"></i><span class="min-w-0 truncate"></span>`;
			left.querySelector("span")!.textContent = name;
			btn.append(left);

			if (isCurrent) {
				const check = document.createElement("i");
				check.dataset.lucide = "check";
				check.className = "size-4 shrink-0 text-fg1";
				check.setAttribute("aria-hidden", "true");
				btn.append(check);
			}

			btn.addEventListener("click", () => void saveWithLabel(name));
			collectionsList.append(btn);
		}
		initIcons(collectionsList);
	};

	newLabelForm.addEventListener("submit", (event) => {
		event.preventDefault();
		const next = newLabelInput.value.trim();
		if (!next) {
			newLabelInput.focus();
			return;
		}
		void saveWithLabel(next);
	});

	saveUnlabeledBtn.addEventListener("click", () => void saveWithLabel(null));

	removeBtn.addEventListener("click", async () => {
		if (busy) return;
		setBusy(true);
		errorEl.textContent = "";
		try {
			await api.delete(
				`${VAULT.REMOVE}?${new URLSearchParams({ postId: String(postId) })}`,
			);
			options.onChanged?.(false, null);
			showToast("Removed from Vault.");
			setBusy(false);
			dialog.close();
		} catch {
			errorEl.textContent = "Could not remove this post. Try again.";
			setBusy(false);
		}
	});

	try {
		const entries = readVaultEntries(await api.get<unknown>(VAULT.USER));
		if (!dialog.isConnected) return;
		existingEntry = entries.find((e) => e.post_id === postId);
		const set = new Set<string>();
		for (const e of entries) {
			const clean = e.label?.trim();
			if (clean) set.add(clean);
		}
		labels = [...set].sort((a, b) => a.localeCompare(b));

		if (existingEntry) {
			subtitle.textContent = existingEntry.label?.trim()
				? `Currently saved in “${existingEntry.label.trim()}”.`
				: "Currently saved in your Vault.";
			saveUnlabeledBtn.textContent = "Clear label";
			saveUnlabeledBtn.hidden = !existingEntry.label?.trim();
			removeBtn.hidden = false;
		}
		renderCollections();
	} catch {
		if (!dialog.isConnected) return;
		collectionsList.innerHTML = `<p class="py-1 text-xs text-fg5">Could not load existing collections. You can still save below.</p>`;
	}
}
