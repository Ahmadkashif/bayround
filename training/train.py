"""python training/train.py DATA_FOLDER OUT.pt STEPS [START.pt HARD.json]"""
import json, sys, time, copy
import numpy as np, torch
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from data import Tiles, load
from net import Net

def loss_of(p, y, m):
    p = p.clamp(1e-5, 1 - 1e-5)
    pos = (y > 0.999).float() * m
    neg = (1 - y) ** 4 * p**2 * torch.log(1 - p) * m * (y <= 0.999)
    return -((1 - p) ** 2 * torch.log(p) * pos + neg).sum() / pos.sum().clamp(min=8)

if __name__ == "__main__":
    root, out, steps = sys.argv[1], sys.argv[2], int(sys.argv[3])
    torch.manual_seed(1); torch.set_num_threads(2)
    B = 12
    photos = load(root, "train"); print(len(photos), "photos", flush=True)
    dl = torch.utils.data.DataLoader(Tiles(photos, steps * B, hard=json.load(open(sys.argv[5])) if len(sys.argv) > 5 else None), B, num_workers=1)
    net = Net()
    if len(sys.argv) > 4: net.load_state_dict(torch.load(sys.argv[4], weights_only=True))
    net = net.to(memory_format=torch.channels_last); print(sum(p.numel() for p in net.parameters()), "weights")
    slow = copy.deepcopy(net).eval()
    opt = torch.optim.AdamW(net.parameters(), 2e-3, weight_decay=1e-4)
    sch = torch.optim.lr_scheduler.OneCycleLR(opt, 2e-3 if len(sys.argv) > 4 else 4e-3, total_steps=steps + 1, pct_start=0.1)
    t0, run = time.time(), []
    for i, (x, y, m) in enumerate(dl, 1):
        x = x.contiguous(memory_format=torch.channels_last)
        l = loss_of(net(x), y, m)
        opt.zero_grad(); l.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(), 5); opt.step(); sch.step()
        k = min(0.998, i / (i + 20))
        with torch.no_grad():
            for a, b in zip(slow.state_dict().values(), net.state_dict().values()):
                a.mul_(k).add_(b, alpha=1 - k) if a.is_floating_point() else a.copy_(b)
        run.append(l.item())
        if i % 50 == 0:
            print(i, round(float(np.mean(run[-50:])), 3), f"{time.time() - t0:.0f}s", flush=True)
        if i % 500 == 0 or i == steps:
            torch.save(slow.state_dict(), out)
