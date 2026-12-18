"use client";

import { useMemo, useState } from "react";
import useSWRInfinite from "swr/infinite";
import { eventsApi } from "@/lib/api";
import { BENIN_CITIES, beninToday, beninWeekend, frDate } from "@/lib/marketplace";
import { useEventTypes, getTypeLabel } from "@/lib/useCatalog";
import { NvEventCard } from "./Cards";
import { Applied, Chip, DiscoveryTabs, EmptyState, Field, FilterDrawer, ResultsBar, SearchBox, useQueryState, useScrollRestore } from "./Discovery";

const PAGE = 12;
const ACCESS: Record<string, string> = { free: "Gratuit", nolva: "Billets sur NOLVA", external: "Billetterie externe" };

export default function EventsDiscovery() {
  const qs = useQueryState();
  const { types } = useEventTypes();
  const q = qs.get("q") || qs.get("search");
  const city = qs.get("city");
  const when = qs.get("when"); // today | weekend
  const from = qs.get("from");
  const to = qs.get("to");
  const type = qs.get("type");
  const budget = qs.get("budget");
  const access = qs.get("access");
  const pages = Math.max(1, Number(qs.get("n")) || 1);

  // Raccourcis de date au calendrier du Bénin
  const range = useMemo(() => {
    if (when === "today") return { from: beninToday(), to: beninToday() };
    if (when === "weekend") return beninWeekend();
    return { from, to };
  }, [when, from, to]);

  const params = useMemo(
    () => ({
      search: q || undefined,
      city: city || undefined,
      type: type || undefined,
      date_from: range.from || undefined,
      date_to: range.to || undefined,
      access: access || undefined,
      budget_max: budget || undefined,
      limit: PAGE,
    }),
    [q, city, type, range.from, range.to, access, budget]
  );

  const { data, size, setSize, isLoading, isValidating, error } = useSWRInfinite(
    (i) => ["nv-events", JSON.stringify(params), i + 1],
    ([, , page]) => eventsApi.list({ ...params, page }).then((r) => r.data),
    { initialSize: pages, revalidateFirstPage: false }
  );
  const events = (data || []).flatMap((d: any) => d?.data || []);
  const total: number | null = data?.[0]?.meta?.total ?? (error ? 0 : null);
  const hasMore = total !== null && events.length < total;
  useScrollRestore(`/evenements?${qs.qs}`, Boolean(data));

  // Panneau « Tous les filtres » : brouillon appliqué sur « Voir les résultats »
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<any>({});
  const openDrawer = () => {
    setDraft({ city, from: when ? range.from : from, to: when ? range.to : to, type, budget, access });
    setOpen(true);
  };
  const applyDraft = () => {
    qs.set({ city: draft.city, from: draft.from, to: draft.to, when: null, type: draft.type, budget: draft.budget, access: draft.access });
    setOpen(false);
  };

  const toggle = (key: string, value: string, extra: Record<string, string | null> = {}) =>
    qs.set({ [key]: qs.get(key) === value ? null : value, ...extra });

  const periodLabel =
    when === "today" ? "Aujourd’hui" : when === "weekend" ? "Ce week-end" : from || to ? `${from ? `du ${frDate(from, { day: "numeric", month: "short" })}` : ""} ${to ? `au ${frDate(to, { day: "numeric", month: "short" })}` : ""}`.trim() : "";

  const applied: Applied[] = [
    q && { key: "q", label: `« ${q} »`, onRemove: () => qs.set({ q: null, search: null }) },
    periodLabel && { key: "period", label: periodLabel, onRemove: () => qs.set({ when: null, from: null, to: null }) },
    access && { key: "access", label: ACCESS[access] || access, onRemove: () => qs.set({ access: null }) },
    city && { key: "city", label: city, onRemove: () => qs.set({ city: null }) },
    type && { key: "type", label: getTypeLabel(types, type), onRemove: () => qs.set({ type: null }) },
    budget && { key: "budget", label: `Jusqu’à ${Number(budget).toLocaleString("fr-FR")} FCFA`, onRemove: () => qs.set({ budget: null }) },
  ].filter(Boolean) as Applied[];

  // État vide contextuel : « Aucun événement gratuit trouvé à Cotonou ce week-end. »
  const emptyMessage = () => {
    const accessTxt = access === "free" ? " gratuit" : access === "nolva" ? " avec billets sur NOLVA" : access === "external" ? " en billetterie externe" : "";
    const typeTxt = type ? ` (${getTypeLabel(types, type)})` : "";
    const cityTxt = city ? ` à ${city}` : "";
    const periodTxt = when === "today" ? " aujourd’hui" : when === "weekend" ? " ce week-end" : periodLabel ? ` ${periodLabel}` : "";
    const qTxt = q ? ` pour « ${q} »` : "";
    return `Aucun événement${accessTxt}${typeTxt} trouvé${qTxt}${cityTxt}${periodTxt}.`;
  };
  const emptyActions = [
    access && { label: `Retirer le filtre ${ACCESS[access]}`, onClick: () => qs.set({ access: null }) },
    periodLabel && { label: "Élargir la période", onClick: () => qs.set({ when: null, from: null, to: null }) },
    city && { label: `Retirer le filtre ${city}`, onClick: () => qs.set({ city: null }) },
    !access && !periodLabel && !city && applied.length > 0 && { label: "Tout effacer", onClick: () => qs.clear() },
  ].filter(Boolean) as { label: string; onClick: () => void }[];

  return (
    <main className="nv-scope nv-bg-white" style={{ minHeight: "60vh" }}>
      <div className="nv-container nv-discovery-head">
        <DiscoveryTabs active="evenements" />
        <h1>Que faire au Bénin ?</h1>
        <p className="nv-sub">Concerts, soirées, conférences, sorties en famille : les événements à venir près de chez vous.</p>
        <SearchBox value={q} label="Nom d’événement ou ville" placeholder="Nom d’événement ou ville" onSubmit={(v) => qs.set({ q: v, search: null })} />
        <div className="nv-chips">
          <Chip active={when === "today"} onClick={() => toggle("when", "today", { from: null, to: null })}>
            Aujourd’hui
          </Chip>
          <Chip active={when === "weekend"} onClick={() => toggle("when", "weekend", { from: null, to: null })}>
            Ce week-end
          </Chip>
          <Chip active={access === "free"} onClick={() => toggle("access", "free")}>
            Gratuit
          </Chip>
          <Chip active={access === "nolva"} onClick={() => toggle("access", "nolva")}>
            Billets sur NOLVA
          </Chip>
          <button type="button" className="nv-chip nv-chip-all" onClick={openDrawer}>
            <i className="fi fi-rr-settings-sliders" aria-hidden="true" /> Tous les filtres
          </button>
        </div>
      </div>

      <div className="nv-container" style={{ paddingBottom: 56 }}>
        <ResultsBar count={total} noun={["événement", "événements"]} applied={applied} onClearAll={() => qs.clear()} loading={isLoading} />
        {error ? (
          <EmptyState message="Les événements n’ont pas pu être chargés. Vérifiez votre connexion." actions={[{ label: "Réessayer", onClick: () => setSize(size) }]} />
        ) : isLoading ? (
          <div className="nv-spinner" role="status" aria-label="Chargement" />
        ) : events.length === 0 ? (
          <EmptyState message={emptyMessage()} actions={emptyActions} />
        ) : (
          <div className="nv-grid nv-grid-4">
            {events.map((e: any) => (
              <NvEventCard key={e.id} event={e} />
            ))}
          </div>
        )}
        {hasMore && (
          <div className="nv-more">
            <button
              type="button"
              className="nv-btn nv-btn-outline"
              disabled={isValidating}
              onClick={() => {
                setSize(size + 1);
                qs.set({ n: size + 1 }, true);
              }}
            >
              {isValidating ? "Chargement…" : "Afficher plus de résultats"}
            </button>
          </div>
        )}
      </div>

      <FilterDrawer open={open} onClose={() => setOpen(false)} onApply={applyDraft} onReset={() => setDraft({})}>
        <Field label="Ville" htmlFor="f-city">
          <select id="f-city" className="nv-select" value={draft.city || ""} onChange={(e) => setDraft({ ...draft, city: e.target.value })}>
            <option value="">Toutes les villes</option>
            {BENIN_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <p className="nv-label" style={{ margin: "4px 0 6px" }}>Dates personnalisées</p>
        <div className="nv-row">
          <Field label="Du" htmlFor="f-from">
            <input id="f-from" type="date" className="nv-input" min={beninToday()} value={draft.from || ""} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
          </Field>
          <Field label="Au" htmlFor="f-to">
            <input id="f-to" type="date" className="nv-input" min={draft.from || beninToday()} value={draft.to || ""} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
          </Field>
        </div>
        <Field label="Catégorie" htmlFor="f-type">
          <select id="f-type" className="nv-select" value={draft.type || ""} onChange={(e) => setDraft({ ...draft, type: e.target.value })}>
            <option value="">Toutes les catégories</option>
            {types.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Budget maximum par billet (FCFA)" htmlFor="f-budget">
          <input id="f-budget" type="number" min={0} step={500} inputMode="numeric" className="nv-input" value={draft.budget || ""} onChange={(e) => setDraft({ ...draft, budget: e.target.value })} />
        </Field>
        <fieldset className="nv-field">
          <legend className="nv-label">Mode d’accès</legend>
          {[["", "Tous"], ["free", "Gratuit"], ["nolva", "Billets sur NOLVA"], ["external", "Billetterie externe"]].map(([v, l]) => (
            <label key={v} className="nv-check">
              <input type="radio" name="f-access" checked={(draft.access || "") === v} onChange={() => setDraft({ ...draft, access: v })} /> {l}
            </label>
          ))}
        </fieldset>
      </FilterDrawer>
    </main>
  );
}
