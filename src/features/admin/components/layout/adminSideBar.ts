export function adminSideBar() {
	const currentPath = window.location.pathname;

	const navItems = [
		{ href: "/admin", icon: "layout-grid", label: "Dashboard", short: "Home" },
		{
			href: "/admin/pending-posts",
			icon: "square-pen",
			label: "Pending Posts",
			short: "Pending",
		},
		{ href: "/admin/posts", icon: "file-text", label: "Posts", short: "Posts" },
		{ href: "/admin/users", icon: "users", label: "Users", short: "Users" },
		{
			href: "/admin/courses",
			icon: "book-open-text",
			label: "Courses",
			short: "Courses",
		},
	];

	const renderNavLinks = (mobile: boolean) =>
		navItems
			.map((item) => {
				const isActive = currentPath === item.href;
				return /* HTML */ `
					<a
						href="${item.href}"
						title="${item.label}"
						${isActive ? 'aria-current="page"' : ""}
						${mobile ? "data-admin-drawer-link" : ""}
						class="flex min-h-10 items-center gap-3 rounded-xs px-3 transition-colors ${isActive
							? "bg-bg3 font-medium text-fg1"
							: "text-fg4 hover:bg-bg3/50 hover:text-fg2"}"
					>
						<i
							data-lucide="${item.icon}"
							aria-hidden="true"
							class="w-4.5 h-4.5 shrink-0 ${isActive
								? "text-fg2"
								: "text-fg5"}"
						></i>
						<span class="text-[15px]">${item.label}</span>
						${item.href === "/admin/pending-posts"
							? '<span data-pending-badge hidden class="ml-auto inline-flex rounded-xs border border-fg-link/30 bg-fg-link/12 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-fg-link"></span>'
							: ""}
					</a>
				`;
			})
			.join("");

	const bottomTabs = navItems
		.map((item) => {
			const isActive = currentPath === item.href;
			return /* HTML */ `
				<a
					href="${item.href}"
					${isActive ? 'aria-current="page"' : ""}
					class="relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xs px-1 py-1.5 text-[10px] font-medium transition-colors ${isActive
						? "bg-white/[0.08] text-fg1"
						: "text-fg4 hover:text-fg2"}"
				>
					<i
						data-lucide="${item.icon}"
						class="size-4"
						aria-hidden="true"
					></i>
					<span>${item.short}</span>
				</a>
			`;
		})
		.join("");

	return /* HTML */ `
		<aside
			class="hidden h-full shrink-0 flex-col border-r border-border bg-bg1 text-fg5 lg:flex lg:w-64"
		>
			<div
				class="flex h-16 w-full items-center justify-start border-b border-border px-6"
			>
				<a
					href="/"
					class="inline-flex items-center text-xl font-bold tracking-tight text-fg1 transition-colors hover:text-fg2 sm:text-2xl"
					>arca</a
				>
			</div>
			<nav aria-label="Admin" class="flex flex-col gap-1 px-4 py-4">
				${renderNavLinks(false)}
			</nav>
		</aside>
		<nav
			aria-label="Admin mobile navigation"
			class="fixed inset-x-3 z-40 mx-auto grid max-w-lg auto-cols-fr grid-flow-col gap-1 rounded-xs border border-white/12 bg-bg2/92 p-1 shadow-[0_14px_34px_-8px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md lg:hidden"
			style="bottom: max(0.75rem, env(safe-area-inset-bottom));"
		>
			${bottomTabs}
		</nav>
	`;
}
