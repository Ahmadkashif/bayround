"""python training/hard.py COUNTS_ON_TRAINING.json OUT.json
Lists what an earlier counter wrongly marked on the training photos, so the next run sees those places more often."""
import csv, json, sys
import numpy as np
R = {"whitefly": 1.0, "mirid": 2.5}
out = {}
for r in json.load(open(sys.argv[1])):
    if "marks" not in r:
        continue
    pisa = r["set"] == "pisa"
    k = r["pxPerMm"] if pisa else 24.5 * 0.6
    bad = []
    for m in r["marks"]:
        if m["score"] < 0.2 or (pisa and m["kind"] == "mirid"):
            continue
        if not any(t["kind"] == m["kind"] and np.hypot(t["x"] - m["x"], t["y"] - m["y"]) < R[m["kind"]] for t in r["truth"]):
            bad.append([m["x"] * k, m["y"] * k])
    out[f"pisa/{r['id'][:-4]}" if pisa else f"wur/{r['id']}"] = bad
json.dump(out, open(sys.argv[2], "w"))
print(sum(map(len, out.values())), "places in", len(out), "photos")
