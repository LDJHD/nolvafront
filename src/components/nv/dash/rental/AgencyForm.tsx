"use client";

import { useEffect, useMemo, useState } from "react";
import { BENIN_CITIES, apiError, fieldErrors, myAgencyApi, rentalApi } from "@/lib/marketplace";
import MediaManager from "../MediaManager";
import { F, RowsEditor, TagList, useAutosave } from "../fields";
import AgencyShowcase from "../../rental/AgencyShowcase";

export const SECTION_LABELS: Record<string, string> = {
  presentation: "Présentation",
  categories: "Catégories",
  catalogue: "Catalogue (toujours affiché)",
  packs: "Packs",
  realisations: "Réalisations (galerie)",
  informations: "Informations pratiques et FAQ",
  contact: "Contact (toujours affiché)",
};

const parse = (v: any, fallback: any) => {
  if (v === null || v === undefined) return fallback;
  if (typeof v !== "string") return v;
  try {
    return JSON.parse(v);
  } catch {
    return v;
  }
};

/** Valeurs affichées dans l'éditeur : version publique + brouillon en attente éventuel. */
export function agencyFormValues(a: any) {
  const p = a?.pending_changes || {};
  const v = (k: string, fallback: any) => (p[k] !== undefined ? parse(p[k], fallback) : a?.[k] ?? fallback);
  return {
    name: v("name", ""),
    manager_name: a?.manager_name || "",
    phone: a?.phone || "",
    whatsapp: a?.whatsapp || "",
    email: a?.email || "",
    city: a?.city || "",
    district: a?.district || "",
    delivery_zones: a?.delivery_zones || [],
    specialties: a?.specialties || [],
    delivery_available: Boolean(a?.delivery_available),
    installation_available: Boolean(a?.installation_available),
    short_description: v("short_description", "") || "",
    description: v("description", "") || "",
    highlights: v("highlights", []) || [],
    accent_theme: v("accent_theme", "violet") || "violet",
    socials: { facebook: "", instagram: "", tiktok: "", website: "", ...(v("socials", {}) || {}) },
    contact_hours: v("contact_hours", "") || "",
    delivery_info: v("delivery_info", "") || "",
    rental_terms: v("rental_terms", "") || "",
    faq: v("faq", []) || [],
    sections: v("sections", []) || [],
    featured_product_ids: v("featured_product_ids", []) || [],
    address: v("address", "") || "",
    maps_url: v("maps_url", "") || "",
  };
}

const PART_FIELDS: Record<string, string[]> = {
  A: ["name", "manager_name", "phone", "whatsapp", "email", "city", "district", "delivery_zones", "specialties", "delivery_available", "installation_available"],
  B: ["short_description", "accent_theme", "socials", "address", "maps_url", "contact_hours"],
};

function only(f: any, keys?: string[]) {
  if (!keys) return f;
  return Object.fromEntries(keys.map((k) => [k, f[k]]));
}

/**
 * Formulaire de l'agence.
 *  part "A" : identité professionnelle ; part "B" : apparence (avec aperçu mobile en direct) ;
 *  sans part : éditeur complet de la vitrine.
 */
