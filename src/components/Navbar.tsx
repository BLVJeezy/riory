import { useState, useEffect } from "react";
import { Menu, X, ChevronDown, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTheme } from "@/components/ThemeProvider";
import { useTranslation } from "react-i18next";
import { useLanguage } from "@/i18n/LanguageProvider";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { allServices } from "@/data/services";
import { SYMPTOM_SERVICE_SLUGS } from "@/data/reviews";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import logoBlack from "@/assets/riory-logo-black.svg";
import logoWhite from "@/assets/riory-logo-white.svg";
import HolidayNotice from "@/components/HolidayNotice";

const LIMBURG_CITIES = [
  { slug: "hasselt", label: "Hasselt" },
  { slug: "genk", label: "Genk" },
  { slug: "hoeselt", label: "Hoeselt" },
  { slug: "tongeren", label: "Tongeren" },
  { slug: "maasmechelen", label: "Maasmechelen" },
  { slug: "sint-truiden", label: "Sint-Truiden" },
  { slug: "diepenbeek", label: "Diepenbeek" },
  { slug: "alken", label: "Alken" },
  { slug: "borgloon", label: "Borgloon" },
  { slug: "riemst", label: "Riemst" },
  { slug: "wellen", label: "Wellen" },
  { slug: "zutendaal", label: "Zutendaal" },
  { slug: "kortessem", label: "Kortessem" },
  { slug: "maastricht", label: "Maastricht (NL)" },
];

const LIEGE_CITIES = [
  { slug: "luik", label: "Luik / Liège" },
  { slug: "rocourt", label: "Rocourt" },
  { slug: "juprelle", label: "Juprelle" },
  { slug: "ans", label: "Ans" },
  { slug: "milmort", label: "Milmort" },
  { slug: "vottem", label: "Vottem" },
];

const SYMPTOM_SET = new Set<string>(SYMPTOM_SERVICE_SLUGS as readonly string[]);
const REGULAR_SERVICES = allServices.filter((s) => !SYMPTOM_SET.has(s.slug));
const SPOED_SERVICES = allServices.filter((s) => SYMPTOM_SET.has(s.slug));

