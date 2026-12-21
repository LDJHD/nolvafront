/**
 * Rendu d'un site vitrine NOLVA (nolva.org/site/{slug}).
 * Sans état ni effet : rendu côté serveur pour le référencement, et réutilisé
 * tel quel dans l'aperçu en direct de l'éditeur (« Mon site »).
 */
import type { CSSProperties, ReactNode } from "react";
import { getBackendUrl } from "@/lib/apiConfig";
import "@/styles/site-vitrine.css";

export type SiteData = {
  site: { id: number; slug: string; status: string; kind: "provider" | "personal"; views?: number };
  settings: any;
  profile: null | {
    provider_id: number;
    active: boolean;
    type_label: string | null;
    specialty: string | null;
    event_types: string[];
    experience_years: string | null;
    is_verified: boolean;
    rating_avg: number;
    rating_count: number;
    travel_possible: boolean;
  };
  services: any[];
  media: { cover: string | null; logo: string | null; gallery: { url: string; thumb?: string | null }[]; video: string | null };
};

const FONTS: Record<string, { body: string; head: string }> = {
  moderne: { body: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif', head: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif' },
  elegante: { body: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif', head: 'Georgia, "Times New Roman", "Palatino Linotype", serif' },
  arrondie: { body: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif', head: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif' },
  classique: { body: 'Georgia, "Times New Roman", serif', head: 'Georgia, "Times New Roman", serif' },
};

/** Média du backend (relatif), lien absolu ou image intégrée (data:). */
export function siteMedia(url?: string | null) {
  if (!url) return "";
  if (/^(https?:|data:image\/)/i.test(url)) return url;
  return `${getBackendUrl()}${url.startsWith("/") ? "" : "/"}${url}`;
}

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")} FCFA`;
export function priceLabel(s: any) {
  const min = Number(s.price_min) || 0;
  const max = Number(s.price_max) || 0;
  const unit = s.unit ? ` ${s.unit}` : "";
  if (min && max && min !== max) return `De ${fcfa(min)} à ${fcfa(max)}${unit}`;
  if (min || max) return `${min && !max ? "À partir de " : ""}${fcfa(min || max)}${unit}`;
  return "Sur devis";
}

const digits = (s: string) => s.replace(/[^\d]/g, "");
const waLink = (n: string) => `https://wa.me/${digits(n).length === 8 ? `229${digits(n)}` : digits(n)}`;

/* Icônes en SVG (aucune police externe : page légère et rapide). */
const I = ({ d, size = 18 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const ICONS = {
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z",
  chat: "M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z",
  mail: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm18 2-10 7L2 6",
  pin: "M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  check: "M20 6 9 17l-5-5",
  star: "m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z",
  globe: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z",
  arrow: "M5 12h14M13 5l7 7-7 7",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4",
};
const SOCIALS: [string, string][] = [
  ["instagram", "Instagram"],
  ["facebook", "Facebook"],
  ["tiktok", "TikTok"],
  ["youtube", "YouTube"],
  ["linkedin", "LinkedIn"],
  ["website", "Site web"],
];

const Paras = ({ text }: { text: string }) => (
  <>
    {String(text || "")
      .split(/\n{2,}/)
      .map((p, i) => (
        <p key={i}>{p}</p>
      ))}
  </>
);

export default function SiteView({ data, preview = false }: { data: SiteData; preview?: boolean }) {
  const s = data.settings;
  const p = data.profile;
  const font = FONTS[s.font] || FONTS.moderne;
  const style = {
    "--sv-primary": s.colors.primary,
    "--sv-accent": s.colors.accent,
    "--sv-font": font.body,
    "--sv-font-head": font.head,
  } as CSSProperties;
  const quoteHref = p?.active ? `/demande-devis/prestataire/${p.provider_id}` : null;
  const ct = s.contact;
  const ctaHref = (() => {
    switch (s.hero.cta_target) {
      case "devis":
        return quoteHref || "#contact";
      case "whatsapp":
        return ct.whatsapp ? waLink(ct.whatsapp) : "#contact";
      case "telephone":
        return ct.phone ? `tel:${ct.phone}` : "#contact";
      case "email":
        return ct.email ? `mailto:${ct.email}` : "#contact";
      default:
        return "#contact";
    }
  })();
  const external = /^https?:/.test(ctaHref);
  const gallery = data.media.gallery || [];
  const zones: string[] = s.zones.list || [];
  const socials = SOCIALS.filter(([k]) => s.socials?.[k]);
  const hasContact = Boolean(ct.phone || ct.whatsapp || ct.email || ct.address || ct.hours || socials.length || (ct.show_quote && quoteHref));

  const sections: Record<string, { label: string; render: () => ReactNode } | null> = {
    about: s.about.text ? { label: s.about.title || "À propos", render: () => <Paras text={s.about.text} /> } : null,
    services: data.services.length
      ? {
          label: s.services.title || "Services",
          render: () => (
            <div className="sv-services">
              {data.services.map((sv: any, i: number) => (
                <article key={i} className="sv-service">
                  <h3>{sv.name}</h3>
                  {Array.isArray(sv.included) && sv.included.length ? (
                    <ul className="sv-included">
                      {sv.included.slice(0, 8).map((x: string, j: number) => (
                        <li key={j}>
                          <I d={ICONS.check} size={15} /> {x}
                        </li>
                      ))}
                    </ul>
                  ) : sv.description ? (
                    <p>{sv.description}</p>
                  ) : null}
                  {sv.duration && <p className="sv-muted">Durée : {sv.duration}</p>}
                  <div className="sv-service-foot">
                    {s.services.show_prices && <strong className="sv-price">{priceLabel(sv)}</strong>}
                    {quoteHref && ct.show_quote && (
                      <a className="sv-link" href={`${quoteHref}?offre=${encodeURIComponent(sv.name)}`}>
                        Demander <I d={ICONS.arrow} size={15} />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ),
        }
      : null,
    gallery:
      gallery.length || data.media.video
        ? {
            label: s.gallery.title || "Galerie",
            render: () => (
              <>
                {data.media.video && <video className="sv-video" src={siteMedia(data.media.video)} controls preload="metadata" playsInline />}
                <div className="sv-gallery">
                  {gallery.map((g, i) => (
                    <a key={i} href={siteMedia(g.url)} target="_blank" rel="noopener">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={siteMedia(g.thumb || g.url)} alt={`${s.identity.name} — photo ${i + 1}`} loading="lazy" decoding="async" />
                    </a>
                  ))}
                </div>
              </>
            ),
          }
        : null,
    zones: zones.length
      ? {
          label: s.zones.title || "Zones",
          render: () => (
            <>
              <ul className="sv-chips">
                {zones.map((z) => (
                  <li key={z}>
                    <I d={ICONS.pin} size={14} /> {z}
                  </li>
                ))}
              </ul>
              {p?.travel_possible && <p className="sv-muted">Déplacements possibles en dehors de ces zones.</p>}
            </>
          ),
        }
      : null,
    faq: s.faq.items.length
      ? {
          label: s.faq.title || "FAQ",
          render: () => (
            <div className="sv-faq">
              {s.faq.items.map((f: any, i: number) => (
                <details key={i}>
                  <summary>{f.q}</summary>
                  <Paras text={f.a} />
                </details>
              ))}
            </div>
          ),
        }
      : null,
    contact: hasContact
      ? {
          label: ct.title || "Contact",
          render: () => (
            <div className="sv-contact">
              <ul className="sv-contact-list">
                {ct.phone && (
                  <li>
                    <I d={ICONS.phone} /> <a href={`tel:${ct.phone}`}>{ct.phone}</a>
                  </li>
                )}
                {ct.whatsapp && (
                  <li>
                    <I d={ICONS.chat} />{" "}
                    <a href={waLink(ct.whatsapp)} target="_blank" rel="noopener nofollow">
                      WhatsApp : {ct.whatsapp}
                    </a>
                  </li>
                )}
                {ct.email && (
                  <li>
                    <I d={ICONS.mail} /> <a href={`mailto:${ct.email}`}>{ct.email}</a>
                  </li>
                )}
                {ct.address && (
                  <li>
                    <I d={ICONS.pin} /> <span>{ct.address}</span>
                  </li>
                )}
                {ct.hours && (
                  <li>
                    <I d={ICONS.clock} /> <span>{ct.hours}</span>
                  </li>
                )}
              </ul>
              <div className="sv-contact-side">
                {ct.show_quote && quoteHref && (
                  <a className="sv-btn" href={quoteHref}>
                    Demander un devis sur NOLVA
                  </a>
                )}
                {socials.length > 0 && (
                  <ul className="sv-socials">
                    {socials.map(([k, label]) => (
                      <li key={k}>
                        <a href={s.socials[k]} target="_blank" rel="noopener me">
                          {k === "website" ? <I d={ICONS.globe} size={15} /> : null} {label}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ),
        }
      : null,
  };
  for (const b of s.blocks || []) {
    sections[`block-${b.id}`] = b.title || b.text ? { label: b.title || "", render: () => <Paras text={b.text} /> } : null;
  }

  const shown = (s.sections || []).filter((x: any) => x.visible && sections[x.key]);
  const anchor = (key: string) => (key.startsWith("block-") ? key : { about: "a-propos", services: "services", gallery: "galerie", zones: "zones", faq: "faq", contact: "contact" }[key] || key);
  const badges = [
    p?.is_verified && { icon: ICONS.shield, text: "Vérifié par NOLVA" },
    p && p.rating_count > 0 && { icon: ICONS.star, text: `${p.rating_avg.toFixed(1)} / 5 (${p.rating_count} avis)` },
    s.identity.category && { icon: ICONS.check, text: s.identity.category },
    s.identity.city && { icon: ICONS.pin, text: s.identity.city },
  ].filter(Boolean) as { icon: string; text: string }[];
  const logo = siteMedia(data.media.logo);
  const cover = siteMedia(data.media.cover || gallery[0]?.url);

  return (
    <div className={`sv sv-t-${s.template}${preview ? " sv-preview" : ""}`} style={style}>
      <header className="sv-top">
        <div className="sv-wrap sv-top-inner">
          <a className="sv-brand" href="#accueil">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logo ? <img src={logo} alt={`Logo ${s.identity.name}`} width={40} height={40} /> : <span className="sv-mono">{(s.identity.name || "N").charAt(0)}</span>}
            <span>{s.identity.name}</span>
          </a>
          <nav className="sv-nav" aria-label="Sections du site">
            {shown.slice(0, 5).map((x: any) =>
              sections[x.key]!.label ? (
                <a key={x.key} href={`#${anchor(x.key)}`}>
                  {sections[x.key]!.label}
                </a>
              ) : null
            )}
          </nav>
          {s.hero.cta_label && (
            <a className="sv-btn sv-btn-sm" href={ctaHref} {...(external ? { target: "_blank", rel: "noopener nofollow" } : {})}>
              {s.hero.cta_label}
            </a>
          )}
        </div>
      </header>

      <main>
        <section id="accueil" className={`sv-hero${cover ? " has-cover" : ""}`}>
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="sv-hero-img" src={cover} alt="" fetchPriority="high" />
          )}
          <div className="sv-wrap sv-hero-inner">
            <div className="sv-hero-copy">
              {s.identity.tagline && <p className="sv-kicker">{s.identity.tagline}</p>}
              <h1>{s.hero.title || s.identity.name}</h1>
              {s.hero.subtitle && <p className="sv-lead">{s.hero.subtitle}</p>}
              {badges.length > 0 && (
                <ul className="sv-badges">
                  {badges.map((b) => (
                    <li key={b.text}>
                      <I d={b.icon} size={15} /> {b.text}
                    </li>
                  ))}
                </ul>
              )}
              {s.hero.cta_label && (
                <a className="sv-btn" href={ctaHref} {...(external ? { target: "_blank", rel: "noopener nofollow" } : {})}>
                  {s.hero.cta_label}
                </a>
              )}
            </div>
          </div>
        </section>

        {shown.map((x: any, i: number) => (
          <section key={x.key} id={anchor(x.key)} className={`sv-section sv-s-${x.key.startsWith("block-") ? "block" : x.key}${i % 2 ? " sv-alt" : ""}`}>
            <div className="sv-wrap">
              {sections[x.key]!.label && <h2>{sections[x.key]!.label}</h2>}
              {sections[x.key]!.render()}
            </div>
          </section>
        ))}

        {preview && shown.length === 0 && (
          <section className="sv-section">
            <div className="sv-wrap sv-muted">Ajoutez du contenu (à propos, services, photos…) pour remplir votre site.</div>
          </section>
        )}
      </main>

      <footer className="sv-foot">
        <div className="sv-wrap sv-foot-inner">
          <span>
            © {new Date().getFullYear()} {s.identity.name}
            {s.identity.city ? ` · ${s.identity.city}, Bénin` : ""}
          </span>
          <span className="sv-powered">
            {p?.active && (
              <>
                <a href={`/prestataires/${p.provider_id}`}>Voir la fiche sur NOLVA</a>
                {" · "}
              </>
            )}
            Site créé avec{" "}
            <a href="/home" title="NOLVA — événements, salles et prestataires au Bénin">
              <strong>NOLVA</strong>
            </a>
            , la plateforme de l’événementiel au Bénin
          </span>
        </div>
      </footer>
    </div>
  );
}
