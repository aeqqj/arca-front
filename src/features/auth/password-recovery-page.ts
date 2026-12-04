import { ApiError, api, clearAuthSession } from "../../core/api/api.ts";
import { AUTH } from "../../core/api/endpoints.ts";
import { initIcons } from "../../shared/icons.ts";
import { pageWatermark } from "../../shared/components/pageWatermark.ts";

export function PasswordRecoveryPage() {
	const form = renderPage(
		"reset password",
		`
		<p class="text-sm text-fg4">Enter your email address and we’ll send a reset link.</p>
		<label class="flex flex-col gap-1.5 text-sm text-fg1" for="recovery-email">
			Email
			<input class="auth-input font-normal" id="recovery-email" name="email" type="email" autocomplete="email" maxlength="254" placeholder="Enter your email" required />
		</label>
	`,
		"Send reset link",
	);
	bindForm(form, async (data) => {
		await api.post(AUTH.PASSWORD_RECOVERY, {
			email: String(data.get("email")).trim(),
		});
		return "If an eligible account uses that email address, you’ll receive a reset link.";
	});
}

export function ResetPasswordPage() {
	const token = new URLSearchParams(location.hash.slice(1)).get("token");
	if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
		renderPage(
			"link unavailable",
			`
			<p class="text-sm text-fg3">This reset link is incomplete. <a href="/auth/forgot-password" class="text-fg1 underline underline-offset-2 hover:text-fg2">Request a new link</a>.</p>
		`,
		);
		return;
	}

	const form = renderPage(
		"new password",
		`
		<p class="text-sm leading-relaxed text-fg3">Choose a new password to get back into your account.</p>
		${passwordField("new-password", "password", "New password", "Enter new password")}
		<p id="password-rules" class="-mt-3 text-xs leading-relaxed text-fg3">Use at least 8 characters with an uppercase letter, a lowercase letter, and a number.</p>
		${passwordField("confirm-password", "confirmation", "Confirm password", "Confirm new password")}
	`,
		"Reset password",
	);
	initIcons(form);
	for (const toggle of form.querySelectorAll<HTMLButtonElement>(
		"[data-password-toggle]",
	)) {
		const input = form.querySelector<HTMLInputElement>(
			`#${toggle.getAttribute("aria-controls")}`,
		)!;
		toggle.addEventListener("click", () => {
			const visible = input.type === "password";
			input.type = visible ? "text" : "password";
			toggle.setAttribute("aria-pressed", String(visible));
			toggle.setAttribute(
				"aria-label",
				`${visible ? "Hide" : "Show"} ${input.name === "confirmation" ? "confirmed password" : "new password"}`,
			);
			toggle.innerHTML = `<i data-lucide="${visible ? "eye" : "eye-closed"}" class="size-5" aria-hidden="true"></i>`;
			initIcons(toggle);
		});
	}
	const passwordInput =
		form.querySelector<HTMLInputElement>("#new-password")!;
	const confirmationInput =
		form.querySelector<HTMLInputElement>("#confirm-password")!;
	for (const input of [passwordInput, confirmationInput]) {
		input.addEventListener("input", () => {
			input.removeAttribute("aria-invalid");
			form.querySelector<HTMLElement>("[data-feedback]")!.textContent =
				"";
		});
	}
	bindForm(form, async (data) => {
		const password = String(data.get("password"));
		if (
			password.length < 8 ||
			!/[A-Z]/.test(password) ||
			!/[a-z]/.test(password) ||
			!/[0-9]/.test(password) ||
			new TextEncoder().encode(password).length > 72
		) {
			passwordInput.setAttribute("aria-invalid", "true");
			passwordInput.focus();
			throw new Error(
				"Use at least 8 characters with uppercase, lowercase, and a number. Keep it within 72 bytes.",
			);
		}
		if (password !== data.get("confirmation")) {
			confirmationInput.setAttribute("aria-invalid", "true");
			confirmationInput.focus();
			throw new Error(
				"Passwords don’t match. Enter the same password in both fields.",
			);
		}
		await api.post(AUTH.PASSWORD_RESET, { token, new_password: password });
		clearAuthSession();
		if (form.isConnected) {
			history.replaceState(history.state, "", location.pathname);
			const success = renderPage(
				"password reset",
				`<div class="grid size-12 place-items-center rounded-full border border-border bg-bg2 text-fg1" aria-hidden="true"><i data-lucide="check" class="size-6"></i></div>
				<p class="text-sm leading-relaxed text-fg3">Your password has been updated. You can now sign in with your new password.</p>
				<a href="/auth/signin" class="grid h-12 w-full place-items-center rounded-xs bg-fg1 px-4 text-sm font-medium text-bg1 transition-colors hover:bg-fg2">Sign in</a>`,
			);
			initIcons(success);
			const heading = success.parentElement?.querySelector("h1");
			heading?.setAttribute("tabindex", "-1");
			heading?.focus();
		}
		return "Your password was reset. Sign in with your new password.";
	});
}

