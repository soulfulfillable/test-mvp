# Sundown Drive — credits

Everything shipped in this folder is CC0 / public domain or written for this game. Crediting is not required; we credit anyway.

## Models (CC0 1.0)
- `models/street_*.glb`, `models/street_wagon_rapadura_body.webp` (the wagon and the other cars) — **kayquer, Rally Cars Low Poly 3D Models** — https://github.com/kayquer/rally-cars-low-poly-3d-models — CC0 1.0. Fictional cars; no real makes or models.
- `models/cactus.glb`, `bush*.glb`, `rock_*.glb` — **Kenney, Nature Kit** — https://kenney.nl/assets/nature-kit
- `models/mini_male_a.glb`, `mini_male_d.glb` (the two people at the end) — **Kenney, Mini Characters** — https://kenney.nl/assets/mini-characters — CC0 1.0 (via npm `@netforge/asset-library-files`).
- Taken as meshopt-compressed copies from npm `@netforge/asset-library-files` 0.2.0 (`library/lowpoly/`), whose NOTICE lists each pack and its CC0 statement.
- The road, the land, mesas, telephone poles, sky, dust and tyre marks are made in code (`game.js`).

## Sound (original, made for this game — CC0)
- `audio/engine.wav`, `wind.wav`, `skid.wav`, `gravel.wav` (loops), `whoosh.mp3`, `thump.mp3` are baked to files by `tools/make-audio.py` (numpy + ffmpeg). The game only plays files; nothing is synthesised at run time.

## Music — "Soundtrack From the Starcourt Mall" by Bryan Teoh, CC0 1.0
Published on FreePD (freepd.com: "Free Of Attribution, Creative Commons 0"). FreePD closed in 2025; CC0 is irrevocable, and the
public GitHub repository `SoundSafari/CC0-1.0-Music` keeps the catalogue as published (path
`freepd.com/Soundtrack From the Starcourt Mall.mp3`). We use the first 96 seconds, mono, with a 3.5 s fade at the end, lowered
under the engine (about −20 LUFS) → `audio/bgm.mp3`. The loop point is a fade, not a seamless seam.

## Code
- three.js r170 (MIT) — https://threejs.org — bundled in `lib/` (`three.module.min.js`, `GLTFLoader`, `meshopt_decoder`, postprocessing passes).
- Playgama Bridge SDK (`playgama-bridge.js`, npm `@playgama/bridge`).

No real car makes, model names or logos are used.
