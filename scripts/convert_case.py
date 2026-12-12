"""Turn a case maker's STEP file into a small, web-ready GLB for the viewer.

Steps (the same ones used for the original O11D EVO RGB build):
  1. cascadio: STEP -> raw GLB (metres, Y up)
  2. trimesh:  drop tiny parts (screws, rivets, standoffs under --min-mm),
               scale to millimetres, and merge the rest into material groups
               (glass, led, rubber, alu, mesh, steel, panel, under)
  3. gltfpack: meshopt compression (-cc -kn -km), via npx
  4. optional: case.b64.txt (base64 copy) for hosts that won't serve .glb

Usage:
  python -I scripts/convert_case.py CASE.stp --out viewer/ [--rules examples/o11d-evo-rgb/case_rules.json]

Needs: pip install -r scripts/requirements.txt, and Node.js (for npx gltfpack).
The STEP file and everything made from it stay on your machine: never commit them.
"""
import argparse, base64, json, os, re, shutil, subprocess, sys

DEFAULT_RULES = {
    # Ordered: the first rule whose regex matches the part name (upper-cased) wins.
    # "drop" removes the part. Names come from the maker's CAD, so check them with inspect_case.py.
    "rules": [
        {"match": r"SCREW|RIVET|MAGNET|COPPER|STANDOFF|PILLAR", "group": "drop"},
        {"match": r"GLASS|^BL$|TEMPERED", "group": "glass"},
        {"match": r"LED|LENS|ARGB|LIGHT", "group": "led"},
        {"match": r"RUBBER|GROMMET|FOAM", "group": "rubber"},
        {"match": r"MESH|FILTER", "group": "mesh"},
        {"match": r"ALU|ALUMIN", "group": "alu"},
    ],
    "default": "steel",
    "min_mm": 20,           # parts whose largest side is under this are dropped (screws, clips)
    "keep_small": [r"^POWER"],  # small parts to keep anyway (power button)
    "never_drop_groups": ["glass", "led"],
    "under_below_mm": None, # if set, non-glass parts whose lowest point is below this Y go to "under"
}

def load_rules(path):
    r = dict(DEFAULT_RULES)
    if path:
        with open(path, encoding="utf-8") as f:
            r.update(json.load(f))
    r["_compiled"] = [(re.compile(x["match"]), x["group"]) for x in r["rules"]]
    r["_keep"] = [re.compile(x) for x in r.get("keep_small", [])]
    return r

def classify(name, size_mm, rules):
    u = name.upper()
    group = rules["default"]
    for rx, g in rules["_compiled"]:
        if rx.search(u):
            group = g
            break
    if group == "drop":
        return None
    small = size_mm.max() < rules["min_mm"]
    if small and group not in rules["never_drop_groups"] and not any(k.search(u) for k in rules["_keep"]):
        return None
    return group

def step_to_glb(step, raw_glb, tol):
    import cascadio
    print(f"[1/3] cascadio: {step} -> {raw_glb} (tolerance {tol})", flush=True)
    cascadio.step_to_glb(step, raw_glb, tol_linear=tol, tol_angular=tol)

def group_parts(raw_glb, out_glb, rules):
    import trimesh
    print(f"[2/3] trimesh: grouping parts -> {out_glb}", flush=True)
    s = trimesh.load(raw_glb)
    groups, kept, dropped = {}, 0, 0
    for n in s.graph.nodes_geometry:
        T, g = s.graph[n]
        m = s.geometry[g].copy()
        m.apply_transform(T)
        m.apply_scale(1000.0)  # metres -> millimetres
        c = classify(n, m.bounds[1] - m.bounds[0], rules)
        ub = rules.get("under_below_mm")
        if c and ub is not None and m.bounds[0][1] < ub and c not in ("glass", "led"):
            c = "under"
        if c is None:
            dropped += len(m.faces)
            continue
        kept += len(m.faces)
        groups.setdefault(c, []).append(m)
    sc = trimesh.Scene()
    for c, ms in groups.items():
        m = trimesh.util.concatenate(ms)
        # The material name is how the viewer finds each group; the colour is replaced in the page.
        m.visual = trimesh.visual.TextureVisuals(
            material=trimesh.visual.material.PBRMaterial(name=c, baseColorFactor=[20, 20, 22, 255]))
        sc.add_geometry(m, node_name=c, geom_name=c)
        print(f"   {c:7s} {len(m.faces):>8} faces  bounds {m.bounds.round(0).tolist()}")
    print(f"   kept {kept} faces, dropped {dropped}")
    sc.export(out_glb)

def pack(in_glb, out_glb, simplify):
    npx = shutil.which("npx") or shutil.which("npx.cmd")
    if not npx:
        sys.exit("npx not found: install Node.js, or run gltfpack yourself: "
                 f"npx gltfpack@0.21.0 -i {in_glb} -o {out_glb} -cc -kn -km")
    cmd = [npx, "--yes", "gltfpack@0.21.0", "-i", in_glb, "-o", out_glb, "-cc", "-kn", "-km"]
    if simplify:
        cmd += ["-si", str(simplify)]
    print("[3/3] " + " ".join(cmd[1:]), flush=True)
    subprocess.run(cmd, check=True)

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("step", help="the case maker's STEP file (.stp/.step)")
    ap.add_argument("--out", default="viewer", help="folder for case.glb (default: viewer)")
    ap.add_argument("--work", default="build", help="folder for in-between files (default: build)")
    ap.add_argument("--rules", help="JSON file of part-name rules (see examples/o11d-evo-rgb/case_rules.json)")
    ap.add_argument("--tol", type=float, default=0.5, help="cascadio tessellation tolerance (default 0.5)")
    ap.add_argument("--simplify", type=float, default=0, help="optional gltfpack -si ratio, e.g. 0.5")
    ap.add_argument("--b64", action="store_true", help="also write case.b64.txt (for hosts that refuse .glb)")
    ap.add_argument("--skip-step", action="store_true", help="reuse build/case_raw.glb")
    a = ap.parse_args()
    os.makedirs(a.work, exist_ok=True)
    os.makedirs(a.out, exist_ok=True)
    raw = os.path.join(a.work, "case_raw.glb")
    grouped = os.path.join(a.work, "case_groups.glb")
    final = os.path.join(a.out, "case.glb")
    if not a.skip_step:
        step_to_glb(a.step, raw, a.tol)
    group_parts(raw, grouped, load_rules(a.rules))
    pack(grouped, final, a.simplify)
    print(f"done: {final} ({os.path.getsize(final)/1048576:.1f} MB)")
    if a.b64:
        p = os.path.join(a.out, "case.b64.txt")
        with open(final, "rb") as f, open(p, "w") as o:
            o.write(base64.b64encode(f.read()).decode())
        print(f"also wrote {p}")

if __name__ == "__main__":
    main()
