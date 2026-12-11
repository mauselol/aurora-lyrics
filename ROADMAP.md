# Aurora Lyrics fork — roadmap (by mauselol)

Fork of [J1stDev/aurora-lyrics](https://github.com/J1stDev/aurora-lyrics) (MIT).
Worked through in order; each item is implemented, tested, built and committed
individually. Checkboxes flip as items land.

## Phase 1 — easy wins

- [x] 1. Per-track lyric offset memory (`[/]` nudges remembered per song)
- [x] 2. Keyboard transport in fullscreen (Space/K, arrows seek/volume, Shift+arrows prev/next, M mute)
- [x] 3. Mouse-wheel volume over the dock volume control
- [x] 4. Queue extras: Clear queue, per-row Play next, Recently played tab
- [ ] 5. Download current lyrics as .lrc
- [ ] 6. Loop current lyric line (toggle, key `L`)

## Phase 2 — medium

- [ ] 7. Playback speed button (podcasts/audiobooks, 0.5x–3x)
- [ ] 8. Find in lyrics (Ctrl+F bar, highlight + jump between matches)
- [ ] 9. Spotify Connect device picker in fullscreen
- [ ] 10. Like (heart) button in Now Playing card and mini lyrics

## Phase 3 — bigger

- [ ] 11. Romanization secondary line (JA romaji / KO romaja first; ZH needs a dictionary — bundle-size trade-off, decide before implementing)
