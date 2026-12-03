import { api } from "../../core/api/api.ts";
import { SUBJECT } from "../../core/api/endpoints.ts";

export type CachedCourse = { id: number; name: string };

const STORAGE_KEY = "arca:courses:v1";

let memoryCourses: CachedCourse[] | null = null;
let inFlight: Promise<CachedCourse[]> | null = null;

function readStoredCourses(): CachedCourse[] | null {
	try {
		const raw = sessionStorage.getItem(STORAGE_KEY);
		if (!raw) return null;
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return null;
		const valid = parsed.filter(
			(item): item is CachedCourse =>
				typeof item === "object" &&
				item !== null &&
				typeof (item as Record<string, unknown>).id === "number" &&
				typeof (item as Record<string, unknown>).name === "string",
		);
		return valid.length === parsed.length ? valid : null;
	} catch {
		return null;
	}
}

function writeStoredCourses(courses: CachedCourse[]) {
	try {
		sessionStorage.setItem(STORAGE_KEY, JSON.stringify(courses));
	} catch {
		// Ignore storage quota / privacy mode failures.
	}
}

export function getCachedCoursesSync(): CachedCourse[] | null {
	if (memoryCourses) return memoryCourses;
	const stored = readStoredCourses();
	if (stored) memoryCourses = stored;
	return memoryCourses;
}

export async function getCourses(force = false): Promise<CachedCourse[]> {
	if (!force) {
		const cached = getCachedCoursesSync();
		if (cached) return cached;
	}
	if (inFlight && !force) return inFlight;

	const pending = api
		.get<CachedCourse[]>(SUBJECT.BASE)
		.then((courses) => {
			memoryCourses = courses;
			writeStoredCourses(courses);
			return courses;
		})
		.finally(() => {
			if (inFlight === pending) inFlight = null;
		});

	inFlight = pending;
	return pending;
}

export function invalidateCoursesCache() {
	memoryCourses = null;
	inFlight = null;
	try {
		sessionStorage.removeItem(STORAGE_KEY);
	} catch {
		// Ignore storage errors.
	}
}

if (typeof window !== "undefined") {
	window.addEventListener("arca:courses-changed", invalidateCoursesCache);
}
