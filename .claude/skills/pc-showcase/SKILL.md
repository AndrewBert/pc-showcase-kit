---
name: pc-showcase
description: Build a rotatable 3D showcase web page of the user's own PC, from the case maker's real CAD file plus hand-built parts sized from specs. Use when the user asks for a 3D model, 3D showcase or 3D page of their PC or PC build.
---

# Make a 3D showcase of the user's PC

You end with one web page: the user's real case, their parts inside at real sizes, studio lighting, RGB, spinning fans and a Showcase camera tour. Work through the steps in order. Ask the user before every download.

The repo's starting point is `viewer/` (the page, `build.json` for the build's details and `parts/` for the part models), which shows the example build in `examples/o11d-evo-rgb`. You will adapt that page to the user's PC.

## 1. Read the parts list

Run `scripts/detect_parts.ps1` in PowerShell:

```
powershell -ExecutionPolicy Bypass -File scripts\detect_parts.ps1
```

It reads the board, CPU, GPU, RAM, drives and monitors, plus fan and RGB software (iCUE, L-Connect, FanControl, SignalRGB). Windows cannot see the **case**, the **power supply** or the **CPU cooler**, and usually not the fan models. Ask the user for those, one question at a time. Also ask:
- the case colour and whether it uses a reversed or standard layout
- where each fan group sits (top, side, bottom, rear) and how many

For the GPU, the PCI `SUBSYS` vendor id tells you the board partner (for example PNY, ASUS, MSI). Look up that exact card's length, height, slot count and fan count on the maker's spec page.

## 2. Find the case maker's CAD file

Search the case maker's product page for a CAD, 3D or STEP download. Many makers publish one (Lian Li does for the O11D EVO RGB). Tell the user what you found and ask before you download it. Read any terms on the download page and tell the user about them.

If there is no CAD file, build a plain case from the maker's published dimensions (outer size, glass panels, fan mounts) and say so.

Keep the CAD file and everything made from it out of git. `.gitignore` already blocks them.

## 3. Convert the case

Ask before the installs: pip downloads cascadio, trimesh and numpy, and the first run of the converter downloads gltfpack with `npx`. Check `python --version` (3.10 or newer) and `node --version` first.

```
python -m venv .venv
.venv\Scripts\python -m pip install -r scripts\requirements.txt
.venv\Scripts\python -I scripts\convert_case.py "path\to\case.stp" --out viewer
```

On a Mac or Linux, use `python3` and `.venv/bin/python` in place of `.venv\Scripts\python`.

If the maker's download is a `.zip`, unzip it into a folder outside the repo first. If it is only an `.igs`/`.iges`, `.x_t`, `.sldprt` or `.3mf` file, the converter can't read it: say so to the user and build a plain case instead (step 2).

This runs cascadio (STEP to GLB), then trimesh (drops parts under 20 mm such as screws and rivets, scales to mm, and merges the rest into the groups the viewer knows: `glass`, `led`, `rubber`, `alu`, `mesh`, `steel`, `panel`, `under`), then gltfpack (`-cc -kn -km`). Add `--b64` to also write `case.b64.txt` for hosts that refuse `.glb`.

The default grouping guesses from part names. Each maker names parts differently, so check the result:
1. Run `.venv\Scripts\python -I scripts\inspect_case.py build\case_raw.glb --min-mm 20` and read the names. Use the raw model in `build`, not the packed `viewer\case.glb`, which trimesh can't read.
2. Write a rules file like `examples/o11d-evo-rgb/case_rules.json` for this case (which names are glass, LED strips, the removable panel, screws). Keep it outside `examples/` unless you mean to contribute it. Repeated names show up as `BL`, `BL_1`, `BL_2`: a rule for `^BL$` matches all of them.
3. Re-run `.venv\Scripts\python -I scripts\convert_case.py --skip-step --rules your_rules.json --out viewer`. `--skip-step` reuses `build\case_raw.glb`, so it needs no STEP path.

## 4. Find the mounting points

Use `inspect_case.py` again (on `build\case_raw.glb`) to find the motherboard tray and standoffs, the PCIe slot openings, the PSU bay, the drive cage and the fan brackets. Its numbers are the CAD file's own millimetres, Y up, with the origin wherever the maker put it.

