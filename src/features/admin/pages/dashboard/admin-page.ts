import { initIcons } from "../../../../shared/icons.ts";
import { showToast } from "../../../../shared/components/toast.ts";
import { adminHeader } from "../../components/layout/adminHeader.ts";
import { adminSideBar } from "../../components/layout/adminSideBar.ts";
import { statCard } from "../../components/dashboard/statCard.ts";

import { api } from "../../../../core/api/api.ts";
import { normalizePosts } from "../../../../core/api/normalizers.ts";
import { POSTS, requireList } from "../../admin-contracts.ts";
import {
	actionButton as retryButton,
	errorMessage,
	showMessage,
} from "../../admin-ui.ts";
import type { AdminPost } from "../../components/tables/postsTable.ts";
import { moderate } from "../posts/posts-screen.ts";

type AuditEvent = {
	action: string;
	outcome: string;
	occurred_at: string;
	target_type: string;
	target_id: number | null;
};

type AdminDashboardResponse = {
	users?: { active?: number };
	posts?: { active?: number };
	moderation?: { pending?: number };
};

const DASHBOARD_ENDPOINT = "/api/v1/admin/dashboard";

export function AdminPage() {
	const app = document.querySelector<HTMLDivElement>("#app")!;
	app.replaceChildren();
	app.append(
		document.createRange().createContextualFragment(`
        <div class="dashboard-layout h-full flex">
            ${adminSideBar()}
            <div class="dashboard-main-column flex flex-col flex-1 min-w-0 min-h-0">
                ${adminHeader("Dashboard")}
                <main class="dashboard-content">
                        <section class="dashboard-stats-grid" aria-label="Dashboard statistics">
                            ${statCard("users")}
                            ${statCard("posts")}
                            ${statCard("pending")}
                        </section>

                        <div class="dashboard-insights-grid">
                            <section class="dashboard-panel">
                                <header class="dashboard-panel-header">
                                    <h2 class="dashboard-panel-title">Post Tags Distribution</h2>
                                </header>
                                <div class="dashboard-panel-body dashboard-panel-body--tags">
                                    <div id="tag-distribution" class="flex flex-col gap-5">
                                        <p class="text-fg5 text-body-sm">Loading...</p>
                                    </div>
                                </div>
                            </section>

                            <section class="dashboard-panel">
                                <header class="dashboard-panel-header">
                                    <h2 class="dashboard-panel-title">Recent Activity</h2>
                                </header>
                                <div class="dashboard-panel-body dashboard-panel-body--activity">
                                    <div id="recent-activity" class="h-full overflow-y-auto" role="status">
                                        <p class="text-fg5 text-body-sm">Loading…</p>
                                    </div>
                                </div>
                            </section>
                        </div>

                        <section class="dashboard-panel dashboard-pending-panel">
                            <header class="dashboard-panel-header justify-between gap-2">
                                <h2 class="dashboard-panel-title">Pending Posts</h2>
                                <a class="text-fg-link underline text-body-sm" href="/admin/pending-posts">Open queue</a>
                            </header>
                            <table class="dashboard-table">
                                <colgroup>
                                    <col class="dashboard-column-title" />
                                    <col class="dashboard-column-author" />
                                    <col class="dashboard-column-department" />
                                    <col class="dashboard-column-tag" />
                                    <col class="dashboard-column-date" />
                                    <col class="dashboard-column-actions" />
                                </colgroup>
                                <thead>
                                    <tr>
                                        <th>Title</th>
                                        <th>Author</th>
                                        <th>Department</th>
                                        <th>Tag</th>
                                        <th>Date</th>
                                        <th class="text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody id="pending-table-body">
                                    <tr>
                                        <td colspan="6" class="text-center py-4 text-fg5">Loading...</td>
                                    </tr>
                                </tbody>
                            </table>
                        </section>
                    </main>
            </div>
        </div>
    `),
	);
	initIcons();
	const dashboard = app.querySelector<HTMLElement>("main")!;
	void loadStats(dashboard);
	void loadTagDistribution(
		dashboard.querySelector<HTMLElement>("#tag-distribution")!,
	);
	void loadPendingPosts(dashboard);
	void loadActivity(
		dashboard.querySelector<HTMLElement>("#recent-activity")!,
	);
}

