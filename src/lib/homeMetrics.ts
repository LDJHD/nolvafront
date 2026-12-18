/**
 * Mesure de la page d'accueil (refonte, « Recette avant mise en ligne ») :
 * clics vers événements, salles, prestataires et « Créer mon compte », puis comptes créés après ce clic.
 * Compteurs anonymes côté serveur ; aucune donnée personnelle n'est transmise.
 */
import { getApiUrl } from "./apiConfig";

export type HomeTarget = "events" | "venues" | "providers" | "signup_click" | "signup_completed";
const SIGNUP_FLAG = "nv_signup_from_home";

export function trackHome(target: HomeTarget) {
  try {
    fetch(`${getApiUrl()}/metrics/home-click`, {
      method: "POST",
      keepalive: true, // la mesure survit à la navigation
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target }),
    }).catch(() => null);
  } catch {
    /* la mesure ne doit jamais gêner la navigation */
  }
}

/** Destination d'un lien de l'accueil → catégorie mesurée. */
export function targetOf(href: string): HomeTarget | null {
  let path = href;
  try {
    path = new URL(href, window.location.origin).pathname;
  } catch {
    /* href relatif */
  }
  if (/^\/(register|inscription)\b/.test(path)) return "signup_click";
  if (/^\/evenements\b/.test(path)) return "events";
  if (/^\/(salles|etablissements|lieux)\b/.test(path)) return "venues";
  if (/^\/prestataires\b/.test(path)) return "providers";
  return null;
}

/** À appeler sur la page d'accueil : écoute tous les liens (bandeau, rubriques, en-tête, pied de page). */
export function listenHomeClicks() {
  const onClick = (e: MouseEvent) => {
    const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a) return;
    const t = targetOf(a.getAttribute("href") || "");
    if (!t) return;
    trackHome(t);
    if (t === "signup_click") {
      try {
        sessionStorage.setItem(SIGNUP_FLAG, "1");
      } catch {}
    }
  };
  // Recherche du bandeau : le mode choisi indique l'intention
  const onSubmit = (e: SubmitEvent) => {
    const f = e.target as HTMLElement | null;
    if (!f?.closest?.(".nv-hero")) return;
    const mode = document.querySelector(".nv-search-modes [aria-pressed='true'], .nv-search-modes .is-active")?.textContent || "";
    trackHome(/Salles/i.test(mode) ? "venues" : /Prestataires/i.test(mode) ? "providers" : "events");
  };
  document.addEventListener("click", onClick, true);
  document.addEventListener("submit", onSubmit, true);
  return () => {
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("submit", onSubmit, true);
  };
}

/** À appeler après une inscription réussie : compte créé après un clic sur l'accueil. */
export function trackSignupCompleted() {
  try {
    if (sessionStorage.getItem(SIGNUP_FLAG)) {
      sessionStorage.removeItem(SIGNUP_FLAG);
      trackHome("signup_completed");
    }
  } catch {}
}
