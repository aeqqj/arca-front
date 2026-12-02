import { prefersReducedMotion } from "../utils/spring.ts";

const SPLASH_KEY = "arca:splash-seen";

export function runStartupSplash(): void {
	if (typeof window === "undefined" || typeof document === "undefined") return;
	if (prefersReducedMotion()) return;

	const params = new URLSearchParams(window.location.search);
	const forcePreview = params.has("splash");

	if (!forcePreview) {
		try {
			if (sessionStorage.getItem(SPLASH_KEY)) return;
			const navEntry = performance.getEntriesByType("navigation")[0] as
				| PerformanceNavigationTiming
				| undefined;
			if (navEntry?.type === "reload") {
				sessionStorage.setItem(SPLASH_KEY, "1");
				return;
			}
			sessionStorage.setItem(SPLASH_KEY, "1");
		} catch {
			// Continue if sessionStorage is unavailable
		}
	}

	const overlay = document.createElement("div");
	overlay.id = "arca-startup-splash";
	overlay.setAttribute("aria-hidden", "true");
	overlay.className =
		"arca-splash-overlay fixed inset-0 z-[100] grid place-items-center bg-bg1 select-none";
	overlay.innerHTML = /* HTML */ `
		<div
			class="arca-splash-wordmark flex items-baseline text-[clamp(4.5rem,14vw,9.5rem)] font-bold leading-none tracking-tight text-fg1"
		>
			<span>a</span><span class="arca-splash-expand">rca</span
			><span class="text-fg-link">.</span>
		</div>
	`;

	document.body.append(overlay);

	let removed = false;
	const cleanup = () => {
		if (removed) return;
		removed = true;
		overlay.remove();
	};

	const fadeOut = () => {
		if (removed) return;
		overlay.classList.add("is-exiting");
		overlay.addEventListener("animationend", cleanup, { once: true });
		window.setTimeout(cleanup, 460);
	};

	overlay.addEventListener("click", fadeOut, { once: true });
	window.setTimeout(fadeOut, 1280);
}
