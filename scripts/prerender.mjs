// Prerender: zet elke publieke pagina als echte HTML in dist/, zodat zoekmachines en
// AI-assistenten de inhoud zien zonder JavaScript. Draait na `vite build` en de SSR-build.
// Schrijft ook sitemap.xml, llms.txt, 404.html en app-shell.html (voor admin/klantportaal).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const ssr = await import(pathToFileURL(path.join(root, "dist-ssr", "entry-server.js")).href);
const { SITE_URL, BUSINESS, LASTMOD_TOKEN, LASTMOD_TEXT_TOKEN } = ssr;

const LANGS = ["nl", "en", "fr"];
const BEHEER_URL = "https://solyn22.lovable.app/api/public/beheer?a=content&site=riory";
const today = new Date().toISOString().slice(0, 10);

// ---------- publieke routes (zonder taalprefix) ----------
const basePaths = [
  "/",
  "/diensten",
  ...ssr.allServices.map((s) => `/diensten/${s.slug}`),
  ...ssr.allLocations.map((l) => `/regio/${l.slug}`),
  "/veelvoorkomende-problemen",
  "/artikels",
  ...ssr.allArticles.map((a) => `/artikels/${a.slug}`),
  ...ssr.referenceCategories.map((r) => `/referenties/${r.slug}`),
  "/afspraak",
  "/sollicitatie",
  "/privacy-policy",
  "/cookie-policy",
  "/algemene-voorwaarden",
  "/gebruiksvoorwaarden",
  "/data-protection",
];
const withLang = (p, lang) => (lang === "nl" ? p : p === "/" ? `/${lang}` : `/${lang}${p}`);
const LEGAL = new Set(["/privacy-policy", "/cookie-policy", "/algemene-voorwaarden", "/gebruiksvoorwaarden", "/data-protection"]);

// ---------- template ----------
const templatePath = path.join(dist, "index.html");
const template = fs.readFileSync(templatePath, "utf8");
const businessBlock = `<script type="application/ld+json" id="jsonld-business">${ssr.businessJsonLd()}</script>`;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escText = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// App-shell voor admin/klantportaal: lege root + noscript, nooit indexeren.
const appShell = template
  .replace("</head>", `  <meta name="robots" content="noindex, nofollow" />\n${businessBlock}\n</head>`);
fs.writeFileSync(path.join(dist, "app-shell.html"), appShell);
// De prijscalculator staat aan/uit via een instelling in de database: die pagina blijft client-side.
fs.writeFileSync(path.join(dist, "spa.html"), template.replace("</head>", `${businessBlock}\n</head>`));

// ---------- beheer-wijzigingen (zelfde bron als de live site) ----------
let beheerScript = "";
try {
  const res = await fetch(BEHEER_URL, { signal: AbortSignal.timeout(8000) });
  if (res.ok) beheerScript = await res.text();
} catch (e) {
  console.warn("[prerender] beheer-inhoud niet opgehaald:", e.message);
}
const localContent = fs.readFileSync(path.join(dist, "site-content.js"), "utf8");
// Vingerafdruk van de beheer-inhoud in deze build (gebruikt door /api/rebuild).
fs.writeFileSync(
  path.join(dist, "beheer-hash.txt"),
  beheerScript ? crypto.createHash("sha256").update(beheerScript).digest("hex") : "onbekend",
);
const hasBeheerChanges = /SITE_CONTENT/.test(beheerScript) || !/=\s*\{\s*\}\s*;?\s*$/.test(localContent.trim());
let applyBeheer = null;
if (hasBeheerChanges) {
  const { JSDOM } = await import("jsdom");
  const siteEdit = fs.readFileSync(path.join(dist, "site-edit.js"), "utf8");
  applyBeheer = async (pageHtml, url) => {
    try {
      const dom = new JSDOM(pageHtml, { runScripts: "outside-only", url, pretendToBeVisual: true });
      dom.window.eval(localContent);
      if (beheerScript) dom.window.eval(beheerScript);
      dom.window.eval(siteEdit);
      await new Promise((r) => setTimeout(r, 30));
      const out = dom.window.document.getElementById("root").innerHTML;
      dom.window.close();
      return out;
    } catch (e) {
      console.warn("[prerender] beheer niet toegepast op", url, e.message);
      return null;
    }
  };
  console.log("[prerender] beheer-wijzigingen gevonden: worden in de HTML toegepast");
}