async function loadStats(root: HTMLElement) {
	const userStat = root.querySelector<HTMLElement>("#stat-users")!;
	const postStat = root.querySelector<HTMLElement>("#stat-posts")!;
	const pendingStat = root.querySelector<HTMLElement>("#stat-pending")!;
	for (const stat of [userStat, postStat, pendingStat])
		stat.textContent = "Loading…";
	try {
		const dashboard =
			await api.get<AdminDashboardResponse>(DASHBOARD_ENDPOINT);
		userStat.textContent = formatCount(dashboard.users?.active);
		postStat.textContent = formatCount(dashboard.posts?.active);
		pendingStat.textContent = formatCount(dashboard.moderation?.pending);
	} catch {
		showMessage(userStat, "Unavailable", () => void loadStats(root));
		postStat.textContent = "Unavailable";
		pendingStat.textContent = "Unavailable";
	}
}

function formatCount(value: number | undefined): string {
	return typeof value === "number" && Number.isFinite(value)
		? String(value)
		: "Unavailable";
}

async function loadTagDistribution(container: HTMLElement) {
	showMessage(container, "Loading…");
	try {
		const posts = normalizePosts(requireList(await api.get(POSTS)));

		const tagMap = new Map<string, number>();
		for (const post of posts) {
			const tag = post.postTag?.trim() || "Uncategorized";
			tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
		}

		const tags = Array.from(tagMap.entries())
			.map(([tag, count]) => ({ tag, count }))
			.sort((a, b) => b.count - a.count);

		renderTagDistribution(container, tags);
	} catch (error) {
		showMessage(
			container,
			`Could not load tags: ${errorMessage(error)}`,
			() => void loadTagDistribution(container),
		);
	}
}

function renderTagDistribution(
	container: HTMLElement,
	tags: { tag: string; count: number }[],
) {
	if (tags.length === 0) {
		renderMessage(container, "No posts yet.");
		return;
	}

	const maxCount = Math.max(...tags.map((tag) => tag.count));
	container.replaceChildren(
		...tags.map(({ tag, count }) => {
			const row = document.createElement("div");
			row.className = "dashboard-tag-row";

			const label = document.createElement("span");
			label.className = "dashboard-tag-label";
			label.textContent = tag;

			const track = document.createElement("div");
			track.className = "dashboard-tag-track";
			const fill = document.createElement("div");
			fill.className = "dashboard-tag-fill";
			fill.style.width = `${Math.round((count / maxCount) * 100)}%`;
			track.append(fill);

			const total = document.createElement("span");
			total.className = "dashboard-tag-count";
			total.textContent = String(count);
			row.append(label, track, total);
			return row;
		}),
	);
}

async function loadActivity(container: HTMLElement) {
	showMessage(container, "Loading activity…");
	try {
		const response = await api.get<{ content: unknown }>(
			"/api/v1/admin/audit-events?size=5",
		);
		const events = requireList<AuditEvent>(response.content);
		if (!events.length) {
			showMessage(container, "No recent activity.");
			return;
		}
		container.replaceChildren(
			...events.map((event) => {
				const row = document.createElement("p");
				row.className =
					"text-fg3 text-body-sm [overflow-wrap:anywhere]";
				const target =
					event.target_id == null ? "" : ` #${event.target_id}`;
				row.textContent = `${event.action.replaceAll("_", " ")} · ${event.target_type}${target} · ${event.outcome} · ${formatDate(event.occurred_at)}`;
				return row;
			}),
		);
	} catch (error) {
		showMessage(
			container,
			`Could not load activity: ${errorMessage(error)}`,
			() => void loadActivity(container),
		);
	}
}

async function loadPendingPosts(root: HTMLElement) {
	const tbody = root.querySelector<HTMLTableSectionElement>(
		"#pending-table-body",
	)!;
	renderTableMessage(tbody, "Loading pending posts…");
	try {
		const posts = normalizePosts(
			requireList(await api.get(`${POSTS}/pending`)),
		);
		if (root.isConnected)
			renderPendingPosts(root, tbody, posts.slice(0, 10));
	} catch (error) {
		renderTableMessage(
			tbody,
			`Could not load pending posts: ${errorMessage(error)}`,
			() => void loadPendingPosts(root),
		);
	}
}

