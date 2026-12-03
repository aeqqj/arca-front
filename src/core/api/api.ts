import type { AuthResponse } from "./types/auth.ts";

const BASE_URL = (import.meta.env?.VITE_API_URL ?? "").replace(/\/+$/, "");

export function apiUrl(path: string): string {
	return `${BASE_URL}${path}`;
}

export function getAuthSessionVersion(): number {
	return sessionEpoch;
}

export function hasAuthSession(): boolean {
	const tokens = getStoredTokens();
	return Boolean(tokens.accessToken || tokens.refreshToken);
}

function notifySessionChanged() {
	readCacheSession = undefined;
	readCache.clear();
	window.dispatchEvent(new Event("arca:session-changed"));
}
const AUTH_PATH_PREFIX = "/api/v1/auth/";
const READ_CACHE_TTL_MS = 30_000;
const READ_CACHE_MAX_ENTRIES = 64;
type CachedRead = { result: Promise<unknown>; expiresAt: number };
const readCache = new Map<string, CachedRead>();
let readCacheSession: ReturnType<typeof getStoredTokens> | undefined;
let refreshPromise: Promise<RefreshResult | null> | null = null;
let sessionEpoch = 0;

window.addEventListener("storage", (event) => {
	if (
		event.key === null ||
		event.key === "accessToken" ||
		event.key === "refreshToken"
	) {
		sessionEpoch += 1;
		notifySessionChanged();
	}
});

interface RefreshResult {
	refreshToken: string;
}

export interface LogoutResult {
	upstreamSucceeded: boolean;
	cleared: boolean;
}

export class ApiError extends Error {
	readonly status: number;
	readonly data: unknown;

	constructor(message: string, status: number, data?: unknown) {
		super(message);
		this.name = "ApiError";
		this.status = status;
		this.data = data;
	}
}

function getStoredTokens() {
	return {
		accessToken: localStorage.getItem("accessToken"),
		refreshToken: localStorage.getItem("refreshToken"),
	};
}

function storeTokens(accessToken: string, refreshToken: string) {
	localStorage.setItem("accessToken", accessToken);
	localStorage.setItem("refreshToken", refreshToken);
}

export function storeAuthTokens(auth: AuthResponse) {
	if (!auth.access_token || !auth.refresh_token) {
		throw new ApiError("Invalid authentication response", 502, auth);
	}
	storeTokens(auth.access_token, auth.refresh_token);
	sessionEpoch += 1;
	notifySessionChanged();
}

function clearTokens() {
	localStorage.removeItem("accessToken");
	localStorage.removeItem("refreshToken");
}

export function clearAuthSession() {
	clearTokens();
	sessionEpoch += 1;
	notifySessionChanged();
}

function isTokenResponse(
	value: unknown,
): value is Pick<AuthResponse, "access_token" | "refresh_token"> {
	if (typeof value !== "object" || value === null) return false;
	const data = value as Record<string, unknown>;
	return (
		typeof data.access_token === "string" &&
		data.access_token.length > 0 &&
		typeof data.refresh_token === "string" &&
		data.refresh_token.length > 0
	);
}

async function readResponseBody(response: Response): Promise<unknown> {
	const text = await response.text();
	if (!text) return undefined;

	try {
		return JSON.parse(text);
	} catch {
		return text;
	}
}

function getErrorMessage(data: unknown, status: number) {
	if (typeof data === "string" && data.trim()) return data;

	if (typeof data === "object" && data !== null) {
		const body = data as Record<string, unknown>;
		for (const key of ["message", "error"]) {
			if (typeof body[key] === "string" && body[key].trim()) {
				return body[key];
			}
		}
	}

	return `Request failed: ${status}`;
}

async function performRefresh(
	refreshToken: string,
	expectedEpoch: number,
): Promise<RefreshResult | null> {
	try {
		const response = await fetch(`${BASE_URL}/api/v1/auth/refresh`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ refresh_token: refreshToken }),
		});
		const data = await readResponseBody(response);

		if (!response.ok || !isTokenResponse(data)) return null;

		// Do not let an old refresh overwrite a session created while it was pending.
		if (
			getStoredTokens().refreshToken !== refreshToken ||
			sessionEpoch !== expectedEpoch
		) {
			return null;
		}
		const cacheSession = readCacheSession;
		const refreshesCacheSession =
			cacheSession &&
			sessionMatches(cacheSession.accessToken, cacheSession.refreshToken);
		storeTokens(data.access_token, data.refresh_token);
		if (refreshesCacheSession) {
			cacheSession.accessToken = data.access_token;
			cacheSession.refreshToken = data.refresh_token;
			readCache.clear();
		}
		return { refreshToken: data.refresh_token };
	} catch {
		return null;
	}
}

async function tryRefreshToken(): Promise<RefreshResult | null> {
	const refreshToken = getStoredTokens().refreshToken;
	if (!refreshToken) return null;
	if (refreshPromise) return refreshPromise;

	const pendingRefresh = performRefresh(refreshToken, sessionEpoch);
	refreshPromise = pendingRefresh;

	try {
		return await pendingRefresh;
	} finally {
		if (refreshPromise === pendingRefresh) refreshPromise = null;
	}
}

function isAuthRequest(path: string) {
	return path.startsWith(AUTH_PATH_PREFIX);
}

function sessionMatches(
	accessToken: string | null,
	refreshToken: string | null,
) {
	const current = getStoredTokens();
	return (
		current.accessToken === accessToken &&
		current.refreshToken === refreshToken
	);
}

