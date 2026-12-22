import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import SiteView, { siteMedia, type SiteData } from "@/components/site/SiteView";
import SiteViewPing from "@/components/site/SiteViewPing";
import JsonLd from "@/components/seo/JsonLd";
import { getServerApiUrl } from "@/lib/apiConfig";
import { absoluteUrl, breadcrumbJsonLd, clip, offerJsonLd, pageMeta, SITE_URL, uniq } from "@/lib/seo";

type Params = { params: Promise<{ slug: string }> };

type Loaded = (SiteData & { redirect?: string }) | { unpublished: true } | null;

class SiteUnavailableError extends Error {}

/**
 * Site publié, mis en cache une minute (les modifications apparaissent vite).
 * Seule une vraie réponse 404 de l'API donne « page introuvable ». Une API lente
 * ou en erreur ne doit jamais produire un 404 : il serait mis en cache et un site
 * bien en ligne apparaîtrait introuvable. On réessaie, puis on lève une erreur ;
 * Next continue alors de servir la dernière version en cache, s'il y en a une.
 * `cache` évite d'interroger l'API deux fois (métadonnées + page).
 */
const load = cache(async (slug: string): Promise<Loaded> => {
  const url = `${getServerApiUrl()}/sites/${encodeURIComponent(slug)}?no_view=1&soft=1`;
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        next: { revalidate: 60, tags: [`site-${slug}`] },
        signal: AbortSignal.timeout(attempt === 0 ? 12000 : 20000),
      });
      if (res.ok) {
        let body = await res.json();
        // « Absent » peut venir du cache alors que le site vient d'être publié :
        // on revérifie en direct (réponse légère) pour qu'il apparaisse aussitôt.
        if (body?.missing) {
          const fresh = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(12000) }).catch(() => null);
          if (fresh?.ok) body = await fresh.json();
        }
        if (body?.missing === "unpublished") return { unpublished: true };
        if (body?.missing) return null;
        return body;
      }
      if (res.status === 404) return null;
      lastError = new Error(`API ${res.status}`);
    } catch (err) {
      lastError = err;
    }
  }
  console.error(`[site/${slug}] API indisponible :`, lastError);
  throw new SiteUnavailableError("Site momentanément indisponible");
});

const isSite = (d: Loaded): d is SiteData & { redirect?: string } => Boolean(d && !("unpublished" in d));

const seoTitle = (d: SiteData) => {
  const s = d.settings;
  if (s.seo.title) return s.seo.title;
  const what = [s.identity.category, s.identity.city && `à ${s.identity.city}`].filter(Boolean).join(" ");
  return `${s.identity.name}${what ? ` — ${what}` : ""}`;
};
const seoDescription = (d: SiteData) => {
  const s = d.settings;
  if (s.seo.description) return s.seo.description;
  const services = d.services.slice(0, 3).map((x: any) => x.name).join(", ");
  return (
    clip(s.about.text, 120) ||
    [s.hero.subtitle, services && `Services : ${services}.`, "Contact et devis sur NOLVA."].filter(Boolean).join(" ")
  );
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  let d: Loaded;
  try {
    d = await load(slug);
  } catch {
    return { title: "Site momentanément indisponible | NOLVA", robots: { index: false, follow: false } };
  }
  if (!isSite(d) || d.redirect) {
    const title = d && "unpublished" in d ? "Site pas encore publié | NOLVA" : "Site introuvable | NOLVA";
    return { title, robots: { index: false, follow: false } };
  }
  const s = d.settings;
  const image = d.media.cover || d.media.gallery[0]?.url || d.media.logo;
  const meta = pageMeta({
    // « | NOLVA » : le nom de la plateforme apparaît dans les résultats de recherche
    title: `${seoTitle(d)} | NOLVA`,
    description: seoDescription(d),
    path: `/site/${d.site.slug}`,
    image: image && !image.startsWith("data:") ? image : null,
    type: d.site.kind === "provider" ? "website" : "profile",
    keywords: uniq([
      s.identity.name,
      s.identity.category,
      s.identity.city && s.identity.category && `${s.identity.category} ${s.identity.city}`,
      ...s.seo.keywords,
      ...(s.zones.list || []),
      ...(d.profile?.event_types || []),
    ]),
  });
  const logo = d.media.logo && !d.media.logo.startsWith("data:") ? siteMedia(d.media.logo) : null;
  return {
    ...meta,
    ...(logo ? { icons: { icon: logo, apple: logo } } : {}),
    other: { "theme-color": s.colors.primary },
  };
}

