# Sundown Drive — credits

Everything shipped in this folder is CC0 / public domain or written for this game. Crediting is not required; we credit anyway.

## Models (CC0 1.0)
- `models/truck.glb` and the other cars — **Kenney, Car Kit** — https://kenney.nl/assets/car-kit
- `models/cactus.glb`, `bush*.glb`, `rock_*.glb`, `barrel.glb` — **Kenney, Nature Kit** — https://kenney.nl/assets/nature-kit
- Taken as meshopt-compressed copies from npm `@netforge/asset-library-files` 0.2.0 (`library/lowpoly/`), whose NOTICE lists each pack and its CC0 statement.
- The road, the land, mesas, telephone poles, sky, dust and tyre marks are made in code (`game.js`).

## Sound (original, made for this game — CC0)
- `audio/engine.*`, `wind.*`, `skid.*`, `gravel.*`, `whoosh.*`, `thump.*` are baked to files by `tools/make-audio.py` (numpy + ffmpeg). The game only plays files; nothing is synthesised at run time.

## Code
- three.js r170 (MIT) — https://threejs.org — bundled in `lib/` (`three.module.min.js`, `GLTFLoader`, `meshopt_decoder`).
- Playgama Bridge SDK (`playgama-bridge.js`, npm `@playgama/bridge`).

No real car makes, model names or logos are used.
