import { api, ApiError, apiUrl } from "../../../core/api/api.ts";
import {
	getCurrentUser,
	patchSessionUser,
	type SessionUser,
} from "../../../core/auth/session.ts";
import { openImageCropModal } from "../../../shared/components/imageCropModal.ts";
import { showToast } from "../../../shared/components/toast.ts";

export const profileButtonStyle =
	"inline-flex min-h-10 w-fit items-center justify-center gap-2 rounded-xs border border-border bg-bg2 px-3.5 py-2 text-body-md font-medium text-fg2 transition-colors hover:bg-bg3 hover:text-fg1 disabled:cursor-not-allowed disabled:opacity-50";

const pictureLimit = 10 * 1024 * 1024;
const mediaAccept = "image/jpeg,image/png,image/webp";
const allowedMimeTypes = new Set([
	"image/jpeg",
	"image/jpg",
	"image/png",
	"image/webp",
]);

export function profile(own = false) {
	return /* HTML */ `
		<section
			class="arca-card w-full min-w-0 overflow-hidden"
		>
			<div class="relative">
				${own
					? /* HTML */ `
						<div class="group/cover relative">
							<div
								data-cover
								class="h-44 w-full bg-[radial-gradient(ellipse_75%_80%_at_75%_0%,rgba(125,211,252,0.12),transparent_70%),radial-gradient(rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(135deg,#09090b,#111115,#08080a)] [background-size:100%_100%,18px_18px,100%_100%] sm:h-60"
							></div>
							<button
								type="button"
								data-edit-cover
								aria-label="Change cover image"
								class="absolute inset-0 z-10 flex cursor-pointer items-center justify-center bg-black/0 transition-colors duration-200 group-hover/cover:bg-black/40 focus-visible:bg-black/40 focus-visible:outline-none disabled:cursor-wait"
							>
								<span
									data-cover-status
									class="translate-y-1 rounded-xs bg-bg1/85 px-2.5 py-1 text-xs font-medium text-fg1 opacity-0 backdrop-blur-xs transition-all duration-200 group-hover/cover:translate-y-0 group-hover/cover:opacity-100 group-focus-visible/cover:translate-y-0 group-focus-visible/cover:opacity-100"
								>
									Change cover
								</span>
								<span
									class="pointer-events-none absolute top-3 right-3 grid size-8 place-items-center rounded-xs border border-border/80 bg-bg1/85 text-fg2 shadow-sm backdrop-blur-xs transition-all duration-200 group-hover/cover:scale-105 group-hover/cover:border-fg4 group-hover/cover:bg-bg1 group-hover/cover:text-fg1"
								>
									<i
										data-lucide="pencil"
										class="size-3.5"
										aria-hidden="true"
									></i>
								</span>
							</button>
							<button
								type="button"
								data-remove-cover
								hidden
								aria-label="Remove cover image"
								title="Remove cover"
								class="absolute top-3 right-12 z-20 grid size-8 cursor-pointer place-items-center rounded-xs border border-border/80 bg-bg1/85 text-fg3 opacity-100 shadow-sm backdrop-blur-xs transition-all duration-200 hover:border-bad/50 hover:bg-bg1 hover:text-bad sm:opacity-0 sm:group-hover/cover:opacity-100 focus-visible:opacity-100 disabled:cursor-not-allowed disabled:opacity-40"
							>
								<i
									data-lucide="x"
									class="size-3.5"
									aria-hidden="true"
								></i>
							</button>
							<input
								type="file"
								data-cover-input
								aria-label="Upload cover image"
								accept="${mediaAccept}"
								class="sr-only"
								tabindex="-1"
							/>
						</div>
					`
					: /* HTML */ `
						<div
							data-cover
							class="h-44 w-full bg-gradient-to-br from-bg3 via-bg4 to-bg3 sm:h-60"
						></div>
					`}
				${own
					? /* HTML */ `
						<div
							class="absolute -bottom-11 left-5 z-20 size-22 sm:-bottom-12 sm:left-6 sm:size-24"
						>
							<button
								type="button"
								data-edit-avatar
								aria-label="Change profile picture"
								class="group/avatar relative block size-full cursor-pointer overflow-hidden rounded-xs border border-border bg-bg4 ring-4 ring-bg2 transition-colors focus-visible:outline-none disabled:cursor-wait"
							>
								<span
									data-avatar
									class="grid size-full place-items-center text-2xl font-semibold text-fg1"
								></span>
								<span
									class="pointer-events-none absolute inset-0 bg-black/0 transition-colors duration-200 group-hover/avatar:bg-black/45 group-focus-visible/avatar:bg-black/45"
								></span>
								<span
									class="pointer-events-none absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-xs border border-border/80 bg-bg1/90 text-fg2 shadow-sm transition-all duration-200 group-hover/avatar:scale-105 group-hover/avatar:border-fg4 group-hover/avatar:bg-bg1 group-hover/avatar:text-fg1"
								>
									<i
										data-lucide="pencil"
										class="size-3"
										aria-hidden="true"
									></i>
								</span>
							</button>
							<input
								type="file"
								data-avatar-input
								aria-label="Upload profile picture"
								accept="${mediaAccept}"
								class="sr-only"
								tabindex="-1"
							/>
						</div>
					`
					: /* HTML */ `
						<div
							data-avatar
							class="absolute -bottom-11 left-5 z-20 grid size-22 place-items-center overflow-hidden rounded-xs border border-border bg-bg4 text-2xl font-semibold text-fg1 ring-4 ring-bg2 sm:-bottom-12 sm:left-6 sm:size-24"
						></div>
					`}
			</div>
			<div class="flex flex-col gap-3 px-5 pb-5 pt-3 sm:px-6 sm:pb-6">
				<div
					data-profile-actions
					class="flex min-h-10 w-full items-center justify-end gap-2"
				></div>
				<div class="flex flex-col gap-1">
					<h1
						data-profile-name
						class="text-2xl font-semibold tracking-tight text-fg1 [overflow-wrap:anywhere]"
					></h1>
					<div
						class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5"
					>
						<p
							data-profile-meta
							class="min-w-0 text-body-md text-fg4 empty:hidden [overflow-wrap:anywhere]"
						></p>
						<p
							data-profile-email
							class="ml-auto text-right text-xs text-fg5 empty:hidden [overflow-wrap:anywhere]"
						></p>
					</div>
				</div>
				<p
					data-profile-bio
					class="max-w-prose whitespace-pre-wrap text-body-md leading-6 text-fg3 empty:hidden [overflow-wrap:anywhere]"
				></p>
				<div
					class="mt-1 flex flex-col gap-2 border-t border-border/70 pt-3.5 text-xs text-fg4 sm:flex-row sm:items-center sm:justify-between"
				>
					<div
						data-profile-stats
						class="flex flex-wrap items-center gap-x-4 gap-y-1.5"
					></div>
					<time
						data-profile-joined
						class="shrink-0 text-fg5"
						hidden
					></time>
				</div>
			</div>
		</section>
	`;
}

