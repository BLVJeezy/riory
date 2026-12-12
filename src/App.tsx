import { useEffect, type ComponentType, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider } from "@/hooks/useAuth";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { Analytics } from "@vercel/analytics/react";
import { captureAttribution, trackPhoneClick, trackCtaClick, GA_MEASUREMENT_ID } from "@/lib/attribution";

import Index from "./pages/Index.tsx";
import Test from "./pages/Test.tsx";
import GenkTest from "./pages/GenkTest.tsx";
import Diensten from "./pages/Diensten.tsx";
import DienstDetail from "./pages/DienstDetail.tsx";
import Artikels from "./pages/Artikels.tsx";
import ArtikelDetail from "./pages/ArtikelDetail.tsx";
import ReferentieDetail from "./pages/ReferentieDetail.tsx";
import DataProtection from "./pages/DataProtection.tsx";
import PrivacyPolicy from "./pages/PrivacyPolicy.tsx";
import Gebruiksvoorwaarden from "./pages/Gebruiksvoorwaarden.tsx";
import AlgemeneVoorwaarden from "./pages/AlgemeneVoorwaarden.tsx";
import CookiePolicy from "./pages/CookiePolicy.tsx";
import AdminLogin from "./pages/AdminLogin.tsx";
import Admin from "./pages/Admin.tsx";
import AdminHome from "./pages/AdminHome.tsx";
import AdminKlantportaal from "./pages/AdminKlantportaal.tsx";
import Klantportaal from "./pages/Klantportaal.tsx";
import Werkingsproces from "./pages/Werkingsproces.tsx";
import Unsubscribe from "./pages/Unsubscribe.tsx";
import Sollicitatie from "./pages/Sollicitatie.tsx";
import Afspraak from "./pages/Afspraak.tsx";
import Prijscalculator from "./pages/Prijscalculator.tsx";
import VeelvoorkomendeProblemen from "./pages/VeelvoorkomendeProblemen.tsx";
import LocatieDetail from "./pages/LocatieDetail.tsx";
import NotFound from "./pages/NotFound.tsx";
import StickyCallBar from "./components/StickyCallBar.tsx";
import PriceCalculatorFeatureGate from "./components/PriceCalculatorFeatureGate.tsx";

const queryClient = new QueryClient();

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const ScrollToTop = () => {
  const { pathname, search } = useLocation();

  useEffect(() => {
    captureAttribution();
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (typeof window.gtag === "function") {
      window.gtag("config", GA_MEASUREMENT_ID, {
        page_path: pathname + search,
      });
    }
  }, [pathname, search]);
  return null;
};

const ClickTracker = () => {
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const tel = target.closest('a[href^="tel:"]') as HTMLAnchorElement | null;
      if (tel) {
        const phone = tel.getAttribute("href")?.replace("tel:", "") ?? "";
        const label = tel.getAttribute("data-track-cta") || "click_telefoon";
        trackPhoneClick({ phone, label });
        return;
      }
      const mail = target.closest('a[href^="mailto:"]') as HTMLAnchorElement | null;
      if (mail) {
        const href = mail.getAttribute("href") ?? "";
        window.gtag?.("event", "click_mail", {
          mail_to: href.replace("mailto:", ""),
          page_url: typeof window !== "undefined" ? window.location.href : undefined,
        });
        return;
      }
      const cta = target.closest("[data-track-cta]") as HTMLElement | null;
      if (cta) {
        const label = cta.getAttribute("data-track-cta") || "cta_click";
        const phone = cta.getAttribute("data-track-phone") || undefined;
        trackCtaClick({ label, phone });
      }
    };
    document.addEventListener("click", handler, { capture: true });
    return () => document.removeEventListener("click", handler, { capture: true } as EventListenerOptions);
  }, []);
  return null;
};

const AppRoutes = () => (
  <Routes>
    <Route index element={<Index />} />
    <Route path="index" element={<Index />} />
    <Route path="test" element={<Test />} />
    <Route path="diensten" element={<Diensten />} />
    <Route path="diensten/:slug" element={<DienstDetail />} />
    <Route path="artikels" element={<Artikels />} />
    <Route path="artikels/:slug" element={<ArtikelDetail />} />
    <Route path="referenties/:slug" element={<ReferentieDetail />} />
    <Route path="data-protection" element={<DataProtection />} />
    <Route path="privacy-policy" element={<PrivacyPolicy />} />
    <Route path="gebruiksvoorwaarden" element={<Gebruiksvoorwaarden />} />
    <Route path="algemene-voorwaarden" element={<AlgemeneVoorwaarden />} />
    <Route path="cookie-policy" element={<CookiePolicy />} />
    <Route path="admin/login" element={<AdminLogin />} />
    <Route path="admin" element={<AdminHome />} />
    <Route path="admin/klantportaal" element={<AdminKlantportaal />} />
    <Route path="admin/statistieken" element={<Admin />} />
    <Route path="admin/werkingsproces" element={<Werkingsproces />} />
    <Route path="afspraak" element={<Afspraak />} />
    <Route path="klantportaal/*" element={<Klantportaal />} />
    <Route path="klantenportaal/*" element={<Klantportaal />} />
    <Route path="prijscalculator" element={<Prijscalculator />} />
    <Route path="regio/genk/test" element={<GenkTest />} />
    <Route path="regio/:slug" element={<LocatieDetail />} />
    <Route path="veelvoorkomende-problemen" element={<VeelvoorkomendeProblemen />} />
    <Route path="unsubscribe" element={<Unsubscribe />} />
    <Route path="sollicitatie" element={<Sollicitatie />} />
    <Route path="*" element={<NotFound />} />
  </Routes>
);

type RouterComponent = ComponentType<{ children?: ReactNode; location?: string }>;

// In de browser: BrowserRouter. Bij het prerenderen geeft entry-server een StaticRouter mee.
const App = ({ Router = BrowserRouter as RouterComponent, url }: { Router?: RouterComponent; url?: string }) => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <Router {...(url ? { location: url } : {})}>
          <LanguageProvider>
            <AuthProvider>
              <PriceCalculatorFeatureGate>
                <ScrollToTop />
                <ClickTracker />
                <StickyCallBar />
                <Routes>
                  <Route path="/en/*" element={<AppRoutes />} />
                  <Route path="/fr/*" element={<AppRoutes />} />
                  <Route path="/*" element={<AppRoutes />} />
                </Routes>
                <Analytics />
              </PriceCalculatorFeatureGate>
            </AuthProvider>
          </LanguageProvider>
        </Router>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
