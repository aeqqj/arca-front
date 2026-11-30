import assert from "node:assert/strict";
import test from "node:test";
import {
	applyVoteChange,
	readVote,
	revisionUpdate,
	revisionUpload,
	validateAttachments,
} from "../src/features/post/post-contract.ts";

test("reads snake_case vote state and treats a 204 as no vote", () => {
	assert.equal(readVote(undefined), null);
	assert.equal(readVote({ post_id: 71, vote_type: "UPVOTE" }), "UPVOTE");
	assert.equal(readVote({ post_id: 71, vote_type: "DOWNVOTE" }), "DOWNVOTE");
	assert.throws(() => readVote({ voteType: "UPVOTE" }), /Invalid vote/);
});

test("adjusts counts for new, switched, and removed votes", () => {
	const counts = { up: 2, down: 1 };
	assert.deepEqual(applyVoteChange(counts, null, "UPVOTE"), {
		up: 3,
		down: 1,
	});
	assert.deepEqual(applyVoteChange(counts, "UPVOTE", "DOWNVOTE"), {
		up: 1,
		down: 2,
	});
	assert.deepEqual(applyVoteChange(counts, "DOWNVOTE", null), {
		up: 2,
		down: 0,
	});
});

test("preserves original markup and links when only title or attachments change", () => {
	const content = "<p><strong>Original</strong> &amp; <em>formatted</em></p>";
	const original = { title: "Original", content };
	assert.deepEqual(
		revisionUpdate(original, { title: "Revised", content, retainIds: [7] }),
		{
			title: "Revised",
			retain_attachment_ids: [7],
		},
	);
	const newContent = content.replace("Original", "Revised");
	assert.deepEqual(
		revisionUpdate(original, {
			title: "Original",
			content: newContent,
			retainIds: [],
		}),
		{
			content: newContent,
			retain_attachment_ids: [],
		},
	);
});

test("counts retained files toward the limit and validates new upload size and extensions", () => {
	const one = { name: "guide.PDF", size: 1 };
	assert.equal(validateAttachments(2, [one]), undefined);
	assert.match(validateAttachments(3, [one])!, /3 attachments/);
	assert.match(
		validateAttachments(0, [{ name: "notes.txt", size: 1 }])!,
		/JPEG, PNG, or PDF/,
	);
	assert.match(
		validateAttachments(0, [{ name: "empty.pdf", size: 0 }])!,
		/empty files/,
	);
	assert.match(
		validateAttachments(1, [
			one,
			{ name: "large.png", size: 10 * 1024 * 1024 },
		])!,
		/10 MiB/,
	);
});

test("uploads multiple files using the new revision row ID and repeated file fields", () => {
	const files = [new File(["one"], "one.jpg"), new File(["two"], "two.pdf")];
	const body = revisionUpload(73, files);
	assert.equal(body.get("post_id"), "73");
	assert.deepEqual(body.getAll("file"), files);
	assert.equal(body.has("user_id"), false);
});
