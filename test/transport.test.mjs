import { test } from "node:test";
import assert from "node:assert/strict";
import { stepVolume } from "../src/player.js";

test("stepVolume steps and clamps to 0..1", () => {
	assert.equal(stepVolume(0.5, 0.05), 0.55);
	assert.equal(stepVolume(0.5, -0.05), 0.45);
	assert.equal(stepVolume(0.98, 0.05), 1);
	assert.equal(stepVolume(0.02, -0.05), 0);
	assert.equal(stepVolume("nope", 0.05), 0);
});
