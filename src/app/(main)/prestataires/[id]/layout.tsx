import type { Metadata } from "next";
import type { ReactNode } from "react";
import { fetchForMeta } from "@/lib/serverMeta";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbJsonLd, pageMeta, providerJsonLd, uniq } from "@/lib/seo";

type Params = { params: Promise<{ id: string }> };

async function load(id: string) {
  const [p, types] = await Promise.all([fetchForMeta(`/providers/${encodeURIComponent(id)}`), fetchForMeta(`/catalog/provider-types`)]);
  const typeLabel = Array.isArray(types) ? types.find((t: any) => t.slug === p?.type)?.label || null : null;
  return { p, typeLabel };
}

/** Fiche prestataire : titre « Nom — Métier à Ville », aperçu de partage et URL canonique. */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const { p, typeLabel } = await load(id);
  if (!p?.businessName) return { title: "Prestataire | NOLVA", robots: { index: false, follow: true } };
  const metier = typeLabel || p.specialty || "Prestataire événementiel";
  const title = `${p.businessName} — ${metier}${p.city ? ` à ${p.city}` : ""} | NOLVA`;
  const offers: any[] = p.offers || [];
  const description =
    p.description ||
    `${p.businessName}, ${metier.toLowerCase()}${p.city ? ` à ${p.city}` : " au Bénin"}. ${offers.length ? `${offers.length} service(s) et tarifs, ` : ""}photos et demande de devis sur NOLVA.`;
  return pageMeta({
    title,
    description,
    path: `/prestataires/${p.id}`,
    image: p.profilePhoto || p.logo || p.photos?.[0]?.url,
    type: "profile",
    keywords: uniq([p.businessName, metier, p.specialty, p.city && `${metier} ${p.city}`, ...(p.zones || []), ...(p.eventTypes || [])]),
  });
}

export default async function Layout({ children, params }: { children: ReactNode } & Params) {
  const { id } = await params;
  const { p, typeLabel } = await load(id);
  return (
    <>
      {p?.businessName && (
        <JsonLd
          data={[
            providerJsonLd(p, `/prestataires/${p.id}`, typeLabel),
            breadcrumbJsonLd([
              { name: "Accueil", path: "/home" },
              { name: "Prestataires", path: "/prestataires" },
              { name: p.businessName, path: `/prestataires/${p.id}` },
            ]),
          ]}
        />
      )}
      {children}
    </>
  );
}
