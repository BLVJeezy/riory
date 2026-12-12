// Eén bron van waarheid voor de bedrijfsgegevens van Riory BV.
// Schema.org (JSON-LD), llms.txt en de sitemap worden hieruit opgebouwd.
// NAP (naam, adres, telefoon) moet exact gelijk blijven aan het Google Business Profile.
// Wijzig je hier iets, wijzig het dan ook in het GBP (en omgekeerd).

import { allLocations } from "./locations";
import { REVIEW_STATS } from "./reviews";

export const SITE_URL = "https://www.riory.be";
export const BUSINESS_ID = `${SITE_URL}/#business`;

export const BUSINESS = {
  name: "Riory BV",
  legalName: "Riory BV",
  vatID: "BE0840931404",
  phoneE164: "+32472502814",
  phoneDisplay: "+32 472 50 28 14",
  email: "info@riory.be",
  address: {
    streetAddress: "Natveld 47",
    postalCode: "3740",
    addressLocality: "Bilzen-Hoeselt",
    addressRegion: "Limburg",
    addressCountry: "BE",
  },
  // Coördinaten van het Google Business Profile
  geo: { lat: 50.8618039, lng: 5.5075244 },
  gbpUrl: "https://maps.google.com/maps?cid=12547939391945713661",
  sameAs: [
    "https://maps.google.com/maps?cid=12547939391945713661",
    "https://www.facebook.com/rioryriooltechniek/",
    "https://www.instagram.com/riorybv/",
    "https://www.linkedin.com/company/riory/",
  ],
  logo: `${SITE_URL}/riory-logo.svg`,
  image: `${SITE_URL}/images/hero/riory-van-hero-1600.webp`,
  languages: ["nl", "fr", "en"],
  description:
    "Riory BV is een ontstoppingsdienst en loodgieter uit Bilzen-Hoeselt (Limburg) die 24/7 verstopte afvoeren, toiletten en rioleringen oplost, camera-inspecties doet en septische putten ledigt.",
} as const;

/** Werkgebied = de gemeenten waarvoor de site een eigen regiopagina heeft. */
export const serviceAreaNames = (): string[] =>
  Array.from(new Set(allLocations.map((l) => l.city)));

/** Verwijzing naar de bedrijfsentiteit, voor gebruik in pagina-schema's. */
export const businessRef = () => ({ "@id": BUSINESS_ID });

/** Volledig Plumber-blok. Eén keer per pagina, overal met hetzelfde @id. */
export const businessSchema = () => ({
  "@context": "https://schema.org",
  "@type": "Plumber",
  "@id": BUSINESS_ID,
  name: BUSINESS.name,
  legalName: BUSINESS.legalName,
  vatID: BUSINESS.vatID,
  url: `${SITE_URL}/`,
  logo: BUSINESS.logo,
  image: BUSINESS.image,
  description: BUSINESS.description,
  telephone: BUSINESS.phoneE164,
  email: BUSINESS.email,
  address: { "@type": "PostalAddress", ...BUSINESS.address },
  geo: { "@type": "GeoCoordinates", latitude: BUSINESS.geo.lat, longitude: BUSINESS.geo.lng },
  hasMap: BUSINESS.gbpUrl,
  areaServed: serviceAreaNames().map((name) => ({ "@type": "City", name })),
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      opens: "00:00",
      closes: "23:59",
    },
  ],
  availableLanguage: BUSINESS.languages,
  contactPoint: {
    "@type": "ContactPoint",
    telephone: BUSINESS.phoneE164,
    email: BUSINESS.email,
    contactType: "customer service",
    availableLanguage: ["Dutch", "French", "English"],
    hoursAvailable: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      opens: "00:00",
      closes: "23:59",
    },
  },
  sameAs: [...BUSINESS.sameAs],
});

/** Google-reviewcijfers zoals op de site getoond (bron: GBP). Geen aggregateRating-markup. */
export const reviewSummary = () =>
  `${REVIEW_STATS.ratingValue}/5 op Google, ${REVIEW_STATS.reviewCount} reviews`;
