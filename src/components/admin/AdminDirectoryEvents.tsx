"use client";
import { useCallback, useEffect, useState } from "react";
import { adminApi } from "@/lib/api";
import { useEventTypes, getTypeLabel } from "@/lib/useCatalog";
import { showErrorToast, showSuccessToast } from "../toast-popup/Toastify";
import { toBooleanFlag } from "@/lib/providerDisplay";
import { AskDialog, DataTable, RowMenu, fetchAll } from "../dashkit/table";

const STATUS: Record<string, string> = { upcoming: "À venir", ongoing: "En cours", completed: "Terminé", cancelled: "Annulé" };
const when = (ev: any) => ev.eventDate || ev.event_date || "";
const day = (v: string) => (v ? new Date(v).toLocaleDateString("fr-FR") : "—");
const isOk = (ev: any) => toBooleanFlag(ev.isApproved ?? ev.is_approved);
const isTop = (ev: any) => toBooleanFlag(ev.isFeatured ?? ev.is_featured);
const isOpen = (ev: any) => toBooleanFlag(ev.isPublic ?? ev.is_public ?? true);
const organizer = (o: any) => `${o?.firstName || o?.first_name || ""} ${o?.lastName || o?.last_name || ""}`.trim() || o?.email || "—";

type Ask = { kind: "reject" | "hide" | "cancel"; ev: any };

