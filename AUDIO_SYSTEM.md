# Lucky Militia — Audio System

Complete event-driven military FPS audio system built on the Web Audio API.
**All sounds are procedurally synthesized at runtime** — there are no audio files,
no downloads, zero decode latency, and zero licensing risk.

## Architecture

The system lives in `src/game.js` and is organized around a shared `AudioContext`
(`AC`) with five gain buses:

```
sources → bus → master → destination
           ├─ AC.sfx  (weapons, footsteps, impacts, UI)
           ├─ AC.amb  (map ambience loops + ambient one-shots)
           ├─ AC.mus  (music layers)
           └─ AC.vox  (radio comms)
```

- `VOL = {master, sfx, amb, mus, vox}` — per-bus volumes, persisted to `st.vol`
  under keys `m / s / a / mu / v`.
- `applyVol()` pushes `VOL` (and the `MUTED` flag on master) into the bus gains.
- `sfxOut() / ambOut() / musOut() / voxOut()` route a source to its bus.
- `audio()` lazily creates the context on first user gesture (autoplay-safe),
  resumes it if suspended, and keeps ambience + music in sync.
- `M` toggles `MUTED`; master drops to 0 and music/ambience nodes are torn down.

### Settings panel

`index.html` → Settings → sliders: MASTER / EFFECTS / AMBIENCE / MUSIC / RADIO.
Wired by `wireVol(id, key)`; restored by `applyVolSliders(m, s, a, mu, v)`.

## Spatial audio (`spat`)

`spat(x, y, z)` converts a world position into listener-relative data:

- `d` — distance to the camera.
- `pan` — stereo position from the camera-space x coordinate
  (`camera.worldToLocal`), clamped to ±0.85 so hard-left/right stays audible.
- `lpf` — a distance lowpass cutoff (~4200 Hz near → ~500 Hz far), reduced a
  further 2500 Hz when `occl` is true.
- `occl` — `lineBlocked()` ray between ear and source through map colliders:
  a shot behind a wall sounds muffled, not just quieter.

`mkPan(v)` returns a `StereoPannerNode` (or a plain Gain fallback).

Used by: `sShot` (enemy fire), `sEnemyStep`, `sBoomAt` (explosions),
`sImpact` (bullet impacts), `sNadeTick` (grenade bounces).

## Voice management

`VOICES` counts concurrent one-shots; `vGate()` admits a new voice only under the
cap — 12 on touch devices, otherwise 14 / 20 / 28 for LOW / MEDIUM / HIGH
quality presets. `vOn(d)` decrements after the voice's natural decay, so
full-auto fights and multi-explosion moments can't stack unbounded nodes.

## Weapons

- `sWeaponShot(w, distant)` — per-weapon layered report (noise body + mech
  click + tail), keyed off `w.snd` so each gun keeps its identity.
- `sShot(x, z, y, wk)` — positional enemy fire: stereo pan, distance rolloff
  (`vol / (1 + d·0.055)`), per-weapon pitch factor (`wk`), occlusion muffle,
  58 m hearing range.
- `sReload()` — staged clacks scaled by `G.reloadDur` so audio can't finish
  before the actual reload. Shotgun = staged shell loads + pump; sniper =
  mag out / in / bolt work.
- `sDraw()` — switch-weapon whoosh + seat clack (replaces the old misused
  reload sound).
- `sAds()` — aim-in snap. `sEmpty()` — dry-fire click → auto reload.
- `sMeleeW()` — knife swing whoosh.
- Shell casings: delayed pitched beeps after each shot (45% of shots).

## Movement (surface-aware)

`MAPSURF` assigns every map a ground material (`concrete`, `sand`, `metal`,
`snow`, `stone`, `grass`, `dirt`). `surfAt(y)` overrides to `metal`/`wood`
when the player stands elevated (containers, catwalks).

`sStepSurf(run, surf)` renders per-material steps: tuned lowpass thud, plus a
layer — snow crunch (bandpass hiss), metal ring / wood knock (short resonant
partial). `sStep(run)` wraps it with the current surface; `sLand()` adds a
low thump for drops; `sJump()` / `sSlide()` are pitched whooshes;
`sEnemyStep(x, z)` is the positional version for bots within 15 m.

## Impacts & explosions

- `sImpact(x, y, z, obj)` — material bullet impact at the tracer endpoint:
  metal ping (resonant partial), concrete tick, wood knock, dirt puff;
  chosen from `hit.obj.material` (metalness / bump map heuristics).
- `sBoomAt(pos, big)` — positional explosion: LF blast + 70 Hz sub sweep +
  debris ticks; `sBoom(big, pos)` delegates to it when the position is known.
- Grenade foley: `sPin()` (cook start: pin + spoon), `sThrow()` (release
  whoosh), `sNadeTick(x, z)` (ground bounces, positional).

## Radio comms (`sRadio`)

Squelch click + formant voice-bursts (two stacked bandpass filters around
speech formants), rate-limited to one message / 1.4 s, on the `vox` bus so the
RADIO slider can mute it. Event kinds: `go`, `obj`, `warn`, `ack`, `start`.

Triggered on: GO!, flag/point captures (friendly `obj`, enemy `warn`),
airstrike inbound, match point, overtime.

## Music (`setMusic` / `syncMusic`)

Three layered loop states on the `mus` bus; switching tears down the old nodes:

- `menu` — detuned saw/triangle pad through a slow-LFO lowpass.
- `tense` — 54 Hz pulse gated at ~1 Hz (prematch + countdown).
- `combat` — quiet 65 Hz triangle drone, swells slowly.

Lifecycle: `want:'menu'` at load → `tense` on deploy (prematch) → `combat` at
GO! → `null` at endGame (win/lose stingers play) → `menu` in the lobby.

## Ambience

`setAmbience(kind)` — existing seamless noise loops (wind / desert / blizzard /
harbor / sea) per `MAPCFG[].amb`.

`ambExtras(map)` — scheduled one-shots via `AMBX_MAP` per map: `bird` chirps,
`gull` cries (docks/shipment), `mach`inery thumps + rare metallic ticks
(rust/dome/docks), distant `war` rumble (open maps). `ambXStop()` clears the
scheduler on match end / lobby.

## UI feedback

`sUIClick()` / `sUIHover()` — delegated listeners on `#startOverlay`,
`#endOverlay`, `#pauseOverlay`, `#pmOverlay` buttons only; gameplay/HUD
controls stay silent. Hover ticks are desktop-only.

Existing combat feedback kept: `sHit` / `sHead` (hitmarkers), `sKill`,
`sHurt`, countdown ticks, buy-menu chirps.

## Performance

- No audio files — zero network/decode cost, works offline.
- Shared `noiseBuf(dur)` buffers, short one-shot sources, voice caps,
  hearing-range early-outs, `Math.random()` pitch jitter to prevent
  machine-gun phasing.
- Mobile: lower voice cap, no hover sounds.
- Nodes stop on mute / match end / lobby (`syncMusic`, `ambXStop`).

## File map

| Region | Contents |
|---|---|
| `src/game.js` ~L11-26 | AC context, buses, `VOL`, `applyVol`, outputs, `audio()` |
| ~L28-135 | Synth primitives: `sBeep`, `sClack`, `sWeaponShot`, `sStep`, `sBoom`, hits, ambience loops |
| ~L136-315 | Extension layer: `vGate`, `spat`, `mkPan`, `sShot`, `SURF`, `sStepSurf`, `sImpact`, foley, `sRadio`, `MUS`, `AMBX`, UI sounds |
| `index.html` ~L280-284 | Volume sliders |
