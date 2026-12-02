export interface PostLinkDraft {
	url: string;
	label: string | null;
}

function escapeHtml(value: string): string {
	return value.replace(
		/[&<>'"]/g,
		(character) =>
			(
				({
					"&": "&amp;",
					"<": "&lt;",
					">": "&gt;",
					"'": "&#39;",
					'"': "&quot;",
				}) as Record<string, string>
			)[character] ?? character,
	);
}

function getLinkHost(url: string): string {
	try {
		return new URL(url).hostname;
	} catch {
		return url;
	}
}

export function createLinks() {
	return /* HTML */ `
		<div class="w-full flex flex-col gap-2">
			<div class="w-full flex justify-between items-center">
				<label for="link-url" class="text-fg2 font-medium">Links</label>
				<span
					id="links-count"
					class="font-mono text-xs tabular-nums text-fg5"
					>0 / 3</span
				>
			</div>
			<form
				id="link-form"
				class="bg-bg2 border border-dashed border-border rounded-xs p-4 flex flex-col gap-3"
			>
				<input
					type="text"
					inputmode="url"
					id="link-url"
					class="w-full bg-bg4 border border-border rounded-xs px-3 py-2 text-sm text-fg1 placeholder:text-fg-placeholder focus-visible:border-fg3 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-fg4 disabled:cursor-not-allowed disabled:opacity-50"
					placeholder="example.com"
					maxlength="2048"
				/>
				<input
					type="text"
					id="link-label"
					aria-label="Link label (optional)"
					class="w-full bg-bg4 border border-border rounded-xs px-3 py-2 text-sm text-fg1 placeholder:text-fg-placeholder focus-visible:border-fg3 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-fg4 disabled:cursor-not-allowed disabled:opacity-50"
					placeholder="Label (optional)"
					maxlength="200"
				/>
				<button
					type="submit"
					id="link-submit"
					class="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xs border border-border bg-bg3 px-3 py-1.5 text-sm font-medium text-fg2 transition-colors hover:bg-bg4 hover:text-fg1 disabled:cursor-not-allowed disabled:opacity-50"
				>
					<i
						data-lucide="plus"
						class="size-4 pointer-events-none"
						aria-hidden="true"
					></i>
					Add link
				</button>
				<p
					id="links-limit-note"
					class="text-xs text-fg5 empty:hidden"
					hidden
				></p>
			</form>
			<div id="links-list" class="flex flex-col gap-3"></div>
		</div>
	`;
}

export function renderLinks(links: readonly PostLinkDraft[]): string {
	return links
		.map(
			(link, index) => /* HTML */ `
				<div
					class="w-full h-fit border border-border bg-bg4 p-4 flex gap-2 items-center hover:bg-bg5/80 transition-colors relative"
				>
					<button
						type="button"
						class="group absolute -top-2 -right-2 w-5 h-5 flex items-center justify-center rounded-xs bg-bg5 border border-border hover:bg-bg4 transition-colors"
						data-remove-link="${index}"
						aria-label="Remove ${escapeHtml(
							link.label || link.url,
						)}"
					>
						<i
							data-lucide="x"
							class="w-4 h-4 text-fg5 group-hover:text-fg3 pointer-events-none transition-colors"
						></i>
					</button>
					<div class="w-fit h-fit p-2.5 bg-bg-icon">
						<i data-lucide="link2" class="w-4 h-4 text-fg-icon"></i>
					</div>
					<div class="flex flex-col min-w-0 flex-1">
						<p class="text-sm text-fg3 truncate">
							${escapeHtml(link.label || link.url)}
						</p>
						<p class="text-xs text-fg5 truncate">
							${escapeHtml(getLinkHost(link.url))}
						</p>
					</div>
				</div>
			`,
		)
		.join("");
}