function jsonLd(d: SiteData) {
  const s = d.settings;
  const path = `/site/${d.site.slug}`;
  const url = absoluteUrl(path);
  const imgs = uniq([d.media.cover, d.media.logo, ...d.media.gallery.slice(0, 6).map((g) => g.url)].map((u) => (u && !u.startsWith("data:") ? siteMedia(u) : null)));
  const sameAs = uniq(Object.values(s.socials || {}) as string[]);
  const business = d.site.kind === "provider" || d.services.length > 0;
  const prices = d.services.flatMap((x: any) => [x.price_min, x.price_max]).map(Number).filter((n: number) => n > 0);
  const main: any = {
    "@context": "https://schema.org",
    "@type": business ? "LocalBusiness" : "Person",
    "@id": `${url}#entite`,
    name: s.identity.name,
    url,
    description: clip(s.about.text || s.hero.subtitle, 500) || undefined,
    image: imgs,
    sameAs,
    ...(business
      ? {
          address: { "@type": "PostalAddress", ...(s.contact.address ? { streetAddress: s.contact.address } : {}), ...(s.identity.city ? { addressLocality: s.identity.city } : {}), addressCountry: "BJ" },
          areaServed: uniq([s.identity.city, ...(s.zones.list || [])]).map((name) => ({ "@type": "City", name })),
          ...(s.contact.phone ? { telephone: s.contact.phone } : {}),
          ...(s.contact.email ? { email: s.contact.email } : {}),
          ...(prices.length ? { priceRange: Math.min(...prices) === Math.max(...prices) ? `${prices[0]} XOF` : `${Math.min(...prices)}-${Math.max(...prices)} XOF` } : {}),
          ...(d.profile && d.profile.rating_count > 0
            ? { aggregateRating: { "@type": "AggregateRating", ratingValue: d.profile.rating_avg, reviewCount: d.profile.rating_count, bestRating: 5 } }
            : {}),
          ...(d.services.length
            ? { hasOfferCatalog: { "@type": "OfferCatalog", name: s.services.title || "Services", itemListElement: d.services.map((x: any) => offerJsonLd(x)) } }
            : {}),
          knowsAbout: uniq([s.identity.category, d.profile?.specialty, ...(d.profile?.event_types || [])]),
        }
      : { ...(s.identity.category ? { jobTitle: s.identity.category } : {}), ...(s.identity.city ? { homeLocation: { "@type": "Place", name: s.identity.city } } : {}) }),
    ...(d.profile?.active ? { mainEntityOfPage: absoluteUrl(`/prestataires/${d.profile.provider_id}`) } : {}),
  };
  const out: any[] = [
    main,
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      url,
      name: seoTitle(d),
      inLanguage: "fr",
      about: { "@id": `${url}#entite` },
      isPartOf: { "@type": "WebSite", name: "NOLVA", url: `${SITE_URL}/` },
      publisher: { "@type": "Organization", name: "NOLVA", url: `${SITE_URL}/` },
    },
    breadcrumbJsonLd([
      { name: "NOLVA", path: "/home" },
      ...(d.profile?.active ? [{ name: "Prestataires", path: "/prestataires" }] : []),
      { name: s.identity.name, path },
    ]),
  ];
  const faqVisible = (s.sections || []).some((x: any) => x.key === "faq" && x.visible);
  if (faqVisible && s.faq.items.length) {
    out.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: s.faq.items.map((f: any) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    });
  }
  return out;
}

export default async function SitePage({ params }: Params) {
  const { slug } = await params;
  const d = await load(slug);
  if (d && "unpublished" in d) return <Unpublished />;
  if (!isSite(d)) notFound();
  if (d.redirect) permanentRedirect(`/site/${d.redirect}`);
  return (
    <>
      <JsonLd data={jsonLd(d)} />
      <SiteView data={d} />
      <SiteViewPing slug={d.site.slug} />
    </>
  );
}

/** Le site existe mais son propriétaire ne l'a pas (encore) mis en ligne. */
function Unpublished() {
  return (
    <main style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: "48px 20px", textAlign: "center" }}>
      <div style={{ maxWidth: 480 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: "#27143f", marginBottom: 12 }}>Ce site n’est pas encore en ligne</h1>
        <p style={{ color: "#5d5866", lineHeight: 1.6, marginBottom: 24 }}>
          Son propriétaire le prépare encore sur NOLVA. Revenez un peu plus tard. Si c’est votre site, ouvrez l’éditeur et
          cliquez sur « Publier ».
        </p>
        <Link href="/mon-site" className="nv-btn nv-btn-violet" style={{ marginRight: 8 }}>
          Ouvrir mon éditeur
        </Link>
        <Link href="/prestataires" className="nv-btn nv-btn-outline">
          Voir les prestataires
        </Link>
      </div>
    </main>
  );
}
