# Bayround: market

All pages seen 2026-12-31. "Search summary" means we read what the search engine showed, not the page.

## Who buys
The owner or head grower of a greenhouse business with 20 to 300 sticky cards, growing crops that whitefly likes: tomato, cucumber, pepper, eggplant, poinsettia, gerbera. The user is the scout who walks the bays.

| Group | How many | Source |
|---|---|---|
| Canada, specialised greenhouse vegetable growers, 2024 | 974 (Ontario 382, Quebec 260, BC 163) | [Agriculture Canada](https://agriculture.canada.ca/en/node/4037), page opened |
| Canada, specialised greenhouse flower growers, 2024 | 1,544 | [Agriculture Canada](https://agriculture.canada.ca/en/sector/horticulture/reports/statistical-overview-canadian-ornamental-industry-2024), page opened |
| US, all horticultural operations, 2024 | 23,060. Many grow outdoors, so this is a ceiling and not our market | USDA 2024 horticulture census, search summary. The USDA site refused our reader, so check it by hand |

We found no count of growers who scout with cards every week. Finding that out is a job for the first 20 talks.

## What they use now
A hand lens, paper, and sometimes a spreadsheet. We found no study of minutes per card, so we make no claim about time saved.

| Rival | What it does | Public price |
|---|---|---|
| [FloraTrack AI](https://floratrack.ca/ai-detection/) (opened) | **Closest.** Counts ten insect classes from a phone photo, thrips included. Maps, weekly pest summary, thresholds, tap to check | None. Book a demo |
| IPM Scoutek (opened) | Scouting records and maps. We saw no photo counting | None on its site. Capterra lists $59 a month (search summary) |
| Koppert Natutec Scout | Free app from a supplier of biologicals, finds some insects by photo | Free (search summary) |
| Biobest Crop-Scanner and Trap-Eye | Camera boxes and an app from a supplier of biologicals | None |
| [Scoutlabs Mini](https://scoutlabs.ag/shop/) | A camera for each trap | €49 a unit plus €29 a season (search summary) |
| MyCrops, RedBud | Wider farm records | $150 and $300 a month on Capterra (search summary) |

## Where we aim to be better
For growers who buy cards and biologicals from anyone and want to start today:
1. **Published accuracy**, with the failures. We found no rival that says how it was tested on photos it never saw.
2. **A fair weekly number per bay.** Days on the hook, missing cards and cards left up are handled. "Rising" is a tested statement.
3. **Your own plan becomes the to-do list.**
4. **A public price and no sales call.**

**Where they are better:** FloraTrack says it counts thrips. We don't. Thrips is the first pest for many flower growers, so start with vegetable and poinsettia growers, for whom whitefly comes first.

## Price
| Plan | A month | Cards | People |
|---|---|---|---|
| Small | $29 | 40 | 3 |
| Grower | $59 | 150 | 10 |
| Large | $99 | 400 | 30 |

Free for 42 days with 60 cards, because a trend needs some weeks to show.

![Demand at five prices, our estimate](demand.svg)

| Price | Buyers of 100 (our guess) | Income | Left after $3 each to serve |
|---|---|---|---|
| $19 | 34 | $646 | $544 |
| $29 | 28 | $812 | $728 |
| $49 | 17 | $833 | $782 |
| $79 | 9 | $711 | $684 |
| $129 | 4 | $516 | $504 |

One price for all would be best near $49. Three sizes do better: $29 keeps the small grower who would leave at $49, and a large site gets more from it and can pay $99. It also stays near the one public price in this field, $59.

**These are guesses, not a survey.** Replace them after 30 trials end.

## Cost to serve
| | A month for a 150-card grower |
|---|---|
| Counting | About 650 photos. See the seconds per photo in `METHOD.md`. It runs on our own server, with no fee per photo |
| Storage | About 0.5 MB per card photo, so about 0.3 GB more each month |
| Server and backup | $1 to $3 each when 20 or more growers share a $25 to $40 server (our assumption) |
| Card fees | About 3% plus a fixed fee. Check the payment company's price for your country |

The real cost is help by email. At half an hour a month for each grower it would cost more than everything above.

## The first 100 customers
1. **Growers near Leamington, Ontario, and in BC**: 545 vegetable growers in two provinces, and whitefly is a main pest there.
2. **Independent pest advisors.** One advisor walks many greenhouses, and the weekly link brings each grower in.
3. **University extension staff** who teach scouting. Offer them free use for classes.
4. **Card sellers who don't sell biologicals.** A code on the card pack leads to the free trial.

First message, to a head grower. Nobody has been contacted.

> Subject: which bay has whitefly rising?
>
> Hi [name], do you still count your yellow cards by hand?
>
> I made a tool for the weekly round. You photograph each card, it counts the whiteflies, and you correct it with a tap. Then it shows which bays are rising compared with their own past three weeks.
>
> It counts whitefly, Macrolophus and Nesidiocoris. It does not count thrips. How often it is wrong is on the website.
>
> Could I count ten of your cards with you on [day]? If my number is far from yours, I'd like to know.
>
> [your name]

## What the owner must supply
- A web address, and a trademark search for the name.
- A server, an email account for sending (SMTP), and Stripe keys to take money. Until then the trial goes on and nothing can be bought.
- An address for the contact form (`CONTACT_EMAIL`) and a legal name for the terms.
- A lawyer to read the privacy page and the terms.
- 50 to 100 phone photos of real cards with hand counts, to measure accuracy on phones.
