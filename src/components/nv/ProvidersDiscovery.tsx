"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import useSWRInfinite from "swr/infinite";
import { providersApi } from "@/lib/api";
import { BENIN_CITIES } from "@/lib/marketplace";
import { useProviderTypes, getTypeLabel } from "@/lib/useCatalog";
import { NvProviderCard } from "./Cards";
import { Applied, Chip, DiscoveryTabs, EmptyState, Field, FilterDrawer, ResultsBar, SearchBox, useQueryState, useScrollRestore } from "./Discovery";

const PAGE = 12;
const TRADES = [
  { label: "DJ", type: "dj" },
  { label: "Traiteur", type: "traiteur" },
  { label: "Photographe", type: "photographe" },
  { label: "Décorateur", type: "decorateur" },
];

export default function ProvidersDiscovery() {
  const qs = useQueryState();
  const { types } = useProviderTypes();
  const q = qs.get("q") || qs.get("search");
  const type = qs.get("type");
  // « city » : compatibilité avec les anciens liens de recherche
  const zone = qs.get("zone") || qs.get("city");
  const verified = qs.get("verified") === "1";
  const pages = Math.max(1, Number(qs.get("n")) || 1);

  const params = useMemo(
    () => ({ search: q || undefined, type: type || undefined, zone: zone || undefined, verified: verified ? "true" : undefined, limit: PAGE }),
    [q, type, zone, verified]
  );
  const { data, size, setSize, isLoading, isValidating, error } = useSWRInfinite(
    (i) => ["nv-providers", JSON.stringify(params), i + 1],
    ([, , page]) => providersApi.list({ ...params, page }).then((r) => r.data),
    { initialSize: pages, revalidateFirstPage: false }
  );
  const providers = (data || []).flatMap((d: any) => d?.data || []);
  const total: number | null = data?.[0]?.meta?.total ?? (error ? 0 : null);
  const hasMore = total !== null && providers.length < total;
  useScrollRestore(`/prestataires?${qs.qs}`, Boolean(data));

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<any>({});
  const openDrawer = () => {
    setDraft({ zone, type, verified });
    setOpen(true);
  };
  const applyDraft = () => {
    qs.set({ zone: draft.zone, city: null, type: draft.type, verified: draft.verified ? "1" : null });
    setOpen(false);
  };

  const applied: Applied[] = [
    q && { key: "q", label: `« ${q} »`, onRemove: () => qs.set({ q: null, search: null }) },
    type && { key: "type", label: getTypeLabel(types, type), onRemove: () => qs.set({ type: null }) },
    zone && { key: "zone", label: zone, onRemove: () => qs.set({ zone: null, city: null }) },
    verified && { key: "verified", label: "Vérifiés", onRemove: () => qs.set({ verified: null }) },
  ].filter(Boolean) as Applied[];

  const emptyMessage = `Aucun prestataire${type ? ` « ${getTypeLabel(types, type)} »` : ""}${verified ? " vérifié" : ""} trouvé${q ? ` pour « ${q} »` : ""}${zone ? ` à ${zone}` : ""}.`;
  const emptyActions = [
    verified && { label: "Retirer le filtre Vérifiés", onClick: () => qs.set({ verified: null }) },
    zone && { label: "Élargir la zone", onClick: () => qs.set({ zone: null, city: null }) },
    type && { label: "Tous les métiers", onClick: () => qs.set({ type: null }) },
    !verified && !zone && !type && applied.length > 0 && { label: "Tout effacer", onClick: () => qs.clear() },
  ].filter(Boolean) as { label: string; onClick: () => void }[];

  return (
    <main className="nv-scope nv-bg-white" style={{ minHeight: "60vh" }}>
      <div className="nv-container nv-discovery-head">
        <DiscoveryTabs active="prestataires" />
        <h1>Trouvez les bons professionnels</h1>
        <p className="nv-sub">DJ, traiteurs, photographes, décorateurs… comparez les profils et demandez un devis.</p>
        <SearchBox value={q} label="Métier ou ville" placeholder="Métier ou ville" onSubmit={(v) => qs.set({ q: v, search: null })} />
        <div className="nv-chips">
          {TRADES.map((t) => (
            <Chip key={t.type} active={type === t.type} onClick={() => qs.set({ type: type === t.type ? null : t.type })}>
              {t.label}
            </Chip>
          ))}
          <Link href="/prestataires/location" className="nv-chip">
            Location de matériel
          </Link>
          <button type="button" className="nv-chip nv-chip-all" onClick={openDrawer}>
            <i className="fi fi-rr-settings-sliders" aria-hidden="true" /> Tous les filtres
          </button>
        </div>
      </div>

      <div className="nv-container" style={{ paddingBottom: 56 }}>
        <ResultsBar count={total} noun={["prestataire", "prestataires"]} applied={applied} onClearAll={() => qs.clear()} loading={isLoading} />
        {error ? (
          <EmptyState message="Les prestataires n’ont pas pu être chargés. Vérifiez votre connexion." actions={[{ label: "Réessayer", onClick: () => setSize(size) }]} />
        ) : isLoading ? (
          <div className="nv-spinner" role="status" aria-label="Chargement" />
        ) : providers.length === 0 ? (
          <EmptyState message={emptyMessage} actions={emptyActions} />
        ) : (
          <div className="nv-grid nv-grid-2">
            {providers.map((p: any) => (
              <NvProviderCard key={p.id} provider={p} typeCatalog={types} />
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
        <Field label="Ville ou zone d’intervention" htmlFor="f-zone">
          <input id="f-zone" className="nv-input" list="nv-cities" value={draft.zone || ""} onChange={(e) => setDraft({ ...draft, zone: e.target.value })} placeholder="Ex. Cotonou" />
          <datalist id="nv-cities">
            {BENIN_CITIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="Métier" htmlFor="f-type">
          <select id="f-type" className="nv-select" value={draft.type || ""} onChange={(e) => setDraft({ ...draft, type: e.target.value })}>
            <option value="">Tous les métiers</option>
            {types
              .filter((t) => t.slug !== "shooter")
              .map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.label}
                </option>
              ))}
          </select>
        </Field>
        <label className="nv-check">
          <input type="checkbox" checked={Boolean(draft.verified)} onChange={(e) => setDraft({ ...draft, verified: e.target.checked })} /> Uniquement les profils vérifiés
        </label>
      </FilterDrawer>
    </main>
  );
}
