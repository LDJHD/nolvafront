"use client";

import Link from "next/link";
import { useSelector } from "react-redux";
import type { RootState } from "@/store";
import { QUOTE_LABELS, statsApi } from "@/lib/stats";
import { Agenda, FocusCard, Shortcuts, Wallet } from "../dashkit/blocks";
import { C, Donut, fmt, money } from "../dashkit/charts";
import { Card, KpiCard, PeriodBar, Progress, StatsFrame, TodoList, TrendCard, useStats } from "../dashkit/kit";

const dayOf = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`);

/** Vue d'ensemble d'un client : ses achats et demandes. */
export function ClientOverview({ go, pendingBookings }: { go: (tab: string) => void; pendingBookings: number }) {
  const { range, setRange, data: d, busy, error, reload } = useStats(statsApi.user, "365");
  const role = useSelector((s: RootState) => (s.auth.user as any)?.role);
  return (
    <>
      {role === "user" && (
        <div className="dk-become">
          <span className="dk-become-icon" aria-hidden="true">
            <i className="fi fi-rr-briefcase" />
          </span>
          <div>
            <strong>Vous proposez un service pour les événements ?</strong>
            <p>DJ, traiteur, photographe, décorateur… Passez en compte prestataire pour recevoir des demandes de devis et être payé en toute sécurité.</p>
          </div>
          <Link href="/devenir-prestataire" className="dk-btn is-main">
            Passer en compte prestataire
          </Link>
        </div>
      )}
      <Shortcuts
        items={[
          { label: "Trouver un événement", hint: "Concerts, soirées, salons", icon: "fi-rr-ticket", href: "/evenements" },
          { label: "Réserver une salle", hint: "Salles et lieux au Bénin", icon: "fi-rr-building", href: "/salles" },
          { label: "Trouver un prestataire", hint: "DJ, photographe, traiteur", icon: "fi-rr-briefcase", href: "/prestataires" },
          { label: "Publier un événement", hint: "Billetterie ou inscription", icon: "fi-rr-calendar", href: "/evenements/creer" },
        ]}
      />
      <PeriodBar range={range} setRange={setRange} group={d?.period.group} busy={busy} onReload={reload} />
      <StatsFrame busy={busy} error={error} ready={!!d}>
        {d && (
          <>
            <div className="dk-kpis">
              <KpiCard main label="Mes dépenses" icon="fi-rr-wallet" kpi={d.kpis.spent} format={money} spark={d.series.spent_tickets.map((v: number, i: number) => v + d.series.spent_services[i])} />
              <KpiCard label="Mes billets" icon="fi-rr-ticket" tone="violet" kpi={d.kpis.tickets} onClick={() => go("tickets")} />
              <KpiCard label="Mes demandes de devis" icon="fi-rr-inbox" tone="gold" kpi={d.kpis.quotes} onClick={() => go("quotes")} />
              <KpiCard label="Mes réservations" icon="fi-rr-calendar-check" tone="teal" kpi={d.kpis.bookings} onClick={() => go("reservations")} />
            </div>
            <div className="dk-grid">
              <TrendCard
                span={2}
                title="Mes dépenses"
                sub="Billets et prestations payés sur NOLVA."
                type="bars"
                format={money}
                keys={d.buckets}
                group={d.period.group}
                series={[
                  { name: "Billets", color: C.violet, values: d.series.spent_tickets },
                  { name: "Prestations", color: C.gold, values: d.series.spent_services },
                ]}
                file="mes-depenses"
              />
              <Card title="Mon suivi">
                <TodoList
                  items={[
                    { label: "Réservations en attente", count: pendingBookings, icon: "fi-rr-hourglass-end", onClick: () => go("reservations") },
                    { label: "Demandes de salles", count: d.requests.venues, icon: "fi-rr-building", href: "/mes-demandes" },
                    { label: "Demandes de location", count: d.requests.rentals, icon: "fi-rr-box-alt", href: "/mes-demandes" },
                    ...(d.organizer ? [{ label: "Événements en attente de validation", count: d.organizer.counts.waiting, icon: "fi-rr-calendar-clock", onClick: () => go("events") }] : []),
                  ]}
                />
                {d.organizer && (
                  <div className="dk-mini-stats">
                    <button type="button" onClick={() => go("organizer")}>
                      <span>Vues de mes événements</span>
                      <strong>{fmt(d.organizer.kpis.views.value)}</strong>
                    </button>
                    <button type="button" onClick={() => go("organizer")}>
                      <span>Mes ventes</span>
                      <strong>{money(d.organizer.kpis.gross.value)}</strong>
                    </button>
                  </div>
                )}
              </Card>
              <Card span={2} title="Mes prochaines sorties" action={<button type="button" className="dk-link" onClick={() => go("tickets")}>Tous mes billets</button>}>
                <Agenda
                  empty={
                    <>
                      Aucune sortie prévue. <Link href="/evenements">Découvrir les événements</Link>
                    </>
                  }
                  items={d.upcoming.map((e: any) => ({
                    id: e.id,
                    date: e.event_date,
                    title: <Link href={`/evenements/${e.id}`}>{e.title}</Link>,
                    sub: `${[e.location, e.city].filter(Boolean).join(", ") || "Lieu à confirmer"} · ${e.event_date.slice(11).replace(":", " h ")}`,
                    end: (
                      <span className="dk-tag">
                        {fmt(e.tickets)} billet{e.tickets > 1 ? "s" : ""}
                      </span>
                    ),
                  }))}
                />
              </Card>
              <Card title="Mes devis par statut" sub="Sur la période">
                <Donut items={d.breakdowns.quotes} labels={QUOTE_LABELS} total="devis" />
              </Card>
            </div>
          </>
        )}
      </StatsFrame>
    </>
  );
}

/** Statistiques d'un organisateur : audience, ventes et argent de ses événements. */
export function OrganizerStats({ go }: { go: (tab: string) => void }) {
  const { range, setRange, data, busy, error, reload } = useStats(statsApi.user);
  const d = data?.organizer;
  return (
    <>
      <PeriodBar range={range} setRange={setRange} group={data?.period.group} busy={busy} onReload={reload} />
      <StatsFrame busy={busy} error={error} ready={!!data}>
        {data && !d && (
          <Card title="Pas encore d’événement">
            <p className="dk-empty">Publiez votre premier événement pour suivre ses vues, ses inscriptions et ses ventes.</p>
            <Link href="/evenements/creer" className="dk-btn is-main">
              Publier un événement
            </Link>
          </Card>
        )}
        {d && (
          <>
            <div className="dk-kpis">
              <KpiCard main label="Chiffre généré" icon="fi-rr-coins" kpi={d.kpis.gross} format={money} spark={d.series.gross} />
              <KpiCard label="Vues des événements" icon="fi-rr-eye" tone="violet" kpi={d.kpis.views} spark={d.series.views} />
              <KpiCard label="Billets émis" icon="fi-rr-ticket" tone="gold" kpi={d.kpis.tickets} spark={d.series.tickets} />
              <KpiCard label="Inscriptions gratuites" icon="fi-rr-user-add" tone="teal" kpi={d.kpis.registrations} spark={d.series.registrations} />
            </div>
            <div className="dk-grid">
              <FocusCard
                title="Audience et ventes"
                sub="Choisissez la mesure à afficher."
                keys={data.buckets}
                group={data.period.group}
                metrics={[
                  { key: "views", label: "Vues", value: d.kpis.views.value, series: [{ name: "Vues", color: C.violet, values: d.series.views }], file: "vues-evenements" },
                  {
                    key: "people",
                    label: "Billets et inscriptions",
                    value: d.kpis.tickets.value + d.kpis.registrations.value,
                    type: "bars",
                    series: [
                      { name: "Billets émis", color: C.violet, values: d.series.tickets },
                      { name: "Inscriptions", color: C.gold, values: d.series.registrations },
                    ],
                    file: "billets-evenements",
                  },
                  { key: "gross", label: "Ventes", value: d.kpis.gross.value, format: money, type: "bars", series: [{ name: "Ventes", color: C.violet, values: d.series.gross }], file: "ventes-evenements" },
                ]}
              />
              <Wallet
                title="Mon argent"
                label="Disponible"
                amount={money(d.balance.available)}
                hint="Frais déduits, pas encore versé. Toutes périodes confondues."
                lines={[
                  ["Montant encaissé", money(d.balance.gross)],
                  ["Frais NOLVA", money(d.balance.fees)],
                  ["Déjà versé", money(d.balance.paid_out)],
                ]}
              />
              <Card span={3} title="Mes événements" sub="Chiffres depuis la publication." action={<button type="button" className="dk-link" onClick={() => go("events")}>Gérer</button>}>
                <div className="dk-table-wrap" style={{ maxHeight: "none" }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Événement</th>
                        <th>Date</th>
                        <th className="is-num">Vues</th>
                        <th className="is-num">Billets</th>
                        <th style={{ minWidth: 150 }}>Remplissage</th>
                        <th className="is-num">Inscrits</th>
                        <th className="is-num">Chiffre généré</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.events.map((e: any) => {
                        const pct = e.capacity ? Math.min(100, Math.round((e.sold / e.capacity) * 100)) : null;
                        return (
                          <tr key={e.id}>
                            <td>
                              {e.is_approved ? <Link href={`/evenements/${e.id}`}>{e.title}</Link> : e.title}
                              {!e.is_approved && <small style={{ display: "block" }}>En attente de validation</small>}
                            </td>
                            <td>{dayOf(e.event_date).toLocaleDateString("fr-FR", { timeZone: "UTC" })}</td>
                            <td className="is-num">{fmt(e.views)}</td>
                            <td className="is-num">{fmt(e.sold)}</td>
                            <td>
                              {pct === null ? (
                                "—"
                              ) : (
                                <>
                                  <Progress value={pct} label={`Remplissage de ${e.title}`} />
                                  <small>
                                    {pct} % de {fmt(e.capacity)} places
                                  </small>
                                </>
                              )}
                            </td>
                            <td className="is-num">{fmt(e.registrations)}</td>
                            <td className="is-num">{money(e.gross)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          </>
        )}
      </StatsFrame>
    </>
  );
}
