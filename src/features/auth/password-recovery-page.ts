import { ApiError, api, clearAuthSession } from "../../core/api/api.ts";
import { AUTH } from "../../core/api/endpoints.ts";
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
		<label class="flex flex-col gap-1.5 text-sm text-fg1" for="new-password">
			New password
			<input class="auth-input font-normal" id="new-password" name="password" type="password" autocomplete="new-password" minlength="8" maxlength="72" placeholder="Enter new password" aria-describedby="password-rules" required />
		</label>
		<p id="password-rules" class="text-xs text-fg4">Use at least 8 characters, including an uppercase letter, a lowercase letter, and a number.</p>
		<label class="flex flex-col gap-1.5 text-sm text-fg1" for="confirm-password">
			Confirm password
			<input class="auth-input font-normal" id="confirm-password" name="confirmation" type="password" autocomplete="new-password" placeholder="Confirm new password" required />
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
			class="arca-auth-canvas min-h-0 flex-1 overflow-y-auto flex items-center justify-center px-6 py-12 text-fg1"
		>
			<div class="w-full max-w-[336px] flex flex-col gap-6">
				<h1 class="text-5xl font-bold tracking-tight leading-none text-fg1">${heading}</h1>
				<form class="flex flex-col gap-5">
					${fields}
					<p
						data-feedback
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
