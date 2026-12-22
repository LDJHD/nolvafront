"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { providersApi, sitesApi } from "@/lib/api";
import { apiError } from "@/lib/marketplace";
import { F, RowsEditor, TagList, Toast } from "@/components/nv/dash/fields";
import MediaManager from "@/components/nv/dash/MediaManager";
import SiteView, { type SiteData } from "./SiteView";
import "@/styles/site-editor.css";

/* ─────────────────────────── Constantes ─────────────────────────── */

const PUBLIC_HOST = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.nolva.org").replace(/^https?:\/\//, "").replace(/\/+$/, "");

const TABS = [
  { key: "general", label: "Général", icon: "fi-rr-settings" },
  { key: "design", label: "Apparence", icon: "fi-rr-palette" },
  { key: "content", label: "Contenu", icon: "fi-rr-document" },
  { key: "services", label: "Services et prix", icon: "fi-rr-tags" },
  { key: "photos", label: "Photos", icon: "fi-rr-picture" },
  { key: "contact", label: "Contact", icon: "fi-rr-phone-call" },
  { key: "seo", label: "Référencement", icon: "fi-rr-search" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const TEMPLATES = [
  { key: "classique", name: "Classique", hint: "Grande photo en fond, texte centré sur l’image." },
  { key: "elegant", name: "Élégant", hint: "Fond clair, photo arrondie à droite, titres centrés." },
  { key: "moderne", name: "Moderne", hint: "Couleurs franches, sections contrastées." },
];
const FONTS = [
  { key: "moderne", name: "Moderne (sans empattement)" },
  { key: "elegante", name: "Élégante (titres à empattement)" },
  { key: "arrondie", name: "Arrondie" },
  { key: "classique", name: "Classique (tout à empattement)" },
];
const PALETTES: [string, string, string][] = [
  ["NOLVA", "#27143f", "#d4a537"],
  ["Émeraude", "#0f3d3e", "#e0a458"],
  ["Marine", "#1d3557", "#e63946"],
  ["Bordeaux", "#3d0c11", "#d4a373"],
  ["Noir et or", "#1b1b1b", "#c9a227"],
  ["Océan", "#264653", "#2a9d8f"],
  ["Violet et orange", "#5a189a", "#ff9e00"],
  ["Terracotta", "#7b2d26", "#f4a259"],
];
const SECTION_LABELS: Record<string, string> = {
  about: "À propos",
  services: "Services et prix",
  gallery: "Galerie photos",
  zones: "Zones d’intervention",
  faq: "Questions fréquentes",
  contact: "Contact et réseaux",
};
const CTA_TARGETS: [string, string][] = [
  ["devis", "Demande de devis NOLVA"],
  ["whatsapp", "WhatsApp"],
  ["telephone", "Appel téléphonique"],
  ["email", "E-mail"],
  ["contact", "Section Contact"],
];

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const newId = () => Math.random().toString(36).slice(2, 10);

/* ─────────────────────────── Petits éléments ─────────────────────────── */

function Section({ title, sub, children }: { title: string; sub?: ReactNode; children: ReactNode }) {
  return (
    <section className="se-card">
      <h3>{title}</h3>
      {sub && <p className="se-sub">{sub}</p>}
      {children}
    </section>
  );
}

function Counter({ value, max }: { value: string; max: number }) {
  const n = (value || "").length;
  return <span className={`se-count${n > max ? " is-over" : ""}`}>{n} / {max}</span>;
}

function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="se-switch">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="se-switch-ui" aria-hidden="true" />
      <span>
        <strong>{label}</strong>
        {hint && <small>{hint}</small>}
      </span>
    </label>
  );
}

