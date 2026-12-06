# LuckyMilitia — codebase

Forward Assault-style browser FPS, close to COD Mobile.
Complete game: title screen, Play as Guest / Continue with X, Boot Camp intro tutorial, lobby, loadouts, operators, 12 game modes + scripted Operations, 11 maps, mouse aim + auto aim, mobile touch controls.

Maps range from 40m arenas to **REGION ZERO** — a 240×240m battle-royale region with seven named POIs (Depot, Village, Radar Hill, Lumber Mill, Airfield, Quarry, Checkpoint), named-location minimap, and a zone that paces its shrink to map size.

Modes: Team Deathmatch, Domination, Hardpoint, Kill Confirmed, Free-For-All, Gun Game, 1v1 Duel, Mini Royale, Waves/Survival, Capture the Flag, Infected, Practice Range — plus OPERATIONS, a mission framework with three scripted single-player ops (Hold the Line, Intel Sweep, Extraction) scored S/A/B.

Mini Royale is a full Warzone-lite loop: steerable skydive infil, pistol-only start, POI loot (weapon crates / armor plates / cash / supply boxes), 3-plate armor over regenerating health, a staged circle collapse with next-ring preview and a moving centre, buy stations (plates, ammo, UAV, airstrike, self-revive), a mid-match loadout drop, and a 1v1 Gulag for redeployment on your first death — spectate after that.

This is the real codebase split from the single-file build — proper file types, not one big `.html`:
- `index.html` — page structure, lobby, HUD, overlays
- `src/style.css` — all UI / HUD / lobby styling
- `src/game.js` — all game logic (modes, maps, guns, bots, HUD, mouse + touch, auto aim)
- `vendor/three.min.js` — Three.js r186 (local copy, so the game works offline)
- `vendor/gltf-loader.min.js` — GLTFLoader + SkeletonUtils, attached to `window.THREE`
- `assets/` — `logo.webp`, `key-art.webp`, `soldier-poster.webp`
- `assets/models/` — rigged GLB characters/weapons (see "Soldier models" below) + `env/` Poly Haven CC0 props (optimized GLBs)
- `assets/tex/` — ambientCG CC0 PBR texture sets (Color/Normal/Roughness/AO/Metalness JPGs) — see "Graphics"

## Graphics (V2 pass)

- **Environment lighting** — a generated equirect sky baked through `PMREMGenerator` into `scene.environment`, so metals/glass reflect a sky instead of rendering black. A small camera-mounted fill light keeps the viewmodel readable.
- **PBR texture pipeline** — `pbrInto(material, set, rx, ry, keepMap)` async-swaps real ambientCG maps (albedo + normal + roughness + AO, correct sRGB/linear spaces) into the shared materials; the procedural canvas art stays as the instant fallback and keeps painted markings (stencils, hazard stripes) via `keepMap`. Ground gets a per-map set via `GTEX` (asphalt on yard/shipment, sand, snow, grass, concrete, dirt).
- **Graphics presets** — Settings → GRAPHICS cycles LOW / MEDIUM / HIGH / ULTRA: render-resolution cap, shadow on/off + shadow-map size, environment intensity, texture anisotropy. Combined with the render-scale slider and the existing auto-resolution scaler.
- **FPS overlay** — Settings → FPS OVERLAY shows live FPS, avg/p95/p99 frame time, draw calls and triangles.
- **Training Yard dressing** — firing-range lane decals, paper target frames on the berm line, packed-earth impact berm, tire stack, fuel drums, drainage pipe. (Also fixed: the watch platform was built `visible=false` and never rendered.)

## Run it locally

### With the game server (recommended — enables the API + synced progress)
```bash
cd luckymilitia-codebase
npm start          # node server/index.cjs — no npm install needed, zero deps
# open http://localhost:8787
```

### Quickest (static only, no API — progress stays in localStorage)
```bash
cd luckymilitia-codebase
python3 -m http.server 8000
# open http://localhost:8000
```

### With Node / Vite (recommended for building)
```bash
cd luckymilitia-codebase
npm install
npm run dev
# open http://localhost:5173
```

> Don't just double-click `index.html`. Pointer lock and some browser features work best over `http://localhost`, not `file://`.

