"use client";

import { QUOTE_LABELS, statsApi, TX_LABELS } from "@/lib/stats";
import { useProviderTypes } from "@/lib/useCatalog";
import { Bars, C, Donut, fmt, Heat, money } from "../dashkit/charts";
import { Card, KpiCard, PeriodBar, Progress, StatsFrame, TodoList, TrendCard, useStats } from "../dashkit/kit";
import AdminHomeMetrics from "./AdminHomeMetrics";

const SECTIONS: Record<string, string> = {
  accueil: "Accueil",
  evenements: "Événements",
  salles: "Salles",
  prestataires: "Prestataires",
  location: "Location de matériel",
  compte: "Espace personnel",
  autre: "Autres pages",
};
const DEVICES: Record<string, string> = { mobile: "Téléphone", ordinateur: "Ordinateur", tablette: "Tablette" };
const SOURCES: Record<string, string> = { direct: "Accès direct" };
const TX_ONE: Record<string, string> = { pending: "En attente", paid: "Payée", released: "Libérée", disputed: "En litige", refunded: "Remboursée", cancelled: "Annulée" };
const frDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function Live({ data }: { data: any }) {
  return (
    <p className="dk-live">
      <i aria-hidden="true" /> <strong>{fmt(data.live.online)}</strong> en ligne · <strong>{fmt(data.live.visits_today)}</strong> visite{data.live.visits_today > 1 ? "s" : ""} aujourd’hui
    </p>
  );
}

function visitSeries(d: any) {
  return [
    { name: "Visites", color: C.violet, values: d.series.visits },
    { name: "Visiteurs uniques", color: C.gold, values: d.series.visitors },
  ];
}

