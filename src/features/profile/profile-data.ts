export type ProfileStats = {
	approved_post_count: number;
	upvotes_received: number;
	downvotes_received: number;
};

export type VaultEntry = { id: number; post_id: number; label: string | null };

export function isProfileId(value: unknown): value is number {
	return (
		typeof value === "number" && Number.isSafeInteger(value) && value > 0
	);
}

export function readVaultEntries(value: unknown): VaultEntry[] {
	if (!Array.isArray(value)) throw new Error("Invalid saved posts response.");
	return value.map((row: unknown) => {
		if (typeof row !== "object" || row === null) {
			throw new Error("Invalid saved post entry.");
		}
		const { id, post_id, label } = row as Record<string, unknown>;
		if (!isProfileId(id) || !isProfileId(post_id)) {
			throw new Error("Invalid saved post entry.");
		}
		return { id, post_id, label: typeof label === "string" ? label : null };
	});
}

export const profileFields = [
	"first_name",
	"last_name",
	"course",
	"department",
	"bio",
] as const;

type ProfileField = (typeof profileFields)[number];
type ProfileFields = Partial<Record<ProfileField, string | null>>;

export function profileChanges(current: ProfileFields, fields: ProfileFields) {
	const changes: Partial<Record<ProfileField, string>> = {};
	for (const field of profileFields) {
		const entered = fields[field]?.trim() ?? "";
		const before = current[field]?.trim() ?? "";
		if (before === entered) continue;
		if (!entered && (field === "first_name" || field === "last_name")) {
			throw new Error(
				`${field === "first_name" ? "First" : "Last"} name cannot be blank.`,
			);
		}
		changes[field] = entered;
	}
	return changes;
}
