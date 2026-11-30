import { api } from "../../core/api/api.ts";
import { FILE, POST, SUBJECT } from "../../core/api/endpoints.ts";
import { initIcons } from "../../shared/icons.ts";
import { header } from "../../shared/components/header.ts";
import { showToast } from "../../shared/components/toast.ts";
import {
	getEditorHtmlContent,
	getEditorTextContent,
	initTextEditor,
	setEditorHtmlContent,
	textEditor,
} from "./components/textEditor.ts";
import { type PostLinkDraft, createLinks } from "./components/createLinks.ts";
import { createAttachments } from "./components/createAttachments.ts";

const MAX_TITLE_LENGTH = 30;
const MAX_LINKS = 10;
const MAX_ATTACHMENTS = 3;
const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;
const MAX_ATTACHMENT_TOTAL_SIZE = 10 * 1024 * 1024;
const DRAFT_VERSION = 1;
const DRAFT_STORAGE_PREFIX = "arca:create-post:draft";

interface Department {
	id: number;
	name: string;
}

interface Subject {
	id: number;
	code: string;
	name: string;
	departments: Department[];
}

interface PostCreateResponse {
	id: number;
	post_id: number;
	message: string;
}

interface DraftAttachmentMetadata {
	name: string;
	type: string;
	size: number;
}

interface CreatePostDraft {
	version: number;
	title: string;
	content: string;
	subjectId: number | null;
	departmentId: number | null;
	links: PostLinkDraft[];
	attachmentMetadata: DraftAttachmentMetadata[];
	createdPostId: number | null;
	savedAt: string;
}

let subjects: Subject[] = [];
let selectedSubject: Subject | null = null;
let selectedDepartmentId: number | null = null;
let links: PostLinkDraft[] = [];
let attachments: File[] = [];
let createdPostId: number | null = null;
let isSubmitting = false;
let storageWarning = "";
let courseDialogOriginalSubject: Subject | null = null;
let courseDialogOriginalDepartmentId: number | null = null;

function hashValue(value: string): string {
	let hash = 0;
	for (let index = 0; index < value.length; index += 1) {
		hash = (hash * 31 + value.charCodeAt(index)) | 0;
	}
	return Math.abs(hash).toString(36);
}

function getDraftScope(): string {
	let token: string | null = null;
	try {
		token = localStorage.getItem("accessToken");
		if (!token) return "anonymous";

		const [, payload] = token.split(".");
		if (payload) {
			const normalizedPayload = payload
				.replace(/-/g, "+")
				.replace(/_/g, "/");
			const paddedPayload = normalizedPayload.padEnd(
				Math.ceil(normalizedPayload.length / 4) * 4,
				"=",
			);
			const decoded = JSON.parse(atob(paddedPayload)) as {
				sub?: string | number;
				user_id?: string | number;
				id?: string | number;
			};
			const identity = decoded.sub ?? decoded.user_id ?? decoded.id;
			if (identity !== undefined && String(identity).trim()) {
				return `user-${hashValue(String(identity))}`;
			}
		}

		return `token-${hashValue(token)}`;
	} catch {
		return token ? `token-${hashValue(token)}` : "anonymous";
	}
}

function getDraftStorageKey(): string {
	return `${DRAFT_STORAGE_PREFIX}:${getDraftScope()}`;
}

function removeStoredDraft(): void {
	try {
		localStorage.removeItem(getDraftStorageKey());
	} catch {
		storageWarning = "Local drafts are unavailable in this browser.";
	}
}

