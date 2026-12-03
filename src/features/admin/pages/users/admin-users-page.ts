import { api } from "../../../../core/api/api.ts";
import { getSessionUser } from "../../../../core/auth/session.ts";
import {
	ADMIN_USERS,
	BANNED_EMAILS,
	requireList,
	type AdminUser,
	type BannedEmail,
} from "../../admin-contracts.ts";
import {
	actionButton,
	buttonClass,
	controlClass,
	distinctOptions,
	errorMessage,
	field,
	fieldValue,
	formatDate,
	inputClass,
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
	bindUserTableSort,
	usersTable,
} from "../../components/tables/usersTable.ts";
import { localTable } from "../../local-table.ts";

const roleLabels = (user: AdminUser) =>
	user.roles.map((role) => role.replace(/^ROLE_/, "")).join(", ");
const fullName = (user: AdminUser) =>
	`${user.first_name ?? ""} ${user.last_name ?? ""}`.trim();

export function AdminUsersPage() {
	const root = mountAdmin(
		"Users",
		`<div class="admin-content-stack flex w-full flex-col gap-6">
			${pageHeader(
				"Users",
				"Manage accounts, roles, department assignments, and banned emails.",
				'<div data-actions class="flex flex-wrap items-center gap-2.5"></div>',
			)}
			<div class="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
				<div class="w-full sm:min-w-52 sm:flex-1">${tableSearchBar({ placeholder: "Search users…" })}</div>
				<div class="grid w-full grid-cols-2 gap-2.5 sm:contents">
					<select class="${controlClass} w-full sm:w-auto" aria-label="Role" data-filter="role"></select>
					<select class="${controlClass} w-full sm:w-auto" aria-label="Department" data-filter="department"></select>
				</div>
			</div>
			${resultsMarkup("Users")}
		</div>`,
	);
	const search = root.querySelector<HTMLInputElement>("input[type=search]")!;
	const role = root.querySelector<HTMLSelectElement>('[data-filter="role"]')!;
	const department = root.querySelector<HTMLSelectElement>(
		'[data-filter="department"]',
	)!;
	setOptions(role, "All roles", []);
	setOptions(department, "All departments", []);
	const { load } = localTable<AdminUser>(root, "users", {
		fetch: async () => requireList<AdminUser>(await api.get(ADMIN_USERS)),
		onData: (users) => {
			setOptions(
				role,
				"All roles",
				distinctOptions(users.flatMap(({ roles }) => roles)).map(
					(role) => ({
						...role,
						label: role.label.replace(/^ROLE_/, ""),
					}),
				),
			);
			setOptions(
				department,
				"All departments",
				distinctOptions(users.map((user) => user.department)),
			);
		},
		filter: (user) =>
			(!role.value || user.roles.includes(role.value)) &&
			(!department.value || user.department === department.value) &&
			[
				user.id,
				fullName(user),
				user.email,
				roleLabels(user),
				user.course,
				user.department,
			]
				.join(" ")
				.toLowerCase()
				.includes(search.value.trim().toLowerCase()),
		sortValue: (user, key) => {
			switch (key) {
				case "name":
					return fullName(user);
				case "role":
					return roleLabels(user);
				case "created":
					return Date.parse(user.created_at ?? "") || 0;
				case "email":
					return user.email;
				case "department":
					return user.department ?? "";
				case "course":
					return user.course ?? "";
				default:
					return user.id;
			}
		},
		template: (users, sort) =>
			usersTable(
				users.map((user) => ({
					id: user.id,
					first_name: user.first_name ?? "",
					last_name: user.last_name ?? "",
					email: user.email,
					role: roleLabels(user) || "—",
					department: user.department || "—",
					course: user.course || "—",
					created: formatDate(user.created_at),
				})),
				sort,
			),
		bind: (table, users, sortBy) => {
			bindUserTableSort(sortBy, table);
			for (const button of table.querySelectorAll<HTMLButtonElement>(
				"[data-manage]",
			)) {
				button.addEventListener("click", () => {
					const user = users.find(
						({ id }) => String(id) === button.dataset.manage,
					);
					if (user) editUser(root, load, user);
				});
			}
		},
	});
	const addUserBtn = actionButton("Add user", () => editUser(root, load));
	addUserBtn.className =
		"inline-flex min-h-10 items-center justify-center rounded-xs bg-fg1 px-4 py-2 text-body-md font-medium text-bg1 transition-colors hover:bg-fg2";
	root.querySelector("[data-actions]")!.append(
		addUserBtn,
		actionButton("Banned emails", () => manageBannedEmails(root)),
	);
	void load();
}