### Headless smoke test

No browser needed — `tools/smoke.cjs` stubs the DOM, serves the real files, and drives a match through `src/game.js`:

```bash
npm run smoke                    # boot + ~35s of TDM with real GLB bots
MODE=duel node tools/smoke.cjs   # plays 1V1 DUEL to a win
MODE=royale node tools/smoke.cjs # plays MINI ROYALE to a win
MODE=royale LOSS=1 node tools/smoke.cjs  # death -> gulag -> death -> spectator -> defeat screen
MODE=ctf PLAY_MAP=valley node tools/smoke.cjs  # pick any mode + map
MODECHECK=1 node tools/smoke.cjs # boots every mode ~150 frames, asserts playing state + bots
MAPS=1 node tools/smoke.cjs      # validates all 11 maps (bounds, colliders, weather, elevation)
FLOWCHECK=1 node tools/smoke.cjs # scripted end-to-end: CTF capture, infected conversion,
                                 # all 3 ops to completion, practice range invariants
FALLBACK=1 node tools/smoke.cjs  # blocks operator GLBs -> Quaternius fallback tier
SEED='{"v":1,...}' node tools/smoke.cjs  # pre-seed localStorage, tests save restore
```

### Headless screenshots (visual QA)

`tools/shot.cjs` drives the installed Chrome via puppeteer-core — real WebGL, page eval, PNG capture.
The `#shot=<mode>.<map>[.<preset>][.<x>,<z>,<yaw>,<pitch>]` URL hash auto-deploys and hides all DOM chrome:

```bash
npm i --no-save puppeteer-core
node tools/shot.cjs "tdm.yard.high" out.png                    # TDM on Training Yard, HIGH preset
node tools/shot.cjs "tdm.yard.high.0,-14,0,0" targets.png      # stand at (0,-14) facing the range
```

## How to continue building

- **UI / HUD / lobby:** edit `src/style.css` and the HTML in `index.html`
- **Gameplay:** edit `src/game.js` — search for `MODECFG` (modes), maps, guns, `applyAimAssist` (auto aim), `tryLock` (mouse pointer lock)
- **Soldier models:** three-tier bot rendering in `src/game.js`:
  - `OPB` / `makeOpBot()` — primary: Grab3D rigged soldier (`assets/models/operator/soldier_bot.glb`, `walk`/`run` clips) + Toolbench weapons (`weapon_rifle|smg|shotgun|sniper.glb`). Aiming, crouch, slide, reload-gesture and death are procedural (`opPose`, `opIK`, `opDeath`); helmets/masks/NVGs are generated meshes in `opGear()`, tinted per map via `OPB.CAMO`.
  - `SOLDIER` / `makeModelBot()` — fallback: Quaternius "Character Soldier" (`assets/models/soldier.glb`) with real animation clips split into leg/arm layers.
  - `makeBotMesh()` — last resort: procedural box soldiers if GLBs fail to load.
  - `LOBBY_OP` — the interactive operator viewer in the lobby (`soldier_lobby.glb`, drag to rotate, swap weapons with the loadout).
  - Model licenses/credits are in `assets/models/operator/CREDITS.txt` (all CC0).
- **Mouse aim:** `tryLock()` + mousemove handler. Click the game to capture the mouse, Esc to release, click again to re-lock. Auto aim is on by default, toggle in Settings → Controls & Aim.
- **Mobile:** touch controls are in `src/game.js` (floating joystick, tap-to-toggle ADS, FIRE / ADS / reload / jump / crouch). Phones start on LOW graphics, HIGH is in Settings.
- **Images:** replace files in `assets/` — logo, key art, soldier poster. The CSS/HTML reference them as `/assets/<name>.webp`.

## Server + API (`server/index.cjs`)

Zero-dependency Node backend — serves the game and the API on one origin. Configure via `.env` (see `.env.example`; `.env` is gitignored):

