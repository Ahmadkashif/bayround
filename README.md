# Bayround

Photograph your yellow sticky cards and see which greenhouse bay needs you this week.

![The week, worst bay first](docs/screenshots/main.png)

A scout takes one photo of each card. Bayround finds the card, lays it flat, counts whiteflies and two predatory bugs, and marks each one so a person can put it right with a tap. Counts become insects per card per week. Each bay is then over the grower's line, rising, worth a closer look, quiet, or without a trend yet, and the grower's own plan turns that into tasks.

It counts whitefly, *Macrolophus* and *Nesidiocoris*. It does **not** count thrips, gnats or anything else by itself. People can mark those by hand.

## Run it
```sh
docker compose up --build     # then open http://127.0.0.1:5245
```
or, with Node 24:
```sh
npm ci
npm run build && npm start
```
Nothing needs setting up on your own computer. "Try it with sample data" on the home page opens a made-up greenhouse without an account. `npm run seed` makes an account that already holds it. `.env.example` lists the settings for a real server. Emails wait in `npm run outbox` until you add SMTP.

## How often it is wrong
Measured once on photos set aside before any design work. "Off" is the average difference from the number counted by people.

| Test | Found | Marks that were right | Off | Simple pale-spot method, off |
|---|---|---|---|---|
| Whitefly, 8 whole cards in a greenhouse (6,966) | 96% | 90% | **60** | 145 |
| Whitefly, 51 photos on a lab stand (1,944) | 99% | 84% | 6.8 | **3.5** |
| *Macrolophus* and *Nesidiocoris*, the same 51 photos (545) | 93% | 73% | 3.3 | can't find them |

So it is better than the simple way on whole greenhouse cards, and not better on clean lab photos. It marks too much more often than too little, above all when light glints on the glue: one card with a single whitefly got 67 marks. The app shows which marks are unsure, and a machine count can't start a task until a person has checked it. **No phone photos could be tested**, because no open set with counts exists.

How we tested, what we could not test and the licences: [docs/METHOD.md](docs/METHOD.md), [DATA_LICENSES.md](DATA_LICENSES.md).

## Tests
```sh
npm test                                   # engine, addresses, isolation between businesses
PW_CHANNEL=chrome npm run test:e2e         # the whole journey in a browser, phone and laptop, with accessibility checks
npm run typecheck
```

## Where things are
| Folder | What |
|---|---|
| `src/engine/` | Finding the card, counting, weekly numbers and the "rising" test. Plain library, no web code |
| `src/product/` | Bays, counts, tasks, report, sample |
| `src/client/`, `src/app/` | Screens, website, addresses |
| `src/server/`, `scripts/` | Accounts, files, plans, email, backup |
| `training/` | How the counter was trained and scored |
| `models/` | The counter we ship (3.4 MB) |

## Look after it
`/api/health` answers 200 when the database works. All data is in `DATA_DIR`: one database file and the card photos. `npm run backup` makes a copy that is safe while the app runs. To restore, stop the app and put the copy in place of `DATA_DIR`. Database changes run by themselves at start.

## Licence

Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
