/** What can be counted, and the sources we show beside any number we suggest. */
export type Source = { title: string; url: string; seen: string };
export type Insect = {
  key: string; name: string; /** For a count, such as "3 whiteflies" */ many: string;
  /** An insect you want. A rise is good news. */
  helper: boolean;
  /** Counted from the photo. The rest are marked by hand. */
  auto: boolean;
  colour: string;
  /** A published starting point for the act line, per card per week. */
  start?: { act: number; note: string; source: Source };
};
const RUTGERS: Source = { title: "Rutgers Cooperative Extension, Pest Counts and Action Thresholds in the Greenhouse, 12 April 2022", url: "https://plant-pest-advisory.rutgers.edu/pest-counts-action-thresholds-in-the-greenhouse", seen: "2026-12-31" };
export const UCONN: Source = { title: "University of Connecticut IPM, whiteflies in greenhouses", url: "https://ipm-cahnr.media.uconn.edu/wp-content/uploads/sites/3216/2024/06/whitefliesghs.pdf", seen: "2026-12-31" };
/** Says that yellow cards trap adult whiteflies, and that eggs and nymphs are found on the underside of leaves. */
export const COLORADO: Source = { title: "Colorado State University Extension, Greenhouse Whitefly", url: "https://extension.colostate.edu/resource/greenhouse-whitefly/", seen: "2027-01-02" };

export const INSECTS: Insect[] = [
  { key: "whitefly", name: "Whitefly", many: "whiteflies", helper: false, auto: true, colour: "#0b3fb3" },
  { key: "mirid", name: "Predatory bugs", many: "predatory bugs", helper: true, auto: true, colour: "#8a1259" },
  { key: "thrips", name: "Thrips", many: "thrips", helper: false, auto: false, colour: "#7a2e00",
    start: { act: 15, note: "A general starting guideline for yellow cards, one card per 1,000 square feet. The same page gives under 10 for sensitive crops, and 1 where tospovirus is present.", source: RUTGERS } },
  { key: "gnat", name: "Fungus gnat", many: "fungus gnats", helper: false, auto: false, colour: "#1d1d1d" },
  { key: "shorefly", name: "Shore fly", many: "shore flies", helper: false, auto: false, colour: "#4a4a4a" },
  { key: "aphid", name: "Winged aphid", many: "winged aphids", helper: false, auto: false, colour: "#0f5132" },
  { key: "leafminer", name: "Leafminer fly", many: "leafminer flies", helper: false, auto: false, colour: "#5b2a86" },
  { key: "wasp", name: "Parasitic wasp", many: "parasitic wasps", helper: true, auto: false, colour: "#00595c" },
];
export const insect = (key: string) => INSECTS.find((i) => i.key === key)!;
const ONE: Record<string, string> = { mirid: "predatory bug", thrips: "thrips" };
/** "1 whitefly", "12 whiteflies" */
export const counted = (n: number, key: string) => `${n} ${n === 1 ? (ONE[key] ?? insect(key).name.toLowerCase()) : insect(key).many}`;

/** The first plan a new site gets. Looking and deciding only: which treatment to use stays with the grower. */
export const FIRST_STEPS: { key: string; moment: "rising" | "act"; text: string; days: number }[] = [
  { key: "whitefly", moment: "rising", days: 1, text: "Turn over leaves on 10 plants near the highest card. Write down which stages you see: eggs, young or adults." },
  { key: "whitefly", moment: "act", days: 1, text: "Turn over leaves on 10 plants near the highest card. Write down which stages you see: eggs, young or adults." },
  { key: "whitefly", moment: "act", days: 2, text: "Choose the treatment or release with your pest advisor, and write it here." },
  { key: "thrips", moment: "rising", days: 1, text: "Tap open flowers over white paper on 10 plants near the highest card. Write down how many thrips fall out." },
  { key: "thrips", moment: "act", days: 2, text: "Choose the treatment or release with your pest advisor, and write it here." },
];

/** Card sizes in millimetres, long side first. */
export const CARDS: Record<string, { name: string; long: number; short: number }> = {
  "250x100": { name: "25 x 10 cm (10 x 4 in)", long: 250, short: 100 },
  "250x200": { name: "25 x 20 cm (10 x 8 in)", long: 250, short: 200 },
  "200x100": { name: "20 x 10 cm (8 x 4 in)", long: 200, short: 100 },
  "125x75": { name: "12.5 x 7.5 cm (5 x 3 in)", long: 125, short: 75 },
  "400x250": { name: "40 x 25 cm (16 x 10 in)", long: 400, short: 250 },
};
