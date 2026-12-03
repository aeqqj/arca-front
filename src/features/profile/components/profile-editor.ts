import { api, ApiError } from "../../../core/api/api.ts";
import {
	patchSessionUser,
	type SessionUser,
} from "../../../core/auth/session.ts";
import { showToast } from "../../../shared/components/toast.ts";
import { initIcons } from "../../../shared/icons.ts";
import { profileChanges, profileFields } from "../profile-data.ts";
import { profileButtonStyle } from "./profile.ts";
import { renderProfileTemplate } from "./profile-template.ts";

const inputStyle =
	"min-h-10 w-full min-w-0 rounded-xs border border-border bg-bg3 px-3.5 py-2 text-body-md text-fg1 placeholder:text-fg-placeholder transition-colors hover:bg-bg4/60 focus-visible:border-fg3 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-fg4";
const primaryButtonStyle =
	"inline-flex min-h-10 w-fit items-center justify-center rounded-xs bg-fg1 px-4 py-2 text-body-md font-medium text-bg1 transition-colors hover:bg-fg2 disabled:cursor-not-allowed disabled:opacity-50";
const maxBioLength = 50;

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
	toggle.setAttribute("aria-haspopup", "dialog");
	actions.append(toggle);
	host.hidden = false;

	renderProfileTemplate(
		host,
		/* HTML */ `
			<dialog
				id="profile-edit-dialog"
				aria-labelledby="profile-edit-heading"
				class="arca-modal max-h-[90dvh] w-[min(32rem,calc(100%-2rem))]"
			>
				<div class="flex max-h-[90dvh] flex-col">
					<header
						class="flex shrink-0 items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6"
					>
						<div class="min-w-0">
							<h2
								id="profile-edit-heading"
								class="text-lg font-semibold tracking-tight text-fg1"
							>
								Edit profile
							</h2>
							<p class="mt-0.5 text-xs text-fg4">
								Update your public profile details.
							</p>
						</div>
						<button
							type="button"
							data-close-modal
							aria-label="Close edit profile dialog"
							class="grid size-9 shrink-0 place-items-center rounded-xs text-fg4 transition-colors hover:bg-bg3 hover:text-fg1 disabled:opacity-40"
						>
							<i
								data-lucide="x"
								class="size-4"
								aria-hidden="true"
							></i>
						</button>
					</header>

					<div
						class="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-4 sm:px-6"
					>
						<form
							data-profile-fields
							class="flex flex-col gap-3.5"
							aria-labelledby="profile-edit-heading"
						>
							<fieldset
								class="grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-2"
							>
								<label
									class="flex flex-col gap-1.5 text-xs font-medium text-fg3"
									>First name
									<input
										name="first_name"
										autocomplete="given-name"
										maxlength="255"
										placeholder="First name"
										class="${inputStyle}"
									/>
								</label>
								<label
									class="flex flex-col gap-1.5 text-xs font-medium text-fg3"
									>Last name
									<input
										name="last_name"
										autocomplete="family-name"
										maxlength="255"
										placeholder="Last name"
										class="${inputStyle}"
									/>
								</label>
								<label
									class="flex flex-col gap-1.5 text-xs font-medium text-fg3"
									>Course
									<input
										name="course"
										maxlength="24"
										placeholder="e.g. BSCS"
										class="${inputStyle}"
									/>
								</label>
								<label
									class="flex flex-col gap-1.5 text-xs font-medium text-fg3"
									>Department
									<input
										name="department"
										maxlength="255"
										placeholder="e.g. DCISM"
										class="${inputStyle}"
									/>
								</label>
								<div class="flex flex-col gap-1.5 sm:col-span-2">
									<div
										class="flex items-baseline justify-between gap-2"
									>
										<label
											for="profile-bio-input"
											class="text-xs font-medium text-fg3"
											>Bio</label
										>
										<span
											data-bio-count
											class="text-xs tabular-nums text-fg4"
											>0 / ${maxBioLength}</span
										>
									</div>
									<textarea
										id="profile-bio-input"
										name="bio"
										maxlength="${maxBioLength}"
										rows="2"
										placeholder="Short bio about your courses or interests"
										class="${inputStyle} min-h-16 resize-none"
									></textarea>
								</div>
							</fieldset>

							<div
								class="flex flex-wrap items-center justify-between gap-3 pt-1"
							>
								<p
									data-feedback
									role="status"
									class="min-w-0 text-body-md empty:hidden"
								></p>
								<div class="ml-auto flex items-center gap-2">
									<button
										type="button"
										data-close-modal
										class="${profileButtonStyle}"
									>
										Cancel
									</button>
									<button
										class="${primaryButtonStyle}"
										type="submit"
									>
										Save changes
									</button>
								</div>
							</div>
						</form>
					</div>
				</div>
			</dialog>
		`,
	);
	initIcons(host);

	const dialog = host.querySelector<HTMLDialogElement>(
		"#profile-edit-dialog",
	)!;
	const form = host.querySelector<HTMLFormElement>("[data-profile-fields]")!;
	const bioInput = form.elements.namedItem("bio") as HTMLTextAreaElement;
	const bioCount = host.querySelector<HTMLElement>("[data-bio-count]")!;
	let user = initialUser;
	let busy = false;
	const controls = [
		...host.querySelectorAll<
			HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement
		>("input, textarea, button"),
		toggle,
	];

	const updateBioCount = () => {
		bioCount.textContent = `${bioInput.value.length} / ${maxBioLength}`;
	};
	bioInput.addEventListener("input", updateBioCount);

	const refill = () => {
		for (const field of profileFields) {
			const input = form.elements.namedItem(field) as
				| HTMLInputElement
				| HTMLTextAreaElement;
			input.value = user[field] ?? "";
		}
		updateBioCount();
		host.querySelectorAll<HTMLElement>("[data-feedback]").forEach((node) => {
			node.textContent = "";
		});
	};
	refill();

	const closeDialog = () => {
		if (busy || !dialog.open) return;
		dialog.close();
	};

	toggle.addEventListener("click", () => {
		refill();
		dialog.showModal();
		(form.elements.namedItem("first_name") as HTMLInputElement).focus();
	});

	host.querySelectorAll<HTMLButtonElement>("[data-close-modal]").forEach(
		(btn) => btn.addEventListener("click", closeDialog),
	);

	dialog.addEventListener("cancel", (event) => {
		if (busy) event.preventDefault();
	});

	dialog.addEventListener("click", (event) => {
		if (event.target === dialog) closeDialog();
	});

	form.addEventListener("submit", (event) => {
		event.preventDefault();
		if (busy) return;
		busy = true;
		const values = new FormData(form);
		const feedback = form.querySelector<HTMLElement>("[data-feedback]")!;
		feedback.classList.remove("text-bad");
		feedback.classList.add("text-fg3");
		feedback.textContent = "Saving…";
		controls.forEach((control) => {
			control.disabled = true;
		});

		void (async () => {
			try {
				const changes = profileChanges(user, {
					first_name: String(values.get("first_name") ?? ""),
					last_name: String(values.get("last_name") ?? ""),
					course: String(values.get("course") ?? ""),
					department: String(values.get("department") ?? ""),
					bio: String(values.get("bio") ?? ""),
				});
				if (!Object.keys(changes).length) {
					feedback.textContent = "No changes to save.";
					return;
				}
				const prevUser = { ...user };
				const optimisticUser: SessionUser = { ...user, ...changes };
				user = optimisticUser;
				patchSessionUser(changes);
				if (host.isConnected) onChange(optimisticUser);
				dialog.close();

				try {
					const next = await api.patch<SessionUser>(
						"/api/v1/user/me",
						changes,
					);
					if (next?.id !== prevUser.id)
						throw new Error("Could not read the updated profile.");
					user = next;
					patchSessionUser(next);
					if (host.isConnected) onChange(next);
					refill();
					showToast("Profile saved.");
				} catch (patchError) {
					user = prevUser;
					patchSessionUser(prevUser);
					if (host.isConnected) onChange(prevUser);
					refill();
					const msg =
						patchError instanceof ApiError ||
						(patchError instanceof Error &&
							!(patchError instanceof TypeError))
							? patchError.message
							: "Could not save changes. Try again.";
					showToast(msg, "error");
				}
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
		})();
	});

	return {
		syncUser(next: SessionUser) {
			user = next;
		},
	};
}
