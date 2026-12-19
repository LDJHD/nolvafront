"use client";

import { QUOTE_LABELS, statsApi, TX_LABELS } from "@/lib/stats";
import { useProviderTypes } from "@/lib/useCatalog";
import { FocusCard, Gauge, Person, Tiles } from "../dashkit/blocks";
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
  const sum = (...k: any[]) => ({ value: k.reduce((n, x) => n + x.value, 0), prev: k.reduce((n, x) => n + x.prev, 0) });
  const asked = d && sum(d.kpis.quotes, d.kpis.venue_requests, d.kpis.rental_requests);
  const joined = d && sum(d.kpis.participants, d.kpis.providers);
  return (
    <>
      <PeriodBar range={range} setRange={setRange} group={d?.period.group} busy={busy} onReload={reload}>
        {d && <Live data={d} />}
      </PeriodBar>
      <StatsFrame busy={busy} error={error} ready={!!d}>
        {d && (
          <>
            <div className="dk-kpis">
              <KpiCard main label="Visites du site" icon="fi-rr-eye" kpi={d.kpis.visits} spark={d.series.visits} onClick={() => go("traffic")} />
              <KpiCard label="Volume encaissé" icon="fi-rr-coins" tone="gold" kpi={d.kpis.volume} format={money} spark={d.series.volume} onClick={() => go("transactions")} />
              <KpiCard label="Nouveaux inscrits" icon="fi-rr-user-add" tone="teal" kpi={joined} spark={d.series.participants.map((v: number, i: number) => v + d.series.providers[i])} onClick={() => go("members")} />
              <KpiCard label="Demandes reçues" icon="fi-rr-inbox" tone="blue" kpi={asked} spark={d.series.quotes.map((v: number, i: number) => v + d.series.venue_requests[i] + d.series.rental_requests[i])} onClick={() => go("quotes")} />
            </div>

            <div className="dk-grid">
              <FocusCard
                title="Activité de la plateforme"
                sub="Choisissez la mesure à afficher."
                keys={d.buckets}
                group={d.period.group}
                metrics={[
                  { key: "visits", label: "Visites", value: d.kpis.visits.value, series: visitSeries(d), file: "nolva-visites" },
                  {
                    key: "money",
                    label: "Encaissements",
                    value: d.kpis.volume.value,
                    format: money,
                    type: "bars",
                    series: [
                      { name: "Billets", color: C.violet, values: d.series.tickets },
                      { name: "Prestations", color: C.gold, values: d.series.services },
                    ],
                    file: "nolva-encaissements",
                  },
                  {
                    key: "accounts",
                    label: "Inscriptions",
                    value: joined!.value,
                    type: "bars",
                    series: [
                      { name: "Participants", color: C.violet, values: d.series.participants },
                      { name: "Prestataires", color: C.gold, values: d.series.providers },
                    ],
                    file: "nolva-inscriptions",
                  },
                  {
                    key: "requests",
                    label: "Demandes",
                    value: asked!.value,
                    type: "bars",
                    series: [
                      { name: "Devis prestataires", color: C.violet, values: d.series.quotes },
                      { name: "Salles", color: C.gold, values: d.series.venue_requests },
                      { name: "Location de matériel", color: C.teal, values: d.series.rental_requests },
                    ],
                    file: "nolva-demandes",
                  },
                ]}
              />
              <Card title="À traiter" sub="En attente de votre décision">
                <TodoList
                  items={[
                    { label: "Événements à valider", count: d.todo.events_pending, icon: "fi-rr-calendar-clock", onClick: () => go("events") },
                    { label: "Reversements à faire", count: d.todo.payouts_pending, icon: "fi-rr-sack-dollar", hint: money(d.todo.payouts_amount), onClick: () => go("payouts") },
                    { label: "Litiges ouverts", count: d.todo.disputes, icon: "fi-rr-exclamation", onClick: () => go("disputes") },
                    { label: "Prestataires en attente", count: d.todo.providers_pending, icon: "fi-rr-user-time", onClick: () => go("providers") },
                    { label: "Prestataires non vérifiés", count: d.todo.providers_unverified, icon: "fi-rr-shield-check", onClick: () => go("providers") },
                  ]}
                />
                <div className="dk-mini-stats">
                  <button type="button" onClick={() => go("commissions")}>
                    <span>Commissions NOLVA</span>
                    <strong>{money(d.kpis.commissions.value)}</strong>
                  </button>
                  <button type="button" onClick={() => go("events")}>
                    <span>Billets émis</span>
                    <strong>{fmt(d.kpis.tickets_sold.value)}</strong>
                  </button>
                </div>
              </Card>

              <Card title="Appareils" sub="Visites sur la période">
                <Donut items={d.breakdowns.devices} labels={DEVICES} colors={{ mobile: C.violet, ordinateur: C.gold, tablette: C.teal }} total="visites" />
              </Card>
              <Card title="Rubriques consultées" sub="Pages vues sur la période" action={<button type="button" className="dk-link" onClick={() => go("traffic")}>Détail</button>}>
                <Bars items={d.breakdowns.sections.slice(0, 5)} labels={SECTIONS} />
              </Card>
              <Card title="Comptes complétés" sub="Complétude moyenne des fiches prestataires">
                <Gauge value={d.accounts.providers.average} label="Prestataires">
                  <div className="dk-account">
                    <p>
                      <strong>Participants</strong>
                      <span>{d.accounts.participants.average} % en moyenne</span>
                    </p>
                    <Progress value={d.accounts.participants.average} label="Participants : complétude moyenne" />
                    <small>{fmt(d.accounts.providers.under_half + d.accounts.participants.under_half)} comptes remplis à moins de 50 %</small>
                  </div>
                </Gauge>
              </Card>

              <Card span={2} title="Dernières transactions" action={<button type="button" className="dk-link" onClick={() => go("transactions")}>Tout voir</button>}>
                {transactions.length ? (
                  <div className="dk-table-wrap" style={{ maxHeight: "none" }}>
                    <table>
                      <thead>
                        <tr>
                          <th>Client</th>
                          <th className="dk-hide-sm">Date</th>
                          <th className="is-num">Montant</th>
                          <th>Statut</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transactions.slice(0, 6).map((t) => (
                          <tr key={t.id}>
                            <td>
                              <Person name={`${t.user?.firstName || ""} ${t.user?.lastName || ""}`.trim() || "Client"} sub={t.type === "ticket_purchase" ? "Billet" : "Prestation"} />
                            </td>
                            <td className="dk-hide-sm">{t.createdAt || t.created_at ? new Date(t.createdAt || t.created_at).toLocaleDateString("fr-FR") : "—"}</td>
                            <td className="is-num">
                              <strong>{money(Number(t.amount || 0))}</strong>
                            </td>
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
                  <ol className="dk-rank">
                    {d.top_events.slice(0, 6).map((e: any) => (
                      <li key={e.id}>
                        <div>
                          <a href={`/evenements/${e.id}`}>{e.title}</a>
                          <small>
                            {fmt(e.tickets_sold)} billet{e.tickets_sold > 1 ? "s" : ""} vendu{e.tickets_sold > 1 ? "s" : ""}
                          </small>
                        </div>
                        <strong>
                          {fmt(e.views)} vue{e.views > 1 ? "s" : ""}
                        </strong>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="dk-empty">Aucune fiche consultée sur cette période.</p>
                )}
              </Card>

              <Card title="Transactions par statut" sub="Créées sur la période">
                <Donut items={d.breakdowns.transactions} labels={TX_LABELS} total="transactions" />
              </Card>
              <Card title="Devis par statut" sub="Créés sur la période">
                <Donut items={d.breakdowns.quotes} labels={QUOTE_LABELS} total="devis" />
              </Card>
              <Card title="Prestataires par métier" sub="Profils actifs">
                {typesLoading ? <div className="dk-skeleton" style={{ height: 200 }} /> : <Bars items={d.breakdowns.trades.slice(0, 6)} labels={trades} />}
              </Card>

              <Card span={3} title="La plateforme aujourd’hui">
                <Tiles
                  items={[
                    { label: "Participants", value: fmt(d.platform.participants), onClick: () => go("members") },
                    { label: "Prestataires", value: fmt(d.platform.providers), onClick: () => go("providers") },
                    { label: "Événements à venir en ligne", value: fmt(d.platform.upcoming_events), onClick: () => go("events") },
                    { label: "Établissements publiés", value: fmt(d.platform.venues) },
                    { label: "Agences de location publiées", value: fmt(d.platform.agencies) },
                  ]}
                />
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
      <PeriodBar range={range} setRange={setRange} group={d?.period.group} busy={busy} onReload={reload}>
        {d && <Live data={d} />}
      </PeriodBar>
      <StatsFrame busy={busy} error={error} ready={!!d}>
        {d && (
          <>
            <div className="dk-kpis">
              <KpiCard main label="Visites" icon="fi-rr-eye" kpi={d.kpis.visits} spark={d.series.visits} />
              <KpiCard label="Visiteurs uniques" icon="fi-rr-users" tone="gold" kpi={d.kpis.visitors} spark={d.series.visitors} />
              <KpiCard label="Pages vues" icon="fi-rr-document" tone="teal" kpi={d.kpis.page_views} spark={d.series.page_views} />
              <KpiCard
                label="Pages par visite"
                icon="fi-rr-layers"
                tone="blue"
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
