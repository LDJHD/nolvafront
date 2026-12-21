import AgencyShowcase from "@/components/nv/rental/AgencyShowcase";
import JsonLd from "@/components/seo/JsonLd";
import { fetchForMeta } from "@/lib/serverMeta";
import { absoluteUrl, breadcrumbJsonLd, pageMeta, uniq } from "@/lib/seo";
import { absoluteMedia } from "@/lib/serverMeta";

const load = (slug) => fetchForMeta(`/rental/agencies/${encodeURIComponent(slug)}`);

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const data = await load(slug);
  const a = data?.agency;
  if (!a) return { title: "Location de matériel | NOLVA", robots: { index: false, follow: true } };
  const title = `${a.name} — location de matériel événementiel${a.city ? ` à ${a.city}` : ""} | NOLVA`;
  const description = a.short_description || a.description || `Catalogue, tarifs et demande de devis auprès de ${a.name} sur NOLVA.`;
  return pageMeta({
    title,
    description,
    path: `/prestataires/location/${a.slug || slug}`,
    image: a.cover?.url || a.logo?.url,
    keywords: uniq([a.name, a.city && `location de matériel ${a.city}`, "location chaises", "location chapiteau", "sonorisation", ...(a.specialties || [])]),
  });
}

export default async function Page({ params }) {
  const { slug } = await params;
  const data = await load(slug);
  const a = data?.agency;
  const path = `/prestataires/location/${a?.slug || slug}`;
  return (
    <>
      {a && (
        <JsonLd
          data={[
            {
              "@context": "https://schema.org",
              "@type": "LocalBusiness",
              name: a.name,
              url: absoluteUrl(path),
              description: a.short_description || a.description,
              image: [absoluteMedia(a.cover?.url), absoluteMedia(a.logo?.url)].filter(Boolean),
              address: { "@type": "PostalAddress", addressLocality: a.city || undefined, addressCountry: "BJ" },
              areaServed: (a.delivery_zones || []).map((name) => ({ "@type": "City", name })),
              knowsAbout: a.specialties || undefined,
            },
            breadcrumbJsonLd([
              { name: "Accueil", path: "/home" },
              { name: "Location de matériel", path: "/prestataires/location" },
              { name: a.name, path },
            ]),
          ]}
        />
      )}
      <AgencyShowcase slug={slug} />
    </>
  );
}
