# How Bayround counts, and how we tested it

Dates: photos downloaded and split 2026-12-31, test photos scored once on 2026-12-31.

## The photos
| Set | Photos | What | Used for |
|---|---|---|---|
| Wageningen (2019), with the corrected labels of Nunes and others | 284 | Yellow cards from tomato greenhouses on a camera stand. Both ends of the card are outside the picture | Whitefly, *Macrolophus*, *Nesidiocoris* |
| Pisa (2023) | 28 | Whole cards hanging in a greenhouse, taken by hand | Whitefly |

Links and licences are in `DATA_LICENSES.md`.

**How we split them.** The Wageningen researchers photographed the same cards on several days, so a random split puts the same card in training and in the test. (The split published with the corrected labels does this: 11 of its 57 validation photos show a card that is also in training.) We split by day, and kept every photo of a card we could match on one side. The Pisa set comes with its own test photos and we kept them.

| Part | Wageningen | Pisa |
|---|---|---|
| Training | 219 photos | 16 |
| Tuning: every setting was chosen here | 14 photos, 742 whiteflies, 118 bugs | 4 photos, 820 whiteflies |
| **Test: listed in `docs/test-list.json` before any design work** | **51 photos, 1,944 whiteflies, 545 bugs** | **8 photos** |

Cards with fewer than five insects can't be matched between days, so a nearly empty card could still be on both sides.

## The steps
1. **Find the card.** Look for a large yellow or blue shape with four straight sides. Refuse when there is none, when it is cut off, or when its shape doesn't fit the card size.
2. **Lay it flat** at 14 pixels a millimetre. This gives every insect the same size, whatever the distance.
3. **Check the photo.** Refuse under 8 pixels a millimetre, or when the card's own edge is softer than 0.65 mm. An empty card can be judged this way too.
4. **Mark insects.** A small network (about 840,000 weights, trained from zero) gives each point a score for whitefly and for predatory bug. Peaks over a fixed score become marks.

## Results on the test photos
A mark is right when it is within 1 mm of a labelled whitefly, or 2.5 mm of a labelled bug, one mark for each insect.

Both counters ran once, with settings fixed beforehand.

**Whitefly, 51 lab-stand photos (Wageningen), 1,944 whiteflies**

| | Found | Marks that were right | F1 | Off per photo |
|---|---|---|---|---|
| Bayround | 99.0% | 84.0% | 0.909 | 6.8 |
| Simple way, one setting for both sets | 91.4% | 92.0% | **0.917** | **3.5** |
| Simple way, set for this set | 97.1% | 77.6% | 0.862 | 9.6 |

**Whitefly, 8 whole cards in the greenhouse (Pisa), 6,966 whiteflies**

| | Found | Marks that were right | F1 | Off per photo |
|---|---|---|---|---|
| Bayround | 96.3% | 90.2% | **0.931** | **60.1** |
| Simple way, one setting for both sets | 80.8% | 94.1% | 0.869 | 145.3 |
| Simple way, set for this set | 71.6% | 96.1% | 0.820 | 232.0 |

**Predatory bugs, the same 51 lab-stand photos, 545 bugs**

| | Found | Marks that were right | F1 | Off per photo |
|---|---|---|---|---|
| Bayround | 92.5% | 72.5% | 0.813 | 3.3 |

The simple way can't find bugs. On the Pisa cards, where nobody labelled bugs, Bayround marked 13.

**What this means.** On whole cards in a greenhouse, which is how growers use it, Bayround is the better counter. On the clean lab photos it is not: the simple way with one setting came closer to the true number of whiteflies. Eight greenhouse cards are few, and two of them hold most of the insects.

| Pisa card | People | Bayround | Simple way, one setting |
|---|---|---|---|
| 1_DSC0016 | 1 | 67 | 54 |
| DSC0011 | 48 | 70 | 65 |
| DSC0002 | 121 | 126 | 120 |
| DSC0043 | 213 | 232 | 230 |
| DSC0356 | 432 | 446 | 183 |
| DSC0145 | 770 | 818 | 745 |
| DSC0044 | 1,695 | 1,997 | 1,666 |
| DSC0039 | 3,686 | 3,681 | 2,915 |

Bayround marks too much rather than too little. The first card has almost no insects, but light glints on its glue, and both counters take the glints for whiteflies. After scoring, we looked at the wrong marks on that card and on DSC0011. We did not change the counter or its settings afterwards. We did add broken rings for marks with a score under 0.4 and a button that takes them off. Neither changes these numbers.

**The simple way** looks for spots paler than the eight places around them. We chose its size and its limit on the tuning photos in two ways, before the test: one setting that did best over both sets together (0.7 mm, limit 60), and the best setting for each set (0.7 mm, limit 40 for Wageningen; 1 mm, limit 40 for Pisa). Bayround has one setting for both: 0.22 for whitefly, 0.30 for bugs.

