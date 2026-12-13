import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useLanguage } from "@/i18n/LanguageProvider";
import { isServer } from "@/lib/ssrHead";

// Datum waarop de inhoud van deze pagina voor het laatst veranderde.
// De prerender vult de echte datum in (op basis van een inhoudshash) en zet hem
// ook in <meta name="riory:lastmod">, zodat de browser exact dezelfde datum toont.
export const LASTMOD_TOKEN = "__RIORY_LASTMOD__";
export const LASTMOD_TEXT_TOKEN = "__RIORY_LASTMOD_TEXT__";

const LABELS = { nl: "Laatst bijgewerkt", fr: "Dernière mise à jour", en: "Last updated" } as const;
const LOCALES = { nl: "nl-BE", fr: "fr-BE", en: "en-GB" } as const;

export const formatLastmod = (iso: string, lang: "nl" | "fr" | "en") =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(LOCALES[lang], {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

const metaFor = (path: string) => {
  const el = document.querySelector('meta[name="riory:lastmod"]');
  return el && el.getAttribute("data-path") === path ? el.getAttribute("content") : null;
};

let hashesPromise: Promise<Record<string, { d: string }>> | null = null;
const loadHashes = () =>
  (hashesPromise ??= fetch("/sitemap-hashes.json")
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({})));

const LastUpdated = () => {
  const { lang } = useLanguage();
  const { pathname } = useLocation();
  const path = pathname.replace(/\/+$/, "") || "/";
  const [iso, setIso] = useState<string | null>(() => (isServer ? null : metaFor(path)));

  useEffect(() => {
    const fromMeta = metaFor(path);
    if (fromMeta) {
      setIso(fromMeta);
      return;
    }
    // Navigatie binnen de app: datum uit hetzelfde overzicht als de sitemap.
    let active = true;
    setIso(null);
    loadHashes().then((h) => {
      if (active) setIso(h[path]?.d ?? null);
    });
    return () => {
      active = false;
    };
  }, [path]);

  if (isServer) {
    return (
      <p className="text-xs text-muted-foreground font-body mb-4">
        {LABELS[lang]}: <time dateTime={LASTMOD_TOKEN}>{LASTMOD_TEXT_TOKEN}</time>
      </p>
    );
  }
  if (!iso) return null;
  return (
    <p className="text-xs text-muted-foreground font-body mb-4">
      {LABELS[lang]}: <time dateTime={iso}>{formatLastmod(iso, lang)}</time>
    </p>
  );
};

export default LastUpdated;
