import {
	buildFeedUrl,
	getSearchQuery,
	getSearchSort,
	getSubjectId,
} from "../handlers/searchNavigation.ts";
import { getCourseGlowColor } from "../utils/courseColors.ts";
import {
	getCachedCoursesSync,
	getCourses,
	type CachedCourse as Course,
} from "../utils/coursesCache.ts";

let savedRailScrollTop = 0;

export function sideBar() {
	return /* HTML */ `
		<aside class="course-rail" aria-label="Courses">
			<h2 class="sr-only">Courses</h2>
			<nav
				aria-label="Course filter"
				class="flex flex-col gap-1"
				data-course-links
			></nav>
			<p
				data-course-status
				class="mt-2 text-sm text-fg4"
				role="status"
			></p>
		</aside>
		<div data-mobile-drawer-root hidden>
			<div data-mobile-drawer-backdrop class="arca-drawer-backdrop"></div>
			<aside
				data-mobile-drawer-panel
				role="dialog"
				aria-modal="true"
				aria-label="Courses"
				class="arca-drawer-panel"
			>
				<div
					class="flex h-14 shrink-0 items-center justify-between border-b border-border px-4"
				>
					<span class="text-sm font-semibold tracking-tight text-fg1"
						>Courses</span
					>
					<button
						type="button"
						data-mobile-drawer-close
						aria-label="Close courses menu"
						class="grid size-8 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg3 hover:text-fg1"
					>
						<i data-lucide="x" class="size-4" aria-hidden="true"></i>
					</button>
				</div>
				<nav
					aria-label="Course filter mobile"
					class="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4"
					data-course-links-mobile
				></nav>
			</aside>
		</div>
	`;
}

export function bindCourseNavigation(
	root: ParentNode,
	path: "/" | "/search",
	onCourseLoaded: (name: string | undefined) => void,
) {
	const rail = root.querySelector<HTMLElement>(".course-rail");
	const links = root.querySelector<HTMLElement>("[data-course-links]");
	const mobileLinks = root.querySelector<HTMLElement>(
		"[data-course-links-mobile]",
	);
	const status = root.querySelector<HTMLElement>("[data-course-status]");
	const trigger = root.querySelector<HTMLButtonElement>(
		"[data-mobile-nav-trigger]",
	);
	const drawerRoot = root.querySelector<HTMLElement>(
		"[data-mobile-drawer-root]",
	);
	const drawerBackdrop = root.querySelector<HTMLElement>(
		"[data-mobile-drawer-backdrop]",
	);
	const drawerClose = root.querySelector<HTMLButtonElement>(
		"[data-mobile-drawer-close]",
	);
	if (!links || !status) return;

	if (rail) {
		rail.addEventListener(
			"scroll",
			() => {
				savedRailScrollTop = rail.scrollTop;
			},
			{ passive: true },
		);
	}

	const setDrawerOpen = (open: boolean) => {
		if (!drawerRoot) return;
		drawerRoot.hidden = !open;
		trigger?.setAttribute("aria-expanded", String(open));
	};

	if (trigger && drawerRoot) {
		trigger.hidden = false;
		trigger.setAttribute("aria-label", "Open courses menu");
		trigger.addEventListener("click", () =>
			setDrawerOpen(Boolean(drawerRoot.hidden)),
		);
		drawerBackdrop?.addEventListener("click", () => setDrawerOpen(false));
		drawerClose?.addEventListener("click", () => setDrawerOpen(false));
		const onKeyDown = (event: KeyboardEvent) => {
			if (!drawerRoot.isConnected) {
				document.removeEventListener("keydown", onKeyDown);
				return;
			}
			if (event.key === "Escape" && !drawerRoot.hidden) {
				setDrawerOpen(false);
				trigger.focus();
			}
		};
		document.addEventListener("keydown", onKeyDown);
	}

	const selected = getSubjectId();
	const query = path === "/search" ? getSearchQuery() : undefined;
	const sort = getSearchSort();
	const courseUrl = (subjectId?: string) =>
		buildFeedUrl(path, { subjectId, query, sort });

	const buildCourseLink = (id: string, label: string, closeOnClick: boolean) => {
		const active = id === (selected ?? "");
		const link = document.createElement("a");
		link.href = courseUrl(id || undefined);
		link.className =
			"rounded-xs border-l-2 border-transparent px-3 py-2 text-[15px] leading-snug text-fg4 transition-colors hover:bg-white/[0.03] hover:text-fg2 aria-[current=page]:border-fg1 aria-[current=page]:bg-white/[0.05] aria-[current=page]:font-medium aria-[current=page]:text-fg1";
		if (active) link.setAttribute("aria-current", "page");
		link.textContent = label;
		if (closeOnClick) {
			link.addEventListener("click", () => setDrawerOpen(false));
		}
		return link;
	};

	const render = (courses: Course[]) => {
		const options = [
			{ id: "", label: "All courses" },
			...courses.map((course) => ({
				id: String(course.id),
				label: course.name,
			})),
		];
		if (selected && !options.some((option) => option.id === selected)) {
			options.push({ id: selected, label: "Selected course" });
		}

		links.replaceChildren();
		mobileLinks?.replaceChildren();
		for (const { id, label } of options) {
			links.append(buildCourseLink(id, label, false));
			mobileLinks?.append(buildCourseLink(id, label, true));
		}

		const activeCourse = options.find((o) => o.id === (selected ?? ""));
		const scrollCanvas =
			root.querySelector<HTMLElement>(".community-scroll");
		if (scrollCanvas) {
			scrollCanvas.style.setProperty(
				"--arca-glow",
				getCourseGlowColor(activeCourse?.id ? activeCourse.label : undefined),
			);
		}
		if (rail && savedRailScrollTop > 0) {
			rail.scrollTop = savedRailScrollTop;
			requestAnimationFrame(() => {
				if (rail.isConnected) rail.scrollTop = savedRailScrollTop;
			});
		}
	};

	const applyCourses = (courses: Course[]) => {
		if (!links.isConnected) return;
		render(courses);
		status.textContent = courses.length ? "" : "No courses available.";
		onCourseLoaded(
			courses.find((course) => String(course.id) === selected)?.name,
		);
	};

	const cached = getCachedCoursesSync();
	if (cached) {
		applyCourses(cached);
	}

	return async () => {
		if (getCachedCoursesSync()) {
			return;
		}
		status.textContent = "Loading courses…";
		try {
			const courses = await getCourses();
			applyCourses(courses);
		} catch {
			if (!links.isConnected) return;
			render([]);
			status.textContent = "Courses are unavailable.";
		}
	};
}
