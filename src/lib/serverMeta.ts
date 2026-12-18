import { getBackendUrl, getServerApiUrl } from "./apiConfig";

/** Lecture côté serveur pour les aperçus de partage (WhatsApp, réseaux). Ne compte pas de vue. */
export async function fetchForMeta(path: string): Promise<any | null> {
  try {
    const sep = path.includes("?") ? "&" : "?";
    const res = await fetch(`${getServerApiUrl()}${path}${sep}no_view=1`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3500),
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