// ---------- vorige sitemap-hashes (voor eerlijke lastmod) ----------
let prevHashes = {};
try {
  const res = await fetch(`${SITE_URL}/sitemap-hashes.json`, { signal: AbortSignal.timeout(8000) });
  if (res.ok) prevHashes = await res.json();
} catch {
  /* eerste keer: alles krijgt vandaag */
}
const hashes = {};

const buildHead = (head, { noindex = false } = {}) => {
  const tags = [];
  tags.push(`<title>${escText(head.title)}</title>`);
  tags.push(`<meta name="description" content="${esc(head.description)}" />`);
  if (noindex) tags.push(`<meta name="robots" content="noindex" />`);
  if (!noindex && head.canonical) tags.push(`<link rel="canonical" href="${esc(head.canonical)}" />`);
  if (!noindex) for (const a of head.alternates) tags.push(`<link rel="alternate" hreflang="${a.hreflang}" href="${esc(a.href)}" />`);
  tags.push(`<meta property="og:title" content="${esc(head.title)}" />`);
  tags.push(`<meta property="og:description" content="${esc(head.description)}" />`);
  if (head.canonical) tags.push(`<meta property="og:url" content="${esc(head.canonical)}" />`);
  if (head.ogLocale) tags.push(`<meta property="og:locale" content="${head.ogLocale}" />`);
  tags.push(`<meta name="twitter:title" content="${esc(head.title)}" />`);
  tags.push(`<meta name="twitter:description" content="${esc(head.description)}" />`);
  tags.push(businessBlock);
  for (const b of head.jsonLd) tags.push(`<script type="application/ld+json" id="${b.id}">${b.json}</script>`);
  return tags.join("\n    ");
};

const fillTemplate = (head, rootHtml, opts) => {
  let html = template
    .replace(/<title>[\s\S]*?<\/title>\s*/, "")
    .replace(/<meta name="description"[^>]*>\s*/, "")
    .replace(/<meta property="og:(title|description|url|locale)"[^>]*>\s*/g, "")
    .replace(/<meta name="twitter:(title|description)"[^>]*>\s*/g, "")
    .replace(/<noscript>[\s\S]*?<\/noscript>\s*/, "")
    .replace(/<html lang="[^"]*">/, `<html lang="${head.lang || "nl-BE"}">`)
    .replace(/<meta charset="UTF-8" \/>/, `<meta charset="UTF-8" />\n    ${buildHead(head, opts)}`)
    .replace('<div id="root"></div>', `<div id="root">${rootHtml}</div>`);
  // De hero-preload hoort alleen bij de homepage.
  if (!opts?.isHome) html = html.replace(/\s*<!-- Hero-foto[\s\S]*?fetchpriority="high" \/>/, "");
  return html;
};

const outFile = (urlPath) => (urlPath === "/" ? path.join(dist, "index.html") : path.join(dist, `${urlPath.slice(1)}.html`));

const written = [];
for (const base of basePaths) {
  for (const lang of LANGS) {
    const url = withLang(base, lang);
    const { html: appHtml, head } = ssr.render(url);
    if (!head.title || !appHtml || appHtml.length < 500) {
      throw new Error(`[prerender] lege of ongeldige render voor ${url}`);
    }
    let rootHtml = appHtml;
    if (applyBeheer) rootHtml = (await applyBeheer(`<!doctype html><html><body><div id="root">${appHtml}</div></body></html>`, `${SITE_URL}${url}`)) ?? appHtml;
    // Hash op de inhoud mét de datum-placeholder, zodat de datum zelf de hash niet verandert.
    const hash = crypto.createHash("sha1").update(rootHtml + head.title + head.description).digest("hex").slice(0, 16);
    const prev = prevHashes[url];
    hashes[url] = { h: hash, d: prev && prev.h === hash ? prev.d : today };
    const lastmod = hashes[url].d;
    const usesLastmod = rootHtml.includes(LASTMOD_TOKEN);
    if (usesLastmod) {
      rootHtml = rootHtml
        .replaceAll(LASTMOD_TEXT_TOKEN, ssr.formatLastmod(lastmod, lang))
        .replaceAll(LASTMOD_TOKEN, lastmod);
    }
    let page = fillTemplate(head, rootHtml, { isHome: base === "/" });
    if (usesLastmod) {
      const cleanUrl = url.replace(/\/+$/, "") || "/";
      page = page.replace("</head>", `<meta name="riory:lastmod" data-path="${cleanUrl}" content="${lastmod}" />\n</head>`);
    }
    const file = outFile(url);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, page);
    written.push({ url, base, lang });
  }
}

