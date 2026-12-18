"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import useSWR from "swr";
import useSWRInfinite from "swr/infinite";
import { BENIN_CITIES, mediaSrc, rentalApi } from "@/lib/marketplace";
import { Applied, EmptyState, Field, FilterDrawer, ResultsBar, useQueryState, useScrollRestore } from "../Discovery";

const PAGE = 12;

function AgencyCard({ a }: { a: any }) {
  const href = `/prestataires/location/${a.slug}`;
  const img = mediaSrc(a.cover?.thumb_url || a.cover?.url);
  return (
    <article className="nv-card">
      <Link href={href} className="nv-space-photo" tabIndex={-1} aria-label={a.name}>
        {img ? <img src={img} alt={`Couverture : ${a.name}`} loading="lazy" /> : <span className="nv-placeholder"><span>Photo à venir</span></span>}
        {a.is_sponsored && (
          <span className="nv-photo-badges">
            <span className="nv-badge nv-badge-gold">Sponsorisé</span>
          </span>
        )}
      </Link>
      <div className="nv-card-body">
        <h3 className="nv-card-title">
          <Link href={href} style={{ color: "inherit" }}>
            {a.name}
          </Link>
        </h3>
        <p className="nv-card-meta">
          <i className="fi fi-rr-marker" aria-hidden="true" /> {[a.district, a.city].filter(Boolean).join(", ") || "Ville à préciser"}
        </p>
        {a.specialties?.length > 0 && (
          <div className="nv-flex" style={{ gap: 6 }}>
            {a.specialties.map((s: string) => (
              <span key={s} className="nv-badge">
                {s}
              </span>
            ))}
          </div>
        )}
        {a.short_description && (
          <p className="nv-muted" style={{ fontSize: 14, margin: "4px 0 0", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {a.short_description}
          </p>
        )}
        <p className="nv-avail">
          {[a.delivery_available && "Livraison possible", a.installation_available && "Installation possible", a.product_count && `${a.product_count} article${a.product_count > 1 ? "s" : ""}`].filter(Boolean).join(" · ")}
        </p>
        <div className="nv-card-actions">
          <Link href={href} className="nv-btn nv-btn-violet nv-btn-sm">
            Découvrir la boutique
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Annuaire « Location de matériel » (point d'entrée dans Prestataires). */
export default function RentalDirectory() {
  const qs = useQueryState();
  const { data: specialties } = useSWR("nv-rental-specialties", () => rentalApi.specialties().then((r) => r.data));
  const q = qs.get("q");
  const city = qs.get("city");
  const zone = qs.get("zone");
  const category = qs.get("category");
  const delivery = qs.get("delivery") === "1";
  const installation = qs.get("installation") === "1";
  const priceMax = qs.get("price_max");
  const pages = Math.max(1, Number(qs.get("n")) || 1);

  const params = useMemo(
    () => ({
      search: q || undefined,
      city: city || undefined,
      zone: zone || undefined,
      category: category || undefined,
      delivery: delivery ? "1" : undefined,
      installation: installation ? "1" : undefined,
      price_max: priceMax || undefined,
      limit: PAGE,
    }),
    [q, city, zone, category, delivery, installation, priceMax]
  );
  const { data, size, setSize, isLoading, isValidating, error } = useSWRInfinite(
    (i) => ["nv-agencies", JSON.stringify(params), i + 1],
    ([, , page]) => rentalApi.agencies({ ...params, page }).then((r) => r.data),
    { initialSize: pages, revalidateFirstPage: false }
  );
  const agencies = (data || []).flatMap((d: any) => d?.data || []);
  const total: number | null = data?.[0]?.meta?.total ?? (error ? 0 : null);
  const hasMore = total !== null && agencies.length < total;
  useScrollRestore(`/prestataires/location?${qs.qs}`, Boolean(data));

  const [form, setForm] = useState({ q, city, zone });
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<any>({});
  const specLabel = (slug: string) => (specialties || []).find((s: any) => s.slug === slug)?.label || slug;

  const applied: Applied[] = [
    q && { key: "q", label: `« ${q} »`, onRemove: () => qs.set({ q: null }) },
    city && { key: "city", label: city, onRemove: () => qs.set({ city: null }) },
    zone && { key: "zone", label: `Livraison : ${zone}`, onRemove: () => qs.set({ zone: null }) },
    category && { key: "category", label: specLabel(category), onRemove: () => qs.set({ category: null }) },
    delivery && { key: "delivery", label: "Livraison possible", onRemove: () => qs.set({ delivery: null }) },
    installation && { key: "installation", label: "Installation possible", onRemove: () => qs.set({ installation: null }) },
    priceMax && { key: "price", label: `Prix ≤ ${Number(priceMax).toLocaleString("fr-FR")} FCFA`, onRemove: () => qs.set({ price_max: null }) },
  ].filter(Boolean) as Applied[];

  return (
    <main className="nv-scope nv-bg-white" style={{ minHeight: "60vh" }}>
      <div className="nv-container nv-discovery-head">
        <nav className="nv-breadcrumb" aria-label="Fil d’Ariane" style={{ paddingTop: 0, marginBottom: 10 }}>
          <Link href="/prestataires">Prestataires</Link> › Location de matériel
        </nav>
        <h1>Louez le matériel idéal pour votre événement</h1>
        <p className="nv-sub">Chaises, chapiteaux, sonorisation, éclairage, décoration : comparez les agences, composez votre demande et recevez un devis.</p>
        <form
          className="nv-discovery-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            qs.set({ q: form.q?.trim(), city: form.city?.trim(), zone: form.zone?.trim() });
          }}
        >
          <label className="nv-sr-only" htmlFor="r-q">Produit, agence ou spécialité</label>
          <input id="r-q" className="nv-input" type="search" placeholder="Produit, agence ou spécialité" value={form.q || ""} onChange={(e) => setForm({ ...form, q: e.target.value })} />
          <label className="nv-sr-only" htmlFor="r-city">Ville ou quartier</label>
          <input id="r-city" className="nv-input" list="r-cities" placeholder="Ville ou quartier" value={form.city || ""} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          <label className="nv-sr-only" htmlFor="r-zone">Zone de livraison</label>
          <input id="r-zone" className="nv-input" list="r-cities" placeholder="Zone de livraison" value={form.zone || ""} onChange={(e) => setForm({ ...form, zone: e.target.value })} />
          <datalist id="r-cities">
            {BENIN_CITIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <button type="submit" className="nv-btn nv-btn-violet">
            Rechercher
          </button>
        </form>
        <div className="nv-chips">
          {(specialties || []).slice(0, 6).map((s: any) => (
            <button key={s.slug} type="button" className="nv-chip" aria-pressed={category === s.slug} onClick={() => qs.set({ category: category === s.slug ? null : s.slug })}>
              {s.label}
            </button>
          ))}
          <button
            type="button"
            className="nv-chip nv-chip-all"
            onClick={() => {
              setDraft({ category, delivery, installation, priceMax });
              setOpen(true);
            }}
          >
            <i className="fi fi-rr-settings-sliders" aria-hidden="true" /> Tous les filtres
          </button>
        </div>
      </div>

      <div className="nv-container" style={{ paddingBottom: 56 }}>
        <ResultsBar count={total} noun={["agence trouvée", "agences trouvées"]} applied={applied} onClearAll={() => { setForm({ q: "", city: "", zone: "" }); qs.clear(); }} loading={isLoading} />
        {error ? (
          <EmptyState message="Les agences n’ont pas pu être chargées. Vérifiez votre connexion." actions={[{ label: "Réessayer", onClick: () => setSize(size) }]} />
        ) : isLoading ? (
          <div className="nv-spinner" role="status" aria-label="Chargement" />
        ) : agencies.length === 0 ? (
          <EmptyState message="Aucun résultat" actions={applied.length ? [{ label: "Réinitialiser les filtres", onClick: () => { setForm({ q: "", city: "", zone: "" }); qs.clear(); } }] : []} />
        ) : (
          <div className="nv-grid nv-grid-3">
            {agencies.map((a: any) => (
              <AgencyCard key={a.id} a={a} />
            ))}
          </div>
        )}
        {hasMore && (
          <div className="nv-more">
            <button type="button" className="nv-btn nv-btn-outline" disabled={isValidating} onClick={() => { setSize(size + 1); qs.set({ n: size + 1 }, true); }}>
              {isValidating ? "Chargement…" : "Afficher plus de résultats"}
            </button>
          </div>
        )}
      </div>

      <FilterDrawer
        open={open}
        onClose={() => setOpen(false)}
        onReset={() => setDraft({})}
        onApply={() => {
          qs.set({ category: draft.category, delivery: draft.delivery ? "1" : null, installation: draft.installation ? "1" : null, price_max: draft.priceMax });
          setOpen(false);
        }}
      >
        <Field label="Catégorie de matériel" htmlFor="rf-cat">
          <select id="rf-cat" className="nv-select" value={draft.category || ""} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
            <option value="">Toutes les catégories</option>
            {(specialties || []).map((s: any) => (
              <option key={s.slug} value={s.slug}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Prix indicatif maximum d’un article (FCFA)" htmlFor="rf-price">
          <input id="rf-price" type="number" min={0} step={500} className="nv-input" value={draft.priceMax || ""} onChange={(e) => setDraft({ ...draft, priceMax: e.target.value })} />
        </Field>
        <label className="nv-check">
          <input type="checkbox" checked={Boolean(draft.delivery)} onChange={(e) => setDraft({ ...draft, delivery: e.target.checked })} /> Livraison possible
        </label>
        <label className="nv-check">
          <input type="checkbox" checked={Boolean(draft.installation)} onChange={(e) => setDraft({ ...draft, installation: e.target.checked })} /> Installation possible
        </label>
      </FilterDrawer>
    </main>
  );
}
