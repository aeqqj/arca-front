import { api } from "../../core/api/api.ts";
import { AUTH } from "../../core/api/endpoints.ts";
import type {
	RegisterRequest,
	RegisterResponse,
} from "../../core/api/types/auth.ts";
import { showToast } from "../../shared/components/toast.ts";
import { initIcons } from "../../shared/icons.ts";
import { passwordToggle } from "./handler/passwordToggle.ts";

function navigate(path: string) {
	window.history.pushState({}, "", path);
	window.dispatchEvent(new PopStateEvent("popstate"));
}

export function SignUpPage() {
	document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
        <section class="flex-1 flex justify-center items-center select-none text-foreground0 text-fg1">
            <div class="w-94 flex flex-col gap-6">
                <div class="flex items-baseline gap-4">
                    <h3 class="font-semibold text-shadow-lg text-6xl">sign up</h3>
                </div>
                <form id="sign-up-form" class="flex flex-col gap-6">
                    <div class="flex flex-col gap-1">
                        <label for="firstName" class="text-body-lg text-fg2">First name</label>
                        <input type="text" id="firstName" placeholder="Enter your first name" class="auth-input text-fg2">
                    </div>
                    <div class="flex flex-col gap-1">
                        <label for="lastName" class="text-body-lg text-fg2">Last name</label>
                        <input type="text" id="lastName" placeholder="Enter your last name" class="auth-input text-fg2">
                    </div>
                    <div class="flex flex-col gap-1">
                        <label for="email" class="text-body-lg text-fg2">Email</label>
                        <input type="email" id="email" placeholder="Enter your email" class="auth-input text-fg2">
                    </div>
                    <div class="flex flex-col gap-1 mb-1">
                        <label for="password" class="text-fg2">Password</label>
                        <div class="relative">
                            <input type="password" id="password" placeholder="Enter your password" class="auth-input text-fg2 w-full">
                            <button type="button" id="togglePassword" class="absolute right-4 top-1/2 -translate-y-1/2 text-fg4">
                                <i data-lucide="eye" class="w-5 h-5 hover:text-fg2 transition-colors"></i>
                            </button>
                        </div>
                    </div>
                    <p id="auth-message" class="min-h-5 text-sm text-red-400" role="alert" aria-live="polite"></p>
                    <div class="flex flex-col gap-2">
                        <button type="submit" class="px-5 py-3 bg-foreground0 bg-fg1 text-base text-bg1 border border-white rounded-xs hover:bg-fg1/90 transition-colors">Sign Up</button>
                        <p class="w-full text-center text-fg4 text-sm">Already have an account? <a href="/auth/signin" class="underline hover:text-fg2 transition-colors">Sign in </a></p>
                    </div>
                </form>
            </div>
        </section>
    `;
	initIcons();
	passwordToggle();

	const form = document.querySelector<HTMLFormElement>("#sign-up-form")!;
	const firstNameInput =
		document.querySelector<HTMLInputElement>("#firstName")!;
	const lastNameInput =
		document.querySelector<HTMLInputElement>("#lastName")!;
	const emailInput = document.querySelector<HTMLInputElement>("#email")!;
	const passwordInput =
		document.querySelector<HTMLInputElement>("#password")!;
	const message =
		document.querySelector<HTMLParagraphElement>("#auth-message")!;
	const submitButton = form.querySelector<HTMLButtonElement>(
		'button[type="submit"]',
	)!;

	form.addEventListener("submit", async (event) => {
		event.preventDefault();
		message.textContent = "";
		submitButton.disabled = true;

		const registration: RegisterRequest = {
			first_name: firstNameInput.value,
			last_name: lastNameInput.value,
			email: emailInput.value,
			password: passwordInput.value,
		};

		try {
			await api.post<RegisterResponse>(AUTH.REGISTER, registration);
			navigate("/auth/signin");
			showToast("Account created. You can now sign in.");
		} catch (error) {
			message.textContent =
				error instanceof Error ? error.message : "Unable to sign up";
		} finally {
			submitButton.disabled = false;
		}
	});
}
