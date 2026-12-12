// Verzamelt <head>-gegevens tijdens het prerenderen (build-time SSR).
// In de browser doet dit niets; daar zetten de hooks de tags zelf.

export interface SsrHead {
  title?: string;
  description?: string;
  canonical?: string;
  lang?: string;
  ogLocale?: string;
  alternates: { hreflang: string; href: string }[];
  ogImage?: string;
  jsonLd: { id: string; json: string }[];
}

export const isServer = typeof window === "undefined";

let current: SsrHead | null = null;

export const beginSsrHead = (): SsrHead => {
  current = { alternates: [], jsonLd: [] };
  return current;
};

export const ssrHead = (): SsrHead | null => (isServer ? current : null);

/** JSON veilig in een <script>-tag zetten. */
export const safeJson = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
