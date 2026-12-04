# Audio Licenses

## Summary

**Sound effects are 100% procedural** — every gunshot, footstep, explosion,
impact, radio squelch, ambience and UI sound is synthesized at runtime with the
Web Audio API (`src/game.js`): filtered noise buffers, oscillators, gain
envelopes, stereo panners, and LFOs.

**Lobby music uses licensed third-party tracks** (see attribution below). The
in-match music layers (prematch tension, combat drone, stingers) remain
procedural, and a procedural 4-track sequencer is kept as an offline fallback
if the music files fail to load.

- No content from Call of Duty, Battlefield, Arena Breakout, or any other
  commercial game is used, sampled, or imitated.
- `Web Audio API` is a W3C standard browser API, not licensed content.

## License status per category

| Category | Source | License |
|---|---|---|
| Weapons / reloads | procedural synthesis | original — project-owned |
| Footsteps / movement | procedural synthesis | original — project-owned |
| Explosions / impacts | procedural synthesis | original — project-owned |
| Radio comms | procedural synthesis (no sampled voice) | original — project-owned |
| Ambience (loops + one-shots) | procedural synthesis | original — project-owned |
| UI / feedback | procedural synthesis | original — project-owned |
| Match music (tension / combat / stingers) | procedural synthesis | original — project-owned |
| Lobby music files (5 tracks) | Kevin MacLeod — incompetech.com | **CC-BY 3.0** — attribution below |

## Attribution (required by CC-BY 3.0)

The following tracks are licensed under **Creative Commons: By Attribution 3.0**
(http://creativecommons.org/licenses/by/3.0/), © Kevin MacLeod
(https://incompetech.com):

| File | Title | Author | Source |
|---|---|---|---|
| `assets/audio/war_prelude_and_action.mp3` | Prelude and Action | Kevin MacLeod | incompetech.com |
| `assets/audio/war_hitman.mp3` | Hitman | Kevin MacLeod | incompetech.com |
| `assets/audio/war_volatile_reaction.mp3` | Volatile Reaction | Kevin MacLeod | incompetech.com |
| `assets/audio/war_clenched_teeth.mp3` | Clenched Teeth | Kevin MacLeod | incompetech.com |
| `assets/audio/war_dangerous.mp3` | Dangerous | Kevin MacLeod | incompetech.com |

License text: https://creativecommons.org/licenses/by/3.0/ — redistribution and
commercial use permitted with attribution (this file constitutes the credit).

## If file-based sounds are ever added

Any future imported audio must be CC0 / properly licensed for commercial game
distribution, listed in `AUDIO_ASSET_MANIFEST.json` with a `file` path and a
real `license` field, and credited here with author + source URL. Public-domain
or CC0 preferred; CC-BY requires attribution in this file and in-game credits.
