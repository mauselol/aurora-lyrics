import { test } from "node:test";
import assert from "node:assert/strict";
import { stepVolume, nextPlaybackSpeed, getPlaybackSpeed, setPlaybackSpeed } from "../src/player.js";

test("stepVolume steps and clamps to 0..1", () => {
	assert.equal(stepVolume(0.5, 0.05), 0.55);
	assert.equal(stepVolume(0.5, -0.05), 0.45);
	assert.equal(stepVolume(0.98, 0.05), 1);
	assert.equal(stepVolume(0.02, -0.05), 0);
	assert.equal(stepVolume("nope", 0.05), 0);
});

test("nextPlaybackSpeed cycles the speed ladder and wraps", () => {
	assert.equal(nextPlaybackSpeed(1), 1.25);
	assert.equal(nextPlaybackSpeed(0.5), 0.75);
	assert.equal(nextPlaybackSpeed(3), 0.5);
	assert.equal(nextPlaybackSpeed(1.1), 1.25);
	assert.equal(nextPlaybackSpeed("nope"), 1.25);
});

test("getPlaybackSpeed reads the player state chain, else null", () => {
	globalThis.Spicetify = { Player: { origin: { _state: { speed: 1.5 } } } };
	assert.equal(getPlaybackSpeed(), 1.5);
	globalThis.Spicetify = { Player: { origin: { _state: { options: { playbackSpeed: 2 } } } } };
	assert.equal(getPlaybackSpeed(), 2);
	globalThis.Spicetify = { Player: { origin: {} } };
	assert.equal(getPlaybackSpeed(), null);
});

test("setPlaybackSpeed calls origin.setSpeed", async () => {
	const seen = [];
	globalThis.Spicetify = { Player: { origin: { setSpeed: async (r) => seen.push(r) } } };
	assert.equal(await setPlaybackSpeed(1.5), true);
	assert.deepEqual(seen, [1.5]);
});
