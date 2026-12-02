type StatCardType = "users" | "posts" | "pending";

const STAT_CONFIG: Record<
	StatCardType,
	{
		icon: string;
		label: string;
		helper: string;
		href: string;
		id: string;
		accentClass: string;
	}
> = {
	users: {
		icon: "users",
		label: "Active users",
		helper: "Registered accounts",
		href: "/admin/users",
		id: "stat-users",
		accentClass: "text-fg2",
	},
	posts: {
		icon: "file-text",
		label: "Published posts",
		helper: "Live across courses",
		href: "/admin/posts",
		id: "stat-posts",
		accentClass: "text-fg-link",
	},
	pending: {
		icon: "clock",
		label: "Pending review",
		helper: "Awaiting moderation",
		href: "/admin/pending-posts",
		id: "stat-pending",
		accentClass: "text-amber-300",
	},
};

export function statCard(type: StatCardType): string {
	const { icon, label, helper, href, id, accentClass } = STAT_CONFIG[type];
	return /* HTML */ `
		<a
			href="${href}"
			class="dashboard-stat-card group flex min-h-36 min-w-0 flex-col justify-between gap-5 rounded-xs border border-border bg-bg2 p-6 transition-colors hover:border-fg5/70 hover:bg-bg3/50"
		>
			<div class="flex items-center justify-between gap-3">
				<span class="truncate text-body-md font-medium text-fg3">
					${label}
				</span>
				<span
					class="flex size-10 shrink-0 items-center justify-center rounded-xs border border-border bg-bg3 ${accentClass}"
					aria-hidden="true"
				>
					<i data-lucide="${icon}" class="size-5"></i>
				</span>
			</div>
			<div class="flex items-end justify-between gap-3">
				<div class="min-w-0">
					<p
						class="text-4xl font-semibold leading-none tracking-tight tabular-nums text-fg1"
						id="${id}"
					>
						—
					</p>
					<p class="mt-2.5 truncate text-xs text-fg4">${helper}</p>
				</div>
				<i
					data-lucide="arrow-up-right"
					class="size-4 shrink-0 text-fg5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-fg1"
					aria-hidden="true"
				></i>
			</div>
		</a>
	`;
}
