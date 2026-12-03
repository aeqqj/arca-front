import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { routeDecision, safeReturnPath } from "../src/core/router/access.ts";
import { normalizePost, normalizePosts } from "../src/core/api/normalizers.ts";
import { POST, VAULT } from "../src/core/api/endpoints.ts";

const values = new Map<string, string>();
const events = new EventTarget();
const location = { pathname: "/profile", search: "" };
Object.assign(globalThis, {
	localStorage: {
		getItem: (key: string) => values.get(key) ?? null,
		setItem: (key: string, value: string) => values.set(key, value),
		removeItem: (key: string) => values.delete(key),
	},
	window: Object.assign(events, {
		location,
		history: {
			replaceState: (
				_state: unknown,
				_unused: string,
				target: string,
			) => {
				const url = new URL(target, "http://arca.test");
				location.pathname = url.pathname;
				location.search = url.search;
			},
		},
	}),
	PopStateEvent: class extends Event {},
});
const { api, storeAuthTokens, clearAuthSession, logout } =
	await import("../src/core/api/api.ts");
const { getCurrentUser, getSessionUser, isAdmin, parseSessionUser } =
	await import("../src/core/auth/session.ts");

const user = {
	id: 7,
	first_name: "Ada",
	last_name: "Lovelace",
	email: "ada@example.test",
	roles: ["ROLE_USER"],
};
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});
function login(suffix = "a") {
	storeAuthTokens({
		access_token: `access-${suffix}`,
		refresh_token: `refresh-${suffix}`,
		token_type: "Bearer",
		email: user.email,
	});
}

beforeEach(() => {
	clearAuthSession();
	location.pathname = "/profile";
	location.search = "";
	globalThis.fetch = async () => {
		throw new Error("Unexpected fetch");
	};
});

test("post responses adapt the backend snake_case contract, preserving row/logical IDs", () => {
	const post = normalizePost({
		id: 91,
		post_id: 12,
		user_id: 7,
		first_name: "Ada",
		last_name: "Lovelace",
		created_at: "2026-11-28T10:00:00",
		upvote_count: 3,
		downvote_count: 1,
		department_id: 2,
		department_name: "Computing",
		post_tag: "CS101",
		is_latest_version: false,
		files: [
			{
				id: 5,
				file_name: "notes.pdf",
				file_type: "application/pdf",
				file_size: 123,
			},
		],
		links: [{ url: "https://example.test", label: "Notes" }],
		subjects: [{ id: 8, name: "Algorithms" }],
	});
	assert.equal(post.postId, 12);
	assert.equal(post.id, 91);
	assert.equal(post.firstName, "Ada");
	assert.equal(post.lastName, "Lovelace");
	assert.equal(post.createdAt, "2026-11-28T10:00:00");
	assert.equal(post.upvoteCount, 3);
	assert.equal(post.downvoteCount, 1);
	assert.equal(post.files?.[0].fileName, "notes.pdf");
	assert.equal(post.files?.[0].fileSize, 123);
	assert.equal(post.isLatestVersion, false);
	assert.equal(post.subjects?.[0].name, "Algorithms");
});

test("normalization accepts minimal revision responses and rejects invalid identities", () => {
	assert.equal(normalizePost({ id: 92, post_id: 12, version: 2 }).version, 2);
	assert.equal(
		normalizePost({ id: 1, firstName: "Preview" }).firstName,
		"Preview",
	);
	assert.throws(() => normalizePosts({ content: [] }));
	assert.throws(() => normalizePost({ id: "1" }));
	assert.throws(() => normalizePost({ id: 1, files: [{ id: -1 }] }));
});

test("protected routes require a session and admin routes require the exact role", () => {
	assert.equal(routeDecision("public", null), "allow");
	assert.equal(routeDecision(undefined, null), "signin");
	assert.equal(routeDecision("authenticated", user), "allow");
	assert.equal(routeDecision("admin", user), "forbidden");
	assert.equal(routeDecision("admin", { roles: ["ROLE_ADMIN"] }), "allow");
});

