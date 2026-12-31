/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Bayround",
  /** Short, lower case. Used for cookies and file names. */
  slug: "bayround",
  port: 5245,
  /** A weekly product needs a few weeks before a trend can show. */
  trialDays: 42,
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 5, storageMb: 3000, cards: 60 } } as Plan,
  plans: [
    { id: "small", name: "Small", monthly: 29, currency: "USD", stripePriceEnv: "STRIPE_PRICE_SMALL", limits: { members: 3, storageMb: 6000, cards: 40 } },
    { id: "grower", name: "Grower", monthly: 59, currency: "USD", stripePriceEnv: "STRIPE_PRICE_GROWER", limits: { members: 10, storageMb: 25000, cards: 150 } },
    { id: "large", name: "Large", monthly: 99, currency: "USD", stripePriceEnv: "STRIPE_PRICE_LARGE", limits: { members: 30, storageMb: 60000, cards: 400 } },
  ] as Plan[],
  uploads: {
    maxMb: 20,
    /** Checked against the bytes of the file, not its name. */
    types: ["image/png", "image/jpeg", "image/webp"],
  },
};
