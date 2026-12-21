/**
 * Référencement NOLVA : adresse publique du site, textes par défaut et données
 * structurées schema.org (lues par Google pour les résultats enrichis).
 */
import { absoluteMedia } from "./serverMeta";

/** Adresse publique du site (à définir dans NEXT_PUBLIC_SITE_URL si elle change). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.nolva.org").replace(/\/+$/, "");
export const SITE_NAME = "NOLVA";
export const SITE_TAGLINE = "Événements, salles et prestataires au Bénin";
export const SITE_DESCRIPTION =
  "NOLVA, la plateforme de l’événementiel au Bénin : billetterie d’événements, salles de fête et lieux de réception, prestataires (DJ, traiteurs, photographes, décorateurs) et location de matériel à Cotonou, Abomey-Calavi, Porto-Novo et partout au Bénin.";
export const SITE_KEYWORDS = [
  "NOLVA",
  "événementiel Bénin",
  "événements Cotonou",
  "billetterie Bénin",
  "salle de fête Cotonou",
  "location de salle Bénin",
  "prestataire événementiel",
  "DJ Cotonou",
  "traiteur Cotonou",
  "photographe mariage Bénin",
  "décoration événement",
  "location de matériel événementiel",
  "Abomey-Calavi",
  "Porto-Novo",
];

export const absoluteUrl = (path = "/") => {
  if (/^https?:\/\//i.test(path)) return path;
  const p = path.startsWith("/") ? path : `/${path}`;
  // Le site utilise des adresses terminées par « / » (trailingSlash)
  const [pathname, query] = p.split("?");
  const withSlash = pathname.endsWith("/") ? pathname : `${pathname}/`;
  return `${SITE_URL}${withSlash}${query ? `?${query}` : ""}`;
};

/** Texte brut raccourci proprement (descriptions de 150–160 caractères pour Google). */
export function clip(text: unknown, max = 158) {
  const s = String(text ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).replace(/[\s,.;:–-]+$/, "")}…`;
}

export const uniq = (list: (string | null | undefined | false)[]) =>
  Array.from(new Set(list.filter(Boolean).map((s) => String(s).trim()).filter(Boolean)));

const ORG_ID = `${SITE_URL}/#organisation`;
const ADDRESS_BJ = (city?: string | null, street?: string | null, district?: string | null) =>
  ({
    "@type": "PostalAddress",
    ...(street ? { streetAddress: street } : {}),
    ...(city ? { addressLocality: city } : {}),
    ...(district ? { addressRegion: district } : {}),
    addressCountry: "BJ",
  }) as const;
const geo = (lat?: any, lng?: any) =>
  lat !== null && lat !== undefined && lng !== null && lng !== undefined && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))
    ? { geo: { "@type": "GeoCoordinates", latitude: Number(lat), longitude: Number(lng) } }
    : {};
const images = (...urls: (string | null | undefined)[]) => uniq(urls.map((u) => absoluteMedia(u) || null));

/** NOLVA en tant qu'organisation + moteur de recherche interne (Sitelinks). */
export function siteJsonLd() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": ORG_ID,
      name: SITE_NAME,
      alternateName: ["Nolva", "NOLVA Bénin", "nolva.org"],
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/assets/img/logo/nolva-logo.png`,
      description: SITE_DESCRIPTION,
      areaServed: { "@type": "Country", name: "Bénin" },
      address: ADDRESS_BJ("Cotonou"),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${SITE_URL}/#site`,
      name: SITE_NAME,
      alternateName: "NOLVA — événementiel au Bénin",
      url: `${SITE_URL}/`,
      inLanguage: "fr",
      publisher: { "@id": ORG_ID },
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/recherche/?search={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
  ];
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absoluteUrl(it.path) })),
  };
}

/** Événement : date, lieu, billets (prix, disponibilité) et organisateur. */
export function eventJsonLd(e: any, path: string) {
  const start = e.eventDate || e.event_date;
  const types: any[] = Array.isArray(e.ticket_types) ? e.ticket_types : [];
  const soldOut = Boolean(e.is_sold_out);
  const availability = soldOut ? "https://schema.org/SoldOut" : "https://schema.org/InStock";
  const url = absoluteUrl(path);
  const offers = types.length
    ? types.map((t) => ({
        "@type": "Offer",
        name: t.label,
        price: Number(t.price) || 0,
        priceCurrency: "XOF",
        availability: soldOut || (t.quantity > 0 && t.available <= 0) ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
        url,
        validFrom: e.createdAt || undefined,
      }))
    : [{ "@type": "Offer", price: Number(e.ticketPrice ?? e.ticket_price) || 0, priceCurrency: "XOF", availability, url }];
  const organizerName = [e.organizer?.firstName ?? e.organizer?.first_name, e.organizer?.lastName ?? e.organizer?.last_name].filter(Boolean).join(" ");
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.title,
    description: clip(e.description || `${e.title} — ${[e.location, e.city].filter(Boolean).join(", ")}`, 500),
    startDate: start,
    eventStatus: e.status === "cancelled" ? "https://schema.org/EventCancelled" : "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    image: images(e.image),
    url,
    inLanguage: "fr",
    location: {
      "@type": "Place",
      name: e.location || e.city || "Bénin",
      address: ADDRESS_BJ(e.city, e.location),
      ...geo(e.latitude, e.longitude),
    },
    offers,
    organizer: organizerName ? { "@type": "Person", name: organizerName } : { "@id": ORG_ID },
    isAccessibleForFree: offers.every((o) => !o.price) || undefined,
  };
}