function readStoredDraft(): CreatePostDraft | null {
	try {
		const raw = localStorage.getItem(getDraftStorageKey());
		if (!raw) return null;

		const parsed = JSON.parse(raw) as Partial<CreatePostDraft>;
		if (
			parsed.version !== DRAFT_VERSION ||
			typeof parsed.title !== "string" ||
			typeof parsed.content !== "string" ||
			!Array.isArray(parsed.links) ||
			!Array.isArray(parsed.attachmentMetadata)
		) {
			throw new Error("Invalid draft format");
		}

		return {
			version: DRAFT_VERSION,
			title: parsed.title,
			content: parsed.content,
			subjectId:
				typeof parsed.subjectId === "number" ? parsed.subjectId : null,
			departmentId:
				typeof parsed.departmentId === "number"
					? parsed.departmentId
					: null,
			links: parsed.links.filter(
				(link): link is PostLinkDraft =>
					typeof link?.url === "string" &&
					(link.label === null || typeof link.label === "string"),
			),
			attachmentMetadata: parsed.attachmentMetadata.filter(
				(file): file is DraftAttachmentMetadata =>
					typeof file?.name === "string" &&
					typeof file.type === "string" &&
					typeof file.size === "number",
			),
			createdPostId:
				typeof parsed.createdPostId === "number"
					? parsed.createdPostId
					: null,
			savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : "",
		};
	} catch {
		let cleared = false;
		try {
			localStorage.removeItem(getDraftStorageKey());
			cleared = true;
		} catch {
			// Storage is unavailable; the page remains usable without drafts.
		}
		storageWarning = cleared
			? "The saved draft was unreadable and has been cleared."
			: "Local drafts are unavailable in this browser.";
		return null;
	}
}

function setStatus(message: string, tone: "info" | "error" = "info") {
	const status = document.getElementById("create-post-status");
	if (!status) return;
	status.textContent = message;
	status.className =
		tone === "error"
			? "border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad"
			: "border border-border bg-bg3 px-4 py-3 text-sm text-fg3";
	status.hidden = !message;
}

function getErrorMessage(error: unknown): string {
	return error instanceof Error
		? error.message
		: "Something went wrong. Please try again.";
}

function selectedDepartmentBelongsToSubject(
	subject: Subject,
	departmentId: number | null,
): boolean {
	return (
		departmentId !== null &&
		subject.departments.some((department) => department.id === departmentId)
	);
}

function renderCourseSummary() {
	const button = document.getElementById("course-picker");
	const summary = document.getElementById("selected-course");
	if (!button || !summary) return;

	if (!selectedSubject || selectedDepartmentId === null) {
		button.textContent = "Pick a course";
		summary.textContent = selectedSubject
			? "Choose the department for this course."
			: "A course is required before posting.";
		return;
	}

	button.textContent = `${selectedSubject.code} · ${selectedSubject.name}`;
	const department = selectedSubject.departments.find(
		(item) => item.id === selectedDepartmentId,
	);
	summary.textContent = department
		? `${selectedSubject.name} · ${department.name}`
		: selectedSubject.name;
}

function renderSubjectOptions() {
	const select = document.getElementById(
		"subject-select",
	) as HTMLSelectElement | null;
	if (!select) return;
	select.replaceChildren();
	const placeholder = document.createElement("option");
	placeholder.value = "";
	placeholder.textContent = "Select a course";
	select.append(placeholder);
	for (const subject of subjects) {
		const option = document.createElement("option");
		option.value = String(subject.id);
		option.textContent = `${subject.code} · ${subject.name}`;
		select.append(option);
	}
	if (selectedSubject) select.value = String(selectedSubject.id);
}

function renderDepartmentOptions() {
	const select = document.getElementById(
		"department-select",
	) as HTMLSelectElement | null;
	const wrapper = document.getElementById("department-choice");
	if (!select || !wrapper) return;

	if (!selectedSubject) {
		wrapper.hidden = true;
		select.replaceChildren();
		return;
	}

	select.replaceChildren();
	const placeholder = document.createElement("option");
	placeholder.value = "";
	placeholder.textContent = "Select a department";
	select.append(placeholder);
	for (const department of selectedSubject.departments) {
		const option = document.createElement("option");
		option.value = String(department.id);
		option.textContent = department.name;
		select.append(option);
	}
	select.value =
		selectedDepartmentId === null ? "" : String(selectedDepartmentId);
	wrapper.hidden = selectedSubject.departments.length === 0;
}

