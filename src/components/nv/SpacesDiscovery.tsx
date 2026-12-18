"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import useSWRInfinite from "swr/infinite";
import { providersApi } from "@/lib/api";
import { BENIN_CITIES, EQUIPMENTS, SPACE_TYPES, beninToday, frDate, venuesApi } from "@/lib/marketplace";
import { normalizeList } from "@/lib/nolvaData";
import { NvLegacyVenueCard, NvSpaceCard } from "./Cards";
import { Applied, Chip, DiscoveryTabs, EmptyState, Field, FilterDrawer, ResultsBar, SearchBox, useQueryState, useScrollRestore } from "./Discovery";

const PAGE = 12;

export default function SpacesDiscovery() {
  const qs = useQueryState();
  const q = qs.get("q") || qs.get("search");
  const city = qs.get("city");
  const guests = qs.get("guests");
  const outdoor = qs.get("outdoor") === "1";
  const date = qs.get("date");
  const budget = qs.get("budget");
  const type = qs.get("type");
  const equipment = qs.get("equipment");
  const pages = Math.max(1, Number(qs.get("n")) || 1);

  const params = useMemo(
    () => ({
      search: q || undefined,
      city: city || undefined,
      guests: guests || undefined,
      outdoor: outdoor ? "1" : undefined,
      date: date || undefined,
      budget_max: budget || undefined,
      type: type || undefined,
      equipment: equipment || undefined,
      limit: PAGE,
    }),
    [q, city, guests, outdoor, date, budget, type, equipment]
  );
  const { data, size, setSize, isLoading, isValidating, error } = useSWRInfinite(
    (i) => ["nv-spaces", JSON.stringify(params), i + 1],
    ([, , page]) => venuesApi.spaces({ ...params, page }).then((r) => r.data),
    { initialSize: pages, revalidateFirstPage: false }
  );
  const spaces = (data || []).flatMap((d: any) => d?.data || []);
  const total: number | null = data?.[0]?.meta?.total ?? (error ? 0 : null);
  const hasMore = total !== null && spaces.length < total;
  useScrollRestore(`/salles?${qs.qs}`, Boolean(data));

  // Profils de lieux existants (prestataires « ESPACE/Salle des fêtes »), présentés sous leur libellé réel.
  const legacyFiltersOk = !guests && !outdoor && !date && !budget && !type && !equipment;
  const { data: legacyData } = useSWR(legacyFiltersOk ? ["nv-legacy-venues", q, city] : null, () =>
    providersApi.list({ type: "shooter", search: q || undefined, zone: city || undefined, limit: 12 }).then((r) => r.data)
  );
  const legacy = normalizeList(legacyData);

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<any>({});
  const eqList = equipment ? equipment.split(",").filter(Boolean) : [];
  const openDrawer = () => {
    setDraft({ city, guests, date, budget, type, outdoor, equipment: eqList });
    setOpen(true);
  };
  const applyDraft = () => {
    qs.set({
      city: draft.city,
      guests: draft.guests,
      date: draft.date,
      budget: draft.budget,
      type: draft.type,
      outdoor: draft.outdoor ? "1" : null,
      equipment: (draft.equipment || []).join(","),
    });
    setOpen(false);
  };

  const applied: Applied[] = [
    q && { key: "q", label: `« ${q} »`, onRemove: () => qs.set({ q: null, search: null }) },
    city && { key: "city", label: city, onRemove: () => qs.set({ city: null }) },
    guests && { key: "guests", label: `${guests} invités et plus`, onRemove: () => qs.set({ guests: null }) },
    outdoor && { key: "outdoor", label: "En plein air", onRemove: () => qs.set({ outdoor: null }) },
    date && { key: "date", label: `Le ${frDate(date, { day: "numeric", month: "long" })}`, onRemove: () => qs.set({ date: null }) },
    budget && { key: "budget", label: `Budget ≤ ${Number(budget).toLocaleString("fr-FR")} FCFA`, onRemove: () => qs.set({ budget: null }) },
    type && { key: "type", label: SPACE_TYPES[type] || type, onRemove: () => qs.set({ type: null }) },
    ...eqList.map((e) => ({ key: `eq-${e}`, label: e, onRemove: () => qs.set({ equipment: eqList.filter((x) => x !== e).join(",") }) })),
  ].filter(Boolean) as Applied[];

  const toggleCity = (c: string) => qs.set({ city: city === c ? null : c });

  return (
    <main className="nv-scope nv-bg-lavender" style={{ minHeight: "60vh" }}>
      <div className="nv-container nv-discovery-head">
        <DiscoveryTabs active="salles" />
        <h1>Trouvez le lieu idéal pour votre événement</h1>
        <p className="nv-sub">Explorez les salles, comparez les offres et trouvez l’espace adapté à votre budget.</p>
        <SearchBox value={q} label="Nom de salle ou ville" placeholder="Nom de salle, établissement, quartier ou ville" onSubmit={(v) => qs.set({ q: v, search: null })} />
        <div className="nv-chips">
          <Chip active={city === "Cotonou"} onClick={() => toggleCity("Cotonou")}>
            Cotonou
          </Chip>
          <Chip active={city === "Abomey-Calavi"} onClick={() => toggleCity("Abomey-Calavi")}>
            Abomey-Calavi
          </Chip>
          <Chip active={guests === "100"} onClick={() => qs.set({ guests: guests === "100" ? null : "100" })}>
            100 invités et plus
          </Chip>
          <Chip active={outdoor} onClick={() => qs.set({ outdoor: outdoor ? null : "1" })}>
            En plein air
          </Chip>
          <button type="button" className="nv-chip nv-chip-all" onClick={openDrawer}>
            <i className="fi fi-rr-settings-sliders" aria-hidden="true" /> Tous les filtres
          </button>
        </div>
      </div>

      <div className="nv-container" style={{ paddingBottom: 56 }}>
        <ResultsBar count={total} noun={["salle trouvée", "salles trouvées"]} applied={applied} onClearAll={() => qs.clear()} loading={isLoading} />
        {error ? (
          <EmptyState message="Les salles n’ont pas pu être chargées. Vérifiez votre connexion." actions={[{ label: "Réessayer", onClick: () => setSize(size) }]} />
        ) : isLoading ? (
          <div className="nv-spinner" role="status" aria-label="Chargement" />
        ) : spaces.length === 0 ? (
          <EmptyState
            message={`Aucun espace trouvé${q ? ` pour « ${q} »` : ""}${city ? ` à ${city}` : ""}${guests ? ` pour ${guests} invités et plus` : ""}${outdoor ? " en plein air" : ""}${date ? ` le ${frDate(date, { day: "numeric", month: "long" })}` : ""}.`}
            actions={[
              ...(outdoor ? [{ label: "Retirer le filtre En plein air", onClick: () => qs.set({ outdoor: null }) }] : []),
              ...(guests ? [{ label: "Retirer le nombre d’invités", onClick: () => qs.set({ guests: null }) }] : []),
              ...(applied.length ? [{ label: "Réinitialiser les filtres", onClick: () => qs.clear() }] : []),
            ]}
          />
        ) : (
          <div className="nv-grid nv-grid-3">
            {spaces.map((s: any) => (
              <NvSpaceCard key={s.id} space={s} date={date || undefined} />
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

        {legacyFiltersOk && legacy.length > 0 && (
          <section style={{ marginTop: 48 }} aria-labelledby="nv-legacy-title">
            <div className="nv-section-head">
              <div>
                <h2 id="nv-legacy-title">Autres lieux référencés sur NOLVA</h2>
                <p>Profils d’espaces et salles des fêtes présentés par leurs gestionnaires.</p>
              </div>
            </div>
            <div className="nv-grid nv-grid-3">
              {legacy.map((p: any) => (
                <NvLegacyVenueCard key={p.id} provider={p} />
              ))}
            </div>
          </section>
        )}
      </div>

      <FilterDrawer open={open} onClose={() => setOpen(false)} onApply={applyDraft} onReset={() => setDraft({})}>
        <Field label="Ville ou quartier" htmlFor="f-city">
          <input id="f-city" className="nv-input" list="nv-cities-s" value={draft.city || ""} onChange={(e) => setDraft({ ...draft, city: e.target.value })} placeholder="Ex. Cotonou, Fidjrossè" />
          <datalist id="nv-cities-s">
            {BENIN_CITIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <div className="nv-row">
          <Field label="Nombre d’invités" htmlFor="f-guests">
            <input id="f-guests" type="number" min={1} inputMode="numeric" className="nv-input" value={draft.guests || ""} onChange={(e) => setDraft({ ...draft, guests: e.target.value })} />
          </Field>
          <Field label="Date souhaitée" htmlFor="f-date" hint="Selon les disponibilités déclarées, à confirmer.">
            <input id="f-date" type="date" min={beninToday()} className="nv-input" value={draft.date || ""} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          </Field>
        </div>
        <Field label="Budget maximum par formule (FCFA)" htmlFor="f-budget">
          <input id="f-budget" type="number" min={0} step={5000} inputMode="numeric" className="nv-input" value={draft.budget || ""} onChange={(e) => setDraft({ ...draft, budget: e.target.value })} />
        </Field>
        <Field label="Type de lieu" htmlFor="f-type">
          <select id="f-type" className="nv-select" value={draft.type || ""} onChange={(e) => setDraft({ ...draft, type: e.target.value })}>
            <option value="">Tous les types</option>
            {Object.entries(SPACE_TYPES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <label className="nv-check" style={{ marginBottom: 12 }}>
          <input type="checkbox" checked={Boolean(draft.outdoor)} onChange={(e) => setDraft({ ...draft, outdoor: e.target.checked })} /> En plein air
        </label>
        <fieldset className="nv-field">
          <legend className="nv-label">Équipements</legend>
          <div className="nv-checks">
            {EQUIPMENTS.map((e) => {
              const list: string[] = draft.equipment || [];
              return (
                <label key={e} className="nv-check">
                  <input
                    type="checkbox"
                    checked={list.includes(e)}
                    onChange={(ev) => setDraft({ ...draft, equipment: ev.target.checked ? [...list, e] : list.filter((x) => x !== e) })}
                  />{" "}
                  {e}
                </label>
              );
            })}
          </div>
        </fieldset>
      </FilterDrawer>
    </main>
  );
}
