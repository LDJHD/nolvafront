"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { frDate, myRequestsApi } from "@/lib/marketplace";
import { useRequireAuth } from "./useRequireAuth";

const FILTERS = [
  ["", "Toutes"],
  ["venue", "Salles"],
  ["rental", "Location de matériel"],
  ["provider", "Prestataires"],
];

const BADGE: Record<string, string> = {
  "Envoyée": "nv-badge",
  "Réponse reçue": "nv-badge-gold",
  "Confirmée": "nv-badge-success",
  "Terminée": "nv-badge-muted",
  "Refusée": "nv-badge-danger",
  "Annulée": "nv-badge-muted",
};

/** « Mes demandes » : suivi commun des demandes de salles, de location et de devis prestataires. */
export default function MyRequests() {
  const ready = useRequireAuth();
  const [kind, setKind] = useState("");
  const { data, error, isLoading } = useSWR(ready ? "nv-my-requests" : null, () => myRequestsApi.list().then((r) => r.data));
  const items: any[] = (data?.data || []).filter((i: any) => !kind || i.kind === kind);

  return (
    <main className="nv-scope nv-bg-lavender" style={{ minHeight: "70vh" }}>
      <div className="nv-container" style={{ paddingTop: 28, paddingBottom: 56, maxWidth: 960 }}>
        <h1 style={{ fontSize: 30, fontWeight: 800 }}>Mes demandes</h1>
        <p className="nv-muted">Vos demandes de salles, de location de matériel et de devis auprès des prestataires.</p>
        <div className="nv-chips" style={{ margin: "14px 0 18px" }}>
          {FILTERS.map(([k, l]) => (
            <button key={k} type="button" className="nv-chip" aria-pressed={kind === k} onClick={() => setKind(k)}>
              {l}
            </button>
          ))}
        </div>
        {!ready || isLoading ? (
          <div className="nv-spinner" role="status" aria-label="Chargement" />
        ) : error ? (
          <p className="nv-alert nv-alert-error">Impossible de charger vos demandes. Réessayez plus tard.</p>
        ) : items.length === 0 ? (
          <div className="nv-empty">
            <p>Aucune demande pour le moment.</p>
            <div className="nv-empty-actions">
              <Link href="/salles" className="nv-btn nv-btn-violet">Trouver une salle</Link>
              <Link href="/prestataires" className="nv-btn nv-btn-outline">Trouver un prestataire</Link>
            </div>
          </div>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>
            {items.map((i) => (
              <li key={`${i.kind}-${i.id}`} className="nv-block" style={{ marginBottom: 0 }}>
                <div className="nv-between">
                  <div style={{ minWidth: 0 }}>
                    <p className="nv-muted" style={{ margin: 0, fontSize: 13 }}>
                      {i.kind_label} · {i.reference}
                    </p>
                    <h2 style={{ fontSize: 18, margin: "2px 0" }}>{i.title}</h2>
                    <p className="nv-muted" style={{ margin: 0, fontSize: 14 }}>
                      {[i.subtitle, i.date && frDate(i.date)].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="nv-flex">
                    <span className={`nv-badge ${BADGE[i.simple] || ""}`}>{i.simple}</span>
                    <Link href={i.link} className="nv-btn nv-btn-violet nv-btn-sm">
                      Voir le suivi
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
