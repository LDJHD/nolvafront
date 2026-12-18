"use client";

import { useState } from "react";
import { apiError, fieldErrors, myAgencyApi } from "@/lib/marketplace";
import MediaManager from "../MediaManager";
import { F, RowsEditor } from "../fields";

export const PRICING_MODES: [string, string][] = [
  ["unit_day", "Prix par unité et par jour"],
  ["event", "Forfait par unité pour l’événement"],
  ["quote", "Sur devis"],
];

function pick(p: any) {
  return {
    name: p?.name || "",
    sku: p?.sku || "",
    category_id: p?.category_id ? String(p.category_id) : "",
    summary: p?.summary || "",
    description: p?.description || "",
    pricing_mode: p?.pricing_mode || "unit_day",
    price: p?.price ?? "",
    unit_label: p?.unit_label || "",
    min_duration: p?.min_duration ?? "",
    min_quantity: p?.min_quantity ?? "",
    stock_qty: p?.stock_qty ?? "",
    variants: p?.variants || [],
    services: p?.services || [],
    conditions: p?.conditions || "",
    deposit_amount: p?.deposit_amount ?? "",
  };
}

const num = (v: any) => (v === "" || v === null || v === undefined ? null : Number(v));

/** Création / modification d'un article : enregistrement explicite, médias après création. */
export default function ProductEditor({
  product,
  categories,
  onCategoriesChange,
  onSaved,
  compact,
}: {
  product: any | null;
  categories: any[];
  onCategoriesChange: () => Promise<any>;
  onSaved: (id: number, msg: string) => void;
  compact?: boolean;
}) {
  const [f, setF] = useState<any>(pick(product));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [newCat, setNewCat] = useState("");
  const [media, setMedia] = useState<any[]>(product?.media || []);
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = "Nom obligatoire.";
    if (!f.category_id) e.category_id = "Catégorie obligatoire.";
    if (f.pricing_mode !== "quote" && f.price === "") e.price = "Indiquez le prix en FCFA ou choisissez « Sur devis ».";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setErr("");
    const data = {
      ...f,
      category_id: Number(f.category_id),
      price: f.pricing_mode === "quote" ? null : num(f.price),
      min_duration: num(f.min_duration),
      min_quantity: num(f.min_quantity),
      stock_qty: num(f.stock_qty),
      deposit_amount: num(f.deposit_amount),
      sku: f.sku.trim() || null,
    };
    try {
      if (product?.id) {
        const r = await myAgencyApi.updateProduct(product.id, data);
        onSaved(product.id, r.data?.message || "Article enregistré");
      } else {
        const r = await myAgencyApi.createProduct(data);
        onSaved(r.data.id, "Article enregistré en brouillon : ajoutez maintenant sa photo principale.");
      }
    } catch (er) {
      setErrors(fieldErrors(er));
      setErr(apiError(er));
    } finally {
      setBusy(false);
    }
  };

  const addCategory = async () => {
    const label = newCat.trim();
    if (!label) return;
    try {
      const r = await myAgencyApi.createCategory({ label });
      await onCategoriesChange();
      set("category_id", String(r.data.id));
      setNewCat("");
    } catch (er) {
      setErr(apiError(er));
    }
  };

  return (
    <div>
      {err && <p className="nv-alert nv-alert-error">{err}</p>}
      <div className="nv-row">
        <F label="Nom de l’article *" id="pr-name" error={errors.name}>
          <input id="pr-name" className="nv-input" maxLength={160} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex. Chaise Napoléon dorée" />
        </F>
        <F label="Référence interne (facultative, unique)" id="pr-sku" error={errors.sku}>
          <input id="pr-sku" className="nv-input" maxLength={60} value={f.sku} onChange={(e) => set("sku", e.target.value)} />
        </F>
      </div>
      <div className="nv-row">
        <F label="Catégorie *" id="pr-cat" error={errors.category_id}>
          <select id="pr-cat" className="nv-select" value={f.category_id} onChange={(e) => set("category_id", e.target.value)}>
            <option value="">Choisir…</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </F>
        <F label="Ou créer une catégorie" id="pr-newcat">
          <div className="nv-flex" style={{ gap: 6 }}>
            <input id="pr-newcat" className="nv-input" value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Ex. Chaises" onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addCategory())} />
            <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" onClick={addCategory}>
              Créer
            </button>
          </div>
        </F>
      </div>
      <F label="Résumé court * (affiché sur la carte)" id="pr-sum" error={errors.summary}>
        <input id="pr-sum" className="nv-input" maxLength={300} value={f.summary} onChange={(e) => set("summary", e.target.value)} />
      </F>
      {!compact && (
        <F label="Description détaillée" id="pr-desc">
          <textarea id="pr-desc" className="nv-textarea" maxLength={6000} value={f.description} onChange={(e) => set("description", e.target.value)} />
        </F>
      )}
      <div className="nv-row nv-row-3">
        <F label="Tarification *" id="pr-mode">
          <select id="pr-mode" className="nv-select" value={f.pricing_mode} onChange={(e) => set("pricing_mode", e.target.value)}>
            {PRICING_MODES.map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </F>
        {f.pricing_mode !== "quote" && (
          <F label="Prix (FCFA) *" id="pr-price" error={errors.price}>
            <input id="pr-price" type="number" min={0} className="nv-input" value={f.price} onChange={(e) => set("price", e.target.value)} />
          </F>
        )}
        <F label="Stock (vide = sur confirmation)" id="pr-stock" hint="Une quantité inconnue n’est jamais affichée comme disponible.">
          <input id="pr-stock" type="number" min={0} className="nv-input" value={f.stock_qty} onChange={(e) => set("stock_qty", e.target.value)} />
        </F>
      </div>
      {!compact && (
        <>
          <div className="nv-row nv-row-3">
            <F label="Unité (ex. chaise, lot de 10)" id="pr-unit">
              <input id="pr-unit" className="nv-input" maxLength={40} value={f.unit_label} onChange={(e) => set("unit_label", e.target.value)} />
            </F>
            <F label="Quantité minimale" id="pr-minq">
              <input id="pr-minq" type="number" min={1} className="nv-input" value={f.min_quantity} onChange={(e) => set("min_quantity", e.target.value)} />
            </F>
            <F label="Durée minimale (jours)" id="pr-mind">
              <input id="pr-mind" type="number" min={1} className="nv-input" value={f.min_duration} onChange={(e) => set("min_duration", e.target.value)} />
            </F>
          </div>
          <div style={{ marginBottom: 12 }}>
            <span className="nv-label">Variantes (taille, couleur, modèle, puissance)</span>
            <RowsEditor
              rows={f.variants}
              onChange={(v) => set("variants", v)}
              empty={{ label: "", price: null, stock: null }}
              addLabel="Ajouter une variante"
              columns={[
                { key: "label", label: "Variante" },
                { key: "price", label: "Prix FCFA (vide = prix de base)", type: "number", width: "170px" },
                { key: "stock", label: "Stock", type: "number", width: "90px" },
              ]}
            />
          </div>
          <div style={{ marginBottom: 12 }}>
            <span className="nv-label">Services (livraison, montage, technicien, démontage, reprise)</span>
            <RowsEditor
              rows={f.services}
              onChange={(v) => set("services", v)}
              empty={{ label: "", mode: "option", price: null }}
              addLabel="Ajouter un service"
              columns={[
                { key: "label", label: "Service" },
                { key: "mode", label: "Type", type: "select", options: [["included", "Inclus"], ["option", "Option payante"]], width: "150px" },
                { key: "price", label: "Prix FCFA (vide = sur devis)", type: "number", width: "170px" },
              ]}
            />
          </div>
          <div className="nv-row">
            <F label="Caution éventuelle (FCFA)" id="pr-dep" hint="La caution n’est jamais additionnée au prix de location.">
              <input id="pr-dep" type="number" min={0} className="nv-input" value={f.deposit_amount} onChange={(e) => set("deposit_amount", e.target.value)} />
            </F>
            <F label="Conditions (casse, retard, frais particuliers)" id="pr-cond">
              <input id="pr-cond" className="nv-input" maxLength={3000} value={f.conditions} onChange={(e) => set("conditions", e.target.value)} />
            </F>
          </div>
        </>
      )}

      {product?.id && (
        <div className="nv-block" style={{ padding: 14 }}>
          <MediaManager
            ownerType="product"
            ownerId={product.id}
            items={media}
            maxPhotos={8}
            allowVideo
            onChange={() => myAgencyApi.product(product.id).then((r) => setMedia(r.data.product.media || []))}
            label="Photos (8 max, photo principale obligatoire pour publier) et 1 vidéo facultative"
          />
        </div>
      )}

      <div className="nv-wizard-foot">
        <span className="nv-hint">L’article reste en brouillon tant que vous ne le publiez pas.</span>
        <button type="button" className="nv-btn nv-btn-violet" onClick={submit} disabled={busy}>
          {busy ? "Enregistrement…" : product?.id ? "Enregistrer l’article" : "Enregistrer en brouillon"}
        </button>
      </div>
    </div>
  );
}
