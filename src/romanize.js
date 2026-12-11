// Romanization (fork): Japanese kana -> romaji and Korean hangul -> romaja,
// computed locally per line for the optional under-line in the fullscreen view.
// Deliberately dependency-free (no dictionary): kanji/hanzi pass through
// unchanged, so Japanese lines keep their kanji with kana romanized around
// them. Chinese pinyin is intentionally not done here — accurate pinyin needs
// a multi-thousand-entry dictionary, which fights the extension's size budget.

const KANA_ROWS = [
	["あいうえお", "a i u e o"],
	["かきくけこ", "ka ki ku ke ko"],
	["さしすせそ", "sa shi su se so"],
	["たちつてと", "ta chi tsu te to"],
	["なにぬねの", "na ni nu ne no"],
	["はひふへほ", "ha hi fu he ho"],
	["まみむめも", "ma mi mu me mo"],
	["やゆよ", "ya yu yo"],
	["らりるれろ", "ra ri ru re ro"],
	["わをん", "wa o n"],
	["がぎぐげご", "ga gi gu ge go"],
	["ざじずぜぞ", "za ji zu ze zo"],
	["だぢづでど", "da ji zu de do"],
	["ばびぶべぼ", "ba bi bu be bo"],
	["ぱぴぷぺぽ", "pa pi pu pe po"],
	["ぁぃぅぇぉ", "a i u e o"],
];

const KANA_ROMAJI = {};
for (const [kana, romaji] of KANA_ROWS) {
	const roms = romaji.split(" ");
	[...kana].forEach((k, i) => {
		KANA_ROMAJI[k] = roms[i];
	});
}
KANA_ROMAJI["ゔ"] = "vu";
// Katakana: same sounds as hiragana, codepoints offset by 0x60.
for (const [k, v] of Object.entries(KANA_ROMAJI)) {
	const code = k.codePointAt(0);
	if (code >= 0x3041 && code <= 0x3096) KANA_ROMAJI[String.fromCodePoint(code + 0x60)] = v;
}

const YOON_BASE = {
	きゃ: "kya", きゅ: "kyu", きょ: "kyo",
	しゃ: "sha", しゅ: "shu", しょ: "sho",
	ちゃ: "cha", ちゅ: "chu", ちょ: "cho",
	にゃ: "nya", にゅ: "nyu", にょ: "nyo",
	ひゃ: "hya", ひゅ: "hyu", ひょ: "hyo",
	みゃ: "mya", みゅ: "myu", みょ: "myo",
	りゃ: "rya", りゅ: "ryu", りょ: "ryo",
	ぎゃ: "gya", ぎゅ: "gyu", ぎょ: "gyo",
	じゃ: "ja", じゅ: "ju", じょ: "jo",
	ぢゃ: "ja", ぢゅ: "ju", ぢょ: "jo",
	びゃ: "bya", びゅ: "byu", びょ: "byo",
	ぴゃ: "pya", ぴゅ: "pyu", ぴょ: "pyo",
};
const YOON = { ...YOON_BASE };
for (const [k, v] of Object.entries(YOON_BASE)) {
	const kata = [...k].map((c) => String.fromCodePoint(c.codePointAt(0) + 0x60)).join("");
	YOON[kata] = v;
}

const HANGUL_INITIALS = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
const HANGUL_MEDIALS = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"];
const HANGUL_FINALS = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "l", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "h"];

function hangulRomaja(ch) {
	const code = ch.codePointAt(0) - 0xac00;
	if (code < 0 || code > 11171) return null;
	const initial = Math.floor(code / 588);
	const medial = Math.floor((code % 588) / 28);
	const final = code % 28;
	return HANGUL_INITIALS[initial] + HANGUL_MEDIALS[medial] + HANGUL_FINALS[final];
}

/**
 * Romanize one lyric line (JA kana -> romaji, KO hangul -> romaja; everything
 * else passes through). Returns null when the line has no kana/hangul.
 * Simplified Revised Romanization for Korean (no liaison assimilation).
 */
export function romanizeLine(text) {
	const chars = [...String(text ?? "")];
	let out = "";
	let converted = false;
	for (let i = 0; i < chars.length; i++) {
		const ch = chars[i];
		const two = ch + (chars[i + 1] ?? "");
		if (YOON[two]) {
			out += YOON[two];
			i++;
			converted = true;
			continue;
		}
		if (ch === "っ" || ch === "ッ") {
			const nr = KANA_ROMAJI[chars[i + 1] ?? ""];
			if (nr) {
				converted = true;
				if (nr.startsWith("ch")) out += "t";
				else if (!/^[aeioun]/.test(nr)) out += nr[0];
			}
			continue;
		}
		if (KANA_ROMAJI[ch]) {
			out += KANA_ROMAJI[ch];
			converted = true;
			continue;
		}
		if (ch === "ー") {
			converted = true;
			continue;
		}
		if (ch === "・") {
			out += " ";
			continue;
		}
		const hangul = hangulRomaja(ch);
		if (hangul != null) {
			out += hangul;
			converted = true;
			continue;
		}
		out += ch;
	}
	return converted ? out.replace(/\s+/g, " ").trim() : null;
}
