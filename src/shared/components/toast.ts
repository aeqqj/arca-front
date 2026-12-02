import { initIcons } from "../icons.ts";
import { prefersReducedMotion } from "../utils/spring.ts";

const maxVisibleToasts = 3;
const successDurationMs = 6_000;
const activeToasts = new Map<HTMLElement, () => void>();

export function showToast(
	message: string,
	tone: "success" | "error" = "success",
) {
	const stack = document.getElementById("toast-stack")!;
	const liveRegion = document.getElementById("toast-announcements")!;
	if (activeToasts.size >= maxVisibleToasts) {
		for (const [toast, dismiss] of activeToasts) {
			if (toast.contains(document.activeElement)) continue;
			dismiss();
			break;
		}
	}

	const origin = document.activeElement;
	const toast = document.createElement("div");
	toast.className = "toast";
	toast.dataset.tone = tone;
	toast.innerHTML = /* HTML */ `
		<span class="toast-icon" aria-hidden="true">
			<i
				class="size-4"
				data-lucide="${tone === "error" ? "circle-alert" : "check"}"
			></i>
		</span>
		<p class="toast-message"></p>
		<button
			type="button"
			class="toast-dismiss"
			aria-label="Dismiss notification"
		>
			<i class="size-4" data-lucide="x" aria-hidden="true"></i>
		</button>
	`;
	toast.querySelector("p")!.textContent = message;
	const button = toast.querySelector("button")!;
	const announcement = document.createElement("div");
	announcement.textContent = message;
	let timer: number | undefined;
	let dismissing = false;

	function dismiss() {
		if (dismissing) return;
		dismissing = true;
		window.clearTimeout(timer);
		const restoreFocus = toast.contains(document.activeElement);
		activeToasts.delete(toast);
		announcement.remove();
		if (
			restoreFocus &&
			origin instanceof HTMLElement &&
			origin.isConnected
		) {
			origin.focus({ preventScroll: true });
		}
		const finalize = () => {
			toast.remove();
			stack.hidden = activeToasts.size === 0;
		};
		if (prefersReducedMotion()) {
			finalize();
			return;
		}
		toast.classList.remove("arca-focus-toast-in");
		toast.classList.add("arca-focus-toast-out");
		toast.addEventListener("animationend", finalize, { once: true });
		window.setTimeout(finalize, 220);
	}

	function scheduleDismiss() {
		window.clearTimeout(timer);
		if (toast.isConnected && !toast.matches(":hover, :focus-within")) {
			timer = window.setTimeout(dismiss, successDurationMs);
		}
	}

	button.addEventListener("click", dismiss);
	stack.hidden = false;
	activeToasts.set(toast, dismiss);
	toast.classList.add("arca-focus-toast-in");
	stack.append(toast);
	liveRegion.append(announcement);
	initIcons(toast);

	if (tone === "success") {
		const pause = () => window.clearTimeout(timer);
		toast.addEventListener("pointerenter", pause);
		toast.addEventListener("pointerleave", scheduleDismiss);
		button.addEventListener("focus", pause);
		button.addEventListener("blur", () => queueMicrotask(scheduleDismiss));
		scheduleDismiss();
	}
}
