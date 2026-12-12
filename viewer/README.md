# viewer

`index.html` is the showcase page. It shows the example build in `examples/o11d-evo-rgb` until your agent adapts it to your PC (see the skill, step 5).

It loads, next to itself:
- `case.glb` (or `case.b64.txt` as a fallback) from `scripts/convert_case.py`. Not in git.
- `song.mp3` (or `song.b64.txt`), optional. Not in git.

Serve the folder to test it: `python -m http.server 8765`, then open `http://127.0.0.1:8765/index.html`.

## three.js version

This page uses **three.js r147** (November 2022) as classic script tags from jsdelivr, with the `examples/js` add-ons (OrbitControls, GLTFLoader, EffectComposer, UnrealBloomPass) and the meshoptimizer 0.21.0 decoder. r147 is the last release that still ships those script-tag add-ons, so a newer three.js can't just be swapped in.

A rewrite for current three.js (ES modules with an import map, `examples/jsm`) is in progress. It will replace this folder in a pull request, and split the part models into their own files.
