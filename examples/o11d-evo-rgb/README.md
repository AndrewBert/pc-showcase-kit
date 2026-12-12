# Example: Lian Li O11 Dynamic EVO RGB, reversed layout

This is the build the kit came from. `viewer/index.html` currently shows it: an O11D EVO RGB in reversed (upside-down) mode with an AM5 board, a dual-tower air cooler, a triple-fan RTX 4080 SUPER, two DDR5 sticks, an NVMe drive, a 3.5" hard drive, an 850 W PSU and ten 120 mm ARGB fans.

## The case model

The CAD file is not in this repo. Lian Li offers a STEP download for this case: look for the CAD/3D file link on the [O11 Dynamic EVO RGB product page](https://lian-li.com/product/o11d-evo-rgb/). It is a CATIA assembly of about 103 MB.

Convert it with the rules in this folder:

```
python -m venv .venv
.venv\Scripts\python -m pip install -r scripts\requirements.txt
.venv\Scripts\python -I scripts\convert_case.py "path\to\LIAN LI_O11D EVO RGB.stp" --out viewer --rules examples\o11d-evo-rgb\case_rules.json
```

On a Mac or Linux, use `python3` and `.venv/bin/python`. If the download is a `.zip`, unzip it outside the repo first.

On the original build this gave 257 parts and about 1M triangles from cascadio. After dropping screws and grouping, gltfpack made a 1.5 MB model with no visible loss.

## Notes from this case

- Lian Li names its glass `BL` and `C-BL`, the LED strips `LED-TRIP*`, and the removable rear panel `RIGHT-COVER`. `case_rules.json` maps those.
- In reversed mode the case is flipped upside down, but the feet and bottom I/O module stay at the bottom. The rules put those parts in an `under` group, and the viewer flips the rest (`cad.rotation.z = Math.PI`).