const AdminDirectoryEvents = ({ onChange }: { onChange?: () => void }) => {
  const { types: eventTypes } = useEventTypes();
  const [sub, setSub] = useState<"validation" | "all">("validation");
  const [pending, setPending] = useState<any[] | null>(null);
  const [rows, setRows] = useState<any[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [ask, setAsk] = useState<Ask | null>(null);
  const [detailTarget, setDetailTarget] = useState<any | null>(null);

  const load = useCallback(async () => {
    const [p, a] = await Promise.allSettled([adminApi.pendingEvents(), fetchAll(adminApi.listManageEvents, { limit: 100 })]);
    if (p.status === "fulfilled") setPending(p.value.data || []);
    else setPending((old) => old || []);
    if (a.status === "fulfilled") {
      setRows(a.value.rows);
      setTotal(a.value.total);
    } else setRows((old) => old || []);
    setError(p.status === "rejected" || a.status === "rejected" ? "Une partie de la liste n’a pas pu être chargée. Réessayez avec « Actualiser »." : "");
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const run = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      showSuccessToast(done);
      await load();
      onChange?.();
      return true;
    } catch (e: any) {
      showErrorToast(e.response?.data?.message || "L’action n’a pas abouti.");
      return false;
    }
  };
  const approve = (ev: any) => run(() => adminApi.approveEvent(ev.id), "Événement validé");

  const type = (ev: any) => {
    const slug = ev.eventType || ev.event_type;
    return slug ? getTypeLabel(eventTypes, slug) : "—";
  };
  const base = [
    { key: "title", label: "Événement", value: (ev: any) => ev.title, render: (ev: any) => <strong>{ev.title}</strong> },
    { key: "type", label: "Type", value: type },
    { key: "org", label: "Organisateur", value: (ev: any) => organizer(ev.organizer) },
    { key: "date", label: "Date", value: when, text: (ev: any) => day(when(ev)) },
    { key: "city", label: "Ville", value: (ev: any) => ev.city || "", render: (ev: any) => ev.city || "—" },
  ];
  const refresh = (
    <button type="button" className="dk-btn" onClick={load}>
      <i className="fi fi-rr-refresh" aria-hidden="true" /> Actualiser
    </button>
  );
  const typeFilter = { key: "type", label: "Tous les types", options: eventTypes.map((t) => [t.slug, t.label] as [string, string]), value: (ev: any) => ev.eventType || ev.event_type };

  return (
    <div>
      <div className="dk-period">
        <div className="dk-seg" role="group" aria-label="Liste affichée">
          <button type="button" aria-pressed={sub === "validation"} onClick={() => setSub("validation")}>
            À valider{pending?.length ? ` (${pending.length})` : ""}
          </button>
          <button type="button" aria-pressed={sub === "all"} onClick={() => setSub("all")}>
            Tous les événements
          </button>
        </div>
      </div>

      {sub === "validation" ? (
        <DataTable
          key="validation"
          name="nolva-evenements-a-valider"
          rows={pending}
          error={error}
          empty={<p>Aucun événement en attente de validation.</p>}
          actions={refresh}
          filters={[typeFilter]}
          columns={[
            ...base,
            {
              key: "actions",
              label: "",
              render: (ev: any) => (
                <div className="dk-row-actions">
                  <button type="button" className="dk-btn is-main" onClick={() => approve(ev)}>
                    Valider
                  </button>
                  <button type="button" className="dk-btn" onClick={() => setDetailTarget(ev)}>
                    Examiner
                  </button>
                  <button type="button" className="dk-btn is-danger" onClick={() => setAsk({ kind: "reject", ev })}>
                    Refuser
                  </button>
                </div>
              ),
            },
          ]}
        />
      ) : (
        <DataTable
          key="all"
          name="nolva-evenements"
          rows={rows}
          total={total}
          error={error}
          empty={<p>Aucun événement créé.</p>}
          actions={refresh}
          filters={[
            typeFilter,
            { key: "status", label: "Tous les statuts", options: Object.entries(STATUS), value: (ev: any) => ev.status },
            { key: "ok", label: "Validés ou non", options: [["1", "Validés"], ["0", "Non validés"]], value: (ev: any) => (isOk(ev) ? "1" : "0") },
          ]}
          columns={[
            ...base,
            { key: "ok", label: "Validation", value: (ev: any) => (isOk(ev) ? "Validé" : "Non validé"), render: (ev: any) => <span className={`dk-tag is-${isOk(ev) ? "confirmed" : "pending"}`}>{isOk(ev) ? "Validé" : "Non validé"}</span> },
            { key: "status", label: "Statut", value: (ev: any) => STATUS[ev.status] || ev.status, render: (ev: any) => <span className={`dk-tag is-${ev.status}`}>{STATUS[ev.status] || ev.status}</span> },
            { key: "top", label: "En avant", value: (ev: any) => (isTop(ev) ? "Oui" : "Non") },
            {
              key: "actions",
              label: "",
              render: (ev: any) => (
                <div className="dk-row-actions">
                  <button type="button" className="dk-btn" onClick={() => setDetailTarget(ev)}>
                    Détails
                  </button>
                  <RowMenu
                    label={`Actions sur ${ev.title}`}
                    items={[
                      isOk(ev) && { label: "Voir la page publique", icon: "fi-rr-eye", href: `/evenements/${ev.id}` },
                      !isOk(ev) && ev.status !== "cancelled" && { label: "Valider", icon: "fi-rr-check", onClick: () => approve(ev) },
                      !isOk(ev) && ev.status !== "cancelled" && { label: "Refuser", icon: "fi-rr-cross-small", danger: true, onClick: () => setAsk({ kind: "reject", ev }) },
                      isOk(ev) && {
                        label: isTop(ev) ? "Retirer de la mise en avant" : "Mettre en avant",
                        icon: "fi-rr-star",
                        onClick: () => run(() => adminApi.updateManageEvent(ev.id, { is_featured: !isTop(ev), featured_order: isTop(ev) ? 0 : 100 }), isTop(ev) ? "Mise en avant retirée" : "Événement mis en avant"),
                      },
                      isOk(ev) && isOpen(ev) && { label: "Masquer du public", icon: "fi-rr-eye-crossed", onClick: () => setAsk({ kind: "hide", ev }) },
                      ev.status !== "cancelled" && { label: "Annuler l’événement", icon: "fi-rr-ban", danger: true, onClick: () => setAsk({ kind: "cancel", ev }) },
                    ]}
                  />
                </div>
              ),
            },
          ]}
        />
      )}

      {ask?.kind === "reject" && (
        <AskDialog
          title="Refuser l’événement"
          text={ask.ev.title}
          label="Motif du refus, envoyé à l’organisateur"
          type="textarea"
          confirm="Confirmer le refus"
          danger
          check={(v) => (v.trim().length < 5 ? "Indiquez un motif d’au moins 5 caractères." : "")}
          onConfirm={(v) => run(() => adminApi.rejectEvent(ask.ev.id, { note: v.trim() }), "Événement refusé, organisateur prévenu")}
          onClose={() => setAsk(null)}
        />
      )}
      {ask?.kind === "hide" && (
        <AskDialog title="Masquer l’événement ?" text={`« ${ask.ev.title} » n’apparaîtra plus sur le site.`} confirm="Masquer" onConfirm={() => run(() => adminApi.updateManageEvent(ask.ev.id, { is_public: false }), "Événement masqué")} onClose={() => setAsk(null)} />
      )}
      {ask?.kind === "cancel" && (
        <AskDialog title="Annuler l’événement ?" text={`« ${ask.ev.title} » sera marqué comme annulé.`} confirm="Annuler l’événement" danger onConfirm={() => run(() => adminApi.updateManageEvent(ask.ev.id, { status: "cancelled" }), "Événement annulé")} onClose={() => setAsk(null)} />
      )}

      {detailTarget && (
        <div
          className="modal d-block"
          style={{ background: "rgba(0,0,0,0.45)" }}
          role="dialog"
        >
          <div
            className="modal-dialog modal-lg"
            style={{
              height: "auto",
              width: "min(960px, 94vw)",
              maxWidth: "min(960px, 94vw)",
              maxHeight: "92vh",
              overflowY: "auto",
              padding: 0,
            }}
          >
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Détails de l&apos;événement</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setDetailTarget(null)}
                />
              </div>
              <div className="modal-body">
                <EventDetailPreview event={detailTarget} eventTypes={eventTypes} />
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setDetailTarget(null)}
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const EventDetailPreview = ({ event, eventTypes }: { event: any; eventTypes: any[] }) => {
  const dateStr = event.eventDate || event.event_date;
  const slug = event.eventType || event.event_type;
  const ok = toBooleanFlag(event.isApproved ?? event.is_approved);
  const image = event.image || event.cover_image;
  const org = event.organizer;
  const orgName = org
    ? `${org.firstName || org.first_name || ""} ${org.lastName || org.last_name || ""}`.trim() ||
      org.email ||
      "—"
    : "—";
  const tickets: any[] = event.ticketTypes || event.ticket_types || [];
  const ticketCount = Number(event.ticketCount ?? event.ticket_count ?? 0);
  const ticketsSold = Number(event.ticketsSold ?? event.tickets_sold ?? 0);
  const expectedParticipants = Number(
    event.expectedParticipants ?? event.expected_participants ?? 0
  );
  const registrationsCount = Number(
    event.registrationsCount ?? event.registrations_count ?? 0
  );
  const hasTickets = tickets.length > 0;
  const allFree =
    tickets.length > 0
      ? tickets.every((t) => Number(t.price ?? t.ticket_price ?? 0) <= 0)
      : Number(event.ticketPrice ?? event.ticket_price ?? 0) <= 0;

  return (
    <div>
      <div className="row g-3">
        <div className="col-md-5">
          {image ? (
            <img
              src={image}
              alt={event.title}
              style={{
                width: "100%",
                maxHeight: 300,
                objectFit: "cover",
                borderRadius: 8,
                border: "1px solid #eee",
              }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: 200,
                borderRadius: 8,
                background: "linear-gradient(135deg,#f3f4f6,#e5e7eb)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#9ca3af",
                fontSize: 48,
              }}
            >
              <i className="fi fi-rr-calendar"></i>
            </div>
          )}
          <div className="d-flex flex-wrap gap-2 mt-3">
            <span className={`badge ${ok ? "bg-success" : "bg-warning text-dark"}`}>
              {ok ? "Validé" : "Non validé"}
            </span>
            <span className="badge bg-secondary">
              {event.status === "upcoming"
                ? "À venir"
                : event.status === "ongoing"
                  ? "En cours"
                  : event.status === "completed"
                    ? "Terminé"
                    : event.status === "cancelled"
                      ? "Annulé"
                      : event.status}
            </span>
            {allFree && <span className="badge bg-info text-dark">Gratuit</span>}
          </div>
        </div>
        <div className="col-md-7">
          <h5 className="mb-1">{event.title}</h5>
          <div className="small text-muted mb-2">
            {slug ? getTypeLabel(eventTypes, slug) : "—"} · #{event.id}
          </div>
          <ul className="list-unstyled small mb-3" style={{ lineHeight: 1.9 }}>
            <li>
              <i className="fi fi-rr-calendar me-2" style={{ color: "var(--nolva-red)" }}></i>
              <strong>Date :</strong>{" "}
              {dateStr ? new Date(dateStr).toLocaleString("fr-FR") : "—"}
            </li>
            <li>
              <i className="fi fi-rr-marker me-2" style={{ color: "var(--nolva-red)" }}></i>
              <strong>Lieu :</strong> {event.location || "—"}
            </li>
            <li>
              <i className="fi fi-rr-map me-2" style={{ color: "var(--nolva-red)" }}></i>
              <strong>Ville :</strong> {event.city || "—"}
            </li>
            <li>
              <i className="fi fi-rr-user me-2" style={{ color: "var(--nolva-red)" }}></i>
              <strong>Organisateur :</strong> {orgName}
            </li>
            {org && (org.email || org.phone) && (
              <li>
                <i className="fi fi-rr-envelope me-2" style={{ color: "var(--nolva-red)" }}></i>
                <strong>Contact :</strong>{" "}
                {[org.email, org.phone].filter(Boolean).join(" · ")}
              </li>
            )}
            {event.rejectionReason || event.rejection_reason ? (
              <li className="text-danger">
                <i className="fi fi-rr-info me-2"></i>
                <strong>Motif refus :</strong> {event.rejectionReason || event.rejection_reason}
              </li>
            ) : null}
          </ul>
          {event.description && (
            <p
              className="small mb-0"
              style={{ color: "#4b5966", whiteSpace: "pre-line", lineHeight: 1.7 }}
            >
              <strong>Description :</strong>
              <br />
              {event.description}
            </p>
          )}
        </div>
      </div>

      <hr />
      <h6 className="fw-semibold mb-2">Billets</h6>
      {hasTickets ? (
        <table className="table table-sm table-bordered align-middle mb-2">
          <thead className="table-light">
            <tr>
              <th>Type</th>
              <th>Prix</th>
              <th>Places</th>
              <th>Vendus</th>
              <th>Restantes</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((t: any) => {
              const price = Number(t.price ?? t.ticket_price ?? 0);
              const quantity = Number(t.quantity ?? 0);
              const sold = Number(t.sold ?? 0);
              const remaining = quantity > 0 ? Math.max(0, quantity - sold) : 999999;
              return (
                <tr key={t.id}>
                  <td>{t.label}</td>
                  <td>
                    {price > 0 ? `${price.toLocaleString("fr-FR")} FCFA` : "Gratuit"}
                  </td>
                  <td>{quantity > 0 ? quantity : "Illimité"}</td>
                  <td>{sold}</td>
                  <td>{remaining === 999999 ? "Illimité" : remaining}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="small text-muted mb-2">
          {allFree
            ? "Événement gratuit — les visiteurs s'inscrivent directement (nom, prénom, numéro)."
            : "Aucun type de billet déclaré."}
        </p>
      )}
      <div className="small text-muted">
        Total places :{" "}
        {hasTickets ? ticketCount : expectedParticipants > 0 ? expectedParticipants : "Illimité"}{" "}
        · Vendus : {ticketsSold}
        {!hasTickets && (expectedParticipants > 0 || registrationsCount > 0)
          ? ` · Inscrits : ${registrationsCount}`
          : ""}
      </div>
    </div>
  );
};

export default AdminDirectoryEvents;
