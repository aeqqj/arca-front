import { api, storeAuthTokens } from "../../core/api/api.ts";
import { AUTH } from "../../core/api/endpoints.ts";
import { safeReturnPath } from "../../core/router/access.ts";
import type { AuthResponse, LoginRequest } from "../../core/api/types/auth.ts";
import { initIcons } from "../../shared/icons.ts";
import { passwordToggle } from "./handler/passwordToggle.ts";

function navigate(path: string) {
	window.history.pushState({}, "", path);
	window.dispatchEvent(new PopStateEvent("popstate"));
}

export function SignInPage() {
	document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
        <section class="flex-1 flex justify-center items-center select-none text-foreground0 text-fg1">
            <div class="w-94 flex flex-col gap-6">
                <div class="flex items-baseline gap-4">
                    <h3 class="font-semibold text-shadow-lg text-6xl">sign in</h3>
                </div>
                <form id="sign-in-form" class="flex flex-col gap-6">
                    <div class="flex flex-col gap-1">
                        <label for="email" class="text-body-lg text-fg2">Email</label>
                        <input type="email" id="email" name="email" autocomplete="email" required maxlength="254" placeholder="Enter your email" class="auth-input text-fg2">
                    </div>
                    <div class="flex flex-col gap-1">
                        <div class="flex flex-col gap-1">
                            <label for="password" class="text-fg2">Password</label>
                            <div class="relative">
                                <input type="password" id="password" name="password" autocomplete="current-password" required placeholder="Enter your password" class="auth-input text-fg2 w-full">
                                <button type="button" id="togglePassword" class="absolute right-4 top-1/2 -translate-y-1/2 text-fg4">
                                    <i data-lucide="eye-closed" class="w-5 h-5 hover:text-fg2 transition-colors"></i>
                                </button>
                            </div>
                        </div>
                        <a href="/auth/forgot-password" class="self-end text-sm text-fg-link hover:underline">Forgot password?</a>
                    </div>
                    <div class="flex flex-col gap-2">
                        <p id="auth-message" class="text-sm text-red-400 empty:sr-only" role="alert" aria-live="polite"></p>
                        <button type="submit" class="px-5 py-3 bg-foreground0 bg-fg1 text-base text-bg1 border border-white rounded-xs hover:bg-fg1/90 transition-colors">Sign In</button>
                        <p class="w-full text-center text-fg4 text-sm">Don't have an account? <a href="/auth/signup" class="underline hover:text-fg2 transition-colors">Sign up</a></p>
                    </div>
                </form>
            </div>
        </section>
    `;
	initIcons();
	passwordToggle();

	const form = document.querySelector<HTMLFormElement>("#sign-in-form")!;
	const emailInput = document.querySelector<HTMLInputElement>("#email")!;
	const passwordInput =
		document.querySelector<HTMLInputElement>("#password")!;
	const message =
		document.querySelector<HTMLParagraphElement>("#auth-message")!;
	const submitButton = form.querySelector<HTMLButtonElement>(
		'button[type="submit"]',
	)!;

	const next = safeReturnPath(
		new URLSearchParams(window.location.search).get("next"),
	);
	form.addEventListener("submit", async (event) => {
		event.preventDefault();
		if (submitButton.disabled) return;
		message.textContent = "";
		submitButton.disabled = true;

		const credentials: LoginRequest = {
			email: emailInput.value.trim(),
			password: passwordInput.value,
		};

		try {
			const auth = await api.post<AuthResponse>(AUTH.LOGIN, credentials);
			storeAuthTokens(auth);
			navigate(next);
		} catch (error) {
			message.textContent =
				error instanceof Error ? error.message : "Unable to sign in";
		} finally {
			submitButton.disabled = false;
		}
	});
}
