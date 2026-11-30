export function adminSideBar() {
	const currentPath = window.location.pathname;

	const navItems = [
		{ href: "/admin", icon: "layout-grid", label: "Dashboard" },
		{ href: "/admin/users", icon: "users", label: "Users" },
		{
			href: "/admin/pending-posts",
			icon: "square-pen",
			label: "Pending Posts",
		},
		{ href: "/admin/posts", icon: "file-text", label: "Posts" },
		{ href: "/admin/courses", icon: "book-open-text", label: "Courses" },
	];

	return /* HTML */ `
		<aside
			class="flex h-full w-14 shrink-0 flex-col border-r border-border bg-bg1 text-fg5 sm:w-16 lg:w-56"
		>
			<div
				class="flex h-16 w-full items-center justify-center border-b border-border lg:justify-start lg:px-5"
			>
				<a
					href="/"
					class="font-bold text-fg1 cursor-pointer hover:text-fg2 transition-colors"
					>arca</a
				>
			</div>
			<nav aria-label="Admin" class="flex flex-col gap-1 px-2 py-4 lg:px-3">
				${navItems
					.map((item) => {
						const isActive = currentPath === item.href;
						return /* HTML */ `
							<a
								href="${item.href}"
								title="${item.label}"
								${isActive ? 'aria-current="page"' : ""}
								class="flex min-h-10 items-center justify-center gap-3 rounded-md px-2 transition-colors lg:justify-start lg:px-3 ${isActive
									? "bg-bg3 text-fg1"
									: "text-fg4 hover:bg-bg3/50 hover:text-fg2"}"
							>
								<i
									data-lucide="${item.icon}"
									aria-hidden="true"
									class="w-4.5 h-4.5 ${isActive
										? "text-fg2"
										: "text-fg5"}"
								></i>
								<span class="sr-only text-body-md lg:not-sr-only">${item.label}</span>
							</a>
						`;
					})
					.join("")}
			</nav>
		</aside>
	`;
}