function updateCourseDialog() {
	const confirmButton = document.getElementById(
		"course-confirm",
	) as HTMLButtonElement | null;
	if (confirmButton) {
		confirmButton.disabled =
			selectedSubject === null || selectedDepartmentId === null;
	}
	renderDepartmentOptions();
}

function createIcon(name: string, className: string): HTMLElement {
	const icon = document.createElement("i");
	icon.dataset.lucide = name;
	icon.className = className;
	return icon;
}

function getLinkHost(url: string): string {
	try {
		return new URL(url).hostname;
	} catch {
		return url;
	}
}

function renderLinksList() {
	const list = document.getElementById("links-list");
	if (!list) return;
	list.replaceChildren(
		...links.map((link, index) => {
			const card = document.createElement("div");
			card.className =
				"w-full h-fit border border-border bg-bg4 p-4 flex gap-2 items-center hover:bg-bg5/80 transition-colors relative";

			const removeButton = document.createElement("button");
			removeButton.type = "button";
			removeButton.className =
				"group absolute -top-2 -right-2 w-5 h-5 flex items-center justify-center rounded-xs bg-bg5 border border-border hover:bg-bg4 transition-colors";
			removeButton.dataset.removeLink = String(index);
			removeButton.setAttribute(
				"aria-label",
				`Remove ${link.label || link.url}`,
			);
			removeButton.append(
				createIcon(
					"x",
					"w-4 h-4 text-fg5 group-hover:text-fg3 pointer-events-none transition-colors",
				),
			);
			card.append(removeButton);

			const iconContainer = document.createElement("div");
			iconContainer.className = "w-fit h-fit p-2.5 bg-bg-icon";
			iconContainer.append(createIcon("link2", "w-4 h-4 text-fg-icon"));
			card.append(iconContainer);

			const textContainer = document.createElement("div");
			textContainer.className = "flex flex-col min-w-0 flex-1";
			const label = document.createElement("p");
			label.className = "text-sm text-fg3 truncate";
			label.textContent = link.label || link.url;
			const host = document.createElement("p");
			host.className = "text-xs text-fg5 truncate";
			host.textContent = getLinkHost(link.url);
			textContainer.append(label, host);
			card.append(textContainer);
			return card;
		}),
	);
	initIcons(list);
}

function renderAttachmentsList() {
	const list = document.getElementById("attachments-list");
	if (!list) return;
	if (attachments.length === 0) {
		const empty = document.createElement("p");
		empty.className = "text-sm text-fg5 text-center";
		empty.textContent = "JPEG, PNG, or PDF · up to 3 files";
		list.replaceChildren(empty);
		return;
	}
	list.replaceChildren(
		...attachments.map((file, index) => {
			const card = document.createElement("div");
			card.className =
				"w-full h-fit border border-border bg-bg4 p-4 flex gap-2 items-center hover:bg-bg5/80 transition-colors relative";
			const removeButton = document.createElement("button");
			removeButton.type = "button";
			removeButton.className =
				"group absolute -top-2 -right-2 w-5 h-5 flex items-center justify-center rounded-xs bg-bg5 border border-border hover:bg-bg4 transition-colors";
			removeButton.dataset.removeAttachment = String(index);
			removeButton.setAttribute("aria-label", `Remove ${file.name}`);
			removeButton.append(
				createIcon(
					"x",
					"w-4 h-4 text-fg5 group-hover:text-fg3 pointer-events-none transition-colors",
				),
			);
			card.append(removeButton);

			const iconContainer = document.createElement("div");
			iconContainer.className = "w-fit h-fit p-2.5 bg-bg-icon";
			iconContainer.append(
				createIcon("paperclip", "w-4 h-4 text-fg-icon"),
			);
			card.append(iconContainer);

			const textContainer = document.createElement("div");
			textContainer.className = "flex flex-col min-w-0 flex-1";
			const name = document.createElement("p");
			name.className = "text-sm text-fg3 truncate";
			name.textContent = file.name;
			const details = document.createElement("p");
			details.className = "text-xs text-fg5 truncate";
			details.textContent = `${file.type || "Unknown type"} · ${Math.round(file.size / 1024)} KB`;
			textContainer.append(name, details);
			card.append(textContainer);
			return card;
		}),
	);
	initIcons(list);
}

