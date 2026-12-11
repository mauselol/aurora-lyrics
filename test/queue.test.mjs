import { test } from "node:test";
import assert from "node:assert/strict";
import { queueDescriptor, playQueueItem, moveQueueItem, clearPlayQueue } from "../src/player.js";

const entry = (uri, uid, provider = "queue") => ({ provider, contextTrack: { uri, uid, metadata: {} } });

test("queueDescriptor reads uri/uid from queue entries and plain items", () => {
	assert.deepEqual(queueDescriptor(entry("spotify:track:a", "u1")), { uri: "spotify:track:a", uid: "u1" });
	assert.deepEqual(queueDescriptor({ uri: "spotify:track:b" }), { uri: "spotify:track:b", uid: null });
	assert.equal(queueDescriptor(null), null);
	assert.equal(queueDescriptor({}), null);
});

test("playQueueItem prefers origin.skipTo with the contextTrack", async () => {
	const seen = [];
	globalThis.Spicetify = {
		Player: {
			origin: { skipTo: async (item) => seen.push(item) },
			playUri: async () => {
				throw new Error("should not be called");
			},
		},
	};
	const raw = entry("spotify:track:a", "u1");
	assert.equal(await playQueueItem(raw), true);
	assert.equal(seen[0], raw.contextTrack);
});

test("playQueueItem falls back to playUri when skipTo throws", async () => {
	const played = [];
	globalThis.Spicetify = {
		Player: {
			origin: {
				skipTo: async () => {
					throw new Error("nope");
				},
			},
			playUri: async (uri) => played.push(uri),
		},
	};
	assert.equal(await playQueueItem(entry("spotify:track:b", null)), true);
	assert.deepEqual(played, ["spotify:track:b"]);
});

test("playQueueItem returns false when neither skipTo nor playUri exists", async () => {
	globalThis.Spicetify = { Player: {} };
	assert.equal(await playQueueItem(entry("spotify:track:z", null)), false);
});

test("moveQueueItem calls reorderQueue with descriptors and anchor", async () => {
	const calls = [];
	globalThis.Spicetify = { Player: { origin: { reorderQueue: async (items, anchor) => calls.push([items, anchor]) } } };
	assert.equal(await moveQueueItem(entry("spotify:track:a", "u1"), entry("spotify:track:b", "u2", "context"), "before"), true);
	assert.deepEqual(calls, [[[{ uri: "spotify:track:a", uid: "u1" }], { before: { uri: "spotify:track:b", uid: "u2" } }]]);
});

test("moveQueueItem falls back to origin._queue.reorderQueue", async () => {
	const calls = [];
	globalThis.Spicetify = { Player: { origin: { _queue: { reorderQueue: async (items, anchor) => calls.push([items, anchor]) } } } };
	assert.equal(await moveQueueItem(entry("spotify:track:a", null), entry("spotify:track:b", null, "context"), "after"), true);
	assert.deepEqual(calls, [[[{ uri: "spotify:track:a", uid: null }], { after: { uri: "spotify:track:b", uid: null } }]]);
});

test("clearPlayQueue prefers origin.clearQueue, falls back to origin._queue", async () => {
	let calls = 0;
	globalThis.Spicetify = { Player: { origin: { clearQueue: async () => calls++, _queue: { clearQueue: async () => calls++ } } } };
	assert.equal(await clearPlayQueue(), true);
	assert.equal(calls, 1);
	globalThis.Spicetify = { Player: { origin: { _queue: { clearQueue: async () => calls++ } } } };
	assert.equal(await clearPlayQueue(), true);
	assert.equal(calls, 2);
	globalThis.Spicetify = { Player: { origin: {} } };
	assert.equal(await clearPlayQueue(), false);
});

test("moveQueueItem is a no-op for the same item and without reorderQueue", async () => {
	globalThis.Spicetify = { Player: { origin: {} } };
	assert.equal(await moveQueueItem(entry("spotify:track:a", "u1"), entry("spotify:track:a", "u1"), "after"), false);
	assert.equal(await moveQueueItem(entry("spotify:track:a", "u1"), entry("spotify:track:b", "u2"), "after"), false);
});
