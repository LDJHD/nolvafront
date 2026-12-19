"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { trackVisit } from "@/lib/stats";

/** Compte les pages réellement ouvertes et les clics sur les offres des prestataires. */
export default function VisitTracker() {
  const pathname = usePathname() || "/";
  const last = useRef({ path: "", at: 0 });

  useEffect(() => {
    const now = Date.now();
    // Le mode strict de développement exécute l'effet deux fois
    if (last.current.path === pathname && now - last.current.at < 1000) return;
    last.current = { path: pathname, at: now };
    trackVisit(pathname);
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.(".nolva-offer-quote-link")) trackVisit(window.location.pathname, "offer_click");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
