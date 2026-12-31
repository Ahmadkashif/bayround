/** Results on the photos that were set aside before any design work and scored once. See docs/METHOD.md. */
export const MEASURED = {
  scored: "2026-12-31",
  wageningen: { photos: 51, whitefly: 1944, precision: 0.84, recall: 0.99, miss: 6.8, plainMiss: 3.5, bugs: 545, bugPrecision: 0.725, bugRecall: 0.925 },
  pisa: { photos: 8, whitefly: 6966, precision: 0.902, recall: 0.963, miss: 60.1, plainMiss: 145.3 },
  /** Whole cards from the greenhouse: counted by people, counted by machine. */
  cards: [[1, 67], [48, 70], [121, 126], [213, 232], [432, 446], [770, 818], [1695, 1997], [3686, 3681]],
};
export const pct = (n: number) => `${Math.round(n * 100)}%`;
