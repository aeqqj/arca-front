import { api } from "../../../../core/api/api.ts";
import {
	DEPARTMENTS,
	SUBJECTS,
	requireList,
	subjectPayload,
	type Department,
	type Subject,
} from "../../admin-contracts.ts";
import {
	actionButton,
	buttonClass,
	controlClass,
	escapeHtml,
	field,
	fieldValue,
	formatDate,
	mountAdmin,
	openDialog,
	pageHeader,
	renderMarkup,
	resultsMarkup,
	setOptions,
	showMessage,
} from "../../admin-ui.ts";
import { tableSearchBar } from "../../components/controls/tableSearchBar.ts";
import {
	bindCourseTableSort,
	coursesTable,
} from "../../components/tables/coursesTable.ts";
import { localTable } from "../../local-table.ts";

const departmentNames = (subject: Subject) =>
	subject.departments.map(({ name }) => name).join(", ");

export function AdminCoursesPage() {
	const root = mountAdmin(
		"Courses",
		`<div class="admin-content-stack flex w-full flex-col gap-6">
			${pageHeader(
				"Courses",
				"Manage course codes, aliases, and department mappings.",
				`<button type="button" class="${buttonClass}" data-add disabled>Add course</button>`,
			)}
			<div class="flex flex-wrap items-center gap-3">
				<div class="flex-1 min-w-48">${tableSearchBar({ placeholder: "Search courses…" })}</div>
				<select class="${controlClass}" aria-label="Department" data-filter></select>
			</div>
			${resultsMarkup("Courses")}
		</div>`,
	);
	const search = root.querySelector<HTMLInputElement>("input[type=search]")!;
	const departmentFilter = root.querySelector<HTMLSelectElement>("select")!;
	const addButton = root.querySelector<HTMLButtonElement>("[data-add]")!;
	setOptions(departmentFilter, "All departments", []);
	let departments: Department[] = [];
	const { load } = localTable<Subject>(root, "courses", {
		fetch: async () => {
			addButton.disabled = true;
			const [subjectData, departmentData] = await Promise.all([
				api.get<unknown>(SUBJECTS),
				api.get<unknown>(DEPARTMENTS),
			]);
			departments = requireList<Department>(departmentData).sort((a, b) =>
				a.name.localeCompare(b.name),
			);
			return requireList<Subject>(subjectData);
		},
		onData: () => {
			setOptions(
				departmentFilter,
				"All departments",
				departments.map(({ id, name, school_name }) => ({
					value: String(id),
					label: school_name ? `${name} · ${school_name}` : name,
				})),
			);
			addButton.disabled = false;
		},
		filter: (subject) =>
			(!departmentFilter.value ||
				subject.departments.some(
					({ id }) => String(id) === departmentFilter.value,
				)) &&
			[
				subject.id,
				subject.name,
				subject.code,
				departmentNames(subject),
				...(subject.aliases ?? []),
			]
				.join(" ")
				.toLowerCase()
				.includes(search.value.trim().toLowerCase()),
		sortValue: (subject, key) => {
			switch (key) {
				case "name":
					return subject.name;
				case "code":
					return subject.code;
				case "department":
					return departmentNames(subject);
				case "created":
					return Date.parse(subject.created_at ?? "") || 0;
				default:
					return subject.id;
			}
		},
		template: (subjects, sort) =>
			coursesTable(
				subjects.map((subject) => ({
					id: subject.id,
					name: subject.name,
					code: subject.code,
					department: departmentNames(subject) || "—",
					created: formatDate(subject.created_at),
				})),
				sort,
			),
		bind: (table, subjects, sortBy) => {
			bindCourseTableSort(sortBy, table);
			for (const button of table.querySelectorAll<HTMLButtonElement>(
				"[data-manage]",
			)) {
				button.addEventListener("click", () => {
					const subject = subjects.find(
						({ id }) => String(id) === button.dataset.manage,
					);
					if (subject) manageCourse(root, departments, load, subject);
				});
			}
		},
	});
	addButton.addEventListener("click", () =>
		manageCourse(root, departments, load),
	);
	void load();
}

function manageCourse(
	root: HTMLElement,
	departments: Department[],
	reload: (success: string) => void,
	subject?: Subject,
) {
	const { body, status, perform } = openDialog(
		root,
		subject ? `Edit ${subject.name}` : "Add course",
	);
	const selected = new Set(subject?.departments.map(({ id }) => id));
	const form = document.createElement("form");
	form.className = "flex flex-col gap-3";
	renderMarkup(
		form,
		`${field("Course name", "name", subject?.name, { required: true })}
		${field("Course code", "code", subject?.code, { required: true })}
		<label class="flex flex-col gap-1 text-body-md">Aliases (one per line)
			<textarea class="${controlClass}" name="aliases" rows="3">${escapeHtml(subject?.aliases?.join("\n"))}</textarea>
		</label>
		<fieldset class="rounded-xs border border-border p-3"><legend class="px-1 text-body-md">Departments</legend>
			<div class="flex max-h-44 flex-col gap-2 overflow-auto">
			${departments.length ? departments.map(({ id, name, school_name }) => `<label class="flex items-center gap-2 text-body-md"><input type="checkbox" name="department" value="${escapeHtml(id)}" ${selected.has(id) ? "checked" : ""} />${escapeHtml(school_name ? `${name} · ${school_name}` : name)}</label>`).join("") : '<p class="text-body-md text-fg4">No departments available.</p>'}
			</div>
		</fieldset>
		<div class="flex flex-wrap gap-2"><button type="submit" class="${buttonClass}">${subject ? "Save changes" : "Add course"}</button></div>`,
	);
	body.append(form);
	if (subject) {
		form.lastElementChild!.append(
			actionButton("Delete course", () => {
				if (
					!window.confirm(
						`Delete ${subject.name}? This cannot be undone.`,
					)
				)
					return;
				void perform(
					() => api.delete(`${SUBJECTS}/${subject.id}`),
					() => reload("Course deleted."),
				);
			}),
		);
	}
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		const data = new FormData(form);
		const name = fieldValue(data, "name");
		const code = fieldValue(data, "code");
		if (!name || !code) {
			showMessage(status, "Enter a course name and code.");
			return;
		}
		const payload = subjectPayload(
			name,
			code,
			fieldValue(data, "aliases"),
			data.getAll("department").map(Number),
		);
		void perform(
			() =>
				subject
					? api.put(`${SUBJECTS}/${subject.id}`, payload)
					: api.post(SUBJECTS, payload),
			() => reload(subject ? "Course updated." : "Course added."),
		);
	});
}