export default function AgencyForm({
  agency,
  part,
  onSaved,
  previewExtra,
}: {
  agency: any | null;
  part?: "A" | "B";
  onSaved: (a: any) => void;
  previewExtra?: { categories?: any[]; featured?: any[]; packs?: any[]; products?: any[] };
}) {
  const [f, setF] = useState<any>(() => agencyFormValues(agency));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [warning, setWarning] = useState("");
  const [busy, setBusy] = useState(false);
  const [previewMode, setPreviewMode] = useState<"mobile" | "desktop">("mobile");
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));
  const published = agency?.status === "published";

  const payload = (data: any) => {
    const out = only(data, part ? PART_FIELDS[part] : undefined);
    // Les champs obligatoires vides ne sont pas envoyés pendant la saisie (pas d'erreur intempestive)
    if (out.phone === "") delete out.phone;
    if (out.name === "") delete out.name;
    return out;
  };

  const save = async (data: any) => {
    if (!agency?.id) return;
    try {
      const r = await myAgencyApi.save(payload(data));
      setErrors({});
      onSaved(r.data.agency);
    } catch (e) {
      setErrors(fieldErrors(e));
      throw new Error(apiError(e));
    }
  };
  const auto = useAutosave(f, save, Boolean(agency?.id));

  const create = async () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = "Le nom commercial est obligatoire.";
    if (!f.phone.trim()) e.phone = "Le téléphone / WhatsApp est obligatoire.";
    if (!f.email.trim()) e.email = "L’adresse e-mail est obligatoire (alertes et suivi).";
    if (!f.city.trim()) e.city = "La ville est obligatoire.";
    if (!f.specialties.length) e.specialties = "Choisissez au moins une spécialité.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const r = await myAgencyApi.save(only(f, PART_FIELDS.A));
      setWarning(r.data.warning || "");
      onSaved(r.data.agency);
    } catch (er) {
      setErrors(fieldErrors(er));
      setWarning(apiError(er));
    } finally {
      setBusy(false);
    }
  };

  const themes: any[] = agency?.themes || [];
  const [publicCatalog, setPublicCatalog] = useState<any[]>([]);
  useEffect(() => {
    // Avant la création de l'agence, la liste des spécialités vient de l'API publique
    if (!agency?.specialties_catalog?.length) rentalApi.specialties().then((r) => setPublicCatalog(Array.isArray(r.data) ? r.data : r.data?.data || [])).catch(() => null);
  }, [agency?.specialties_catalog?.length]);
  const catalog: any[] = agency?.specialties_catalog?.length ? agency.specialties_catalog : publicCatalog;
  const coverRole = published ? "cover_draft" : "cover";
  const logoRole = published ? "logo_draft" : "logo";
  const coverItem = (published && agency?.cover_draft) || agency?.cover;
  const logoItem = (published && agency?.logo_draft) || agency?.logo;
  const refresh = () => myAgencyApi.get().then((r) => onSaved(r.data.agency));

  // Aperçu en direct construit à partir du formulaire (rien n'est publié)
  const preview = useMemo(() => {
    if (!agency) return null;
    const theme = themes.find((t) => t.key === f.accent_theme);
    return {
      agency: {
        ...agency,
        ...f,
        specialty_labels: f.specialties.map((s: string) => catalog.find((c) => c.slug === s)?.label || s),
        accent_color: theme?.color || agency.accent_color,
        cover: coverItem,
        logo: logoItem,
        sections: f.sections?.length ? f.sections : agency.sections,
      },
      categories: previewExtra?.categories || [],
      featured: previewExtra?.featured || [],
      packs: previewExtra?.packs || [],
    };
  }, [agency, f, themes, catalog, coverItem, logoItem, previewExtra]);

  const showA = part === "A";
  const showB = !part || part === "B";
  const full = !part;

  const sections: any[] = f.sections?.length ? f.sections : agency?.sections || [];
  const moveSection = (i: number, d: number) => {
    const o = [...sections];
    [o[i], o[i + d]] = [o[i + d], o[i]];
    set("sections", o);
  };

  const form = (
    <div>
      {agency?.id && <p className="nv-saved" aria-live="polite">{auto.label}{published && full ? " — visible après « Publier les modifications »" : ""}</p>}
      {warning && <p className="nv-alert nv-alert-warn">{warning}</p>}
      {showA && (
        <>
          <div className="nv-row">
            <F label="Nom commercial *" id="ag-name" error={errors.name}>
              <input id="ag-name" className="nv-input" maxLength={160} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex. Élégance Location" />
            </F>
            <F label="Responsable * (non affiché publiquement)" id="ag-mgr" error={errors.manager_name}>
              <input id="ag-mgr" className="nv-input" maxLength={160} value={f.manager_name} onChange={(e) => set("manager_name", e.target.value)} />
            </F>
          </div>
          <div className="nv-row nv-row-3">
            <F label="Téléphone / WhatsApp *" id="ag-phone" error={errors.phone} hint="Indicatif +229 par défaut">
              <input id="ag-phone" className="nv-input" inputMode="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+229 01 97 00 00 00" />
            </F>
            <F label="WhatsApp (si différent)" id="ag-wa" error={errors.whatsapp}>
              <input id="ag-wa" className="nv-input" inputMode="tel" value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} />
            </F>
            <F label="E-mail * (alertes et suivi)" id="ag-email" error={errors.email}>
              <input id="ag-email" type="email" className="nv-input" value={f.email} onChange={(e) => set("email", e.target.value)} />
            </F>
          </div>
          <div className="nv-row">
            <F label="Ville *" id="ag-city" error={errors.city}>
              <input id="ag-city" className="nv-input" list="ag-cities" value={f.city} onChange={(e) => set("city", e.target.value)} />
              <datalist id="ag-cities">
                {BENIN_CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </F>
            <F label="Quartier" id="ag-district">
              <input id="ag-district" className="nv-input" value={f.district} onChange={(e) => set("district", e.target.value)} />
            </F>
          </div>
          <F label="Zones desservies (livraison)" id="ag-zones">
            <TagList id="ag-zones" value={f.delivery_zones} onChange={(v) => set("delivery_zones", v)} placeholder="Ex. Cotonou, Abomey-Calavi" suggestions={BENIN_CITIES} />
          </F>
          <fieldset style={{ border: 0, padding: 0, margin: "0 0 12px" }}>
            <legend className="nv-label">Spécialités * (au moins une)</legend>
            {errors.specialties && <p className="nv-error">{errors.specialties}</p>}
            <div className="nv-checks">
              {catalog.map((s) => (
                <label key={s.slug} className="nv-check">
                  <input
                    type="checkbox"
                    checked={f.specialties.includes(s.slug)}
                    onChange={(e) => set("specialties", e.target.checked ? [...f.specialties, s.slug] : f.specialties.filter((x: string) => x !== s.slug))}
                  />{" "}
                  {s.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="nv-flex" style={{ gap: 16, flexWrap: "wrap", marginBottom: 12 }}>
            <label className="nv-check">
              <input type="checkbox" checked={f.delivery_available} onChange={(e) => set("delivery_available", e.target.checked)} /> Livraison possible
            </label>
            <label className="nv-check">
              <input type="checkbox" checked={f.installation_available} onChange={(e) => set("installation_available", e.target.checked)} /> Installation / montage possible
            </label>
          </div>
        </>
      )}

      {full && agency?.id && (
        <F label="Nom commercial *" id="ag-name" error={errors.name}>
          <input id="ag-name" className="nv-input" maxLength={160} value={f.name} onChange={(e) => set("name", e.target.value)} />
        </F>
      )}
      {showB && agency?.id && (
        <>
          {published && <p className="nv-hint">Vitrine publiée : la nouvelle couverture ou le nouveau logo reste en brouillon jusqu’à « Publier les modifications ».</p>}
          <div className="nv-row">
            <MediaManager ownerType="agency" ownerId={agency.id} role={coverRole} single items={coverItem ? [{ ...coverItem, role: coverRole }] : []} maxPhotos={1} onChange={refresh} label="Photo de couverture" />
            <MediaManager ownerType="agency" ownerId={agency.id} role={logoRole} single items={logoItem ? [{ ...logoItem, role: logoRole }] : []} maxPhotos={1} onChange={refresh} label="Logo (facultatif — le nom sert de monogramme)" />
          </div>
          <F label="Description courte * (affichée en haut de la vitrine)" id="ag-short" error={errors.short_description}>
            <textarea id="ag-short" className="nv-textarea" rows={3} maxLength={400} value={f.short_description} onChange={(e) => set("short_description", e.target.value)} placeholder="Ex. Chaises, tables, chapiteaux et sonorisation pour vos événements à Cotonou." />
          </F>
          <fieldset style={{ border: 0, padding: 0, margin: "0 0 12px" }}>
            <legend className="nv-label">Couleur d’accent</legend>
            <div className="nv-flex" style={{ gap: 8, flexWrap: "wrap" }}>
              {themes.map((t) => (
                <label key={t.key} className="nv-chip" style={{ cursor: "pointer", borderColor: f.accent_theme === t.key ? t.color : undefined, boxShadow: f.accent_theme === t.key ? `0 0 0 2px ${t.color}` : undefined }}>
                  <input type="radio" name="ag-theme" className="nv-sr-only" checked={f.accent_theme === t.key} onChange={() => set("accent_theme", t.key)} />
                  <span aria-hidden="true" style={{ width: 16, height: 16, borderRadius: 99, background: t.color, display: "inline-block" }} /> {t.label}
                </label>
              ))}
            </div>
            <p className="nv-hint">Thèmes validés par NOLVA : le contraste et les boutons restent lisibles.</p>
          </fieldset>
          <div className="nv-row">
            <F label="Adresse précise" id="ag-addr">
              <input id="ag-addr" className="nv-input" maxLength={255} value={f.address} onChange={(e) => set("address", e.target.value)} />
            </F>
            <F label="Lien Google Maps" id="ag-maps" error={errors.maps_url}>
              <input id="ag-maps" className="nv-input" inputMode="url" value={f.maps_url} onChange={(e) => set("maps_url", e.target.value)} placeholder="https://maps.app.goo.gl/…" />
            </F>
          </div>
          <F label="Horaires de contact" id="ag-hours">
            <input id="ag-hours" className="nv-input" maxLength={160} value={f.contact_hours} onChange={(e) => set("contact_hours", e.target.value)} placeholder="Ex. Lun–Sam, 8h–19h" />
          </F>
          <div className="nv-row">
            {(["facebook", "instagram", "tiktok", "website"] as const).map((k) => (
              <F key={k} label={k === "website" ? "Site web" : k[0].toUpperCase() + k.slice(1)} id={`ag-${k}`} error={errors[`socials.${k}`]}>
                <input id={`ag-${k}`} className="nv-input" inputMode="url" value={f.socials[k] || ""} onChange={(e) => set("socials", { ...f.socials, [k]: e.target.value })} placeholder="https://…" />
              </F>
            ))}
          </div>
        </>
      )}

      {full && agency?.id && (
        <>
          <h3>Présentation détaillée</h3>
          <F label="Texte d’accueil / description" id="ag-desc">
            <textarea id="ag-desc" className="nv-textarea" rows={5} maxLength={5000} value={f.description} onChange={(e) => set("description", e.target.value)} />
          </F>
          <F label="Points forts (10 max)" id="ag-hl">
            <TagList id="ag-hl" value={f.highlights} onChange={(v) => set("highlights", v)} placeholder="Ex. Livraison en 24 h" />
          </F>
          <F label="Livraison, installation et transport" id="ag-deliv">
            <textarea id="ag-deliv" className="nv-textarea" maxLength={3000} value={f.delivery_info} onChange={(e) => set("delivery_info", e.target.value)} />
          </F>
          <F label="Règles de location (caution, casse, retard…)" id="ag-terms">
            <textarea id="ag-terms" className="nv-textarea" maxLength={5000} value={f.rental_terms} onChange={(e) => set("rental_terms", e.target.value)} />
          </F>
          <div style={{ marginBottom: 12 }}>
            <span className="nv-label">Questions fréquentes</span>
            <RowsEditor rows={f.faq} onChange={(v) => set("faq", v)} empty={{ q: "", a: "" }} addLabel="Ajouter une question" columns={[{ key: "q", label: "Question" }, { key: "a", label: "Réponse" }]} />
          </div>
          <h3>Sections de la vitrine</h3>
          <p className="nv-hint">Masquez ou réordonnez les sections. Une section vide n’est jamais affichée au public.</p>
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {sections.map((s: any, i: number) => (
              <li key={s.key} className="nv-between" style={{ padding: "6px 0", borderBottom: "1px solid var(--nv-line)", gap: 8 }}>
                <label className="nv-check">
                  <input
                    type="checkbox"
                    checked={s.visible !== false}
                    disabled={s.key === "catalogue" || s.key === "contact"}
                    onChange={(e) => set("sections", sections.map((x: any) => (x.key === s.key ? { ...x, visible: e.target.checked } : x)))}
                  />{" "}
                  {SECTION_LABELS[s.key] || s.key}
                </label>
                <span className="nv-flex" style={{ gap: 4 }}>
                  <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" disabled={i === 0} aria-label={`Monter ${SECTION_LABELS[s.key]}`} onClick={() => moveSection(i, -1)}>
                    ↑
                  </button>
                  <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" disabled={i === sections.length - 1} aria-label={`Descendre ${SECTION_LABELS[s.key]}`} onClick={() => moveSection(i, 1)}>
                    ↓
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <h3>Articles à la une (3 à 8)</h3>
          <FeaturedPicker products={previewExtra?.products || []} value={f.featured_product_ids} onChange={(v) => set("featured_product_ids", v)} />
          <h3>Réalisations (galerie, 24 photos max)</h3>
          <MediaManager ownerType="agency" ownerId={agency.id} role="gallery" items={(agency.gallery || []).map((g: any) => ({ ...g, role: "gallery" }))} maxPhotos={24} onChange={refresh} label="Photos de vos événements réalisés" />
        </>
      )}

      {!agency?.id && (
        <button type="button" className="nv-btn nv-btn-violet" onClick={create} disabled={busy}>
          {busy ? "Création…" : "Créer le brouillon de mon agence"}
        </button>
      )}
    </div>
  );

  if (part === "A" || !preview) return form;

  return (
    <div className="nv-editor-split">
      <div style={{ minWidth: 0 }}>{form}</div>
      <aside aria-label="Aperçu de la vitrine">
        <div className="nv-between" style={{ marginBottom: 8 }}>
          <strong>Aperçu en direct</strong>
          <div className="nv-tabs" style={{ margin: 0 }} role="tablist">
            <button type="button" role="tab" aria-selected={previewMode === "mobile"} className={previewMode === "mobile" ? "is-active" : ""} onClick={() => setPreviewMode("mobile")}>
              Mobile
            </button>
            <button type="button" role="tab" aria-selected={previewMode === "desktop"} className={previewMode === "desktop" ? "is-active" : ""} onClick={() => setPreviewMode("desktop")}>
              Ordinateur
            </button>
          </div>
        </div>
        {previewMode === "mobile" ? (
          <div className="nv-phone">
            <div className="nv-phone-screen">
              <AgencyShowcase slug={agency.slug} preview={preview} />
            </div>
          </div>
        ) : (
          <div className="nv-desktop-preview">
            <div className="nv-desktop-preview-inner">
              <AgencyShowcase slug={agency.slug} preview={preview} />
            </div>
          </div>
        )}
        <p className="nv-hint" style={{ marginTop: 8 }}>Aperçu non public : rien n’est visible avant publication.</p>
      </aside>
    </div>
  );
}

function FeaturedPicker({ products, value, onChange }: { products: any[]; value: number[]; onChange: (v: number[]) => void }) {
  const published = products.filter((p) => p.status === "published");
  if (!published.length) return <p className="nv-muted">Publiez des articles pour les mettre à la une.</p>;
  return (
    <div>
      <p className="nv-hint">{value.length} sélectionné(s). Retirer un article de la une ne le supprime pas du catalogue.</p>
      <div className="nv-checks">
        {published.map((p) => {
          const on = value.includes(p.id);
          return (
            <label key={p.id} className="nv-check">
              <input type="checkbox" checked={on} disabled={!on && value.length >= 8} onChange={() => onChange(on ? value.filter((x) => x !== p.id) : [...value, p.id])} /> {p.name}
            </label>
          );
        })}
      </div>
      {value.length > 0 && value.length < 3 && <p className="nv-alert nv-alert-warn">Sélectionnez au moins 3 articles à la une (ou aucun).</p>}
    </div>
  );
}
