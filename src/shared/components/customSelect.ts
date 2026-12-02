let initialized = false;
let activeMenu: {
	panel: HTMLElement;
	trigger: HTMLButtonElement;
	close: () => void;
} | null = null;

function closeActiveMenu(returnFocus = false) {
	if (!activeMenu) return;
	const { trigger, close } = activeMenu;
	activeMenu = null;
	close();
	if (returnFocus && trigger.isConnected) trigger.focus();
}

function upgradeSelect(select: HTMLSelectElement) {
	if (select.dataset.arcaSelectBound === "1") return;
	select.dataset.arcaSelectBound = "1";

	const isGhost = select.classList.contains("arca-select-ghost");
	const originalClass = select.className;

	const trigger = document.createElement("button");
	trigger.type = "button";
	trigger.className = `${originalClass} inline-flex items-center justify-between gap-2 text-left`;
	trigger.setAttribute("aria-haspopup", "listbox");
	trigger.setAttribute("aria-expanded", "false");
	const ariaLabel = select.getAttribute("aria-label");
	if (ariaLabel) trigger.setAttribute("aria-label", ariaLabel);

	const labelSpan = document.createElement("span");
	labelSpan.className = "min-w-0 truncate";
	trigger.append(labelSpan);

	const syncTrigger = () => {
		const selected =
			select.options[select.selectedIndex] ?? select.options[0];
		labelSpan.textContent = selected?.textContent?.trim() || "Select…";
		trigger.disabled = select.disabled;
		trigger.hidden = select.hidden;
		if (isGhost) {
			trigger.classList.add("w-auto");
		}
	};

	select.classList.add("sr-only");
	select.tabIndex = -1;
	select.setAttribute("aria-hidden", "true");
	select.insertAdjacentElement("afterend", trigger);
	syncTrigger();

	// Keep trigger synced when options or disabled state change asynchronously
	const observer = new MutationObserver(syncTrigger);
	observer.observe(select, {
		childList: true,
		subtree: true,
		attributes: true,
		attributeFilter: ["disabled", "hidden"],
	});
	select.addEventListener("change", syncTrigger);

	const openMenu = () => {
		if (trigger.disabled || !select.options.length) return;
		if (activeMenu?.trigger === trigger) {
			closeActiveMenu();
			return;
		}
		closeActiveMenu();

		const panel = document.createElement("div");
		panel.className =
			"arca-menu fixed z-[9999] max-h-64 overflow-y-auto";
		panel.setAttribute("role", "listbox");
		if (ariaLabel) panel.setAttribute("aria-label", ariaLabel);

		const options = Array.from(select.options);
		options.forEach((opt, index) => {
			const item = document.createElement("button");
			item.type = "button";
			item.setAttribute("role", "option");
			const isSelected = index === select.selectedIndex;
			item.setAttribute("aria-selected", String(isSelected));
			item.disabled = opt.disabled;
			item.className = `arca-menu-item justify-between ${
				isSelected ? "bg-bg4/90 font-medium text-fg1" : ""
			}`;

			const text = document.createElement("span");
			text.className = "min-w-0 truncate";
			text.textContent = opt.textContent?.trim() || "";
			item.append(text);

			if (isSelected) {
				const check = document.createElementNS(
					"http://www.w3.org/2000/svg",
					"svg",
				);
				check.setAttribute("width", "14");
				check.setAttribute("height", "14");
				check.setAttribute("viewBox", "0 0 24 24");
				check.setAttribute("fill", "none");
				check.setAttribute("stroke", "currentColor");
				check.setAttribute("stroke-width", "2.2");
				check.setAttribute("stroke-linecap", "round");
				check.setAttribute("stroke-linejoin", "round");
				check.setAttribute("aria-hidden", "true");
				check.classList.add("shrink-0", "text-fg1");
				const path = document.createElementNS(
					"http://www.w3.org/2000/svg",
					"path",
				);
				path.setAttribute("d", "M20 6 9 17l-5-5");
				check.append(path);
				item.append(check);
			}

			item.addEventListener("click", () => {
				if (select.selectedIndex !== index) {
					select.selectedIndex = index;
					select.value = opt.value;
					select.dispatchEvent(new Event("change", { bubbles: true }));
				}
				syncTrigger();
				closeActiveMenu(true);
			});

			panel.append(item);
		});

		// Mount inside the closest open <dialog> (top layer) or document.body
		const openDialog = trigger.closest<HTMLDialogElement>("dialog[open]");
		const mountRoot = openDialog ?? document.body;
		mountRoot.append(panel);

		const rect = trigger.getBoundingClientRect();
		const panelWidth = Math.max(rect.width, 168);
		panel.style.minWidth = `${Math.round(panelWidth)}px`;
		panel.style.maxWidth = `${Math.min(340, window.innerWidth - 16)}px`;

		const panelHeight = Math.min(panel.scrollHeight, 256);
		const spaceBelow = window.innerHeight - rect.bottom - 8;
		const top =
			spaceBelow >= panelHeight || spaceBelow >= rect.top
				? rect.bottom + 6
				: Math.max(8, rect.top - panelHeight - 6);
		const left = Math.min(
			Math.max(8, rect.left),
			window.innerWidth - panelWidth - 8,
		);
		panel.style.top = `${Math.round(top)}px`;
		panel.style.left = `${Math.round(left)}px`;

		trigger.setAttribute("aria-expanded", "true");

		const onScroll = () => closeActiveMenu();
		window.addEventListener("resize", onScroll, { passive: true });
		window.addEventListener("scroll", onScroll, {
			passive: true,
			capture: true,
		});

		activeMenu = {
			panel,
			trigger,
			close: () => {
				panel.remove();
				trigger.setAttribute("aria-expanded", "false");
				window.removeEventListener("resize", onScroll);
				window.removeEventListener("scroll", onScroll, true);
			},
		};

		const selectedBtn = panel.querySelector<HTMLButtonElement>(
			'[aria-selected="true"]',
		);
		(selectedBtn ?? panel.querySelector<HTMLButtonElement>("button"))?.focus();
	};

	trigger.addEventListener("click", (event) => {
		event.preventDefault();
		event.stopPropagation();
		openMenu();
	});

	trigger.addEventListener("keydown", (event) => {
		if (
			event.key === "ArrowDown" ||
			event.key === "ArrowUp" ||
			event.key === "Enter" ||
			event.key === " "
		) {
			event.preventDefault();
			openMenu();
		}
	});
}

