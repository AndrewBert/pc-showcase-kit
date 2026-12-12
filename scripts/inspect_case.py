"""List every part in a converted case GLB with its size and position, in millimetres.

Use it on build/case_raw.glb (after the cascadio step, not on the packed viewer/case.glb) to:
  - learn the maker's part names, so you can write a rules file for convert_case.py
  - find mounting points: motherboard standoffs, PCIe slots, PSU bay, fan brackets

Usage:
  python -I scripts/inspect_case.py build/case_raw.glb [--min-mm 20] [--grep GLASS]
Columns: faces, name, min corner [x,y,z], size [x,y,z]. Sorted by face count.
"""
import argparse, os, re, sys
import trimesh

ap = argparse.ArgumentParser()
ap.add_argument("glb")
ap.add_argument("--min-mm", type=float, default=0, help="hide parts smaller than this on every side")
ap.add_argument("--grep", help="only names matching this regex (case-insensitive)")
ap.add_argument("--scale", type=float, default=1000.0, help="unit scale to mm (1000 for cascadio output, 1 if already mm)")
a = ap.parse_args()

if not os.path.isfile(a.glb):
    sys.exit(f"not found: {a.glb} (run convert_case.py first; it writes build/case_raw.glb)")
try:
    s = trimesh.load(a.glb)
except Exception as e:
    sys.exit(f"could not read {a.glb}: {e}\n"
             "Use the raw model, build/case_raw.glb. The packed viewer/case.glb is compressed and trimesh can't read it.")
if not isinstance(s, trimesh.Scene):
    s = trimesh.Scene(s)
print("parts", len(s.graph.nodes_geometry), "faces", sum(len(g.faces) for g in s.geometry.values()))
print("bounds mm", (s.bounds * a.scale).round(0).tolist())
rx = re.compile(a.grep, re.I) if a.grep else None
rows = []
for n in s.graph.nodes_geometry:
    if rx and not rx.search(n):
        continue
    T, g = s.graph[n]
    m = s.geometry[g].copy()
    m.apply_transform(T)
    b = (m.bounds * a.scale).round(0)
    sz = b[1] - b[0]
    if sz.max() < a.min_mm:
        continue
    rows.append((len(m.faces), n, b[0].astype(int).tolist(), sz.astype(int).tolist()))
rows.sort(key=lambda r: -r[0])
for r in rows:
    print(r[0], r[1], r[2], r[3])