function persistDraft(): boolean {
	const draft: CreatePostDraft = {
		version: DRAFT_VERSION,
		title:
			(document.getElementById("post-title") as HTMLInputElement)
				?.value ?? "",
		content: getEditorHtmlContent(),
		subjectId: selectedSubject?.id ?? null,
		departmentId: selectedDepartmentId,
		links: [...links],
		attachmentMetadata: attachments.map((file) => ({
			name: file.name,
			type: file.type,
			size: file.size,
		})),
		createdPostId,
		savedAt: new Date().toISOString(),
	};

	try {
		localStorage.setItem(getDraftStorageKey(), JSON.stringify(draft));
		return true;
	} catch {
		storageWarning =
			"This browser could not save the draft. Check storage permissions or available space.";
		return false;
	}
}

function applyStoredDraft(draft: CreatePostDraft) {
	const title = document.getElementById(
		"post-title",
	) as HTMLInputElement | null;
	if (title) title.value = draft.title;
	setEditorHtmlContent(draft.content);
	links = draft.links;
	createdPostId = draft.createdPostId;
	renderLinksList();

	if (draft.attachmentMetadata.length > 0) {
		setStatus(
			"Draft restored. Attachments are not stored locally; reselect them before posting.",
		);
	}
	if (createdPostId !== null) {
		setStatus(
			`This draft already created post ${createdPostId}. Reselect any attachments and upload them without creating another post.`,
		);
	}
}

function validateLink(urlValue: string, labelValue: string): string | null {
	const url = urlValue.trim();
	const label = labelValue.trim();
	if (!url) return "Enter a URL before adding a link.";
	if (url.length > 2048) return "Links must be 2,048 characters or fewer.";
	if (label.length > 200)
		return "Link labels must be 200 characters or fewer.";

	try {
		const parsed = new URL(url);
		if (
			(parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
			parsed.username ||
			parsed.password
		) {
			return "Links must be absolute HTTP(S) URLs without credentials.";
		}
		if (/\s/.test(url)) return "Links cannot contain whitespace.";
		const canonical = parsed.href;
		if (
			links.some((link) => {
				try {
					return new URL(link.url).href === canonical;
				} catch {
					return link.url === url;
				}
			})
		) {
			return "That link has already been added.";
		}
	} catch {
		return "Enter a valid absolute HTTP(S) URL.";
	}
	return null;
}

function bindLinks() {
	const form = document.getElementById("link-form");
	const urlInput = document.getElementById(
		"link-url",
	) as HTMLInputElement | null;
	const labelInput = document.getElementById(
		"link-label",
	) as HTMLInputElement | null;
	const list = document.getElementById("links-list");
	if (!form || !urlInput || !labelInput || !list) return;

	form.addEventListener("submit", (event) => {
		event.preventDefault();
		if (links.length >= MAX_LINKS) {
			setStatus(`You can add up to ${MAX_LINKS} links.`, "error");
			return;
		}
		const error = validateLink(urlInput.value, labelInput.value);
		if (error) {
			setStatus(error, "error");
			return;
		}
		links.push({
			url: urlInput.value.trim(),
			label: labelInput.value.trim() || null,
		});
		urlInput.value = "";
		labelInput.value = "";
		renderLinksList();
		setStatus("");
	});

	list.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>(
			"[data-remove-link]",
		);
		if (!button) return;
		const index = Number(button.dataset.removeLink);
		if (Number.isInteger(index)) links.splice(index, 1);
		renderLinksList();
	});
}