function editUser(
	root: HTMLElement,
	reload: (message: string) => void,
	user?: AdminUser,
) {
	const { body, status, perform } = openDialog(
		root,
		user ? `Manage ${fullName(user) || user.email}` : "Add user",
	);
	const form = document.createElement("form");
	form.className = "flex flex-col gap-3";
	renderMarkup(
		form,
		`${field("First name", "first_name", user?.first_name ?? "")}
		${field("Last name", "last_name", user?.last_name ?? "")}
		${
			user
				? ""
				: `${field("Email", "email", "", { type: "email", required: true })}
			<label class="flex flex-col gap-1.5 text-xs font-medium text-fg3">Password
				<input name="password" type="password" minlength="8" autocomplete="new-password" class="${inputClass}" required aria-describedby="admin-password-hint" />
			</label><p id="admin-password-hint" class="text-xs text-fg4">At least 8 characters, including uppercase and lowercase letters and a number.</p>
			<label class="flex items-center gap-2 text-body-md"><input name="admin" type="checkbox" /> Create as administrator</label>`
		}
		${field("Department", "department", user?.department ?? "")}
		${field("Course", "course", user?.course ?? "", { maxLength: 24 })}
		${field("Bio", "bio", user?.bio ?? "", { maxLength: 50 })}
		<div><button type="submit" class="${buttonClass}">${user ? "Save profile" : "Create user"}</button></div>`,
	);
	body.append(form);
	const userPath = user ? `${ADMIN_USERS}/${user.id}` : "";
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		const data = new FormData(form);
		const profile = {
			first_name: fieldValue(data, "first_name"),
			last_name: fieldValue(data, "last_name"),
			department: fieldValue(data, "department"),
			course: fieldValue(data, "course"),
			bio: fieldValue(data, "bio"),
		};
		if (!profile.first_name && !profile.last_name) {
			showMessage(status, "Enter at least one name.");
			return;
		}
		if (
			(user?.first_name?.trim() && !profile.first_name) ||
			(user?.last_name?.trim() && !profile.last_name)
		) {
			showMessage(
				status,
				"An existing name can be changed, but not cleared.",
			);
			return;
		}
		const admin = data.has("admin");
		if (
			admin &&
			!window.confirm("Create this user with administrator access?")
		)
			return;
		const payload = {
			...profile,
			email: fieldValue(data, "email"),
			password: data.get("password"),
		};
		void perform(
			() =>
				user
					? api.put(`/api/v1/user/${user.id}`, profile)
					: api.post(
							admin
								? "/api/v1/admin/create-admin"
								: "/api/v1/user",
							payload,
						),
			() => reload(user ? "User updated." : "User created."),
		);
	});
	if (!user) return;
	const isSelf = getSessionUser()?.id === user.id;
	const isAdmin = user.roles.includes("ROLE_ADMIN");
	const summary = document.createElement("p");
	summary.className = "text-body-md text-fg4";
	summary.textContent = `${user.email} · Roles: ${roleLabels(user) || "None"}`;
	body.prepend(summary);
	const actions = document.createElement("div");
	actions.className = "flex flex-wrap gap-2 border-t border-border pt-3";
	if (!isSelf && (!isAdmin || user.roles.length > 1)) {
		actions.append(
			actionButton(
				isAdmin ? "Remove admin access" : "Grant admin access",
				() => {
					if (
						!window.confirm(
							`${isAdmin ? "Remove admin access from" : "Grant admin access to"} ${user.email}?`,
						)
					)
						return;
					void perform(
						() =>
							api.put(
								`${userPath}/${isAdmin ? "demote" : "promote"}`,
							),
						() => reload("Admin access updated."),
					);
				},
			),
		);
	}
	if (!isSelf)
		actions.append(
			actionButton("Delete user", () => {
				if (!window.confirm(`Delete the account for ${user.email}?`))
					return;
				void perform(
					() => api.delete(userPath),
					() => reload("User deleted."),
				);
			}),
		);
	body.append(actions);
	const addRole = document.createElement("form");
	addRole.className = "flex flex-wrap items-end gap-2";
	renderMarkup(
		addRole,
		`${field("Add role (e.g. ROLE_MODERATOR)", "role", "", { required: true })}<button type="submit" class="${buttonClass}">Add role</button>`,
	);
	addRole.addEventListener("submit", (event) => {
		event.preventDefault();
		const role = fieldValue(new FormData(addRole), "role").toUpperCase();
		if (!/^ROLE_[A-Z_]+$/.test(role) || role === "ROLE_ADMIN") {
			showMessage(
				status,
				"Enter a role such as ROLE_MODERATOR. Use Grant admin access for ROLE_ADMIN.",
			);
			return;
		}
		void perform(
			() => api.put(`${userPath}/roles/add`, { role }),
			() => reload("Role added."),
		);
	});
	body.append(addRole);
	if (!isSelf && user.roles.length > 1) {
		const remove = document.createElement("div");
		remove.className = "flex flex-wrap gap-2";
		for (const role of user.roles.filter((role) => role !== "ROLE_ADMIN")) {
			remove.append(
				actionButton(`Remove ${role}`, () => {
					if (!window.confirm(`Remove ${role} from ${user.email}?`))
						return;
					void perform(
						() => api.put(`${userPath}/roles/remove`, { role }),
						() => reload("Role removed."),
					);
				}),
			);
		}
		body.append(remove);
	}
}

