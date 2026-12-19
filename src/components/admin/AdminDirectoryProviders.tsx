"use client";
import { Person } from "../dashkit/blocks";
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminApi } from "@/lib/api";
import { useProviderTypes } from "@/lib/useCatalog";
import { getProviderLabel, getProviderTypeLabel } from "@/lib/providerUtils";
import { toBooleanFlag } from "@/lib/providerDisplay";
import { showErrorToast, showSuccessToast } from "../toast-popup/Toastify";
import { AskDialog, DataTable, RowMenu, fetchAll } from "../dashkit/table";

const STATUS: Record<string, string> = { active: "Actif", pending: "En attente", inactive: "Inactif" };
const verified = (p: any) => toBooleanFlag(p.isVerified ?? p.is_verified);
const available = (p: any) => toBooleanFlag(p.isAvailable ?? p.is_available);
const points = (p: any) => Number(p.ratingPoints ?? p.rating_points ?? 0);

const AdminDirectoryProviders = () => {
  const { types } = useProviderTypes();
  const [rows, setRows] = useState<any[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [pointsFor, setPointsFor] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetchAll(adminApi.listManageProviders, { limit: 100 });
      setRows(r.rows);
      setTotal(r.total);
      setError("");
    } catch {
      setRows((old) => old || []);
      setError("La liste n’a pas pu être chargée. Réessayez avec « Actualiser ».");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const update = async (id: number, payload: Record<string, unknown>) => {
    try {
      await adminApi.updateManageProvider(id, payload);
      showSuccessToast("Prestataire mis à jour");
      await load();
      return true;
    } catch (e: any) {
      showErrorToast(e.response?.data?.message || "La modification n’a pas été enregistrée.");
      return false;
    }
  };

  const catalog = useMemo(() => types.map((t) => ({ slug: t.slug, label: t.label })), [types]);
  const status = (p: any) => <span className={`dk-tag is-${p.status}`}>{STATUS[p.status] || p.status}</span>;
  const city = (p: any) => p.city || p.user?.city || "";

  return (
    <>
      <DataTable
        name="nolva-prestataires"
        rows={rows}
        total={total}
        error={error}
        empty={<p>Aucun prestataire inscrit.</p>}
        actions={
          <button type="button" className="dk-btn" onClick={load}>
            <i className="fi fi-rr-refresh" aria-hidden="true" /> Actualiser
          </button>
        }
        filters={[
          { key: "type", label: "Tous les métiers", options: types.map((t) => [t.slug, t.label] as [string, string]), value: (p: any) => p.type },
          { key: "status", label: "Tous les statuts", options: Object.entries(STATUS), value: (p: any) => p.status },
          { key: "verified", label: "Vérifiés ou non", options: [["1", "Vérifiés"], ["0", "Non vérifiés"]], value: (p: any) => (verified(p) ? "1" : "0") },
        ]}
        columns={[
          { key: "name", label: "Prestataire", value: (p: any) => getProviderLabel(p), text: (p: any) => `${getProviderLabel(p)} (${getProviderTypeLabel(p, catalog)})`, render: (p: any) => <Person name={getProviderLabel(p)} sub={getProviderTypeLabel(p, catalog)} /> },
          { key: "city", label: "Ville", value: city, render: (p: any) => city(p) || "—" },
          { key: "points", label: "Points", num: true, value: points },
          { key: "available", label: "Disponible", value: (p: any) => (available(p) ? "Oui" : "Non") },
          { key: "verified", label: "Vérification", value: (p: any) => (verified(p) ? "Vérifié" : "Non vérifié"), render: (p: any) => <span className={`dk-tag${verified(p) ? " is-confirmed" : ""}`}>{verified(p) ? "Vérifié" : "Non vérifié"}</span> },
          { key: "status", label: "Statut", value: (p: any) => STATUS[p.status] || p.status, render: status },
          {
            key: "actions",
            label: "",
            render: (p: any) => (
              <RowMenu
                label={`Actions sur ${getProviderLabel(p)}`}
                items={[
                  { label: "Voir la fiche publique", icon: "fi-rr-eye", href: `/prestataires/${p.id}` },
                  { label: verified(p) ? "Retirer la vérification" : "Vérifier le profil", icon: "fi-rr-shield-check", onClick: () => update(p.id, { is_verified: !verified(p) }) },
                  { label: available(p) ? "Marquer indisponible" : "Marquer disponible", icon: "fi-rr-calendar", onClick: () => update(p.id, { is_available: !available(p) }) },
                  { label: "Ajouter des points", icon: "fi-rr-star", onClick: () => setPointsFor(p) },
                  p.status === "active"
                    ? { label: "Désactiver le compte", icon: "fi-rr-lock", danger: true, onClick: () => update(p.id, { status: "inactive" }) }
                    : { label: "Activer le compte", icon: "fi-rr-check", onClick: () => update(p.id, { status: "active" }) },
                ]}
              />
            ),
          },
        ]}
        detail={(p: any) => ({
          title: getProviderLabel(p),
          sub: status(p),
          fields: [
            ["Métier", getProviderTypeLabel(p, catalog)],
            ["Spécialité", p.specialty],
            ["Ville", city(p)],
            ["Responsable", `${p.user?.firstName || ""} ${p.user?.lastName || ""}`.trim()],
            ["E-mail", p.user?.email],
            ["Téléphone", p.user?.phone],
            ["Vérification", verified(p) ? "Vérifié" : "Non vérifié"],
            ["Disponible", available(p) ? "Oui" : "Non"],
            ["Points", String(points(p))],
          ],
        })}
      />
      {pointsFor && (
        <AskDialog
          title="Ajouter des points"
          text={`${getProviderLabel(pointsFor)} a ${points(pointsFor)} points.`}
          label="Nombre de points à ajouter"
          type="number"
          confirm="Ajouter"
          check={(v) => (Number.isInteger(Number(v)) && Number(v) > 0 ? "" : "Indiquez un nombre entier supérieur à 0.")}
          onConfirm={(v) => update(pointsFor.id, { rating_points_delta: Number(v) })}
          onClose={() => setPointsFor(null)}
        />
      )}
    </>
  );
};

export default AdminDirectoryProviders;