function renderPendingPosts(
	root: HTMLElement,
	tbody: HTMLTableSectionElement,
	posts: AdminPost[],
) {
	if (posts.length === 0) {
		renderTableMessage(tbody, "No pending posts.");
		return;
	}

	tbody.replaceChildren(
		...posts.map((post) => {
			const row = document.createElement("tr");
			row.append(
				textCell(post.title ?? "Untitled", "text-fg2"),
				textCell(
					`${post.firstName ?? ""} ${post.lastName ?? ""}`.trim() ||
						"Unknown author",
					"text-fg3",
				),
				textCell(post.departmentName ?? "—", "text-fg3"),
				textCell(
					post.postTag || "—",
					"text-fg3",
					"dashboard-tag-badge",
				),
				textCell(
					formatDate(post.createdAt),
					"text-fg3",
					"dashboard-cell-text whitespace-nowrap",
				),
				actionCell(root, post),
			);
			return row;
		}),
	);

	initIcons(tbody);
}

function renderMessage(container: HTMLElement, message: string) {
	const paragraph = document.createElement("p");
	paragraph.className = "text-fg5 text-body-sm";
	paragraph.textContent = message;
	container.replaceChildren(paragraph);
}

function renderTableMessage(
	tbody: HTMLTableSectionElement,
	message: string,
	retry?: () => void,
) {
	const row = document.createElement("tr");
	const cell = document.createElement("td");
	cell.colSpan = 6;
	cell.className = "text-center py-4 text-fg5";
	cell.textContent = message;
	if (retry) cell.append(" ", retryButton("Retry", retry));
	row.append(cell);
	tbody.replaceChildren(row);
}

function textCell(
	value: string,
	cellClass: string,
	valueClass = "dashboard-cell-text",
) {
	const cell = document.createElement("td");
	cell.className = cellClass;
	const text = document.createElement("span");
	text.className = valueClass;
	text.textContent = value;
	cell.append(text);
	return cell;
}

function actionCell(root: HTMLElement, post: AdminPost) {
	const cell = document.createElement("td");
	cell.className = "text-fg3 text-right";
	const actions = document.createElement("div");
	actions.className = "flex gap-2 justify-end";

	const run = (approved: boolean) =>
		moderate(root, post, approved, (message) => {
			showToast(message);
			void loadPendingPosts(root);
			void loadStats(root);
			void loadTagDistribution(
				root.querySelector<HTMLElement>("#tag-distribution")!,
			);
			void loadActivity(
				root.querySelector<HTMLElement>("#recent-activity")!,
			);
		});
	const reject = actionButton("reject", "x", "Reject post", () => run(false));
	const approve = actionButton("approve", "check", "Approve post", () =>
		run(true),
	);
	actions.append(reject, approve);
	cell.append(actions);
	return cell;
}

function actionButton(
	action: "approve" | "reject",
	icon: string,
	label: string,
	onClick: () => void,
) {
	const button = document.createElement("button");
	button.className = `dashboard-${action}-button`;
	button.type = "button";
	button.addEventListener("click", onClick);
	button.title = label;
	button.setAttribute("aria-label", label);
	const iconElement = document.createElement("i");
	iconElement.dataset.lucide = icon;
	iconElement.className = "w-4 h-4";
	button.append(iconElement);
	return button;
}

function formatDate(dateStr: string | undefined): string {
	if (!dateStr) return "—";
	const date = new Date(dateStr);
	if (Number.isNaN(date.getTime())) return "—";

	const diffMs = Date.now() - date.getTime();
	const diffMin = Math.floor(diffMs / 60000);
	const diffHr = Math.floor(diffMin / 60);
	const diffDay = Math.floor(diffHr / 24);

	if (diffMin < 1) return "just now";
	if (diffMin < 60) return `${diffMin}m ago`;
	if (diffHr < 24) return `${diffHr}h ago`;
	if (diffDay < 7) return `${diffDay}d ago`;
	return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
