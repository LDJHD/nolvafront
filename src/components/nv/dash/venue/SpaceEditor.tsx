"use client";

import { useState } from "react";
import { EQUIPMENTS, SPACE_TYPES, apiError, fieldErrors, myVenueApi } from "@/lib/marketplace";
import MediaManager from "../MediaManager";
import MapPicker from "../MapPicker";
import { F, TagList, useAutosave } from "../fields";

const TERMS: [string, string][] = [
  ["deposit", "Acompte"],
  ["caution", "Caution éventuelle"],
  ["hours", "Horaires"],
  ["cancellation", "Annulation"],
  ["overtime", "Dépassement horaire"],
  ["setup", "Montage / démontage"],
  ["restrictions", "Restrictions"],
];

function pick(s: any) {
  return {
    name: s?.name || "",
    space_type: s?.space_type || "salle_fete",
    is_outdoor: Boolean(s?.is_outdoor),
    capacity_max: s?.capacity_max ?? "",
    capacity_banquet: s?.capacity_banquet ?? "",
    capacity_theatre: s?.capacity_theatre ?? "",
    capacity_cocktail: s?.capacity_cocktail ?? "",
    surface_m2: s?.surface_m2 ?? "",
    description: s?.description || "",
    highlights: s?.highlights || [],
    equipment: s?.equipment || { included: [], extra: [], unavailable: [] },
    terms: s?.terms || {},
    use_venue_address: s ? Boolean(s.use_venue_address) : true,
    city_override: s?.city_override || "",
    district_override: s?.district_override || "",
    address_override: s?.address_override || "",
    latitude_override: s?.latitude_override ?? "",
    longitude_override: s?.longitude_override ?? "",
  };
}

const clean = (f: any) => {
  const out: any = { ...f };
  for (const k of ["capacity_max", "capacity_banquet", "capacity_theatre", "capacity_cocktail", "surface_m2", "latitude_override", "longitude_override"]) out[k] = f[k] === "" ? null : f[k];
  return out;
};

