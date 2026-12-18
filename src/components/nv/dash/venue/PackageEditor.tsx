"use client";

import { useState } from "react";
import { apiError, fieldErrors, myVenueApi } from "@/lib/marketplace";
import { F, RowsEditor, TagList } from "../fields";

export const PRICING: [string, string][] = [
  ["event", "Forfait par événement"],
  ["hour", "Tarif horaire"],
  ["day", "Journée"],
  ["quote", "Sur devis"],
];

function pick(p: any) {
  return {
    name: p?.name || "",
    description: p?.description || "",
    pricing_model: p?.pricing_model || "event",
    amount: p?.amount ?? "",
    duration_label: p?.duration_label || "",
    capacity_label: p?.capacity_label || "",
    inclusions: p?.inclusions || [],
    supplements: p?.supplements || [],
    exclusions: p?.exclusions || [],
    mandatory_services: p?.mandatory_services || [],
    terms: p?.terms || "",
    valid_from: p?.valid_from ? String(p.valid_from).slice(0, 10) : "",
    valid_until: p?.valid_until ? String(p.valid_until).slice(0, 10) : "",
    is_active: p ? Boolean(p.is_active) : true,
  };
}

/** Formule commerciale d'une salle : prix, durée, inclus/exclus, suppléments, conditions. */
export default function PackageEditor({ spaceId, pkg, onDone }: { spaceId: number; pkg: any | null; onDone: (msg: string) => void }) {
  const [f, setF] = useState<any>(pick(pkg));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = "Nom de la formule obligatoire.";
    if (f.pricing_model !== "quote" && (f.amount === "" || Number(f.amount) < 0)) e.amount = "Indiquez le montant en FCFA (ou choisissez « Sur devis »).";
    if (!f.duration_label.trim()) e.duration_label = "Précisez la durée incluse.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setErr("");
    const data = { ...f, amount: f.pricing_model === "quote" || f.amount === "" ? null : Number(f.amount), valid_from: f.valid_from || null, valid_until: f.valid_until || null };
    try {
      if (pkg?.id) await myVenueApi.updatePackage(pkg.id, data);
      else await myVenueApi.createPackage(spaceId, data);
      onDone(pkg?.id ? "Formule enregistrée" : "Formule créée");
    } catch (er) {
      setErrors(fieldErrors(er));
      setErr(apiError(er));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {err && <p className="nv-alert nv-alert-error">{err}</p>}
      <div className="nv-row">
        <F label="Nom de la formule *" id="p-name" error={errors.name}>
          <input id="p-name" className="nv-input" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex. Formule Soirée" />
        </F>
        <F label="Mode de prix *" id="p-model">
          <select id="p-model" className="nv-select" value={f.pricing_model} onChange={(e) => set("pricing_model", e.target.value)}>
            {PRICING.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </F>
      </div>
      <div className="nv-row">
        {f.pricing_model !== "quote" && (
          <F label="Montant (FCFA) *" id="p-amount" error={errors.amount}>
            <input id="p-amount" type="number" min={0} step={1000} className="nv-input" value={f.amount} onChange={(e) => set("amount", e.target.value)} />
          </F>
        )}
        <F label="Durée incluse *" id="p-dur" error={errors.duration_label} hint="Ex. 18h – 02h, 1 journée, 4 heures">
          <input id="p-dur" className="nv-input" value={f.duration_label} onChange={(e) => set("duration_label", e.target.value)} />
        </F>
      </div>
      <F label="Configuration et capacité couvertes" id="p-cap">
        <input id="p-cap" className="nv-input" value={f.capacity_label} onChange={(e) => set("capacity_label", e.target.value)} placeholder="Ex. 150 personnes en banquet" />
      </F>
      <F label="Courte description" id="p-desc">
        <textarea id="p-desc" className="nv-textarea" maxLength={600} value={f.description} onChange={(e) => set("description", e.target.value)} />
      </F>
      <div className="nv-field">
        <span className="nv-label">Équipements et services inclus</span>
        <RowsEditor rows={f.inclusions} onChange={(v) => set("inclusions", v)} empty={{ qty: null, unit: "", label: "" }} addLabel="Ajouter un élément inclus" columns={[{ key: "qty", label: "Nombre", type: "number", width: "90px" }, { key: "unit", label: "Unité", width: "110px" }, { key: "label", label: "Élément" }]} />
      </div>
      <div className="nv-field">
        <span className="nv-label">Services obligatoires (prix certain, ajouté au total annoncé)</span>
        <RowsEditor rows={f.mandatory_services} onChange={(v) => set("mandatory_services", v)} empty={{ label: "", price: null }} addLabel="Ajouter un service obligatoire" columns={[{ key: "label", label: "Service" }, { key: "price", label: "Prix FCFA", type: "number", width: "140px" }]} />
      </div>
      <div className="nv-field">
        <span className="nv-label">Suppléments (jamais additionnés s’ils sont « sur devis »)</span>
        <RowsEditor
          rows={f.supplements}
          onChange={(v) => set("supplements", v)}
          empty={{ label: "", mode: "fixed", price: null, unit: "" }}
          addLabel="Ajouter un supplément"
          columns={[
            { key: "label", label: "Supplément" },
            { key: "mode", label: "Mode", type: "select", options: [["fixed", "Coût fixe"], ["unit", "Coût unitaire"], ["quote", "Sur devis"]], width: "140px" },
            { key: "price", label: "Prix FCFA", type: "number", width: "120px" },
            { key: "unit", label: "Unité", width: "100px" },
          ]}
        />
      </div>
      <F label="Prestations exclues" id="p-excl">
        <TagList id="p-excl" value={f.exclusions} onChange={(v) => set("exclusions", v)} placeholder="Ex. Traiteur, décoration" />
      </F>
      <F label="Conditions (acompte, caution, dépassement, montage, annulation)" id="p-terms">
        <textarea id="p-terms" className="nv-textarea" maxLength={3000} value={f.terms} onChange={(e) => set("terms", e.target.value)} />
      </F>
      <div className="nv-row">
        <F label="Valable à partir du (facultatif)" id="p-from">
          <input id="p-from" type="date" className="nv-input" value={f.valid_from} onChange={(e) => set("valid_from", e.target.value)} />
        </F>
        <F label="Jusqu’au (facultatif)" id="p-until">
          <input id="p-until" type="date" className="nv-input" value={f.valid_until} onChange={(e) => set("valid_until", e.target.value)} />
        </F>
      </div>
      <label className="nv-check" style={{ marginBottom: 12 }}>
        <input type="checkbox" checked={f.is_active} onChange={(e) => set("is_active", e.target.checked)} /> Formule active
      </label>
      <div className="nv-wizard-foot">
        <span />
        <button type="button" className="nv-btn nv-btn-violet" onClick={submit} disabled={busy}>
          {busy ? "Enregistrement…" : "Enregistrer la formule"}
        </button>
      </div>
    </div>
  );
}
