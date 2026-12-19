"use client";
import { Person } from "../dashkit/blocks";
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminApi } from "@/lib/api";
import { useProviderTypes } from "@/lib/useCatalog";
import { DataTable, fetchAll } from "../dashkit/table";

const START = "2026-01-01";
const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const ROLES: Record<string, string> = { user: "Participant", provider: "Prestataire" };
const name = (u: any) => [u.firstName, u.lastName].filter(Boolean).join(" ") || "—";
const made = (u: any) => u.createdAt || u.created_at || "";
const day = (v: string) => (v ? new Date(v).toLocaleDateString("fr-FR") : "—");
const active = (u: any) => Boolean(u.isActive ?? u.is_active);

const AdminUsersDirectory = () => {
  const { types } = useProviderTypes();
  const today = useMemo(() => iso(new Date()), []);
  const week = useMemo(() => iso(new Date(Date.now() - 7 * 864e5)), []);
  const [from, setFrom] = useState(START);
  const [to, setTo] = useState(today);
  const [rows, setRows] = useState<any[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    // La liste est enveloppée : { data: { data, meta } }
    fetchAll((p) => adminApi.listUsers(p).then((x: any) => ({ data: x.data?.data })), { limit: 100, start_date: from || START, end_date: to || today })
      .then((r) => {
        if (!live) return;
        setRows(r.rows);
        setTotal(r.total);
        setError("");
      })
      .catch((e: any) => {
        if (!live) return;
        setRows([]);
        setError(e.response?.data?.message || "La liste n’a pas pu être chargée.");
      });
    return () => {
      live = false;
    };
  }, [from, to, today]);

  const trade = (u: any) => {
    const slug = u.serviceProvider?.type;
    return slug ? types.find((t) => t.slug === slug)?.label || slug : "";
  };
  const status = (u: any) => <span className={`dk-tag is-${active(u) ? "active" : "inactive"}`}>{active(u) ? "Actif" : "Inactif"}</span>;
  const presets: [string, string][] = [
    ["Depuis le début", START],
    ["7 derniers jours", week],
  ];

  return (
    <>
      <div className="dk-period">
        <div className="dk-seg" role="group" aria-label="Période d’inscription">
          {presets.map(([label, d]) => (
            <button
              key={d}
              type="button"
              aria-pressed={from === d && to === today}
              onClick={() => {
                setFrom(d);
                setTo(today);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="dk-dates">
          <label>
            Du <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>
            au <input type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
      </div>
      <DataTable
        name="nolva-adherents"
        rows={rows}
        total={total}
        error={error}
        empty={<p>Aucune inscription sur cette période.</p>}
        filters={[
          { key: "role", label: "Tous les profils", options: [["user", "Participants"], ["provider", "Prestataires"]], value: (u: any) => u.role },
          { key: "active", label: "Tous les statuts", options: [["1", "Actifs"], ["0", "Inactifs"]], value: (u: any) => (active(u) ? "1" : "0") },
        ]}
        columns={[
          { key: "made", label: "Inscrit le", value: made, text: (u: any) => day(made(u)) },
          { key: "name", label: "Nom", value: name, render: (u: any) => <Person name={name(u)} sub={u.serviceProvider?.businessName} /> },
          { key: "email", label: "E-mail", value: (u: any) => u.email || "", render: (u: any) => <div className="dk-wrap">{u.email || "—"}</div> },
          { key: "phone", label: "Téléphone", value: (u: any) => u.phone || "", render: (u: any) => u.phone || "—" },
          { key: "city", label: "Ville", value: (u: any) => u.city || "", render: (u: any) => u.city || "—" },
          { key: "role", label: "Profil", value: (u: any) => ROLES[u.role] || u.role, render: (u: any) => <span className="dk-tag">{ROLES[u.role] || u.role}</span> },
          { key: "active", label: "Statut", value: (u: any) => (active(u) ? "Actif" : "Inactif"), render: status },
        ]}
        detail={(u: any) => ({
          title: name(u),
          sub: <span className="dk-tag">{ROLES[u.role] || u.role}</span>,
          fields: [
            ["E-mail", u.email],
            ["Téléphone", u.phone],
            ["Ville", u.city],
            ["Inscrit le", day(made(u))],
            ["Statut", active(u) ? "Actif" : "Inactif"],
            ["Entreprise", u.serviceProvider?.businessName],
            ["Métier", trade(u)],
            ["Spécialité", u.serviceProvider?.specialty],
          ],
        })}
      />
    </>
  );
};

export default AdminUsersDirectory;