function expireSession(
	expectedAccessToken: string | null,
	expectedRefreshToken: string | null,
): never {
	if (sessionMatches(expectedAccessToken, expectedRefreshToken)) {
		clearAuthSession();
		const next = window.location.pathname + window.location.search;
		window.history.replaceState(
			{},
			"",
			`/auth/signin?next=${encodeURIComponent(next)}`,
		);
		window.dispatchEvent(new PopStateEvent("popstate"));
	}
	throw new ApiError("Session expired", 401);
}

export async function logout(): Promise<LogoutResult> {
	const { refreshToken } = getStoredTokens();
	const logoutEpoch = sessionEpoch;

	if (!refreshToken) {
		clearAuthSession();
		return { upstreamSucceeded: false, cleared: true };
	}

	let upstreamSucceeded = false;
	try {
		const response = await fetch(`${BASE_URL}/api/v1/auth/logout`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ refresh_token: refreshToken }),
		});
		upstreamSucceeded = response.ok;
	} catch {
		// Local logout still completes when the backend is unavailable.
	}

	const cleared = sessionEpoch === logoutEpoch;
	if (cleared) clearAuthSession();
	return { upstreamSucceeded, cleared };
}

function prepareBody(body: unknown): BodyInit | undefined {
	if (body === undefined) return undefined;
	if (typeof FormData !== "undefined" && body instanceof FormData)
		return body;
	return JSON.stringify(body);
}

async function request<T>(
	path: string,
	options: RequestInit = {},
	retried = false,
	read: (response: Response) => Promise<unknown> = readResponseBody,
): Promise<T> {
	const { accessToken, refreshToken } = getStoredTokens();
	const expectedEpoch = sessionEpoch;
	const headers = new Headers(options.headers);
	const isFormData =
		typeof FormData !== "undefined" && options.body instanceof FormData;

	if (isFormData) {
		// The browser must add the multipart boundary itself.
		headers.delete("Content-Type");
	} else if (
		options.body !== undefined &&
		options.body !== null &&
		!headers.has("Content-Type")
	) {
		headers.set("Content-Type", "application/json");
	}

	if (accessToken && !isAuthRequest(path)) {
		headers.set("Authorization", `Bearer ${accessToken}`);
	}

	const response = await fetch(`${BASE_URL}${path}`, { ...options, headers });

	if (response.status === 401) {
		if (isAuthRequest(path)) {
			const data = await readResponseBody(response);
			throw new ApiError(
				getErrorMessage(data, response.status),
				response.status,
				data,
			);
		}

		// Never replay an old user's request using a newly signed-in account.
		if (sessionEpoch !== expectedEpoch)
			throw new ApiError("Session changed", 401);
		if (!retried && getStoredTokens().accessToken !== accessToken) {
			return request<T>(path, options, true, read);
		}
		if (!retried && refreshToken) {
			const refreshed = await tryRefreshToken();
			if (
				refreshed &&
				sessionEpoch === expectedEpoch &&
				getStoredTokens().refreshToken === refreshed.refreshToken
			) {
				return request<T>(path, options, true, read);
			}
		}

		return expireSession(accessToken, refreshToken);
	}

	if (!response.ok) {
		const data = await readResponseBody(response);
		throw new ApiError(
			getErrorMessage(data, response.status),
			response.status,
			data,
		);
	}

	const data = await read(response);
	return (data === undefined ? undefined : data) as T;
}

async function getCached<T>(path: string): Promise<T> {
	const tokens = getStoredTokens();
	if (
		!readCacheSession ||
		readCacheSession.accessToken !== tokens.accessToken ||
		readCacheSession.refreshToken !== tokens.refreshToken
	) {
		readCache.clear();
		readCacheSession = tokens;
	}
	const session = readCacheSession;

	let entry = readCache.get(path);
	if (!entry || entry.expiresAt <= performance.now()) {
		readCache.delete(path);
		if (readCache.size >= READ_CACHE_MAX_ENTRIES) {
			const oldest = readCache.keys().next();
			if (!oldest.done) readCache.delete(oldest.value);
		}
		const pending: CachedRead = {
			expiresAt: Infinity,
			result: request<unknown>(path, { method: "GET" }).then(
				(data) => {
					pending.expiresAt = performance.now() + READ_CACHE_TTL_MS;
					return data;
				},
				(error: unknown) => {
					if (readCache.get(path) === pending) readCache.delete(path);
					throw error;
				},
			),
		};
		readCache.set(path, pending);
		entry = pending;
	}

	const data = await entry.result;
	if (
		readCacheSession !== session ||
		!sessionMatches(session.accessToken, session.refreshToken)
	) {
		throw new ApiError("Session changed", 401);
	}
	return structuredClone(data) as T;
}

async function mutate<T>(
	method: "POST" | "PATCH" | "PUT" | "DELETE",
	path: string,
	body?: unknown,
): Promise<T> {
	try {
		return await request<T>(path, { method, body: prepareBody(body) });
	} finally {
		// An interrupted response can still follow a committed write.
		readCache.clear();
		if (path.startsWith("/api/v1/subject")) {
			try {
				sessionStorage.removeItem("arca:courses:v1");
			} catch {
				// Ignore storage errors.
			}
			window.dispatchEvent(new Event("arca:courses-changed"));
		}
	}
}

export const api = {
	get: <T>(path: string) => request<T>(path, { method: "GET" }),
	getCached,
	download: (path: string) =>
		request<Blob>(path, { method: "GET" }, false, (response) =>
			response.blob(),
		),
	post: <T>(path: string, body?: unknown) => mutate<T>("POST", path, body),
	patch: <T>(path: string, body?: unknown) => mutate<T>("PATCH", path, body),
	put: <T>(path: string, body?: unknown) => mutate<T>("PUT", path, body),
	delete: <T>(path: string) => mutate<T>("DELETE", path),
	logout,
};
