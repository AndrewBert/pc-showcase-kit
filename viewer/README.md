# viewer

The showcase page. It shows the example build in `examples/o11d-evo-rgb` until your agent adapts it to your PC (see the skill, step 5).

```
index.html        the page: layout, styles, buttons. Rarely needs changes
main.js           the engine: renderer, studio lighting, case loading, desk scene, Showcase tour, recording
build.json        this build: title, part list, sidebar note, case files and placement, music timing, Showcase shots and captions
parts/            one file per hand-built part, run in this order by main.js:
  fans.js           case fans, plus the fan builder the cooler and GPU reuse
  motherboard.js    board, silkscreen, heatsinks, slots, CPU
  ram.js  ssd.js  cooler.js  gpu.js  cables.js  psu-hdd.js
```

It loads, next to itself:
- `case.glb` (or `case.b64.txt` as a fallback) from `scripts/convert_case.py`. Not in git.
- `song.mp3` (or `song.b64.txt`), optional. Not in git. With no song the sound controls hide and the Showcase runs silent.

Serve the folder to test it (browsers block `fetch` and modules from `file://`): `python -m http.server 8765`, then open `http://127.0.0.1:8765/index.html`. Add `?share` for the share view: one Play button, no side panel.

## three.js version

**three.js r187** (0.187.0, October 2026), loaded as ES modules from jsdelivr through the import map in `index.html`, with the `examples/jsm` add-ons (OrbitControls, GLTFLoader, UnrealBloomPass, ShaderPass, GTAOPass) and three's own meshopt decoder. To move to a newer release, change the version in the import map's two URLs, then run the checks in the skill's step 6.

How the page uses it:
- **Post effects** run in the renderer's own HDR chain (`outputBufferType: HalfFloatType` + `renderer.setEffects([...])`): scene with 4x MSAA, ambient occlusion, bloom, vignette and fade, then tone mapping and sRGB once, in three's output step. No EffectComposer.
- **Ambient occlusion** (`GTAOPass`) darkens the gaps where parts meet and grounds the case on the floor. It works in mm (radius 250), runs at CSS-pixel resolution (half res on a 2x phone), leaves see-through things that write no depth (the glass, the floor shadows, light halos) out of its depth pass, and turns itself off if the first seconds average under 40 fps. `?ao=off` turns it off, `?ao=on` keeps it on a slow device.
- **Tone mapping** is ACES (the same curve the r147 page used in its own final pass) plus a 1/255 dither so the dark backdrop doesn't band, set as three's `CustomToneMapping`. The Exposure slider is `renderer.toneMappingExposure`.
- **Light units** are physical (three removed the old ones in r165): directional and hemisphere lights are the old values × π, point lights fall off as 1/distance.
- **Turntable** speed is frame-rate independent (`controls.update(dt)`), so it spins the same on a 120 Hz phone.

## Part file contract

Each `parts/*.js` exports one function. `main.js` calls it with the kit `k`: `k.T` is three.js, plus the shared builders (`B`, `bx`, `cyl`, `merge`, `poly`, `hole`, `basis`, `M`, `orient`, `sign`, `label`, `canvasTex`, `glow`, `std`, `tag`), shared materials, the `cad` group (the case's coordinates, in mm) and whatever earlier parts returned (for example `fan`, `putFan`, `goldM`). Whatever a part returns is added to `k` for the parts after it. Tag every mesh with its part id from `build.json` (`tag(mesh,'gpu')`) so the sidebar can find it.

## Record button

Record saves one Showcase loop as a video. In a normal browser it downloads the file. Inside a Claude artifact, page downloads are blocked unless the artifact declares the downloads capability when it is published; without it the button falls back to a plain download, which the artifact frame may block.