None of the test photos was refused. The Wageningen photos cut the card off at both ends, so for them we skipped steps 1 to 3 and took the scale from the camera set-up.

## Smaller and softer photos
We made the 14 Wageningen tuning photos smaller or blurred them. This is where the limits in step 3 come from.

| Photo | Whiteflies found | Marks that were right |
|---|---|---|
| 14 pixels a millimetre, sharp | 87% | 84% |
| 11 | 79% | 86% |
| 8, the least we accept | 65% | 92% |
| 6 | 42% | 95% |
| 14, blurred by 0.10 mm | 81% | 87% |
| 14, blurred by 0.15 mm, about where we refuse | 67% | 93% |
| 14, blurred by 0.20 mm | 46% | 96% |

So a small or soft photo that is just accepted misses about a third of the whiteflies. A photo that fills the frame matters.

## How it was trained
Two runs. The first (6,000 steps) aimed at dots narrower than the scatter in the labels, so its scores came out low, and it confused other flies with bugs. The second (3,000 steps, starting from the first) used wider dots and saw the first run's mistakes on training photos more often. On the tuning photos, F1 went from 0.85 to 0.85 (Wageningen whitefly), from 0.84 to 0.88 (Pisa whitefly) and from 0.64 to 0.84 (bugs). The test photos were scored only with the second.

## Limits
- **No phone photos.** We found no open set of phone photos of sticky cards with counts. Accuracy on phones is unknown.
- Two crops of evidence at most: tomato greenhouses in two countries.
- *Macrolophus* and *Nesidiocoris* are counted together. The test photos hold few *Nesidiocoris*.
- The labels were made by people, and people disagree. We did not measure by how much.

## The "rising" test
Each card is compared with its own past three weeks, on square roots of insects per week. The scatter between cards starts from a cautious guess, so two or three cards can't look more certain than they are. A bay is rising when the one-sided chance is under 2.5%, the average is up by a third, and by one insect a card.

`tests/unit/trend.test.ts` runs this on made-up bays. Steady bays were called rising in at most about 1.3% of weeks. A bay whose count triples from about 20 a card is seen 98% of the time with eight cards, 87% with five, 33 to 51% with three and about 20% with two. Real bays may scatter in other ways.

## Do it again
**1. Get the photos** (downloaded 2026-12-31). The second set of labels comes with a copy of the Wageningen photos, so two files are enough.

| Save as | From | Bytes | SHA-256 |
|---|---|---|---|
| `rev.zip` | https://zenodo.org/records/23891420, file `whitefly-sticky-traps-dataset.zip` | 435,486,435 | `e83e257754f84ca1e656dd635bcde02709adc61614d73e1b2787602f85e73241` |
| `pst.zip` | https://zenodo.org/records/7801239, file `pest-sticky-traps.zip` | 143,996,529 | `75da01256dec031047b6e80ce05e756f35c6d2e3c57508b30c86c37fad0bd262` |

**2. Lay them out** in the product folder:

```sh
mkdir -p data/rev data/pst
unzip -q rev.zip -d data/rev && unzip -q pst.zip -d data/pst
cp docs/test-list.json data/split.json
```

`docs/test-list.json` holds the whole split: every Wageningen photo by number under `train`, `dev` (tuning) and `test`. For Pisa, the tuning photos are DSC0010, DSC0049, DSC0073 and DSC0362, the test photos are the set's own `test` folder, and the rest is training.

**3. Repeat the results** with the counter we ship:

```sh
cd data
node ../training/count.ts ../models/bayround-1.onnx test test.json
node ../training/report.ts test.json whitefly 0.22 mirid 0.30
```

We did this from fresh copies of both files on 2026-12-31, after the first scoring, and got the same numbers as above. This was a check of the recipe. Nothing was changed after it.

`plain:0.7` in place of the model file runs the simple way.

**4. Train again** (Python 3.12, torch 2.16.0, numpy 2.5.5, opencv-python-headless 5.1.0, onnx 1.24.0). From the product folder:

```sh
python training/train.py data data/v1.pt 6000
python training/export.py data/v1.pt data/v1.onnx
(cd data && node ../training/count.ts v1.onnx train v1-train.json)
python training/hard.py data/v1-train.json data/hard.json
python training/train.py data data/v2.pt 3000 data/v1.pt data/hard.json
python training/export.py data/v2.pt data/v2.onnx
```

For the first run, set `WIDE = (1.5, 2.6)` in `training/data.py`. For the second, keep `(2.6, 4.6)`. The runs took about two hours each on two processor cores. A new run will not give exactly the same weights.

The other scripts: `tune.ts` tries the score limits on the tuning photos, `score.ts` gives numbers at several limits, `plain.ts` is the simple way, and `sample.ts` makes the sample cards.
