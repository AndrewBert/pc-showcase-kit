---
name: pc-showcase
description: Build a rotatable 3D showcase web page of the user's own PC, from the case maker's real CAD file plus hand-built parts sized from specs. Use when the user asks for a 3D model, 3D showcase or 3D page of their PC or PC build.
---

# Make a 3D showcase of the user's PC

You end with one web page: the user's real case, their parts inside at real sizes, studio lighting, RGB, spinning fans and a Showcase camera tour. Work through the steps in order. Ask the user before every download.

The repo's starting point is `viewer/` (the page, `build.json` for the build's details and `parts/` for the part models), which shows the example build in `examples/o11d-evo-rgb`. You will adapt that page to the user's PC.

## 1. Read the parts list

**You run the scan yourself, first, before you ask the user anything.** Never ask the user to run a command, paste anything, open System Information or click through apps. Do not drive admin app windows (CPU-Z, L-Connect) with computer use: they ignore its clicks.

First check that your shell is on the user's PC: `uname -s` prints `MINGW64…` or `MSYS…` in Git Bash on Windows, and `command -v powershell.exe` finds PowerShell. If it prints `Linux` or `Darwin`, or there is no `powershell.exe`, you are in a sandbox (Cowork in the Claude desktop app works this way) and the scan can't see the user's parts from there. Then:

1. **If you have computer use,** run the scan through the PC's own PowerShell. In File Explorer, open the repo folder, click the address bar, type `powershell` and press Enter: a normal (not admin) PowerShell window opens in that folder. Type `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\detect_parts.ps1` and press Enter. The script writes `build\parts.json` into the repo folder, which is your attached workspace folder, so read it from there with your file tools. Close the window when it's done.
2. **If you don't,** stop and tell the user in one line that the parts scan needs Claude Code, which runs on their PC: the Code tab in the Claude desktop app, or the `claude` command in a terminal, opened in this repo folder. Don't fall back to asking them for each part.

