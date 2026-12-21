"use client";

import { useEffect } from "react";
import { getApiUrl } from "@/lib/apiConfig";

/** Compte une visite réelle du site vitrine (une fois par onglet, robots exclus). */
export default function SiteViewPing({ slug }: { slug: string }) {
  useEffect(() => {
    if (/bot|crawl|spider|slurp|preview/i.test(navigator.userAgent)) return;
    const key = `nolva-site-view-${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Stockage indisponible (navigation privée) : on compte quand même
    }
    fetch(`${getApiUrl()}/sites/${encodeURIComponent(slug)}`, { keepalive: true }).catch(() => {});
  }, [slug]);
  return null;
}
