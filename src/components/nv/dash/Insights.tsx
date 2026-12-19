"use client";

import { statsApi } from "@/lib/stats";
import { Agenda, FocusCard } from "../../dashkit/blocks";
import { Bars, C, Donut, fmt, Funnel, money } from "../../dashkit/charts";
import { Card, KpiCard, PeriodBar, StatsFrame, useStats } from "../../dashkit/kit";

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
              <KpiCard main label="Valeur confirmée" icon="fi-rr-coins" kpi={d.kpis.confirmed_value} format={money} hint="Prix des formules, hors suppléments" />
              <KpiCard label="Vues de mes pages" icon="fi-rr-eye" tone="violet" kpi={d.kpis.views} spark={d.series.views} />
              <KpiCard label="Demandes reçues" icon="fi-rr-inbox" tone="gold" kpi={d.kpis.requests} spark={d.series.requests} onClick={onRequests} />
              <KpiCard label="Réservations confirmées" icon="fi-rr-calendar-check" tone="teal" kpi={d.kpis.confirmed} spark={d.series.confirmed} onClick={onRequests} />
            </div>
            <div className="dk-grid">
              <FocusCard
                title="Activité de mes salles"
                sub="Choisissez la mesure à afficher."
                keys={d.buckets}
                group={d.period.group}
                metrics={[
                  { key: "views", label: "Vues", value: d.kpis.views.value, series: [{ name: "Vues", color: C.violet, values: d.series.views }], file: "salles-vues" },
                  {
                    key: "requests",
                    label: "Demandes",
                    value: d.kpis.requests.value,
                    series: [
                      { name: "Demandes", color: C.violet, values: d.series.requests },
                      { name: "Confirmées", color: C.gold, values: d.series.confirmed },
                    ],
                    file: "salles-demandes",
                  },
                ]}
              />
              <Card title="Demandes par statut">
                <Donut items={d.breakdowns.status} labels={VENUE} total="demandes" />
              </Card>
              <Card title="Prochains événements confirmés">
                <Agenda empty="Aucun événement confirmé à venir." items={d.upcoming.map((u: any) => ({ id: u.id, date: u.event_date, title: u.space, sub: `${u.client_name}${u.guests ? ` · ${fmt(u.guests)} invités` : ""}` }))} />
              </Card>
              <Card title="Vues par salle">
                <Bars items={d.spaces.map((s: any) => ({ key: String(s.id), value: s.views }))} labels={Object.fromEntries(d.spaces.map((s: any) => [String(s.id), s.name]))} />
              </Card>
              <Card title="Types d’événements demandés">
                <Bars items={d.breakdowns.event_types} />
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
              <KpiCard main label="Encaissé" icon="fi-rr-coins" kpi={d.kpis.collected} format={money} hint="Montants saisis par l’agence" />
              <KpiCard label="Vues de ma vitrine" icon="fi-rr-eye" tone="violet" kpi={d.kpis.views} spark={d.series.views} />
              <KpiCard label="Demandes reçues" icon="fi-rr-inbox" tone="gold" kpi={d.kpis.requests} spark={d.series.requests} onClick={onRequests} />
              <KpiCard label="Locations confirmées" icon="fi-rr-calendar-check" tone="teal" kpi={d.kpis.confirmed} spark={d.series.confirmed} onClick={onRequests} />
            </div>
            <div className="dk-grid">
              <FocusCard
                title="Activité de mon agence"
                sub="Choisissez la mesure à afficher."
                keys={d.buckets}
                group={d.period.group}
                metrics={[
                  { key: "views", label: "Vues", value: d.kpis.views.value, series: [{ name: "Vues", color: C.violet, values: d.series.views }], file: "location-vues" },
                  {
                    key: "requests",
                    label: "Demandes et devis",
                    value: d.kpis.requests.value,
                    series: [
                      { name: "Demandes", color: C.violet, values: d.series.requests },
                      { name: "Devis envoyés", color: C.gold, values: d.series.quotes },
                    ],
                    file: "location-demandes",
                  },
                ]}
              />
              <Card title="Demandes par statut">
                <Donut items={d.breakdowns.status} labels={RENTAL} total="demandes" />
              </Card>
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
