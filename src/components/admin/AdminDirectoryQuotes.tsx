"use client";
import { Person } from "../dashkit/blocks";
import { useCallback, useEffect, useState } from "react";
import { adminApi } from "@/lib/api";
import { useEventTypes, getTypeLabel } from "@/lib/useCatalog";
import { getProviderLabel } from "@/lib/providerUtils";
import { showErrorToast, showSuccessToast } from "../toast-popup/Toastify";
import { AskDialog, DataTable, RowMenu, fetchAll } from "../dashkit/table";

const STATUS: Record<string, string> = {
  pending: "En attente",
  negotiating: "En discussion",
  accepted: "Accepté, à payer",
  paid: "Payé",
  declined: "Refusé",
  completed: "Terminé",
  cancelled: "Annulé",
};
const clientName = (u: any) => `${u?.firstName || u?.first_name || ""} ${u?.lastName || u?.last_name || ""}`.trim() || u?.email || "—";
const day = (v?: string | null) => (v ? new Date(v).toLocaleDateString("fr-FR") : "—");
const when = (q: any) => q.eventDate || q.event_date || "";
const made = (q: any) => q.createdAt || q.created_at || "";

const AdminDirectoryQuotes = () => {
  const { types } = useEventTypes();
  const [rows, setRows] = useState<any[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetchAll(adminApi.listManageQuoteRequests, { limit: 100 });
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

  const save = async (status: string) => {
    try {
      await adminApi.updateManageQuoteRequest(edit.id, { status });
      showSuccessToast("Statut du devis modifié");
      await load();
      return true;
    } catch (e: any) {
      showErrorToast(e.response?.data?.message || "Le statut n’a pas été modifié.");
      return false;
    }
  };

  const type = (q: any) => {
    const slug = q.eventType || q.event_type;
    return slug ? getTypeLabel(types, slug) : "—";
  };
  const tag = (q: any) => <span className={`dk-tag is-${q.status}`}>{STATUS[q.status] || q.status}</span>;

  return (
    <>
      <DataTable
        name="nolva-devis"
        rows={rows}
        total={total}
        error={error}
        empty={<p>Aucune demande de devis pour le moment.</p>}
        actions={
          <button type="button" className="dk-btn" onClick={load}>
            <i className="fi fi-rr-refresh" aria-hidden="true" /> Actualiser
          </button>
        }
        filters={[
          { key: "status", label: "Tous les statuts", options: Object.entries(STATUS), value: (q: any) => q.status },
          { key: "type", label: "Tous les événements", options: types.map((t) => [t.slug, t.label] as [string, string]), value: (q: any) => q.eventType || q.event_type },
        ]}
        columns={[
          { key: "id", label: "N°", value: (q: any) => q.id },
          { key: "made", label: "Reçu le", value: made, text: (q: any) => day(made(q)) },
          { key: "client", label: "Client", value: (q: any) => clientName(q.user), render: (q: any) => <Person name={clientName(q.user)} /> },
          { key: "provider", label: "Prestataire", value: (q: any) => (q.provider ? getProviderLabel(q.provider) : "—") },
          { key: "type", label: "Événement", value: type },
          { key: "when", label: "Date prévue", value: when, text: (q: any) => day(when(q)) },
          { key: "status", label: "Statut", value: (q: any) => STATUS[q.status] || q.status, render: tag },
          { key: "actions", label: "", render: (q: any) => <RowMenu label={`Actions sur le devis ${q.id}`} items={[{ label: "Corriger le statut", icon: "fi-rr-edit", onClick: () => setEdit(q) }]} /> },
        ]}
        detail={(q: any) => ({
          title: `Devis n° ${q.id}`,
          sub: tag(q),
          fields: [
            ["Client", clientName(q.user)],
            ["E-mail", q.user?.email],
            ["Téléphone", q.user?.phone],
            ["Prestataire", q.provider ? getProviderLabel(q.provider) : ""],
            ["Événement", type(q)],
            ["Date prévue", day(when(q))],
            ["Lieu", q.location],
            ["Message", q.message],
            ["Reçu le", day(made(q))],
          ],
        })}
      />
      {edit && (
        <AskDialog
          title={`Corriger le statut du devis n° ${edit.id}`}
          text="À utiliser en cas de litige ou d’erreur : le prestataire traite normalement la demande lui-même."
          label="Nouveau statut"
          options={Object.entries(STATUS)}
          initial={edit.status}
          confirm="Enregistrer"
          onConfirm={save}
          onClose={() => setEdit(null)}
        />
      )}
    </>
  );
};

export default AdminDirectoryQuotes;