// ---------- 404 ----------
{
  const { html: appHtml, head } = ssr.render("/__pagina-niet-gevonden__");
  head.title = "Pagina niet gevonden | Riory";
  head.description = "Deze pagina bestaat niet (meer). Bel Riory 24/7 op +32 472 50 28 14 of ga naar de homepage.";
  head.canonical = undefined;
  head.alternates = [];
  head.jsonLd = [];
  fs.writeFileSync(path.join(dist, "404.html"), fillTemplate(head, appHtml, { noindex: true }));
}

// ---------- sitemap ----------
const loc = (p) => `${SITE_URL}${p === "/" ? "/" : p}`;
const sitemapEntries = basePaths.flatMap((base) =>
  LANGS.map((lang) => {
    const url = withLang(base, lang);
    const alts = LANGS.map(
      (l) => `    <xhtml:link rel="alternate" hreflang="${l === "nl" ? "nl-BE" : l === "fr" ? "fr-BE" : "en"}" href="${loc(withLang(base, l))}"/>`,
    );
    alts.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${loc(base)}"/>`);
    const priority = base === "/" ? (lang === "nl" ? "1.0" : "0.8") : LEGAL.has(base) ? "0.2" : lang === "nl" ? "0.8" : "0.6";
    return `  <url>\n    <loc>${loc(url)}</loc>\n${alts.join("\n")}\n    <lastmod>${hashes[url].d}</lastmod>\n    <priority>${priority}</priority>\n  </url>`;
  }),
);
fs.writeFileSync(
  path.join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${sitemapEntries.join("\n")}\n</urlset>\n`,
);
fs.writeFileSync(path.join(dist, "sitemap-hashes.json"), JSON.stringify(hashes));

// ---------- llms.txt (uit dezelfde data) ----------
const a = BUSINESS.address;
const t = (s) => String(s).replace(/\s+/g, " ").trim();
const llms = `# ${BUSINESS.name}

> ${t(BUSINESS.description)}

- Adres: ${a.streetAddress}, ${a.postalCode} ${a.addressLocality}, België
- Telefoon: ${BUSINESS.phoneDisplay} (24/7 bereikbaar)
- E-mail: ${BUSINESS.email}
- Openingsuren: 24 uur per dag, 7 dagen per week
- Werkgebied: ${ssr.serviceAreaNames().join(", ")}
- Talen: Nederlands, Frans, Engels
- Google-reviews: ${ssr.reviewSummary()}
- Ondernemingsnummer: BE 0840.931.404
- Google Business Profile: ${BUSINESS.gbpUrl}

## Diensten

${ssr.allServices.map((s) => `- [${t(s.title)}](${SITE_URL}/diensten/${s.slug}): ${t(s.description)}`).join("\n")}

## Regio's

${ssr.allLocations.map((l) => `- [${t(l.city)}](${SITE_URL}/regio/${l.slug})`).join("\n")}

## Afspraak of contact

- [Afspraak maken](${SITE_URL}/afspraak)
- [Veelvoorkomende problemen](${SITE_URL}/veelvoorkomende-problemen)
- Telefoon: ${BUSINESS.phoneDisplay}

## Afspraak in een AI-assistent

- MCP-server: ${SITE_URL}/api/mcp (Streamable HTTP, geen login). Tools: \`riory_info\`, \`riory_open_booking_form\`, \`riory_submit_booking\`.

## Optional

- [Alle diensten](${SITE_URL}/diensten)
- [Artikels](${SITE_URL}/artikels)
- [Privacybeleid](${SITE_URL}/privacy-policy)
`;
fs.writeFileSync(path.join(dist, "llms.txt"), llms);

// ---------- controle ----------
const leftover = fs.readdirSync(dist).length && written.filter(({ url }) => (() => { const h = fs.readFileSync(outFile(url), "utf8"); return h.includes("{{") || h.includes("__RIORY_"); })());
if (leftover.length) throw new Error(`[prerender] placeholders in ${leftover.map((w) => w.url).join(", ")}`);
console.log(`[prerender] ${written.length} pagina's, 404.html, app-shell.html, sitemap.xml (${sitemapEntries.length} URL's), llms.txt`);
