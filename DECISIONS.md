# Beslissingen — riory.be

## 2026-12-12 · Agent-ready (AI-assistenten) — branch agent-ready/prerender-schema
- **Prerender bij build (akkoord Jason, 12 dec):** publieke pagina's (NL/EN/FR) worden bij `npm run build` als echte HTML gegenereerd (`src/entry-server.tsx`, `scripts/prerender.mjs`). Geen hydration: de React-app vervangt de HTML bij het laden.
- **Admin, klantportaal, unsubscribe, testpagina's:** niet geprerenderd, via `app-shell.html` met noindex. Prijscalculator blijft client-side (`spa.html`) omdat hij via een database-instelling aan/uit staat.
- **Bedrijfsgegevens:** één bron `src/data/business.ts`; schema, llms.txt en sitemap komen daaruit. NAP = GBP.
- **aggregateRating-markup verwijderd:** Google staat zelf-geplaatste review-markup voor de eigen LocalBusiness niet toe. Reviews blijven zichtbaar op de site.
- **Trainingscrawlers:** blijven toegelaten (ongewijzigd t.o.v. vroeger). robots.txt noemt geen adminpaden meer.
- **Beheer-wijzigingen:** worden bij de build opgehaald en in de HTML toegepast. Open: een deploy hook bij "Publiceren" in beheer, anders verschijnen wijzigingen pas in de HTML bij de volgende build (in de browser zijn ze meteen zichtbaar).
- **Open bij Yordi:** "vaste prijzen" vs "prijs op aanvraag", "binnen 1–2 uur ter plaatse", werkgebied Luik (niet in GBP), oprichtingsdatum in GBP (11-04-2011 vs KBO 04-11-2011).

## 2026-12-13 · Agent-ready ronde 2 — branch agent-ready/round2
- Reviewteller in de hero komt uit `REVIEW_STATS` (één plek om bij te werken).
- EN/FR-titels en -beschrijvingen vertaald voor juridische pagina's, artikels, sollicitatie, veelvoorkomende problemen. Paginatekst zelf ongewijzigd.
- "Laatst bijgewerkt" op dienstpagina's: datum = laatste inhoudswijziging volgens de hash in `sitemap-hashes.json` (zelfde bron als sitemap-lastmod). Wordt dus pas weer nieuw als de tekst echt verandert.
- `/api/rebuild`: beheer roept dit 40 s na "Publiceer" aan. Start enkel een build als de beheer-inhoud verschilt van `beheer-hash.txt` in de huidige build. Deploy hook staat als env var `BEHEER_DEPLOY_HOOK_URL` (Production) in Vercel, nooit in de repo. Zonder env var antwoordt de functie 503 en gebeurt er niets.
- Maandelijkse AI-check: geplande taak op de 2e van de maand 08:14, vraagt 15 vaste klantvragen aan ChatGPT (3×), Perplexity en Gemini via Composio/getanyapi (±0,50 USD/maand) en schrijft één "tip" in growth_ideas van de Hub (Ideeën-pagina).
- Sitemap opnieuw ingediend in Search Console (sc-domain:riory.be) op 13 dec.
