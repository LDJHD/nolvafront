"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "@/store";
import { updateUser } from "@/store/reducers/authSlice";
import { authApi } from "@/lib/api";
import { apiError, compressPhoto } from "@/lib/marketplace";
import { useEventTypes, useProviderTypes } from "@/lib/useCatalog";
import { BENIN_CITY_DATALIST_ID, beninCities } from "@/lib/beninCities";
import { F, TagList } from "@/components/nv/dash/fields";
import { showSuccessToast } from "@/components/toast-popup/Toastify";
import "@/styles/become-provider.css";

const DRAFT_KEY = "nolva_become_provider_draft";
const STEPS = ["Votre activité", "Présentation", "Contact et validation"];
/** Champ renvoyé par le serveur → étape où il se corrige. */
const FIELD_STEP: Record<string, number> = {
  business_name: 0,
  type: 0,
  status_compte: 0,
  company_position: 0,
  specialty: 0,
  experience_years: 0,
  description: 1,
  city: 1,
  zones: 1,
  event_types: 1,
  profile_photo: 1,
  phone: 2,
  accept_terms: 2,
};

type Form = {
  business_name: string;
  status_compte: "individuel" | "entreprise";
  company_position: string;
  type: string;
  specialty: string;
  experience_years: string;
  description: string;
  city: string;
  zones: string[];
  travel_possible: boolean;
  event_types: string[];
  phone: string;
};

const BENEFITS = [
  { icon: "fi-rr-inbox", title: "Demandes de devis", text: "Les organisateurs vous contactent directement depuis votre fiche." },
  { icon: "fi-rr-shield-check", title: "Paiement sécurisé", text: "Acompte encaissé par NOLVA et versé après la prestation." },
  { icon: "fi-rr-globe", title: "Fiche et site vitrine", text: "Une fiche référencée sur Google et votre propre site NOLVA." },
  { icon: "fi-rr-chart-line-up", title: "Tableau de bord", text: "Demandes, réservations et revenus au même endroit." },
];

