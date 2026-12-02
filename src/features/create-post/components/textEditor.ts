import {
	createEditor,
	$getRoot,
	$createParagraphNode,
	$createTextNode,
	$getSelection,
	$isRangeSelection,
	FORMAT_TEXT_COMMAND,
	UNDO_COMMAND,
	REDO_COMMAND,
	type LexicalEditor,
} from "lexical";
import {
	registerRichText,
	$createQuoteNode,
	HeadingNode,
	QuoteNode,
	$createHeadingNode,
} from "@lexical/rich-text";
import { createEmptyHistoryState, registerHistory } from "@lexical/history";
import { $setBlocksType } from "@lexical/selection";
import { $generateHtmlFromNodes, $generateNodesFromDOM } from "@lexical/html";
import {
	ListNode,
	ListItemNode,
	INSERT_UNORDERED_LIST_COMMAND,
	INSERT_ORDERED_LIST_COMMAND,
	REMOVE_LIST_COMMAND,
	$isListNode,
	registerList,
} from "@lexical/list";
import { $isHeadingNode } from "@lexical/rich-text";

const EDITOR_ID = "post-editor";

export function textEditor(): string {
	return /* HTML */ `
		<div class="text-editor-wrapper w-full flex flex-col gap-2">
			<p class="text-fg2">Description</p>

			<div class="border border-border rounded-xs overflow-hidden">
				<div
					class="toolbar flex items-center gap-1 px-3 py-2 border-b border-border flex-wrap bg-bg3"
					role="toolbar"
					aria-label="Formatting options"
				>
					<button type="button" data-cmd="undo" class="toolbar-btn" aria-label="Undo" title="Undo">
						<i data-lucide="undo2" class="w-4 h-4" aria-hidden="true"></i>
					</button>
					<button type="button" data-cmd="redo" class="toolbar-btn" aria-label="Redo" title="Redo">
						<i data-lucide="redo2" class="w-4 h-4" aria-hidden="true"></i>
					</button>

					<div class="w-px h-5 bg-separator mx-1" aria-hidden="true"></div>

					<div class="relative toolbar-select">
						<select
							data-cmd="block-type"
							aria-label="Text block style"
							class="appearance-none min-h-8 pr-6 cursor-pointer bg-transparent"
						>
							<option value="paragraph">Paragraph</option>
							<option value="h1">Heading 1</option>
							<option value="h2">Heading 2</option>
							<option value="h3">Heading 3</option>
						</select>
						<i
							data-lucide="chevron-down"
							class="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4"
							aria-hidden="true"
						></i>
					</div>

					<div class="w-px h-5 bg-separator mx-1" aria-hidden="true"></div>

					<button type="button" data-cmd="bold" class="toolbar-btn" aria-label="Bold" title="Bold">
						<i data-lucide="bold" class="w-4 h-4" aria-hidden="true"></i>
					</button>
					<button type="button" data-cmd="italic" class="toolbar-btn" aria-label="Italic" title="Italic">
						<i data-lucide="italic" class="w-4 h-4" aria-hidden="true"></i>
					</button>
					<button
						type="button"
						data-cmd="underline"
						class="toolbar-btn"
						aria-label="Underline"
						title="Underline"
					>
						<i data-lucide="underline" class="w-4 h-4" aria-hidden="true"></i>
					</button>
					<button
						type="button"
						data-cmd="strikethrough"
						class="toolbar-btn"
						aria-label="Strikethrough"
						title="Strikethrough"
					>
						<i data-lucide="strikethrough" class="w-4 h-4" aria-hidden="true"></i>
					</button>
					<button type="button" data-cmd="code" class="toolbar-btn" aria-label="Inline code" title="Inline code">
						<i data-lucide="code" class="w-4 h-4" aria-hidden="true"></i>
					</button>
					<button type="button" data-cmd="code-block" class="toolbar-btn" aria-label="Code block" title="Code block">
						<i data-lucide="square-code" class="w-4 h-4" aria-hidden="true"></i>
					</button>

					<div class="w-px h-5 bg-separator mx-1" aria-hidden="true"></div>

					<button
						type="button"
						data-cmd="bullet-list"
						class="toolbar-btn"
						aria-label="Bulleted list"
						title="Bulleted list"
					>
						<i data-lucide="list" class="w-4 h-4" aria-hidden="true"></i>
					</button>
					<button
						type="button"
						data-cmd="ordered-list"
						class="toolbar-btn"
						aria-label="Numbered list"
						title="Numbered list"
					>
						<i data-lucide="list-ordered" class="w-4 h-4" aria-hidden="true"></i>
					</button>
					<button type="button" data-cmd="quote" class="toolbar-btn" aria-label="Blockquote" title="Blockquote">
						<i data-lucide="quote" class="w-4 h-4" aria-hidden="true"></i>
					</button>
				</div>

				<div class="relative bg-bg2">
					<div
						id="${EDITOR_ID}"
						class="editor-input min-h-44 overflow-y-auto px-4 pt-3 pb-8 text-fg1 outline-none bg-bg2 is-empty text-body-md hover:bg-bg3/60 transition-colors sm:min-h-60"
						contenteditable="true"
						data-placeholder="Start typing here..."
					></div>
					<button
						type="button"
						data-editor-resize
						aria-label="Drag to extend description height"
						title="Drag down to extend"
						class="absolute right-1.5 bottom-1.5 z-10 grid size-6 cursor-ns-resize place-items-center rounded-xs text-fg5 transition-colors hover:bg-bg4 hover:text-fg2 active:text-fg1"
					>
						<svg
							width="14"
							height="14"
							viewBox="0 0 14 14"
							fill="none"
							stroke="currentColor"
							stroke-width="1.35"
							stroke-linecap="round"
							aria-hidden="true"
						>
							<path d="M12 4L4 12" />
							<path d="M12 8L8 12" />
							<path d="M12 11.5L11.5 12" />
						</svg>
					</button>
				</div>
			</div>
		</div>
	`;
}

