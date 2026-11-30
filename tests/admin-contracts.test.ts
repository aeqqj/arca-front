import assert from "node:assert/strict";
import { test } from "node:test";
import {
	moderationPayload,
	postSearchPath,
	requireList,
	subjectPayload,
} from "../src/features/admin/admin-contracts.ts";

test("moderation sends the snake_case rejection reason", () => {
	assert.deepEqual(moderationPayload(true), { approved: true });
	assert.deepEqual(moderationPayload(false, " Add references "), {
		approved: false,
		rejection_reason: "Add references",
	});
});

test("subject edits retain multiple departments and normalize aliases", () => {
	assert.deepEqual(
		subjectPayload("Algorithms", "CS101", "Algo\n Algo \n\nCS 101", [2, 3]),
		{
			name: "Algorithms",
			code: "CS101",
			aliases: ["Algo", "CS 101"],
			department_ids: [2, 3],
		},
	);
});

test("admin post search converts UI pages and encodes combined filters", () => {
	const path = postSearchPath(2, 15, {
		q: " search & text ",
		subject_id: "8",
		status: "PENDING_APPROVAL",
		department_id: "",
	});
	const query = new URL(path, "http://arca.test").searchParams;
	assert.equal(query.get("page"), "1");
	assert.equal(query.get("size"), "15");
	assert.equal(query.get("q"), "search & text");
	assert.equal(query.get("status"), "PENDING_APPROVAL");
	assert.equal(query.get("subject_id"), "8");
	assert.equal(query.has("department_id"), false);
});

test("list endpoints reject paginated objects instead of rendering malformed data", () => {
	assert.deepEqual(requireList([]), []);
	assert.throws(
		() => requireList({ content: [] }),
		/Unexpected list response/,
	);
});
