"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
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
import { Card, DashShell, KpiCard, type NavGroup, Pager, PeriodBar, StatsFrame, TodoList, TrendCard, useStats, useTab } from "../dashkit/kit";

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

/** Liste paginée provenant de l'API. */
function usePaged(fetcher: (params: any) => Promise<any>) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState<any[] | null>(null);
  const [meta, setMeta] = useState<any>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    fetcher({ page, status: status || undefined })
      .then((r) => {
        if (!live) return;
        setRows(Array.isArray(r.data) ? r.data : r.data?.data || []);
        setMeta(r.data?.meta);
        setError("");
      })
      .catch(() => live && (setRows([]), setError("Chargement impossible. Réessayez dans un instant.")));
    return () => {
      live = false;
    };
  }, [fetcher, page, status]);
  const filter = useCallback((s: string) => {
    setStatus(s);
    setPage(1);
  }, []);
  return { rows, meta, setPage, status, filter, error };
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

function Quotes({ typeLabel }: { typeLabel: (s: string) => string }) {
  const { rows, meta, setPage, status, filter, error } = usePaged(quoteRequestsApi.providerRequests);
  return (
    <Card
      title="Toutes les demandes"
      action={
        <select className="form-select" style={{ width: "auto" }} value={status} onChange={(e) => filter(e.target.value)} aria-label="Filtrer par statut">
          <option value="">Tous les statuts</option>
          {["pending", "negotiating", "accepted", "paid", "declined"].map((k) => (
            <option key={k} value={k}>
              {QUOTE_ONE[k]}
            </option>
          ))}
        </select>
      }
    >
      {error && <p className="dk-alert">{error}</p>}
      {rows === null ? (
        <p className="dk-empty">Chargement…</p>
      ) : !rows.length ? (
        <p className="dk-empty">{status ? "Aucune demande avec ce statut." : "Aucune demande pour le moment. Complétez votre fiche pour être mieux trouvé."}</p>
      ) : (
        <div className="dk-table-wrap" style={{ maxHeight: "none" }}>
          <table>
            <thead>
              <tr>
                <th>Client</th>
                <th>Événement</th>
                <th>Date</th>
                <th>Lieu</th>
                <th>Budget</th>
                <th>Statut</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((q) => {
                const price = q.agreedPrice ?? q.proposedPrice ?? q.budget;
                return (
                  <tr key={q.id}>
                    <td>{clientName(q.user)}</td>
                    <td>{typeLabel(q.eventType)}</td>
                    <td>{day(q.eventDate)}</td>
                    <td>{q.location || "—"}</td>
                    <td>{price ? money(Number(price)) : "À définir"}</td>
                    <td>
                      <span className={`dk-tag is-${q.status}`}>{QUOTE_ONE[q.status] || q.status}</span>
                    </td>
                    <td>
                      <Link className="dk-link" href={`/devis/${q.id}`}>
                        {["pending", "negotiating"].includes(q.status) ? "Répondre" : "Ouvrir"}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={meta} onPage={setPage} />
    </Card>
  );
}

function Bookings() {
  const { rows, meta, setPage, error } = usePaged(reservationsApi.providerReservations);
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
    <Card title="Toutes les réservations">
      {error && <p className="dk-alert">{error}</p>}
      {rows === null ? (
        <p className="dk-empty">Chargement…</p>
      ) : !rows.length ? (
        <p className="dk-empty">Aucune réservation pour le moment.</p>
      ) : (
        <div className="dk-table-wrap" style={{ maxHeight: "none" }}>
          <table>
            <thead>
              <tr>
                <th>Client</th>
                <th>Créée le</th>
                <th>Montant</th>
                <th>Acompte</th>
                <th>Paiement</th>
                <th>Statut</th>
                <th>Documents</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    {clientName(r.user)}
                    {r.user?.phone && <small style={{ display: "block" }}>{r.user.phone}</small>}
                  </td>
                  <td>{day(r.createdAt)}</td>
                  <td>{money(Number(r.totalAmount))}</td>
                  <td>{money(Number(r.depositAmount))}</td>
                  <td>
                    <span className={`dk-tag is-${r.paymentStatus}`}>{PAY_ONE[r.paymentStatus] || r.paymentStatus}</span>
                  </td>
                  <td>
                    <span className={`dk-tag is-${r.status}`}>{BOOKING_ONE[r.status] || r.status}</span>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {r.quoteRequestId && (
                        <Link className="dk-link" href={`/devis/${r.quoteRequestId}`}>
                          Échanges
                        </Link>
                      )}
                      {["deposit_paid", "fully_paid"].includes(r.paymentStatus) && <NolvaContractDownloadButton actorLabel="prestataire" className="dk-link" label="Contrat" />}
                      {r.payment_transaction?.proofCode && (
                        <button type="button" className="dk-link" onClick={() => proof(r)}>
                          Justificatif
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={meta} onPage={setPage} />
    </Card>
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
  const nav: NavGroup[] = [
    {
      title: "Mon activité",
      items: [
        { key: "overview", label: "Tableau de bord", icon: "fi-rr-apps" },
        { key: "quotes", label: "Demandes de devis", icon: "fi-rr-inbox", badge: todo },
        { key: "bookings", label: "Réservations", icon: "fi-rr-calendar-check" },
        { key: "income", label: "Revenus", icon: "fi-rr-coins" },
      ],
    },
    {
      title: "Ma vitrine",
      items: [
        { key: "profile", label: "Ma fiche prestataire", icon: "fi-rr-id-badge" },
        ...(provider?.id ? [{ key: "public", label: "Voir ma page publique", icon: "fi-rr-eye", href: `/prestataires/${provider.id}` }] : []),
        { key: "venues", label: "Gérer mes salles", icon: "fi-rr-building", href: "/espace-salles" },
        { key: "rental", label: "Mon agence de location", icon: "fi-rr-box-alt", href: "/espace-location" },
      ],
    },
    {
      title: "Mon compte",
      items: [
        { key: "client", label: "Mes achats et événements", icon: "fi-rr-ticket", href: "/user-dashboard" },
        { key: "account", label: "Mon compte", icon: "fi-rr-user", href: "/user-profile" },
      ],
    },
  ];

  return (
    <DashShell
      space={trade}
      name={name}
      avatar={avatarOf(provider, user)}
      nav={nav}
      active={tab}
      onSelect={go}
      title={tab === "overview" ? `Bonjour ${user.firstName}` : TITLES[tab][0]}
      sub={TITLES[tab][1]}
      actions={provider && <span className={`dk-tag ${provider.isVerified ? "is-paid" : ""}`}>{provider.isVerified ? "Profil vérifié" : "Profil non vérifié"} · {fmt(Number(provider.ratingPoints || 0))} points</span>}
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
