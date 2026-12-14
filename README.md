# pc-showcase-kit

Turn your own PC into a rotatable 3D showcase page with a coding agent.

You clone this repo and tell your agent: **"make a 3D showcase of my PC"**. The agent reads your parts from Windows, downloads your case maker's real CAD file, converts it to a small web model, builds your GPU, cooler, fans, RAM and board in three.js at their real sizes, and puts it all in one web page with studio lighting, RGB, spinning fans and a cinematic Showcase tour.

It was built from a real build: a Lian Li O11 Dynamic EVO RGB in reversed layout. That build is in [`examples/o11d-evo-rgb`](examples/o11d-evo-rgb).

## Use the strongest model you have for the 3D steps

Use the strongest model you have for the 3D steps. This kit was built with **Fable on medium effort**. A weaker model can still read your parts and convert the case, but the hand-built part models (GPU, cooler, fans, RAM) come out noticeably worse: flatter shapes, wrong proportions, and parts that don't sit on their mounting points. In the original build, the first round of parts came out rough, and they only looked right once Fable rebuilt them.

## Quick start (Claude Code, Windows)

1. Install [Claude Code](https://claude.com/claude-code), Python 3.10 or newer (64-bit, from python.org) and Node.js 18 or newer. On Windows, tick "Add python.exe to PATH" in the Python installer.
2. Clone this repo and open it:
   ```
   git clone https://github.com/AndrewBert/pc-showcase-kit
   cd pc-showcase-kit
   claude
   ```
3. Say: `make a 3D showcase of my PC`.

Use Claude Code: the `claude` command in a terminal, or the Code tab in the Claude desktop app. Its shell runs on your PC, so it can scan your parts by itself. Cowork in the desktop app works in a Linux sandbox that can't see your hardware: there the scan works only if Claude has computer use turned on.

The agent follows [`.claude/skills/pc-showcase/SKILL.md`](.claude/skills/pc-showcase/SKILL.md). Other agents start from [`AGENTS.md`](AGENTS.md), which points to the same file.

The agent scans your PC itself first: board, CPU, GPU, RAM kit, drives, monitors, and any AIO cooler, fan or RGB hub, or power supply that talks over USB. It saves the result to `build/parts.json`, which stays on your machine. Then it asks you only for what the scan couldn't find, usually the case and the power supply. A photo of your PC with the lights on answers most of those questions at once. It asks before it downloads anything.

The case conversion needs internet the first time: pip downloads cascadio and trimesh, and `npx` downloads gltfpack.

### On a Mac or Linux

Parts detection is Windows only, so tell the agent your parts yourself. The case conversion works the same; only the venv path changes (`.venv/bin/python` in place of `.venv\Scripts\python`):

```
python3 -m venv .venv
.venv/bin/python -m pip install -r scripts/requirements.txt
.venv/bin/python -I scripts/convert_case.py path/to/case.stp --out viewer
```

## What's in the repo

```
.claude/skills/pc-showcase/SKILL.md   the agent's step-by-step instructions
AGENTS.md, CLAUDE.md                  pointers to the skill for any agent
scripts/
  detect_parts.ps1                    scans the parts Windows can see, writes build/parts.json (read-only, no admin)
  convert_case.py                     STEP -> GLB (cascadio), drops screws, groups materials (trimesh), compresses (gltfpack)
  inspect_case.py                     lists case parts with size and position, to find mounting points
  requirements.txt                    cascadio, trimesh, numpy (tested version ranges)
viewer/
  index.html, main.js                 the showcase page (three.js r187, ES modules)
  build.json                          this build: names, parts list, case file, music timing, Showcase shots
  parts/*.js                          one file per hand-built part (fans, board, RAM, SSD, cooler, GPU, cables, PSU)
examples/o11d-evo-rgb/
  case_rules.json                     part-name rules for Lian Li's CAD file
  README.md                           where to get that case's CAD file, and how the example was built
```

## What is never in the repo

- **Case CAD files.** The case maker owns them. Your agent downloads its own copy from the maker's site, and the converted model stays on your machine. `.gitignore` blocks `.stp`, `.step`, `.glb` and `case.b64.txt`.
- **Music.** The Showcase runs silent until you add your own `song.mp3` next to the page.

## Status

- **v0.2 (now):** the viewer runs on current three.js (r187) as ES modules, with each part model in its own file under `viewer/parts/` and the build's details in `viewer/build.json`.
- **v0.1:** the pipeline and the viewer from the original build, on three.js r147 (2022) script tags.
- Parts detection is Windows only for now. Mac and Linux come later.

## Licence

MIT for the code in this repo. See [LICENSE](LICENSE). three.js and the meshoptimizer decoder load from a CDN and are MIT too. cascadio and trimesh are installed by pip, gltfpack (part of meshoptimizer) by npx, and all three are MIT. cascadio is built on OpenCASCADE, which has its own licence (LGPL 2.1 with an exception).
