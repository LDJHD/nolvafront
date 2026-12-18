"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Redirige vers la connexion (avec retour) si aucun jeton n'est présent. */
export function useRequireAuth() {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("nolva_token") : null;
    if (!token) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname + window.location.search)}`);
      return;
    }
    setReady(true);
  }, [router, pathname]);
  return ready;
}