/** Fourchette de prix lisible pour schema.org (« 50000-150000 XOF »). */
export function priceRange(offers: any[]) {
  const values = offers.flatMap((o) => [o.priceMin ?? o.price_min, o.priceMax ?? o.price_max]).map(Number).filter((n) => Number.isFinite(n) && n > 0);
  if (!values.length) return undefined;
  const min = Math.min(...values);
  const max = Math.max(...values);
  return min === max ? `${min} XOF` : `${min}-${max} XOF`;
}

/** Prestataire : entreprise locale avec ses services et tarifs. */
export function providerJsonLd(p: any, path: string, typeLabel?: string | null) {
  const offers: any[] = Array.isArray(p.offers) ? p.offers : [];
  const photos: any[] = Array.isArray(p.photos) ? p.photos : [];
  const zones: string[] = Array.isArray(p.zones) ? p.zones : [];
  const rating = Number(p.ratingAvg ?? p.rating_avg);
  const count = Number(p.ratingCount ?? p.rating_count);
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${absoluteUrl(path)}#prestataire`,
    name: p.businessName ?? p.business_name,
    description: clip(p.description || [typeLabel, p.specialty, p.city].filter(Boolean).join(" · "), 500),
    url: absoluteUrl(path),
    image: images(p.profilePhoto ?? p.profile_photo, p.logo, ...photos.slice(0, 5).map((x) => x.url)),
    logo: absoluteMedia(p.logo) || undefined,
    address: ADDRESS_BJ(p.city),
    areaServed: uniq([p.city, ...zones]).map((name) => ({ "@type": "City", name })),
    knowsAbout: uniq([typeLabel, p.specialty, ...(Array.isArray(p.eventTypes ?? p.event_types) ? (p.eventTypes ?? p.event_types) : [])]),
    priceRange: priceRange(offers),
    sameAs: uniq([p.instagram, p.facebook, p.tiktok].map((s) => (s && /^https?:/i.test(s) ? s : null))),
    ...(rating > 0 && count > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: rating, reviewCount: count, bestRating: 5 } } : {}),
    ...(offers.length
      ? {
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: "Services et tarifs",
            itemListElement: offers.map((o) => offerJsonLd(o)),
          },
        }
      : {}),
    isPartOf: { "@id": `${SITE_URL}/#site` },
  };
}

/** Un service avec son prix (fixe ou fourchette) en francs CFA. */
export function offerJsonLd(o: any) {
  const min = Number(o.priceMin ?? o.price_min);
  const max = Number(o.priceMax ?? o.price_max);
  const hasMin = Number.isFinite(min) && min > 0;
  const hasMax = Number.isFinite(max) && max > 0;
  const included = Array.isArray(o.included) ? o.included.join(", ") : o.description;
  return {
    "@type": "Offer",
    itemOffered: { "@type": "Service", name: o.name, ...(included ? { description: clip(included, 300) } : {}) },
    priceCurrency: "XOF",
    ...(hasMin && hasMax && min !== max
      ? { priceSpecification: { "@type": "PriceSpecification", minPrice: min, maxPrice: max, priceCurrency: "XOF" } }
      : hasMin || hasMax
        ? { price: hasMin ? min : max }
        : {}),
  };
}

/** Salle ou lieu de réception. */
export function placeJsonLd(opts: {
  name: string;
  path: string;
  description?: string;
  image?: (string | null | undefined)[];
  city?: string | null;
  district?: string | null;
  address?: string | null;
  lat?: any;
  lng?: any;
  capacity?: number | null;
  phone?: string | null;
  type?: string;
  containedIn?: { name: string; path: string } | null;
}) {
  return {
    "@context": "https://schema.org",
    "@type": opts.type || "EventVenue",
    name: opts.name,
    url: absoluteUrl(opts.path),
    description: opts.description ? clip(opts.description, 500) : undefined,
    image: images(...(opts.image || [])),
    address: ADDRESS_BJ(opts.city, opts.address, opts.district),
    ...geo(opts.lat, opts.lng),
    ...(opts.capacity ? { maximumAttendeeCapacity: Number(opts.capacity) } : {}),
    ...(opts.phone ? { telephone: opts.phone } : {}),
    ...(opts.containedIn ? { containedInPlace: { "@type": "Place", name: opts.containedIn.name, url: absoluteUrl(opts.containedIn.path) } } : {}),
  };
}

/** Métadonnées Next communes : URL canonique, Open Graph et Twitter avec le nom NOLVA. */
export function pageMeta(opts: {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  keywords?: (string | null | undefined)[];
  type?: "website" | "profile" | "article";
  noindex?: boolean;
}) {
  const url = absoluteUrl(opts.path);
  const image = absoluteMedia(opts.image) || `${SITE_URL}/assets/img/logo/nolva-logo.png`;
  const description = clip(opts.description);
  return {
    title: opts.title,
    description,
    keywords: uniq([...(opts.keywords || []), "NOLVA", "Bénin"]),
    alternates: { canonical: url },
    openGraph: {
      title: opts.title,
      description,
      url,
      siteName: SITE_NAME,
      locale: "fr_BJ",
      type: opts.type || "website",
      images: [{ url: image }],
    },
    twitter: { card: opts.image ? "summary_large_image" : "summary", title: opts.title, description, images: [image] },
    ...(opts.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
