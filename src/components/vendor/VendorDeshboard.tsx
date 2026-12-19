"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/store";
import { providersApi, quoteRequestsApi, reservationsApi } from "@/lib/api";
import { downloadPaymentProof } from "@/lib/downloadPaymentProof";
import { BOOKING_LABELS, QUOTE_LABELS, statsApi } from "@/lib/stats";
import { useEventTypes, useProviderTypes } from "@/lib/useCatalog";
import NolvaContractDownloadButton from "@/components/legal/NolvaContractDownloadButton";
import ProfileCompletion from "@/components/user-profile/ProfileCompletion";
import ProviderProfileForm from "@/components/user-profile/ProviderProfileForm";
import { Bars, C, Donut, Funnel, fmt, money } from "../dashkit/charts";
import { providerNav } from "../dashkit/shell";
import { DataTable, RowMenu, fetchAll } from "../dashkit/table";
import { Card, DashShell, KpiCard, PeriodBar, StatsFrame, TodoList, TrendCard, useStats, useTab } from "../dashkit/kit";

const TABS = ["overview", "quotes", "bookings", "income", "profile"];
const TITLES: Record<string, [string, string]> = {
  overview: ["Tableau de bord", "Votre activité sur NOLVA."],
  quotes: ["Demandes de devis", "Répondez vite : un client compare souvent plusieurs prestataires."],
  bookings: ["Réservations", "Les prestations réservées et leur paiement."],
  income: ["Revenus", "Ce que vous avez gagné, ce qui est disponible et ce qui a été versé."],
  profile: ["Ma fiche prestataire", "Ce que les clients voient : présentation, offres, photos et disponibilités."],
};
const QUOTE_ONE: Record<string, string> = { pending: "En attente", negotiating: "En discussion", accepted: "Accepté, à payer", paid: "Payé", completed: "Terminé", declined: "Refusé", cancelled: "Annulé" };
const BOOKING_ONE: Record<string, string> = { pending: "En attente", confirmed: "Confirmée", completed: "Terminée", cancelled: "Annulée", disputed: "En litige" };
const PAY_ONE: Record<string, string> = { unpaid: "Non payé", deposit_paid: "Acompte payé", fully_paid: "Payé", refunded: "Remboursé" };

const clientName = (u: any) => `${u?.firstName || u?.first_name || ""} ${u?.lastName || u?.last_name || ""}`.trim() || "Client";
const day = (v?: string | null) => (v ? new Date(v).toLocaleDateString("fr-FR") : "—");
const avatarOf = (p: any, user: any) => {
  const src = p?.profilePhoto || p?.profile_photo || user?.avatar || "";
  return !src ? "" : /^(data:|https?:|\/)/.test(src) ? src : `/${src}`;
};

/** Liste complète provenant de l'API. */
function useRows(fetcher: (params: any) => Promise<any>) {
  const [state, setState] = useState<{ rows: any[] | null; total: number; error: string }>({ rows: null, total: 0, error: "" });
  useEffect(() => {
    let live = true;
    fetchAll(fetcher)
      .then((r) => live && setState({ ...r, error: "" }))
      .catch(() => live && setState({ rows: [], total: 0, error: "Chargement impossible. Réessayez dans un instant." }));
    return () => {
      live = false;
    };
  }, [fetcher]);
  return state;
}

