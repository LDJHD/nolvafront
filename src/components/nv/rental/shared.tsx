"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Cart, addToCart, fcfa, mediaSrc, readCart, rentalApi } from "@/lib/marketplace";

/** Panier de demande d'une agence, synchronisé entre onglets et composants. */
export function useCart(slug: string) {
  const [cart, setCart] = useState<Cart | null>(null);
  useEffect(() => {
    const load = () => setCart(readCart(slug));
    load();
    const onChange = (e: any) => {
      if (!e.detail || e.detail === slug) load();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === `nolva_rental_cart_${slug}`) load();
    };
    window.addEventListener("nolva-cart", onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("nolva-cart", onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, [slug]);
  const count = (cart?.lines || []).reduce((n, l) => n + 1, 0);
  return { cart, count };
}

export function priceText(pricing: any, label?: string) {
  if (!pricing || pricing.is_quote || pricing.price === null || pricing.price === undefined) return "Sur devis";
  return `${fcfa(pricing.price)}${label && label !== "sur devis" ? ` ${label}` : ""}`;
}

export function ProductCard({ slug, product, agencyName, onAdded }: { slug: string; product: any; agencyName: string; onAdded?: (name: string) => void }) {
  const href = `/prestataires/location/${slug}/article/${product.id}`;
  const img = mediaSrc(product.cover?.thumb_url || product.cover?.url);
  const needsChoice = (product.variants || []).length > 0;
  const add = () => {
    addToCart(slug, agencyName, {
      type: "product",
      id: product.id,
      name: product.name,
      qty: Math.max(1, product.min_quantity || 1),
      unit_price: product.pricing?.price ?? null,
      pricing_mode: product.pricing_mode,
      cover: product.cover?.thumb_url || null,
    });
    rentalApi.cartAdd(slug, product.id).catch(() => {});
    onAdded?.(product.name);
  };
  return (
    <article className="nv-card">
      <Link href={href} className="nv-product-photo" tabIndex={-1} aria-label={product.name}>
        {img ? <img src={img} alt={`Photo : ${product.name}`} loading="lazy" /> : <span className="nv-placeholder"><span>Photo à venir</span></span>}
        {product.pricing?.promotion && (
          <span className="nv-photo-badges">
            <span className="nv-badge nv-badge-violet">Promotion</span>
          </span>
        )}
      </Link>
      <div className="nv-card-body">
        {product.category_label && <p className="nv-card-meta">{product.category_label}</p>}
        <h3 className="nv-card-title">
          <Link href={href} style={{ color: "inherit" }}>
            {product.name}
          </Link>
        </h3>
        <p className="nv-card-price" style={{ color: "var(--nv-accent)" }}>
          {product.pricing?.old_price ? <s>{fcfa(product.pricing.old_price)}</s> : null}
          {priceText(product.pricing)}
          {!product.pricing?.is_quote && <span className="nv-muted" style={{ fontWeight: 500, fontSize: 12, display: "block" }}>{product.pricing_label}</span>}
        </p>
        <p className="nv-avail">{product.stock_label}</p>
        <div className="nv-card-actions nv-flex">
          {needsChoice ? (
            <Link href={href} className="nv-btn nv-accent-btn nv-btn-sm">
              Choisir
            </Link>
          ) : (
            <button type="button" className="nv-btn nv-accent-btn nv-btn-sm" onClick={add}>
              Ajouter à ma demande
            </button>
          )}
          <Link href={href} className="nv-btn nv-btn-ghost nv-btn-sm">
            Détails
          </Link>
        </div>
      </div>
    </article>
  );
}

export function PackCard({ slug, pack, agencyName, onAdded }: { slug: string; pack: any; agencyName: string; onAdded?: (name: string) => void }) {
  const img = mediaSrc(pack.cover?.thumb_url || pack.cover?.url);
  const add = () => {
    addToCart(slug, agencyName, { type: "pack", id: pack.id, name: pack.name, qty: 1, unit_price: pack.pricing?.price ?? null, cover: pack.cover?.thumb_url || null });
    onAdded?.(pack.name);
  };
  return (
    <article className="nv-card">
      {img && (
        <div className="nv-product-photo">
          <img src={img} alt={`Pack : ${pack.name}`} loading="lazy" />
        </div>
      )}
      <div className="nv-card-body">
        <h3 className="nv-card-title">{pack.name}</h3>
        <p className="nv-card-price" style={{ color: "var(--nv-accent)" }}>
          {pack.pricing?.old_price ? <s>{fcfa(pack.pricing.old_price)}</s> : null}
          {priceText(pack.pricing)}
          {!pack.pricing?.is_quote && <span className="nv-muted" style={{ fontWeight: 500, fontSize: 12 }}> forfait</span>}
        </p>
        {pack.description && <p className="nv-muted" style={{ fontSize: 14, margin: 0 }}>{pack.description}</p>}
        <strong style={{ fontSize: 13, marginTop: 6 }}>Contenu</strong>
        <ul className="nv-list" style={{ fontSize: 13 }}>
          {(pack.lines || []).map((l: any, i: number) => (
            <li key={i}>
              {l.qty} × {l.label}
            </li>
          ))}
          {(pack.services || []).map((s: any, i: number) => (
            <li key={`s${i}`}>
              {s.label} — {s.mode === "included" ? "inclus" : s.price ? `option ${fcfa(s.price)}` : "option sur devis"}
            </li>
          ))}
        </ul>
        {pack.excluded && (
          <p className="nv-muted" style={{ fontSize: 13, margin: 0 }}>
            <strong>À payer séparément :</strong> {pack.excluded}
          </p>
        )}
        <div className="nv-card-actions">
          <button type="button" className="nv-btn nv-accent-btn nv-btn-sm" onClick={add}>
            Ajouter le pack à ma demande
          </button>
        </div>
      </div>
    </article>
  );
}

export function AddedToast({ name, slug, onClose }: { name: string | null; slug: string; onClose: () => void }) {
  useEffect(() => {
    if (!name) return;
    const t = setTimeout(onClose, 6000);
    return () => clearTimeout(t);
  }, [name, onClose]);
  if (!name) return null;
  return (
    <div role="status" aria-live="polite" className="nv-scope" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: 96, zIndex: 1080, background: "#1b1027", color: "#fff", borderRadius: 12, padding: "12px 16px", display: "flex", gap: 12, alignItems: "center", maxWidth: "92vw", boxShadow: "0 12px 30px rgba(0,0,0,.3)" }}>
      <span>« {name} » ajouté à votre demande.</span>
      <Link href={`/prestataires/location/${slug}/demande`} className="nv-btn nv-btn-gold nv-btn-sm">
        Voir ma demande
      </Link>
    </div>
  );
}

export function CartFab({ slug, count }: { slug: string; count: number }) {
  if (!count) return null;
  return (
    <Link href={`/prestataires/location/${slug}/demande`} className="nv-btn nv-btn-gold nv-cart-fab nv-hide-mobile">
      Ma demande ({count})
    </Link>
  );
}