function passwordField(
	id: string,
	name: string,
	label: string,
	placeholder: string,
) {
	return `
		<div class="flex flex-col gap-1.5">
			<label class="text-sm text-fg1" for="${id}">${label}</label>
			<div class="relative">
				<input class="auth-input w-full pr-12" id="${id}" name="${name}" type="password" autocomplete="new-password" minlength="8" maxlength="72" placeholder="${placeholder}" aria-describedby="${name === "password" ? "password-rules " : ""}password-feedback" required />
				<button type="button" data-password-toggle aria-controls="${id}" aria-label="Show ${name === "confirmation" ? "confirmed password" : "new password"}" aria-pressed="false" class="absolute right-1.5 top-1/2 -translate-y-1/2 grid size-9 place-items-center rounded-xs text-fg2 hover:text-fg1 transition-colors">
					<i data-lucide="eye-closed" class="size-5" aria-hidden="true"></i>
				</button>
			</div>
		</div>`;
}

function renderPage(heading: string, fields: string, submitLabel?: string) {
	const app = document.querySelector("#app")!;
	app.innerHTML = /* HTML */ `
		<main
			class="arca-auth-canvas min-h-0 flex-1 overflow-y-auto flex items-center justify-center px-6 py-12 text-fg1"
		>
			<div class="w-full max-w-[336px] flex flex-col gap-6">
				<h1
					class="text-5xl sm:text-6xl font-bold tracking-tight leading-none text-balance text-fg1"
				>
					${heading}
				</h1>
				<form class="flex flex-col gap-6">
					${fields}
					<p
						data-feedback
						id="password-feedback"
						role="status"
						class="text-sm text-fg3 empty:hidden"
					></p>
					${submitLabel
						? `<button type="submit" class="mt-2 h-12 w-full rounded-xs bg-fg1 px-4 text-sm font-medium text-bg1 hover:bg-fg2 transition-colors disabled:opacity-60">${submitLabel}</button>`
						: ""}
				</form>
				<div class="flex flex-col items-center gap-2 text-xs text-fg3">
					<a
						href="/auth/forgot-password"
						data-request-again
						class="hidden text-fg1 underline underline-offset-2 hover:text-fg2"
						>Request a new link</a
					>
					<a
						href="/auth/signin"
						class="text-fg1 underline underline-offset-2 hover:text-fg2 transition-colors"
						>Back to sign in</a
					>
				</div>
			</div>
			${pageWatermark("arca")}
		</main>
	`;
	return app.querySelector<HTMLFormElement>("form")!;
}

function bindForm(
	form: HTMLFormElement,
	submit: (data: FormData) => Promise<string>,
) {
	const feedback = form.querySelector<HTMLElement>("[data-feedback]")!;
	const button = form.querySelector<HTMLButtonElement>(
		'button[type="submit"]',
	)!;
	form.addEventListener("submit", async (event) => {
		event.preventDefault();
		if (button.disabled) return;
		const submitLabel = button.textContent;
		button.disabled = true;
		button.textContent = "Please wait…";
		form.setAttribute("aria-busy", "true");
		feedback.textContent = "";
		feedback.classList.remove("text-red-400");
		try {
			const message = await submit(new FormData(form));
			if (!form.isConnected) return;
			feedback.textContent = message;
			button.textContent = "Done";
			for (const input of form.querySelectorAll("input")) {
				input.value = "";
				input.disabled = true;
			}
		} catch (error) {
			feedback.classList.add("text-red-400");
			feedback.textContent = getMessage(error);
			button.disabled = false;
			button.textContent = submitLabel;
			if (
				error instanceof ApiError &&
				error.status === 400 &&
				location.pathname === "/reset-password"
			) {
				form.parentElement
					?.querySelector("[data-request-again]")
					?.classList.remove("hidden");
			}
		} finally {
			form.removeAttribute("aria-busy");
		}
	});
}

function getMessage(error: unknown) {
	if (error instanceof ApiError) {
		if (error.status === 429)
			return "Too many attempts. Please wait and try again.";
		if (error.status === 503)
			return "Password recovery is currently unavailable.";
		if (error.status === 400) return error.message;
	}
	if (
		error instanceof Error &&
		!(error instanceof ApiError) &&
		!(error instanceof TypeError)
	)
		return error.message;
	return "The request could not be completed. Try again.";
}
