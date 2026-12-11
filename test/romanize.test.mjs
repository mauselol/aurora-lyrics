import { test } from "node:test";
import assert from "node:assert/strict";
import { romanizeLine } from "../src/romanize.js";

test("romaji: basic kana, yoon combos, sokuon, katakana", () => {
	assert.equal(romanizeLine("ありがとう"), "arigatou");
	assert.equal(romanizeLine("がっこう"), "gakkou");
	assert.equal(romanizeLine("きょう"), "kyou");
	assert.equal(romanizeLine("ちょっと"), "chotto");
	assert.equal(romanizeLine("ジャパン"), "japan");
	assert.equal(romanizeLine("東京は日本の首都"), "東京ha日本no首都");
});

test("romaja: hangul syllables decompose to initial/medial/final", () => {
	assert.equal(romanizeLine("한국어"), "hangukeo");
	// Simplified RR without liaison assimilation: 합 -> "hap" (not assimilated "ham" before ㄴ).
	assert.equal(romanizeLine("감사합니다"), "gamsahapnida");
});

test("romanizeLine returns null when there is no kana/hangul", () => {
	assert.equal(romanizeLine("hello world"), null);
	assert.equal(romanizeLine("你好世界"), null);
	assert.equal(romanizeLine(""), null);
	assert.equal(romanizeLine(null), null);
});