/** Aperçu mis à l'échelle : la vitrine est rendue à sa vraie largeur puis réduite. */
function Preview({ data, mode }: { data: SiteData; mode: "desktop" | "mobile" }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [height, setHeight] = useState(600);
  const width = mode === "desktop" ? 1200 : 390;
  useLayoutEffect(() => {
    const update = () => {
      const w = box.current?.clientWidth || width;
      const s = Math.min(1, w / width);
      setScale(s);
      setHeight((inner.current?.scrollHeight || 600) * s);
    };
    update();
    const ro = new ResizeObserver(update);
    if (box.current) ro.observe(box.current);
    if (inner.current) ro.observe(inner.current);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={box} className={`se-preview-box is-${mode}`} style={{ height }}>
      <div ref={inner} className="se-preview-inner" style={{ width, transform: `scale(${scale})` }} inert>
        <SiteView data={data} preview />
      </div>
    </div>
  );
}

/* ─────────────────────────── Éditeur ─────────────────────────── */

export default function SiteEditor() {
  const [data, setData] = useState<SiteData | null>(null);
  const [draft, setDraft] = useState<any>(null);
  const [slug, setSlug] = useState("");
  const [slugState, setSlugState] = useState<{ ok: boolean; text: string } | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [tab, setTab] = useState<TabKey>("general");
  const [mode, setMode] = useState<"desktop" | "mobile">("desktop");
  const [mobilePreview, setMobilePreview] = useState(false);
  const [nolvaOffers, setNolvaOffers] = useState<any[] | null>(null);
  const [copied, setCopied] = useState(false);

  const apply = useCallback((d: SiteData, keepDraft = false) => {
    setData(d);
    if (!keepDraft) {
      setDraft(clone(d.settings));
      setSlug(d.site.slug);
      setDirty(false);
    }
  }, []);

  const load = useCallback(
    (keepDraft = false) =>
      sitesApi
        .mine()
        .then((r) => apply(r.data, keepDraft))
        .catch((e) => setError(apiError(e))),
    [apply]
  );

  useEffect(() => {
    load();
  }, [load]);

  // Offres de la fiche prestataire : aperçu immédiat quand la synchronisation est choisie
  useEffect(() => {
    if (!data?.profile) return;
    providersApi
      .myProfile()
      .then((r) =>
        setNolvaOffers(
          (r.data?.offers || [])
            .filter((o: any) => o.isActive !== false && o.is_active !== false)
            .map((o: any) => ({
              name: o.name,
              included: Array.isArray(o.included) ? o.included : [],
              duration: o.duration || "",
              price_min: o.priceMin ?? o.price_min ?? null,
              price_max: o.priceMax ?? o.price_max ?? null,
            }))
        )
      )
      .catch(() => setNolvaOffers(null));
  }, [data?.profile]);

  // Avertit avant de quitter avec des modifications non enregistrées
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const upd = (fn: (s: any) => void) => {
    setDraft((prev: any) => {
      const next = clone(prev);
      fn(next);
      return next;
    });
    setDirty(true);
  };

  const preview: SiteData | null = useMemo(() => {
    if (!data || !draft) return null;
    const useNolva = draft.services.source === "nolva" && data.profile;
    return {
      ...data,
      settings: draft,
      services: useNolva ? nolvaOffers ?? (data.settings.services.source === "nolva" ? data.services : []) : draft.services.items.filter((x: any) => x.name),
    };
  }, [data, draft, nolvaOffers]);

  const save = async (status?: "published" | "draft") => {
    if (!draft) return;
    setSaving(true);
    try {
      const body: any = { settings: draft };
      if (slug && slug !== data?.site.slug) body.slug = slug;
      if (status) body.status = status;
      const r = await sitesApi.save(body);
      apply(r.data);
      setSlugState(null);
      setToast({
        ok: true,
        text:
          status === "published"
            ? "Votre site est en ligne. Google le découvrira via le plan du site NOLVA."
            : status === "draft"
              ? "Site retiré : il n’est plus visible en ligne."
              : r.data.site.status === "published"
                ? "Modifications enregistrées et publiées (visibles d’ici une minute)."
                : "Modifications enregistrées. Publiez le site pour le mettre en ligne.",
      });
    } catch (e: any) {
      setToast({ ok: false, text: apiError(e) });
    } finally {
      setSaving(false);
    }
  };

  // Vérification de l'adresse pendant la saisie
  useEffect(() => {
    if (!data || !slug || slug === data.site.slug) {
      setSlugState(null);
      return;
    }
    const t = setTimeout(() => {
      sitesApi
        .slugCheck(slug)
        .then((r) => setSlugState(r.data.available ? { ok: true, text: `Disponible : ${PUBLIC_HOST}/site/${r.data.slug}` } : { ok: false, text: r.data.reason || "Indisponible." }))
        .catch(() => setSlugState(null));
    }, 450);
    return () => clearTimeout(t);
  }, [slug, data]);

  if (error) return <div className="nv-alert nv-alert-error">{error}</div>;
  if (!data || !draft || !preview) return <div className="nv-spinner" role="status" aria-label="Chargement" />;

  const isProvider = Boolean(data.profile);
  const published = data.site.status === "published";
  const suspended = data.site.status === "suspended";
  const publicUrl = `https://${PUBLIC_HOST}/site/${data.site.slug}/`;
  const localUrl = `/site/${data.site.slug}`;
  const autoTitle = (() => {
    const what = [draft.identity.category, draft.identity.city && `à ${draft.identity.city}`].filter(Boolean).join(" ");
    return `${draft.identity.name}${what ? ` — ${what}` : ""}`;
  })();
  const autoDescription = (draft.about.text || draft.hero.subtitle || "").replace(/\s+/g, " ").slice(0, 155);
  const checklist = [
    { ok: Boolean(draft.about.text && draft.about.text.length > 120), label: "Un texte « À propos » d’au moins quelques phrases", tab: "content" as TabKey },
    { ok: preview.services.length > 0, label: "Au moins un service, avec son prix", tab: "services" as TabKey },
    { ok: Boolean(data.media.cover || data.media.gallery.length), label: "Une photo de couverture ou une galerie", tab: "photos" as TabKey },
    { ok: Boolean(draft.identity.city && draft.identity.category), label: "Votre métier et votre ville (essentiels pour Google)", tab: "general" as TabKey },
    { ok: Boolean(draft.contact.phone || draft.contact.whatsapp || draft.contact.email || (isProvider && draft.contact.show_quote)), label: "Un moyen de vous contacter", tab: "contact" as TabKey },
  ];
  const score = checklist.filter((c) => c.ok).length;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setToast({ ok: false, text: "Copie impossible : sélectionnez l’adresse à la main." });
    }
  };

  const moveSection = (i: number, dir: -1 | 1) =>
    upd((s) => {
      const j = i + dir;
      if (j < 0 || j >= s.sections.length) return;
      [s.sections[i], s.sections[j]] = [s.sections[j], s.sections[i]];
    });

  /* ── Onglets ── */
  const panels: Record<TabKey, ReactNode> = {
    general: (
      <>
        <Section title="Adresse de votre site" sub="Lien à partager sur WhatsApp, vos réseaux et vos cartes de visite. Changer d’adresse redirige l’ancienne.">
          <div className="se-slug">
            <span>{PUBLIC_HOST}/site/</span>
            <input
              className="nv-input"
              value={slug}
              aria-label="Adresse du site"
              maxLength={60}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-{2,}/g, "-"))}
            />
          </div>
          {slugState && <p className={`se-hint ${slugState.ok ? "is-ok" : "is-bad"}`}>{slugState.text}</p>}
          {!published && !suspended && (
            <p className="se-hint is-bad">
              Votre site est en brouillon : ce lien affichera « pas encore en ligne » tant que vous n’avez pas cliqué sur « Publier ».
            </p>
          )}
          {slug !== data.site.slug && (
            <p className="se-hint is-bad">Nouvelle adresse pas encore enregistrée : le lien copié reste {PUBLIC_HOST}/site/{data.site.slug}.</p>
          )}
          <div className="se-row">
            <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" onClick={copy}>
              {copied ? "Lien copié" : "Copier le lien"}
            </button>
            {published && (
              <>
                <a className="nv-btn nv-btn-outline nv-btn-sm" href={localUrl} target="_blank" rel="noopener">
                  Ouvrir mon site
                </a>
                <a className="nv-btn nv-btn-outline nv-btn-sm" href={`https://wa.me/?text=${encodeURIComponent(`Découvrez mon site : ${publicUrl}`)}`} target="_blank" rel="noopener">
                  Partager sur WhatsApp
                </a>
              </>
            )}
          </div>
        </Section>
        <Section title="Identité" sub={isProvider ? "Pré-remplie depuis votre fiche prestataire NOLVA. Vous pouvez l’adapter ici." : "Présentez-vous ou présentez votre activité."}>
          <F label="Nom affiché" id="se-name">
            <input id="se-name" className="nv-input" maxLength={90} value={draft.identity.name} onChange={(e) => upd((s) => (s.identity.name = e.target.value))} />
          </F>
          <F label="Accroche" id="se-tagline" hint="Une phrase courte au-dessus du titre, par exemple « DJ mariages et soirées depuis 2015 ».">
            <input id="se-tagline" className="nv-input" maxLength={140} value={draft.identity.tagline} onChange={(e) => upd((s) => (s.identity.tagline = e.target.value))} />
          </F>
          <div className="se-grid2">
            <F label="Métier ou activité" id="se-cat" hint="Ex. : DJ, traiteur, photographe, wedding planner.">
              <input id="se-cat" className="nv-input" maxLength={80} value={draft.identity.category} onChange={(e) => upd((s) => (s.identity.category = e.target.value))} />
            </F>
            <F label="Ville" id="se-city">
              <input id="se-city" className="nv-input" maxLength={80} value={draft.identity.city} list="se-cities" onChange={(e) => upd((s) => (s.identity.city = e.target.value))} />
              <datalist id="se-cities">
                {["Cotonou", "Abomey-Calavi", "Porto-Novo", "Ouidah", "Parakou", "Bohicon", "Abomey", "Natitingou", "Lokossa"].map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </F>
          </div>
        </Section>
        <Section title={`Prêt pour Google : ${score} / ${checklist.length}`} sub="Plus votre site est complet, mieux il est référencé.">
          <ul className="se-checklist">
            {checklist.map((c) => (
              <li key={c.label} className={c.ok ? "is-ok" : ""}>
                <span aria-hidden="true">{c.ok ? "✓" : "•"}</span>
                {c.ok ? (
                  c.label
                ) : (
                  <button type="button" onClick={() => setTab(c.tab)}>
                    {c.label}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {published && typeof data.site.views === "number" && <p className="se-hint">{data.site.views} visite(s) depuis la mise en ligne.</p>}
        </Section>
      </>
    ),

    design: (
      <>
        <Section title="Modèle">
          <div className="se-templates">
            {TEMPLATES.map((t) => (
              <button key={t.key} type="button" className={`se-template se-template-${t.key}${draft.template === t.key ? " is-active" : ""}`} onClick={() => upd((s) => (s.template = t.key))} aria-pressed={draft.template === t.key}>
                <span className="se-template-thumb" style={{ ["--p" as any]: draft.colors.primary, ["--a" as any]: draft.colors.accent }} aria-hidden="true">
                  <i />
                  <b />
                  <em />
                </span>
                <strong>{t.name}</strong>
                <small>{t.hint}</small>
              </button>
            ))}
          </div>
        </Section>
        <Section title="Couleurs">
          <div className="se-palettes">
            {PALETTES.map(([name, p, a]) => (
              <button
                key={name}
                type="button"
                className={`se-palette${draft.colors.primary === p && draft.colors.accent === a ? " is-active" : ""}`}
                onClick={() => upd((s) => (s.colors = { primary: p, accent: a }))}
                title={name}
              >
                <span style={{ background: p }} />
                <span style={{ background: a }} />
                <small>{name}</small>
              </button>
            ))}
          </div>
          <div className="se-grid2">
            <F label="Couleur principale" id="se-c1">
              <div className="se-color">
                <input id="se-c1" type="color" value={draft.colors.primary} onChange={(e) => upd((s) => (s.colors.primary = e.target.value))} />
                <code>{draft.colors.primary}</code>
              </div>
            </F>
            <F label="Couleur d’accent (boutons)" id="se-c2">
              <div className="se-color">
                <input id="se-c2" type="color" value={draft.colors.accent} onChange={(e) => upd((s) => (s.colors.accent = e.target.value))} />
                <code>{draft.colors.accent}</code>
              </div>
            </F>
          </div>
        </Section>
        <Section title="Police">
          <select className="nv-select" value={draft.font} onChange={(e) => upd((s) => (s.font = e.target.value))} aria-label="Police">
            {FONTS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.name}
              </option>
            ))}
          </select>
        </Section>
      </>
    ),

    content: (
      <>
        <Section title="Bandeau d’accueil">
          <F label="Titre principal" id="se-h1" hint="Le titre le plus visible de la page (et le plus important pour Google).">
            <input id="se-h1" className="nv-input" maxLength={120} value={draft.hero.title} onChange={(e) => upd((s) => (s.hero.title = e.target.value))} />
          </F>
          <F label="Sous-titre" id="se-h2">
            <textarea id="se-h2" className="nv-textarea" rows={2} maxLength={240} value={draft.hero.subtitle} onChange={(e) => upd((s) => (s.hero.subtitle = e.target.value))} />
          </F>
          <div className="se-grid2">
            <F label="Texte du bouton" id="se-cta">
              <input id="se-cta" className="nv-input" maxLength={40} value={draft.hero.cta_label} onChange={(e) => upd((s) => (s.hero.cta_label = e.target.value))} />
            </F>
            <F label="Le bouton mène vers" id="se-cta-t">
              <select id="se-cta-t" className="nv-select" value={draft.hero.cta_target} onChange={(e) => upd((s) => (s.hero.cta_target = e.target.value))}>
                {CTA_TARGETS.filter(([k]) => k !== "devis" || isProvider).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </F>
          </div>
        </Section>

        <Section title="À propos">
          <F label="Titre de la section" id="se-about-t">
            <input id="se-about-t" className="nv-input" maxLength={80} value={draft.about.title} onChange={(e) => upd((s) => (s.about.title = e.target.value))} />
          </F>
          <F label="Texte" id="se-about" hint="Présentez votre parcours, votre style, vos événements phares. Laissez une ligne vide pour un nouveau paragraphe.">
            <textarea id="se-about" className="nv-textarea" rows={7} maxLength={6000} value={draft.about.text} onChange={(e) => upd((s) => (s.about.text = e.target.value))} />
          </F>
        </Section>

        <Section title="Sections de la page" sub="Réorganisez l’ordre avec les flèches et masquez ce que vous ne voulez pas afficher. Une section vide n’apparaît pas.">
          <ol className="se-sections">
            {draft.sections.map((sec: any, i: number) => {
              const block = sec.key.startsWith("block-") ? draft.blocks.find((b: any) => `block-${b.id}` === sec.key) : null;
              return (
                <li key={sec.key} className={sec.visible ? "" : "is-hidden"}>
                  <label className="se-sec-vis">
                    <input type="checkbox" checked={sec.visible} onChange={(e) => upd((s) => (s.sections[i].visible = e.target.checked))} />
                    <span>{block ? block.title || "Bloc sans titre" : SECTION_LABELS[sec.key] || sec.key}</span>
                    {block && <em>Bloc personnalisé</em>}
                  </label>
                  <span className="se-sec-move">
                    <button type="button" onClick={() => moveSection(i, -1)} disabled={i === 0} aria-label="Monter">
                      ↑
                    </button>
                    <button type="button" onClick={() => moveSection(i, 1)} disabled={i === draft.sections.length - 1} aria-label="Descendre">
                      ↓
                    </button>
                  </span>
                </li>
              );
            })}
          </ol>
        </Section>

        <Section title="Blocs personnalisés" sub="Ajoutez vos propres sections : références, prix et distinctions, méthode de travail, témoignages…">
          {draft.blocks.map((b: any, i: number) => (
            <div key={b.id} className="se-block">
              <input className="nv-input" placeholder="Titre du bloc" maxLength={120} value={b.title} onChange={(e) => upd((s) => (s.blocks[i].title = e.target.value))} aria-label="Titre du bloc" />
              <textarea className="nv-textarea" rows={4} placeholder="Texte du bloc" maxLength={4000} value={b.text} onChange={(e) => upd((s) => (s.blocks[i].text = e.target.value))} aria-label="Texte du bloc" />
              <button
                type="button"
                className="nv-btn nv-btn-ghost nv-btn-sm"
                onClick={() =>
                  upd((s) => {
                    s.blocks.splice(i, 1);
                    s.sections = s.sections.filter((x: any) => x.key !== `block-${b.id}`);
                  })
                }
              >
                Supprimer ce bloc
              </button>
            </div>
          ))}
          {draft.blocks.length < 8 && (
            <button
              type="button"
              className="nv-btn nv-btn-outline nv-btn-sm"
              onClick={() =>
                upd((s) => {
                  const id = newId();
                  s.blocks.push({ id, title: "", text: "" });
                  const contact = s.sections.findIndex((x: any) => x.key === "contact");
                  s.sections.splice(contact >= 0 ? contact : s.sections.length, 0, { key: `block-${id}`, visible: true });
                })
              }
            >
              + Ajouter un bloc
            </button>
          )}
        </Section>

        <Section title="Questions fréquentes" sub="Les réponses claires rassurent vos clients et peuvent apparaître directement dans Google.">
          <F label="Titre de la section" id="se-faq-t">
            <input id="se-faq-t" className="nv-input" maxLength={80} value={draft.faq.title} onChange={(e) => upd((s) => (s.faq.title = e.target.value))} />
          </F>
          {draft.faq.items.map((f: any, i: number) => (
            <div key={i} className="se-block">
              <input className="nv-input" placeholder="Question" maxLength={200} value={f.q} onChange={(e) => upd((s) => (s.faq.items[i].q = e.target.value))} aria-label="Question" />
              <textarea className="nv-textarea" rows={3} placeholder="Réponse" maxLength={1500} value={f.a} onChange={(e) => upd((s) => (s.faq.items[i].a = e.target.value))} aria-label="Réponse" />
              <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => upd((s) => s.faq.items.splice(i, 1))}>
                Supprimer
              </button>
            </div>
          ))}
          {draft.faq.items.length < 15 && (
            <button
              type="button"
              className="nv-btn nv-btn-outline nv-btn-sm"
              onClick={() =>
                upd((s) => {
                  s.faq.items.push({ q: "", a: "" });
                  const sec = s.sections.find((x: any) => x.key === "faq");
                  if (sec) sec.visible = true;
                })
              }
            >
              + Ajouter une question
            </button>
          )}
        </Section>

        <Section title="Zones d’intervention">
          <F label="Titre de la section" id="se-zones-t">
            <input id="se-zones-t" className="nv-input" maxLength={80} value={draft.zones.title} onChange={(e) => upd((s) => (s.zones.title = e.target.value))} />
          </F>
          <TagList id="se-zones" value={draft.zones.list} onChange={(v) => upd((s) => (s.zones.list = v.slice(0, 20)))} placeholder="Ex. : Cotonou, Calavi, Ouidah…" suggestions={["Cotonou", "Abomey-Calavi", "Porto-Novo", "Ouidah", "Sèmè-Podji", "Allada", "Bohicon", "Parakou", "Tout le Bénin"]} />
        </Section>
      </>
    ),

    services: (
      <>
        {isProvider && (
          <Section title="Source des services">
            <div className="se-choice">
              <label className={draft.services.source === "nolva" ? "is-active" : ""}>
                <input type="radio" name="se-src" checked={draft.services.source === "nolva"} onChange={() => upd((s) => (s.services.source = "nolva"))} />
                <span>
                  <strong>Synchroniser avec mes offres NOLVA</strong>
                  <small>Vos offres et fourchettes de prix de la fiche prestataire, mises à jour automatiquement.</small>
                </span>
              </label>
              <label className={draft.services.source === "custom" ? "is-active" : ""}>
                <input type="radio" name="se-src" checked={draft.services.source === "custom"} onChange={() => upd((s) => (s.services.source = "custom"))} />
                <span>
                  <strong>Liste personnalisée</strong>
                  <small>Des services différents, uniquement sur ce site.</small>
                </span>
              </label>
            </div>
            {draft.services.source === "nolva" && (
              <p className="se-hint">
                {preview.services.length} offre(s) active(s) sur votre fiche.{" "}
                <Link href="/vendor-dashboard?tab=profile">Gérer mes offres et prix</Link>
              </p>
            )}
          </Section>
        )}
        <Section title="Affichage">
          <F label="Titre de la section" id="se-sv-t">
            <input id="se-sv-t" className="nv-input" maxLength={80} value={draft.services.title} onChange={(e) => upd((s) => (s.services.title = e.target.value))} />
          </F>
          <Switch checked={draft.services.show_prices} onChange={(v) => upd((s) => (s.services.show_prices = v))} label="Afficher les prix" hint="Sinon, chaque service indique seulement son contenu." />
        </Section>
        {(!isProvider || draft.services.source === "custom") && (
          <Section title="Mes services" sub="Laissez le prix maximum vide pour un prix « à partir de ». Sans prix, le service s’affiche « sur devis ».">
            <RowsEditor
              rows={draft.services.items}
              onChange={(rows) => upd((s) => (s.services.items = rows.slice(0, 30)))}
              columns={[
                { key: "name", label: "Service" },
                { key: "description", label: "Description courte" },
                { key: "price_min", label: "Prix min. (FCFA)", type: "number", width: "130px" },
                { key: "price_max", label: "Prix max. (FCFA)", type: "number", width: "130px" },
                { key: "unit", label: "Unité", width: "110px" },
              ]}
              empty={{ name: "", description: "", price_min: null, price_max: null, unit: "" }}
              addLabel="Ajouter un service"
            />
          </Section>
        )}
      </>
    ),

    photos: (
      <>
        <Section title="Photo de couverture" sub="Grande image du bandeau d’accueil (format paysage conseillé).">
          <MediaManager ownerType="site" ownerId={data.site.id} items={(data.media as any).items || []} onChange={() => load(true)} maxPhotos={1} role="cover" single label="Couverture" />
        </Section>
        <Section title="Logo">
          <MediaManager ownerType="site" ownerId={data.site.id} items={(data.media as any).items || []} onChange={() => load(true)} maxPhotos={1} role="logo" single label="Logo" />
        </Section>
        <Section title="Galerie" sub="Jusqu’à 24 photos et une vidéo d’une minute. Vos meilleures réalisations en premier.">
          {isProvider && (
            <Switch checked={draft.gallery.use_nolva_photos} onChange={(v) => upd((s) => (s.gallery.use_nolva_photos = v))} label="Ajouter les photos de ma fiche NOLVA" hint="Elles s’affichent après les photos ci-dessous (pris en compte à l’enregistrement)." />
          )}
          <MediaManager ownerType="site" ownerId={data.site.id} items={(data.media as any).items || []} onChange={() => load(true)} maxPhotos={24} allowVideo label="Galerie" />
          <F label="Titre de la section" id="se-gal-t">
            <input id="se-gal-t" className="nv-input" maxLength={80} value={draft.gallery.title} onChange={(e) => upd((s) => (s.gallery.title = e.target.value))} />
          </F>
        </Section>
      </>
    ),

    contact: (
      <>
        <Section title="Coordonnées" sub="Rien n’est affiché sans votre accord : seules les informations saisies ici apparaissent sur le site.">
          <div className="se-grid2">
            <F label="Téléphone" id="se-tel">
              <input id="se-tel" className="nv-input" inputMode="tel" placeholder="+229 01 00 00 00 00" value={draft.contact.phone} onChange={(e) => upd((s) => (s.contact.phone = e.target.value))} />
            </F>
            <F label="WhatsApp" id="se-wa">
              <input id="se-wa" className="nv-input" inputMode="tel" placeholder="+229 01 00 00 00 00" value={draft.contact.whatsapp} onChange={(e) => upd((s) => (s.contact.whatsapp = e.target.value))} />
            </F>
          </div>
          <F label="E-mail" id="se-mail">
            <input id="se-mail" className="nv-input" type="email" value={draft.contact.email} onChange={(e) => upd((s) => (s.contact.email = e.target.value))} />
          </F>
          <F label="Adresse" id="se-addr">
            <input id="se-addr" className="nv-input" maxLength={200} value={draft.contact.address} onChange={(e) => upd((s) => (s.contact.address = e.target.value))} />
          </F>
          <F label="Horaires" id="se-hours" hint="Ex. : du lundi au samedi, 9 h – 19 h.">
            <input id="se-hours" className="nv-input" maxLength={200} value={draft.contact.hours} onChange={(e) => upd((s) => (s.contact.hours = e.target.value))} />
          </F>
          {isProvider && (
            <Switch
              checked={draft.contact.show_quote}
              onChange={(v) => upd((s) => (s.contact.show_quote = v))}
              label="Bouton « Demander un devis sur NOLVA »"
              hint={data.profile?.active ? "Vos clients vous écrivent via NOLVA, avec le suivi et le paiement sécurisé." : "Disponible dès que votre fiche prestataire est validée."}
            />
          )}
          <F label="Titre de la section" id="se-ct-t">
            <input id="se-ct-t" className="nv-input" maxLength={80} value={draft.contact.title} onChange={(e) => upd((s) => (s.contact.title = e.target.value))} />
          </F>
        </Section>
        <Section title="Réseaux sociaux" sub="Lien complet ou simple pseudo (@monnom).">
          {(
            [
              ["instagram", "Instagram"],
              ["facebook", "Facebook"],
              ["tiktok", "TikTok"],
              ["youtube", "YouTube"],
              ["linkedin", "LinkedIn"],
              ["website", "Autre site web"],
            ] as const
          ).map(([k, l]) => (
            <F key={k} label={l} id={`se-so-${k}`}>
              <input id={`se-so-${k}`} className="nv-input" value={draft.socials[k]} onChange={(e) => upd((s) => (s.socials[k] = e.target.value))} />
            </F>
          ))}
        </Section>
      </>
    ),

    seo: (
      <>
        <Section title="Aperçu dans Google">
          <div className="se-google">
            <span className="se-google-url">
              {PUBLIC_HOST} › site › {data.site.slug}
            </span>
            <span className="se-google-title">{(draft.seo.title || autoTitle) + " | NOLVA"}</span>
            <span className="se-google-desc">{draft.seo.description || autoDescription || "Ajoutez une description pour donner envie de cliquer."}</span>
          </div>
          <p className="se-hint">« | NOLVA » est ajouté automatiquement : votre site profite de la notoriété de la plateforme.</p>
        </Section>
        <Section title="Titre et description">
          <F label="Titre pour Google" id="se-seo-t" hint={`Laissez vide pour utiliser : « ${autoTitle} ». Idéal : métier + ville, par exemple « DJ mariage à Cotonou ».`}>
            <input id="se-seo-t" className="nv-input" maxLength={70} value={draft.seo.title} onChange={(e) => upd((s) => (s.seo.title = e.target.value))} />
            <Counter value={draft.seo.title} max={60} />
          </F>
          <F label="Description pour Google" id="se-seo-d" hint="Deux phrases qui résument ce que vous faites, où, et pourquoi vous choisir.">
            <textarea id="se-seo-d" className="nv-textarea" rows={3} maxLength={170} value={draft.seo.description} onChange={(e) => upd((s) => (s.seo.description = e.target.value))} />
            <Counter value={draft.seo.description} max={160} />
          </F>
          <F label="Mots-clés" id="se-seo-k" hint="Ce que vos clients tapent dans Google : « traiteur mariage Cotonou », « location sono Calavi »…">
            <TagList id="se-seo-k" value={draft.seo.keywords} onChange={(v) => upd((s) => (s.seo.keywords = v.slice(0, 12)))} />
          </F>
        </Section>
        <Section title="Ce que NOLVA fait pour vous">
          <ul className="se-checklist">
            <li className="is-ok">
              <span aria-hidden="true">✓</span>Page lisible par Google dès son chargement (rendu côté serveur)
            </li>
            <li className="is-ok">
              <span aria-hidden="true">✓</span>Ajout automatique au plan du site NOLVA (sitemap) dès la publication
            </li>
            <li className="is-ok">
              <span aria-hidden="true">✓</span>Données structurées : activité, services, prix, zones, avis et FAQ
            </li>
            <li className="is-ok">
              <span aria-hidden="true">✓</span>Aperçu soigné au partage sur WhatsApp, Facebook et X
            </li>
            <li className="is-ok">
              <span aria-hidden="true">✓</span>Adaptée aux téléphones et rapide à charger
            </li>
          </ul>
        </Section>
      </>
    ),
  };

  return (
    <div className="se">
      <Toast msg={toast} onClose={() => setToast(null)} />

      <div className="se-bar">
        <div className="se-bar-info">
          <span className={`se-status is-${data.site.status}`}>{suspended ? "Suspendu" : published ? "En ligne" : "Brouillon"}</span>
          <a href={published ? localUrl : undefined} target="_blank" rel="noopener" className="se-url" aria-disabled={!published}>
            {PUBLIC_HOST}/site/{data.site.slug}
          </a>
          {dirty && <span className="se-dirty">Modifications non enregistrées</span>}
        </div>
        <div className="se-bar-actions">
          <button type="button" className="nv-btn nv-btn-outline nv-btn-sm se-only-mobile" onClick={() => setMobilePreview(true)}>
            Aperçu
          </button>
          <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" disabled={saving || suspended || (!dirty && slug === data.site.slug)} onClick={() => save()}>
            {saving ? "Enregistrement…" : "Enregistrer"}
          </button>
          {!suspended &&
            (published ? (
              <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" disabled={saving} onClick={() => save("draft")}>
                Retirer du web
              </button>
            ) : (
              <button type="button" className="nv-btn nv-btn-violet nv-btn-sm" disabled={saving} onClick={() => save("published")}>
                Publier mon site
              </button>
            ))}
        </div>
      </div>
      {suspended && <div className="nv-alert nv-alert-error">Ce site a été suspendu par l’équipe NOLVA. Contactez le support pour le rétablir.</div>}

      <div className="se-layout">
        <div className="se-panel">
          <nav className="se-tabs" aria-label="Réglages du site">
            {TABS.map((t) => (
              <button key={t.key} type="button" className={tab === t.key ? "is-active" : ""} aria-current={tab === t.key ? "page" : undefined} onClick={() => setTab(t.key)}>
                <i className={`fi ${t.icon}`} aria-hidden="true" /> {t.label}
              </button>
            ))}
          </nav>
          <div className="se-panel-body">{panels[tab]}</div>
        </div>

        <aside className={`se-side${mobilePreview ? " is-open" : ""}`} aria-label="Aperçu du site">
          <div className="se-side-head">
            <div className="se-modes" role="group" aria-label="Taille de l’aperçu">
              <button type="button" className={mode === "desktop" ? "is-active" : ""} onClick={() => setMode("desktop")}>
                Ordinateur
              </button>
              <button type="button" className={mode === "mobile" ? "is-active" : ""} onClick={() => setMode("mobile")}>
                Téléphone
              </button>
            </div>
            <span className="se-hint">Aperçu en direct</span>
            <button type="button" className="nv-btn nv-btn-outline nv-btn-sm se-only-mobile" onClick={() => setMobilePreview(false)}>
              Fermer
            </button>
          </div>
          <Preview data={preview} mode={mode} />
        </aside>
      </div>
    </div>
  );
}
