const BLOCK_ELEMENTS = new Set([
	"ADDRESS",
	"ARTICLE",
	"ASIDE",
	"BLOCKQUOTE",
	"DIV",
	"DL",
	"FIELDSET",
	"FIGCAPTION",
	"FIGURE",
	"FOOTER",
	"FORM",
	"H1",
	"H2",
	"H3",
	"H4",
	"H5",
	"H6",
	"HEADER",
	"HR",
	"LI",
	"MAIN",
	"NAV",
	"OL",
	"P",
	"PRE",
	"SECTION",
	"TABLE",
	"TR",
	"UL",
]);

const IGNORED_ELEMENTS = new Set(["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT"]);

function normalizeText(value: string): string {
	return value
		.replace(/\r\n?/g, "\n")
		.split("\n")
		.map((line) => line.replace(/[ \t]+/g, " ").trim())
		.join("\n")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
}

function legacyText(value: string): string {
	return normalizeText(value.replace(/<[^>]*>/g, " "));
}

function collectText(node: Node, output: string[]): void {
	if (node.nodeType === Node.TEXT_NODE) {
		output.push(node.nodeValue ?? "");
		return;
	}

	if (
		node.nodeType !== Node.ELEMENT_NODE &&
		node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE
	) {
		return;
	}

	if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
		for (const child of node.childNodes) collectText(child, output);
		return;
	}

	const element = node as Element;
	if (IGNORED_ELEMENTS.has(element.tagName)) return;

	if (element.tagName === "BR") {
		output.push("\n");
		return;
	}

	if (element.tagName === "LI") {
		const parent = element.parentElement;
		let prefix = "• ";
		if (parent?.tagName === "OL") {
			const items = Array.from(parent.children).filter(
				(c) => c.tagName === "LI",
			);
			prefix = `${items.indexOf(element) + 1}. `;
		}
		output.push(`\n${prefix}`);
		for (const child of element.childNodes) collectText(child, output);
		output.push("\n");
		return;
	}

	const isBlock = BLOCK_ELEMENTS.has(element.tagName);
	if (isBlock) output.push("\n\n");
	for (const child of element.childNodes) collectText(child, output);
	if (isBlock) output.push("\n\n");
}

/** Convert Lexical HTML or legacy plain text into readable plain text. */
export function htmlToText(value: string): string {
	if (!value) return "";
	if (
		!/[<&]/.test(value) ||
		typeof document === "undefined" ||
		typeof Node === "undefined"
	) {
		return legacyText(value);
	}

	// Parse in a separate inert document so contextualFragment never uses the
	// active document; the template is extraction-only and never attached.
	const inertDocument = document.implementation.createHTMLDocument("");
	const template = inertDocument.createElement("template");
	const fragment = inertDocument
		.createRange()
		.createContextualFragment(value);
	template.content.append(fragment);
	const output: string[] = [];
	collectText(template.content, output);
	return normalizeText(output.join(""));
}

/** Convert content to plain text and cap it without splitting the visible snippet awkwardly. */
export function htmlToTextSnippet(value: string, maxLength = 240): string {
	const text = htmlToText(value);
	if (maxLength < 1 || text.length <= maxLength)
		return maxLength < 1 ? "" : text;
	return `${text.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}