function isAllowedAttachment(file: File): boolean {
	const allowedTypes = new Set([
		"image/jpeg",
		"image/png",
		"application/pdf",
	]);
	const extension = file.name.toLowerCase().split(".").pop();
	const allowedExtensions = new Set(["jpg", "jpeg", "png", "pdf"]);
	return (
		allowedExtensions.has(extension ?? "") &&
		(file.type === "" || allowedTypes.has(file.type))
	);
}

function bindAttachments() {
	const addButton = document.getElementById("attachments-add");
	const input = document.getElementById(
		"attachments-input",
	) as HTMLInputElement | null;
	const list = document.getElementById("attachments-list");
	if (!addButton || !input || !list) return;

	addButton.addEventListener("click", () => input.click());
	input.addEventListener("change", () => {
		const selectedFiles = Array.from(input.files ?? []);
		input.value = "";
		if (selectedFiles.length === 0) return;

		const validFiles: File[] = [];
		let totalSize = attachments.reduce(
			(total, file) => total + file.size,
			0,
		);
		for (const file of selectedFiles) {
			if (attachments.length + validFiles.length >= MAX_ATTACHMENTS) {
				setStatus(
					`You can add up to ${MAX_ATTACHMENTS} attachments.`,
					"error",
				);
				break;
			}
			if (!isAllowedAttachment(file)) {
				setStatus(
					`${file.name} is not a supported JPEG, PNG, or PDF file.`,
					"error",
				);
				continue;
			}
			if (file.size > MAX_ATTACHMENT_SIZE) {
				setStatus(`${file.name} is larger than 10 MiB.`, "error");
				continue;
			}
			if (totalSize + file.size > MAX_ATTACHMENT_TOTAL_SIZE) {
				setStatus(
					"Attachments must be 10 MiB or smaller in total.",
					"error",
				);
				break;
			}
			validFiles.push(file);
			totalSize += file.size;
		}

		if (validFiles.length > 0) {
			attachments = [...attachments, ...validFiles];
			renderAttachmentsList();
			if (validFiles.length === selectedFiles.length) setStatus("");
		}
	});

	list.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>(
			"[data-remove-attachment]",
		);
		if (!button) return;
		const index = Number(button.dataset.removeAttachment);
		if (Number.isInteger(index)) attachments.splice(index, 1);
		renderAttachmentsList();
	});
}

async function uploadAttachments(postRowId: number): Promise<void> {
	if (attachments.length === 0) return;
	const formData = new FormData();
	for (const file of attachments) formData.append("file", file, file.name);
	await api.post(
		FILE.UPLOAD + `?post_id=${encodeURIComponent(String(postRowId))}`,
		formData,
	);
}

function updatePostButton() {
	const postButton = document.getElementById(
		"post-submit",
	) as HTMLButtonElement | null;
	if (!postButton) return;
	postButton.textContent =
		createdPostId === null ? "Post" : "Upload attachments";
	postButton.disabled = isSubmitting;
}

function resetAfterSuccessfulPost() {
	const form = document.getElementById(
		"create-post-form",
	) as HTMLFormElement | null;
	form?.reset();
	setEditorHtmlContent("");
	selectedSubject = null;
	selectedDepartmentId = null;
	links = [];
	attachments = [];
	createdPostId = null;
	renderCourseSummary();
	renderLinksList();
	renderAttachmentsList();
	updateCourseDialog();
}

