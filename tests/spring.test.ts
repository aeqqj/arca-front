import assert from "node:assert/strict";
import test from "node:test";
import { animateSpring, SPRING_PRESETS } from "../src/shared/utils/spring.ts";

test("animateSpring settles immediately when from === to", () => {
	const updates: number[] = [];
	let completed = false;
	animateSpring({
		from: 10,
		to: 10,
		config: SPRING_PRESETS.snappy,
		onUpdate(value) {
			updates.push(value);
		},
		onComplete() {
			completed = true;
		},
	});
	assert.deepEqual(updates, [10]);
	assert.equal(completed, true);
});

test("animateSpring converges to target and supports cancellation", () => {
	const origRaf = globalThis.requestAnimationFrame;
	const origCancel = globalThis.cancelAnimationFrame;
	let now = 0;
	const origPerf = globalThis.performance;

	try {
		const queue = new Map<number, FrameRequestCallback>();
		let nextId = 1;
		globalThis.requestAnimationFrame = (cb) => {
			const id = nextId++;
			queue.set(id, cb);
			return id;
		};
		globalThis.cancelAnimationFrame = (id) => {
			queue.delete(id);
		};
		Object.defineProperty(globalThis, "performance", {
			configurable: true,
			value: { now: () => now },
		});

		const values: number[] = [];
		let done = false;
		animateSpring({
			from: 0,
			to: 100,
			config: SPRING_PRESETS.stiff,
			onUpdate(value) {
				values.push(value);
			},
			onComplete() {
				done = true;
			},
		});

		for (let i = 0; i < 120 && !done; i++) {
			now += 16;
			const entries = Array.from(queue.entries());
			queue.clear();
			for (const [, cb] of entries) cb(now);
		}

		assert.equal(done, true);
		assert.equal(values[values.length - 1], 100);
		assert.ok(values.length > 5);

		// Cancellation stops updates
		const cancelledValues: number[] = [];
		let cancelledDone = false;
		const handle = animateSpring({
			from: 0,
			to: 50,
			onUpdate(value) {
				cancelledValues.push(value);
			},
			onComplete() {
				cancelledDone = true;
			},
		});
		handle.cancel();
		assert.equal(queue.size, 0);
		assert.equal(cancelledValues.length, 0);
		assert.equal(cancelledDone, false);
	} finally {
		globalThis.requestAnimationFrame = origRaf;
		globalThis.cancelAnimationFrame = origCancel;
		Object.defineProperty(globalThis, "performance", {
			configurable: true,
			value: origPerf,
		});
	}
});