test("return paths cannot send sign-in to another origin or authentication loop", () => {
	for (const path of [
		null,
		"https://evil.test",
		"//evil.test",
		"/\\evil.test",
		"/\nevil.test",
		"/auth/signin?next=/",
		"/reset-password",
	])
		assert.equal(safeReturnPath(path), "/");
	assert.equal(safeReturnPath("/post-page?id=91"), "/post-page?id=91");
});

test("corrected endpoints include all required path segments", () => {
	assert.equal(
		POST.BY_PENDING_DEPARTMENT("3"),
		"/api/v1/posts/pending/department/3",
	);
	assert.equal(VAULT.CHECK("91"), "/api/v1/vaults/check/91");
});

test("current-user bootstrap deduplicates concurrent requests and caches server roles", async () => {
	login();
	let calls = 0;
	globalThis.fetch = async () => {
		calls++;
		return json(user);
	};
	const [first, second] = await Promise.all([
		getCurrentUser(),
		getCurrentUser(),
	]);
	assert.deepEqual(first, user);
	assert.equal(first, second);
	assert.equal((await getCurrentUser())?.id, 7);
	assert.equal(calls, 1);
	assert.equal(isAdmin(), false);
	assert.throws(() => parseSessionUser({ ...user, roles: "ROLE_ADMIN" }));
});

test("a failed bootstrap is retryable and does not erase tokens", async () => {
	login();
	await assert.rejects(getCurrentUser(), /Unexpected fetch/);
	globalThis.fetch = async () => json(user);
	assert.equal((await getCurrentUser())?.id, 7);
});

test("logout invalidates the cached profile even when the backend is unavailable", async () => {
	login();
	globalThis.fetch = async () => json(user);
	await getCurrentUser();
	globalThis.fetch = async () => {
		throw new TypeError("offline");
	};
	assert.deepEqual(await logout(), {
		upstreamSucceeded: false,
		cleared: true,
	});
	assert.equal(getSessionUser(), null);
	assert.equal(await getCurrentUser(), null);
});

test("a late current-user response cannot restore a logged-out profile", async () => {
	login();
	let respond!: (response: Response) => void;
	globalThis.fetch = () =>
		new Promise((resolve) => {
			respond = resolve;
		});
	const pending = getCurrentUser();
	clearAuthSession();
	respond(json(user));
	assert.equal(await pending, null);
	assert.equal(getSessionUser(), null);
});

test("concurrent 401s share one refresh and retry with the rotated access token", async () => {
	login();
	let refreshes = 0;
	globalThis.fetch = async (path, options) => {
		if (String(path).endsWith("/auth/refresh")) {
			refreshes++;
			return json({
				access_token: "access-new",
				refresh_token: "refresh-new",
			});
		}
		return new Headers(options?.headers).get("Authorization") ===
			"Bearer access-new"
			? json(user)
			: json({ message: "expired" }, 401);
	};
	const result = await Promise.all([
		api.get("/api/v1/user/me"),
		api.get("/api/v1/user/me"),
	]);
	assert.equal(refreshes, 1);
	assert.deepEqual(result, [user, user]);
});

test("an old 401 cannot replay a mutation under a newly signed-in user", async () => {
	login();
	let respond!: (response: Response) => void;
	let calls = 0;
	globalThis.fetch = () => {
		calls++;
		return new Promise((resolve) => {
			respond = resolve;
		});
	};
	const pending = api.post("/api/v1/posts", { title: "old user's post" });
	login("b");
	respond(json({ message: "expired" }, 401));
	await assert.rejects(pending, /Session changed/);
	assert.equal(calls, 1);
	assert.equal(localStorage.getItem("accessToken"), "access-b");
});

