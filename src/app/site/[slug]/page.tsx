import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import SiteView, { siteMedia, type SiteData } from "@/components/site/SiteView";
import SiteViewPing from "@/components/site/SiteViewPing";
import JsonLd from "@/components/seo/JsonLd";
import { getServerApiUrl } from "@/lib/apiConfig";
import { absoluteUrl, breadcrumbJsonLd, clip, offerJsonLd, pageMeta, SITE_URL, uniq } from "@/lib/seo";

type Params = { params: Promise<{ slug: string }> };

/** Site publié, mis en cache une minute (les modifications apparaissent vite). */
async function load(slug: string): Promise<(SiteData & { redirect?: string }) | null> {
  try {
    const res = await fetch(`${getServerApiUrl()}/sites/${encodeURIComponent(slug)}?no_view=1`, {
      next: { revalidate: 60, tags: [`site-${slug}`] },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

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
  const d = await load(slug);
  if (!d || d.redirect) return { title: "Site introuvable | NOLVA", robots: { index: false, follow: false } };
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
  if (d?.redirect) permanentRedirect(`/site/${d.redirect}`);
  if (!d) notFound();
  return (
    <>
      <JsonLd data={jsonLd(d)} />
      <SiteView data={d} />
      <SiteViewPing slug={d.site.slug} />
    </>
  );
}
