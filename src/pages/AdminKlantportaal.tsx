import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, LoaderCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/useAuth";
import {
  addClosedDay,
  loadClosedDays,
  loadPortalAdminStats,
  removeClosedDay,
  savePortalAutomations,
  type ClosedDay,
  type PortalAdminStats,
} from "@/lib/klantportaal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const TILES: { key: string; label: string }[] = [
  { key: "login", label: "Logins" },
  { key: "appointment", label: "Afspraken aangevraagd" },
  { key: "quote_approved", label: "Offertes goedgekeurd" },
  { key: "quote_declined", label: "Offertes geweigerd" },
  { key: "appointment_cancel", label: "Afspraken geannuleerd" },
  { key: "payment_viewed", label: "Betaal-QR bekeken" },
  { key: "problem", label: "Problemen gemeld" },
  { key: "reminder_appointment", label: "Herinneringen verstuurd" },
  { key: "review_request", label: "Reviewvragen verstuurd" },
  { key: "maintenance_reminder", label: "Onderhoudsmails verstuurd" },
];

const SWITCHES: { key: keyof PortalAdminStats["automations"]; title: string; text: string }[] = [
  {
    key: "appointment_reminder",
    title: "Herinnering de dag voor de afspraak",
    text: "Tussen 17u en 20u een mail met het uur, het adres en de link om te annuleren.",
  },
  {
    key: "review_request",
    title: "Google-review vragen na een afgewerkte werkbon",
    text: "Twee dagen na het aftekenen. Maximaal één keer per klant per half jaar.",
  },
  {
    key: "maintenance_reminder",
    title: "Onderhoudsherinnering",
    text: "Regenput en dakgoot na 12 maanden, septische put na 18 maanden, met een link om meteen in te plannen. Max. 20 per dag.",
  },
];

function when(v: string | null) {
  if (!v) return "nog niet";
  return new Date(v).toLocaleString("nl-BE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Brussels" });
}