function manageBannedEmails(root: HTMLElement) {
	const { body, perform } = openDialog(root, "Banned emails");
	const form = document.createElement("form");
	form.className = "flex flex-col gap-3";
	renderMarkup(
		form,
		`<p class="text-body-md text-fg4">Block an email from signing in or registering. This does not delete its account.</p>
		${field("Email", "email", "", { type: "email", required: true })}${field("Reason (optional)", "reason")}
		<div><button type="submit" class="${buttonClass}">Ban email</button></div>`,
	);
	const list = document.createElement("div");
	list.className = "flex flex-col gap-2 border-t border-border pt-3";
	const message = document.createElement("p");
	message.setAttribute("role", "status");
	message.className = "text-body-md text-fg4";
	body.append(form, message, list);
	const submit = form.querySelector<HTMLButtonElement>(
		'button[type="submit"]',
	)!;

	async function load(success = "") {
		submit.disabled = true;
		list.replaceChildren();
		showMessage(
			message,
			`${success ? `${success} ` : ""}Loading banned emails…`,
		);
		try {
			const bans = requireList<BannedEmail>(await api.get(BANNED_EMAILS));
			if (!body.isConnected) return;
			showMessage(
				message,
				[success, bans.length ? "" : "No banned emails."]
					.filter(Boolean)
					.join(" "),
			);
			for (const ban of bans) {
				const row = document.createElement("div");
				row.className =
					"flex flex-wrap items-center justify-between gap-2 text-body-md";
				const label = document.createElement("span");
				label.className = "break-all";
				label.textContent = [
					ban.email,
					ban.reason,
					formatDate(ban.created_at),
				]
					.filter(Boolean)
					.join(" · ");
				row.append(
					label,
					actionButton("Unban", () => {
						if (!window.confirm(`Unban ${ban.email}?`)) return;
						void perform(
							() =>
								api.delete(
									`${BANNED_EMAILS}/${encodeURIComponent(ban.email)}`,
								),
							() => void load("Email unbanned."),
							false,
						);
					}),
				);
				list.append(row);
			}
		} catch (error) {
			showMessage(
				message,
				`${success ? `${success} ` : ""}Could not load banned emails: ${errorMessage(error)}`,
				() => void load(success),
			);
		} finally {
			submit.disabled = false;
		}
	}
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		const data = new FormData(form);
		const email = fieldValue(data, "email");
		if (submit.disabled || !window.confirm(`Ban ${email}?`)) return;
		void perform(
			() =>
				api.post(BANNED_EMAILS, {
					email,
					reason: fieldValue(data, "reason") || undefined,
				}),
			() => {
				form.reset();
				void load("Email banned.");
			},
			false,
		);
	});
	void load();
}
