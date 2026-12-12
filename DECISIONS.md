# Beslissingen — riory.be

## 2026-12-12 · Agent-ready (AI-assistenten) — branch agent-ready/prerender-schema
- **Prerender bij build (akkoord Jason, 12 dec):** publieke pagina's (NL/EN/FR) worden bij `npm run build` als echte HTML gegenereerd (`src/entry-server.tsx`, `scripts/prerender.mjs`). Geen hydration: de React-app vervangt de HTML bij het laden.
- **Admin, klantportaal, unsubscribe, testpagina's:** niet geprerenderd, via `app-shell.html` met noindex. Prijscalculator blijft client-side (`spa.html`) omdat hij via een database-instelling aan/uit staat.
- **Bedrijfsgegevens:** één bron `src/data/business.ts`; schema, llms.txt en sitemap komen daaruit. NAP = GBP.
- **aggregateRating-markup verwijderd:** Google staat zelf-geplaatste review-markup voor de eigen LocalBusiness niet toe. Reviews blijven zichtbaar op de site.
- **Trainingscrawlers:** blijven toegelaten (ongewijzigd t.o.v. vroeger). robots.txt noemt geen adminpaden meer.
- **Beheer-wijzigingen:** worden bij de build opgehaald en in de HTML toegepast. Open: een deploy hook bij "Publiceren" in beheer, anders verschijnen wijzigingen pas in de HTML bij de volgende build (in de browser zijn ze meteen zichtbaar).
- **Open bij Yordi:** "vaste prijzen" vs "prijs op aanvraag", "binnen 1–2 uur ter plaatse", werkgebied Luik (niet in GBP), oprichtingsdatum in GBP (11-04-2011 vs KBO 04-11-2011).
