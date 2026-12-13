// Build-time renderer: wordt alleen door scripts/prerender.mjs gebruikt, nooit in de browser.
import type { ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import App from "./App";
import i18n, { getLangFromPath } from "./i18n/config";
import { beginSsrHead, safeJson } from "./lib/ssrHead";
import { businessSchema } from "./data/business";

export { allServices } from "./data/services";
export { allLocations } from "./data/locations";
export { allArticles } from "./data/articles";
export { referenceCategories } from "./data/references";
export { BUSINESS, SITE_URL, serviceAreaNames, reviewSummary } from "./data/business";
export { REVIEW_STATS } from "./data/reviews";
export { LASTMOD_TOKEN, LASTMOD_TEXT_TOKEN, formatLastmod } from "./components/LastUpdated";

export const businessJsonLd = () => safeJson(businessSchema());

export function render(url: string) {
  const lang = getLangFromPath(url);
  if (i18n.language !== lang) i18n.changeLanguage(lang);
  const head = beginSsrHead();
  const html = renderToString(<App Router={StaticRouter as unknown as ComponentProps<typeof App>["Router"]} url={url} />);
  return { html, head };
}