function scanAndUpgrade(root: ParentNode) {
	root.querySelectorAll<HTMLSelectElement>(
		"select.arca-select, select.arca-select-ghost, select[data-cmd='block-type']",
	).forEach(upgradeSelect);
}

export function initCustomSelects() {
	if (initialized || typeof document === "undefined") return;
	initialized = true;

	document.addEventListener("click", (event) => {
		if (!activeMenu) return;
		const target = event.target instanceof Node ? event.target : null;
		if (
			target &&
			(activeMenu.panel.contains(target) ||
				activeMenu.trigger.contains(target))
		) {
			return;
		}
		closeActiveMenu();
	});

	document.addEventListener("keydown", (event) => {
		if (!activeMenu) return;
		if (event.key === "Escape") {
			event.preventDefault();
			event.stopPropagation();
			closeActiveMenu(true);
			return;
		}
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault();
			const items = Array.from(
				activeMenu.panel.querySelectorAll<HTMLButtonElement>(
					"button:not(:disabled)",
				),
			);
			if (!items.length) return;
			const current = items.indexOf(
				document.activeElement as HTMLButtonElement,
			);
			const next =
				event.key === "ArrowDown"
					? (current + 1) % items.length
					: (current - 1 + items.length) % items.length;
			items[next]?.focus();
		}
	});

	const app = document.getElementById("app") ?? document.body;
	new MutationObserver(() => scanAndUpgrade(document)).observe(app, {
		childList: true,
		subtree: true,
	});
	scanAndUpgrade(document);
}
