import { initIcons } from "../../../shared/icons.ts";

export function passwordToggle() {
	const passwordInput =
		document.querySelector<HTMLInputElement>("#password")!;
	const toggleBtn =
		document.querySelector<HTMLButtonElement>("#togglePassword")!;

	toggleBtn.addEventListener("click", () => {
		const isPassword = passwordInput.type === "password";
		passwordInput.type = isPassword ? "text" : "password";
		toggleBtn.setAttribute("aria-pressed", String(isPassword));
		toggleBtn.setAttribute(
			"aria-label",
			isPassword ? "Hide password" : "Show password",
		);

		toggleBtn.innerHTML = isPassword
			? '<i data-lucide="eye" class="w-5 h-5" aria-hidden="true"></i>'
			: '<i data-lucide="eye-closed" class="w-5 h-5" aria-hidden="true"></i>';

		initIcons(toggleBtn);
	});
}
