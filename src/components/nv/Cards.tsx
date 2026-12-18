"use client";

import Link from "next/link";
import { toBackendAssetUrl } from "@/lib/apiConfig";
import { getProviderTypeLabel } from "@/lib/providerUtils";
import { lowestOfferPrice, toBooleanFlag } from "@/lib/providerDisplay";
import { fcfa, mediaSrc } from "@/lib/marketplace";

/** Image d'un ancien contenu (data URL, URL absolue ou chemin du backend). */
export function assetSrc(path?: string | null) {
  if (!path) return "";
  if (/^(data:|https?:|blob:)/i.test(path)) return path;
  return toBackendAssetUrl(path);
}

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** Lit la date d'un événement telle que saisie (heure du Bénin, sans conversion). */
export function eventDateParts(value?: string | null) {
  if (!value) return null;
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m;
  return {
    year: Number(y),
    month: Number(mo),
    day: Number(d),
    monthShort: MONTHS[Number(mo) - 1] || "",
    time: h ? `${h}h${mi}` : "",
    iso: `${y}-${mo}-${d}`,
  };
}

export function eventDateLabel(value?: string | null) {
  const p = eventDateParts(value);
  if (!p) return "Date à confirmer";
  const date = new Date(Date.UTC(p.year, p.month - 1, p.day, 12));
  const txt = date.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });
  return p.time && p.time !== "00h00" ? `${txt} · ${p.time}` : txt;
}

/** Mode d'accès et tarif de départ d'un événement. */
export function eventAccess(event: any): { mode: "external" | "free" | "nolva"; label: string; minPrice: number } {
  const referenced = toBooleanFlag(event.referenced) || Boolean(event.isReferenced ?? event.is_referenced);
  if (referenced) return { mode: "external", label: "Billetterie externe", minPrice: 0 };
  const types: any[] = event.ticketTypes || event.ticket_types || [];
  const prices = types.map((t) => Number(t.price || 0)).filter((p) => p > 0);
  const base = Number(event.ticketPrice ?? event.ticket_price ?? 0);
  if (base > 0) prices.push(base);
  if (!prices.length) return { mode: "free", label: "Gratuit", minPrice: 0 };
  const min = Math.min(...prices);
  return { mode: "nolva", label: `Dès ${min.toLocaleString("fr-FR")} FCFA`, minPrice: min };
}

/* ─── Carte Événement : affiche 16:10, pastille date, titre 2 lignes, lieu, tarif ─── */
export function NvEventCard({ event }: { event: any }) {
  const dateRaw = event.eventDate || event.event_date;
  const p = eventDateParts(dateRaw);
  const img = assetSrc(event.image || event.cover_image);
  const access = eventAccess(event);
  const place = [event.location, event.city].filter(Boolean).join(", ") || "Lieu à confirmer";
  const href = `/evenements/${event.id}`;
  return (
    <article className="nv-card">
      <Link href={href} className="nv-event-poster" aria-label={event.title} tabIndex={-1}>
        {img ? (
          <>
            <img className="nv-poster-bg" src={img} alt="" aria-hidden="true" loading="lazy" />
            <img className="nv-poster" src={img} alt={`Affiche : ${event.title}`} loading="lazy" />
          </>
        ) : (
          <span className="nv-placeholder" aria-hidden="true">
            <i className="fi fi-rr-calendar-star" />
          </span>
        )}
        {p && (
          <span className="nv-date-pill">
            <span className="d">{p.day}</span>
            <span className="m">{p.monthShort}</span>
          </span>
        )}
      </Link>
      <div className="nv-card-body">
        <h3 className="nv-card-title">
          <Link href={href} style={{ color: "inherit" }}>
            {event.title}
          </Link>
        </h3>
        <p className="nv-card-meta">{eventDateLabel(dateRaw)}</p>
        <p className="nv-card-meta">
          <i className="fi fi-rr-marker" aria-hidden="true" /> {place}
        </p>
        <p className="nv-card-price">{access.label}</p>
        <div className="nv-card-actions">
          <Link href={href} className="nv-btn nv-btn-violet nv-btn-sm">
            Découvrir
          </Link>
        </div>
      </div>
    </article>
  );
}

