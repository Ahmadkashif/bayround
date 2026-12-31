"""Photos, labels and the made-up difficulties (blur, glare, printed grid) used in training."""
import csv, json, os
import cv2
import numpy as np
import torch

cv2.setNumThreads(1)
WUR = "rev/whitefly-sticky-traps-dataset"
WUR_SCALE = 0.6  # 5184 px photos of a 10 cm card: about 24.5 px/mm, brought to 14.7

# Spread of the target dot in half-size pixels. About as wide as the labels scatter around the insect:
# a narrower dot punishes the counter for the labellers' own scatter and every score comes out low.
WIDE = (2.6, 4.6)


def load(root, part):
    """[(name, picture BGR, whitefly points, bug points or None when that set doesn't label bugs)]
    Pictures are kept on disk and read piece by piece, so training needs little memory."""
    def kept(name, make):
        f = f"{root}/cache/{name.replace('/', '-')}.npy"
        if not os.path.exists(f):
            os.makedirs(f"{root}/cache", exist_ok=True)
            np.save(f, make())
        return np.load(f, mmap_mode="r")
    s = json.load(open(f"{root}/split.json"))
    out = []
    for i in s["train" if part == "train" else part]:
        im = kept(f"wur/{i}", lambda: cv2.resize(cv2.imread(f"{root}/{WUR}/images/{i}.jpg"), None, fx=WUR_SCALE, fy=WUR_SCALE, interpolation=cv2.INTER_AREA))
        h, w = im.shape[:2]
        p = {0: [], 1: []}
        for l in open(f"{root}/{WUR}/labels/{i}.txt"):
            if l.strip():
                c, x, y = l.split()[:3]
                p[0 if c == "2" else 1].append((float(x) * w, float(y) * h))
        out.append((f"wur/{i}", im, *(np.array(p[k], np.float32).reshape(-1, 2) for k in (0, 1))))
    dev = {"DSC0010", "DSC0049", "DSC0073", "DSC0362"}
    folder = "test" if part == "test" else "train"
    rows = list(csv.DictReader(open(f"{root}/pst/{folder}/annotations.csv")))
    for f in sorted(os.listdir(f"{root}/pst/{folder}/fullFrames")):
        if part != "test" and (f[:-4] in dev) != (part == "dev"):
            continue
        pts = np.array([(float(r["X"]), float(r["Y"])) for r in rows if r["imgName"] == f], np.float32).reshape(-1, 2)
        out.append((f"pisa/{f[:-4]}", kept(f"pisa/{f[:-4]}", lambda: cv2.imread(f"{root}/pst/{folder}/fullFrames/{f}")), pts, None))
    return out