| Var | Default | Purpose |
|---|---|---|
| `PORT` | `8787` | listen port |
| `DATA_DIR` | `./data` | JSON file store (players, tokens) — used when `REDIS_URL` is empty |
| `REDIS_URL` | — | e.g. `redis://localhost:6379` — set to switch the store to Redis (needs `npm install` once) |
| `SESSION_SECRET` | — | reserved for signed sessions |
| `PUBLIC_URL` | `http://localhost:PORT` | external base URL — default source for `X_CALLBACK` |
| `CORS_ORIGIN` | `*` | allowed API origin — set to your domain in production |
| `TOKEN_TTL_DAYS` | `30` | session token lifetime (`0` = never expire) |
| `X_CLIENT_ID` / `X_CLIENT_SECRET` | — | X app credentials for real OAuth |
| `X_CALLBACK` | `…:8787/api/auth/x/callback` | must match a URL registered on the X app |

Endpoints:

- `GET /api/health`, `GET /api/config` — health / capability flags (`xOAuth`)
- `GET /api/leaderboard` — top players by XP from the real player store (drives the Leaderboard menu tab)
- `POST /api/auth/session` — upsert account `{id, name, provider, guest, prev}` → `{token}`; `prev` migrates guest progress onto an X account
- `GET /api/progress`, `PUT /api/progress` — Bearer-authed save slot (`data/players.json`)
- `GET /api/auth/x/start`, `GET /api/auth/x/callback` — real X OAuth 2.0 (PKCE). Without credentials: 501, and the game's X buttons keep the in-page preview flow; with credentials, `src/game.js` auto-switches them to the real redirect via `/api/config`.

Storage lives in `server/db.cjs` behind one async interface (`getPlayer`/`putPlayer`/`migratePlayer`/`getToken`/`issueToken`): JSON files by default, Redis when `REDIS_URL` is set — `index.cjs` never changes either way.

The client sync layer is the "Server sync" block at the end of `src/game.js`: pushes every save (debounced), pulls a newer server save on boot, mints a session token after sign-in, and falls back to localStorage-only when no API answers.

## Multiplayer (QUICKMATCH)

Real online play lives in `server/mp.cjs` — a WebSocket room relay on `/ws` (team balance, 15Hz position snapshots, shoot/hit/dead relays). The lobby's **QUICKMATCH** card joins the shared `tdm.yard` room, opens a waiting lobby with the live BLUE/RED roster, and deploys into a Team Deathmatch where remote players render as live rigs.

- **LAN / local**: run `npm start` (`node server/index.cjs`), then open `http://localhost:8787` — or `http://<PC-IP>:8787` from phones/other devices on the same Wi-Fi. Works today.
- **Static deploys (Vercel) can't host the relay** — serverless has no long-lived sockets. The card shows `SERVER OFFLINE` there until you host the relay.
- **Hosting the relay**: deploy this repo to Railway / Render / fly.io — `npm start` is auto-detected, `PORT` comes from the platform env, and the included `Dockerfile` covers Docker-based hosts. Then point the static site at it via **`ws.config.js`**:
  ```js
  window.LM_WS = 'wss://<your-relay-host>/ws';
  ```
  WebSockets aren't same-origin-bound, so the Vercel page can talk to a relay on another host with no CORS setup. Leave `LM_WS` empty when the game and relay share an origin (Docker / LAN / full-stack host).

## Known limits in this version

- **X login needs app credentials:** `server/index.cjs` implements the real OAuth 2.0 + PKCE flow — it activates once `X_CLIENT_ID` / `X_CLIENT_SECRET` are set in `.env` (register an app at developer.x.com). Without them, the in-page preview flow is used.
- **Progress syncs via the API:** saves persist in `localStorage` (`lm_save_v1`) and mirror to the server store — `data/players.json` by default, Redis when `REDIS_URL` is set in `.env`.
- **Multiplayer needs the `/ws` relay hosted:** QUICKMATCH (lobby FEATURED row) works wherever `server/index.cjs` runs — LAN out of the box, or any stateful host (see the Multiplayer section). It can't run on a static-only deploy. Other lobby online buttons (ranked, private matches, co-op, friends, store, battle pass) still show the honest "REQUIRES ONLINE SERVICES" badge.
- **Settings that persist:** master/SFX/ambience volume busses, render scale, reduced motion, HUD scale, invert-Y, quality preset — all saved into `lm_save_v1`.

## Project structure

