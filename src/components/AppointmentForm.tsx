import { OptionCard, PriorityCard } from "@/components/appointment-cards";
import React, { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import SubmitResultOverlay from "@/components/SubmitResultOverlay";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { sendLead } from "@/lib/attribution";
import { getCalculatorSessionId } from "@/lib/calculatorTracking";
import { withTimeout, writeWithRetry } from "@/lib/submitResilience";
import {
  Check,
  ChevronRight,
  ChevronLeft,
  Send,
  AlertTriangle,
  User,
  Mail,
  Phone,
  MapPin,
  FileText,
  Plus,
  Droplets,
  CloudRain,
  Cylinder,
  Camera,
  Building2,
  Briefcase,
  Home,
  Users,
  Zap,
} from "lucide-react";

const InViewBlock = ({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0) scale(1)" : "translateY(24px) scale(0.97)",
        transition: `opacity 0.6s ease-out ${delay}ms, transform 0.6s ease-out ${delay}ms`,
      }}
    >
      {children}
    </div>
  );
};

const diensten = [
  "Ontstopping",
  "Septische put ledigen",
  "Camera inspectie riool",
  "Plaatsbepaling afvoeren",
  "Geurhinder/rioolvliegjes",
  "Periodieke reiniging van afvoeren",
  "Wateroverlast/pompwerken",
  "Reinigen van regenput",
  "Dakgootreiniging",
  "Herstellingswerken aan afvoeren",
];

const DIENST_ICONS: Record<string, React.ReactNode> = {
  "Ontstopping": <Droplets className="w-4 h-4" />,
  "Reinigen van regenput": <CloudRain className="w-4 h-4" />,
  "Septische put ledigen": <Cylinder className="w-4 h-4" />,
  "Camera inspectie riool": <Camera className="w-4 h-4" />,
};

const gevondenOpties = [
  { value: "google", label: "Google" },
  { value: "facebook", label: "Facebook" },
  { value: "instagram", label: "Instagram" },
  { value: "tiktok", label: "TikTok" },
  { value: "chatgpt", label: "ChatGPT" },
  { value: "mond_aan_mond", label: "Mond-aan-mondreclame" },
  { value: "installateur", label: "Doorverwezen door installateur" },
  { value: "reclame", label: "Reclameborden / voertuigen" },
  { value: "andere", label: "Andere" },
];

type KlantType = "particulier" | "bedrijf" | "vrij_beroep" | "syndicus";

const TOTAL_STEPS = 7;
// Stap 1 (voorwaarden) is geen aparte stap meer: het vinkje staat nu boven de verzendknop.
// Interne stapnummers blijven gelijk, we slaan index 1 enkel over in de navigatie.
const VISIBLE_STEPS = [0, 2, 3, 4, 5, 6];
const VISIBLE_TOTAL = VISIBLE_STEPS.length;

// Top 4 diensten = 88% van alle aanvragen; de rest zit achter "+ Andere dienst".
const TOP_DIENSTEN = ["Ontstopping", "Reinigen van regenput", "Septische put ledigen", "Camera inspectie riool"];

// BTW-nummer = BE + KBO-nummer → KBO afleiden zodat bedrijven het niet dubbel hoeven in te vullen.
const kboFromBtw = (btw: string): string => {
  const d = (btw || "").replace(/\D/g, "");
  if (d.length < 9 || d.length > 10) return "";
  const k = d.padStart(10, "0");
  return `${k.slice(0, 4)}.${k.slice(4, 7)}.${k.slice(7)}`;
};

// Melding op het bevestigingsscherm dat de facturatie vertraging kan hebben.
// Uitgeschakeld op 24/11/2026: facturatie loopt weer normaal. Op true zetten om ze terug te tonen.
const SHOW_BILLING_NOTICE = false;

const INPUT_CLASS =
  "w-full h-12 px-4 rounded-lg bg-background border border-border text-foreground font-body text-sm focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-shadow";
const ICON_INPUT_CLASS =
  "w-full h-12 pl-11 pr-4 rounded-lg bg-background border border-border text-foreground font-body text-sm focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-shadow";

