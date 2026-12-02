import { showToast } from "../../../../shared/components/toast.ts";
import { statCard } from "../../components/dashboard/statCard.ts";

import { api } from "../../../../core/api/api.ts";
import { normalizePosts } from "../../../../core/api/normalizers.ts";
import { POSTS, requireList } from "../../admin-contracts.ts";
import {
	actionButton as retryButton,
	buttonClass,
	errorMessage,
	mountAdmin,
	pageHeader,
} from "../../admin-ui.ts";
import { initIcons } from "../../../../shared/icons.ts";
import { getCourseColorClass } from "../../../../shared/utils/courseColors.ts";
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
	const dashboard = mountAdmin(
		"Dashboard",
		/* HTML */ `
			<div class="admin-content-stack flex w-full flex-col gap-6">
				${pageHeader(
					"Overview",
					"Moderation queue, course content mix, and recent admin activity.",
					`<button
						type="button"
						id="dashboard-refresh"
						class="${buttonClass} gap-2"
					>
						<i data-lucide="refresh-cw" class="size-4 text-fg4" aria-hidden="true"></i>
						Refresh
					</button>
					<a
						href="/admin/pending-posts"
						class="inline-flex min-h-10 items-center gap-2 rounded-xs bg-fg1 px-4 text-body-md font-medium text-bg1 transition-colors hover:bg-fg2"
					>
						Review queue
						<i data-lucide="arrow-right" class="size-4" aria-hidden="true"></i>
					</a>`,
				)}

				<section
					class="dashboard-stats-grid"
					aria-label="Dashboard statistics"
				>
					${statCard("users")}
					${statCard("posts")}
					${statCard("pending")}
				</section>

				<div class="dashboard-insights-grid">
					<section class="dashboard-panel lg:col-span-5">
						<header class="dashboard-panel-header justify-between gap-2">
							<h3 class="dashboard-panel-title">Post tags</h3>
							<span
								id="tag-total"
								class="text-xs tabular-nums text-fg4"
							></span>
						</header>
						<div class="dashboard-panel-body">
							<div id="tag-distribution" class="flex flex-col gap-4">
								<p class="text-body-md text-fg4">Loading…</p>
							</div>
						</div>
					</section>

					<section class="dashboard-panel lg:col-span-7">
						<header class="dashboard-panel-header justify-between gap-2">
							<h3 class="dashboard-panel-title">Recent activity</h3>
							<span class="text-xs text-fg4">Latest 5 events</span>
						</header>
						<div class="dashboard-panel-body dashboard-panel-body--activity">
							<div
								id="recent-activity"
								class="flex flex-col"
								role="status"
							>
								<p class="p-5 text-body-md text-fg4">Loading…</p>
							</div>
						</div>
					</section>
				</div>

				<section class="dashboard-panel">
					<header class="dashboard-panel-header justify-between gap-2">
						<div class="flex items-center gap-2.5">
							<h3 class="dashboard-panel-title">Pending posts</h3>
							<span
								id="pending-queue-badge"
								class="rounded-xs border border-border bg-bg3 px-2 py-0.5 text-xs font-medium tabular-nums text-fg2"
								hidden
							></span>
						</div>
						<a
							class="inline-flex items-center gap-1.5 text-body-md font-medium text-fg-link hover:underline"
							href="/admin/pending-posts"
						>
							Open full queue
							<i data-lucide="arrow-right" class="size-4" aria-hidden="true"></i>
						</a>
					</header>
					<div class="overflow-x-auto">
						<table class="dashboard-table">
							<thead>
								<tr>
									<th>Title</th>
									<th>Author</th>
									<th class="hidden md:table-cell">Department</th>
									<th class="hidden sm:table-cell">Tag</th>
									<th class="hidden sm:table-cell">Submitted</th>
									<th class="text-right">Actions</th>
								</tr>
							</thead>
							<tbody id="pending-table-body">
								<tr>
									<td colspan="6" class="py-10 text-center text-body-md text-fg4">
										Loading pending posts…
									</td>
								</tr>
							</tbody>
						</table>
					</div>
				</section>
			</div>
		`,
	);
	const refreshAll = () => {
		void loadStats(dashboard);
		void loadTagDistribution(dashboard);
		void loadPendingPosts(dashboard);
		void loadActivity(
			dashboard.querySelector<HTMLElement>("#recent-activity")!,
		);
	};
	dashboard
		.querySelector("#dashboard-refresh")
		?.addEventListener("click", refreshAll);
	refreshAll();
}

function setStatValue(
	node: HTMLElement,
	value: string,
	muted = false,
) {
	node.textContent = value;
	node.className = muted
		? "text-xl font-medium leading-none tracking-tight text-fg4"
		: "text-4xl font-semibold leading-none tracking-tight tabular-nums text-fg1";
}

