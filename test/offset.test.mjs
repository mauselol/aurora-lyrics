import { test } from "node:test";
import assert from "node:assert/strict";
import { clampOffset, resolveOffset, trackOffset, setTrackOffset, clearTrackOffset, effectiveOffset, nudgeTrackOffset } from "../src/settings.js";

test("clampOffset rounds and clamps to the ±5000 ms range", () => {
	assert.equal(clampOffset(123.6), 124);
	assert.equal(clampOffset(99999), 5000);
	assert.equal(clampOffset(-99999), -5000);
	assert.equal(clampOffset("nope"), 0);
});

test("resolveOffset prefers the per-track value, falls back to global", () => {
	assert.equal(resolveOffset(200, 50), 50);
	assert.equal(resolveOffset(200, null), 200);
	assert.equal(resolveOffset(200, undefined), 200);
	assert.equal(resolveOffset(-100, 0), 0);
});

test("per-track offsets round-trip through storage helpers", () => {
	assert.equal(trackOffset("spotify:track:offset-test"), null);
	assert.equal(setTrackOffset("spotify:track:offset-test", 300), 300);
	assert.equal(trackOffset("spotify:track:offset-test"), 300);
	assert.equal(effectiveOffset("spotify:track:offset-test"), 300);
	assert.equal(nudgeTrackOffset("spotify:track:offset-test", -100), 200);
	clearTrackOffset("spotify:track:offset-test");
	assert.equal(trackOffset("spotify:track:offset-test"), null);
});

test("per-track offset store is capped (oldest evicted)", () => {
	for (let i = 0; i < 250; i++) setTrackOffset(`spotify:track:cap-${i}`, 10);
	assert.equal(trackOffset("spotify:track:cap-0"), null);
	assert.equal(trackOffset("spotify:track:cap-249"), 10);
});