export default function BecomeProvider() {
  const dispatch = useDispatch();
  const router = useRouter();
  const user: any = useSelector((s: RootState) => s.auth.user);
  const { types: providerTypes, loading: typesLoading } = useProviderTypes();
  const { types: eventTypes } = useEventTypes();
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);
  const [accept, setAccept] = useState(false);
  const [photo, setPhoto] = useState<string>("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState<Form>({
    business_name: "",
    status_compte: "individuel",
    company_position: "",
    type: "",
    specialty: "",
    experience_years: "",
    description: "",
    city: "",
    zones: [],
    travel_possible: false,
    event_types: [],
    phone: "",
  });

  // Reprise du brouillon et pré-remplissage depuis le compte
  useEffect(() => {
    let draft: Partial<Form> = {};
    try {
      draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
    } catch {
      draft = {};
    }
    setForm((f) => ({
      ...f,
      business_name: [user?.firstName, user?.lastName].filter(Boolean).join(" "),
      city: user?.city || "",
      phone: user?.phone || "+229 ",
      ...draft,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
    } catch {
      // stockage indisponible : pas de brouillon
    }
  }, [form]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const typeLabel = useMemo(() => providerTypes.find((t) => t.slug === form.type)?.label || "", [providerTypes, form.type]);

  if (user?.role === "provider") {
    return (
      <div className="bp-done">
        <span className="bp-done-icon" aria-hidden="true">✓</span>
        <h2>Votre compte est déjà un compte prestataire</h2>
        <p>Complétez votre fiche (photos, offres et prix) pour recevoir vos premières demandes.</p>
        <Link href="/vendor-dashboard?tab=profile" className="nv-btn nv-btn-violet">
          Ouvrir mon espace prestataire
        </Link>
      </div>
    );
  }
  if (user?.role === "admin") {
    return <div className="nv-alert nv-alert-error">Un compte administrateur ne peut pas devenir prestataire. Utilisez un compte personnel.</div>;
  }

  const check = (s: number) => {
    const e: Record<string, string> = {};
    if (s === 0) {
      if (form.business_name.trim().length < 2) e.business_name = "Indiquez le nom sous lequel vos clients vous connaissent.";
      if (!form.type) e.type = "Choisissez votre métier.";
    }
    if (s === 1) {
      if (form.description.trim().length < 30) e.description = `Encore ${30 - form.description.trim().length} caractère(s) au minimum.`;
      if (form.city.trim().length < 2) e.city = "Indiquez votre ville.";
    }
    if (s === 2) {
      const digits = form.phone.replace(/[^\d]/g, "");
      if (digits.length < 8) e.phone = "Indiquez un numéro de téléphone valide.";
      if (!accept) e.accept_terms = "Acceptez les conditions pour continuer.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const go = (s: number) => {
    setStep(s);
    setServerError("");
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const next = () => {
    if (check(step)) go(step + 1);
  };

  const onPhoto = async (file?: File | null) => {
    if (!file) return;
    setPhotoBusy(true);
    try {
      // Version 480 px : la photo de profil est renvoyée dans les listes de prestataires
      const p = await compressPhoto(file);
      setPhoto(p.thumb);
    } catch {
      setErrors((e) => ({ ...e, profile_photo: "Photo illisible. Essayez une autre image (JPG ou PNG)." }));
    } finally {
      setPhotoBusy(false);
    }
  };

  const submit = async () => {
    if (!check(0)) return go(0);
    if (!check(1)) return go(1);
    if (!check(2)) return;
    setSaving(true);
    setServerError("");
    try {
      const res = await authApi.becomeProvider({
        business_name: form.business_name.trim(),
        status_compte: form.status_compte,
        company_position: form.status_compte === "entreprise" ? form.company_position.trim() || undefined : undefined,
        type: form.type,
        specialty: form.specialty.trim() || undefined,
        experience_years: form.experience_years.trim() || undefined,
        description: form.description.trim(),
        city: form.city.trim(),
        zones: form.zones.length ? form.zones : undefined,
        travel_possible: form.travel_possible,
        event_types: form.event_types.length ? form.event_types : undefined,
        profile_photo: photo || undefined,
        phone: form.phone.replace(/\s+/g, ""),
        accept_terms: true,
      });
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        // rien à nettoyer
      }
      dispatch(updateUser(res.data.user));
      showSuccessToast(res.data.message || "Votre compte est maintenant un compte prestataire.");
      router.push("/vendor-dashboard?tab=profile");
    } catch (e: any) {
      const field = e?.response?.data?.field;
      const message = apiError(e);
      if (field && FIELD_STEP[field] !== undefined) {
        setErrors({ [field]: message });
        go(FIELD_STEP[field]);
      }
      setServerError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bp" ref={top}>
      <section className="bp-intro">
        <div>
          <h2>Proposez vos services sur NOLVA</h2>
          <p>Complétez votre profil en trois étapes. Dès la validation, votre compte devient un compte prestataire : vous gardez vos billets, réservations et demandes actuels.</p>
        </div>
        <ul className="bp-benefits">
          {BENEFITS.map((b) => (
            <li key={b.title}>
              <i className={`fi ${b.icon}`} aria-hidden="true" />
              <span>
                <strong>{b.title}</strong>
                {b.text}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <ol className="bp-steps" aria-label="Étapes">
        {STEPS.map((label, i) => (
          <li key={label} className={i === step ? "is-current" : i < step ? "is-done" : ""} aria-current={i === step ? "step" : undefined}>
            <button type="button" onClick={() => (i < step ? go(i) : undefined)} disabled={i > step}>
              <span className="bp-step-num">{i < step ? "✓" : i + 1}</span>
              <span className="bp-step-label">{label}</span>
            </button>
          </li>
        ))}
      </ol>

      <form
        className="bp-card"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (step < STEPS.length - 1) next();
          else submit();
        }}
      >
        {serverError && <div className="nv-alert nv-alert-error" role="alert">{serverError}</div>}

        {step === 0 && (
          <>
            <F label="Nom commercial *" id="bp-name" error={errors.business_name} hint="Le nom affiché sur votre fiche : votre nom de scène, d’entreprise ou votre nom.">
              <input id="bp-name" className="nv-input" maxLength={120} value={form.business_name} onChange={(e) => set("business_name", e.target.value)} autoComplete="organization" />
            </F>
            <div className="bp-field">
              <span className="bp-label">Vous exercez *</span>
              <div className="bp-choice">
                {(
                  [
                    ["individuel", "À titre individuel", "Indépendant, artiste, freelance"],
                    ["entreprise", "En entreprise", "Société, agence, association"],
                  ] as const
                ).map(([v, l, h]) => (
                  <label key={v} className={form.status_compte === v ? "is-active" : ""}>
                    <input type="radio" name="bp-statut" checked={form.status_compte === v} onChange={() => set("status_compte", v)} />
                    <span>
                      <strong>{l}</strong>
                      <small>{h}</small>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            {form.status_compte === "entreprise" && (
              <F label="Votre fonction dans l’entreprise" id="bp-pos">
                <input id="bp-pos" className="nv-input" maxLength={120} placeholder="Ex. : gérant, responsable commercial" value={form.company_position} onChange={(e) => set("company_position", e.target.value)} />
              </F>
            )}
            <F label="Métier *" id="bp-type" error={errors.type}>
              <select id="bp-type" className="nv-select" value={form.type} onChange={(e) => set("type", e.target.value)} disabled={typesLoading}>
                <option value="">{typesLoading ? "Chargement…" : "Choisissez votre métier"}</option>
                {providerTypes.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.label}
                  </option>
                ))}
              </select>
            </F>
            <div className="bp-grid2">
              <F label="Spécialité" id="bp-spec" hint="Ex. : mariages, afro et coupé-décalé.">
                <input id="bp-spec" className="nv-input" maxLength={160} value={form.specialty} onChange={(e) => set("specialty", e.target.value)} />
              </F>
              <F label="Années d’expérience" id="bp-exp">
                <input id="bp-exp" className="nv-input" inputMode="numeric" maxLength={3} value={form.experience_years} onChange={(e) => set("experience_years", e.target.value.replace(/[^\d]/g, ""))} />
              </F>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <F label="Présentation de votre activité *" id="bp-desc" error={errors.description} hint="Votre parcours, votre style, les événements que vous couvrez. C’est ce que lisent vos futurs clients.">
              <textarea id="bp-desc" className="nv-textarea" rows={6} maxLength={3000} value={form.description} onChange={(e) => set("description", e.target.value)} />
              <span className={`bp-count${form.description.trim().length < 30 ? " is-low" : ""}`}>{form.description.trim().length} / 3000 (30 minimum)</span>
            </F>
            <div className="bp-grid2">
              <F label="Ville *" id="bp-city" error={errors.city}>
                <input id="bp-city" className="nv-input" list={BENIN_CITY_DATALIST_ID} value={form.city} onChange={(e) => set("city", e.target.value)} autoComplete="address-level2" />
                <datalist id={BENIN_CITY_DATALIST_ID}>
                  {beninCities.map((c: any) => (
                    <option key={typeof c === "string" ? c : c.name} value={typeof c === "string" ? c : c.name} />
                  ))}
                </datalist>
              </F>
              <div className="bp-field bp-travel">
                <label className="bp-check">
                  <input type="checkbox" checked={form.travel_possible} onChange={(e) => set("travel_possible", e.target.checked)} />
                  Je me déplace en dehors de ma ville
                </label>
              </div>
            </div>
            <F label="Zones d’intervention" id="bp-zones" hint="Les villes ou quartiers où vous intervenez.">
              <TagList id="bp-zones" value={form.zones} onChange={(v) => set("zones", v.slice(0, 30))} placeholder="Ex. : Cotonou, Calavi…" suggestions={["Cotonou", "Abomey-Calavi", "Porto-Novo", "Ouidah", "Sèmè-Podji", "Allada", "Parakou", "Tout le Bénin"]} />
            </F>
            {eventTypes.length > 0 && (
              <div className="bp-field">
                <span className="bp-label">Types d’événements couverts</span>
                <div className="bp-chips">
                  {eventTypes.map((t) => {
                    const on = form.event_types.includes(t.label);
                    return (
                      <button
                        key={t.slug}
                        type="button"
                        className={on ? "is-on" : ""}
                        aria-pressed={on}
                        onClick={() => set("event_types", on ? form.event_types.filter((x) => x !== t.label) : [...form.event_types, t.label])}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="bp-field">
              <span className="bp-label">Photo de profil ou logo</span>
              <div className="bp-photo">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt="Aperçu de la photo de profil" />
                ) : (
                  <span className="bp-photo-empty" aria-hidden="true">
                    <i className="fi fi-rr-camera" />
                  </span>
                )}
                <div>
                  <label className="nv-btn nv-btn-outline nv-btn-sm bp-upload">
                    {photoBusy ? "Préparation…" : photo ? "Changer la photo" : "Ajouter une photo"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onPhoto(e.target.files?.[0])} hidden />
                  </label>
                  {photo && (
                    <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => setPhoto("")}>
                      Retirer
                    </button>
                  )}
                  <small>Facultatif. Vous pourrez ajouter vos photos de réalisations ensuite.</small>
                  {errors.profile_photo && <span className="nv-error">{errors.profile_photo}</span>}
                </div>
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <F label="Téléphone professionnel *" id="bp-phone" error={errors.phone} hint="Utilisé par NOLVA pour vous prévenir des nouvelles demandes. Il n’est pas affiché publiquement.">
              <input id="bp-phone" className="nv-input" inputMode="tel" autoComplete="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
            </F>
            <div className="bp-recap">
              <h3>Récapitulatif</h3>
              <dl>
                <dt>Nom commercial</dt>
                <dd>{form.business_name}</dd>
                <dt>Métier</dt>
                <dd>{[typeLabel, form.specialty].filter(Boolean).join(" · ")}</dd>
                <dt>Ville</dt>
                <dd>
                  {form.city}
                  {form.zones.length ? ` (zones : ${form.zones.join(", ")})` : ""}
                </dd>
                <dt>Présentation</dt>
                <dd className="bp-recap-desc">{form.description}</dd>
              </dl>
              <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => go(0)}>
                Modifier
              </button>
            </div>
            <label className={`bp-check bp-terms${errors.accept_terms ? " has-error" : ""}`}>
              <input
                type="checkbox"
                checked={accept}
                onChange={(e) => {
                  setAccept(e.target.checked);
                  setErrors((x) => ({ ...x, accept_terms: "" }));
                }}
              />
              <span>
                J’accepte les{" "}
                <Link href="/terms-condition" target="_blank">
                  conditions générales
                </Link>{" "}
                et la{" "}
                <Link href="/politique-nolva" target="_blank">
                  politique des prestataires NOLVA
                </Link>{" "}
                (commission, acompte et versement après la prestation).
              </span>
            </label>
            {errors.accept_terms && <span className="nv-error">{errors.accept_terms}</span>}
          </>
        )}

        <div className="bp-actions">
          {step > 0 ? (
            <button type="button" className="nv-btn nv-btn-outline" onClick={() => go(step - 1)} disabled={saving}>
              Retour
            </button>
          ) : (
            <span />
          )}
          {step < STEPS.length - 1 ? (
            <button type="submit" className="nv-btn nv-btn-violet">
              Continuer
            </button>
          ) : (
            <button type="submit" className="nv-btn nv-btn-gold" disabled={saving}>
              {saving ? "Validation…" : "Valider et passer en compte prestataire"}
            </button>
          )}
        </div>
      </form>
      <p className="bp-note">Votre brouillon est enregistré sur cet appareil : vous pouvez revenir le terminer plus tard.</p>
    </div>
  );
}
