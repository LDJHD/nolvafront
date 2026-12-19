"use client";

import Link from "next/link";
import { QUOTE_LABELS, statsApi } from "@/lib/stats";
import { C, Donut, fmt, money } from "../dashkit/charts";
import { Card, KpiCard, PeriodBar, Progress, StatsFrame, TodoList, TrendCard, useStats } from "../dashkit/kit";

const dayOf = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`);

/** Vue d'ensemble d'un client : ses achats et demandes. */
export function ClientOverview({ go, pendingBookings }: { go: (tab: string) => void; pendingBookings: number }) {
  const { range, setRange, data: d, busy, error, reload } = useStats(statsApi.user, "365");
  return (
    <>
      <PeriodBar range={range} setRange={setRange} group={d?.period.group} busy={busy} onReload={reload} />
      <StatsFrame busy={busy} error={error} ready={!!d}>
        {d && (
          <>
            <div className="dk-kpis">
              <KpiCard label="Mes dépenses" icon="fi-rr-wallet" kpi={d.kpis.spent} format={money} />
              <KpiCard label="Mes billets" icon="fi-rr-ticket" kpi={d.kpis.tickets} onClick={() => go("tickets")} />
              <KpiCard label="Mes demandes de devis" icon="fi-rr-inbox" kpi={d.kpis.quotes} onClick={() => go("quotes")} />
              <KpiCard label="Mes réservations" icon="fi-rr-calendar-check" kpi={d.kpis.bookings} onClick={() => go("reservations")} />
            </div>
            <div className="dk-grid">
              <Card span={2} title="Mes prochaines sorties" action={<button type="button" className="dk-link" onClick={() => go("tickets")}>Tous mes billets</button>}>
                {d.upcoming.length ? (
                  <ul className="dk-list">
                    {d.upcoming.map((e: any) => (
                      <li key={e.id}>
                        <span className="dk-day">
                          <b>{dayOf(e.event_date).getUTCDate()}</b>
                          {dayOf(e.event_date).toLocaleDateString("fr-FR", { month: "short", timeZone: "UTC" })}
                        </span>
                        <div>
                          <Link href={`/evenements/${e.id}`}>{e.title}</Link>
                          <small>
                            {[e.location, e.city].filter(Boolean).join(", ") || "Lieu à confirmer"} · {e.event_date.slice(11).replace(":", " h ")}
                          </small>
                        </div>
                        <strong>
                          {fmt(e.tickets)} billet{e.tickets > 1 ? "s" : ""}
                        </strong>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="dk-empty">
                    Aucune sortie prévue. <Link href="/evenements">Découvrir les événements</Link>
                  </p>
                )}
              </Card>
              <Card title="Mon suivi">
                <TodoList
                  items={[
                    { label: "Réservations en attente", count: pendingBookings, icon: "fi-rr-hourglass-end", onClick: () => go("reservations") },
                    { label: "Demandes de salles", count: d.requests.venues, icon: "fi-rr-building", href: "/mes-demandes" },
                    { label: "Demandes de location", count: d.requests.rentals, icon: "fi-rr-box-alt", href: "/mes-demandes" },
                    ...(d.organizer ? [{ label: "Événements en attente de validation", count: d.organizer.counts.waiting, icon: "fi-rr-calendar-clock", onClick: () => go("events") }] : []),
                  ]}
                />
              </Card>
              <TrendCard
                span={2}
                title="Mes dépenses"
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
            <Link href="/evenements/creer" className="nv-btn nv-btn-violet">
              Publier un événement
            </Link>
          </Card>
        )}
        {d && (
          <>
            <div className="dk-kpis">
              <KpiCard label="Vues des événements" icon="fi-rr-eye" kpi={d.kpis.views} spark={d.series.views} />
              <KpiCard label="Billets émis" icon="fi-rr-ticket" kpi={d.kpis.tickets} spark={d.series.tickets} />
              <KpiCard label="Inscriptions gratuites" icon="fi-rr-user-add" kpi={d.kpis.registrations} spark={d.series.registrations} />
              <KpiCard label="Chiffre généré" icon="fi-rr-coins" kpi={d.kpis.gross} format={money} spark={d.series.gross} />
            </div>
            <div className="dk-grid">
              <Card span={3} title="Mon argent" sub="Toutes périodes confondues.">
                <div className="dk-money">
                  <div>
                    <span>Montant encaissé</span>
                    <strong>{money(d.balance.gross)}</strong>
                  </div>
                  <div>
                    <span>Frais NOLVA</span>
                    <strong>{money(d.balance.fees)}</strong>
                  </div>
                  <div>
                    <span>Montant disponible</span>
                    <strong>{money(d.balance.available)}</strong>
                    <small>Frais déduits, pas encore versé</small>
                  </div>
                  <div>
                    <span>Déjà versé</span>
                    <strong>{money(d.balance.paid_out)}</strong>
                  </div>
                </div>
              </Card>
              <TrendCard
                span={2}
                title="Vues et billets"
                keys={data.buckets}
                group={data.period.group}
                series={[
                  { name: "Vues", color: C.violet, values: d.series.views },
                  { name: "Billets émis", color: C.gold, values: d.series.tickets },
                  { name: "Inscriptions", color: C.teal, values: d.series.registrations },
                ]}
                file="audience-evenements"
              />
              <TrendCard title="Ventes" type="bars" format={money} keys={data.buckets} group={data.period.group} series={[{ name: "Ventes", color: C.violet, values: d.series.gross }]} file="ventes-evenements" />
              <Card span={3} title="Mes événements" sub="Chiffres depuis la publication." action={<button type="button" className="dk-link" onClick={() => go("events")}>Gérer</button>}>
                <div className="dk-table-wrap" style={{ maxHeight: "none" }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Événement</th>
                        <th>Date</th>
                        <th>Vues</th>
                        <th>Billets</th>
                        <th style={{ minWidth: 150 }}>Remplissage</th>
                        <th>Inscrits</th>
                        <th>Chiffre généré</th>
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
                            <td>{fmt(e.views)}</td>
                            <td>{fmt(e.sold)}</td>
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
                            <td>{fmt(e.registrations)}</td>
                            <td>{money(e.gross)}</td>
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
