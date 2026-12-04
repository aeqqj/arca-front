import { pageWatermark } from "../../shared/components/pageWatermark.ts";

export function NotFoundPage() {
	document.querySelector<HTMLDivElement>("#app")!.innerHTML = /* HTML */ `
		<main
			class="arca-auth-canvas min-h-0 flex-1 overflow-y-auto flex items-center justify-center px-6 py-12 text-fg1"
		>
			<div class="w-full max-w-[336px] flex flex-col gap-6">
				<div class="flex flex-col gap-3">
					<p class="text-xs font-medium tracking-[0.2em] text-fg3">
						ERROR 404
					</p>
					<h1
						class="text-5xl sm:text-6xl font-bold tracking-tight leading-none text-balance"
					>
						page not found
					</h1>
				</div>
				<p class="text-sm leading-relaxed text-fg3">
					We couldn’t find this page. The link may be incorrect, or
					the page may have moved.
				</p>
				<a
					href="/"
					class="mt-2 grid h-12 w-full place-items-center rounded-xs bg-fg1 px-4 text-sm font-medium text-bg1 transition-colors hover:bg-fg2"
					>Back to feed</a
				>
				<p class="text-center text-xs text-fg3">
					Looking for your account?
					<a
						href="/auth/signin"
						class="text-fg1 underline underline-offset-2 transition-colors hover:text-fg2"
						>Sign in</a
					>
				</p>
			</div>
			${pageWatermark("arca")}
		</main>
	`;
}