function revokeBlobUrl(slot: HTMLElement) {
	const existing = slot.dataset.blobUrl;
	if (existing) {
		URL.revokeObjectURL(existing);
		delete slot.dataset.blobUrl;
	}
}

function setPicture(
	slot: HTMLElement,
	path: string,
	storageKey: string | null | undefined,
	fallback: string,
	cover = false,
	forceReload = false,
) {
	if (!forceReload && storageKey && slot.dataset.pictureKey === storageKey) {
		return;
	}
	revokeBlobUrl(slot);
	slot.dataset.pictureKey = storageKey ?? "";
	slot.textContent = fallback;
	if (!storageKey) return;

	const cacheBuster = `${path}?v=${Date.now()}`;
	const img = document.createElement("img");
	img.alt = "";
	img.width = cover ? 672 : 96;
	img.height = cover ? 192 : 96;
	img.className = `size-full object-cover ${cover ? "object-center" : ""}`;

	let triedAuthenticated = false;
	img.addEventListener("error", () => {
		if (img.parentElement !== slot) return;
		if (!triedAuthenticated) {
			triedAuthenticated = true;
			void api
				.download(cacheBuster)
				.then((blob) => {
					if (!blob.size || img.parentElement !== slot) {
						throw new Error("Empty image");
					}
					const objectUrl = URL.createObjectURL(blob);
					slot.dataset.blobUrl = objectUrl;
					img.src = objectUrl;
				})
				.catch(() => {
					if (img.parentElement !== slot) return;
					slot.textContent = fallback;
					delete slot.dataset.pictureKey;
				});
			return;
		}
		slot.textContent = fallback;
		delete slot.dataset.pictureKey;
	});

	img.src = apiUrl(cacheBuster);
	slot.replaceChildren(img);
}

