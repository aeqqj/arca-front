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

function formatFileSize(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function createAttachments() {
	return /* HTML */ `
		<div class="w-full flex flex-col gap-2">
			<div class="w-full flex justify-between items-center">
				<div class="flex items-baseline gap-2">
					<label for="attachments-input" class="text-fg2 font-medium"
						>Attachments</label
					>
					<span
						id="attachments-count"
						class="font-mono text-xs tabular-nums text-fg5"
						>0 / 3</span
					>
				</div>
				<button
					type="button"
					id="attachments-add"
					class="p-2 rounded-xs hover:bg-bg5/60 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
					aria-label="Add attachments"
				>
					<i
						data-lucide="plus"
						class="w-4.5 h-4.5 text-fg2 pointer-events-none"
					></i>
				</button>
				<input
					type="file"
					id="attachments-input"
					class="hidden"
					accept="image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf"
					multiple
				/>
			</div>
			<div
				id="attachments-list"
				class="min-h-28 cursor-pointer bg-bg2 border border-dashed border-border hover:bg-bg3/60 rounded-xs flex items-center justify-center relative transition-colors p-6 flex-col gap-3"
			>
				<p class="text-sm text-fg5 text-center">
					Drop files here or click + · JPEG, PNG, or PDF (up to 3)
				</p>
			</div>
		</div>
	`;
}

export function renderAttachments(files: readonly File[]): string {
	if (files.length === 0) {
		return `<p class="text-sm text-fg5 text-center">Drop files here or click + · JPEG, PNG, or PDF (up to 3)</p>`;
	}

	return files
		.map(
			(file, index) => /* HTML */ `
				<div
					class="w-full h-fit border border-border bg-bg4 p-4 flex gap-2 items-center hover:bg-bg5/80 transition-colors relative"
				>
					<button
						type="button"
						class="group absolute -top-2 -right-2 w-5 h-5 flex items-center justify-center rounded-xs bg-bg5 border border-border hover:bg-bg4 transition-colors"
						data-remove-attachment="${index}"
						aria-label="Remove ${escapeHtml(file.name)}"
					>
						<i
							data-lucide="x"
							class="w-4 h-4 text-fg5 group-hover:text-fg3 pointer-events-none transition-colors"
						></i>
					</button>
					<div class="w-fit h-fit p-2.5 bg-bg-icon">
						<i
							data-lucide="paperclip"
							class="w-4 h-4 text-fg-icon"
						></i>
					</div>
					<div class="flex flex-col min-w-0 flex-1">
						<p class="text-sm text-fg3 truncate">
							${escapeHtml(file.name)}
						</p>
						<p class="text-xs text-fg5 truncate">
							${escapeHtml(file.type || "Unknown type")} ·
							${formatFileSize(file.size)}
						</p>
					</div>
				</div>
			`,
		)
		.join("");
}
