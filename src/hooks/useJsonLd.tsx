import { useEffect } from "react";
import { safeJson, ssrHead } from "@/lib/ssrHead";

/**
 * Zet een JSON-LD-blok in <head>. Tijdens het prerenderen komt het in de HTML;
 * in de browser wordt een bestaand blok met hetzelfde id vervangen (geen dubbels).
 */
export const useJsonLd = (id: string, data: unknown | null) => {
  const head = ssrHead();
  if (head && data) {
    head.jsonLd = head.jsonLd.filter((b) => b.id !== id);
    head.jsonLd.push({ id, json: safeJson(data) });
  }

  const json = data ? safeJson(data) : null;

  useEffect(() => {
    if (!json) return;
    document.getElementById(id)?.remove();
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = id;
    script.text = json;
    document.head.appendChild(script);
    return () => {
      document.getElementById(id)?.remove();
    };
  }, [id, json]);
};
