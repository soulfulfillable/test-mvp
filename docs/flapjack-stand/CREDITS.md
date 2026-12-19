# Flapjack Stand (Playgama build) — third-party assets and licenses

All sound in this build ships as recorded audio files (OGG Vorbis, plus MP3 for Safari). Nothing is synthesized in
code. Every file below is **CC0 1.0 (public domain dedication)** — no attribution required, credited anyway.
Where they came from: the npm registry and raw.githubusercontent.com, the two outside sources the build
environment reaches.

## Sound effects — "SFX Kit" by Wyzowl, CC0 1.0

Obtained from the npm package `@fastmotion/sfx@0.7.0` (`LICENSE-SOUNDS`: CC0 1.0 Universal). Re-encoded to mono,
loudness-matched (about −16 LUFS). Names map as:

| In game (`audio/`) | Source file in the package (`sounds/…`) | Used for | Processing beyond re-encoding |
|---|---|---|---|
| `pour` | `everyday-props/props-splash.flac` | batter poured | low-pass 3.5 kHz |
| `flip` | `whooshes/whoosh-fast-soft.flac` | pancake flipped | — |
| `tss` | `celebration/celebration-applause-small.flac` | pancake lands on the griddle | high-pass 4.2 kHz, 0.7 s cut with fades |
| `sizzle` | `celebration/celebration-applause-big.flac` | griddle hiss while pancakes cook (loop) | high-pass 3.8 kHz twice, 3 s loop with a 0.5 s crossfaded seam |
| `serve` | `foley/foley-glass-touch.flac` | pancake on the plate | — |
| `coin` | `money/money-coin-drop.flac` | guest pays | — |
| `bell` | `everyday-props/props-shop-bell.flac` | a guest walks up | — |
| `perfect` | `shimmers/shimmer-short-sparkle.flac` | flipped at the right moment | — |
| `done` | `tones/tone-ding-high.flac` | order finished | — |
| `wow` | `notifications/notification-success-sparkle.flac` | three just-right pancakes in a row | — |
| `burnt` | `notifications/notification-failure-deflate.flac` | pancake burns | — |
| `trash` | `notifications/notification-failure-thud.flac` | burnt pancake tossed | — |
| `leave` | `notifications/notification-failure-low.flac` | guest walks away / goal missed | — |
| `register` | `money/money-register.flac` | something bought, tips doubled | — |
| `dayend` | `notifications/notification-success-fanfare.flac` | day finished, goal met | — |
| `butter` | `pops/pop-small-bubble.flac` | butter on the stack | — |

About the two griddle sounds: no CC0 recording of frying could be reached from the build environment, so the hiss
is a real recording of applause with the low end filtered out (a common foley stand-in). It is a filtered
recording, not generated audio. Nobody listened to it in the build environment — if it reads as clapping on a
phone, replace `audio/sizzle.*` and `audio/tss.*` with a frying recording (keep the names).

## Interface sound — UI SFX by Romain Simon (https://uisfx.com), audio CC0 1.0

`tap` = `sounds/soft/press.mp3` from the npm package `uisfx@0.4.0` (`LICENSE-AUDIO`: CC0 1.0).

## Music — "Hillbilly Swing" by Kevin MacLeod, CC0 1.0

Published on FreePD (freepd.com: "Free Of Attribution, Creative Commons 0"). FreePD closed in 2025; the file was
obtained from the public GitHub repository `SoundSafari/CC0-1.0-Music`, path `freepd.com/Hillbilly Swing.mp3`,
which keeps the FreePD catalogue as published. We use the first 92 seconds with a 2.5 s fade at the end, lowered
under the effects (about −19 LUFS) → `audio/bgm.ogg` / `audio/bgm.mp3`. The loop point is a fade, not a
seamless cut.

## SDK

`playgama-bridge.js` — Playgama Bridge SDK 2.5.3, from npm `@playgama/bridge@2.5.3` (`dist/playgama-bridge.js`),
license in the package. Refresh it with `npm pack @playgama/bridge` before each upload.

## 3D models and renderer

| What | Source | License |
|---|---|---|
| Room and kitchen parts — checker floor, wall with the order window, fridge, counters, plates, bowl (`kk/`) | KayKit Restaurant Bits 1.0 by Kay Lousberg — github.com/KayKit-Game-Assets/kaykit-restaurant-bits-1.0 | CC0 1.0 |
| Guests (`nf/blocky_*.glb`, with idle / walk / emote animations) | Kenney Blocky Characters — kenney.nl, taken from npm `@netforge/asset-library-files` | CC0 1.0 |
| Trees, bushes (`nf/tree_*.glb`, `nf/bush*.glb`) | Quaternius nature models, taken from npm `@netforge/asset-library-files` | CC0 1.0 |
| `lib/` | three.js r170 (module build, GLTFLoader, meshopt decoder, RoundedBoxGeometry, SkeletonUtils, BufferGeometryUtils) | MIT |

The griddle station, awning, pancakes, butter and syrup are built in code (`view3d.js`).

## Everything else

Code, the scene built in code and text: © 2026 Soulfulfill / Treasurefield Studio. Fonts: system fonts only,
nothing bundled.
