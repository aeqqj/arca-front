import avatarPlaceholder from "/dog.png";
import { escapeHtml } from "../../admin-ui.ts";
import { sortHeader } from "./sortHeader.ts";
import { tableEmptyRow } from "./tableEmptyRow.ts";

export interface User {
	id: number;
	first_name: string;
	last_name: string;
	email: string;
	role: string;
	department: string;
	course: string;
	created: string;
}

export interface UserSortConfig {
	field: string;
	direction: "asc" | "desc";
}

export function usersTable(users: User[], sort: UserSortConfig) {
	return /* HTML */ `
		<table class="data-table data-table--users">
			<colgroup>
				<col class="w-[7%]" />
				<col class="w-[19%]" />
				<col class="w-[21%]" />
				<col class="w-[12%]" />
				<col class="w-[10%]" />
				<col class="w-[12%]" />
				<col class="w-[11%]" />
				<col class="w-[8%]" />
			</colgroup>
			<thead>
				<tr>
					${sortHeader("ID", "id", sort)}
					${sortHeader("Name", "name", sort)}
					${sortHeader("Email", "email", sort)}
					${sortHeader("Role", "role", sort)}
					${sortHeader("Department", "department", sort)}
					${sortHeader("Course", "course", sort)}
					${sortHeader("Created", "created", sort)}
					<th class="text-right">Actions</th>
				</tr>
			</thead>
			<tbody>
				${users.length === 0
					? tableEmptyRow(8, "No users found")
					: users
							.map(
								(user) => `
                <tr>
                    <td class="text-fg4 truncate">${escapeHtml(user.id)}</td>
                    <td>
                        <div class="flex items-center gap-2">
                            <img src="${avatarPlaceholder}" alt="" class="w-6 h-6 rounded-xs shrink-0 object-cover" />
                            <span class="truncate text-fg2">${escapeHtml(user.first_name)} ${escapeHtml(user.last_name)}</span>
                        </div>
                    </td>
                    <td class="text-fg3 truncate">${escapeHtml(user.email)}</td>
                    <td class="${user.role.split(", ").includes("ADMIN") ? "text-blue-200" : "text-fg4"} truncate">${escapeHtml(user.role)}</td>
                    <td class="text-fg3 truncate">${escapeHtml(user.department)}</td>
                    <td class="text-fg3 truncate">${escapeHtml(user.course)}</td>
                    <td class="text-fg4 truncate">${escapeHtml(user.created)}</td>
                    <td class="text-right">
                        <button type="button" class="data-table-action" data-manage="${escapeHtml(user.id)}" aria-label="Manage user ${escapeHtml(user.id)}">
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

export function bindUserTableSort(
	onSort: (field: string) => void,
	root: ParentNode = document,
) {
	root.querySelectorAll("[data-sort] button").forEach((el) => {
		el.addEventListener("click", () => {
			onSort(el.closest("[data-sort]")!.getAttribute("data-sort")!);
		});
	});
}
