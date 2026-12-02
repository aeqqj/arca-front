import { api } from "../../core/api/api.ts";
import { SUBJECT } from "../../core/api/endpoints.ts";
import {
	buildFeedUrl,
	getSearchQuery,
	getSearchSort,
	getSubjectId,
} from "../handlers/searchNavigation.ts";
import { getCourseGlowColor } from "../utils/courseColors.ts";

type Course = { id: number; name: string };

export function sideBar() {
	return /* HTML */ `
		<aside class="course-rail" aria-label="Courses">
			<div class="hidden lg:block">
				<h2 class="sr-only">Courses</h2>
				<nav
					aria-label="Course filter"
					class="flex flex-col gap-1"
					data-course-links
				></nav>
			</div>
			<div class="flex items-center gap-3 lg:hidden">
				<label for="course-filter" class="shrink-0 text-base text-fg3"
					>Course</label
				>
				<select
					id="course-filter"
					class="arca-select min-w-0 flex-1"
					disabled
				>
					<option>All courses</option>
				</select>
			</div>
			<p
				data-course-status
				class="mt-2 text-sm text-fg4"
				role="status"
			></p>
		</aside>
	`;
}

export function bindCourseNavigation(
	root: ParentNode,
	path: "/" | "/search",
	onCourseLoaded: (name: string | undefined) => void,
) {
	const links = root.querySelector<HTMLElement>("[data-course-links]");
	const select = root.querySelector<HTMLSelectElement>("#course-filter");
	const status = root.querySelector<HTMLElement>("[data-course-status]");
	if (!links || !select || !status) return;

	const selected = getSubjectId();
	const query = path === "/search" ? getSearchQuery() : undefined;
	const sort = getSearchSort();
	const courseUrl = (subjectId?: string) =>
		buildFeedUrl(path, { subjectId, query, sort });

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
		select.replaceChildren();
		for (const { id, label } of options) {
			const active = id === (selected ?? "");
			const link = document.createElement("a");
			link.href = courseUrl(id || undefined);
			link.className =
				"rounded-xs border-l-2 border-transparent px-3 py-2 text-[15px] leading-snug text-fg4 transition-colors hover:bg-white/[0.03] hover:text-fg2 aria-[current=page]:border-fg1 aria-[current=page]:bg-white/[0.05] aria-[current=page]:font-medium aria-[current=page]:text-fg1";
			if (active) link.setAttribute("aria-current", "page");
			link.textContent = label;
			links.append(link);
			select.add(new Option(label, id, false, active));
		}
		select.disabled = options.length < 2;

		const activeCourse = options.find((o) => o.id === (selected ?? ""));
		const scrollCanvas =
			root.querySelector<HTMLElement>(".community-scroll");
		if (scrollCanvas) {
			scrollCanvas.style.setProperty(
				"--arca-glow",
				getCourseGlowColor(activeCourse?.id ? activeCourse.label : undefined),
			);
		}
	};

	select.addEventListener("change", () => {
		history.pushState({}, "", courseUrl(select.value || undefined));
		dispatchEvent(new PopStateEvent("popstate"));
	});
	return async () => {
		status.textContent = "Loading courses…";
		try {
			const courses = await api.getCached<Course[]>(SUBJECT.BASE);
			if (!links.isConnected) return;
			render(courses);
			status.textContent = courses.length ? "" : "No courses available.";
			onCourseLoaded(
				courses.find((course) => String(course.id) === selected)?.name,
			);
		} catch {
			if (!links.isConnected) return;
			render([]);
			status.textContent = "Courses are unavailable.";
		}
	};
}
