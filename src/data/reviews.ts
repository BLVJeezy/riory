// Centrale plek om de Google-review-cijfers en review snippets te beheren.
// Update deze waarden zodra de echte Google-cijfers wijzigen.

// Laatst gecontroleerd in het Google Business Profile: 12 december 2026 (4.9, 172 reviews).
export const REVIEW_STATS = {
  ratingValue: "4.9",
  reviewCount: "172",
  bestRating: "5",
  worstRating: "1",
} as const;

export interface FeaturedReview {
  author: string;
  rating: number;
  body: string;
}

export const FEATURED_REVIEWS: FeaturedReview[] = [
  {
    author: "Jurgen Machiels",
    rating: 5,
    body: "Super service. Eerlijke prijs. Zeer snelle reactie op contactformulier. Top gasten. En het probleem volledig opgelost. Zeker en vast aanraders 100%",
  },
  {
    author: "Arnaud Ronda",
    rating: 5,
    body: "Heel snel geholpen, vriendelijk en uitermate vakkundig! En gezien het geleverde werk zeker eerlijk en geen prijsverrassingen. Super tevreden! Een echte aanrader.",
  },
];

/**
 * Bewust leeg: Google staat geen zelf-geplaatste aggregateRating/Review-markup toe
 * voor de eigen LocalBusiness. De reviews blijven zichtbaar op de site en in het GBP.
 */
export const businessRatingSchema = () => ({});

/** Slugs van symptoom-/spoed-diensten (voor Navbar "Spoedgevallen" subsectie etc.). */
export const SYMPTOM_SERVICE_SLUGS = [
  "wc-verstopt",
  "keukenafvoer-verstopt",
  "doucheputje-verstopt",
  "riool-verstopt",
  "gootsteen-verstopt",
  "lekkende-kraan",
  "lekkage-opsporen",
  "dakgootreiniging",
  "rioolreparatie",
  "rioolvliegjes",
] as const;
