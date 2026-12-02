export const COURSE_COLORS: Record<string, string> = {
	"Introduction to Computing": "bg-blue-200",
	"Programming I": "bg-blue-300",
	"Programming II": "bg-blue-400",
	"Object-Oriented Programming": "bg-indigo-300",
	"Programming NC IV": "bg-indigo-400",
	"Discrete Structures I": "bg-purple-200",
	"Discrete Structures II": "bg-purple-300",
	"Discrete Structures III": "bg-purple-400",
	"Data Structures and Algorithms": "bg-violet-300",
	"Algorithms and Complexity": "bg-violet-400",
	"Automata Theory and Formal Languages": "bg-fuchsia-300",
	"Computer Hardware Servicing NC II": "bg-sky-300",
	"Digital Logic Design and Digital Computer Circuits": "bg-cyan-300",
	"Architecture and Organization with Assembly Language": "bg-cyan-400",
	"Networking I": "bg-green-200",
	"Networking II": "bg-green-300",
	"Web Development I": "bg-emerald-300",
	"Web Development II": "bg-emerald-400",
	"Mobile Development": "bg-teal-300",
	"Application Development and Emerging Technologies": "bg-teal-400",
	"Human-Computer Interaction": "bg-pink-300",
	"Design Project": "bg-pink-400",
	"Information Management I": "bg-amber-200",
	"Information Management II": "bg-amber-300",
	"Data Analytics": "bg-orange-300",
	Technopreneurship: "bg-rose-300",
	"Social Issues and Professional Practices": "bg-rose-200",
	"CS Thesis 1": "bg-yellow-300",
	"CS Thesis 2": "bg-yellow-400",
};

function normalizeCourseName(name: string): string {
	return name
		.trim()
		.replace(/^[A-Z]{2,6}\s*\d+[A-Z]?(?:\s*\/\s*\d+[A-Z]?)?\s*[:—–-]\s*/i, "")
		.toLowerCase()
		.replace(/&/g, "and")
		.replace(/\b1\b/g, "i")
		.replace(/\b2\b/g, "ii")
		.replace(/\b3\b/g, "iii")
		.replace(/\s+/g, " ");
}

const NORMALIZED_COURSE_COLORS = new Map<string, string>(
	Object.entries(COURSE_COLORS).map(([course, bg]) => [
		normalizeCourseName(course),
		bg,
	]),
);

export function getCourseColorClass(courseName: string): string | null {
	if (!courseName) return null;
	if (Object.hasOwn(COURSE_COLORS, courseName)) {
		return COURSE_COLORS[courseName];
	}
	return NORMALIZED_COURSE_COLORS.get(normalizeCourseName(courseName)) ?? null;
}

export function courseBadgeClass(courseName: string): string {
	const bg = getCourseColorClass(courseName);
	if (bg) {
		return `max-w-full rounded-xs ${bg} px-2.5 py-1 font-medium text-bg1 [overflow-wrap:anywhere]`;
	}
	return "max-w-full rounded-xs border border-fg-link/20 bg-fg-link/10 px-2.5 py-1 text-fg-link [overflow-wrap:anywhere]";
}

const TAILWIND_GLOW_RGBA: Record<string, string> = {
	"bg-blue-200": "rgba(191, 219, 254, 0.11)",
	"bg-blue-300": "rgba(147, 197, 253, 0.12)",
	"bg-blue-400": "rgba(96, 165, 250, 0.12)",
	"bg-indigo-300": "rgba(165, 180, 252, 0.12)",
	"bg-indigo-400": "rgba(129, 140, 248, 0.12)",
	"bg-purple-200": "rgba(233, 213, 255, 0.11)",
	"bg-purple-300": "rgba(216, 180, 254, 0.12)",
	"bg-purple-400": "rgba(192, 132, 252, 0.12)",
	"bg-violet-300": "rgba(196, 181, 253, 0.12)",
	"bg-violet-400": "rgba(167, 139, 250, 0.13)",
	"bg-fuchsia-300": "rgba(240, 171, 252, 0.11)",
	"bg-sky-300": "rgba(125, 211, 252, 0.11)",
	"bg-cyan-300": "rgba(103, 232, 249, 0.11)",
	"bg-cyan-400": "rgba(34, 211, 238, 0.11)",
	"bg-green-200": "rgba(187, 247, 208, 0.11)",
	"bg-green-300": "rgba(134, 239, 172, 0.11)",
	"bg-emerald-300": "rgba(110, 231, 183, 0.11)",
	"bg-emerald-400": "rgba(52, 211, 153, 0.11)",
	"bg-teal-300": "rgba(94, 234, 212, 0.11)",
	"bg-teal-400": "rgba(45, 212, 191, 0.11)",
	"bg-pink-300": "rgba(249, 168, 212, 0.11)",
	"bg-pink-400": "rgba(244, 114, 182, 0.11)",
	"bg-amber-200": "rgba(253, 230, 138, 0.11)",
	"bg-amber-300": "rgba(252, 211, 77, 0.11)",
	"bg-orange-300": "rgba(253, 186, 116, 0.11)",
	"bg-rose-200": "rgba(254, 205, 211, 0.11)",
	"bg-rose-300": "rgba(253, 164, 175, 0.12)",
	"bg-yellow-300": "rgba(253, 224, 71, 0.11)",
	"bg-yellow-400": "rgba(250, 204, 21, 0.11)",
};

