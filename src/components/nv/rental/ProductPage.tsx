"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { addToCart, beninToday, fcfa, frDate, readCart, rentalApi, writeCart } from "@/lib/marketplace";
import Gallery from "../Gallery";
import { AddedToast, CartFab, ProductCard, priceText, useCart } from "./shared";

/** Fiche article publique d'une agence de location. */
export default function ProductPage({ slug, id }: { slug: string; id: string }) {
  const { data, error, isLoading } = useSWR(["nv-rental-product", slug, id], () => rentalApi.product(slug, id).then((r) => r.data), { revalidateOnFocus: false });
  const { cart, count } = useCart(slug);
  const [variant, setVariant] = useState("");
  const [qty, setQty] = useState(1);
  const [services, setServices] = useState<string[]>([]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [estimate, setEstimate] = useState<any>(null);
  const [added, setAdded] = useState<string | null>(null);
  const p = data?.product;
  const a = data?.agency;

  useEffect(() => {
    if (p) setQty(Math.max(1, p.min_quantity || 1));
  }, [p]);
  useEffect(() => {
    if (cart?.start_date && !start) setStart(cart.start_date);
    if (cart?.end_date && !end) setEnd(cart.end_date);
  }, [cart, start, end]);

  // Estimation calculée par le serveur (jamais à partir des prix du navigateur)
  useEffect(() => {
    if (!p || !qty || qty < 1) return;
    const t = setTimeout(() => {
      rentalApi
        .estimate(slug, { start_date: start || undefined, end_date: end || start || undefined, lines: [{ type: "product", id: p.id, qty, variant_id: variant || null, services }] })
        .then((r) => setEstimate(r.data))
        .catch(() => setEstimate(null));
    }, 300);
    return () => clearTimeout(t);
  }, [p, qty, variant, services, start, end, slug]);

  if (isLoading) return <div className="nv-spinner" role="status" aria-label="Chargement" />;
  if (error || !p || !a) {
    return (
      <main className="nv-scope nv-container nv-section">
        <div className="nv-empty">
          <p>Cet article est introuvable ou n’est plus proposé.</p>
          <Link href={`/prestataires/location/${slug}`} className="nv-btn nv-btn-violet">
            Retour à la boutique
          </Link>
        </div>
      </main>
    );
  }

  const variants: any[] = p.variants || [];
  const svc: any[] = p.services || [];
  const included = svc.filter((s) => s.mode === "included");
  const options = svc.filter((s) => s.mode !== "included");
  const v = variants.find((x) => String(x.id) === variant);
  const minQ = Math.max(1, p.min_quantity || 1);
  const line = estimate?.lines?.[0];
  const estErr = estimate?.errors?.[0];

  const add = () => {
    if (variants.length && !variant) return;
    addToCart(slug, a.name, {
      type: "product",
      id: p.id,
      name: p.name,
      qty,
      variant_id: variant || null,
      variant_label: v?.label || null,
      services,
      unit_price: p.pricing?.price ?? null,
      pricing_mode: p.pricing_mode,
      cover: p.cover?.thumb_url || null,
    });
    if (start) {
      const c = readCart(slug);
      if (c) writeCart({ ...c, start_date: start, end_date: end || start });
    }
    rentalApi.cartAdd(slug, p.id).catch(() => {});
    setAdded(p.name);
  };

  return (
    <main className="nv-scope nv-has-sticky" style={{ background: "#fff", ["--nv-accent" as any]: a.accent_color || "#27143F" }}>
      <div className="nv-container">
        <nav className="nv-breadcrumb" aria-label="Fil d’Ariane">
          <Link href="/prestataires/location">Location de matériel</Link> › <Link href={`/prestataires/location/${slug}`}>{a.name}</Link> › {p.name}
        </nav>
        <div className="nv-detail" style={{ paddingTop: 16, paddingBottom: 56 }}>
          <div>
            <Gallery media={p.media || []} title={p.name} />
            <header style={{ margin: "18px 0" }}>
              {p.category_label && <span className="nv-badge">{p.category_label}</span>}
              <h1 style={{ fontSize: "clamp(24px,3.2vw,34px)", fontWeight: 800, margin: "6px 0" }}>{p.name}</h1>
              <p style={{ fontSize: 20, fontWeight: 800, color: "var(--nv-accent)", margin: 0 }}>
                {p.pricing?.old_price ? <s className="nv-muted" style={{ fontWeight: 500, fontSize: 15, marginRight: 8 }}>{fcfa(p.pricing.old_price)}</s> : null}
                {priceText(p.pricing)} <span className="nv-muted" style={{ fontSize: 14, fontWeight: 500 }}>{p.pricing?.is_quote ? "" : p.pricing_label}</span>
              </p>
              {p.unit_label && <p className="nv-muted" style={{ margin: "2px 0 0" }}>Unité : {p.unit_label}{p.min_duration ? ` · durée minimum ${p.min_duration} jour(s)` : ""}</p>}
              <p className="nv-avail" style={{ marginTop: 6 }}>{p.stock_label}</p>
            </header>
            {p.summary && <p className="nv-pre" style={{ fontSize: 16 }}>{p.summary}</p>}
            {p.description && (
              <section className="nv-block" aria-labelledby="p-desc">
                <h2 id="p-desc">Description</h2>
                <p className="nv-pre">{p.description}</p>
              </section>
            )}
            <section className="nv-block" aria-labelledby="p-incl">
              <h2 id="p-incl">Inclus</h2>
              {included.length ? <ul className="nv-list">{included.map((s) => <li key={s.label}>{s.label}</li>)}</ul> : <p className="nv-muted">L’article seul.</p>}
            </section>
            <section className="nv-block" aria-labelledby="p-opt">
              <h2 id="p-opt">En option</h2>
              {options.length > 0 ? (
                <ul className="nv-list">
                  {options.map((s) => (
                    <li key={s.label}>
                      {s.label} — {s.price ? fcfa(s.price) : "sur devis"}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="nv-muted">Aucune option proposée pour cet article.</p>
              )}
            </section>
            <section className="nv-block" aria-labelledby="p-cond">
              <h2 id="p-cond">Conditions</h2>
              {p.min_quantity > 1 && <p>Quantité minimale : {p.min_quantity}</p>}
              {p.conditions ? (
                <p className="nv-pre">{p.conditions}</p>
              ) : a.rental_terms ? (
                <p className="nv-pre">{a.rental_terms}</p>
              ) : (
                <p className="nv-muted">Casse, retard et frais particuliers précisés par l’agence dans le devis.</p>
              )}
            </section>
            <section className="nv-block" aria-labelledby="p-trans">
              <h2 id="p-trans">Transport et caution</h2>
              <p>Caution : {p.deposit_amount ? fcfa(p.deposit_amount) : "à confirmer par l’agence"}</p>
              <p className="nv-pre">{a.delivery_info || "Frais de livraison et de manutention à confirmer dans le devis."}</p>
            </section>
            {data.unavailable_periods?.length > 0 && (
              <section className="nv-block" aria-labelledby="p-unav">
                <h2 id="p-unav">Périodes déjà réservées ou indisponibles</h2>
                <ul className="nv-list">
                  {data.unavailable_periods.slice(0, 10).map((u: any, i: number) => (
                    <li key={i}>
                      {frDate(u.start_date, { day: "numeric", month: "short" })} → {frDate(u.end_date, { day: "numeric", month: "short" })}
                      {u.quantity ? ` (${u.quantity} unité(s))` : ""}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside className="nv-aside" aria-label="Ajouter à ma demande" id="choisir">
            {variants.length > 0 && (
              <div className="nv-field">
                <label htmlFor="p-var">Variante</label>
                <select id="p-var" className="nv-select" value={variant} onChange={(e) => setVariant(e.target.value)}>
                  <option value="">— Choisir —</option>
                  {variants.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.label}
                      {x.price ? ` — ${fcfa(x.price)}` : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="nv-field">
              <label htmlFor="p-qty">Quantité</label>
              <div className="nv-qty">
                <button type="button" aria-label="Diminuer" onClick={() => setQty((q) => Math.max(minQ, q - 1))}>
                  −
                </button>
                <input id="p-qty" type="number" inputMode="numeric" min={minQ} value={qty} onChange={(e) => setQty(Math.max(1, Math.floor(Number(e.target.value) || 1)))} />
                <button type="button" aria-label="Augmenter" onClick={() => setQty((q) => q + 1)}>
                  +
                </button>
              </div>
            </div>
            <div className="nv-row">
              <div className="nv-field">
                <label htmlFor="p-start">{p.pricing_mode === "unit_day" ? "Début" : "Jour de l’événement"}</label>
                <input id="p-start" type="date" className="nv-input" min={beninToday()} value={start} onChange={(e) => setStart(e.target.value)} />
              </div>
              {p.pricing_mode === "unit_day" && (
                <div className="nv-field">
                  <label htmlFor="p-end">Fin</label>
                  <input id="p-end" type="date" className="nv-input" min={start || beninToday()} value={end} onChange={(e) => setEnd(e.target.value)} />
                </div>
              )}
            </div>
            {options.length > 0 && (
              <fieldset className="nv-field">
                <legend className="nv-label">Options</legend>
                {options.map((s) => (
                  <label key={s.label} className="nv-check">
                    <input type="checkbox" checked={services.includes(s.label)} onChange={(e) => setServices(e.target.checked ? [...services, s.label] : services.filter((x) => x !== s.label))} />
                    {s.label} {s.price ? `(+ ${fcfa(s.price)})` : "(sur devis)"}
                  </label>
                ))}
              </fieldset>
            )}
            <div className="nv-recap">
              <div>
                <span>Estimation</span>
                <strong>{line ? (line.line_total === null ? "Sur devis" : fcfa(line.line_total)) : "—"}</strong>
              </div>
              {line?.days > 1 && (
                <div>
                  <span>Durée facturée</span>
                  <strong>{line.days} jours</strong>
                </div>
              )}
              <p className="nv-muted" style={{ fontSize: 12, margin: "6px 0 0" }}>
                Montant final confirmé dans le devis. Livraison, manutention et caution à confirmer.
              </p>
            </div>
            {estErr && <p className="nv-error">{estErr}</p>}
            <button type="button" className="nv-btn nv-btn-gold nv-btn-block" disabled={Boolean(variants.length && !variant)} onClick={add}>
              Ajouter à ma demande
            </button>
            {variants.length > 0 && !variant && <small className="nv-muted">Choisissez une variante.</small>}
            <Link href={`/prestataires/location/${slug}/demande`} className="nv-btn nv-btn-outline nv-btn-block">
              Voir ma demande{count ? ` (${count})` : ""}
            </Link>
          </aside>
        </div>
        {data.similar?.length > 0 && (
          <section style={{ paddingBottom: 56 }} aria-labelledby="p-sim">
            <h2 id="p-sim" style={{ fontSize: 22, fontWeight: 800 }}>
              Dans la même catégorie
            </h2>
            <div className="nv-grid nv-grid-4" style={{ marginTop: 12 }}>
              {data.similar.slice(0, 4).map((s: any) => (
                <ProductCard key={s.id} slug={slug} product={s} agencyName={a.name} onAdded={setAdded} />
              ))}
            </div>
          </section>
        )}
      </div>
      <div className="nv-sticky-cta">
        <div className="nv-sticky-price">
          {p.name}
          <strong>{priceText(p.pricing)}</strong>
        </div>
        <a href="#choisir" className="nv-btn nv-btn-gold">
          Ajouter à ma demande
        </a>
      </div>
      <CartFab slug={slug} count={count} />
      <AddedToast name={added} slug={slug} onClose={() => setAdded(null)} />
    </main>
  );
}