let editorInstance: LexicalEditor | null = null;

export function initTextEditor(): LexicalEditor {
	const root = document.getElementById(EDITOR_ID) as HTMLDivElement;

	const editor = createEditor({
		namespace: "CreatePostEditor",
		onError: (e: Error) => console.error(e),
		nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode],
		theme: {
			text: {
				bold: "font-bold",
				italic: "italic",
				underline: "underline",
				strikethrough: "line-through",
				code: "font-mono bg-bg3 px-1 rounded-xs text-sm",
			},
			heading: {
				h1: "text-2xl ",
				h2: "text-xl ",
				h3: "text-lg ",
			},
			quote: "border-l-2 border-border pl-3 italic text-fg2",
			list: {
				ul: "list-disc pl-5",
				ol: "list-decimal pl-5",
				listitem: "my-1",
			},
		},
	});

	editor.setRootElement(root);
	registerRichText(editor);
	registerHistory(editor, createEmptyHistoryState(), 300);
	registerList(editor);

	const resizeHandle = root.parentElement?.querySelector<HTMLButtonElement>(
		"[data-editor-resize]",
	);
	if (resizeHandle) {
		const minHeight = 176;
		const maxHeight = 960;
		resizeHandle.addEventListener("pointerdown", (event) => {
			event.preventDefault();
			const startY = event.clientY;
			const startHeight = root.getBoundingClientRect().height;
			resizeHandle.setPointerCapture(event.pointerId);

			const onMove = (moveEvent: PointerEvent) => {
				const next = Math.max(
					minHeight,
					Math.min(maxHeight, startHeight + (moveEvent.clientY - startY)),
				);
				root.style.height = `${Math.round(next)}px`;
			};
			const onUp = (upEvent: PointerEvent) => {
				resizeHandle.releasePointerCapture(upEvent.pointerId);
				resizeHandle.removeEventListener("pointermove", onMove);
				resizeHandle.removeEventListener("pointerup", onUp);
				resizeHandle.removeEventListener("pointercancel", onUp);
			};

			resizeHandle.addEventListener("pointermove", onMove);
			resizeHandle.addEventListener("pointerup", onUp);
			resizeHandle.addEventListener("pointercancel", onUp);
		});

		resizeHandle.addEventListener("keydown", (event) => {
			if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
			event.preventDefault();
			const current = root.getBoundingClientRect().height;
			const delta = event.key === "ArrowDown" ? 40 : -40;
			const next = Math.max(minHeight, Math.min(maxHeight, current + delta));
			root.style.height = `${Math.round(next)}px`;
		});
	}

	editor.update(() => {
		const rootNode = $getRoot();
		if (rootNode.getFirstChild() === null) {
			const p = $createParagraphNode();
			p.append($createTextNode(""));
			rootNode.append(p);
		}
	});

	const wrapper = root.closest(".text-editor-wrapper") ?? root.parentElement;
	const toolbar = wrapper?.querySelector(".toolbar");

	toolbar?.addEventListener("click", (e) => {
		const btn = (e.target as HTMLElement).closest<HTMLElement>(
			"[data-cmd]",
		);
		if (!btn) return;
		const cmd = btn.dataset.cmd;

		switch (cmd) {
			case "undo":
				editor.dispatchCommand(UNDO_COMMAND, undefined);
				break;
			case "redo":
				editor.dispatchCommand(REDO_COMMAND, undefined);
				break;
			case "bold":
				editor.dispatchCommand(FORMAT_TEXT_COMMAND, "bold");
				break;
			case "italic":
				editor.dispatchCommand(FORMAT_TEXT_COMMAND, "italic");
				break;
			case "underline":
				editor.dispatchCommand(FORMAT_TEXT_COMMAND, "underline");
				break;
			case "strikethrough":
				editor.dispatchCommand(FORMAT_TEXT_COMMAND, "strikethrough");
				break;
			case "code":
				editor.dispatchCommand(FORMAT_TEXT_COMMAND, "code");
				break;
			case "code-block":
				editor.update(() => {
					const selection = $getSelection();
					if (!$isRangeSelection(selection)) return;
					const selectedText = selection.getTextContent().trim();
					const body = selectedText || "// code here";
					const fenced = `\`\`\`\n${body}\n\`\`\``;
					selection.insertRawText(fenced);
				});
				break;
			case "bullet-list":
				editor.update(() => {
					const selection = $getSelection();
					if (!$isRangeSelection(selection)) return;
					const anchorNode = selection.anchor.getNode();
					const parent = anchorNode.getTopLevelElement();
					if (!parent) return;
					if (
						$isListNode(parent) &&
						parent.getListType() === "bullet"
					) {
						editor.dispatchCommand(REMOVE_LIST_COMMAND, undefined);
					} else {
						editor.dispatchCommand(
							INSERT_UNORDERED_LIST_COMMAND,
							undefined,
						);
					}
				});
				break;
			case "ordered-list":
				editor.update(() => {
					const selection = $getSelection();
					if (!$isRangeSelection(selection)) return;
					const anchorNode = selection.anchor.getNode();
					const parent = anchorNode.getTopLevelElement();
					if (!parent) return;
					if (
						$isListNode(parent) &&
						parent.getListType() === "number"
					) {
						editor.dispatchCommand(REMOVE_LIST_COMMAND, undefined);
					} else {
						editor.dispatchCommand(
							INSERT_ORDERED_LIST_COMMAND,
							undefined,
						);
					}
				});
				break;
			case "quote":
				editor.update(() => {
					const selection = $getSelection();
					if (!$isRangeSelection(selection)) return;
					$setBlocksType(selection, () => $createQuoteNode());
				});
				break;
		}

		editor.focus();
	});

	const blockSelect = wrapper?.querySelector<HTMLSelectElement>(
		'[data-cmd="block-type"]',
	);

	blockSelect?.addEventListener("change", () => {
		const value = blockSelect.value;

		editor.update(() => {
			const selection = $getSelection();
			if (!$isRangeSelection(selection)) return;

			switch (value) {
				case "h1":
					$setBlocksType(selection, () => $createHeadingNode("h1"));
					break;
				case "h2":
					$setBlocksType(selection, () => $createHeadingNode("h2"));
					break;
				case "h3":
					$setBlocksType(selection, () => $createHeadingNode("h3"));
					break;
				case "paragraph":
				default:
					$setBlocksType(selection, () => $createParagraphNode());
					break;
			}
		});

		editor.focus();
	});

	editor.registerUpdateListener(({ editorState }) => {
		editorState.read(() => {
			const rootNode = $getRoot();
			const isEmpty =
				rootNode.getChildrenSize() === 1 &&
				rootNode.getFirstChild()?.getTextContent() === "";
			root.classList.toggle("is-empty", isEmpty);

			const selection = $getSelection();
			if (!$isRangeSelection(selection)) return;

			const node = selection.anchor.getNode().getTopLevelElement();
			if (!node) return;

			if (blockSelect) {
				blockSelect.value = $isHeadingNode(node)
					? node.getTag()
					: "paragraph";
			}
		});
	});

	editorInstance = editor;
	return editor;
}

export function getTextEditor(): LexicalEditor | null {
	return editorInstance;
}

export function getEditorHtmlContent(): string {
	if (!editorInstance) return "";
	return editorInstance
		.getEditorState()
		.read(() => $generateHtmlFromNodes(editorInstance!, null));
}

export function getEditorTextContent(): string {
	if (!editorInstance) return "";
	return editorInstance
		.getEditorState()
		.read(() => $getRoot().getTextContent());
}

export function setEditorHtmlContent(html: string): void {
	if (!editorInstance) return;

	const parser = new DOMParser();
	const dom = parser.parseFromString(html || "<p></p>", "text/html");
	editorInstance.update(() => {
		const root = $getRoot();
		root.clear();
		const nodes = $generateNodesFromDOM(editorInstance!, dom);
		if (nodes.length === 0) {
			const paragraph = $createParagraphNode();
			paragraph.append($createTextNode(""));
			root.append(paragraph);
			return;
		}
		root.append(...nodes);
	});
}