export function getCourseDotClass(courseName: string): string {
	return getCourseColorClass(courseName) ?? "bg-fg4";
}

export function getCourseGlowColor(courseName?: string): string {
	if (!courseName) return "rgba(125, 211, 252, 0.08)";
	const bg = getCourseColorClass(courseName);
	return (bg && TAILWIND_GLOW_RGBA[bg]) || "rgba(125, 211, 252, 0.08)";
}

const TAILWIND_TEXT_HEX: Record<string, string> = {
	"bg-blue-200": "#bfdbfe",
	"bg-blue-300": "#93c5fd",
	"bg-blue-400": "#60a5fa",
	"bg-indigo-300": "#a5b4fc",
	"bg-indigo-400": "#818cf8",
	"bg-purple-200": "#e9d5ff",
	"bg-purple-300": "#d8b4fe",
	"bg-purple-400": "#c084fc",
	"bg-violet-300": "#c4b5fd",
	"bg-violet-400": "#a78bfa",
	"bg-fuchsia-300": "#f0abfc",
	"bg-sky-300": "#7dd3fc",
	"bg-cyan-300": "#67e8f9",
	"bg-cyan-400": "#22d3ee",
	"bg-green-200": "#bbf7d0",
	"bg-green-300": "#86efac",
	"bg-emerald-300": "#6ee7b7",
	"bg-emerald-400": "#34d399",
	"bg-teal-300": "#5eead4",
	"bg-teal-400": "#2dd4bf",
	"bg-pink-300": "#f9a8d4",
	"bg-pink-400": "#f472b6",
	"bg-amber-200": "#fde68a",
	"bg-amber-300": "#fcd34d",
	"bg-orange-300": "#fdba74",
	"bg-rose-200": "#fecdd3",
	"bg-rose-300": "#fda4af",
	"bg-yellow-300": "#fde047",
	"bg-yellow-400": "#facc15",
};

const COURSE_ABBREVIATIONS: Record<string, string> = {
	"introduction to computing": "ITC",
	"programming i": "PROG I",
	"programming ii": "PROG II",
	"object-oriented programming": "OOP",
	"programming nc iv": "PROG IV",
	"discrete structures i": "DS I",
	"discrete structures ii": "DS II",
	"discrete structures iii": "DS III",
	"data structures and algorithms": "DSA",
	"algorithms and complexity": "ALGO",
	"automata theory and formal languages": "AUTOMATA",
	"computer hardware servicing nc ii": "CHS II",
	"digital logic design and digital computer circuits": "DLD",
	"architecture and organization with assembly language": "ARCH",
	"networking i": "NET I",
	"networking ii": "NET II",
	"web development i": "WEB I",
	"web development ii": "WEB II",
	"mobile development": "MOBDEV",
	"application development and emerging technologies": "APPDEV",
	"human-computer interaction": "HCI",
	"design project": "DESIGN",
	"information management i": "IM I",
	"information management ii": "IM II",
	"data analytics": "DA",
	technopreneurship: "TECHNO",
	"social issues and professional practices": "SIPP",
	"cs thesis i": "THESIS I",
	"cs thesis ii": "THESIS II",
};

export function getCourseAccentHex(courseName?: string): string {
	if (!courseName) return "#f2f2f2";
	const bg = getCourseColorClass(courseName);
	return (bg && TAILWIND_TEXT_HEX[bg]) || "#f2f2f2";
}

export function getCourseAbbreviation(courseName: string): string {
	const normalized = normalizeCourseName(courseName);
	if (COURSE_ABBREVIATIONS[normalized]) {
		return COURSE_ABBREVIATIONS[normalized];
	}
	const stop = new Set(["and", "of", "the", "to", "with", "in", "for"]);
	const words = normalized
		.split(/[\s-]+/)
		.filter((w) => w && !stop.has(w));
	if (words.length === 1) return words[0].slice(0, 6).toUpperCase();
	return words
		.map((w) => (/^(i|ii|iii|iv)$/i.test(w) ? ` ${w.toUpperCase()}` : w[0].toUpperCase()))
		.join("")
		.trim()
		.slice(0, 8);
}
