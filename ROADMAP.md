# Aurora Lyrics fork — roadmap (by mauselol)

Fork of [J1stDev/aurora-lyrics](https://github.com/J1stDev/aurora-lyrics) (MIT).
Worked through in order; each item is implemented, tested, built and committed
individually. Checkboxes flip as items land.

## Phase 1 — easy wins

- [x] 1. Per-track lyric offset memory (`[/]` nudges remembered per song)
- [x] 2. Keyboard transport in fullscreen (Space/K, arrows seek/volume, Shift+arrows prev/next, M mute)
- [x] 3. Mouse-wheel volume over the dock volume control
- [x] 4. Queue extras: Clear queue, per-row Play next, Recently played tab
- [x] 5. Download current lyrics as .lrc
- [x] 6. Loop current lyric line (toggle, key `L`)

## Phase 2 — medium

- [x] 7. Playback speed button (podcasts/audiobooks, 0.5x–3x)
- [x] 8. Find in lyrics (Ctrl+F bar, highlight + jump between matches)
- [x] 9. Spotify Connect device picker in fullscreen
- [x] 10. Like (heart) button in Now Playing card and mini lyrics

## Phase 3 — bigger

- [x] 11. Romanization secondary line — JA romaji (kana only, kanji pass through) + KO romaja (simplified RR, no liaison rules) in fullscreen behind a Translation setting; ZH pinyin deferred (needs a large dictionary, against the size/RAM budget)
