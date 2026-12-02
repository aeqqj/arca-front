import { api } from "../../../core/api/api.ts";
import { FILE, POST } from "../../../core/api/endpoints.ts";
import { normalizePost } from "../../../core/api/normalizers.ts";
import { htmlToText } from "../../../shared/utils/htmlToText.ts";
import {
	revisionUpdate,
	revisionUpload,
	validateAttachments,
} from "../post-contract.ts";
import { postHref, type CommunityPost } from "./communityPost.ts";

export function createPostEdit(
	post: CommunityPost,
	onRevision: () => void,
	onBusy: (busy: boolean) => void,
) {
	const panel = document.createElement("section");
	panel.className =
		"rounded-xs border border-border bg-bg2 p-4 text-sm sm:p-5";
	panel.hidden = true;
	panel.innerHTML = /* HTML */ `
		<h2 class="text-base font-semibold text-fg1">Edit post</h2>
		<p class="mt-1 text-fg3">
			Changes create a new revision that needs approval.
		</p>
		<p class="mt-2 text-good empty:hidden" role="status"></p>
		<a class="mt-2 inline-block text-fg-link underline" hidden
			>Open pending revision</a
		>
		<form class="mt-4 flex flex-col gap-4">
			<fieldset class="flex min-w-0 flex-col gap-4 disabled:opacity-70">
				<label class="flex flex-col gap-1 text-fg2">
					Title (up to 30 characters)
					<input
						name="title"
						class="rounded-xs border border-border bg-bg3 p-2 focus-visible:border-fg-link"
						required
						maxlength="30"
					/>
				</label>
				<label class="flex flex-col gap-1 text-fg2">
					Post body (HTML source)
					<span class="text-fg4"
						>Edit the text inside the tags to preserve formatting.
						Leave this field unchanged to keep the original
						body.</span
					>
					<textarea
						name="content"
						rows="8"
						spellcheck="false"
						class="w-full rounded-xs border border-border bg-bg3 p-2 font-mono focus-visible:outline-fg-link"
					></textarea>
				</label>
				<fieldset class="flex min-w-0 flex-col gap-1 text-fg2" hidden>
					<legend class="mb-1">Keep attachments</legend>
				</fieldset>
			</fieldset>
			<label class="flex flex-col gap-1 text-fg2">
				Add attachments
				<span class="text-fg4"
					>JPEG, PNG or PDF. Up to 3 kept and new files combined, with
					up to 10 MiB of new files.</span
				>
				<input
					name="files"
					type="file"
					accept=".jpg,.jpeg,.png,.pdf"
					multiple
					class="w-full rounded-xs border border-border bg-bg3 p-2 focus-visible:border-fg-link"
				/>
			</label>
			<p class="text-bad empty:hidden" role="alert"></p>
			<div class="flex flex-wrap gap-2">
				<button
					type="submit"
					class="rounded-xs border border-fg-link/40 px-3 py-2 text-fg-link hover:bg-fg-link/10 disabled:opacity-60"
				>
					Submit revision
				</button>
				<button
					name="cancel"
					type="button"
					class="rounded-xs border border-border px-3 py-2 text-fg2 hover:bg-bg3 disabled:opacity-60"
				>
					Cancel
				</button>
			</div>
		</form>
	`;
	const form = panel.querySelector("form")!;
	const editor = form.querySelector("fieldset")!;
	const attachmentList = editor.querySelector("fieldset")!;
	const title = editor.querySelector("input")!;
	const content = editor.querySelector("textarea")!;
	const files = form.querySelector<HTMLInputElement>('input[name="files"]')!;
	const save = form.querySelector<HTMLButtonElement>(
		'button[type="submit"]',
	)!;
	const cancel = form.querySelector<HTMLButtonElement>(
		'button[name="cancel"]',
	)!;
	const status = panel.querySelector<HTMLElement>('[role="status"]')!;
	const error = panel.querySelector<HTMLElement>('[role="alert"]')!;
	const revisionLink = panel.querySelector("a")!;
	const keep = (post.files ?? []).map((file) => {
		const label = document.createElement("label");
		label.className =
			"flex items-start gap-2 py-1 [overflow-wrap:anywhere]";
		const input = document.createElement("input");
		input.type = "checkbox";
		input.checked = true;
		input.className =
			"mt-0.5 shrink-0 accent-fg-link focus-visible:outline focus-visible:outline-fg-link";
		label.append(input, document.createTextNode(file.fileName));
		attachmentList.append(label);
		return { input, id: file.id };
	});
	attachmentList.hidden = keep.length === 0;
	title.value = post.title ?? "";
	content.value = post.content ?? "";
	const initialSource = content.value;
	let revisionRow: number | undefined;
	let busy = false;
	let locked = false;
	let complete = false;
	let trigger: HTMLButtonElement | undefined;

	function updateControls() {
		const disabled = busy || locked;
		editor.disabled = disabled || revisionRow !== undefined;
		files.disabled = disabled || complete;
		save.disabled = disabled || complete;
		save.hidden = complete;
		cancel.disabled = disabled;
		cancel.textContent = revisionRow === undefined ? "Cancel" : "Done";
		save.textContent = busy
			? revisionRow === undefined
				? "Submitting…"
				: "Uploading…"
			: revisionRow === undefined
				? "Submit revision"
				: "Retry upload";
	}

	cancel.addEventListener("click", () => {
		if (revisionRow === undefined) {
			title.value = post.title ?? "";
			content.value = initialSource;
			for (const { input } of keep) input.checked = true;
			files.value = "";
			error.textContent = "";
		}
		panel.hidden = true;
		trigger?.focus();
	});

	form.addEventListener("submit", async (event) => {
		event.preventDefault();
		if (busy || locked || complete) return;
		const retainIds = keep
			.filter(({ input }) => input.checked)
			.map(({ id }) => id);
		const uploads = Array.from(files.files ?? []);
		const invalidFiles = validateAttachments(retainIds.length, uploads);
		if (invalidFiles) {
			error.textContent = invalidFiles;
			files.focus();
			return;
		}
		if (revisionRow === undefined && !title.value.trim()) {
			error.textContent = "Enter a title for your post.";
			title.focus();
			return;
		}
		const changedSource = content.value !== initialSource;
		if (
			revisionRow === undefined &&
			changedSource &&
			!htmlToText(content.value).trim()
		) {
			error.textContent = "The post body must contain text.";
			content.focus();
			return;
		}
		if (revisionRow !== undefined && uploads.length === 0) {
			error.textContent =
				"Choose files to retry the upload, or select Done.";
			files.focus();
			return;
		}

		busy = true;
		onBusy(true);
		updateControls();
		error.textContent = "";
		try {
			if (revisionRow === undefined) {
				const update = revisionUpdate(post, {
					title: title.value,
					content: changedSource
						? content.value
						: (post.content ?? ""),
					retainIds,
				});
				const revision: CommunityPost = normalizePost(
					await api.put<unknown>(POST.BY_ID(String(post.id)), update),
				);
				if (!panel.isConnected) return;
				if (!Number.isSafeInteger(revision.id) || revision.id <= 0)
					throw new Error("Missing revision ID");
				revisionRow = revision.id;
				revisionLink.href = postHref(revisionRow);
				status.textContent =
					revision.version === undefined
						? "Revision submitted for approval."
						: `Version ${revision.version} submitted for approval.`;
				updateControls();
				onRevision();
			}
			if (uploads.length) {
				await api.post(
					FILE.UPLOAD,
					revisionUpload(revisionRow, uploads),
				);
				if (!panel.isConnected) return;
				status.textContent += " Attachments uploaded.";
			}
			complete = true;
			files.value = "";
			files.closest("label")!.hidden = true;
			revisionLink.hidden = false;
			revisionLink.focus();
		} catch (cause) {
			if (!panel.isConnected) return;
			const reason =
				cause instanceof Error ? cause.message : "Try again.";
			if (revisionRow === undefined) {
				error.textContent = `Could not submit the revision. ${reason}`;
			} else {
				revisionLink.hidden = false;
				error.textContent = `The revision was submitted, but the upload could not be confirmed. Check the pending revision or retry the upload. ${reason}`;
			}
		} finally {
			if (panel.isConnected) {
				busy = false;
				onBusy(false);
				updateControls();
			}
		}
	});

	return {
		panel,
		lock(value: boolean) {
			locked = value;
			updateControls();
		},
		open(button: HTMLButtonElement) {
			trigger = button;
			panel.hidden = false;
			if (revisionRow === undefined) title.focus();
			else revisionLink.focus();
		},
	};
}
