"use client";

import { statsApi } from "@/lib/stats";
import { Bars, C, Donut, fmt, Funnel, money } from "../../dashkit/charts";
import { Card, KpiCard, PeriodBar, StatsFrame, TrendCard, useStats } from "../../dashkit/kit";

const VENUE: Record<string, string> = {
  received: "Reçues",
  discussing: "En discussion",
  offer_sent: "Offre envoyée",
  accepted: "Acceptées",
  confirmed: "Confirmées",
  refused: "Refusées",
  cancelled: "Annulées",
};
const RENTAL: Record<string, string> = {
  new: "Nouvelles",
  to_process: "À traiter",
  quote_sent: "Devis envoyé",
  negotiating: "En négociation",
  accepted: "Acceptées",
  confirmed: "Confirmées",
  in_progress: "En cours",
  completed: "Terminées",
  refused: "Refusées",
  cancelled: "Annulées",
};

export function VenueInsights({ onRequests }: { onRequests: () => void }) {
  const { range, setRange, data: d, busy, error, reload } = useStats(statsApi.venue);
  return (
    <div className="dk-embed">
      <PeriodBar range={range} setRange={setRange} group={d?.period?.group} busy={busy} onReload={reload} />
      <StatsFrame busy={busy} error={error} ready={!!d}>
        {d?.venue && (
          <>
            <div className="dk-kpis">
              <KpiCard label="Vues de mes pages" icon="fi-rr-eye" kpi={d.kpis.views} spark={d.series.views} />
              <KpiCard label="Demandes reçues" icon="fi-rr-inbox" kpi={d.kpis.requests} spark={d.series.requests} onClick={onRequests} />
              <KpiCard label="Réservations confirmées" icon="fi-rr-calendar-check" kpi={d.kpis.confirmed} spark={d.series.confirmed} onClick={onRequests} />
              <KpiCard label="Valeur confirmée" icon="fi-rr-coins" kpi={d.kpis.confirmed_value} format={money} hint="Prix des formules confirmées, hors suppléments" />
            </div>
            <div className="dk-grid">
              <TrendCard
                span={2}
                title="Vues et demandes"
                keys={d.buckets}
                group={d.period.group}
                series={[
                  { name: "Vues", color: C.violet, values: d.series.views },
                  { name: "Demandes", color: C.gold, values: d.series.requests },
                  { name: "Confirmées", color: C.teal, values: d.series.confirmed },
                ]}
                file="salles-activite"
              />
              <Card title="Demandes par statut">
                <Donut items={d.breakdowns.status} labels={VENUE} total="demandes" />
              </Card>
              <Card title="Types d’événements demandés">
                <Bars items={d.breakdowns.event_types} />
              </Card>
              <Card title="Vues par salle">
                <Bars items={d.spaces.map((s: any) => ({ key: String(s.id), value: s.views }))} labels={Object.fromEntries(d.spaces.map((s: any) => [String(s.id), s.name]))} />
              </Card>
              <Card title="Prochains événements confirmés">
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
                            {u.space}
                            <small>
                              {u.client_name}
                              {u.guests ? ` · ${fmt(u.guests)} invités` : ""}
                            </small>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="dk-empty">Aucun événement confirmé à venir.</p>
                )}
              </Card>
            </div>
          </>
        )}
      </StatsFrame>
    </div>
  );
}

export function AgencyInsights({ onRequests }: { onRequests: () => void }) {
  const { range, setRange, data: d, busy, error, reload } = useStats(statsApi.agency);
  return (
    <div className="dk-embed">
      <PeriodBar range={range} setRange={setRange} group={d?.period?.group} busy={busy} onReload={reload} />
      <StatsFrame busy={busy} error={error} ready={!!d}>
        {d?.agency && (
          <>
            <div className="dk-kpis">
              <KpiCard label="Vues de ma vitrine" icon="fi-rr-eye" kpi={d.kpis.views} spark={d.series.views} />
              <KpiCard label="Demandes reçues" icon="fi-rr-inbox" kpi={d.kpis.requests} spark={d.series.requests} onClick={onRequests} />
              <KpiCard label="Locations confirmées" icon="fi-rr-calendar-check" kpi={d.kpis.confirmed} spark={d.series.confirmed} onClick={onRequests} />
              <KpiCard label="Encaissé" icon="fi-rr-coins" kpi={d.kpis.collected} format={money} hint="Montants saisis par l’agence" />
            </div>
            <div className="dk-grid">
              <TrendCard
                span={2}
                title="Vues, demandes et devis"
                keys={d.buckets}
                group={d.period.group}
                series={[
                  { name: "Vues", color: C.violet, values: d.series.views },
                  { name: "Demandes", color: C.gold, values: d.series.requests },
                  { name: "Devis envoyés", color: C.teal, values: d.series.quotes },
                ]}
                file="location-activite"
              />
              <Card title="De la demande à la location" sub="Sur la période">
                <Funnel
                  steps={[
                    { label: "Demandes reçues", value: d.kpis.requests.value },
                    { label: "Devis envoyés", value: d.kpis.quotes_sent.value },
                    { label: "Devis acceptés", value: d.kpis.quotes_accepted.value },
                    { label: "Locations confirmées", value: d.kpis.confirmed.value },
                  ]}
                />
              </Card>
              <Card title="Demandes par statut">
                <Donut items={d.breakdowns.status} labels={RENTAL} total="demandes" />
              </Card>
              <Card span={2} title="Articles les plus consultés" sub="Depuis leur publication">
                <Bars items={d.top_products.map((t: any) => ({ key: String(t.id), value: t.views }))} labels={Object.fromEntries(d.top_products.map((t: any) => [String(t.id), t.name]))} />
              </Card>
            </div>
          </>
        )}
      </StatsFrame>
    </div>
  );
}