If your shell is on the PC, run the scan script with your shell tool. From Git Bash (Claude Code's shell on Windows), use forward slashes:

```
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/detect_parts.ps1
```

From PowerShell: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\detect_parts.ps1`

It needs no admin rights and changes nothing. It prints a short summary and writes everything to `build/parts.json` (git ignores `build/`). Read that file. It has:
- `board`, `cpu`, `ram` (each stick's `maker` and `partNumber`; `makerFrom` says whether the maker came from Windows, the JEDEC id or the part number), `gpu` (with `boardPartner`, the card's maker, and `vramGB`; an entry with `integrated: true` is the CPU's built-in graphics, not a card, so leave it out of the build), `drives`, `monitors` (model and approximate size) and `displays` (resolution and refresh rate per monitor)
- `usb`: devices that talk over USB. AIO coolers, fan and RGB hubs and "digital" power supplies (Corsair HXi, RMi and AXi, NZXT E series) show up here. `busName` is the name the device reports about itself and is often the exact model. Entries flagged `looksLikePsu` or `likelyCoolingOrRgb` are the ones to read first. Cameras, mics, docks, keyboards and mice are never flagged.
- `software` and `settingsFiles`: installed fan and RGB apps and their settings files on disk. Read the small settings files (JSON, XML, INI, CONFIG) for fan counts, fan names and lighting colours.
- `signalRgb`: the devices SignalRGB found on this PC and how each channel is set up, from its registry key. SignalRGB's folders hold a library of every device it supports, so the scan skips them: never take a device from that library as part of this PC.
- `fanControl`: fan and header names from FanControl. Only `namedByUser` tells you anything: names like "System Fan #1" or "Pump Fan" are the board's headers, not fans, and don't prove an AIO.
- `maybePrebuilt` and `system`: for a prebuilt PC, the system model often names the case.
- `tools`: CPU-Z (any build, including a board maker's own such as "CPU-Z MSI"), OpenRGB and HWiNFO if they are already installed.
- `stillNeeded`: the parts the scan could not find. This is your list of questions.

Count RAM sticks from the `ram` list, one entry per stick. Never work out the count from the total: 64 GB can be 2 × 32 or 4 × 16.

Look up each part you found on its maker's spec page: the GPU's length, height, slot count and fan count (use `boardPartner` plus the name); the RAM kit's height and whether it has RGB (search the `partNumber`); the AIO's radiator size.

Two look-ups often stay open, and the scan lists both in `stillNeeded`. A stick's part number is the module's, not the kit's: G.Skill's `F5-6000J3038F16G` fits Trident Z5 RGB, Trident Z5 Neo and Flare X5, so if the search can't pick one, ask which series and whether it lights up. The GPU's ids give the maker and the chip, not which of that maker's cards it is (PNY sells several RTX 4080 SUPER designs that look different); search `boardPartnerModelId` with the chip name, and if that finds nothing, the photo or the user settles it.

### Filling the gaps

Work through `stillNeeded` in this order. Stop for a part as soon as you have it.

1. **Settings.** For RGB colours, fans and the cooler, read `signalRgb` and the files in `settingsFiles` first. From a sandbox you can't open these paths or run the tools in steps 2 and 3, so go straight to the photo.
2. **OpenRGB, if installed** (`tools.openrgb`): `"<path>" --noautoconnect --list-devices` lists the RGB devices it can see. It may ask for admin rights; if Windows shows a prompt, tell the user it is OpenRGB reading their devices.
3. **CPU-Z, only for a blank RAM part number or a blank board name.** If it is installed (`tools.cpuz`), run it in its no-window report mode: `"<path>" -txt=<full path>\build\cpuz` writes a text report (look for `cpuz.txt` there, or in CPU-Z's own folder). It needs admin rights, so Windows shows the user one prompt to allow. If CPU-Z is not installed, ask before you download the zip from cpuid.com. Don't use HWiNFO for this, even when `tools.hwinfo` is set: its command-line reports need the paid Pro version.
4. **One photo.** Ask once for a photo of the PC with the glass side facing the camera and the lights on. One photo answers the case, case colour, layout, cooler, fan count and positions, and RGB colours together. Do this before you ask about those parts one by one. For a moving lighting effect, a screenshot of the effect's screen in their RGB app (name, colours, speed) beats any description.
5. **The power supply.** Windows can't see most power supplies. Ask once: "Which power supply do you have?" If they don't know, offer two easy ways: you can search their email for the order confirmation, if you can read their mail and they say yes; or they can send a photo of the label on the side of the power supply.
6. **Ask what is left**, one question at a time, with likely answers to pick from where you can (for example "Is the cooler an AIO or an air cooler?").

If an app window really has to be opened (it shouldn't), ask the user to click it. CPU-Z, L-Connect and similar apps run as admin and ignore clicks from computer use.

Keep a short parts list as you go, and mark each part as **detected** (from the scan), **confirmed** (the user said so, or a photo shows it) or **not confirmed** (an order email, a guess from a photo, a likely variant). An order email is a lead, not proof: the user may have returned or swapped the part. Show the user the not-confirmed parts in one message before you build, so they can correct them.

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

## Lessons from the first outside test

- **The parts step took most of a 30-minute run.** The agent's shell was a Linux sandbox, so the scan couldn't run. It asked the user to do steps by hand, fell back to System Information, had the user install CPU-Z and click its tabs (computer use couldn't drive that admin window), guessed the RAM stick count from the total, and searched email for the power supply. The scan now writes `build/parts.json` and lists what is still missing, step 1 says how to run it from a sandbox without the user's hands, and it gives one fallback order.
- **The first run on a real PC (Dec 2026) found the main parts but misled in six places.** It listed the Ryzen's built-in graphics as a second card, read the G.Skill RAM maker as "Unknown", listed SignalRGB's library of supported devices as if it were the PC's hardware, flagged a webcam, a dock and a mic as cooling devices, missed the MSI build of CPU-Z, and stopped asking about fans because FanControl's default header names existed. The scan now handles each of these.
