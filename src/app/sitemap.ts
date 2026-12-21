import type { MetadataRoute } from "next";
import { getServerApiUrl } from "@/lib/apiConfig";
import { absoluteUrl } from "@/lib/seo";

/**
 * Plan du site (/sitemap.xml) généré à partir des contenus publics de NOLVA :
 * prestataires, événements, salles, établissements, agences de location,
 * articles et sites vitrines. Mis à jour toutes les heures.
 */
export const revalidate = 3600;

type Entry = MetadataRoute.Sitemap[number];

const date = (v: any) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : undefined;
};

async function publicContent(): Promise<any | null> {
  try {
    const res = await fetch(`${getServerApiUrl()}/seo/sitemap`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(15000) });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const pages: Entry[] = [
    { url: absoluteUrl("/home"), changeFrequency: "daily", priority: 1, lastModified: now },
    { url: absoluteUrl("/evenements"), changeFrequency: "daily", priority: 0.9, lastModified: now },
    { url: absoluteUrl("/salles"), changeFrequency: "daily", priority: 0.9, lastModified: now },
    { url: absoluteUrl("/prestataires"), changeFrequency: "daily", priority: 0.9, lastModified: now },
    { url: absoluteUrl("/prestataires/location"), changeFrequency: "weekly", priority: 0.8, lastModified: now },
    { url: absoluteUrl("/politique-nolva"), changeFrequency: "monthly", priority: 0.4 },
    { url: absoluteUrl("/faq"), changeFrequency: "monthly", priority: 0.4 },
    { url: absoluteUrl("/contact-us"), changeFrequency: "yearly", priority: 0.3 },
    { url: absoluteUrl("/confidentialite"), changeFrequency: "yearly", priority: 0.2 },
    { url: absoluteUrl("/terms-condition"), changeFrequency: "yearly", priority: 0.2 },
  ];

  const data = await publicContent();
  if (!data) return pages;

  const upcoming = (d: any) => {
    const t = date(d);
    return t && t.getTime() >= now.getTime();
  };

  return [
    ...pages,
    ...(data.events || []).map((e: any) => ({
      url: absoluteUrl(`/evenements/${e.id}`),
      lastModified: date(e.updated_at),
      changeFrequency: upcoming(e.event_date) ? "daily" : "monthly",
      priority: upcoming(e.event_date) ? 0.9 : 0.4,
    })),
    ...(data.providers || []).map((p: any) => ({ url: absoluteUrl(`/prestataires/${p.id}`), lastModified: date(p.updated_at), changeFrequency: "weekly", priority: 0.8 })),
    ...(data.sites || []).map((s: any) => ({ url: absoluteUrl(`/site/${s.slug}`), lastModified: date(s.updated_at), changeFrequency: "weekly", priority: 0.8 })),
    ...(data.venues || []).map((v: any) => ({ url: absoluteUrl(`/etablissements/${v.slug}`), lastModified: date(v.updated_at), changeFrequency: "weekly", priority: 0.8 })),
    ...(data.spaces || []).map((s: any) => ({ url: absoluteUrl(`/salles/${s.slug}`), lastModified: date(s.updated_at), changeFrequency: "weekly", priority: 0.8 })),
    ...(data.agencies || []).map((a: any) => ({ url: absoluteUrl(`/prestataires/location/${a.slug}`), lastModified: date(a.updated_at), changeFrequency: "weekly", priority: 0.7 })),
    ...(data.products || []).map((p: any) => ({
      url: absoluteUrl(`/prestataires/location/${p.agency_slug}/article/${p.id}`),
      lastModified: date(p.updated_at),
      changeFrequency: "weekly",
      priority: 0.5,
    })),
  ] as MetadataRoute.Sitemap;
}