class Tiles(torch.utils.data.Dataset):
    def __init__(self, photos, n, size=256, hard=None):
        self.photos, self.n, self.size = photos, n, size
        self.hard = {k: np.array(v, np.float32).reshape(-1, 2) for k, v in (hard or {}).items()}
        w = np.array([(4.0 if p[0].startswith("pisa") else 1.0) * (0.4 + min(3, (len(p[2]) + (0 if p[3] is None else 2 * len(p[3]))) / 20)) for p in photos])
        self.w = w / w.sum()

    def __len__(self):
        return self.n

    def __getitem__(self, k):
        r = np.random.default_rng(int(torch.randint(2**31, (1,))))
        name, im, wf, bug = self.photos[r.choice(len(self.photos), p=self.w)]
        H, W = im.shape[:2]
        S = self.size
        pts = wf if bug is None or not len(bug) or (len(wf) and r.random() < 0.6) else bug
        bad = self.hard.get(name, ())
        if len(bad) and r.random() < 0.35:
            pts = bad
        if len(pts) and r.random() < 0.75:
            cx, cy = pts[r.integers(len(pts))] + r.uniform(-90, 90, 2)
        else:
            cx, cy = r.uniform(0, W), r.uniform(0, H)
        scale, turn = np.exp(r.uniform(np.log(0.6), np.log(1.3))), r.uniform(0, 360)
        M = cv2.getRotationMatrix2D((float(cx), float(cy)), turn, scale)
        M[:, 2] += S / 2 - np.array([cx, cy])
        if r.random() < 0.5:
            M = np.array([[-1, 0, S - 1], [0, 1, 0]]) @ np.vstack([M, [0, 0, 1]])
        # Read only the part of the photo that this piece can touch.
        reach = int(S / scale * 0.75) + 4
        x0, y0 = int(np.clip(cx - reach, 0, W - 1)), int(np.clip(cy - reach, 0, H - 1))
        part = np.array(im[y0:int(cy + reach) + 1, x0:int(cx + reach) + 1])
        N = M.copy()
        N[:, 2] += M[:, :2] @ np.array([x0, y0])
        t = cv2.warpAffine(part, N, (S, S), flags=cv2.INTER_AREA if scale < 0.8 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)
        t = self.spoil(t, r, grid=bug is not None)
        y = np.zeros((2, S // 2, S // 2), np.float32)
        for c, p in enumerate((wf, bug)):
            if p is not None and len(p):
                q = p @ M[:, :2].T + M[:, 2]
                for qx, qy in q[((q > -8) & (q < S + 8)).all(1)] / 2 - 0.25:
                    self.dot(y[c], qx, qy, max(1.0, WIDE[c] * scale))
        # Mirror edges make mirrored insects with no label, so what lies outside the photo is not scored.
        inside = cv2.warpAffine(np.ones(part.shape[:2], np.uint8), N, (S, S), flags=cv2.INTER_NEAREST)[::2, ::2].astype(np.float32)
        m = np.stack([inside, inside * (bug is not None)])
        return torch.from_numpy(t[:, :, ::-1].copy()).permute(2, 0, 1).float() / 255, torch.from_numpy(y), torch.from_numpy(m)

    @staticmethod
    def dot(y, x0, y0, s):
        n = y.shape[0]
        a, b = int(round(x0)), int(round(y0))
        R = int(3 * s) + 1
        l, rr, t, bb = max(0, a - R), min(n, a + R + 1), max(0, b - R), min(n, b + R + 1)
        if l >= rr or t >= bb:
            return
        gy, gx = np.mgrid[t:bb, l:rr]
        y[t:bb, l:rr] = np.maximum(y[t:bb, l:rr], np.exp(-((gx - a) ** 2 + (gy - b) ** 2) / (2 * s * s)))

    @staticmethod
    def spoil(t, r, grid):
        S = t.shape[0]
        if grid and r.random() < 0.45:  # one of the two sets has no printed grid
            ang, gap, w = r.uniform(0, np.pi), r.uniform(120, 420), int(r.integers(2, 11))
            col = tuple(float(v) for v in r.uniform(10, 90, 3))
            for d in (ang, ang + np.pi / 2):
                u, v = np.array([np.cos(d), np.sin(d)]), np.array([-np.sin(d), np.cos(d)])
                for k in range(-3, 4):
                    p = np.array([S / 2, S / 2]) + v * (k * gap + r.uniform(-20, 20))
                    cv2.line(t, tuple(int(q) for q in p - u * 2 * S), tuple(int(q) for q in p + u * 2 * S), col, w, cv2.LINE_AA)
        f = t.astype(np.float32)
        f *= r.uniform(0.75, 1.2, 3) if r.random() < 0.7 else 1
        if r.random() < 0.5:  # shade or light across the card
            gy, gx = np.mgrid[0:S, 0:S] / S - 0.5
            a = r.uniform(0, 2 * np.pi)
            f *= (1 + r.uniform(-0.5, 0.5) * (gx * np.cos(a) + gy * np.sin(a)))[..., None]
        if r.random() < 0.12:  # glare
            gy, gx = np.mgrid[0:S, 0:S]
            f += (r.uniform(60, 200) * np.exp(-(((gx - r.uniform(0, S)) ** 2) / (2 * r.uniform(15, 70) ** 2) + ((gy - r.uniform(0, S)) ** 2) / (2 * r.uniform(15, 70) ** 2))))[..., None]
        f = 255 * np.clip(f / 255, 0, 1) ** r.uniform(0.7, 1.4)
        if r.random() < 0.4:
            f = cv2.GaussianBlur(f, (0, 0), r.uniform(0.4, 1.5))
        if r.random() < 0.5:
            f += r.normal(0, r.uniform(1, 9), f.shape)
        t = np.clip(f, 0, 255).astype(np.uint8)
        if r.random() < 0.5:
            t = cv2.imdecode(cv2.imencode(".jpg", t, [cv2.IMWRITE_JPEG_QUALITY, int(r.integers(45, 95))])[1], 1)
        return t
