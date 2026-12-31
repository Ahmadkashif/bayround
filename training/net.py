"""A small network that marks the centre of each insect. About 14 pixels per millimetre of card works best."""
import torch
from torch import nn
import torch.nn.functional as F


class Block(nn.Module):
    """Two plain convolutions with a skip."""
    def __init__(self, a, b, stride=1):
        super().__init__()
        self.f = nn.Sequential(
            nn.Conv2d(a, b, 3, stride, 1, bias=False), nn.BatchNorm2d(b), nn.ReLU(inplace=True),
            nn.Conv2d(b, b, 3, 1, 1, bias=False), nn.BatchNorm2d(b))
        self.skip = a == b and stride == 1

    def forward(self, x):
        y = self.f(x)
        return F.relu(x + y if self.skip else y)


class Net(nn.Module):
    """Picture (0 to 1, RGB) in; two maps out at half size: whitefly, predatory bug."""
    def __init__(self, c=(16, 32, 64, 96)):
        super().__init__()
        self.stem = nn.Sequential(nn.Conv2d(3, c[0], 5, 2, 2, bias=False), nn.BatchNorm2d(c[0]), nn.ReLU(inplace=True), Block(c[0], c[0]))
        self.d1 = nn.Sequential(Block(c[0], c[1], 2), Block(c[1], c[1]), Block(c[1], c[1]))
        self.d2 = nn.Sequential(Block(c[1], c[2], 2), Block(c[2], c[2]), Block(c[2], c[2]))
        self.d3 = nn.Sequential(Block(c[2], c[3], 2), Block(c[3], c[3]), Block(c[3], c[3]))
        self.l2, self.l1, self.l0 = nn.Conv2d(c[3], c[2], 1), nn.Conv2d(c[2], c[1], 1), nn.Conv2d(c[1], c[0], 1)
        self.u2, self.u1, self.u0 = Block(c[2], c[2]), Block(c[1], c[1]), Block(c[0], c[0])
        self.out = nn.Sequential(nn.Conv2d(c[0], 32, 3, 1, 1), nn.ReLU(inplace=True), nn.Conv2d(32, 2, 1))
        nn.init.constant_(self.out[-1].bias, -4.6)

    def forward(self, x):
        a = self.stem(x * 2 - 1)
        b = self.d1(a)
        c = self.d2(b)
        d = self.d3(c)
        up = lambda t: F.interpolate(t, scale_factor=2.0, mode="nearest")
        c = self.u2(c + up(self.l2(d)))
        b = self.u1(b + up(self.l1(c)))
        a = self.u0(a + up(self.l0(b)))
        return torch.sigmoid(self.out(a))
