import assert from "node:assert/strict";
import { test } from "node:test";
import {
	isProfileId,
	profileChanges,
	readVaultEntries,
} from "../src/features/profile/profile-data.ts";

test("profile IDs must be positive safe integers", () => {
	assert.equal(isProfileId(1), true);
	for (const id of [0, -2, 2.5, "2", Number.MAX_SAFE_INTEGER + 1, null]) {
		assert.equal(isProfileId(id), false);
	}
});

test("profile changes keep only changed editable fields and allow clearing optional text", () => {
	assert.deepEqual(
		profileChanges(
			{
				first_name: "Ada",
				course: "BSCS",
				department: "DCISM",
				bio: "Old bio",
			},
			{
				first_name: " Ada ",
				last_name: " Lovelace ",
				course: "BSCS",
				department: "DCISM",
				bio: " ",
			},
		),
		{ last_name: "Lovelace", bio: "" },
	);
});

test("profile changes reject clearing saved names, which the API would silently ignore", () => {
	assert.throws(
		() => profileChanges({ first_name: "Ada" }, { first_name: " " }),
		/First name cannot be blank/,
	);
	assert.deepEqual(
		profileChanges({ last_name: null }, { last_name: "" }),
		{},
	);
});

test("the vault DTO preserves the post row ID independently from the entry ID", () => {
	assert.deepEqual(
		readVaultEntries([
			{ id: 8, post_id: 21, label: "References" },
			{ id: 9, post_id: 27, label: null },
		]),
		[
			{ id: 8, post_id: 21, label: "References" },
			{ id: 9, post_id: 27, label: null },
		],
	);
	assert.throws(
		() => readVaultEntries([{ id: 8, post_id: 0 }]),
		/Invalid saved post entry/,
	);
	assert.throws(
		() => readVaultEntries({ posts: [] }),
		/Invalid saved posts response/,
	);
});
