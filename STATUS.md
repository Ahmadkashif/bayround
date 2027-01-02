# Status

Version 0.1.0, 2026-12-31. It runs on your own computer or server. It is not deployed anywhere.

## Checks
| Check | Result |
|---|---|
| `npm test` (engine, addresses, isolation between businesses) | 123 of 123 pass, on January 2, 2027, with each workspace on its own time zone |
| `npm run test:e2e` (the whole journey in Chrome at 1280 and 360 pixels wide, with automated accessibility checks on every screen) | 18 of 18 pass, run the same day |
| `npm run typecheck` | clean |
| `npm audit --omit=dev` | 0 known problems |
| Docker image builds, starts, answers its health check and counts a photo | yes. A new account was made in it at phone size, a training photo was counted in about 8 seconds, and the count was saved. 1.17 GB |
| Lighthouse on the home page, phone settings | accessibility 100 in all runs. Performance over five runs: 100, 96, 96, 86, 87 (middle value 96), on a computer busy with other work |
| Home page weight | 262 KB, plus 86 KB of pictures on a phone |

## Acceptance criteria
| # | Criterion | Proof |
|---|---|---|
| 1 | From sign-up to a weekly report with your own photos, on a phone, with no help | Browser test "a grower's first week", run at phone and laptop size with a real card photo from the training set. No grower has tried it yet |
| 2 | On photos it never saw, the count beats a simple way, and the error is published | **Partly.** On whole cards photographed in a greenhouse it beats the simple way: off by 60 whiteflies a card on average, against 145. On clean close photos from a lab stand it does not: off by 6.8 against 3.5. The simple way can't find predatory bugs at all. The test photos were scored once. All of this is on the Accuracy page and in `docs/METHOD.md` |
| 3 | A blurred, distant or cardless photo is refused with a reason | Browser test "a photo without a card is refused", "a blurred photo of a real card is refused and says why" in `tests/api/round.test.ts`, engine tests for blur, cut-off and small cards. Limits are in `docs/METHOD.md` |
| 4 | Every mark can be changed, the corrected count drives what follows, history shows who | "a grower's first week", and "a real photo is counted, corrected" in `tests/api/round.test.ts` |
| 5 | Weekly numbers per card per week, cards left up count new insects only, missing cards don't pull a bay down | `tests/unit/trend.test.ts`: "ten days on the hook", "a card left up", "losing the worst card" |
| 6 | False "rising" on steady made-up bays at 5% or less | `tests/unit/trend.test.ts`: about 1.3% at most |
| 7 | Crossing the line makes the tasks and one email, and doesn't repeat | "a bay over its line makes a task and tells the owner, once" |
| 8 | Photos taken with no signal wait on the phone and go up once | Browser test "no signal" uses a typed count. "the same upload sent twice is kept once" covers repeats |
| 9 | One business can't see another's data, and only an owner changes plans, people and billing | `tests/api/isolation.test.ts` tries every address with an id. "a scout can count but not change bays" |
| 10 | PDF and spreadsheet hold the same numbers as the screen | "the week as a PDF and a spreadsheet". All three come from one function |
| 11 | A sample greenhouse without an account, marked as sample | Browser test "the sample needs no account" |
| 12 | Keyboard, screen reader and 360 pixels | Automated accessibility and width checks on every screen, and counts can be changed without touching the photo. Not tried with a screen reader by a person |

## Changed on January 2, 2027
- A bay that is over your line or rising only by unchecked counts says so. Its page and the To do page name the count to check first. Tests: "a bay that is over its line only by an unchecked count", "no count is named when the checked ones put the bay over the line", "a bay that is rising only by an unchecked count".
- An average that went up every week, but within chance by the test, is told that way. The rule for "Rising" is the same. Tests: "a bay that climbs every week", "no climb is claimed", "a sure but small climb".
- The photo advice asks for a little space around the card. A card that fills the photo is still refused: it looks the same as one with a strip missing, and its sharpness can't be measured. Tests: "a card that fills the photo", "a card cut off by the photo".
- The unsure marks are described more fully, predatory bugs have one name, and the reason to check leaves has its own source. Browser test "the sample says which count to check first".
- The counter and its model are the same as before.

## What does not work yet
- Light glinting on the glue can be taken for whiteflies. The worst test card had 1 whitefly and got 67 marks. Unsure marks have a broken ring, and one button takes them off.
- It has not been tested on phone photos with a known count. No open set exists, so compare the first cards with your own count.
- It does not count thrips by itself. People can mark them.
- Predatory bugs are less certain than whiteflies, so the app asks you to look at each one.
- It can't take money until you add your own Stripe keys. That path is tested against a stand-in, not with Stripe itself.

## What the owner must supply
- A server and a web address (`APP_URL`), and a mail account (`SMTP_URL`, `MAIL_FROM`, `CONTACT_EMAIL`).
- Stripe keys and prices, if you want to charge.
- A lawyer's check of the privacy page and the terms. They are drafts: see `docs/LEGAL.md`.
- A trademark check of the name Bayround.
- A few growers to try it with their own phones and cards.
