# Data, models and fonts

Pages opened 2026-12-31. The photo sets are **not** in this folder. What ships is our own trained model and four small photos made from the sets.

| What | Licence on its page | How we use it |
|---|---|---|
| Nieuwenhuizen, A.T., and others (2019), yellow sticky trap photos, Wageningen University & Research, https://doi.org/10.4121/uuid:8b8ba63a-1010-4de7-a7fb-6f9e3baf128e | CC0 1.0 | Training and testing |
| Nunes, Cerri, Lima, Narciso, "Whitefly Sticky Traps: Revised Annotations", https://doi.org/10.5281/zenodo.23891420 | CC BY 4.0 | Labels for the photos above. We joined two bug classes into one |
| Ciampi, L., and others (2023), Pest Sticky Traps, https://doi.org/10.5281/zenodo.7801239 | CC BY 4.0 | Training and testing. Three photos, flattened and made smaller, are in `assets/sample/`. One, cropped, is `public/home/card.webp`. One, made smaller, is `tests/photo.jpg` |
| Barlow and Barlow Semi Condensed, Jeremy Tribby and others | SIL Open Font License 1.1, text in `assets/fonts/OFL.txt` | Website and PDF |

CC BY 4.0: https://creativecommons.org/licenses/by/4.0/. The credit also stands on the home page and on `/method`.

**The model** `models/bayround-1.onnx` is ours, trained from zero on the photos above. The Zenodo set also contains a ready-made YOLO model under AGPL. We did not open, run or copy it.

**Looked at and not used:** the ILVO thrips set (https://zenodo.org/records/15574405) held only a read-me when we looked, so there was nothing to train on.