async function loadStats(root: HTMLElement) {
	const userStat = root.querySelector<HTMLElement>("#stat-users")!;
	const postStat = root.querySelector<HTMLElement>("#stat-posts")!;
	const pendingStat = root.querySelector<HTMLElement>("#stat-pending")!;
	for (const stat of [userStat, postStat, pendingStat]) {
		setStatValue(stat, "—", true);
	}
	try {
		const dashboard =
			await api.get<AdminDashboardResponse>(DASHBOARD_ENDPOINT);
		const users = formatCount(dashboard.users?.active);
		const posts = formatCount(dashboard.posts?.active);
		const pending = formatCount(dashboard.moderation?.pending);
		setStatValue(userStat, users ?? "Unavailable", users === null);
		setStatValue(postStat, posts ?? "Unavailable", posts === null);
		setStatValue(pendingStat, pending ?? "Unavailable", pending === null);
	} catch {
		setStatValue(userStat, "Unavailable", true);
		setStatValue(postStat, "Unavailable", true);
		setStatValue(pendingStat, "Unavailable", true);
	}
}

function formatCount(value: number | undefined): string | null {
	return typeof value === "number" && Number.isFinite(value)
		? value.toLocaleString("en-US")
		: null;
}

async function loadTagDistribution(root: HTMLElement) {
	const container = root.querySelector<HTMLElement>("#tag-distribution")!;
	const totalLabel = root.querySelector<HTMLElement>("#tag-total");
	renderPanelState(container, "Loading tags…");
	if (totalLabel) totalLabel.textContent = "";
	try {
		const posts = normalizePosts(requireList(await api.get(POSTS)));

		const tagMap = new Map<string, number>();
		for (const post of posts) {
			const tag = post.postTag?.trim() || "Uncategorized";
			tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
		}

		const tags = Array.from(tagMap.entries())
			.map(([tag, count]) => ({ tag, count }))
			.sort((a, b) => b.count - a.count)
			.slice(0, 6);

		if (totalLabel) {
			totalLabel.textContent = `${posts.length} ${posts.length === 1 ? "post" : "posts"}`;
		}
		renderTagDistribution(container, tags, posts.length);
	} catch (error) {
		renderPanelState(
			container,
			`Could not load tags: ${errorMessage(error)}`,
			() => void loadTagDistribution(root),
		);
	}
}

function renderTagDistribution(
	container: HTMLElement,
	tags: { tag: string; count: number }[],
	totalPosts: number,
) {
	if (tags.length === 0) {
		renderPanelState(container, "No published posts yet.");
		return;
	}

	const maxCount = Math.max(...tags.map((tag) => tag.count));
	container.replaceChildren(
		...tags.map(({ tag, count }, index) => {
			const row = document.createElement("div");
			row.className = "flex flex-col gap-1.5";

			const meta = document.createElement("div");
			meta.className = "flex items-center justify-between gap-2 text-body-md";

			const label = document.createElement("span");
			label.className = "truncate font-medium text-fg2";
			label.textContent = tag;

			const pct = totalPosts > 0 ? Math.round((count / totalPosts) * 100) : 0;
			const stats = document.createElement("span");
			stats.className = "shrink-0 text-xs tabular-nums text-fg4";
			stats.textContent = `${count} (${pct}%)`;

			meta.append(label, stats);

			const track = document.createElement("div");
			track.className = "h-2 w-full overflow-hidden rounded-full bg-bg4";
			const fill = document.createElement("div");
			fill.className =
				index === 0
					? "h-full rounded-full bg-fg-link/80 transition-all"
					: "h-full rounded-full bg-fg4/70 transition-all";
			fill.style.width = `${Math.max(6, Math.round((count / maxCount) * 100))}%`;
			track.append(fill);

			row.append(meta, track);
			return row;
		}),
	);
}

function formatAuditAction(action: string): string {
	const cleaned = action.replaceAll("_", " ").trim().toLowerCase();
	return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : "Activity";
}