const InputField = ({ label, required, icon, ...props }: {
  label: string; required?: boolean; icon?: React.ReactNode;
} & React.InputHTMLAttributes<HTMLInputElement>) => (
  <div>
    <label className="block text-xs font-heading font-semibold uppercase tracking-wider text-foreground mb-1.5">
      {label} {required && <span className="text-primary">*</span>}
    </label>
    <div className="relative">
      {icon && <span className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground">{icon}</span>}
      <input {...props} className={icon ? ICON_INPUT_CLASS : INPUT_CLASS} />
    </div>
  </div>
);

const AppointmentForm = ({ defaultDienst, defaultPlaats }: { defaultDienst?: string; defaultPlaats?: string } = {}) => {
  const { t } = useTranslation();
  const stepLabels = t("appointmentForm.stepLabels", { returnObjects: true }) as string[];
  const tDiensten = t("appointmentForm.diensten", { returnObjects: true }) as string[];
  const tGevondenLabels = t("appointmentForm.gevondenOpties", { returnObjects: true }) as Record<string, string>;
  const tFields = t("appointmentForm.fields", { returnObjects: true }) as Record<string, string>;
  const tPh = t("appointmentForm.placeholders", { returnObjects: true }) as Record<string, string>;
  const tDetail = t("appointmentForm.detailLabels", { returnObjects: true }) as Record<string, string>;
  const [searchParams] = useSearchParams();
  const formRef = useRef<HTMLDivElement>(null);
  const formCardRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<"success" | "error" | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  // Step 1
  const [akkoord, setAkkoord] = useState(false);

  // Step 2
  const [dienst, setDienst] = useState(() => (defaultDienst && diensten.includes(defaultDienst) ? defaultDienst : ""));
  const [showAlleDiensten, setShowAlleDiensten] = useState(() => !!defaultDienst && diensten.includes(defaultDienst) && !TOP_DIENSTEN.includes(defaultDienst));

  // Step 3
  const [urgent, setUrgent] = useState<boolean | null>(null);
  const [wiltOfferte, setWiltOfferte] = useState<boolean | null>(null);
  const [regenputGrootte, setRegenputGrootte] = useState("");
  const [regenputAndereMaat, setRegenputAndereMaat] = useState("");
  const [dakgootMetersForm, setDakgootMetersForm] = useState({ v1: "", v2: "", v3: "" });

  // Step 4
  const [klantType, setKlantType] = useState<KlantType | "">("");

  // Step 5: conditionele vragen + gegevens
  const [woningOuder, setWoningOuder] = useState<boolean | null>(null);
  const [werfIsFacturatie, setWerfIsFacturatie] = useState<boolean | null>(true);

  const [fact, setFact] = useState({
    naam: "", voornaam: "", bedrijfsnaam: "", btw_nummer: "", kbo_nummer: "",
    straat: "", huisnummer: "", postcode: "", plaats: defaultPlaats ?? "",
    email: "", facturatie_email: "", telefoon: "",
  });

  const [werf, setWerf] = useState({
    projectnaam: "", contactpersoon: "", straat: "", huisnummer: "",
    postcode: "", plaats: "", telefoon: "",
  });

  const [syndicus, setSyndicus] = useState({
    naam: "", voornaam: "", kantoor: "", straat: "", huisnummer: "",
    postcode: "", plaats: "", telefoon: "", email: "", facturatie_email: "",
    naam_vme: "", kbo_nummer: "",
  });

  // Telefoonnummer: minstens 8 cijfers (gebruiker geeft eigen nummer in)
  const isValidBePhone = (val: string) => {
    const digits = val.replace(/[^\d]/g, "");
    return digits.length >= 8 && digits.length <= 15;
  };
  const handlePhoneChange = (setter: (fn: (p: any) => any) => void) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value.replace(/[^\d+\s()-]/g, "").slice(0, 20);
      setter((p: any) => ({ ...p, [e.target.name]: v }));
    };

  // Step 6
  const [beschrijving, setBeschrijving] = useState("");

  // Step 7
  const [gevondenVia, setGevondenVia] = useState("");
  const [gevondenDetail, setGevondenDetail] = useState("");

  // Lead-bron: komt de bezoeker via de prijscalculator of rechtstreeks?
  const [leadBron, setLeadBron] = useState<string>("rechtstreeks");
  const [leadBronPrijs, setLeadBronPrijs] = useState<string | null>(null);

  // Prefill from URL params (from prijscalculator)
  useEffect(() => {
    const paramDienst = searchParams.get("dienst");
    const paramStraat = searchParams.get("straat");
    const paramHuisnummer = searchParams.get("huisnummer");
    const paramPostcode = searchParams.get("postcode");
    const paramPlaats = searchParams.get("plaats");
    const paramVia = searchParams.get("via");
    const paramPrijs = searchParams.get("prijs");

    if (paramDienst && diensten.includes(paramDienst)) {
      setDienst(paramDienst);
    }
    if (paramStraat || paramHuisnummer || paramPostcode || paramPlaats) {
      setWerf((p) => ({
        ...p,
        straat: paramStraat || p.straat,
        huisnummer: paramHuisnummer || p.huisnummer,
        postcode: paramPostcode || p.postcode,
        plaats: paramPlaats || p.plaats,
      }));
    }
    if (paramVia === "calculator") {
      setLeadBron("calculator");
      if (paramPrijs) setLeadBronPrijs(paramPrijs);
      try {
        sessionStorage.setItem(
          "riory_lead_bron",
          JSON.stringify({ bron: "calculator", prijs: paramPrijs || null }),
        );
      } catch {
        /* ignore */
      }
    } else {
      // Bewaar calculator-herkomst ook als de bezoeker de URL-parameters kwijtraakt
      try {
        const saved = sessionStorage.getItem("riory_lead_bron");
        if (saved) {
          const parsed = JSON.parse(saved) as { bron?: string; prijs?: string | null };
          if (parsed.bron === "calculator") {
            setLeadBron("calculator");
            if (parsed.prijs) setLeadBronPrijs(parsed.prijs);
          }
        }
      } catch {
        /* ignore */
      }
    }
  }, [searchParams]);

  const handleFactChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setFact((p) => ({ ...p, [e.target.name]: e.target.value }));
  const handleWerfChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setWerf((p) => ({ ...p, [e.target.name]: e.target.value }));
  const handleSyndicusChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setSyndicus((p) => ({ ...p, [e.target.name]: e.target.value }));

  const getMissingFields = (): string[] => {
    const missing: string[] = [];
    const req = (cond: boolean, label: string) => { if (cond) missing.push(label); };
    switch (step) {
      case 0:
        req(!dienst, tFields.service ?? "Dienst");
        break;
      case 1:
        req(!akkoord, t("appointmentForm.step1Terms"));
        break;
      case 2:
        if (dienst === "Reinigen van regenput") {
          req(!regenputGrootte, "Grootte van de regenput");
        } else if (dienst === "Dakgootreiniging") {
          const m1 = parseFloat(dakgootMetersForm.v1) || 0;
          const m2 = parseFloat(dakgootMetersForm.v2) || 0;
          const m3 = parseFloat(dakgootMetersForm.v3) || 0;
          req(m1 + m2 + m3 === 0, "Meters dakgoot per verdieping");
        } else {
          req(urgent === null, t("appointmentForm.step2Title"));
        }
        break;
      case 3:
        req(!klantType, t("appointmentForm.step3Title"));
        break;
      case 4: {
        if (klantType === "syndicus") {
          req(woningOuder === null, t("appointmentForm.olderThan10"));
          req(!syndicus.naam_vme, tFields.vmeName);
          req(!syndicus.kbo_nummer, `VME ${tFields.kbo}`);
          req(!fact.straat, `VME ${tFields.street}`);
          req(!fact.huisnummer, `VME ${tFields.houseNumber}`);
          req(!fact.postcode, `VME ${tFields.postcode}`);
          req(!fact.plaats, `VME ${tFields.city}`);
          req(!isValidBePhone(fact.telefoon), `VME ${tFields.phoneContact}`);
          req(!syndicus.naam, `Syndicus ${tFields.name}`);
          req(!syndicus.voornaam, `Syndicus ${tFields.firstName}`);
          req(!syndicus.kantoor, tFields.officeName);
          req(!syndicus.straat, `Syndicus ${tFields.street}`);
          req(!syndicus.huisnummer, `Syndicus ${tFields.houseNumber}`);
          req(!syndicus.postcode, `Syndicus ${tFields.postcode}`);
          req(!syndicus.plaats, `Syndicus ${tFields.city}`);
          req(!isValidBePhone(syndicus.telefoon), `Syndicus ${tFields.phone}`);
          req(!syndicus.email, `Syndicus ${tFields.generalEmail}`);
          req(!syndicus.facturatie_email, tFields.billingEmailLong);
          // Werfadres is voor syndicus altijd verplicht (verschilt van syndicus-kantoor)
          req(!werf.contactpersoon, `Werf ${tFields.contactPerson}`);
          req(!werf.straat, `Werf ${tFields.street}`);
          req(!werf.huisnummer, `Werf ${tFields.houseNumber}`);
          req(!werf.postcode, `Werf ${tFields.postcode}`);
          req(!werf.plaats, `Werf ${tFields.city}`);
          req(!isValidBePhone(werf.telefoon), `Werf ${tFields.phone}`);
        } else if (klantType) {
          if (klantType === "particulier") req(woningOuder === null, t("appointmentForm.olderThan10"));
          req(werfIsFacturatie === null, t("appointmentForm.siteEqualsBilling"));
          req(!fact.naam, tFields.name);
          req(!fact.voornaam, tFields.firstName);
          req(!fact.email, tFields.email);
          req(!isValidBePhone(fact.telefoon), `${tFields.phone}`);
          req(!fact.straat, tFields.street);
          req(!fact.huisnummer, tFields.houseNumber);
          req(!fact.postcode, tFields.postcode);
          req(!fact.plaats, tFields.city);
          if (klantType === "bedrijf" || klantType === "vrij_beroep") {
            req(!fact.bedrijfsnaam, tFields.companyName);
            // Facturatie-e-mail is optioneel: leeg = gewoon e-mailadres (zie factForSubmit)
            if (klantType === "bedrijf") {
              req(!fact.btw_nummer, tFields.vat);
              // KBO wordt afgeleid uit het BTW-nummer als het leeg blijft
              req(!fact.kbo_nummer && !kboFromBtw(fact.btw_nummer), tFields.kbo);
            }
            if (klantType === "vrij_beroep") req(!fact.kbo_nummer, tFields.kbo);
          }
          if (werfIsFacturatie === false) {
            if (klantType === "bedrijf" || klantType === "vrij_beroep") req(!werf.projectnaam, `Werf ${tFields.projectName}`);
            req(!werf.contactpersoon, `Werf ${tFields.contactPerson}`);
            req(!werf.straat, `Werf ${tFields.street}`);
            req(!werf.huisnummer, `Werf ${tFields.houseNumber}`);
            req(!werf.postcode, `Werf ${tFields.postcode}`);
            req(!werf.plaats, `Werf ${tFields.city}`);
            req(!isValidBePhone(werf.telefoon), `Werf ${tFields.phone}`);
          }
        } else {
          missing.push(t("appointmentForm.step3Title"));
        }
        break;
      }
      case 5:
        req(beschrijving.trim().length === 0, t("appointmentForm.step5Title"));
        if (dienst === "Dakgootreiniging" || dienst === "Reinigen van regenput") {
          req(wiltOfferte === null, "Offerte of afspraak");
        }
        break;
      case 6:
        req(!gevondenVia, t("appointmentForm.step6Title"));
        req(!akkoord, t("appointmentForm.step1Terms"));
        if ((gevondenVia === "mond_aan_mond" || gevondenVia === "installateur" || gevondenVia === "andere")) {
          req(!gevondenDetail.trim(), tDetail[gevondenVia] ?? "");
        }
        break;
    }
    return missing;
  };

  const canProceed = (): boolean => getMissingFields().length === 0;

  const scrollToForm = useCallback(() => {
    requestAnimationFrame(() => {
      const target = formCardRef.current ?? formRef.current;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const viewH = window.innerHeight;
      const targetCenter = rect.top + window.scrollY + rect.height / 2;
      const scrollTo = targetCenter - viewH / 2;
      window.scrollTo({ top: Math.max(0, scrollTo), behavior: "smooth" });
    });
  }, []);

  const showMissingToast = (missing: string[]) => {
    toast.error(t("appointmentForm.fillAllRequired", { defaultValue: "Vul alle verplichte velden in" }), {
      description: missing.slice(0, 8).join(" • ") + (missing.length > 8 ? ` • +${missing.length - 8}` : ""),
    });
  };

  const next = () => {
    const missing = getMissingFields();
    if (missing.length > 0) {
      showMissingToast(missing);
      return;
    }
    if (step < TOTAL_STEPS - 1) {
      setStep(step === 0 ? 2 : step + 1);
      scrollToForm();
    }
  };
  const prev = () => {
    if (step > 0) {
      setStep(step === 2 ? 0 : step - 1);
      scrollToForm();
    }
  };

  // Returns the phone only if it contains actual subscriber digits (more than just the dial-code prefix like "+32")
  const cleanPhone = (val?: string | null): string | undefined => {
    if (!val) return undefined;
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    const digits = trimmed.replace(/\D/g, "");
    // Country dial codes are 1-3 digits; require at least 4 extra digits to count as a real number
    if (digits.length <= 3) return undefined;
    return trimmed;
  };

  // Wat we doorsturen: KBO afgeleid uit BTW indien leeg, facturatie-e-mail valt terug op e-mail.
  const factForSubmit = {
    ...fact,
    kbo_nummer: fact.kbo_nummer || (klantType === "bedrijf" ? kboFromBtw(fact.btw_nummer) : ""),
    facturatie_email:
      fact.facturatie_email || (klantType === "bedrijf" || klantType === "vrij_beroep" ? fact.email : ""),
  };

  const handleSubmit = async () => {
    const fact = factForSubmit;
    setSubmitting(true);
    try {
      const extraInfo = dienst === "Reinigen van regenput" && regenputGrootte
        ? `Grootte regenput: ${regenputGrootte === "Andere maat" && regenputAndereMaat ? regenputAndereMaat : regenputGrootte}\n\n`
        : dienst === "Dakgootreiniging" && (dakgootMetersForm.v1 || dakgootMetersForm.v2 || dakgootMetersForm.v3)
        ? `Dakgoot meters — 1 verdiep: ${dakgootMetersForm.v1 || "0"}m, 2 verdiepen: ${dakgootMetersForm.v2 || "0"}m, 3 verdiepen: ${dakgootMetersForm.v3 || "0"}m\n\n`
        : "";
      const fullBeschrijving = extraInfo + (beschrijving || "");

      const appointmentId = crypto.randomUUID();
      // For syndicus, use syndicus email as fact_email (required field)
      const effectiveFactEmail = klantType === "syndicus" ? syndicus.email : fact.email;

      // Werfadres voor mails/CRM: als klant koos "werf = facturatieadres",
      // val terug op de facturatie-velden zodat het Werfadres-blok altijd
      // expliciet in de notificatiemail verschijnt (geen verwarring meer).
      const werfFallbackContact = klantType === "bedrijf" || klantType === "vrij_beroep"
        ? (fact.bedrijfsnaam || `${fact.voornaam || ""} ${fact.naam || ""}`.trim() || undefined)
        : (`${fact.voornaam || ""} ${fact.naam || ""}`.trim() || undefined);
      const werfForEmail = (klantType !== "syndicus" && werfIsFacturatie === true)
        ? {
            straat: fact.straat || undefined,
            huisnummer: fact.huisnummer || undefined,
            postcode: fact.postcode || undefined,
            plaats: fact.plaats || undefined,
            telefoon: cleanPhone(fact.telefoon),
            contactpersoon: werfFallbackContact,
            projectnaam: undefined as string | undefined,
          }
        : {
            straat: werf.straat || undefined,
            huisnummer: werf.huisnummer || undefined,
            postcode: werf.postcode || undefined,
            plaats: werf.plaats || undefined,
            telefoon: cleanPhone(werf.telefoon),
            contactpersoon: werf.contactpersoon || undefined,
            projectnaam: werf.projectnaam || undefined,
          };


      // Stuur attribution-lead ALS EERSTE, vóór Supabase. Als Supabase later
      // faalt, hebben we de lead alsnog in onze pijplijn (geen verloren leads).
      // We houden de belofte bij: onderaan vertelt ze of de aanvraag minstens
      // via dit kanaal is aangekomen.
      const leadPromise = sendLead({
        type: "appointment",
        appointmentId,
        dienst,
        urgent: urgent ?? false,
        klantType,
        naam: fact.naam || undefined,
        voornaam: fact.voornaam || undefined,
        bedrijfsnaam: fact.bedrijfsnaam || undefined,
        email: effectiveFactEmail || undefined,
        telefoon: cleanPhone(fact.telefoon),
        straat: fact.straat || undefined,
        huisnummer: fact.huisnummer || undefined,
        postcode: fact.postcode || undefined,
        plaats: fact.plaats || undefined,
        werfStraat: werfForEmail.straat,
        werfHuisnummer: werfForEmail.huisnummer,
        werfPostcode: werfForEmail.postcode,
        werfPlaats: werfForEmail.plaats,
        werfTelefoon: werfForEmail.telefoon,
        werfContactpersoon: werfForEmail.contactpersoon,
        leadBron,
        leadBronPrijs: leadBronPrijs || undefined,

        syndicusKantoor: klantType === "syndicus" ? (syndicus.kantoor || undefined) : undefined,
        syndicusEmail: klantType === "syndicus" ? (syndicus.email || undefined) : undefined,
        syndicusTelefoon: klantType === "syndicus" ? cleanPhone(syndicus.telefoon) : undefined,
        beschrijving: beschrijving || undefined,
        gevondenVia: gevondenVia || undefined,
        gevondenDetail: gevondenDetail || undefined,
      });

      const dbOk = await writeWithRetry("appointments insert", () =>
        supabase.from("appointments").insert({
        id: appointmentId,
        dienst,
        urgent: urgent ?? false,
        klant_type: klantType,
        woning_ouder_dan_10_jaar: woningOuder,
        werfadres_is_facturatieadres: werfIsFacturatie,
        fact_naam: fact.naam || null,
        fact_voornaam: fact.voornaam || null,
        fact_bedrijfsnaam: fact.bedrijfsnaam || null,
        fact_btw_nummer: fact.btw_nummer || null,
        fact_kbo_nummer: fact.kbo_nummer || null,
        fact_straat: fact.straat || null,
        fact_huisnummer: fact.huisnummer || null,
        fact_postcode: fact.postcode || null,
        fact_plaats: fact.plaats || null,
        fact_email: effectiveFactEmail,
        fact_facturatie_email: fact.facturatie_email || null,
        fact_telefoon: cleanPhone(fact.telefoon) ?? null,
        werf_projectnaam: werf.projectnaam || null,
        werf_contactpersoon: werf.contactpersoon || null,
        werf_straat: werf.straat || null,
        werf_huisnummer: werf.huisnummer || null,
        werf_postcode: werf.postcode || null,
        werf_plaats: werf.plaats || null,
        werf_telefoon: cleanPhone(werf.telefoon) ?? null,
        syndicus_naam: klantType === "syndicus" ? (syndicus.naam || null) : null,
        syndicus_voornaam: klantType === "syndicus" ? (syndicus.voornaam || null) : null,
        syndicus_kantoor: klantType === "syndicus" ? (syndicus.kantoor || null) : null,
        syndicus_straat: klantType === "syndicus" ? (syndicus.straat || null) : null,
        syndicus_huisnummer: klantType === "syndicus" ? (syndicus.huisnummer || null) : null,
        syndicus_postcode: klantType === "syndicus" ? (syndicus.postcode || null) : null,
        syndicus_plaats: klantType === "syndicus" ? (syndicus.plaats || null) : null,
        syndicus_telefoon: klantType === "syndicus" ? (cleanPhone(syndicus.telefoon) ?? null) : null,
        syndicus_email: klantType === "syndicus" ? (syndicus.email || null) : null,
        syndicus_facturatie_email: klantType === "syndicus" ? (syndicus.facturatie_email || null) : null,
        syndicus_naam_vme: klantType === "syndicus" ? (syndicus.naam_vme || null) : null,
        syndicus_kbo_nummer: klantType === "syndicus" ? (syndicus.kbo_nummer || null) : null,
        beschrijving: fullBeschrijving || null,
        gevonden_via: gevondenVia || null,
        gevonden_detail: gevondenDetail || null,
        lead_bron: leadBron,
        lead_bron_prijs: leadBronPrijs || null,
        calculator_session_id: getCalculatorSessionId(false),
        })
      );

      // Notificatiemail wordt ALTIJD verstuurd — ook als de database-insert
      // mislukte. Zo bereikt de aanvraag hoe dan ook het kantoor.
      const klantReplyTo = klantType === "syndicus" ? syndicus.email : fact.email;
      const formEmailData = {
            dienst,
            urgent: urgent ?? false,
            klantType,
            woningOuder: woningOuder ?? false,
            naam: fact.naam || undefined,
            voornaam: fact.voornaam || undefined,
            bedrijfsnaam: fact.bedrijfsnaam || undefined,
            btwNummer: fact.btw_nummer || undefined,
            kboNummer: fact.kbo_nummer || undefined,
            email: fact.email || undefined,
            facturatieEmail: fact.facturatie_email || undefined,
            telefoon: cleanPhone(fact.telefoon),
            straat: fact.straat || undefined,
            huisnummer: fact.huisnummer || undefined,
            postcode: fact.postcode || undefined,
            plaats: fact.plaats || undefined,
            werfStraat: werfForEmail.straat,
            werfHuisnummer: werfForEmail.huisnummer,
            werfPostcode: werfForEmail.postcode,
            werfPlaats: werfForEmail.plaats,
            werfTelefoon: werfForEmail.telefoon,
            werfContactpersoon: werfForEmail.contactpersoon,
            werfProjectnaam: werfForEmail.projectnaam,
            leadBron,
            leadBronPrijs: leadBronPrijs || undefined,

            syndicusNaam: syndicus.naam || undefined,
            syndicusVoornaam: syndicus.voornaam || undefined,
            syndicusKantoor: syndicus.kantoor || undefined,
            syndicusStraat: syndicus.straat || undefined,
            syndicusHuisnummer: syndicus.huisnummer || undefined,
            syndicusPostcode: syndicus.postcode || undefined,
            syndicusPlaats: syndicus.plaats || undefined,
            syndicusTelefoon: cleanPhone(syndicus.telefoon),
            syndicusEmail: syndicus.email || undefined,
            syndicusFacturatieEmail: syndicus.facturatie_email || undefined,
            syndicusNaamVme: syndicus.naam_vme || undefined,
            syndicusKboNummer: syndicus.kbo_nummer || undefined,
            beschrijving: beschrijving || undefined,
            regenputGrootte: dienst === "Reinigen van regenput"
              ? (regenputGrootte === "Andere maat" && regenputAndereMaat ? regenputAndereMaat : regenputGrootte) || undefined
              : undefined,
            dakgootMeters: dienst === "Dakgootreiniging"
              ? {
                  v1: dakgootMetersForm.v1 || "0",
                  v2: dakgootMetersForm.v2 || "0",
                  v3: dakgootMetersForm.v3 || "0",
                }
              : undefined,
            wiltOfferte: (dienst === "Dakgootreiniging" || dienst === "Reinigen van regenput")
              ? (wiltOfferte === true ? "offerte" : wiltOfferte === false ? "afspraak" : undefined)
              : undefined,
            gevondenVia: gevondenVia || undefined,
            gevondenDetail: gevondenDetail || undefined,
      };

      const notifyOk = supabase.functions.invoke("send-transactional-email", {
        body: {
          templateName: "appointment-notification",
          recipientEmail: "afspraak@riory.be",
          replyToEmail: klantReplyTo || undefined,
          idempotencyKey: `appointment-${appointmentId}`,
          templateData: formEmailData,
        },
      })
        .then(({ error }) => {
          if (error) console.error("Email notification failed:", error);
          return !error;
        })
        .catch((err) => {
          console.error("Email notification failed:", err);
          return false;
        });

      // Send confirmation email to customer
      if (effectiveFactEmail) {
        const customerVoornaam = klantType === "syndicus" ? syndicus.voornaam : fact.voornaam;
        supabase.functions.invoke("send-transactional-email", {
          body: {
            templateName: "afspraak-confirmation",
            recipientEmail: effectiveFactEmail,
            idempotencyKey: `afspraak-confirm-${appointmentId}`,
            templateData: {
              ...formEmailData,
              voornaam: customerVoornaam || undefined,
            },
          },
        }).catch((err) => console.error("Customer confirmation email failed:", err));
      }

      // Send to Simpla CRM (fire-and-forget; failures are queued for retry)
      supabase.functions.invoke("send-to-simpla", {
        body: {
          appointmentId,
          payload: {
            land: "België",
            dienst,
            urgent: urgent ?? false,
            klantType,
            woningOuder: woningOuder ?? false,

            naam: fact.naam || undefined,
            voornaam: fact.voornaam || undefined,
            bedrijfsnaam: fact.bedrijfsnaam || undefined,
            btwNummer: fact.btw_nummer || undefined,
            kboNummer: fact.kbo_nummer || undefined,
            ondernemingsnummer: fact.kbo_nummer || syndicus.kbo_nummer || undefined,
            email: effectiveFactEmail,
            facturatieEmail: fact.facturatie_email || undefined,
            telefoon: cleanPhone(fact.telefoon),
            straat: fact.straat || undefined,
            huisnummer: fact.huisnummer || undefined,
            postcode: fact.postcode || undefined,
            plaats: fact.plaats || undefined,
            werfStraat: werfForEmail.straat,
            werfHuisnummer: werfForEmail.huisnummer,
            werfPostcode: werfForEmail.postcode,
            werfPlaats: werfForEmail.plaats,
            werfTelefoon: werfForEmail.telefoon,
            werfContactpersoon: werfForEmail.contactpersoon,
            werfProjectnaam: werfForEmail.projectnaam,
            leadBron,
            leadBronPrijs: leadBronPrijs || undefined,

            syndicusNaam: syndicus.naam || undefined,
            syndicusVoornaam: syndicus.voornaam || undefined,
            syndicusKantoor: syndicus.kantoor || undefined,
            syndicusStraat: syndicus.straat || undefined,
            syndicusHuisnummer: syndicus.huisnummer || undefined,
            syndicusPostcode: syndicus.postcode || undefined,
            syndicusPlaats: syndicus.plaats || undefined,
            syndicusTelefoon: cleanPhone(syndicus.telefoon),
            syndicusEmail: syndicus.email || undefined,
            syndicusFacturatieEmail: syndicus.facturatie_email || undefined,
            syndicusNaamVme: syndicus.naam_vme || undefined,
            syndicusKboNummer: syndicus.kbo_nummer || undefined,
            beschrijving: beschrijving || undefined,
            gevondenVia: gevondenVia || undefined,
            gevondenDetail: gevondenDetail || undefined,
          },
        },
      }).catch((err) => console.error("Simpla send failed (queued for retry):", err));

      // sendLead is al bovenaan handleSubmit aangeroepen (vóór Supabase),
      // zodat een mislukte DB-write geen verloren lead oplevert.
      //
      // De aanvraag is geslaagd zodra ze via minstens één kanaal is
      // aangekomen: database, lead-pijplijn of notificatiemail. Enkel als
      // álles faalt tonen we de foutmelding.
      const delivered =
        dbOk || (await withTimeout(leadPromise, 8000, false)) || (await notifyOk);
      if (!delivered) {
        throw new Error("Aanvraag kon via geen enkel kanaal worden verstuurd");
      }
      if (!dbOk) {
        console.warn(
          `Afspraak ${appointmentId} niet in database opgeslagen; wel doorgestuurd via lead/e-mail.`,
        );
      }

      setSubmitResult("success");
      // Reset
      setStep(0);
      setAkkoord(false);
      setDienst("");
      setUrgent(null);
      setWiltOfferte(null);
      setRegenputGrootte("");
      setRegenputAndereMaat("");
      setDakgootMetersForm({ v1: "", v2: "", v3: "" });
      setKlantType("");
      setWoningOuder(null);
      setWerfIsFacturatie(true);
      setFact({ naam: "", voornaam: "", bedrijfsnaam: "", btw_nummer: "", kbo_nummer: "", straat: "", huisnummer: "", postcode: "", plaats: "", email: "", facturatie_email: "", telefoon: "" });
      setWerf({ projectnaam: "", contactpersoon: "", straat: "", huisnummer: "", postcode: "", plaats: "", telefoon: "" });
      setSyndicus({ naam: "", voornaam: "", kantoor: "", straat: "", huisnummer: "", postcode: "", plaats: "", telefoon: "", email: "", facturatie_email: "", naam_vme: "", kbo_nummer: "" });
      setBeschrijving("");
      setGevondenVia("");
      setGevondenDetail("");
    } catch (err) {
      console.error("Error submitting appointment:", err);
      setRetryCount((c) => c + 1);
      setSubmitResult("error");
    } finally {
      setSubmitting(false);
    }
  };


  const renderStep = () => {
    switch (step) {
      // STEP 0: Dienst kiezen
      case 0:
        return (
          <div className="space-y-4">
            <div className="text-center mb-2">
              <h3 className="text-lg font-heading font-bold text-foreground">{t("appointmentForm.step0Title")}</h3>
              <p className="text-sm text-muted-foreground mt-1">{t("appointmentForm.step0Sub")}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {diensten
                .map((d, i) => ({ d, i }))
                .filter(({ d }) => showAlleDiensten || TOP_DIENSTEN.includes(d))
                .sort((a, b) => {
                  const ia = TOP_DIENSTEN.indexOf(a.d), ib = TOP_DIENSTEN.indexOf(b.d);
                  return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.i - b.i;
                })
                .map(({ d, i }) => (
                  <OptionCard
                    key={d}
                    selected={dienst === d}
                    onClick={() => {
                      setDienst(d);
                      // Eén tik = meteen door naar de volgende stap
                      window.setTimeout(() => { setStep(2); scrollToForm(); }, 180);
                    }}
                    icon={DIENST_ICONS[d] ?? <FileText className="w-4 h-4" />}
                    label={tDiensten[i] ?? d}
                  />
                ))}
            </div>
            {!showAlleDiensten && (
              <button
                type="button"
                onClick={() => setShowAlleDiensten(true)}
                className="w-full p-3 rounded-lg border-2 border-dashed border-border text-sm font-heading font-semibold text-foreground hover:border-primary/40 hover:bg-muted/50 transition-colors inline-flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4 text-primary" /> Andere dienst
              </button>
            )}
          </div>
        );

      // STEP 1: Akkoord
      case 1:
        return (
          <div className="space-y-6">
            <div className="text-center">
              <FileText className="w-12 h-12 text-primary mx-auto mb-3" />
              <h3 className="text-lg font-heading font-bold text-foreground">{t("appointmentForm.step1Title")}</h3>
              <p className="text-sm text-muted-foreground mt-2">
                {t("appointmentForm.step1Sub")}
              </p>
            </div>
            <label className="flex items-start gap-3 p-4 rounded-lg border border-border cursor-pointer hover:bg-muted/50 transition-colors">
              <input
                type="checkbox"
                checked={akkoord}
                onChange={(e) => setAkkoord(e.target.checked)}
                className="mt-1 w-5 h-5 rounded border-border text-primary focus:ring-primary"
              />
              <span className="text-sm text-foreground font-body">
                {t("appointmentForm.step1Agree")} <a href="/algemene-voorwaarden" target="_blank" className="text-primary underline font-semibold">{t("appointmentForm.step1Terms")}</a>.
              </span>
            </label>
          </div>
        );

      // STEP 2: Dienst-specifieke vragen of Urgentie
      case 2:
        // REGENPUT: grootte kiezen
        if (dienst === "Reinigen van regenput") {
          const regenputOpties = [
            "Tot 5.000 L",
            "7.500 L",
            "10.000 L",
            "15.000 L",
            "20.000 L",
            "Ik weet het niet",
            "Andere maat",
          ];
          return (
            <div className="space-y-4">
              <div className="text-center mb-2">
                <FileText className="w-12 h-12 text-primary mx-auto mb-3" />
                <h3 className="text-lg font-heading font-bold text-foreground">
                  Hoe groot is uw regenput?
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Dit helpt ons een correcte prijs te berekenen.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-lg mx-auto">
                {regenputOpties.map((opt) => (
                  <OptionCard
                    key={opt}
                    selected={regenputGrootte === opt}
                    onClick={() => setRegenputGrootte(opt)}
                    icon={<Check className="w-4 h-4" />}
                    label={opt}
                  />
                ))}
              </div>
              {regenputGrootte === "Andere maat" && (
                <div className="max-w-lg mx-auto mt-2">
                  <input
                    type="text"
                    placeholder="Vul de maat in (bv. 25.000 L)"
                    value={regenputAndereMaat}
                    onChange={(e) => setRegenputAndereMaat(e.target.value)}
                    className="w-full h-12 px-4 rounded-lg border border-primary bg-background text-sm focus:ring-2 focus:ring-primary outline-none"
                  />
                </div>
              )}
            </div>
          );
        }

        // DAKGOOT: meters per verdieping
        if (dienst === "Dakgootreiniging") {
          return (
            <div className="space-y-4">
              <div className="text-center mb-2">
                <FileText className="w-12 h-12 text-primary mx-auto mb-3" />
                <h3 className="text-lg font-heading font-bold text-foreground">
                  Geschatte meters per verdieping
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Geldig tot 3 verdiepen of 10 meter hoogte. Minimum 10m te reinigen.
                </p>
              </div>
              <div className="grid gap-3 max-w-sm mx-auto">
                {[
                  { key: "v1", label: "1 verdiep" },
                  { key: "v2", label: "2 verdiepen" },
                  { key: "v3", label: "3 verdiepen" },
                ].map(({ key, label }) => (
                  <div key={key} className="flex items-center gap-3">
                    <label className="w-28 text-sm font-medium text-foreground">{label}</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="meter"
                      value={dakgootMetersForm[key as "v1" | "v2" | "v3"]}
                      onChange={(e) => setDakgootMetersForm((p) => ({ ...p, [key]: e.target.value }))}
                      className="w-24 h-10 px-3 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-primary outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        }

        // ALLE ANDERE DIENSTEN: urgentievraag
        return (
          <div className="space-y-4">
            <div className="text-center mb-2">
              <AlertTriangle className="w-12 h-12 text-[hsl(var(--urgent))] mx-auto mb-3" />
              <h3 className="text-lg font-heading font-bold text-foreground">{t("appointmentForm.step2Title")}</h3>
              <p className="text-sm text-muted-foreground mt-1">{t("appointmentForm.step2Sub")}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto">
              <PriorityCard
                selected={urgent === true}
                onClick={() => setUrgent(true)}
                badge={t("appointmentForm.priorityBadge")}
                label={t("appointmentForm.yesUrgent")}
                description={t("appointmentForm.yesUrgentSub")}
              />
              <OptionCard
                selected={urgent === false}
                onClick={() => setUrgent(false)}
                icon={<Check className="w-4 h-4" />}
                label={t("appointmentForm.no")}
                description={t("appointmentForm.noSub")}
              />
            </div>
            {urgent === true && (
              <div className="max-w-md mx-auto rounded-lg border border-primary/40 bg-primary/5 p-4 text-sm">
                <p className="font-heading font-bold text-foreground flex items-center gap-2">
                  <Zap className="w-4 h-4 text-primary" /> {t("appointmentForm.priorityTitle")}
                </p>
                <ul className="mt-2 space-y-1 text-muted-foreground">
                  <li className="flex gap-2"><Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />{t("appointmentForm.priorityPoint1")}</li>
                  <li className="flex gap-2"><Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />{t("appointmentForm.priorityPoint2")}</li>
                  <li className="flex gap-2"><Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />{t("appointmentForm.priorityPoint3")}</li>
                </ul>
              </div>
            )}
          </div>
        );

      // STEP 3: Klanttype
      case 3:
        return (
          <div className="space-y-4">
            <div className="text-center mb-2">
              <h3 className="text-lg font-heading font-bold text-foreground">{t("appointmentForm.step3Title")}</h3>
              <p className="text-sm text-muted-foreground mt-1">{t("appointmentForm.step3Sub")}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg mx-auto">
              <OptionCard selected={klantType === "particulier"} onClick={() => setKlantType("particulier")} icon={<Home className="w-4 h-4" />} label={t("appointmentForm.particulier")} />
              <OptionCard selected={klantType === "bedrijf"} onClick={() => setKlantType("bedrijf")} icon={<Building2 className="w-4 h-4" />} label={t("appointmentForm.bedrijf")} />
              <OptionCard selected={klantType === "vrij_beroep"} onClick={() => setKlantType("vrij_beroep")} icon={<Briefcase className="w-4 h-4" />} label={t("appointmentForm.vrijBeroep")} />
              <OptionCard selected={klantType === "syndicus"} onClick={() => setKlantType("syndicus")} icon={<Users className="w-4 h-4" />} label={t("appointmentForm.syndicus")} />
            </div>
          </div>
        );

      // STEP 4: Gegevens
      case 4:
        return (
          <div className="space-y-6">
            <div className="text-center mb-2">
              <h3 className="text-lg font-heading font-bold text-foreground">{t("appointmentForm.step4Title")}</h3>
            </div>

            {/* Conditionele vraag: woning ouder dan 10 jaar */}
            {(klantType === "particulier" || klantType === "syndicus") && (
              <div className="space-y-2">
                <label className="block text-xs font-heading font-semibold uppercase tracking-wider text-foreground">
                  {t("appointmentForm.olderThan10")} <span className="text-primary">*</span> <span className="text-muted-foreground font-normal normal-case">{t("appointmentForm.vat6")}</span>
                </label>
                <div className="flex gap-3">
                  <button type="button" onClick={() => setWoningOuder(true)} className={`px-6 py-2 rounded-lg border-2 text-sm font-semibold transition-all ${woningOuder === true ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground hover:border-primary/40"}`}>{t("appointmentForm.yes")}</button>
                  <button type="button" onClick={() => setWoningOuder(false)} className={`px-6 py-2 rounded-lg border-2 text-sm font-semibold transition-all ${woningOuder === false ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground hover:border-primary/40"}`}>{t("appointmentForm.no")}</button>
                </div>
              </div>
            )}

            {/* Werfadres = facturatieadres (niet voor syndicus) */}
            {klantType !== "syndicus" && (
              <div className="space-y-2">
                <label className="block text-xs font-heading font-semibold uppercase tracking-wider text-foreground">
                  {t("appointmentForm.siteEqualsBilling")} <span className="text-primary">*</span>
                </label>
                <div className="flex gap-3">
                  <button type="button" onClick={() => setWerfIsFacturatie(true)} className={`px-6 py-2 rounded-lg border-2 text-sm font-semibold transition-all ${werfIsFacturatie === true ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground hover:border-primary/40"}`}>{t("appointmentForm.yes")}</button>
                  <button type="button" onClick={() => setWerfIsFacturatie(false)} className={`px-6 py-2 rounded-lg border-2 text-sm font-semibold transition-all ${werfIsFacturatie === false ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground hover:border-primary/40"}`}>{t("appointmentForm.no")}</button>
                </div>
              </div>
            )}

            {/* Facturatiegegevens (niet-syndicus) */}
            {klantType !== "syndicus" && (
              <div>
                <h4 className="text-sm font-heading font-bold uppercase tracking-wider text-foreground mb-3 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" /> {t("appointmentForm.billingDetails")}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <InputField label={tFields.name} required name="naam" value={fact.naam} onChange={handleFactChange} icon={<User className="w-4 h-4" />} placeholder={tPh.name} maxLength={100} />
                  <InputField label={tFields.firstName} required name="voornaam" value={fact.voornaam} onChange={handleFactChange} icon={<User className="w-4 h-4" />} placeholder={tPh.firstName} maxLength={100} />

                  {(klantType === "bedrijf" || klantType === "vrij_beroep") && (
                    <>
                      <InputField label={tFields.companyName} required name="bedrijfsnaam" value={fact.bedrijfsnaam} onChange={handleFactChange} icon={<Building2 className="w-4 h-4" />} placeholder={tPh.companyName} maxLength={200} />
                      {klantType === "bedrijf" && (
                        <>
                          <InputField label={tFields.vat} required name="btw_nummer" value={fact.btw_nummer} onChange={handleFactChange} placeholder="BE0xxx.xxx.xxx" maxLength={20} />
                          <InputField label={`${tFields.kbo} (optioneel)`} name="kbo_nummer" value={fact.kbo_nummer} onChange={handleFactChange} placeholder={kboFromBtw(fact.btw_nummer) || "0xxx.xxx.xxx"} maxLength={20} />
                        </>
                      )}
                      {klantType === "vrij_beroep" && (
                        <InputField label={tFields.kbo} required name="kbo_nummer" value={fact.kbo_nummer} onChange={handleFactChange} placeholder="0xxx.xxx.xxx" maxLength={20} />
                      )}
                    </>
                  )}

                  <InputField label={tFields.street} required name="straat" value={fact.straat} onChange={handleFactChange} icon={<MapPin className="w-4 h-4" />} placeholder={tPh.street} maxLength={200} />
                  <InputField label={tFields.houseNumber} required name="huisnummer" value={fact.huisnummer} onChange={handleFactChange} placeholder={tPh.houseNumber} maxLength={10} />
                  <InputField label={tFields.postcode} required name="postcode" value={fact.postcode} onChange={handleFactChange} placeholder={tPh.postcode} maxLength={10} />
                  <InputField label={tFields.city} required name="plaats" value={fact.plaats} onChange={handleFactChange} placeholder={tPh.city} maxLength={100} />
                  <InputField label={tFields.email} required name="email" value={fact.email} onChange={handleFactChange} icon={<Mail className="w-4 h-4" />} placeholder={tPh.email} type="email" maxLength={255} />
                  {(klantType === "bedrijf" || klantType === "vrij_beroep") && (
                    <InputField label={`${tFields.billingEmail} (optioneel)`} name="facturatie_email" value={fact.facturatie_email} onChange={handleFactChange} icon={<Mail className="w-4 h-4" />} placeholder={tPh.billingEmail} type="email" maxLength={255} />
                  )}
                  <InputField label={tFields.phone} required name="telefoon" value={fact.telefoon} onChange={handlePhoneChange(setFact)} icon={<Phone className="w-4 h-4" />} placeholder="bv. 0472 50 28 14" type="tel" maxLength={20} />
                </div>
              </div>
            )}

            {/* Werfadres indien anders (particulier/bedrijf met toggle, of altijd voor syndicus) */}
            {((klantType !== "syndicus" && werfIsFacturatie === false) || klantType === "syndicus") && (
              <div>
                <h4 className="text-sm font-heading font-bold uppercase tracking-wider text-foreground mb-3 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-primary" /> {t("appointmentForm.siteAddress")}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(klantType === "bedrijf" || klantType === "vrij_beroep") && (
                    <InputField label={tFields.projectName} required name="projectnaam" value={werf.projectnaam} onChange={handleWerfChange} placeholder={tPh.projectName} maxLength={200} />
                  )}
                  <InputField label={tFields.contactPerson} required name="contactpersoon" value={werf.contactpersoon} onChange={handleWerfChange} icon={<User className="w-4 h-4" />} placeholder={tPh.contactPerson} maxLength={100} />
                  <InputField label={tFields.street} required name="straat" value={werf.straat} onChange={handleWerfChange} icon={<MapPin className="w-4 h-4" />} placeholder={tPh.street} maxLength={200} />
                  <InputField label={tFields.houseNumber} required name="huisnummer" value={werf.huisnummer} onChange={handleWerfChange} placeholder={tPh.houseNumber} maxLength={10} />
                  <InputField label={tFields.postcode} required name="postcode" value={werf.postcode} onChange={handleWerfChange} placeholder={tPh.postcode} maxLength={10} />
                  <InputField label={tFields.city} required name="plaats" value={werf.plaats} onChange={handleWerfChange} placeholder={tPh.city} maxLength={100} />
                  <InputField label={tFields.phone} required name="telefoon" value={werf.telefoon} onChange={handlePhoneChange(setWerf)} icon={<Phone className="w-4 h-4" />} placeholder="bv. 0472 50 28 14" type="tel" maxLength={20} />
                </div>
              </div>
            )}

            {/* Syndicus: Facturatiegegevens (VME info) */}
            {klantType === "syndicus" && (
              <div>
                <h4 className="text-sm font-heading font-bold uppercase tracking-wider text-foreground mb-3 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" /> {t("appointmentForm.billingDetails")}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <InputField label={tFields.vmeName} required name="naam_vme" value={syndicus.naam_vme} onChange={handleSyndicusChange} placeholder={tPh.vmeName} maxLength={200} />
                  <InputField label={tFields.kbo} required name="kbo_nummer" value={syndicus.kbo_nummer} onChange={handleSyndicusChange} placeholder="0xxx.xxx.xxx" maxLength={20} />
                  <InputField label={tFields.street} required name="straat" value={fact.straat} onChange={handleFactChange} icon={<MapPin className="w-4 h-4" />} placeholder={tPh.street} maxLength={200} />
                  <InputField label={tFields.houseNumber} required name="huisnummer" value={fact.huisnummer} onChange={handleFactChange} placeholder={tPh.houseNumber} maxLength={10} />
                  <InputField label={tFields.postcode} required name="postcode" value={fact.postcode} onChange={handleFactChange} placeholder={tPh.postcode} maxLength={10} />
                  <InputField label={tFields.city} required name="plaats" value={fact.plaats} onChange={handleFactChange} placeholder={tPh.city} maxLength={100} />
                  <InputField label={tFields.phoneContact} required name="telefoon" value={fact.telefoon} onChange={handlePhoneChange(setFact)} icon={<Phone className="w-4 h-4" />} placeholder="bv. 0472 50 28 14" type="tel" maxLength={20} />
                </div>
              </div>
            )}

            {/* Syndicus: Gegevens Syndicus */}
            {klantType === "syndicus" && (
              <div>
                <h4 className="text-sm font-heading font-bold uppercase tracking-wider text-foreground mb-3 flex items-center gap-2">
                  <Users className="w-4 h-4 text-primary" /> {t("appointmentForm.syndicusDetails")}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <InputField label={tFields.name} required name="naam" value={syndicus.naam} onChange={handleSyndicusChange} icon={<User className="w-4 h-4" />} placeholder={tPh.syndicusName} maxLength={100} />
                  <InputField label={tFields.firstName} required name="voornaam" value={syndicus.voornaam} onChange={handleSyndicusChange} icon={<User className="w-4 h-4" />} placeholder={tPh.firstName} maxLength={100} />
                  <InputField label={tFields.officeName} required name="kantoor" value={syndicus.kantoor} onChange={handleSyndicusChange} icon={<Building2 className="w-4 h-4" />} placeholder={tPh.officeName} maxLength={200} />
                  <InputField label={tFields.street} required name="straat" value={syndicus.straat} onChange={handleSyndicusChange} icon={<MapPin className="w-4 h-4" />} placeholder={tPh.street} maxLength={200} />
                  <InputField label={tFields.houseNumber} required name="huisnummer" value={syndicus.huisnummer} onChange={handleSyndicusChange} placeholder={tPh.houseNumber} maxLength={10} />
                  <InputField label={tFields.postcode} required name="postcode" value={syndicus.postcode} onChange={handleSyndicusChange} placeholder={tPh.postcode} maxLength={10} />
                  <InputField label={tFields.city} required name="plaats" value={syndicus.plaats} onChange={handleSyndicusChange} placeholder={tPh.city} maxLength={100} />
                  <InputField label={tFields.phone} required name="telefoon" value={syndicus.telefoon} onChange={handlePhoneChange(setSyndicus)} icon={<Phone className="w-4 h-4" />} placeholder="bv. 0472 50 28 14" type="tel" maxLength={20} />
                  <InputField label={tFields.generalEmail} required name="email" value={syndicus.email} onChange={handleSyndicusChange} icon={<Mail className="w-4 h-4" />} placeholder={tPh.syndicusEmail} type="email" maxLength={255} />
                  <InputField label={tFields.billingEmailLong} required name="facturatie_email" value={syndicus.facturatie_email} onChange={handleSyndicusChange} icon={<Mail className="w-4 h-4" />} placeholder={tPh.syndicusBillingEmail} type="email" maxLength={255} />
                </div>
              </div>
            )}
          </div>
        );

      // STEP 5: Omschrijving
      case 5:
        return (
          <div className="space-y-4">
            <div className="text-center mb-2">
              <h3 className="text-lg font-heading font-bold text-foreground">{t("appointmentForm.step5Title")} <span className="text-primary">*</span></h3>
              <p className="text-sm text-muted-foreground mt-1">{t("appointmentForm.step5Sub")}</p>
            </div>
            <textarea
              value={beschrijving}
              onChange={(e) => setBeschrijving(e.target.value)}
              rows={5}
              placeholder={t("appointmentForm.step5Placeholder")}
              maxLength={2000}
              className="w-full px-4 py-3 rounded-lg bg-background border border-border text-foreground font-body text-sm focus:ring-2 focus:ring-primary focus:border-primary outline-none resize-none transition-shadow"
            />
            {(dienst === "Dakgootreiniging" || dienst === "Reinigen van regenput") && (
              <div className="pt-4 space-y-3">
                <h4 className="text-sm font-heading font-bold uppercase tracking-wider text-foreground text-center">
                  Wat wenst u? <span className="text-primary">*</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg mx-auto">
                  <OptionCard
                    selected={wiltOfferte === true}
                    onClick={() => setWiltOfferte(true)}
                    icon={<FileText className="w-4 h-4" />}
                    label="Ik wil eerst een offerte ontvangen"
                  />
                  <OptionCard
                    selected={wiltOfferte === false}
                    onClick={() => setWiltOfferte(false)}
                    icon={<Check className="w-4 h-4" />}
                    label="Afspraak maken"
                  />
                </div>
              </div>
            )}
          </div>
        );

      // STEP 6: Hoe gevonden + verzenden
      case 6:
        return (
          <div className="space-y-4">
            <div className="text-center mb-2">
              <h3 className="text-lg font-heading font-bold text-foreground">{t("appointmentForm.step6Title")} <span className="text-primary">*</span></h3>
              <p className="text-sm text-muted-foreground mt-1">{t("appointmentForm.step6Sub")}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {gevondenOpties.map((opt) => (
                <OptionCard
                  key={opt.value}
                  selected={gevondenVia === opt.value}
                  onClick={() => setGevondenVia(opt.value)}
                  icon={<Check className="w-4 h-4" />}
                  label={tGevondenLabels[opt.value] ?? opt.label}
                />
              ))}
            </div>
            {(gevondenVia === "mond_aan_mond" || gevondenVia === "installateur" || gevondenVia === "andere") && (
              <InputField
                label={tDetail[gevondenVia] ?? ""}
                name="gevondenDetail"
                value={gevondenDetail}
                onChange={(e) => setGevondenDetail(e.target.value)}
                placeholder={t("appointmentForm.fillIn")}
                maxLength={200}
              />
            )}
            <label className="flex items-start gap-3 p-3 rounded-lg border border-border cursor-pointer hover:bg-muted/50 transition-colors">
              <input
                type="checkbox"
                checked={akkoord}
                onChange={(e) => setAkkoord(e.target.checked)}
                className="mt-0.5 w-5 h-5 rounded border-border text-primary focus:ring-primary"
              />
              <span className="text-sm text-foreground font-body">
                {t("appointmentForm.step1Agree")} <a href="/algemene-voorwaarden" target="_blank" className="text-primary underline font-semibold">{t("appointmentForm.step1Terms")}</a>.
              </span>
            </label>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <section id="offerte" className="section-padding bg-charcoal scroll-mt-8" ref={formRef}>
      <div className="section-container px-2 sm:px-6 md:px-8">
        <InViewBlock className="text-center mb-10 px-4 sm:px-0">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-heading font-bold uppercase text-primary-foreground mb-3">
            {t("appointmentForm.sectionTitle")}
          </h2>
          <div className="w-16 h-1 bg-primary mx-auto mb-4" />
          <p className="text-sm sm:text-base text-primary-foreground/70 font-body max-w-lg mx-auto mb-5">
            {t("appointmentForm.intro")}
          </p>
          <a
            href="tel:+32472502814"
            data-track-cta="appointment_form_urgent_tel"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[hsl(var(--urgent))] text-[hsl(var(--urgent-foreground))] font-heading font-bold text-sm uppercase tracking-wider shadow-[0_0_20px_hsl(var(--urgent)/0.6),0_0_40px_hsl(var(--urgent)/0.3)] hover:shadow-[0_0_30px_hsl(var(--urgent)/0.8),0_0_60px_hsl(var(--urgent)/0.4)] transition-shadow animate-pulse"
          >
            <AlertTriangle className="w-4 h-4" />
            {t("appointmentForm.urgentCta")}
          </a>
        </InViewBlock>

        <div ref={formCardRef}>
        <InViewBlock delay={150} className="bg-background rounded-2xl p-3.5 sm:p-8 md:p-10 border-2 sm:border-4 border-primary max-w-3xl mx-auto shadow-[0_0_60px_hsl(var(--primary)/0.45),0_25px_80px_-10px_hsl(var(--primary)/0.4)] ring-4 ring-primary/20">
          {/* Vaste (zakelijke) klanten: sneller via het Klantportaal */}
          <a
            href="/klantportaal"
            data-track-cta="appointment_form_klantportaal"
            className="mb-4 flex items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs sm:text-sm font-body text-foreground hover:bg-muted transition-colors"
          >
            <span>Vaste klant? Plan sneller via het <strong>Klantportaal</strong></span>
            <ChevronRight className="w-4 h-4 shrink-0 text-primary" />
          </a>
          {/* Stepper - compact on mobile */}
          <div className="mb-6 sm:mb-8">
            {/* Mobile: progress bar + label */}
            <div className="sm:hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-heading font-semibold uppercase tracking-wider text-primary">
                  {t("appointmentForm.stepPrefix")} {VISIBLE_STEPS.indexOf(step) + 1}/{VISIBLE_TOTAL}: {stepLabels[step]}
                </span>
              </div>
              <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-300"
                  style={{ width: `${((VISIBLE_STEPS.indexOf(step) + 1) / VISIBLE_TOTAL) * 100}%` }}
                />
              </div>
            </div>

            {/* Desktop: full stepper */}
            <div className="hidden sm:flex items-center justify-between overflow-x-auto pb-2">
              {VISIBLE_STEPS.map((i, pos) => ({ i, pos, label: stepLabels[i] })).map(({ i, pos, label }) => (
                <div key={i} className="flex items-center flex-shrink-0">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                        i < step
                          ? "bg-primary text-primary-foreground"
                          : i === step
                          ? "bg-primary text-primary-foreground ring-4 ring-primary/20"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {i < step ? <Check className="w-4 h-4" /> : pos + 1}
                    </div>
                    <span className={`text-[10px] mt-1 font-heading font-semibold uppercase tracking-wider whitespace-nowrap ${
                      i <= step ? "text-primary" : "text-muted-foreground"
                    }`}>
                      {label}
                    </span>
                  </div>
                  {pos < VISIBLE_TOTAL - 1 && (
                    <div className={`w-10 h-0.5 mx-1 ${i < step ? "bg-primary" : "bg-border"}`} />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Step content */}
          <div className="min-h-[280px]">
            {renderStep()}
          </div>

          {/* Navigation */}
          <div className="flex justify-between mt-6 sm:mt-8 pt-4 sm:pt-6 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={prev}
              disabled={step === 0}
              className="gap-1 sm:gap-2 text-xs sm:text-sm px-3 sm:px-4"
            >
              <ChevronLeft className="w-4 h-4" />
              {t("appointmentForm.previous")}
            </Button>

            {step < TOTAL_STEPS - 1 ? (
              <Button
                type="button"
                variant="cta"
                onClick={next}
                className="gap-1 sm:gap-2 text-xs sm:text-sm px-3 sm:px-4"
              >
                {t("appointmentForm.nextStep")}
                <ChevronRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button
                type="button"
                variant="cta"
                onClick={() => {
                  const missing = getMissingFields();
                  if (missing.length > 0) { showMissingToast(missing); return; }
                  handleSubmit();
                }}
                disabled={submitting}
                className="gap-1 sm:gap-2 text-xs sm:text-sm px-3 sm:px-4"
              >
                <Send className="w-4 h-4" />
                {submitting ? t("appointmentForm.submitting") : t("appointmentForm.submitCta")}
              </Button>
            )}
          </div>
        </InViewBlock>
        </div>
      </div>
      <SubmitResultOverlay
        status={submitResult}
        retryCount={retryCount}
        onClose={() => setSubmitResult(null)}
        onRetry={() => setSubmitResult(null)}
        onStartOver={() => {
          setRetryCount(0);
          setStep(0);
          setAkkoord(false);
          setDienst("");
          setUrgent(null);
          setKlantType("");
          setWoningOuder(null);
          setWerfIsFacturatie(true);
          setFact({ naam: "", voornaam: "", bedrijfsnaam: "", btw_nummer: "", kbo_nummer: "", straat: "", huisnummer: "", postcode: "", plaats: "", email: "", facturatie_email: "", telefoon: "" });
          setWerf({ projectnaam: "", contactpersoon: "", straat: "", huisnummer: "", postcode: "", plaats: "", telefoon: "" });
          setSyndicus({ naam: "", voornaam: "", kantoor: "", straat: "", huisnummer: "", postcode: "", plaats: "", telefoon: "", email: "", facturatie_email: "", naam_vme: "", kbo_nummer: "" });
          setBeschrijving("");
          setGevondenVia("");
          setGevondenDetail("");
        }}
        successTitle={t("appointmentForm.successTitle")}
        successMessage={t("appointmentForm.successMessage")}
        successNotice={SHOW_BILLING_NOTICE ? t("appointmentForm.billingNotice") : undefined}
        errorTitle={t("appointmentForm.errorTitle")}
        errorMessage={t("appointmentForm.errorMessage")}
      />
    </section>
  );
};

export default AppointmentForm;
