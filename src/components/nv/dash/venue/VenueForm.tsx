"use client";

import { useState } from "react";
import { BENIN_CITIES, EVENT_TYPES, apiError, fieldErrors, myVenueApi } from "@/lib/marketplace";
import MediaManager from "../MediaManager";
import MapPicker from "../MapPicker";
import { F, TagList, useAutosave } from "../fields";

export const VENUE_CATEGORIES = ["Salle de réception", "Domaine / jardin", "Hôtel", "Restaurant", "Espace culturel", "Centre de conférences", "Autre"];
const SECTIONS: [string, string][] = [
  ["salles", "Catalogue des salles"],
  ["presentation", "Présentation détaillée"],
  ["services", "Services communs"],
  ["adresse", "Adresse et carte"],
  ["contact", "Contact"],
];

export function pickVenue(v: any) {
  return {
    name: v?.name || "",
    category: v?.category || "",
    short_description: v?.short_description || "",
    manager_name: v?.manager_name || "",
    phone: v?.phone || "",
    whatsapp: v?.whatsapp || "",
    email: v?.email || "",
    response_hours: v?.response_hours || "",
    city: v?.city || "",
    district: v?.district || "",
    address: v?.address || "",
    access_notes: v?.access_notes || "",
    latitude: v?.latitude ?? "",
    longitude: v?.longitude ?? "",
    description: v?.description || "",
    event_types: v?.event_types || [],
    general_rules: v?.general_rules || "",
    common_services: v?.common_services || [],
    rental_terms: v?.rental_terms || "",
    section_order: v?.section_order?.length ? v.section_order : SECTIONS.map(([k]) => k),
  };
}

/**
 * Formulaire de l'établissement. `part` limite l'affichage aux champs d'une étape
 * de l'assistant (1 = identité, 2 = localisation) ; sans `part`, formulaire complet.
 */
