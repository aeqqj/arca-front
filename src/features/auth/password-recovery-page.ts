import { ApiError, api, clearAuthSession } from "../../core/api/api.ts";
import { AUTH } from "../../core/api/endpoints.ts";

export function PasswordRecoveryPage() {
	const form = renderPage(
		"Reset your password",
		`
		<p class="text-sm text-fg3">Enter the email address you use for Arca.</p>
		<label class="flex flex-col gap-1 text-sm" for="recovery-email">
			Email
			<input class="auth-input text-fg1" id="recovery-email" name="email" type="email" autocomplete="email" maxlength="254" required />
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
			"Reset link unavailable",
			`
			<p class="text-sm text-fg3">This reset link is incomplete. <a href="/auth/forgot-password" class="text-fg-link underline">Request a new link</a>.</p>
		`,
		);
		return;
	}

	const form = renderPage(
		"Choose a new password",
		`
		<label class="flex flex-col gap-1 text-sm" for="new-password">
			New password
			<input class="auth-input text-fg1" id="new-password" name="password" type="password" autocomplete="new-password" minlength="8" maxlength="72" aria-describedby="password-rules" required />
		</label>
		<p id="password-rules" class="text-sm text-fg4">Use at least 8 characters, including an uppercase letter, a lowercase letter, and a number.</p>
		<label class="flex flex-col gap-1 text-sm" for="confirm-password">
			Confirm password
			<input class="auth-input text-fg1" id="confirm-password" name="confirmation" type="password" autocomplete="new-password" required />
		</label>
	`,
		"Save new password",
	);
	bindForm(form, async (data) => {
		const password = String(data.get("password"));
		if (password !== data.get("confirmation"))
			throw new Error("Passwords must match.");
		if (new TextEncoder().encode(password).length > 72) {
			throw new Error(
				"That password is too long. It must be at most 72 bytes.",
			);
		}
		await api.post(AUTH.PASSWORD_RESET, { token, new_password: password });
		clearAuthSession();
		if (form.isConnected)
			history.replaceState(history.state, "", location.pathname);
		return "Your password was reset. Sign in with your new password.";
	});
}

function renderPage(heading: string, fields: string, submitLabel?: string) {
	const app = document.querySelector("#app")!;
	app.innerHTML = /* HTML */ `
		<main
			class="min-h-0 flex-1 overflow-y-auto px-4 py-10 text-fg1 sm:py-16"
		>
			<div class="mx-auto flex w-full max-w-sm flex-col gap-5">
				<a
					href="/auth/signin"
					class="w-fit text-sm text-fg-link hover:underline"
					>Back to sign in</a
				>
				<h1 class="text-2xl font-semibold">${heading}</h1>
				<form class="flex flex-col gap-4">
					${fields}
					${submitLabel
						? `<button type="submit" class="rounded-md bg-fg1 px-4 py-2.5 text-sm font-medium text-bg1 disabled:opacity-60">${submitLabel}</button>`
						: ""}
					<p
						data-feedback
						role="status"
						class="text-sm text-fg3 empty:hidden"
					></p>
				</form>
				<a
					href="/auth/forgot-password"
					data-request-again
					class="hidden w-fit text-sm text-fg-link underline"
					>Request a new link</a
				>
			</div>
		</main>
	`;
	return app.querySelector<HTMLFormElement>("form")!;
}

function bindForm(
	form: HTMLFormElement,
	submit: (data: FormData) => Promise<string>,
) {
	const feedback = form.querySelector<HTMLElement>("[data-feedback]")!;
	const button = form.querySelector<HTMLButtonElement>("button")!;
	form.addEventListener("submit", async (event) => {
		event.preventDefault();
		if (button.disabled) return;
		button.disabled = true;
		feedback.textContent = "";
		feedback.classList.remove("text-red-400");
		try {
			feedback.textContent = await submit(new FormData(form));
			for (const input of form.querySelectorAll("input")) {
				input.value = "";
				input.disabled = true;
			}
		} catch (error) {
			feedback.classList.add("text-red-400");
			feedback.textContent = getMessage(error);
			button.disabled = false;
			if (
				error instanceof ApiError &&
				error.status === 400 &&
				location.pathname === "/reset-password"
			) {
				form.parentElement
					?.querySelector("[data-request-again]")
					?.classList.remove("hidden");
			}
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
