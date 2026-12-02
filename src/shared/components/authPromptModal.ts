import { initIcons } from "../icons.ts";

export function openAuthPromptModal(
	action = "interact with posts and access your profile",
): void {
	document.getElementById("arca-auth-prompt-dialog")?.remove();

	const next = encodeURIComponent(
		window.location.pathname + window.location.search,
	);
	const signInHref = `/auth/signin?next=${next}`;
	const signUpHref = `/auth/signup?next=${next}`;

	const dialog = document.createElement("dialog");
	dialog.id = "arca-auth-prompt-dialog";
	dialog.setAttribute("aria-labelledby", "auth-prompt-heading");
	dialog.className = "arca-modal w-[min(26rem,calc(100%-2rem))]";
	dialog.innerHTML = /* HTML */ `
		<div class="flex flex-col">
			<header
				class="flex items-start justify-between gap-4 border-b border-border px-5 py-4"
			>
				<div class="min-w-0">
					<h2
						id="auth-prompt-heading"
						class="text-base font-semibold tracking-tight text-fg1"
					>
						Sign in required
					</h2>
					<p class="mt-1 text-xs leading-relaxed text-fg4" data-auth-prompt-copy></p>
				</div>
				<button
					type="button"
					data-auth-prompt-close
					aria-label="Close dialog"
					class="grid size-8 shrink-0 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg3 hover:text-fg1"
				>
					<i data-lucide="x" class="size-4" aria-hidden="true"></i>
				</button>
			</header>
			<div class="flex flex-col gap-2.5 px-5 py-4">
				<a
					href="${signInHref}"
					data-auth-prompt-nav
					class="inline-flex min-h-10 w-full items-center justify-center rounded-xs bg-fg1 px-4 text-sm font-medium text-bg1 transition-colors hover:bg-fg2"
				>
					Sign in
				</a>
				<a
					href="${signUpHref}"
					data-auth-prompt-nav
					class="inline-flex min-h-10 w-full items-center justify-center rounded-xs border border-border bg-bg3 px-4 text-sm font-medium text-fg1 transition-colors hover:border-white/20 hover:bg-bg4"
				>
					Create an account
				</a>
			</div>
		</div>
	`;

	dialog.querySelector("[data-auth-prompt-copy]")!.textContent =
		`You’re currently browsing as a guest. Sign in or sign up to ${action}.`;

	document.body.append(dialog);
	initIcons(dialog);
	dialog.showModal();

	const close = () => {
		if (dialog.open) dialog.close();
		dialog.remove();
	};
	dialog
		.querySelector("[data-auth-prompt-close]")
		?.addEventListener("click", close);
	dialog
		.querySelectorAll("[data-auth-prompt-nav]")
		.forEach((link) => link.addEventListener("click", close));
	dialog.addEventListener("cancel", (event) => {
		event.preventDefault();
		close();
	});
	dialog.addEventListener("click", (event) => {
		if (event.target === dialog) close();
	});
}
