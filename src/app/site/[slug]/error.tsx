"use client";

import { useEffect, useState } from "react";

/**
 * L'API n'a pas répondu à temps : le site existe sans doute, on ne montre donc
 * pas « page introuvable ». On réessaie automatiquement une fois après quelques secondes.
 */
export default function SiteError({ reset }: { error: Error; reset: () => void }) {
  const [retried, setRetried] = useState(false);

  useEffect(() => {
    const key = `nolva_site_retry_${location.pathname}`;
    if (sessionStorage.getItem(key)) {
      setRetried(true);
      return;
    }
    sessionStorage.setItem(key, "1");
    const t = setTimeout(() => location.reload(), 4000);
    return () => clearTimeout(t);
  }, []);

  return (
    <main style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: "48px 20px", textAlign: "center" }}>
      <div style={{ maxWidth: 480 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: "#27143f", marginBottom: 12 }}>Chargement du site plus long que prévu</h1>
        <p style={{ color: "#5d5866", lineHeight: 1.6, marginBottom: 24 }}>
          {retried
            ? "Le site ne répond pas pour le moment. Réessayez dans quelques instants."
            : "Nouvel essai dans quelques secondes…"}
        </p>
        <button
          type="button"
          className="nv-btn nv-btn-violet"
          onClick={() => {
            sessionStorage.removeItem(`nolva_site_retry_${location.pathname}`);
            reset();
            location.reload();
          }}
        >
          Réessayer
        </button>
      </div>
    </main>
  );
}