The page doesn't use those numbers as they are: it puts the converted model in a `cad` group (and the feet and bottom I/O in an `under` group) and moves them by `case.placement` in `viewer/build.json`: `reversed` turns the case 180° around Z (reversed-layout cases are mounted upside down), `height` lifts it so it stands on y = 0, `underLift` lifts the feet and bottom I/O (`under_below_mm` in the rules file), `offsetX` centres it and `turn` faces it to the viewer. The example's values are for the O11D EVO in reversed mode. For a new case, set them from the case's bounds (the `bounds mm` line `inspect_case.py` prints); a standard-layout case uses `reversed: false`. Then convert each mounting point into the page's coordinates through the same move and rotation, and write it down in mm.

## 5. Build and place the parts

**Before this step:** building part models in three.js is the hardest step in this kit. If you are not running a top model, tell the user their parts may look rough, and offer to hand this step to a stronger model or subagent. The original build used Fable on medium effort; its first round of parts with a weaker setup came out rough.

The page is split so you change data and part files, not the engine (`viewer/README.md` has the layout):
- In `viewer/build.json`: the title, subtitle and sidebar `note`; the `parts` list (id, name, one-line spec, colour); the Showcase `captions` for the user's parts. Keep each part's `id` stable: the part files tag their meshes with it.
- In `viewer/parts/`, one file per part. Resize each to the real part: GPU length, height and slots (`gpu.js`); board form factor (ATX 305 × 244 mm, mATX 244 × 244 mm, ITX 170 × 170 mm) in `motherboard.js`; RAM height (`ram.js`); cooler height and tower count (`cooler.js`); 120 or 140 mm fans (`fans.js`). A part the user doesn't have (no hard drive, say): delete its line in `main.js` and its file.
- Place each part on its mounting point from step 4.
- Fans: `putFan(kind, part, x, y, z, axis)` in `fans.js`. Count and place them to match the user's answer.
- Showcase camera: each entry of `showcase.shots` in `build.json` is a cut, with keys `[beat, target x, y, z, azimuth, elevation, distance]`. Point the GPU, cooler and memory shots at where those parts now sit.
- Remove the example's desk scene monitors or rebuild them from the monitors step 1 found (`main.js`, `desk scene`).

## 6. Build and check the page

Serve the folder (browsers block `fetch` from `file://`). The page loads three.js from a CDN, so it needs internet.

```
cd viewer
python -m http.server 8765
```

Open `http://127.0.0.1:8765/index.html` (add `?share` for the share view). Take a screenshot of each camera view (Three-quarter, Front, Glass side, Back, Top), run the Showcase once, and read the browser console for errors. Fix what looks wrong and check again.

## 7. Share it

Ask the user where it should live: a local folder, GitHub Pages, or a Claude artifact. Remember the case model belongs to its maker: only publish it if the user is fine with that after reading the maker's terms.

## Showcase music

The kit ships with no song. If the user wants music, they pick a track they have the right to use. Put it next to the page as `song.mp3` and set `music.credit` in `build.json`. The Showcase timing in `build.json` `music` (`bar` length, `loop`, `offset`, the `drops` and `flash` beats, and the `kicks` and `accents` onset lists, in seconds) was measured from the original build's song. Re-measure them for the new song with a beat tracker (for example librosa onset detection) so the cuts land on its beats. With no song, the Showcase runs silent on the frame clock.

## Lessons from the original build

- **No normals in the CAD model.** The converted case rendered pure black. The page computes normals at load with a hard-edge split (40°, 20° for glass): see `creaseNormals`.
- **Tone mapping ran twice.** With bloom on three.js r147 it crushed the darks. Tone map once: the page now lets three's output step do it (`setEffects`), so effect passes must not tone map.
- **Claude artifacts don't serve `.glb`.** Use `--b64` and ship `case.b64.txt`. The page tries `case.glb` first, then the base64 copy.
- **CAD part names are the only clue** to what each part is. Read them and map them by hand.
- **iPhone silent switch mutes web audio.** Set the audio session to playback and loop a silent clip before the music starts. The page already does this.
- **Page downloads are blocked in artifacts.** The Record button needs the artifact downloads permission there.