/* ─── Carte Salle : photo 16:9 bord à bord, nom, ville/quartier · capacité, prix ─── */
export function spacePriceLabel(price: any) {
  if (!price) return "Sur devis";
  if (price.is_quote || price.amount === null || price.amount === undefined) return "Sur devis";
  return `Dès ${fcfa(price.amount)}${price.unit ? ` ${String(price.unit).toLowerCase()}` : ""}`;
}

export function NvSpaceCard({ space, date }: { space: any; date?: string }) {
  const img = mediaSrc(space.cover?.thumb_url || space.cover?.url);
  const href = `/salles/${space.slug}${date ? `?date=${date}` : ""}`;
  const where = [space.district, space.city].filter(Boolean).join(", ");
  const price = space.price_from;
  return (
    <article className="nv-card">
      <Link href={href} className="nv-space-photo" tabIndex={-1} aria-label={space.name}>
        {img ? (
          <img src={img} alt={`Photo de ${space.name}`} loading="lazy" />
        ) : (
          <span className="nv-placeholder" aria-hidden="true">
            <span>Photo à venir</span>
          </span>
        )}
        <span className="nv-photo-badges">
          {space.venue?.is_verified && <span className="nv-badge nv-badge-gold">Vérifié</span>}
          {price?.has_promotion && <span className="nv-badge nv-badge-violet">Promotion</span>}
          {space.has_video && <span className="nv-badge">Vidéo</span>}
        </span>
      </Link>
      <div className="nv-card-body">
        <h3 className="nv-card-title">
          <Link href={href} style={{ color: "inherit" }}>
            {space.name}
          </Link>
        </h3>
        <p className="nv-card-meta">
          {space.venue?.name ? `${space.venue.name} · ` : ""}
          {space.space_type_label}
        </p>
        <p className="nv-card-meta">
          <i className="fi fi-rr-marker" aria-hidden="true" /> {where || "Adresse à préciser"}
          {space.capacity_max ? ` · ${space.capacity_max} invités max.` : ""}
        </p>
        <p className="nv-card-price">
          {price?.old_amount ? <s>{fcfa(price.old_amount)}</s> : null}
          {spacePriceLabel(price)}
        </p>
        <p className="nv-avail">
          <i className="fi fi-rr-calendar" aria-hidden="true" /> {space.availability_label || "Disponibilité à confirmer"}
        </p>
        <div className="nv-card-actions">
          <Link href={href} className="nv-btn nv-btn-violet nv-btn-sm">
            Voir la salle
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Ancien profil de lieu (prestataire de type « ESPACE/Salle des fêtes ») sous son libellé réel. */
export function NvLegacyVenueCard({ provider }: { provider: any }) {
  const name = provider.businessName || provider.business_name || "Lieu";
  const photos: any[] = provider.photos || [];
  const img = assetSrc(photos[0]?.url || photos[0]?.path || provider.profilePhoto || provider.profile_photo || provider.logo);
  const price = lowestOfferPrice(provider.offers || []);
  const href = `/prestataires/${provider.id}`;
  return (
    <article className="nv-card">
      <Link href={href} className="nv-space-photo" tabIndex={-1} aria-label={name}>
        {img ? (
          <img src={img} alt={`Photo de ${name}`} loading="lazy" />
        ) : (
          <span className="nv-placeholder" aria-hidden="true">
            <span>Photo à venir</span>
          </span>
        )}
        {toBooleanFlag(provider.isVerified ?? provider.is_verified) && (
          <span className="nv-photo-badges">
            <span className="nv-badge nv-badge-gold">Vérifié</span>
          </span>
        )}
      </Link>
      <div className="nv-card-body">
        <h3 className="nv-card-title">
          <Link href={href} style={{ color: "inherit" }}>
            {name}
          </Link>
        </h3>
        <p className="nv-card-meta">{getProviderTypeLabel(provider)}</p>
        <p className="nv-card-meta">
          <i className="fi fi-rr-marker" aria-hidden="true" /> {cap(provider.city) || "Ville à préciser"}
        </p>
        <p className="nv-card-price">{price > 0 ? `Dès ${fcfa(price)}` : "Sur devis"}</p>
        <p className="nv-avail">
          <i className="fi fi-rr-calendar" aria-hidden="true" /> Disponibilité à confirmer
        </p>
        <div className="nv-card-actions">
          <Link href={href} className="nv-btn nv-btn-violet nv-btn-sm">
            Voir le profil
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Zones d'intervention : tableau, texte JSON ou liste séparée par des virgules. */
export function zoneList(raw: any): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  const txt = String(raw).trim();
  if (txt.startsWith("[")) {
    try {
      const arr = JSON.parse(txt);
      if (Array.isArray(arr)) return arr.map(String).filter(Boolean);
    } catch {}
  }
  return txt.split(",").map((z) => z.trim()).filter(Boolean);
}

function cap(s?: string | null) {
  if (!s) return "";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ─── Carte Prestataire horizontale : médaillon 56 px, nom, métier, ville, badge, prix ─── */
export function NvProviderCard({ provider, typeCatalog }: { provider: any; typeCatalog?: { slug: string; label: string }[] }) {
  const name =
    provider.businessName ||
    provider.business_name ||
    [provider.user?.firstName, provider.user?.lastName].filter(Boolean).join(" ") ||
    "Prestataire";
  const verified = toBooleanFlag(provider.isVerified ?? provider.is_verified);
  const photo = assetSrc(provider.profilePhoto || provider.profile_photo || provider.logo || provider.user?.avatar);
  const photos: any[] = provider.photos || [];
  const realisation = assetSrc(photos[0]?.url || photos[0]?.path);
  const price = lowestOfferPrice(provider.offers || []);
  const zones = zoneList(provider.zones)
    .filter((z) => z.toLowerCase() !== String(provider.city || "").toLowerCase())
    .slice(0, 3)
    .join(", ");
  const href = `/prestataires/${provider.id}`;
  return (
    <article className="nv-pro-card">
      <div className="nv-pro-avatar" aria-hidden={!photo}>
        {photo ? <img src={photo} alt={`Portrait de ${name}`} loading="lazy" /> : name.charAt(0).toUpperCase()}
      </div>
      <div className="nv-pro-info">
        <h3>
          <Link href={href} style={{ color: "inherit" }}>
            {name}
          </Link>
        </h3>
        <p>{getProviderTypeLabel(provider, typeCatalog)}</p>
        <p>
          <i className="fi fi-rr-marker" aria-hidden="true" /> {cap(provider.city) || "Ville à préciser"}
          {zones ? ` · ${zones}` : ""}
        </p>
        <p style={{ marginTop: 6, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span className={`nv-badge ${verified ? "nv-badge-success" : "nv-badge-muted"}`}>
            {verified ? "Vérifié" : "Non vérifié"}
          </span>
          <strong style={{ color: "var(--nv-violet)", fontSize: 13 }}>{price > 0 ? `Dès ${fcfa(price)}` : "Sur devis"}</strong>
        </p>
      </div>
      {realisation && (
        <div className="nv-pro-realisation">
          <img src={realisation} alt={`Réalisation de ${name}`} loading="lazy" />
        </div>
      )}
      <div className="nv-pro-side">
        <Link href={href} className="nv-btn nv-btn-violet nv-btn-sm">
          Voir le profil
        </Link>
      </div>
    </article>
  );
}
