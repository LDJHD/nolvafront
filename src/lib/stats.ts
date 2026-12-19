import api from "./api";
import { getApiUrl } from "./apiConfig";

/* ─── Mesure des visites ───
 * Une page ouverte = une vue. Une visite = les pages vues sans interruption de plus de 30 minutes.
 * Identifiants aléatoires : aucune donnée personnelle n'est transmise. */
const VID = "nv_vid";
const SID = "nv_sid";
const IDLE = 30 * 60 * 1000;

function newId() {
  const c = typeof crypto !== "undefined" ? crypto : null;
  if (c?.randomUUID) return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 8)}`;
}

export function trackVisit(path: string, kind: "view" | "offer_click" = "view") {
  try {
    let visitor = localStorage.getItem(VID);
    if (!visitor) {
      visitor = newId();
      localStorage.setItem(VID, visitor);
    }
    const now = Date.now();
    let s: { id: string; at: number; ref: string } | null = null;
    try {
      s = JSON.parse(localStorage.getItem(SID) || "null");
    } catch {
      s = null;
    }
    if (!s?.id || now - s.at > IDLE) s = { id: newId(), at: now, ref: document.referrer || "" };
    s.at = now;
    localStorage.setItem(SID, JSON.stringify(s));
    const token = localStorage.getItem("nolva_token");
    fetch(`${getApiUrl()}/metrics/page-view`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ path, kind, visitor, session: s.id, referrer: s.ref }),
    }).catch(() => null);
  } catch {
    /* la mesure ne doit jamais gêner la navigation */
  }
}

/* ─── Statistiques des tableaux de bord ─── */
export type Kpi = { value: number; prev: number };
export type Slice = { key: string; value: number };
export type PeriodParams = { from: string; to: string; group?: string };

export const statsApi = {
  admin: (params: PeriodParams) => api.get("/admin/stats", { params }),
  provider: (params: PeriodParams) => api.get("/provider/stats", { params }),
  user: (params: PeriodParams) => api.get("/user/stats", { params }),
  venue: (params: PeriodParams) => api.get("/my/venue/insights", { params }),
  agency: (params: PeriodParams) => api.get("/my/agency/insights", { params }),
};

export const QUOTE_LABELS: Record<string, string> = {
  pending: "En attente",
  negotiating: "En discussion",
  accepted: "Acceptés",
  paid: "Payés",
  completed: "Terminés",
  declined: "Refusés",
  cancelled: "Annulés",
};
export const TX_LABELS: Record<string, string> = {
  pending: "En attente",
  paid: "Payées (séquestre)",
  released: "Libérées",
  disputed: "En litige",
  refunded: "Remboursées",
  cancelled: "Annulées",
};
export const BOOKING_LABELS: Record<string, string> = {
  pending: "En attente",
  confirmed: "Confirmées",
  completed: "Terminées",
  cancelled: "Annulées",
  disputed: "En litige",
};