export function AdminOverview({ go, transactions }: { go: (tab: string) => void; transactions: any[] }) {
  const { range, setRange, data: d, busy, error, reload } = useStats(statsApi.admin);
  const { types, loading: typesLoading } = useProviderTypes();
  const trades = Object.fromEntries((types || []).map((t: any) => [t.slug, t.label]));
  return (
    <>
      <PeriodBar range={range} setRange={setRange} group={d?.period.group} busy={busy} onReload={reload} />
      <StatsFrame busy={busy} error={error} ready={!!d}>
        {d && (
          <>
            <Live data={d} />
            <div className="dk-kpis">
              <KpiCard label="Visites du site" icon="fi-rr-eye" kpi={d.kpis.visits} spark={d.series.visits} onClick={() => go("traffic")} />
              <KpiCard
                label="Nouveaux inscrits"
                icon="fi-rr-user-add"
                kpi={{ value: d.kpis.participants.value + d.kpis.providers.value, prev: d.kpis.participants.prev + d.kpis.providers.prev }}
                spark={d.series.participants.map((v: number, i: number) => v + d.series.providers[i])}
                onClick={() => go("members")}
              />
              <KpiCard label="Volume encaissé" icon="fi-rr-coins" kpi={d.kpis.volume} format={money} spark={d.series.volume} onClick={() => go("transactions")} />
              <KpiCard label="Commissions NOLVA" icon="fi-rr-chart-line-up" kpi={d.kpis.commissions} format={money} spark={d.series.commissions} onClick={() => go("commissions")} />
              <KpiCard label="Billets émis" icon="fi-rr-ticket" kpi={d.kpis.tickets_sold} onClick={() => go("events")} />
              <KpiCard
                label="Demandes reçues"
                icon="fi-rr-inbox"
                kpi={{ value: d.kpis.quotes.value + d.kpis.venue_requests.value + d.kpis.rental_requests.value, prev: d.kpis.quotes.prev + d.kpis.venue_requests.prev + d.kpis.rental_requests.prev }}
                onClick={() => go("quotes")}
              />
            </div>

            <div className="dk-grid">
              <TrendCard span={2} title="Visites du site" sub="Une visite regroupe les pages vues par une personne sans pause de plus de 30 minutes." keys={d.buckets} group={d.period.group} series={visitSeries(d)} file="nolva-visites" />
              <Card title="À traiter">
                <TodoList
                  items={[
                    { label: "Événements à valider", count: d.todo.events_pending, icon: "fi-rr-calendar-clock", onClick: () => go("events") },
                    { label: "Reversements à faire", count: d.todo.payouts_pending, icon: "fi-rr-sack-dollar", hint: money(d.todo.payouts_amount), onClick: () => go("payouts") },
                    { label: "Litiges ouverts", count: d.todo.disputes, icon: "fi-rr-exclamation", onClick: () => go("disputes") },
                    { label: "Prestataires en attente", count: d.todo.providers_pending, icon: "fi-rr-user-time", onClick: () => go("providers") },
                    { label: "Prestataires non vérifiés", count: d.todo.providers_unverified, icon: "fi-rr-shield-check", onClick: () => go("providers") },
                  ]}
                />
              </Card>

              <TrendCard
                span={2}
                title="Argent encaissé"
                sub="Billets et prestations payés sur la plateforme, hors remboursements."
                type="bars"
                format={money}
                keys={d.buckets}
                group={d.period.group}
                series={[
                  { name: "Billets", color: C.violet, values: d.series.tickets },
                  { name: "Prestations", color: C.gold, values: d.series.services },
                ]}
                file="nolva-encaissements"
              />
              <Card title="Transactions par statut" sub="Créées sur la période">
                <Donut items={d.breakdowns.transactions} labels={TX_LABELS} total="transactions" />
              </Card>

              <TrendCard
                span={2}
                title="Nouveaux comptes"
                type="bars"
                keys={d.buckets}
                group={d.period.group}
                series={[
                  { name: "Participants", color: C.violet, values: d.series.participants },
                  { name: "Prestataires", color: C.gold, values: d.series.providers },
                ]}
                file="nolva-inscriptions"
              />
              <Card title="Comptes complétés" sub="Tous les comptes, toutes périodes">
                {(
                  [
                    ["Prestataires", d.accounts.providers],
                    ["Participants", d.accounts.participants],
                  ] as [string, any][]
                ).map(([label, a]) => (
                  <div key={label} className="dk-account">
                    <p>
                      <strong>{label}</strong>
                      <span>{a.average} % en moyenne</span>
                    </p>
                    <Progress value={a.average} label={`${label} : complétude moyenne`} />
                    <small>
                      {fmt(a.complete)} achevé{a.complete > 1 ? "s" : ""} · {fmt(a.in_progress)} en cours, dont {fmt(a.under_half)} sous 50 %
                    </small>
                  </div>
                ))}
              </Card>

              <TrendCard
                span={2}
                title="Demandes reçues"
                type="bars"
                keys={d.buckets}
                group={d.period.group}
                series={[
                  { name: "Devis prestataires", color: C.violet, values: d.series.quotes },
                  { name: "Salles", color: C.gold, values: d.series.venue_requests },
                  { name: "Location de matériel", color: C.teal, values: d.series.rental_requests },
                ]}
                file="nolva-demandes"
              />
              <Card title="Devis par statut" sub="Créés sur la période">
                <Donut items={d.breakdowns.quotes} labels={QUOTE_LABELS} total="devis" />
              </Card>

              <Card span={2} title="Dernières transactions" action={<button type="button" className="dk-link" onClick={() => go("transactions")}>Tout voir</button>}>
                {transactions.length ? (
                  <div className="dk-table-wrap" style={{ maxHeight: "none" }}>
                    <table>
                      <thead>
                        <tr>
                          <th>Client</th>
                          <th>Type</th>
                          <th className="is-num">Montant</th>
                          <th>Statut</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transactions.slice(0, 6).map((t) => (
                          <tr key={t.id}>
                            <td>{`${t.user?.firstName || ""} ${t.user?.lastName || ""}`.trim() || "—"}</td>
                            <td>{t.type === "ticket_purchase" ? "Billet" : "Prestation"}</td>
                            <td className="is-num">{money(Number(t.amount || 0))}</td>
                            <td>
                              <span className={`dk-tag is-${t.status}`}>{TX_ONE[t.status] || t.status}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="dk-empty">Aucune transaction pour le moment.</p>
                )}
              </Card>
              <Card title="Événements les plus vus" sub="Vues de la fiche sur la période">
                {d.top_events.length ? (
                  <ul className="dk-list">
                    {d.top_events.map((e: any) => (
                      <li key={e.id}>
                        <div>
                          <a href={`/evenements/${e.id}`}>{e.title}</a>
                          <small>{fmt(e.tickets_sold)} billet{e.tickets_sold > 1 ? "s" : ""} vendu{e.tickets_sold > 1 ? "s" : ""}</small>
                        </div>
                        <strong>{fmt(e.views)} vue{e.views > 1 ? "s" : ""}</strong>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="dk-empty">Aucune fiche consultée sur cette période.</p>
                )}
              </Card>
              <Card title="Prestataires par métier" sub="Profils actifs">
                {typesLoading ? <div className="dk-skeleton" /> : <Bars items={d.breakdowns.trades} labels={trades} />}
              </Card>
              <Card span={2} title="La plateforme aujourd’hui">
                <ul className="dk-list">
                  {(
                    [
                      ["Adhérents", d.platform.participants + d.platform.providers],
                      ["dont participants", d.platform.participants],
                      ["dont prestataires", d.platform.providers],
                      ["Événements à venir en ligne", d.platform.upcoming_events],
                      ["Établissements publiés", d.platform.venues],
                      ["Agences de location publiées", d.platform.agencies],
                    ] as [string, number][]
                  ).map(([l, v]) => (
                    <li key={l}>
                      <div>{l}</div>
                      <strong>{fmt(v)}</strong>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </>
        )}
      </StatsFrame>
    </>
  );
}

export function AdminTraffic() {
  const { range, setRange, data: d, busy, error, reload } = useStats(statsApi.admin);
  return (
    <>
      <PeriodBar range={range} setRange={setRange} group={d?.period.group} busy={busy} onReload={reload} />
      <StatsFrame busy={busy} error={error} ready={!!d}>
        {d && (
          <>
            <Live data={d} />
            <div className="dk-kpis">
              <KpiCard label="Visites" icon="fi-rr-eye" kpi={d.kpis.visits} />
              <KpiCard label="Visiteurs uniques" icon="fi-rr-users" kpi={d.kpis.visitors} />
              <KpiCard label="Pages vues" icon="fi-rr-document" kpi={d.kpis.page_views} />
              <KpiCard
                label="Pages par visite"
                icon="fi-rr-layers"
                value={d.kpis.visits.value ? (d.kpis.page_views.value / d.kpis.visits.value).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) : "—"}
                hint={`Moyenne par jour : ${fmt(d.kpis.visits.value / d.period.days)} visite(s)`}
              />
            </div>
            <div className="dk-grid">
              <TrendCard span={3} title="Visites et visiteurs" sub="Choisissez Jour, Semaine ou Mois au-dessus pour changer le découpage." keys={d.buckets} group={d.period.group} series={visitSeries(d)} file="nolva-visites" />
              <Card title="Rubriques consultées" sub="Pages vues">
                <Bars items={d.breakdowns.sections} labels={SECTIONS} />
              </Card>
              <Card title="Appareils" sub="Visites">
                <Donut items={d.breakdowns.devices} labels={DEVICES} colors={{ mobile: C.violet, ordinateur: C.gold, tablette: C.teal }} total="visites" />
              </Card>
              <Card title="Provenance" sub="Visites selon le site d’origine">
                <Bars items={d.breakdowns.sources} labels={SOURCES} />
              </Card>
              <Card span={2} title="Affluence" sub="Visites par jour et par heure (heure du Bénin). Plus la case est foncée, plus il y a de monde.">
                <Heat items={d.breakdowns.hours} />
              </Card>
              <Card title="Pages les plus vues">
                <Bars items={d.breakdowns.pages} labels={{ "/": "Accueil" }} />
              </Card>
            </div>
            <p className="dk-note">
              {d.tracking_since ? `Comptage démarré le ${frDay(d.tracking_since)}.` : "Le comptage démarre avec la première visite."} Les robots et les administrateurs ne sont pas comptés. Les visiteurs sont identifiés par un numéro aléatoire, sans nom ni adresse IP.
            </p>
            <AdminHomeMetrics />
          </>
        )}
      </StatsFrame>
    </>
  );
}