export function updateProfileSummary(
	section: HTMLElement,
	user: SessionUser,
	forceReloadMedia = false,
) {
	const names = [user.first_name?.trim(), user.last_name?.trim()].filter(
		Boolean,
	);
	section.querySelector("[data-profile-name]")!.textContent =
		names.join(" ") || "Community member";
	section.querySelector("[data-profile-meta]")!.textContent = [
		user.course?.trim(),
		user.department?.trim(),
	]
		.filter(Boolean)
		.join(" · ");
	section.querySelector("[data-profile-bio]")!.textContent = user.bio ?? "";
	const emailEl = section.querySelector<HTMLElement>("[data-profile-email]");
	if (emailEl) {
		emailEl.textContent = user.email?.trim() ?? "";
	}

	const media = `/api/v1/user/${user.id}`;
	setPicture(
		section.querySelector<HTMLElement>("[data-avatar]")!,
		`${media}/profile-picture`,
		user.profile_picture,
		names
			.map((name) => Array.from(name ?? "")[0])
			.join("")
			.toLocaleUpperCase() || "?",
		false,
		forceReloadMedia,
	);
	setPicture(
		section.querySelector<HTMLElement>("[data-cover]")!,
		`${media}/cover-picture`,
		user.cover_picture,
		"",
		true,
		forceReloadMedia,
	);

	const removeCoverBtn = section.querySelector<HTMLButtonElement>(
		"[data-remove-cover]",
	);
	if (removeCoverBtn) {
		removeCoverBtn.hidden = !user.cover_picture;
	}

	const joined = section.querySelector<HTMLTimeElement>(
		"[data-profile-joined]",
	)!;
	const date = user.created_at ? new Date(user.created_at) : null;
	joined.hidden = !date || !Number.isFinite(date.getTime());
	if (!joined.hidden && date) {
		joined.dateTime = date.toISOString();
		joined.textContent = `Joined ${new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" }).format(date)}`;
	}
}

function validateImageFile(file: File | undefined): asserts file is File {
	if (
		!file ||
		!file.size ||
		!/\.(jpe?g|png|webp)$/i.test(file.name) ||
		(file.type && !allowedMimeTypes.has(file.type.toLowerCase()))
	) {
		throw new Error("Choose a JPEG, PNG, or WebP image.");
	}
	if (file.size > pictureLimit) {
		throw new Error("Choose an image under 10 MiB.");
	}
}