```
luckymilitia-codebase/
  index.html
  package.json
  vite.config.js
  README.md
  src/
    style.css
    game.js
  server/
    index.cjs                   (zero-dep backend: statics + auth + progress API + X OAuth)
  tools/
    smoke.cjs                   (headless match/regression test)
  .env                          (local config — gitignored)
  .env.example
  vendor/
    three.min.js
    gltf-loader.min.js
  assets/
    logo.webp
    key-art.webp
    soldier-poster.webp
    models/
      soldier.glb                 (Quaternius fallback bots)
      operator/
        soldier_bot.glb           (Grab3D rig — battlefield bots)
        soldier_lobby.glb         (Grab3D rig — lobby viewer)
        weapon_rifle.glb
        weapon_smg.glb
        weapon_shotgun.glb
        weapon_sniper.glb
        CREDITS.txt
      env/                        (Poly Haven CC0 props — optimized GLBs only)
        <id>/<id>_opt.glb         (decimated via gltf-transform meshopt simplify)
        CREDITS.json
      veg/                        (Quaternius Stylized Nature MegaKit GLBs — trees/pines/dead/bush/grass/rocks)
        CREDITS.json
      bldg/                       (Kenney City Kit Suburban + City Kit Roads GLBs — town ring, road tiles, props)
        Textures/colormap.png     (shared atlas all Kenney GLBs reference)
        CREDITS.json
    tex/                          (ambientCG CC0 PBR sets — see Graphics)
    tex/sky_*.jpg                 (4 Poly Haven HDRIs → tonemapped equirect — per-map scene.environment)
  asset-src/
    models-env/                   (Poly Haven source .gltf+.bin+textures — NOT served at runtime)
  tools/
    shot.cjs                      (headless screenshot + perf harness — see below)
    assetview.html                (prop contact-sheet viewer: /tools/assetview.html)
    smoke.cjs                     (headless flow/mode/map checks)
```

### Environment props pipeline

`assets/models/env/` holds 22 Poly Haven CC0 props placed by `putProp()`
(barriers, barrels, tyres, covered car, street lamps, crates/pallet, fallen log,
stump, dead trunk, chain-link fence, pipe run). Sources were downloaded from the
Poly Haven API, inspected in `tools/assetview.html`, decimated with
`@gltf-transform` (`weld + simplify + prune`) into self-contained `<id>_opt.glb`
files, and only those optimized GLBs live under `assets/` — raw `.gltf/.bin`
sources sit in `asset-src/models-env/` outside the runtime tree. Rejected
candidates (dense photogrammetry scans that wouldn't decimate: full trees,
boulder, large barrier, second stump/log) are not shipped. Per-prop colliders
and invisible bullet-blocking hit boxes are registered in `mapExtras` like any
other cover. Re-run the pipeline: fetch with the Poly Haven `files` API, then
`gltf-transform` weld/simplify/prune → `<id>_opt.glb`.

### Vegetation & sky (`fps-buildings-env-kit`)

`assets/models/veg/` holds 22 Quaternius Stylized Nature GLBs (CC0) copied from
the `fps-buildings-env-kit` repo (kept at repo root as the source). `putVeg()`
places them like `putProp()` — real trees replaced the primitive trunk+sphere
trees in the shared arena and on valley; pines on frost, dead snags on dust/rust,
bushes/fern along the yard walls, and the instanced ground scatter swaps its
placeholder cones/rocks for `grass_tall`/`rock_med` geometry when the GLBs land
(still one draw call per set).

`assets/models/bldg/` holds Kenney City Kit Suburban + City Kit Roads GLBs
(CC0) — a 10-building town ring on the outer ground plane around the yard
(visible over the compound wall), an access road of painted tiles by the east
gate, plus construction props (barrier, cones, street light) inside the yard.

`assets/tex/sky_*.jpg` are the 4 kit HDRIs (kloppenheim_02/06, urban_street_01,
urban_alley_01) converted to tonemapped equirect JPGs via OpenCV —
`envFor(key)` PMREM-bakes + caches each and `applyMap()` picks one per map via
`MAPCFG.skyTex` (clear kloppenheim for most maps, overcast 06 for
frost/shipment/rust, urban street for docks, alley for dome).
