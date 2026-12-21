import { getBackendUrl, getServerApiUrl } from "./apiConfig";

/** Lecture côté serveur pour les aperçus de partage (WhatsApp, réseaux). Ne compte pas de vue. */
export async function fetchForMeta(path: string): Promise<any | null> {
  try {
    const sep = path.includes("?") ? "&" : "?";
    const res = await fetch(`${getServerApiUrl()}${path}${sep}no_view=1`, {
      next: { revalidate: 300 },
      // Titre, description et données structurées dépendent de cette réponse :
      // un délai trop court donne à Google une page générique. Le cache (5 min) évite d'attendre ensuite.
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export function absoluteMedia(url?: string | null) {
  if (!url) return undefined;
  if (/^https?:/i.test(url)) return url;
  if (url.startsWith("data:")) return undefined;
  return `${getBackendUrl()}${url.startsWith("/") ? "" : "/"}${url}`;
}
