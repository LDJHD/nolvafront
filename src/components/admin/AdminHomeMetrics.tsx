"use client";
/** Mesure de la page d'accueil (refonte) : clics par rubrique et comptes créés après « Créer mon compte ». */
import { useEffect, useState } from "react";
import api from "@/lib/api";

export default function AdminHomeMetrics() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    setErr("");
    api
      .get("/admin/home-metrics", { params: { days } })
      .then((r) => setData(r.data))
      .catch(() => setErr("Mesure indisponible."));
  }, [days]);
  const order = ["events", "venues", "providers", "signup_click", "signup_completed"];
  return (
    <div className="gi-vendor-dashboard-card mb-4">
      <div className="gi-vendor-card-header d-flex justify-content-between align-items-center flex-wrap" style={{ gap: 8 }}>
        <h5 style={{ margin: 0 }}>Mesure de la page d’accueil</h5>
        <select className="form-select form-select-sm" style={{ width: "auto" }} value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Période">
          <option value={7}>7 jours</option>
          <option value={30}>30 jours</option>
          <option value={90}>90 jours</option>
        </select>
      </div>
      <div className="gi-vendor-card-body" style={{ padding: 16 }}>
        {err && <p className="text-danger">{err}</p>}
        {!data && !err && <p>Chargement…</p>}
        {data && (
          <>
            <div className="row">
              {order.map((k) => (
                <div key={k} className="col-6 col-md mb-3">
                  <div style={{ fontSize: 13, color: "#666" }}>{data.labels[k]}</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: "#27143F" }}>{data.totals[k] ?? 0}</div>
                </div>
              ))}
            </div>
            <p style={{ margin: 0, fontSize: 14 }}>
              Taux de comptes créés après un clic sur « Créer mon compte » :{" "}
              <strong>{data.signup_rate === null ? "pas encore de clic" : `${data.signup_rate} %`}</strong>
            </p>
            <p style={{ margin: "6px 0 0", fontSize: 12, color: "#777" }}>Compteurs anonymes depuis le {new Date(data.from).toLocaleDateString("fr-FR")} ; aucune donnée personnelle.</p>
          </>
        )}
      </div>
    </div>
  );
}
