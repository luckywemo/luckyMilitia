# Audio QA Report

Date: this build. Tester: automated smoke suite + code review.
Scope: `src/game.js` audio system (procedural Web Audio), `index.html` settings.

## Automated results

| Check | Result | Method |
|---|---|---|
| `node --check src/game.js` | PASS | syntax |
| `tools/smoke.cjs` FLOWCHECK (boot → TDM match → bots active → scoring) | PASS | headless Chrome, zero page errors; new code paths executed (GO radio, positional `sShot`/`sEnemyStep`, `sStepSurf`, `setMusic` transitions, `ambExtras`) |
| Volume sliders exist + wired | PASS | `volMaster/volSfx/volAmb/volMus/volVox` → `wireVol` → `applyVol` → `saveProgress` |
| Persist/load | PASS (code path) | `st.vol {m,s,a,mu,v}` saved in `saveProgress`, restored with `applyVolSliders` |
| Mute (M) | PASS (code path) | master gain → 0, `syncMusic`/`syncAmbience` tear down |
| Autoplay safety | PASS | `AC` only created inside `audio()` calls triggered by user gestures; `state==='suspended'` → `resume()` |
| Voice cap | PASS (code path) | `vGate()`/`vOn()`; 12 touch / 14-28 by quality preset |

## Manual checklist status (spec §18)

| # | Test | Status |
|---|---|---|
| 1 | Fire every weapon | exercised in smoke (M4); per-weapon identity pitch verified in code — **ear-check needed** |
| 2 | Reload every weapon | code: `sReload` reads `G.reloadDur`, shotgun/sniper staging differs — **ear-check needed** |
| 3 | Switch weapons | `sDraw` wired to `switchWeapon` |
| 4 | Walk on every surface | `MAPSURF` covers all 12 maps + elevated metal/wood override — **ear-check needed** |
| 5 | Sprint | `sStepSurf(run=true)` louder/faster |
| 6 | Jump and land | `sJump` / `sLand` wired |
| 7 | Throw grenades | `sPin`/`sThrow`/`sNadeTick`/`sBoomAt` wired |
| 8 | Trigger explosions | `explode(pos)` → `sBoomAt` |
| 9 | Nearby gunfire | positional `sShot` ≤58m |
| 10 | Distant gunfire | distance rolloff + LPF — **ear-check needed** |
| 11 | Directional audio | `spat` panner — **verify in stereo** |
| 12–13 | Enter/exit buildings | occlusion via `lineBlocked` in `spat` — **verify near thick walls** |
| 14 | Environmental ambience | `setAmbience` loops + `ambExtras` per map — fires in smoke |
| 15 | Menu sounds | delegated clicks on 4 overlays |
| 16 | Victory/defeat | existing stingers kept; music stops at endGame |
| 17 | Audio settings | 5 sliders live-wired — **verify in settings panel** |
| 18 | Browser refresh | settings persist via `saveProgress` |
| 19 | Pause/resume | AC resume on gesture; loops stop on mute/end |
| 20 | Mobile audio | touch voice cap 12, no hover — **needs a real device** |

## Known limitations / not implemented

- Debug panel (spec §17) — not built; `VOICES`, `AC.state`, `MUS.live` are
  inspectable in devtools via globals.
- Music has 3 states (menu/tense/combat), not 7 — loading/briefing/victory/
  defeat reuse existing stingers + the tense state.
- Radio is squelch + abstract voice-formant bursts, not recorded lines.
- No file assets exist, so "missing file/broken path" QA is N/A by design.
- `sImpact` material detection is heuristic (material metalness / bump map);
  wood vs concrete may mislabel on some shared materials.
- No true indoor reverb — occlusion is a muffle (LPF), not convolution.

## Balance notes for ear-tuning

- `sShot` vol `0.16/(1+d·0.055)` — if distant fire reads too quiet, raise the
  numerator, not the rolloff.
- Radio rate-limited to 1 msg / 1.4 s; raise `1.4` in `sRadio` if chatter piles
  up on domination-heavy maps.
- `mus` bus default 0.8; combat drone is intentionally ~-20 dB under SFX.
