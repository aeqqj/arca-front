import { api, ApiError } from "../../../core/api/api.ts";
import {
	invalidateSessionUser,
	type SessionUser,
} from "../../../core/auth/session.ts";
import { showToast } from "../../../shared/components/toast.ts";
import { profileChanges, profileFields } from "../profile-data.ts";
import { profileButtonStyle } from "./profile.ts";
import { renderProfileTemplate } from "./profile-template.ts";

const inputStyle =
	"min-w-0 rounded-xs border border-border bg-bg3 px-3 py-2 text-fg1";
const pictureLimit = 10 * 1024 * 1024;
const mediaTypes = "image/jpeg,image/png,image/webp";

export function mountProfileEditor(
	actions: HTMLElement,
	host: HTMLElement,
	initialUser: SessionUser,
	onChange: (user: SessionUser) => void,
) {
	const toggle = document.createElement("button");
	toggle.type = "button";
	toggle.className = profileButtonStyle;
	toggle.textContent = "Edit profile";
	toggle.setAttribute("aria-controls", host.id);
	toggle.setAttribute("aria-expanded", "false");
	actions.append(toggle);
	host.hidden = true;
	renderProfileTemplate(
		host,
		/* HTML */ `
			<div
				class="flex flex-col gap-5 rounded-md border border-border bg-bg2 p-4 sm:p-5"
			>
				<form
					data-profile-fields
					class="flex flex-col gap-3"
					aria-labelledby="profile-edit-heading"
				>
					<h2
						id="profile-edit-heading"
						class="text-title-md font-medium"
					>
						Edit profile
					</h2>
					<fieldset
						class="grid min-w-0 gap-3 text-body-md sm:grid-cols-2"
					>
						<label class="flex flex-col gap-1.5"
							>First name
							<input
								name="first_name"
								autocomplete="given-name"
								maxlength="255"
								class="${inputStyle}"
							/>
						</label>
						<label class="flex flex-col gap-1.5"
							>Last name
							<input
								name="last_name"
								autocomplete="family-name"
								maxlength="255"
								class="${inputStyle}"
							/>
						</label>
						<label class="flex flex-col gap-1.5"
							>Course
							<input
								name="course"
								maxlength="24"
								class="${inputStyle}"
							/>
						</label>
						<label class="flex flex-col gap-1.5"
							>Department
							<input
								name="department"
								maxlength="255"
								class="${inputStyle}"
							/>
						</label>
						<label class="flex flex-col gap-1.5 sm:col-span-2"
							>Bio (up to 50 characters)
							<textarea
								name="bio"
								maxlength="50"
								rows="2"
								class="${inputStyle}"
							></textarea>
						</label>
					</fieldset>
					<button class="${profileButtonStyle}" type="submit">
						Save profile
					</button>
					<p
						data-feedback
						role="status"
						class="text-body-md empty:hidden"
					></p>
				</form>
				<div
					class="grid gap-4 border-t border-border pt-4 sm:grid-cols-2"
				>
					${mediaForm("Avatar", "profile-picture")}
					${mediaForm("Cover", "cover-picture")}
				</div>
			</div>
		`,
	);

	const form = host.querySelector<HTMLFormElement>("[data-profile-fields]")!;
	const remove = host.querySelector<HTMLButtonElement>(
		"[data-remove-cover]",
	)!;
	let user = initialUser;
	let busy = false;
	const controls = [
		...host.querySelectorAll<
			HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement
		>("input, textarea, button"),
		toggle,
	];
	const refill = () => {
		for (const field of profileFields) {
			const input = form.elements.namedItem(field) as
				| HTMLInputElement
				| HTMLTextAreaElement;
			input.value = user[field] ?? "";
		}
		remove.hidden = !user.cover_picture;
	};
	refill();

	toggle.addEventListener("click", () => {
		host.hidden = !host.hidden;
		toggle.textContent = host.hidden ? "Edit profile" : "Close editor";
		toggle.setAttribute("aria-expanded", String(!host.hidden));
		if (!host.hidden)
			(form.elements.namedItem("first_name") as HTMLInputElement).focus();
	});

	async function mutate(
		activeForm: HTMLFormElement,
		action: () => Promise<string | undefined>,
	) {
		if (busy) return;
		busy = true;
		const feedback =
			activeForm.querySelector<HTMLElement>("[data-feedback]")!;
		feedback.classList.remove("text-bad");
		feedback.classList.add("text-fg3");
		feedback.textContent = "Saving…";
		controls.forEach((control) => {
			control.disabled = true;
		});
		try {
			const success = await action();
			feedback.textContent = success ? "" : "No changes to save.";
			if (success && host.isConnected) showToast(success);
		} catch (error) {
			feedback.classList.replace("text-fg3", "text-bad");
			feedback.textContent =
				error instanceof ApiError ||
				(error instanceof Error && !(error instanceof TypeError))
					? error.message
					: "Could not save changes. Try again.";
		} finally {
			busy = false;
			controls.forEach((control) => {
				control.disabled = false;
			});
		}
	}

	function update(next: SessionUser) {
		user = next;
		invalidateSessionUser();
		if (host.isConnected) onChange(next);
		remove.hidden = !user.cover_picture;
	}

	form.addEventListener("submit", (event) => {
		event.preventDefault();
		const values = new FormData(form);
		void mutate(form, async () => {
			const changes = profileChanges(user, {
				first_name: String(values.get("first_name") ?? ""),
				last_name: String(values.get("last_name") ?? ""),
				course: String(values.get("course") ?? ""),
				department: String(values.get("department") ?? ""),
				bio: String(values.get("bio") ?? ""),
			});
			if (!Object.keys(changes).length) return;
			const next = await api.patch<SessionUser>(
				"/api/v1/user/me",
				changes,
			);
			if (next?.id !== user.id)
				throw new Error("Could not read the updated profile.");
			update(next);
			refill();
			return "Profile saved.";
		});
	});

	for (const [kind, field] of [
		["profile-picture", "profile_picture"],
		["cover-picture", "cover_picture"],
	] as const) {
		const picture = host.querySelector<HTMLFormElement>(
			`[data-media="${kind}"]`,
		)!;
		const input =
			picture.querySelector<HTMLInputElement>("input[type=file]")!;
		picture.addEventListener("submit", (event) => {
			event.preventDefault();
			const file = input.files?.[0];
			void mutate(picture, async () => {
				if (
					!file ||
					!file.size ||
					!/\.(jpe?g|png|webp)$/i.test(file.name) ||
					(file.type && !mediaTypes.split(",").includes(file.type))
				) {
					throw new Error("Choose a JPEG, PNG, or WebP image.");
				}
				if (file.size > pictureLimit)
					throw new Error("Choose an image under 10 MiB.");
				const body = new FormData();
				body.set("file", file);
				const result = await api.put<Record<typeof field, string>>(
					`/api/v1/user/${user.id}/${kind}`,
					body,
				);
				if (typeof result?.[field] !== "string" || !result[field]) {
					throw new Error("Could not read the updated image.");
				}
				update({ ...user, [field]: result[field] });
				input.value = "";
				return kind === "profile-picture"
					? "Avatar updated."
					: "Cover updated.";
			});
		});
		if (kind === "cover-picture") {
			remove.addEventListener("click", () => {
				if (busy || !window.confirm("Remove your cover image?")) return;
				void mutate(picture, async () => {
					await api.delete(`/api/v1/user/${user.id}/cover-picture`);
					// The response omits the field when there is no cover.
					const next = { ...user };
					delete next.cover_picture;
					update(next);
					return "Cover removed.";
				});
			});
		}
	}
}

function mediaForm(name: string, kind: "profile-picture" | "cover-picture") {
	return /* HTML */ `
		<form
			data-media="${kind}"
			class="flex min-w-0 flex-col gap-2 text-body-md"
		>
			<label class="flex min-w-0 flex-col items-start gap-2">
				<span class="font-medium">${name}</span>
				<input
					type="file"
					accept="${mediaTypes}"
					class="w-full min-w-0 rounded-xs border border-border p-2 text-fg3 file:mr-2 file:text-fg1"
				/>
			</label>
			<p class="text-fg4">JPEG, PNG, or WebP · up to 10 MiB</p>
			<div class="flex flex-wrap gap-2">
				<button class="${profileButtonStyle}" type="submit">
					Upload ${name.toLowerCase()}
				</button>
				${kind === "cover-picture"
					? `<button class="${profileButtonStyle}" type="button" data-remove-cover>Remove cover</button>`
					: ""}
			</div>
			<p
				data-feedback
				role="status"
				class="text-body-md empty:hidden"
			></p>
		</form>
	`;
}
