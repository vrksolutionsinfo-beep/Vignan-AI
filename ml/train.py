"""Fine-tune MobileNetV3-Large and export ONNX. Needs: pip install torch torchvision onnx pillow."""
import argparse, json
from pathlib import Path
from prepare_dataset import crop_split


def main():
    import torch, torchvision
    from PIL import Image
    from torch import nn
    from torch.utils.data import DataLoader, Dataset, WeightedRandomSampler
    from torchvision import transforms as T

    ap = argparse.ArgumentParser()
    ap.add_argument("data")
    ap.add_argument("--crop", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--epochs", type=int, default=15)
    ap.add_argument("--size", type=int, default=224)
    a = ap.parse_args()
    split = json.load(open(Path(a.data) / "split.json"))
    split = crop_split(split, a.crop)
    classes = sorted({r["label"] for r in split["train"]})
    if len(classes) < 2 or not {"healthy", "other"}.issubset(classes):
        raise ValueError("Provide labelled healthy and other examples in training")
    if any(r["label"] not in classes for part in ("val","test") for r in split[part]):
        raise ValueError("Validation or test label absent from training")
    idx = {c: i for i, c in enumerate(classes)}
    norm = T.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    train_tf = T.Compose([T.RandomResizedCrop(a.size, scale=(0.5, 1)), T.RandomHorizontalFlip(), T.RandomRotation(25), T.ColorJitter(0.3, 0.3, 0.3), T.GaussianBlur(3), T.ToTensor(), norm])
    eval_tf = T.Compose([T.Resize((a.size, a.size)), T.ToTensor(), norm])

    class Photos(Dataset):
        def __init__(self, rows, tf):
            self.rows, self.tf = rows, tf
        def __len__(self):
            return len(self.rows)
        def __getitem__(self, i):
            r = self.rows[i]
            return self.tf(Image.open(r["file"]).convert("RGB")), idx[r["label"]]

    counts = [0] * len(classes)
    for r in split["train"]:
        counts[idx[r["label"]]] += 1
    weights = [1 / max(counts[idx[r["label"]]], 1) for r in split["train"]]
    loader = DataLoader(Photos(split["train"], train_tf), batch_size=32, sampler=WeightedRandomSampler(weights, len(weights)))
    val = DataLoader(Photos(split["val"], eval_tf), batch_size=64)
    model = torchvision.models.mobilenet_v3_large(weights="IMAGENET1K_V2")
    model.classifier[-1] = nn.Linear(model.classifier[-1].in_features, len(classes))
    opt = torch.optim.AdamW(model.parameters(), lr=3e-4, weight_decay=1e-4)
    for epoch in range(a.epochs):
        model.train()
        for x, y in loader:
            opt.zero_grad()
            nn.functional.cross_entropy(model(x), y, label_smoothing=0.05).backward()
            opt.step()
        model.eval()
        ok = n = 0
        with torch.no_grad():
            for x, y in val:
                ok += (model(x).argmax(1) == y).sum().item()
                n += len(y)
        print(f"epoch {epoch + 1} val accuracy {ok / max(n, 1):.3f}")
    model.eval()
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    torch.onnx.export(model, torch.zeros(1, 3, a.size, a.size), a.out, input_names=["x"], output_names=["y"], opset_version=17)
    json.dump({"classes": classes, "size": a.size, "crop": a.crop}, open(a.out + ".json", "w"))
    print("saved", a.out, classes)


if __name__ == "__main__":
    main()