function Overview({ go, typeLabel }: { go: (t: string) => void; typeLabel: (s: string) => string }) {
  const { range, setRange, data: d, busy, error, reload } = useStats(statsApi.provider);
  return (
    <>
      <PeriodBar range={range} setRange={setRange} group={d?.period.group} busy={busy} onReload={reload} />
      <StatsFrame busy={busy} error={error} ready={!!d}>
        {d && (
          <>
            <div className="dk-kpis">
              <KpiCard label="Vues du profil" icon="fi-rr-eye" kpi={d.kpis.views} spark={d.series.views} />
              <KpiCard label="Clics sur les offres" icon="fi-rr-cursor-finger" kpi={d.kpis.offer_clicks} spark={d.series.offer_clicks} />
              <KpiCard label="Demandes reçues" icon="fi-rr-inbox" kpi={d.kpis.quotes} spark={d.series.quotes} onClick={() => go("quotes")} />
              <KpiCard label="Réservations" icon="fi-rr-calendar-check" kpi={d.kpis.bookings} spark={d.series.bookings} onClick={() => go("bookings")} />
              <KpiCard label="Revenus nets" icon="fi-rr-coins" kpi={d.kpis.income} format={money} spark={d.series.income} onClick={() => go("income")} />
            </div>
            <div className="dk-grid">
              <TrendCard
                span={2}
                title="Vues du profil et demandes"
                keys={d.buckets}
                group={d.period.group}
                series={[
                  { name: "Vues du profil", color: C.violet, values: d.series.views },
                  { name: "Demandes reçues", color: C.gold, values: d.series.quotes },
                ]}
                file="mes-vues"
              />
              <Card title="À faire">
                <TodoList
                  items={[
                    { label: "Demandes à traiter", count: d.to_answer, icon: "fi-rr-comment-alt", onClick: () => go("quotes") },
                    { label: "Profil à compléter", count: d.profile.score < 100 ? 1 : 0, icon: "fi-rr-edit", hint: `Complété à ${d.profile.score} %`, onClick: () => go("profile") },
                  ]}
                />
              </Card>

              <Balance d={d} />

              <Card title="De la vue à la réservation" sub="Sur la période">
                <Funnel
                  steps={[
                    { label: "Vues du profil", value: d.kpis.views.value },
                    { label: "Demandes reçues", value: d.kpis.quotes.value },
                    { label: "Devis acceptés", value: d.kpis.quotes_won.value },
                  ]}
                />
              </Card>
              <Card title="Demandes par statut" sub="Sur la période">
                <Donut items={d.breakdowns.quotes} labels={QUOTE_LABELS} total="demandes" />
              </Card>
              <Card title="Types d’événements demandés" sub="Sur la période">
                <Bars items={d.breakdowns.event_types.map((i: any) => ({ key: typeLabel(i.key), value: i.value }))} />
              </Card>

              <Card span={3} title="Prochaines prestations" action={<button type="button" className="dk-link" onClick={() => go("bookings")}>Toutes les réservations</button>}>
                {d.upcoming.length ? (
                  <ul className="dk-list">
                    {d.upcoming.map((u: any) => {
                      const at = new Date(`${u.event_date}T12:00:00Z`);
                      return (
                        <li key={u.id}>
                          <span className="dk-day">
                            <b>{at.getUTCDate()}</b>
                            {at.toLocaleDateString("fr-FR", { month: "short", timeZone: "UTC" })}
                          </span>
                          <div>
                            {typeLabel(u.event_type)} · {u.client}
                            <small>
                              {u.location || "Lieu à préciser"} · {BOOKING_ONE[u.status] || u.status}
                            </small>
                          </div>
                          <strong>{money(u.total_amount)}</strong>
                          <Link className="dk-link" href={`/devis/${u.quote_request_id}`}>
                            Ouvrir
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="dk-empty">Aucune prestation à venir.</p>
                )}
              </Card>
            </div>
          </>
        )}
      </StatsFrame>
    </>
  );
}

function Balance({ d }: { d: any }) {
  return (
    <Card span={3} title="Mon argent" sub="Montants nets, frais NOLVA déduits. Toutes périodes confondues.">
      <div className="dk-money">
        <div>
          <span>En attente</span>
          <strong>{money(d.balance.pending)}</strong>
          <small>Paiement sécurisé, libéré après la prestation</small>
        </div>
        <div>
          <span>Disponible</span>
          <strong>{money(d.balance.available)}</strong>
          <small>Prestation validée, versement à venir</small>
        </div>
        <div>
          <span>Déjà versé</span>
          <strong>{money(d.balance.paid_out)}</strong>
          <small>Envoyé sur votre compte</small>
        </div>
        {d.balance.disputed > 0 && (
          <div>
            <span>En litige</span>
            <strong>{money(d.balance.disputed)}</strong>
            <small>Bloqué jusqu’à la décision de NOLVA</small>
          </div>
        )}
      </div>
    </Card>
  );
}

function Income() {
  const { range, setRange, data: d, busy, error, reload } = useStats(statsApi.provider, "365");
  return (
    <>
      <PeriodBar range={range} setRange={setRange} group={d?.period.group} busy={busy} onReload={reload} />
      <StatsFrame busy={busy} error={error} ready={!!d}>
        {d && (
          <div className="dk-grid">
            <Balance d={d} />
            <TrendCard span={2} title="Revenus nets" sub="Paiements reçus, frais NOLVA déduits." type="bars" format={money} keys={d.buckets} group={d.period.group} series={[{ name: "Revenus nets", color: C.violet, values: d.series.income }]} file="mes-revenus" />
            <Card title="Réservations par statut" sub="Sur la période">
              <Donut items={d.breakdowns.bookings} labels={BOOKING_LABELS} total="réservations" />
            </Card>
          </div>
        )}
      </StatsFrame>
    </>
  );
}

const priceOf = (q: any) => Number(q.agreedPrice ?? q.proposedPrice ?? q.budget ?? 0);

function Quotes({ typeLabel }: { typeLabel: (s: string) => string }) {
  const { rows, total, error } = useRows(quoteRequestsApi.providerRequests);
  return (
    <DataTable
      name="mes-demandes-de-devis"
      rows={rows}
      total={total}
      error={error}
      empty={<p>Aucune demande pour le moment. Complétez votre fiche pour être mieux trouvé.</p>}
      filters={[{ key: "status", label: "Tous les statuts", options: ["pending", "negotiating", "accepted", "paid", "declined"].map((k) => [k, QUOTE_ONE[k]] as [string, string]), value: (q: any) => q.status }]}
      columns={[
        { key: "received", label: "Reçue le", value: (q: any) => q.createdAt || "", text: (q: any) => day(q.createdAt) },
        { key: "client", label: "Client", value: (q: any) => clientName(q.user) },
        { key: "type", label: "Événement", value: (q: any) => typeLabel(q.eventType) },
        { key: "date", label: "Date prévue", value: (q: any) => q.eventDate || "", text: (q: any) => day(q.eventDate) },
        { key: "place", label: "Lieu", value: (q: any) => q.location || "" },
        { key: "price", label: "Montant", num: true, value: priceOf, render: (q: any) => (priceOf(q) ? money(priceOf(q)) : "À définir") },
        { key: "status", label: "Statut", value: (q: any) => QUOTE_ONE[q.status] || q.status, render: (q: any) => <span className={`dk-tag is-${q.status}`}>{QUOTE_ONE[q.status] || q.status}</span> },
        {
          key: "open",
          label: "",
          render: (q: any) => (
            <Link className={`dk-btn${["pending", "negotiating"].includes(q.status) ? " is-main" : ""}`} href={`/devis/${q.id}`}>
              {["pending", "negotiating"].includes(q.status) ? "Répondre" : "Ouvrir"}
            </Link>
          ),
        },
      ]}
    />
  );
}

function Bookings() {
  const { rows, total, error } = useRows(reservationsApi.providerReservations);
  const proof = (r: any) => {
    const t = r.payment_transaction;
    downloadPaymentProof({
      title: "Trace paiement prestation NOLVA",
      subtitle: clientName(r.user),
      fileName: t?.proofCode || `prestation-${r.id}`,
      qrCode: t?.proofQrCode,
      fields: [
        { label: "Justificatif unique", value: t?.proofCode },
        { label: "Numéro de transaction", value: t?.reference },
        { label: "Client", value: clientName(r.user) },
        { label: "Montant", value: money(Number(r.totalAmount)) },
        { label: "Paiement", value: PAY_ONE[r.paymentStatus] || r.paymentStatus },
        { label: "Statut", value: BOOKING_ONE[r.status] || r.status },
        { label: "QR code unique", value: t?.proofQrCode },
      ],
    });
  };
  return (
    <DataTable
      name="mes-reservations"
      rows={rows}
      total={total}
      error={error}
      empty={<p>Aucune réservation pour le moment.</p>}
      filters={[
        { key: "status", label: "Tous les statuts", options: Object.entries(BOOKING_ONE), value: (r: any) => r.status },
        { key: "pay", label: "Tous les paiements", options: Object.entries(PAY_ONE), value: (r: any) => r.paymentStatus },
      ]}
      columns={[
        { key: "date", label: "Créée le", value: (r: any) => r.createdAt || "", text: (r: any) => day(r.createdAt) },
        { key: "client", label: "Client", value: (r: any) => clientName(r.user) },
        { key: "phone", label: "Téléphone", value: (r: any) => r.user?.phone || "" },
        { key: "amount", label: "Montant", num: true, value: (r: any) => Number(r.totalAmount || 0), render: (r: any) => money(Number(r.totalAmount)) },
        { key: "pay", label: "Paiement", value: (r: any) => PAY_ONE[r.paymentStatus] || r.paymentStatus, render: (r: any) => <span className={`dk-tag is-${r.paymentStatus}`}>{PAY_ONE[r.paymentStatus] || r.paymentStatus}</span> },
        { key: "status", label: "Statut", value: (r: any) => BOOKING_ONE[r.status] || r.status, render: (r: any) => <span className={`dk-tag is-${r.status}`}>{BOOKING_ONE[r.status] || r.status}</span> },
        {
          key: "actions",
          label: "",
          render: (r: any) => (
            <RowMenu
              label={`Actions sur la réservation de ${clientName(r.user)}`}
              items={[
                r.quoteRequestId && { label: "Ouvrir les échanges", icon: "fi-rr-comment-alt", href: `/devis/${r.quoteRequestId}` },
                r.payment_transaction?.proofCode && { label: "Télécharger le justificatif", icon: "fi-rr-download", onClick: () => proof(r) },
              ]}
            />
          ),
        },
      ]}
      detail={(r: any) => ({
        title: clientName(r.user),
        sub: <span className={`dk-tag is-${r.status}`}>{BOOKING_ONE[r.status] || r.status}</span>,
        fields: [
          ["Téléphone", r.user?.phone],
          ["E-mail", r.user?.email],
          ["Montant", money(Number(r.totalAmount))],
          ["Acompte", money(Number(r.depositAmount))],
          ["Paiement", PAY_ONE[r.paymentStatus] || r.paymentStatus],
          ["Transaction", r.payment_transaction?.reference],
          ["Créée le", day(r.createdAt)],
        ],
        footer: (
          <>
            {r.quoteRequestId && (
              <Link className="dk-btn is-main" href={`/devis/${r.quoteRequestId}`}>
                Ouvrir les échanges
              </Link>
            )}
            {["deposit_paid", "fully_paid"].includes(r.paymentStatus) && <NolvaContractDownloadButton actorLabel="prestataire" className="dk-btn" label="Contrat" />}
          </>
        ),
      })}
    />
  );
}

export default function VendorDeshboard() {
  const user: any = useSelector((s: RootState) => s.auth.user);
  const isAuthenticated = useSelector((s: RootState) => s.auth.isAuthenticated);
  const allowed = isAuthenticated && user?.role === "provider";
  const [tab, go] = useTab(TABS, "overview");
  const [provider, setProvider] = useState<any>(null);
  const [todo, setTodo] = useState(0);
  const { types } = useProviderTypes();
  const { types: eventTypes } = useEventTypes();

  useEffect(() => {
    if (!allowed) return;
    providersApi.myProfile().then((r) => setProvider(r.data)).catch(() => null);
    const t = new Date().toISOString().slice(0, 10);
    statsApi.provider({ from: t, to: t }).then((r) => setTodo(r.data.to_answer)).catch(() => null);
  }, [allowed, tab]);

  if (!allowed) {
    return (
      <div className="container py-5 text-center">
        <p>
          Accès réservé aux prestataires. <Link href="/login?redirect=/vendor-dashboard">Se connecter</Link>
        </p>
      </div>
    );
  }

  const typeLabel = (slug: string) => eventTypes.find((t: any) => t.slug === slug)?.label || slug || "Événement";
  const trade = types.find((t: any) => t.slug === provider?.type)?.label || "Prestataire";
  const name = provider?.businessName || `${user.firstName} ${user.lastName}`;
  return (
    <DashShell
      spaceKey="provider"
      name={name}
      avatar={avatarOf(provider, user)}
      nav={providerNav(todo)}
      active={tab}
      onSelect={go}
      title={tab === "overview" ? `Bonjour ${user.firstName}` : TITLES[tab][0]}
      sub={tab === "overview" ? `${trade} · ${TITLES[tab][1]}` : TITLES[tab][1]}
      actions={
        provider && (
          <>
            <span className={`dk-tag ${provider.isVerified ? "is-paid" : ""}`}>
              {provider.isVerified ? "Profil vérifié" : "Profil non vérifié"} · {fmt(Number(provider.ratingPoints || 0))} points
            </span>
            <Link className="dk-btn" href={`/prestataires/${provider.id}`} target="_blank">
              Voir ma page publique
            </Link>
          </>
        )
      }
    >
      {tab === "overview" && <Overview go={go} typeLabel={typeLabel} />}
      {tab === "quotes" && <Quotes typeLabel={typeLabel} />}
      {tab === "bookings" && <Bookings />}
      {tab === "income" && <Income />}
      {tab === "profile" && (
        <>
          <Card title="Complétude du profil">
            <ProfileCompletion provider={provider} />
          </Card>
          <div style={{ marginTop: 16 }}>
            <ProviderProfileForm />
          </div>
        </>
      )}
    </DashShell>
  );
}