export default function VenueForm({ venue, part, onSaved }: { venue: any; part?: 1 | 2; onSaved: (v: any) => void }) {
  const [f, setF] = useState<any>(pickVenue(venue));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [geoMsg, setGeoMsg] = useState("");
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));

  const save = async (data: any) => {
    if (!data.name?.trim()) return;
    try {
      const res = await myVenueApi.save({ ...data, latitude: data.latitude === "" ? null : data.latitude, longitude: data.longitude === "" ? null : data.longitude });
      setErrors({});
      onSaved(res.data.venue);
    } catch (e) {
      setErrors(fieldErrors(e));
      throw new Error(apiError(e));
    }
  };
  const auto = useAutosave(f, save, Boolean(venue?.id));

  const locate = () => {
    if (!navigator.geolocation) {
      setGeoMsg("La géolocalisation n’est pas disponible sur cet appareil.");
      return;
    }
    setGeoMsg("Localisation en cours…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        set("latitude", Number(pos.coords.latitude.toFixed(6)));
        set("longitude", Number(pos.coords.longitude.toFixed(6)));
        setGeoMsg("Position enregistrée. Vérifiez l’épingle sur la carte.");
      },
      () => setGeoMsg("Position refusée ou indisponible. Saisissez les coordonnées depuis Google Maps."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };
  const mapsSearch = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([f.address, f.district, f.city, "Bénin"].filter(Boolean).join(", "))}`;
  const show = (p: number) => !part || part === p;

  return (
    <div>
      {venue?.id && <p className="nv-saved" aria-live="polite">{auto.label}</p>}
      {show(1) && (
        <>
          <div className="nv-row">
            <F label="Nom de l’établissement *" id="v-name" error={errors.name}>
              <input id="v-name" className="nv-input" value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={160} />
            </F>
            <F label="Catégorie *" id="v-cat">
              <select id="v-cat" className="nv-select" value={f.category} onChange={(e) => set("category", e.target.value)}>
                <option value="">— Choisir —</option>
                {VENUE_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </F>
          </div>
          <F label="Courte présentation * (2 à 4 lignes)" id="v-short">
            <textarea id="v-short" className="nv-textarea" maxLength={400} value={f.short_description} onChange={(e) => set("short_description", e.target.value)} />
          </F>
          <div className="nv-row">
            <F label="Nom du responsable" id="v-mgr">
              <input id="v-mgr" className="nv-input" value={f.manager_name} onChange={(e) => set("manager_name", e.target.value)} />
            </F>
            <F label="Horaires de réponse" id="v-hours" hint="Ex. Lun–Sam, 8h–19h">
              <input id="v-hours" className="nv-input" value={f.response_hours} onChange={(e) => set("response_hours", e.target.value)} />
            </F>
          </div>
          <div className="nv-row-3">
            <F label="Téléphone professionnel *" id="v-phone" error={errors.phone}>
              <input id="v-phone" type="tel" className="nv-input" value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+229 01 …" />
            </F>
            <F label="WhatsApp" id="v-wa" error={errors.whatsapp}>
              <input id="v-wa" type="tel" className="nv-input" value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} />
            </F>
            <F label="E-mail" id="v-email" error={errors.email}>
              <input id="v-email" type="email" className="nv-input" value={f.email} onChange={(e) => set("email", e.target.value)} />
            </F>
          </div>
          {venue?.id ? (
            <div className="nv-row">
              <MediaManager ownerType="venue" ownerId={venue.id} role="cover" single items={venue.cover ? [{ ...venue.cover, role: "cover" }] : []} maxPhotos={1} onChange={() => myVenueApi.get().then((r) => onSaved(r.data.venue))} label="Photo de couverture (réelle) *" />
              <MediaManager ownerType="venue" ownerId={venue.id} role="logo" single items={venue.logo ? [{ ...venue.logo, role: "logo" }] : []} maxPhotos={1} onChange={() => myVenueApi.get().then((r) => onSaved(r.data.venue))} label="Logo (facultatif)" />
            </div>
          ) : (
            <p className="nv-hint">Enregistrez d’abord le nom pour pouvoir ajouter la photo de couverture ou le logo.</p>
          )}
        </>
      )}

      {show(2) && (
        <>
          <div className="nv-row">
            <F label="Ville *" id="v-city">
              <input id="v-city" className="nv-input" list="v-cities" value={f.city} onChange={(e) => set("city", e.target.value)} />
              <datalist id="v-cities">
                {BENIN_CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </F>
            <F label="Quartier" id="v-district">
              <input id="v-district" className="nv-input" value={f.district} onChange={(e) => set("district", e.target.value)} />
            </F>
          </div>
          <F label="Adresse rédigée *" id="v-addr">
            <input id="v-addr" className="nv-input" value={f.address} onChange={(e) => set("address", e.target.value)} placeholder="Rue, repère, carré…" />
          </F>
          <F label="Indications d’accès" id="v-access">
            <input id="v-access" className="nv-input" value={f.access_notes} onChange={(e) => set("access_notes", e.target.value)} placeholder="Ex. après la pharmacie, portail bleu" />
          </F>
          <fieldset className="nv-block" style={{ padding: 14 }}>
            <legend className="nv-label" style={{ padding: "0 6px" }}>Épingle Google Maps (coordonnées GPS)</legend>
            <div className="nv-flex" style={{ marginBottom: 10 }}>
              <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" onClick={locate}>
                Utiliser ma position actuelle
              </button>
              <a href={mapsSearch} target="_blank" rel="noopener noreferrer" className="nv-btn nv-btn-ghost nv-btn-sm">
                Rechercher l’adresse sur Google Maps
              </a>
            </div>
            {geoMsg && <p className="nv-hint">{geoMsg}</p>}
            <div className="nv-row">
              <F label="Latitude" id="v-lat">
                <input id="v-lat" className="nv-input" inputMode="decimal" value={f.latitude} onChange={(e) => set("latitude", e.target.value)} placeholder="6.3654" />
              </F>
              <F label="Longitude" id="v-lng">
                <input id="v-lng" className="nv-input" inputMode="decimal" value={f.longitude} onChange={(e) => set("longitude", e.target.value)} placeholder="2.4183" />
              </F>
            </div>
            <p className="nv-hint">Touchez la carte à l’emplacement exact, ou collez les coordonnées copiées depuis Google Maps (appui long sur le lieu).</p>
            <MapPicker
              lat={f.latitude}
              lng={f.longitude}
              onPick={(la, ln) => {
                set("latitude", la);
                set("longitude", ln);
                setGeoMsg("Épingle placée sur la carte. Vérifiez sa précision avant publication.");
              }}
            />
          </fieldset>
        </>
      )}

      {!part && (
        <>
          <F label="Présentation détaillée" id="v-desc" hint="Expérience, ambiance… sans répéter les informations de chaque salle.">
            <textarea id="v-desc" className="nv-textarea" maxLength={5000} value={f.description} onChange={(e) => set("description", e.target.value)} />
          </F>
          <F label="Types d’événements accueillis" id="v-types">
            <TagList id="v-types" value={f.event_types} onChange={(v) => set("event_types", v)} suggestions={EVENT_TYPES} />
          </F>
          <F label="Règles générales" id="v-rules">
            <textarea id="v-rules" className="nv-textarea" maxLength={3000} value={f.general_rules} onChange={(e) => set("general_rules", e.target.value)} />
          </F>
          <F label="Services et équipements communs à toutes les salles" id="v-common">
            <TagList id="v-common" value={f.common_services} onChange={(v) => set("common_services", v)} suggestions={["Parking partagé", "Sécurité", "Groupe électrogène", "Accès PMR", "Toilettes"]} />
          </F>
          <F label="Informations contractuelles de location (bas de vitrine)" id="v-terms">
            <textarea id="v-terms" className="nv-textarea" maxLength={5000} value={f.rental_terms} onChange={(e) => set("rental_terms", e.target.value)} />
          </F>
          <div className="nv-field">
            <span className="nv-label">Ordre des sections de la vitrine</span>
            <ol style={{ paddingLeft: 18, margin: 0 }}>
              {f.section_order.map((k: string, i: number) => (
                <li key={k} style={{ padding: "4px 0" }}>
                  <span style={{ display: "inline-block", minWidth: 200 }}>{SECTIONS.find(([s]) => s === k)?.[1] || k}</span>
                  <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" disabled={i === 0} aria-label="Monter" onClick={() => { const o = [...f.section_order]; [o[i - 1], o[i]] = [o[i], o[i - 1]]; set("section_order", o); }}>
                    ↑
                  </button>
                  <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" disabled={i === f.section_order.length - 1} aria-label="Descendre" onClick={() => { const o = [...f.section_order]; [o[i + 1], o[i]] = [o[i], o[i + 1]]; set("section_order", o); }}>
                    ↓
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}
      {!venue?.id && (
        <button
          type="button"
          className="nv-btn nv-btn-violet"
          onClick={() =>
            f.name.trim()
              ? save(f).catch((e) => setErrors((x) => ({ ...x, name: x.name || e.message })))
              : setErrors({ name: "Le nom de l’établissement est obligatoire." })
          }
        >
          Créer le brouillon
        </button>
      )}
    </div>
  );
}