async function loadActivity(container: HTMLElement) {
	renderPanelState(container, "Loading activity…", undefined, true);
	try {
		const response = await api.get<{ content: unknown }>(
			"/api/v1/admin/audit-events?size=5",
		);
		const events = requireList<AuditEvent>(response.content);
		if (!events.length) {
			renderPanelState(container, "No recent activity yet.", undefined, true);
			return;
		}
		container.replaceChildren(
			...events.map((event) => {
				const item = document.createElement("div");
				item.className =
					"flex items-center justify-between gap-4 border-b border-border px-5 py-3.5 last:border-b-0 hover:bg-bg3/40 transition-colors";

				const left = document.createElement("div");
				left.className = "flex min-w-0 items-center gap-3";

				const isFailure = /fail|error|deny|reject/i.test(event.outcome);
				const dot = document.createElement("span");
				dot.className = `size-2 shrink-0 rounded-full ${isFailure ? "bg-bad" : "bg-good"}`;
				dot.setAttribute("aria-hidden", "true");

				const copy = document.createElement("div");
				copy.className = "min-w-0";

				const title = document.createElement("p");
				title.className = "truncate text-sm font-medium text-fg2";
				const target =
					event.target_id == null ? "" : ` #${event.target_id}`;
				title.textContent = `${formatAuditAction(event.action)} · ${event.target_type}${target}`;

				const sub = document.createElement("p");
				sub.className = "text-xs text-fg5";
				sub.textContent = event.outcome;

				copy.append(title, sub);
				left.append(dot, copy);

				const time = document.createElement("span");
				time.className = "shrink-0 text-xs tabular-nums text-fg4";
				time.textContent = formatDate(event.occurred_at);

				item.append(left, time);
				return item;
			}),
		);
	} catch (error) {
		renderPanelState(
			container,
			`Could not load activity: ${errorMessage(error)}`,
			() => void loadActivity(container),
			true,
		);
	}
}

async function loadPendingPosts(root: HTMLElement) {
	const tbody = root.querySelector<HTMLTableSectionElement>(
		"#pending-table-body",
	)!;
	const badge = root.querySelector<HTMLElement>("#pending-queue-badge");
	renderTableMessage(tbody, "Loading pending posts…");
	try {
		const posts = normalizePosts(
			requireList(await api.get(`${POSTS}/pending`)),
		);
		if (!root.isConnected) return;
		if (badge) {
			badge.textContent = String(posts.length);
			badge.hidden = false;
		}
		renderPendingPosts(root, tbody, posts.slice(0, 10));
	} catch (error) {
		if (badge) badge.hidden = true;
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
		renderTableMessage(tbody, "All caught up — no posts awaiting moderation.");
		return;
	}

	tbody.replaceChildren(
		...posts.map((post) => {
			const row = document.createElement("tr");
			row.append(
				textCell(
					post.title ?? "Untitled",
					"font-medium text-fg1 max-w-[16rem] sm:max-w-[22rem]",
				),
				textCell(
					`${post.firstName ?? ""} ${post.lastName ?? ""}`.trim() ||
						"Unknown author",
					"text-fg3",
				),
				textCell(
					post.departmentName ?? "—",
					"hidden md:table-cell text-fg4",
				),
				textCell(
					post.postTag || "—",
					"hidden sm:table-cell",
					(() => {
						const bg = post.postTag
							? getCourseColorClass(post.postTag)
							: null;
						return bg
							? `inline-block max-w-full truncate rounded-xs ${bg} px-2.5 py-0.5 text-xs font-medium text-bg1`
							: "dashboard-tag-badge";
					})(),
				),
				textCell(
					formatDate(post.createdAt),
					"hidden sm:table-cell text-fg4 whitespace-nowrap tabular-nums",
					"block truncate",
				),
				actionCell(root, post),
			);
			return row;
		}),
	);

	initIcons(tbody);
}

function renderPanelState(
	container: HTMLElement,
	message: string,
	retry?: () => void,
	padded = false,
) {
	const wrapper = document.createElement("div");
	wrapper.className = `flex flex-wrap items-center justify-between gap-3 text-sm text-fg4 ${padded ? "p-4" : ""}`;
	const text = document.createElement("p");
	text.className = "min-w-0 [overflow-wrap:anywhere]";
	text.textContent = message;
	wrapper.append(text);
	if (retry) {
		wrapper.append(retryButton("Retry", retry));
	}
	container.replaceChildren(wrapper);
}

function renderTableMessage(
	tbody: HTMLTableSectionElement,
	message: string,
	retry?: () => void,
) {
	const row = document.createElement("tr");
	const cell = document.createElement("td");
	cell.colSpan = 6;
	cell.className = "px-4 py-8 text-center text-sm text-fg4";
	cell.textContent = message;
	if (retry) {
		const btn = retryButton("Retry", retry);
		btn.classList.add("ml-3");
		cell.append(btn);
	}
	row.append(cell);
	tbody.replaceChildren(row);
}

function textCell(
	value: string,
	cellClass: string,
	valueClass = "block truncate",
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
	cell.className = "text-right";
	const actions = document.createElement("div");
	actions.className = "flex justify-end gap-2";

	const run = (approved: boolean) =>
		moderate(root, post, approved, (message) => {
			showToast(message);
			void loadPendingPosts(root);
			void loadStats(root);
			void loadTagDistribution(root);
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
	iconElement.className = "size-4";
	iconElement.setAttribute("aria-hidden", "true");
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
