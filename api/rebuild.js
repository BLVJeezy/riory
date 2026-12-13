// POST /api/rebuild — door de beheerpagina aangeroepen na "Publiceer op de website".
// Start alleen een nieuwe build als de gepubliceerde beheer-inhoud echt verschilt van
// wat in de huidige build zit. Zo kan niemand zomaar builds laten starten.
// De deploy hook staat als geheime env var BEHEER_DEPLOY_HOOK_URL in Vercel (nooit in de repo).
import crypto from "node:crypto";

const BEHEER_URL = "https://solyn22.lovable.app/api/public/beheer?a=content&site=riory";
const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.status(405).json({ error: "Gebruik POST." });
    return;
  }
  const hook = process.env.BEHEER_DEPLOY_HOOK_URL;
  if (!hook) {
    res.status(503).json({ rebuild: false, error: "Deploy hook niet ingesteld." });
    return;
  }
  try {
    const current = await fetch(`${BEHEER_URL}&t=${Date.now()}`, { cache: "no-store" });
    if (!current.ok) throw new Error(`beheer ${current.status}`);
    const currentHash = sha(await current.text());

    const host = req.headers["x-forwarded-host"] || req.headers.host;
    const built = await fetch(`https://${host}/beheer-hash.txt?t=${Date.now()}`, { cache: "no-store" });
    const builtHash = built.ok ? (await built.text()).trim() : "";

    if (currentHash === builtHash) {
      res.status(200).json({ rebuild: false, reason: "Site is al up-to-date." });
      return;
    }
    const r = await fetch(hook, { method: "POST" });
    res.status(r.ok ? 202 : 502).json({ rebuild: r.ok });
  } catch (e) {
    res.status(502).json({ rebuild: false, error: String(e.message || e) });
  }
}
