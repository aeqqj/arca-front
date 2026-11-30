import { api, ApiError } from "../../core/api/api.ts";
import { USER } from "../../core/api/endpoints.ts";
import { getCurrentUser, type SessionUser } from "../../core/auth/session.ts";
import { header } from "../../shared/components/header.ts";
import { initIcons } from "../../shared/icons.ts";
import { announcements } from "./components/announcements.ts";
import { mountProfileEditor } from "./components/profile-editor.ts";
import {
	loadProfilePosts,
	loadSavedPosts,
} from "./components/profile-posts.ts";
import { renderProfileTemplate } from "./components/profile-template.ts";
import {
	profile,
	profileButtonStyle,
	updateProfileSummary,
} from "./components/profile.ts";
import { trending } from "./components/trending.ts";
import { isProfileId, type ProfileStats } from "./profile-data.ts";

export function ProfilePage() {
	const app = document.querySelector<HTMLDivElement>("#app")!;
	renderProfileTemplate(
		app,
		/* HTML */ `
			<div class="flex h-full flex-col">
				${header()}
				<div class="community-scroll text-fg1">
					<div class="feed-layout">
						<main
							class="flex w-full min-w-0 max-w-2xl flex-col gap-4"
							data-profile-page
						></main>
						<div class="feed-rail">
							${announcements()} ${trending()}
						</div>
					</div>
				</div>
			</div>
		`,
	);
	initIcons();
	const host = app.querySelector<HTMLElement>("[data-profile-page]")!;
	const params = new URLSearchParams(window.location.search);
	const requested = params.get("id");
	const id = requested === null ? null : Number(requested);
	if (requested !== null && (!/^\d+$/.test(requested) || !isProfileId(id))) {
		host.append(status("This profile address is invalid."));
		return;
	}
	void loadProfile();

	async function loadProfile(force = false) {
		host.replaceChildren(status("Loading profile…"));
		try {
			const current = await getCurrentUser(force);
			if (!host.isConnected) return;
			if (!current && id === null) {
				const link = document.createElement("a");
				link.href = "/auth/signin";
				link.className = "w-fit text-body-md text-fg-link underline";
				link.textContent = "Sign in";
				host.replaceChildren(
					status("Sign in to view your profile."),
					link,
				);
				return;
			}
			const own = current !== null && (id === null || current.id === id);
			const user = own
				? current
				: await api.get<SessionUser>(USER.BY_ID(String(id)));
			if (!host.isConnected) return;
			if (!user || !isProfileId(user.id))
				throw new Error("Invalid profile response.");
			render(user, own);
		} catch (error) {
			if (!host.isConnected) return;
			const missing = error instanceof ApiError && error.status === 404;
			host.replaceChildren(
				status(
					missing
						? "Profile not found."
						: "Could not load this profile.",
				),
			);
			if (!missing) host.append(retry(() => void loadProfile(true)));
		}
	}

	function render(user: SessionUser, own: boolean) {
		renderProfileTemplate(
			host,
			/* HTML */ `
				${profile()}
				<div id="profile-editor" hidden></div>
				<div data-profile-sections></div>
				<section
					class="flex flex-col gap-4"
					aria-label="Profile posts"
					data-profile-posts
				></section>
			`,
		);
		updateProfileSummary(host, user);
		const stats = host.querySelector<HTMLElement>("[data-profile-stats]")!;
		void loadStats(stats, user.id);
		const sections = host.querySelector<HTMLElement>(
			"[data-profile-sections]",
		)!;
		const posts = host.querySelector<HTMLElement>("[data-profile-posts]")!;
		if (own) {
			mountProfileEditor(
				host.querySelector<HTMLElement>("[data-profile-actions]")!,
				host.querySelector<HTMLElement>("#profile-editor")!,
				user,
				(next) => updateProfileSummary(host, next),
			);
			const saved = params.get("tab") === "saved";
			sections.append(profileNavigation(saved));
			if (saved) {
				posts.setAttribute("aria-label", "Saved posts");
				void loadSavedPosts(posts);
				return;
			}
		} else {
			const heading = document.createElement("h2");
			heading.className =
				"border-b border-border pb-3 text-title-md font-medium";
			heading.textContent = "Posts";
			sections.append(heading);
		}
		void loadProfilePosts(posts, user.id, own);
	}
}

function profileNavigation(saved: boolean) {
	const nav = document.createElement("nav");
	nav.className = "flex flex-wrap gap-4 border-b border-border px-4";
	nav.setAttribute("aria-label", "Profile sections");
	for (const [isSaved, label, href] of [
		[false, "My posts", "/profile"],
		[true, "Saved posts", "/profile?tab=saved"],
	] as const) {
		const link = document.createElement("a");
		link.href = href;
		link.dataset.profileTab = "";
		link.textContent = label;
		link.className =
			"border-b-2 border-transparent px-1 py-3 text-body-md font-medium text-fg4 hover:text-fg1 aria-[current=page]:border-fg-link aria-[current=page]:text-fg1";
		if (saved === isSaved) link.setAttribute("aria-current", "page");
		nav.append(link);
	}
	return nav;
}

function status(text: string) {
	const message = document.createElement("p");
	message.className = "text-body-md text-fg4";
	message.setAttribute("role", "status");
	message.textContent = text;
	return message;
}

function retry(run: () => void, compact = false) {
	const control = document.createElement("button");
	control.type = "button";
	control.className = compact
		? "min-h-8 px-1 text-fg-link underline"
		: profileButtonStyle;
	control.textContent = "Retry";
	control.addEventListener("click", run);
	return control;
}

async function loadStats(host: HTMLElement, userId: number) {
	host.replaceChildren(status("Loading statistics…"));
	try {
		const stats = await api.get<ProfileStats>(
			`${USER.BY_ID(String(userId))}/stats`,
		);
		if (!host.isConnected) return;
		const counts = [
			stats.approved_post_count,
			stats.upvotes_received,
			stats.downvotes_received,
		];
		if (counts.some((n) => !Number.isSafeInteger(n) || n < 0)) {
			throw new Error("Invalid statistics response.");
		}
		const format = new Intl.NumberFormat();
		const labels = [
			`${format.format(counts[0])} approved ${counts[0] === 1 ? "post" : "posts"}`,
			`${format.format(counts[1])} ${counts[1] === 1 ? "upvote" : "upvotes"} received`,
			`${format.format(counts[2])} ${counts[2] === 1 ? "downvote" : "downvotes"} received`,
		];
		host.replaceChildren(
			...labels.map((text) => {
				const item = document.createElement("span");
				item.textContent = text;
				return item;
			}),
		);
	} catch {
		if (host.isConnected) {
			host.replaceChildren(
				status("Statistics unavailable."),
				retry(() => void loadStats(host, userId), true),
			);
		}
	}
}
