import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { getLangFromPath, stripLangPrefix, type Language } from "@/i18n/config";
import { ssrHead } from "@/lib/ssrHead";

const DEFAULT_TITLES: Record<Language, string> = {
  nl: "Ontstopping & Rioolservice Limburg 24/7 | Riory Bilzen",
  en: "Drain Unblocking & Sewer Service Limburg 24/7 | Riory Bilzen",
  fr: "Débouchage & Service d'Égout Limbourg 24/7 | Riory Bilzen",
};

const DEFAULT_DESCRIPTIONS: Record<Language, string> = {
  nl: "Riool verstopt? Riory is 24/7 bereikbaar in Bilzen, Hoeselt, Hasselt, Genk & Tongeren. ✓ Binnen 2u ter plaatse ✓ Vaste prijzen ✓ 4.9★ Reviews. Bel nu!",
  en: "Blocked drain? Riory is available 24/7 in Bilzen, Hoeselt, Hasselt, Genk & Tongeren. ✓ On site within 2h ✓ Fixed prices ✓ 4.9★ Reviews. Call now!",
  fr: "Égout bouché ? Riory est disponible 24/7 à Bilzen, Hoeselt, Hasselt, Genk & Tongres. ✓ Sur place en 2h ✓ Prix fixes ✓ 4.9★ Avis. Appelez !",
};

const SITE_URL = "https://www.riory.be";

const setMeta = (selector: string, attr: string, value: string) => {
  const el = document.querySelector(selector);
  if (el) el.setAttribute(attr, value);
};

const setOrCreateLink = (rel: string, href: string, hreflang?: string) => {
  const sel = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]:not([hreflang])`;
  let link = document.querySelector(sel) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", rel);
    if (hreflang) link.setAttribute("hreflang", hreflang);
    document.head.appendChild(link);
  }
  link.setAttribute("href", href);
};

export const useDocumentMeta = (
  title?: string,
  description?: string,
  options?: { xDefaultLang?: Language },
) => {
  const location = useLocation();

  // Prerender (build-time SSR): dezelfde waarden direct in de HTML zetten.
  const head = ssrHead();
  if (head) {
    const lang = getLangFromPath(location.pathname);
    const basePath = stripLangPrefix(location.pathname);
    const cleanPath = location.pathname.replace(/\/+$/, "") || "/";
    const nlUrl = `${SITE_URL}${basePath}`;
    const enUrl = `${SITE_URL}${basePath === "/" ? "/en" : `/en${basePath}`}`;
    const frUrl = `${SITE_URL}${basePath === "/" ? "/fr" : `/fr${basePath}`}`;
    const xDefault =
      options?.xDefaultLang === "fr" ? frUrl : options?.xDefaultLang === "en" ? enUrl : nlUrl;
    head.title = title || DEFAULT_TITLES[lang];
    head.description = description || DEFAULT_DESCRIPTIONS[lang];
    head.canonical = `${SITE_URL}${cleanPath}`;
    head.lang = lang === "fr" ? "fr-BE" : lang === "en" ? "en" : "nl-BE";
    head.ogLocale = lang === "fr" ? "fr_BE" : lang === "en" ? "en_US" : "nl_BE";
    head.alternates = [
      { hreflang: "nl-BE", href: nlUrl },
      { hreflang: "nl", href: nlUrl },
      { hreflang: "fr-BE", href: frUrl },
      { hreflang: "fr", href: frUrl },
      { hreflang: "en", href: enUrl },
      { hreflang: "x-default", href: xDefault },
    ];
  }

  useEffect(() => {
    const lang = getLangFromPath(location.pathname);
    const basePath = stripLangPrefix(location.pathname);

    const prevTitle = document.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute("content") || "";

    const finalTitle = title || DEFAULT_TITLES[lang];
    const finalDesc = description || DEFAULT_DESCRIPTIONS[lang];
    // Strip trailing slash (except homepage) and ignore query params/UTM
    const cleanPath = window.location.pathname.replace(/\/+$/, "") || "/";
    const canonicalUrl = `${SITE_URL}${cleanPath}`;

    document.title = finalTitle;
    if (metaDesc) metaDesc.setAttribute("content", finalDesc);

    setMeta('meta[property="og:title"]', "content", finalTitle);
    setMeta('meta[property="og:description"]', "content", finalDesc);
    setMeta('meta[property="og:url"]', "content", canonicalUrl);
    setMeta('meta[property="og:locale"]', "content", lang === "fr" ? "fr_BE" : lang === "en" ? "en_US" : "nl_BE");
    setMeta('meta[name="twitter:title"]', "content", finalTitle);
    setMeta('meta[name="twitter:description"]', "content", finalDesc);

    setOrCreateLink("canonical", canonicalUrl);

    // hreflang alternates — region-targeted for BE markets
    const nlUrl = `${SITE_URL}${basePath}`;
    const enUrl = `${SITE_URL}${basePath === "/" ? "/en" : `/en${basePath}`}`;
    const frUrl = `${SITE_URL}${basePath === "/" ? "/fr" : `/fr${basePath}`}`;
    setOrCreateLink("alternate", nlUrl, "nl-BE");
    setOrCreateLink("alternate", nlUrl, "nl");
    setOrCreateLink("alternate", frUrl, "fr-BE");
    setOrCreateLink("alternate", frUrl, "fr");
    setOrCreateLink("alternate", enUrl, "en");

    // x-default: NL by default; pages can override (e.g. Liège-region → FR)
    const xDefault =
      options?.xDefaultLang === "fr" ? frUrl : options?.xDefaultLang === "en" ? enUrl : nlUrl;
    setOrCreateLink("alternate", xDefault, "x-default");

    return () => {
      document.title = prevTitle;
      if (metaDesc) metaDesc.setAttribute("content", prevDesc);
    };
  }, [title, description, location.pathname, options?.xDefaultLang]);
};
