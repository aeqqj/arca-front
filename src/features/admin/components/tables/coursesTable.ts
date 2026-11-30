import { escapeHtml } from "../../admin-ui.ts";
import { sortHeader } from "./sortHeader.ts";
import { tableEmptyRow } from "./tableEmptyRow.ts";

export interface Course {
	id: number;
	name: string;
	code: string;
	department: string;
	created: string;
}

export interface CourseSortConfig {
	field: string;
	direction: "asc" | "desc";
}

export function coursesTable(courses: Course[], sort: CourseSortConfig) {
	return /* HTML */ `
		<table class="data-table data-table--courses">
			<colgroup>
				<col class="w-[8%]" />
				<col class="w-[32%]" />
				<col class="w-[15%]" />
				<col class="w-[15%]" />
				<col class="w-[20%]" />
				<col class="w-[10%]" />
			</colgroup>
			<thead>
				<tr>
					${sortHeader("ID", "id", sort)}
					${sortHeader("Course", "name", sort)}
					${sortHeader("Code", "code", sort)}
					${sortHeader("Department", "department", sort)}
					${sortHeader("Created", "created", sort)}
					<th class="text-right">Actions</th>
				</tr>
			</thead>
			<tbody>
				${courses.length === 0
					? tableEmptyRow(6, "No courses found")
					: courses
							.map(
								(course) => `
                <tr>
                    <td class="text-fg4 truncate">${escapeHtml(course.id)}</td>
                    <td class="text-fg2 truncate">${escapeHtml(course.name)}</td>
                    <td class="text-fg3 truncate">${escapeHtml(course.code)}</td>
                    <td class="text-fg3 truncate">${escapeHtml(course.department)}</td>
                    <td class="text-fg4 truncate">${escapeHtml(course.created)}</td>
                    <td class="text-right">
                        <button type="button" class="data-table-action" data-manage="${escapeHtml(course.id)}" aria-label="Manage course ${escapeHtml(course.id)}">
                            <i data-lucide="ellipsis" class="w-3 h-3"></i>
                        </button>
                    </td>
                </tr>
            `,
							)
							.join("")}
			</tbody>
		</table>
	`;
}

export function bindCourseTableSort(
	onSort: (field: string) => void,
	root: ParentNode = document,
) {
	root.querySelectorAll("[data-sort] button").forEach((el) => {
		el.addEventListener("click", () => {
			onSort(el.closest("[data-sort]")!.getAttribute("data-sort")!);
		});
	});
}