/** Création / modification d'une salle (fiche publique autonome). */
export default function SpaceEditor({ space, onSaved, compact }: { space: any | null; onSaved: (s: any) => void; compact?: boolean }) {
  const [f, setF] = useState<any>(pick(space));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));
  const setEq = (k: string, v: string[]) => setF((x: any) => ({ ...x, equipment: { ...x.equipment, [k]: v } }));

  const saveExisting = async (data: any) => {
    if (!space?.id || !data.name?.trim()) return;
    try {
      const r = await myVenueApi.updateSpace(space.id, clean(data));
      setErrors({});
      onSaved(r.data.space);
    } catch (e) {
      setErrors(fieldErrors(e));
      setErr(apiError(e));
      throw e;
    }
  };
  const auto = useAutosave(f, saveExisting, Boolean(space?.id));

  const create = async () => {
    if (!f.name.trim()) {
      setErrors({ name: "Nom de la salle obligatoire." });
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const r = await myVenueApi.createSpace(clean(f));
      onSaved(r.data.space);
    } catch (e) {
      setErrors(fieldErrors(e));
      setErr(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const refresh = () => space?.id && myVenueApi.space(space.id).then((r) => onSaved(r.data.space));

  return (
    <div>
      {space?.id && <p className="nv-saved" aria-live="polite">{auto.label}</p>}
      {err && <p className="nv-alert nv-alert-error">{err}</p>}
      <div className="nv-row">
        <F label="Nom de la salle * (unique dans l’établissement)" id="s-name" error={errors.name}>
          <input id="s-name" className="nv-input" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex. Salle Avé Maria" />
        </F>
        <F label="Type d’espace *" id="s-type">
          <select id="s-type" className="nv-select" value={f.space_type} onChange={(e) => set("space_type", e.target.value)}>
            {Object.entries(SPACE_TYPES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </F>
      </div>
      <label className="nv-check" style={{ marginBottom: 12 }}>
        <input type="checkbox" checked={f.is_outdoor} onChange={(e) => set("is_outdoor", e.target.checked)} /> Espace en plein air
      </label>
      <div className="nv-row">
        <F label="Capacité maximale *" id="s-cap" hint="Chiffre déclaré par vous.">
          <input id="s-cap" type="number" min={1} className="nv-input" value={f.capacity_max} onChange={(e) => set("capacity_max", e.target.value === "" ? "" : Number(e.target.value))} />
        </F>
        <F label="Surface (m²)" id="s-surf">
          <input id="s-surf" type="number" min={1} className="nv-input" value={f.surface_m2} onChange={(e) => set("surface_m2", e.target.value === "" ? "" : Number(e.target.value))} />
        </F>
      </div>
      {!compact && (
        <div className="nv-row-3">
          <F label="Banquet" id="s-b">
            <input id="s-b" type="number" min={1} className="nv-input" value={f.capacity_banquet} onChange={(e) => set("capacity_banquet", e.target.value === "" ? "" : Number(e.target.value))} />
          </F>
          <F label="Théâtre" id="s-t">
            <input id="s-t" type="number" min={1} className="nv-input" value={f.capacity_theatre} onChange={(e) => set("capacity_theatre", e.target.value === "" ? "" : Number(e.target.value))} />
          </F>
          <F label="Cocktail" id="s-c">
            <input id="s-c" type="number" min={1} className="nv-input" value={f.capacity_cocktail} onChange={(e) => set("capacity_cocktail", e.target.value === "" ? "" : Number(e.target.value))} />
          </F>
        </div>
      )}
      <F label="Description claire * (20 caractères minimum)" id="s-desc">
        <textarea id="s-desc" className="nv-textarea" maxLength={6000} value={f.description} onChange={(e) => set("description", e.target.value)} />
      </F>
      <F label="Avantages clés" id="s-hl">
        <TagList id="s-hl" value={f.highlights} onChange={(v) => set("highlights", v)} placeholder="Ex. Climatisée, parking 50 places" />
      </F>
      <div className="nv-cols-3">
        <F label="Équipements inclus" id="s-eqi">
          <TagList id="s-eqi" value={f.equipment.included || []} onChange={(v) => setEq("included", v)} suggestions={EQUIPMENTS} />
        </F>
        <F label="En supplément" id="s-eqe">
          <TagList id="s-eqe" value={f.equipment.extra || []} onChange={(v) => setEq("extra", v)} suggestions={EQUIPMENTS} />
        </F>
        <F label="Non disponibles" id="s-equ">
          <TagList id="s-equ" value={f.equipment.unavailable || []} onChange={(v) => setEq("unavailable", v)} suggestions={EQUIPMENTS} />
        </F>
      </div>

      <fieldset className="nv-block" style={{ padding: 14 }}>
        <legend className="nv-label" style={{ padding: "0 6px" }}>Localisation</legend>
        <label className="nv-check">
          <input type="checkbox" checked={f.use_venue_address} onChange={(e) => set("use_venue_address", e.target.checked)} /> Même adresse que l’établissement
        </label>
        {!f.use_venue_address && (
          <>
            <div className="nv-row">
              <F label="Ville" id="s-city">
                <input id="s-city" className="nv-input" value={f.city_override} onChange={(e) => set("city_override", e.target.value)} />
              </F>
              <F label="Quartier" id="s-dist">
                <input id="s-dist" className="nv-input" value={f.district_override} onChange={(e) => set("district_override", e.target.value)} />
              </F>
            </div>
            <F label="Adresse exacte de la salle" id="s-addr">
              <input id="s-addr" className="nv-input" value={f.address_override} onChange={(e) => set("address_override", e.target.value)} />
            </F>
            <div className="nv-row">
              <F label="Latitude" id="s-lat">
                <input id="s-lat" className="nv-input" inputMode="decimal" value={f.latitude_override} onChange={(e) => set("latitude_override", e.target.value)} />
              </F>
              <F label="Longitude" id="s-lng">
                <input id="s-lng" className="nv-input" inputMode="decimal" value={f.longitude_override} onChange={(e) => set("longitude_override", e.target.value)} />
              </F>
            </div>
            <MapPicker
              lat={f.latitude_override}
              lng={f.longitude_override}
              onPick={(la, ln) => {
                set("latitude_override", la);
                set("longitude_override", ln);
              }}
            />
          </>
        )}
      </fieldset>

      {!compact && (
        <fieldset className="nv-block" style={{ padding: 14 }}>
          <legend className="nv-label" style={{ padding: "0 6px" }}>Conditions de location</legend>
          <div className="nv-row">
            {TERMS.map(([k, l]) => (
              <F key={k} label={l} id={`s-term-${k}`}>
                <input id={`s-term-${k}`} className="nv-input" value={f.terms[k] || ""} onChange={(e) => set("terms", { ...f.terms, [k]: e.target.value })} />
              </F>
            ))}
          </div>
        </fieldset>
      )}

      {space?.id ? (
        <div className="nv-block" style={{ padding: 14 }}>
          <MediaManager ownerType="space" ownerId={space.id} items={space.media || []} maxPhotos={12} allowVideo onChange={refresh} label="Photos (12 max, 1 principale obligatoire) et vidéo facultative" />
          <p className="nv-hint" style={{ marginTop: 6 }}>Vue 360° : emplacement réservé, disponible dans une prochaine version.</p>
        </div>
      ) : (
        <button type="button" className="nv-btn nv-btn-violet" onClick={create} disabled={busy}>
          {busy ? "Création…" : "Créer la salle (brouillon) et ajouter les photos"}
        </button>
      )}
    </div>
  );
}
