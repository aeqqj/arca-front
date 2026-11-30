export function announcements() {
	return /* HTML */ `
		<div
			class="w-full rounded-md border border-border bg-bg2 p-4 flex flex-col gap-3"
		>
			<div class="flex gap-2 items-center">
				<!-- <i data-lucide="pin" class="w-4 h-4 text-fg3"></i> -->
				<h2 class="text-fg2 text-title-md font-medium">
					Announcements
				</h2>
			</div>
			<div class="flex flex-col gap-4 text-body-md text-fg3">
				<a href="" class="link">
					Welcome to the new DCISM board, arca!
				</a>
				<a href="" class="link">
					F2F Data Structures and Algorithms Tutorial!
				</a>
			</div>
		</div>
	`;
}