export function bindProfileMediaControls(
	section: HTMLElement,
	initialUser: SessionUser,
	onChange: (user: SessionUser, forceReload: boolean) => void,
) {
	let user = initialUser;
	let uploading = false;

	const editAvatar = section.querySelector<HTMLButtonElement>(
		"[data-edit-avatar]",
	);
	const avatarInput = section.querySelector<HTMLInputElement>(
		"[data-avatar-input]",
	);
	const editCover = section.querySelector<HTMLButtonElement>(
		"[data-edit-cover]",
	);
	const coverInput =
		section.querySelector<HTMLInputElement>("[data-cover-input]");
	const coverStatus = section.querySelector<HTMLElement>(
		"[data-cover-status]",
	);
	const removeCover = section.querySelector<HTMLButtonElement>(
		"[data-remove-cover]",
	);

	const setBusy = (next: boolean, label?: string) => {
		uploading = next;
		if (editAvatar) editAvatar.disabled = next;
		if (editCover) editCover.disabled = next;
		if (removeCover) removeCover.disabled = next;
		if (coverStatus) {
			coverStatus.textContent = next && label ? label : "Change cover";
		}
	};

	const uploadMedia = async (
		kind: "profile-picture" | "cover-picture",
		field: "profile_picture" | "cover_picture",
		input: HTMLInputElement,
	) => {
		if (uploading) return;
		const file = input.files?.[0];
		if (!file) return;

		try {
			validateImageFile(file);
		} catch (error) {
			input.value = "";
			showToast(
				error instanceof Error
					? error.message
					: "Choose a valid image file.",
			);
			return;
		}
		input.value = "";

		const cropped = await openImageCropModal(
			file,
			kind === "profile-picture"
				? {
						title: "Crop profile picture",
						aspect: 1,
						outputWidth: 512,
						outputHeight: 512,
					}
				: {
						title: "Crop cover image",
						aspect: 3,
						outputWidth: 1500,
						outputHeight: 500,
					},
		);
		if (!cropped) return;

		const prevUser = { ...user };
		const previewUrl = URL.createObjectURL(cropped);
		if (kind === "profile-picture") {
			const avatarHost = section.querySelector<HTMLElement>("[data-avatar]");
			if (avatarHost) {
				const img = document.createElement("img");
				img.src = previewUrl;
				img.alt = "Profile picture";
				img.className = "size-full object-cover";
				avatarHost.replaceChildren(img);
			}
			document
				.querySelectorAll<HTMLElement>("[data-profile-avatar-slot]")
				.forEach((slot) => {
					slot.querySelector("img[data-profile-avatar-img]")?.remove();
					const img = document.createElement("img");
					img.src = previewUrl;
					img.alt = "";
					img.width = 32;
					img.height = 32;
					img.setAttribute("data-profile-avatar-img", "");
					img.className = "absolute inset-0 size-full object-cover";
					slot.append(img);
				});
		} else {
			const coverHost = section.querySelector<HTMLElement>("[data-cover]");
			if (coverHost) {
				const img = document.createElement("img");
				img.src = previewUrl;
				img.alt = "Profile cover";
				img.className = "size-full object-cover";
				coverHost.replaceChildren(img);
			}
			if (removeCover) removeCover.hidden = false;
		}

		setBusy(true, kind === "cover-picture" ? "Saving…" : undefined);
		try {
			const body = new FormData();
			body.set("file", cropped);
			const result = await api.put<Record<string, unknown> | undefined>(
				`/api/v1/user/${user.id}/${kind}`,
				body,
			);

			let nextKey =
				typeof result?.[field] === "string" && result[field]
					? (result[field] as string)
					: undefined;

			if (!nextKey) {
				const refreshed = await getCurrentUser(true).catch(() => null);
				if (refreshed && refreshed.id === user.id) {
					user = refreshed;
					nextKey = refreshed[field] ?? String(Date.now());
				} else {
					nextKey = String(Date.now());
				}
			}

			user = { ...user, [field]: nextKey };
			patchSessionUser({ [field]: nextKey });
			showToast(
				kind === "profile-picture"
					? "Profile picture updated."
					: "Cover image updated.",
			);
		} catch (error) {
			URL.revokeObjectURL(previewUrl);
			user = prevUser;
			if (section.isConnected) onChange(prevUser, true);
			const message =
				error instanceof ApiError ||
				(error instanceof Error && !(error instanceof TypeError))
					? error.message
					: "Could not upload image. Try again.";
			showToast(message, "error");
		} finally {
			input.value = "";
			setBusy(false);
		}
	};

	editAvatar?.addEventListener("click", () => {
		if (!uploading) avatarInput?.click();
	});

	avatarInput?.addEventListener("change", () => {
		void uploadMedia("profile-picture", "profile_picture", avatarInput);
	});

	editCover?.addEventListener("click", () => {
		if (!uploading) coverInput?.click();
	});

	coverInput?.addEventListener("change", () => {
		void uploadMedia("cover-picture", "cover_picture", coverInput);
	});

	removeCover?.addEventListener("click", (event) => {
		event.stopPropagation();
		if (uploading || !window.confirm("Remove your cover image?")) return;
		const prevUser = { ...user };
		const optimistic = { ...user };
		delete optimistic.cover_picture;
		user = optimistic;
		patchSessionUser({ cover_picture: null });
		if (section.isConnected) onChange(user, true);

		setBusy(true, "Removing…");
		void (async () => {
			try {
				await api.delete(`/api/v1/user/${prevUser.id}/cover-picture`);
				showToast("Cover removed.");
			} catch (error) {
				user = prevUser;
				patchSessionUser({
					cover_picture: prevUser.cover_picture ?? null,
				});
				if (section.isConnected) onChange(prevUser, true);
				const message =
					error instanceof ApiError ||
					(error instanceof Error && !(error instanceof TypeError))
						? error.message
						: "Could not remove cover image.";
				showToast(message, "error");
			} finally {
				setBusy(false);
			}
		})();
	});

	return {
		syncUser(next: SessionUser) {
			user = next;
		},
	};
}