async function handlePost() {
	if (isSubmitting) return;

	if (createdPostId !== null) {
		if (attachments.length === 0) {
			setStatus(
				"The post already exists. Reselect an attachment to retry its upload.",
				"error",
			);
			return;
		}
		isSubmitting = true;
		updatePostButton();
		try {
			await uploadAttachments(createdPostId);
			removeStoredDraft();
			const uploadedPostId = createdPostId;
			resetAfterSuccessfulPost();
			setStatus("");
			showToast(
				`Attachments uploaded and post ${uploadedPostId} is awaiting approval.`,
			);
		} catch (error) {
			persistDraft();
			setStatus(
				`Post ${createdPostId} exists, but attachments could not be uploaded. Fix the files and click Upload attachments to retry; no duplicate post will be created. ${getErrorMessage(error)}`,
				"error",
			);
		} finally {
			isSubmitting = false;
			updatePostButton();
		}
		return;
	}

	const titleInput = document.getElementById(
		"post-title",
	) as HTMLInputElement | null;
	const title = titleInput?.value.trim() ?? "";
	const content = getEditorTextContent().trim();
	if (!title) {
		setStatus("Title is required.", "error");
		return;
	}
	if (title.length > MAX_TITLE_LENGTH) {
		setStatus(
			`Title must be ${MAX_TITLE_LENGTH} characters or fewer.`,
			"error",
		);
		return;
	}
	if (!content) {
		setStatus("Description is required.", "error");
		return;
	}
	if (!selectedSubject || selectedDepartmentId === null) {
		setStatus("Choose a course and department before posting.", "error");
		return;
	}
	if (links.length > MAX_LINKS) {
		setStatus(`You can add up to ${MAX_LINKS} links.`, "error");
		return;
	}

	isSubmitting = true;
	updatePostButton();
	try {
		const response = await api.post<PostCreateResponse>(POST.BASE, {
			title,
			content: getEditorHtmlContent(),
			department_id: selectedDepartmentId,
			post_tag: String(selectedSubject.id),
			links: links.map((link) => ({
				url: link.url,
				label: link.label?.trim() || null,
			})),
		});
		if (!response?.id)
			throw new Error("The server did not return the created post ID.");
		createdPostId = Number(response.id);

		if (attachments.length > 0) {
			await uploadAttachments(createdPostId);
		}

		removeStoredDraft();
		const postedId = createdPostId;
		const hadAttachments = attachments.length > 0;
		resetAfterSuccessfulPost();
		setStatus("");
		showToast(
			hadAttachments
				? `Post ${postedId} and its attachments were submitted and are awaiting approval.`
				: `Post ${postedId} was submitted and is awaiting approval.`,
		);
	} catch (error) {
		if (createdPostId !== null) {
			persistDraft();
			setStatus(
				`Post ${createdPostId} was created, but its attachments could not be uploaded. Click Upload attachments to retry without creating another post. ${getErrorMessage(error)}`,
				"error",
			);
		} else {
			setStatus(getErrorMessage(error), "error");
		}
	} finally {
		isSubmitting = false;
		updatePostButton();
	}
}

async function loadSubjects(restoredDraft: CreatePostDraft | null) {
	try {
		subjects = await api.getCached<Subject[]>(SUBJECT.BASE);
		renderSubjectOptions();

		if (
			restoredDraft?.subjectId !== null &&
			restoredDraft?.subjectId !== undefined
		) {
			selectedSubject =
				subjects.find(
					(subject) => subject.id === restoredDraft.subjectId,
				) ?? null;
			if (selectedSubject) {
				selectedDepartmentId = selectedDepartmentBelongsToSubject(
					selectedSubject,
					restoredDraft.departmentId,
				)
					? restoredDraft.departmentId
					: selectedSubject.departments.length === 1
						? selectedSubject.departments[0].id
						: null;
			}
		}
		renderCourseSummary();
		updateCourseDialog();
	} catch (error) {
		setStatus(
			`Courses could not be loaded. ${getErrorMessage(error)}`,
			"error",
		);
	}
}