/** Holidays and closing days: customers cannot pick these days in the portal calendar. */
function ClosedDaysPanel() {
  const [days, setDays] = useState<ClosedDay[] | null>(null);
  const [day, setDay] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const reload = () =>
    loadClosedDays()
      .then(setDays)
      .catch((e) => {
        setDays([]);
        toast.error(e instanceof Error ? e.message : "Gesloten dagen laden mislukt.");
      });
  useEffect(() => {
    void reload();
  }, []);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!day) return toast.error("Kies een dag.");
    setBusy(true);
    try {
      await addClosedDay(day, reason);
      setDay("");
      setReason("");
      await reload();
      toast.success("Dag geblokkeerd.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Opslaan mislukt.");
    } finally {
      setBusy(false);
    }
  }
  async function remove(d: string) {
    setBusy(true);
    try {
      await removeClosedDay(d);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Verwijderen mislukt.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h2 className="font-heading text-lg font-bold">Gesloten dagen</h2>
      <p className="text-sm text-muted-foreground">
        Vakantie, feestdagen of verlof. Klanten kunnen deze dagen niet kiezen bij een nieuwe afspraak. Weekends zijn
        altijd dicht.
      </p>
      <form onSubmit={add} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} className="h-10 sm:w-44" aria-label="Dag" />
        <Input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reden (bv. Kerstverlof)"
          className="h-10 flex-1"
          aria-label="Reden"
        />
        <Button type="submit" className="h-10" disabled={busy}>
          Dag blokkeren
        </Button>
      </form>
      <div className="mt-3 divide-y rounded-md border border-border bg-background text-sm">
        {days === null ? (
          <p className="px-4 py-3 text-muted-foreground">Laden…</p>
        ) : days.length ? (
          days.map((d) => (
            <div key={d.day} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span>
                {new Date(`${d.day}T12:00:00`).toLocaleDateString("nl-BE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                {d.reason && <span className="text-muted-foreground"> · {d.reason}</span>}
              </span>
              <button
                type="button"
                onClick={() => void remove(d.day)}
                disabled={busy}
                className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-red-600"
                aria-label="Dag weer openzetten"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        ) : (
          <p className="px-4 py-3 text-muted-foreground">Geen gesloten dagen gepland.</p>
        )}
      </div>
    </section>
  );
}

const AdminKlantportaal = () => {
  const { user, isAdmin, loading, session } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<PortalAdminStats | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const token = session?.access_token ?? "";

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/admin/login");
  }, [user, isAdmin, loading, navigate]);

  useEffect(() => {
    if (!token || !isAdmin) return;
    loadPortalAdminStats(token)
      .then(setStats)
      .catch((e) => setError(e instanceof Error ? e.message : "Laden mislukt."));
  }, [token, isAdmin]);

  async function toggle(key: keyof PortalAdminStats["automations"], value: boolean) {
    if (!stats) return;
    const next = { ...stats.automations, [key]: value };
    setBusy(true);
    try {
      await savePortalAutomations(token, next);
      setStats({ ...stats, automations: next });
      toast.success(value ? "Ingeschakeld" : "Uitgeschakeld");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Opslaan mislukt.");
    } finally {
      setBusy(false);
    }
  }

  if (loading || !user || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted">
        <p className="font-body text-muted-foreground">Laden...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted">
      <div className="mx-auto w-full max-w-3xl px-4 pb-12 pt-8 sm:px-6">
        <Link to="/admin" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Admin
        </Link>
        <h1 className="font-heading text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">Klantportaal</h1>
        <p className="mb-6 font-body text-sm text-muted-foreground">
          Gebruik van riory.be/klantportaal en de automatische mails naar klanten.
        </p>

        <div className="mb-8">
          <ClosedDaysPanel />
        </div>

        {error && <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {!stats && !error && (
          <div className="flex h-40 items-center justify-center">
            <LoaderCircle className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}

        {stats && (
          <div className="space-y-8">
            <section>
              <h2 className="font-heading text-lg font-bold">In cijfers</h2>
              <p className="text-sm text-muted-foreground">
                Laatste 30 dagen · {stats.accounts} klantaccounts, waarvan {stats.activeLast30} actief.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {TILES.map((t) => (
                  <div key={t.key} className="rounded-md border border-border bg-background p-3">
                    <p className="text-2xl font-bold tabular-nums">{stats.counts[t.key] ?? 0}</p>
                    <p className="text-xs text-muted-foreground">{t.label}</p>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h2 className="font-heading text-lg font-bold">Automatische mails</h2>
              <p className="text-sm text-muted-foreground">
                Verstuurd vanuit de werkbon-mailbox. Alles staat standaard uit. Offertes krijgen al herinneringen vanuit de
                werkbonnen-app.
              </p>
              <div className="mt-3 divide-y rounded-md border border-border bg-background">
                {SWITCHES.map((s) => (
                  <label key={s.key} className="flex items-start justify-between gap-4 p-4">
                    <span>
                      <span className="block font-medium">{s.title}</span>
                      <span className="block text-sm text-muted-foreground">{s.text}</span>
                    </span>
                    <Switch
                      checked={stats.automations[s.key]}
                      disabled={busy}
                      onCheckedChange={(v) => toggle(s.key, v)}
                      aria-label={s.title}
                    />
                  </label>
                ))}
              </div>
            </section>

            <section>
              <h2 className="font-heading text-lg font-bold">Laatst gezien</h2>
              <div className="mt-2 divide-y rounded-md border border-border bg-background text-sm">
                {stats.people.length ? (
                  stats.people.map((p) => (
                    <div key={p.email} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <span className="truncate">{p.email}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{when(p.lastLogin)}</span>
                    </div>
                  ))
                ) : (
                  <p className="px-4 py-3 text-muted-foreground">Nog niemand ingelogd.</p>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminKlantportaal;