test("PATCH sends JSON and FormData uploads let the browser set the boundary", async () => {
	login();
	const requests: RequestInit[] = [];
	globalThis.fetch = async (_path, options) => {
		requests.push(options!);
		return json(user);
	};
	await api.patch("/api/v1/user/me", { bio: "Hello" });
	await api.put("/api/v1/user/7/profile-picture", new FormData());
	assert.equal(requests[0].method, "PATCH");
	assert.equal(
		new Headers(requests[0].headers).get("Content-Type"),
		"application/json",
	);
	assert.equal(requests[0].body, '{"bio":"Hello"}');
	assert.equal(new Headers(requests[1].headers).has("Content-Type"), false);
});

test("cached reads share a request by full path and expire after 30 seconds", async (t) => {
	login();
	let time = 100;
	t.mock.method(performance, "now", () => time);
	let calls = 0;
	globalThis.fetch = async () => json({ count: ++calls });
	const feed = `${POST.SEARCH}?page=0`;
	const [first, second] = await Promise.all([
		api.getCached<{ count: number }>(feed),
		api.getCached(feed),
	]);
	assert.deepEqual(second, { count: 1 });
	first.count = 999;
	assert.deepEqual(await api.getCached(feed), { count: 1 });
	assert.deepEqual(await api.getCached(`${POST.SEARCH}?page=1`), {
		count: 2,
	});
	time += 30_000;
	assert.deepEqual(await api.getCached(feed), { count: 3 });
});

test("writes invalidate the cache even if an earlier read is still pending", async () => {
	login();
	let respond!: (response: Response) => void;
	globalThis.fetch = () => new Promise((resolve) => (respond = resolve));
	const pending = api.getCached(POST.SEARCH);
	globalThis.fetch = async (_path, options) =>
		options?.method === "POST"
			? new Response(null, { status: 204 })
			: json({ content: ["new"] });
	await api.post(POST.BASE, {});
	respond(json({ content: ["old"] }));
	await pending;
	assert.deepEqual(await api.getCached(POST.SEARCH), { content: ["new"] });
});

test("cached reads retry after failures and invalidate after an interrupted write", async () => {
	login();
	globalThis.fetch = async () => json({ message: "Offline" }, 502);
	await assert.rejects(api.getCached(POST.SEARCH), /Offline/);
	globalThis.fetch = async () => json({ content: [] });
	assert.deepEqual(await api.getCached(POST.SEARCH), { content: [] });
	globalThis.fetch = async () => {
		throw new TypeError("Disconnected");
	};
	await assert.rejects(api.post(POST.BASE, {}), /Disconnected/);
	await assert.rejects(api.getCached(POST.SEARCH), /Disconnected/);
});

test("a token change blocks late cached reads even before the storage event", async () => {
	login();
	let respond!: (response: Response) => void;
	globalThis.fetch = () => new Promise((resolve) => (respond = resolve));
	const pending = api.getCached(POST.SEARCH);
	localStorage.setItem("accessToken", "access-b");
	localStorage.setItem("refreshToken", "refresh-b");
	respond(json({ content: ["first session"] }));
	await assert.rejects(pending, /Session changed/);
	globalThis.fetch = async () => json({ content: ["second session"] });
	assert.deepEqual(await api.getCached(POST.SEARCH), {
		content: ["second session"],
	});
});

test("a cached read can finish after an in-session token refresh", async () => {
	login();
	globalThis.fetch = async (path, options) => {
		if (String(path).endsWith("/auth/refresh")) {
			return json({
				access_token: "access-new",
				refresh_token: "refresh-new",
			});
		}
		return new Headers(options?.headers).get("Authorization") ===
			"Bearer access-new"
			? json({ content: [] })
			: json({ message: "Expired" }, 401);
	};
	assert.deepEqual(await api.getCached(POST.SEARCH), { content: [] });
});

test("auth requests do not attach stale stored access tokens", async () => {
	login("stale-expired-token");
	let seenAuthHeader: string | null = "unset";
	globalThis.fetch = async (_path, options) => {
		seenAuthHeader = new Headers(options?.headers).get("Authorization");
		return json({ access_token: "fresh", refresh_token: "fresh-r" });
	};
	await api.post("/api/v1/auth/login", { email: "a@usc.edu.ph", password: "x" });
	assert.equal(seenAuthHeader, null);
});