const Navbar = () => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { localizedPath } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [limburgOpen, setLimburgOpen] = useState(false);
  const [liegeOpen, setLiegeOpen] = useState(false);
  const [dienstenOpen, setDienstenOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const logo = theme === "dark" ? logoWhite : logoBlack;

  const navLinks = [
    { label: t("nav.whyUs"), href: "#waarom-ons", isRoute: false },
    { label: t("nav.references"), href: "#projecten", isRoute: false },
    { label: t("nav.articles", { defaultValue: "Artikels" }), href: localizedPath("/artikels"), isRoute: true },
  ];

  const handleAnchorClick = (e: React.MouseEvent, href: string) => {
    e.preventDefault();
    const homePath = localizedPath("/");
    if (location.pathname !== homePath) {
      navigate(homePath + href);
    } else {
      const el = document.querySelector(href);
      el?.scrollIntoView({ behavior: "smooth" });
    }
  };

  useEffect(() => {
    if (location.hash) {
      setTimeout(() => {
        const el = document.querySelector(location.hash);
        el?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    }
  }, [location]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const isHomepage = location.pathname === localizedPath("/");
  const transparentHero = isHomepage && !scrolled;
  const navLogo = transparentHero ? logoWhite : logo;
  const navTextClass = transparentHero ? "text-white hover:text-primary" : "text-foreground hover:text-primary";
  const navIconBorderClass = transparentHero ? "border-white/40 text-white" : "border-border text-foreground";

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        transparentHero
          ? "bg-transparent"
          : scrolled
          ? "bg-background/95 backdrop-blur-sm shadow-md"
          : "bg-background"
      }`}
    >
      <div className="max-w-[1400px] mx-auto w-full flex items-center justify-between h-16 md:h-20 px-4 md:px-6">
        <Link to={localizedPath("/")} className="ml-0 md:ml-2">
          <img src={navLogo} alt="RIORY - Sterk in Rioleringswerk" className="h-10 md:h-12 lg:h-14 w-auto object-contain shrink-0" />
        </Link>

        {/* Desktop */}
        <div className="hidden xl:flex items-center gap-6 2xl:gap-8">
          <DropdownMenu>
            <DropdownMenuTrigger className={`flex items-center gap-1 text-xs xl:text-sm font-body font-semibold uppercase tracking-wider whitespace-nowrap transition-colors outline-none ${navTextClass}`}>
              {t("nav.services")}
              <ChevronDown className="w-3.5 h-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <DropdownMenuItem asChild>
                <Link to={localizedPath("/diensten")} className="cursor-pointer font-semibold">
                  Alle diensten →
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {REGULAR_SERVICES.map((s) => (
                <DropdownMenuItem key={s.slug} asChild>
                  <Link to={localizedPath(`/diensten/${s.slug}`)} className="cursor-pointer">
                    {s.shortTitle || s.title}
                  </Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-xs uppercase tracking-wider text-primary">
                Spoedgevallen
              </DropdownMenuLabel>
              {SPOED_SERVICES.map((s) => (
                <DropdownMenuItem key={s.slug} asChild>
                  <Link to={localizedPath(`/diensten/${s.slug}`)} className="cursor-pointer">
                    {s.shortTitle || s.title}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {navLinks.map((link) =>
            link.isRoute ? (
              <Link
                key={link.href}
                to={link.href}
                className={`text-xs xl:text-sm font-body font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${navTextClass}`}
              >
                {link.label}
              </Link>
            ) : (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleAnchorClick(e, link.href)}
                className={`text-xs xl:text-sm font-body font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${navTextClass}`}
              >
                {link.label}
              </a>
            )
          )}

          <DropdownMenu>
            <DropdownMenuTrigger className={`flex items-center gap-1 text-xs xl:text-sm font-body font-semibold uppercase tracking-wider whitespace-nowrap transition-colors outline-none ${navTextClass}`}>
              {t("nav.regions")}
              <ChevronDown className="w-3.5 h-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="text-xs uppercase tracking-wider text-muted-foreground">
                {t("nav.regionsLimburg")}
              </DropdownMenuLabel>
              {LIMBURG_CITIES.map((c) => (
                <DropdownMenuItem key={c.slug} asChild>
                  <Link to={localizedPath(`/regio/${c.slug}`)} className="cursor-pointer">
                    {c.label}
                  </Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-xs uppercase tracking-wider text-muted-foreground">
                {t("nav.regionsLiege")}
              </DropdownMenuLabel>
              {LIEGE_CITIES.map((c) => (
                <DropdownMenuItem key={c.slug} asChild>
                  <Link to={localizedPath(`/regio/${c.slug}`)} className="cursor-pointer">
                    {c.label}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <LanguageSwitcher textClassName={navTextClass} />
          <Link
            to={localizedPath("/sollicitatie")}
            className={`text-xs xl:text-sm font-body font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${navTextClass}`}
          >
            Vacatures
          </Link>
          <a
            href="/klantportaal"
            data-track-cta="nav_customer_portal"
            className={`text-xs xl:text-sm font-body font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${navTextClass}`}
          >
            Klantportaal
          </a>
          <Button variant="cta" size="lg" className="rounded-full" asChild>
            <Link to={localizedPath("/afspraak")} data-track-cta="nav_appointment">{t("nav.appointment")}</Link>
          </Button>
        </div>

        {/* Mobile controls */}
        <div className="xl:hidden flex items-center gap-2">
          <a
            href="tel:+32472502814"
            data-track-cta="nav_mobile_call"
            aria-label="Bel Riory: 0472 50 28 14"
            className="relative z-50 h-10 inline-flex items-center justify-center gap-1.5 rounded-full bg-[hsl(var(--urgent))] text-[hsl(var(--urgent-foreground))] px-3.5 font-heading font-bold text-xs uppercase tracking-wide shadow-[0_4px_14px_hsl(var(--urgent)/0.35)] active:scale-95 transition-transform"
          >
            <Phone className="w-3.5 h-3.5 fill-current" />
            <span>Bel</span>
          </a>
          <button
            className={`relative z-50 w-10 h-10 flex items-center justify-center rounded border transition-colors ${navIconBorderClass}`}
            onClick={() => setIsOpen(!isOpen)}
            aria-label="Menu"
          >
            {isOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile dropdown menu */}
      {isOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-charcoal/50 xl:hidden" onClick={() => setIsOpen(false)} />
          <div className="absolute right-6 top-16 z-50 w-72 max-h-[80vh] overflow-y-auto bg-charcoal rounded-lg shadow-xl xl:hidden animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex flex-col py-2">
              {navLinks.map((link) =>
                link.isRoute ? (
                  <Link
                    key={link.href}
                    to={link.href}
                    onClick={() => setIsOpen(false)}
                    className="px-5 py-3 text-sm font-body font-medium text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    {link.label}
                  </Link>
                ) : (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={(e) => { handleAnchorClick(e, link.href); setIsOpen(false); }}
                    className="px-5 py-3 text-sm font-body font-medium text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    {link.label}
                  </a>
                )
              )}

              <div className="border-t border-white/10 mt-1 pt-2">
                <button
                  type="button"
                  onClick={() => setDienstenOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-5 py-2 text-[10px] font-heading font-bold uppercase tracking-wider text-primary hover:bg-white/10 transition-colors"
                  aria-expanded={dienstenOpen}
                >
                  <span>{t("nav.services")}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${dienstenOpen ? "rotate-180" : ""}`} />
                </button>
                {dienstenOpen && (
                  <>
                    <Link
                      to={localizedPath("/diensten")}
                      onClick={() => setIsOpen(false)}
                      className="block px-5 py-2 text-sm font-body font-semibold text-white hover:bg-white/10 transition-colors"
                    >
                      Alle diensten →
                    </Link>
                    {REGULAR_SERVICES.map((s) => (
                      <Link
                        key={s.slug}
                        to={localizedPath(`/diensten/${s.slug}`)}
                        onClick={() => setIsOpen(false)}
                        className="block px-5 py-2 text-sm font-body text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                      >
                        {s.shortTitle || s.title}
                      </Link>
                    ))}
                    <div className="px-5 pt-3 pb-1 text-[10px] font-heading font-bold uppercase tracking-wider text-primary">
                      Spoedgevallen
                    </div>
                    {SPOED_SERVICES.map((s) => (
                      <Link
                        key={s.slug}
                        to={localizedPath(`/diensten/${s.slug}`)}
                        onClick={() => setIsOpen(false)}
                        className="block px-5 py-2 text-sm font-body text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                      >
                        {s.shortTitle || s.title}
                      </Link>
                    ))}
                  </>
                )}
              </div>

              <div className="border-t border-white/10 mt-1 pt-2">
                <button
                  type="button"
                  onClick={() => setLimburgOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-5 py-2 text-[10px] font-heading font-bold uppercase tracking-wider text-primary hover:bg-white/10 transition-colors"
                  aria-expanded={limburgOpen}
                >
                  <span>{t("nav.regionsLimburg")}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${limburgOpen ? "rotate-180" : ""}`} />
                </button>
                {limburgOpen && LIMBURG_CITIES.map((c) => (
                  <Link
                    key={c.slug}
                    to={localizedPath(`/regio/${c.slug}`)}
                    onClick={() => setIsOpen(false)}
                    className="block px-5 py-2 text-sm font-body text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    {c.label}
                  </Link>
                ))}
              </div>

              <div className="border-t border-white/10 mt-1 pt-2">
                <button
                  type="button"
                  onClick={() => setLiegeOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-5 py-2 text-[10px] font-heading font-bold uppercase tracking-wider text-primary hover:bg-white/10 transition-colors"
                  aria-expanded={liegeOpen}
                >
                  <span>{t("nav.regionsLiege")}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${liegeOpen ? "rotate-180" : ""}`} />
                </button>
                {liegeOpen && LIEGE_CITIES.map((c) => (
                  <Link
                    key={c.slug}
                    to={localizedPath(`/regio/${c.slug}`)}
                    onClick={() => setIsOpen(false)}
                    className="block px-5 py-2 text-sm font-body text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    {c.label}
                  </Link>
                ))}
              </div>


              <div className="border-t border-white/10 mt-1 pt-1">
                <LanguageSwitcher variant="mobile" />
              </div>
              <div className="px-3 pt-1 pb-1">
                <Link
                  to={localizedPath("/sollicitatie")}
                  onClick={() => setIsOpen(false)}
                  className="block px-2 py-2 text-sm font-body font-medium text-white/80 hover:text-white hover:bg-white/10 transition-colors rounded"
                >
                  Vacatures
                </Link>
                <a
                  href="/klantportaal"
                  data-track-cta="mobile_nav_customer_portal"
                  onClick={() => setIsOpen(false)}
                  className="block px-2 py-2 text-sm font-body font-medium text-white/80 hover:text-white hover:bg-white/10 transition-colors rounded"
                >
                  Klantportaal
                </a>
              </div>
              <div className="px-3 pt-2 pb-1">
                <Button variant="cta" size="sm" className="w-full" asChild>
                  <Link to={localizedPath("/afspraak")} data-track-cta="mobile_nav_appointment" onClick={() => setIsOpen(false)}>{t("nav.appointment")}</Link>
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
      <HolidayNotice />
    </nav>
  );
};

export default Navbar;
