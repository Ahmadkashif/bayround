"""python training/export.py WEIGHTS.pt OUT.onnx"""
import sys, torch
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from net import Net
net = Net(); net.load_state_dict(torch.load(sys.argv[1], weights_only=True)); net.eval()
torch.onnx.export(net, torch.zeros(1, 3, 256, 256), sys.argv[2], input_names=["photo"], output_names=["maps"],
                  dynamic_axes={"photo": {0: "n", 2: "h", 3: "w"}, "maps": {0: "n", 2: "h2", 3: "w2"}}, opset_version=17, dynamo=False)