export function CreatePostPage() {
	const app = document.querySelector<HTMLDivElement>("#app")!;
	storageWarning = "";
	const restoredDraft = readStoredDraft();
	subjects = [];
	selectedSubject = null;
	selectedDepartmentId = null;
	links = [];
	attachments = [];
	createdPostId = null;
	isSubmitting = false;
	courseDialogOriginalSubject = null;
	courseDialogOriginalDepartmentId = null;
	if (restoredDraft) {
		links = restoredDraft.links;
		createdPostId = restoredDraft.createdPostId;
	}

	app.replaceChildren();
	const pageTemplate = document
		.createRange()
		.createContextualFragment(/* HTML */ `
			<div class="h-full flex flex-col">
				${header()}
				<div class="w-full flex items-start flex-1 min-h-0">
					<main class="community-scroll h-full">
						<div class="mx-auto grid w-full max-w-5xl items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
						<div class="flex min-w-0 flex-col gap-4">
							<div
								class="flex flex-wrap gap-4 justify-between items-start"
							>
								<div>
									<h1 class="text-fg1 font-medium">
										Create Post
									</h1>
									<p
										id="selected-course"
										class="text-sm text-fg5 mt-1"
									>
										A course is required before posting.
									</p>
								</div>
								<button
									type="button"
									id="course-picker"
									class="w-fit h-fit px-3 py-2 text-fg3 text-body-lg border border-border hover:bg-bg3 transition-colors"
								>
									Pick a course
								</button>
							</div>
							<div
								id="create-post-status"
								role="status"
								aria-live="polite"
								hidden
							></div>
							<form
								id="create-post-form"
								class="w-full flex flex-col gap-8 text-fg3"
							>
								<div class="flex flex-col gap-2">
									<label for="post-title" class="text-fg2"
										>Title</label
									>
									<input
										type="text"
										id="post-title"
										class="p-4 h-fit w-full border border-border bg-bg2 hover:bg-bg3/60 focus:border-fg5/60 transition-colors"
										maxlength="30"
										required
									/>
									<p class="text-xs text-fg5">
										Maximum 30 characters.
									</p>
								</div>
								${textEditor()}
								<div class="flex gap-2 w-full">
									<button
										type="button"
										id="save-draft"
										class="w-full bg-bg3 text-fg2 border border-border py-3 rounded-xs hover:opacity-90 transition-all"
									>
										Save Draft
									</button>
									<button
										type="submit"
										id="post-submit"
										class="w-full bg-fg2 text-bg3 border border-fg2 py-3 rounded-xs hover:opacity-90 transition-all"
									>
										${createdPostId === null
											? "Post"
											: "Upload attachments"}
									</button>
								</div>
							</form>
						</div>
						<div
							class="flex min-w-0 flex-col gap-4 lg:sticky lg:top-0"
						>
							${createAttachments()} ${createLinks()}
						</div>
						</div>
					</main>
				</div>
				<dialog
					id="course-dialog"
					class="m-auto w-[min(32rem,calc(100%-2rem))] border border-border bg-bg2 p-0 text-fg2 backdrop:bg-black/70"
				>
					<div class="p-6 flex flex-col gap-5">
						<div>
							<h2 class="text-lg text-fg1 font-medium">
								Choose a course
							</h2>
							<p class="text-sm text-fg5 mt-1">
								Select the course and department for your post.
							</p>
						</div>
						<label
							class="flex flex-col gap-2 text-sm text-fg3"
							for="subject-select"
						>
							Course
							<select
								id="subject-select"
								class="bg-bg4 border border-border p-3 outline-none focus:border-fg5/60"
							>
								<option value="">Loading courses…</option>
							</select>
						</label>
						<label
							id="department-choice"
							class="flex flex-col gap-2 text-sm text-fg3"
							for="department-select"
							hidden
						>
							Department
							<select
								id="department-select"
								class="bg-bg4 border border-border p-3 outline-none focus:border-fg5/60"
							></select>
						</label>
						<p
							id="course-dialog-error"
							class="text-sm text-bad"
							hidden
						></p>
						<div class="flex justify-end gap-2">
							<button
								type="button"
								id="course-cancel"
								class="px-4 py-2 border border-border text-fg3 hover:bg-bg3 transition-colors"
							>
								Cancel
							</button>
							<button
								type="button"
								id="course-confirm"
								class="px-4 py-2 bg-fg2 text-bg3 hover:opacity-90 transition-colors"
								disabled
							>
								Use course
							</button>
						</div>
					</div>
				</dialog>
			</div>
		`);
	app.append(pageTemplate);

	initTextEditor();
	initIcons();
	bindLinks();
	bindAttachments();
	renderLinksList();
	renderAttachmentsList();
	if (restoredDraft) applyStoredDraft(restoredDraft);
	if (storageWarning) setStatus(storageWarning, "error");

	const form = document.getElementById("create-post-form");
	form?.addEventListener("submit", (event) => {
		event.preventDefault();
		void handlePost();
	});

	document.getElementById("save-draft")?.addEventListener("click", () => {
		if (isSubmitting) return;
		if (persistDraft()) {
			setStatus("");
			showToast(
				attachments.length
					? "Draft saved locally. Reselect attachments when you reopen it."
					: "Draft saved locally.",
			);
		} else {
			setStatus(storageWarning, "error");
		}
	});

	const dialog = document.getElementById(
		"course-dialog",
	) as HTMLDialogElement | null;
	const subjectSelect = document.getElementById(
		"subject-select",
	) as HTMLSelectElement | null;
	const departmentSelect = document.getElementById(
		"department-select",
	) as HTMLSelectElement | null;
	const dialogError = document.getElementById("course-dialog-error");
	const restoreCourseDialogSelection = () => {
		selectedSubject = courseDialogOriginalSubject;
		selectedDepartmentId = courseDialogOriginalDepartmentId;
		renderCourseSummary();
		updateCourseDialog();
	};
	document.getElementById("course-picker")?.addEventListener("click", () => {
		if (!dialog) return;
		if (subjects.length === 0) {
			setStatus(
				"Courses are still loading. Please try again in a moment.",
				"error",
			);
			return;
		}
		courseDialogOriginalSubject = selectedSubject;
		courseDialogOriginalDepartmentId = selectedDepartmentId;
		renderSubjectOptions();
		updateCourseDialog();
		dialog.showModal();
	});
	subjectSelect?.addEventListener("change", () => {
		const subjectId = Number(subjectSelect.value);
		selectedSubject =
			subjects.find((subject) => subject.id === subjectId) ?? null;
		selectedDepartmentId =
			selectedSubject?.departments.length === 1
				? selectedSubject.departments[0].id
				: null;
		if (dialogError) dialogError.hidden = true;
		updateCourseDialog();
	});
	departmentSelect?.addEventListener("change", () => {
		selectedDepartmentId = departmentSelect.value
			? Number(departmentSelect.value)
			: null;
		updateCourseDialog();
	});
	document.getElementById("course-cancel")?.addEventListener("click", () => {
		restoreCourseDialogSelection();
		dialog?.close();
	});
	dialog?.addEventListener("cancel", (event) => {
		event.preventDefault();
		restoreCourseDialogSelection();
		dialog?.close();
	});
	document.getElementById("course-confirm")?.addEventListener("click", () => {
		if (!selectedSubject || selectedDepartmentId === null) {
			if (dialogError) {
				dialogError.textContent = "Choose a course and department.";
				dialogError.hidden = false;
			}
			return;
		}
		courseDialogOriginalSubject = selectedSubject;
		courseDialogOriginalDepartmentId = selectedDepartmentId;
		renderCourseSummary();
		dialog?.close();
		setStatus("");
	});

	void loadSubjects(restoredDraft);
	updatePostButton();
}
