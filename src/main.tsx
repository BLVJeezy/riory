import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import i18n, { getLangFromPath } from "./i18n/config";

// Taal meteen goed zetten, zodat de eerste render dezelfde taal heeft als de geprerenderde HTML.
const initialLang = getLangFromPath(window.location.pathname);
if (i18n.language !== initialLang) i18n.changeLanguage(initialLang);

// De geprerenderde HTML wordt in één keer vervangen door de React-app (geen hydration).
createRoot(document.getElementById("root")!).render(<App />);
