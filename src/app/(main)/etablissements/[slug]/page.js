import VenueShowcase from "@/components/nv/VenueShowcase";
import JsonLd from "@/components/seo/JsonLd";
import { fetchForMeta } from "@/lib/serverMeta";
import { breadcrumbJsonLd, pageMeta, placeJsonLd, uniq } from "@/lib/seo";

const load = (slug) => fetchForMeta(`/venues/${encodeURIComponent(slug)}`);

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const data = await load(slug);
  const v = data?.venue;
  if (!v) return { title: "Établissement | NOLVA", robots: { index: false, follow: true } };
  const kind = v.category || "Lieu de réception";
  const title = `${v.name} — ${kind}${v.city ? ` à ${v.city}` : ""} | NOLVA`;
  const description = v.short_description || v.description || `${kind}${v.city ? ` à ${v.city}` : ""} : salles, formules et contact sur NOLVA.`;
  return pageMeta({
    title,
    description,
    path: `/etablissements/${v.slug || slug}`,
    image: v.cover?.url || v.logo?.url,
    keywords: uniq([v.name, kind, v.city && `salle de fête ${v.city}`, v.city && `lieu de réception ${v.city}`, ...(v.event_types || [])]),
  });
}

export default async function Page({ params }) {
  const { slug } = await params;
  const data = await load(slug);
  const v = data?.venue;
  const path = `/etablissements/${v?.slug || slug}`;
  return (
    <>
      {v && (
        <JsonLd
          data={[
            placeJsonLd({
              name: v.name,
              path,
              description: v.short_description || v.description,
              image: [v.cover?.url, v.logo?.url],
              city: v.city,
              district: v.district,
              address: v.address,
              lat: v.latitude,
              lng: v.longitude,
              phone: v.phone,
            }),
            breadcrumbJsonLd([
              { name: "Accueil", path: "/home" },
              { name: "Salles", path: "/salles" },
              { name: v.name, path },
            ]),
          ]}
        />
      )}
      <VenueShowcase slug={slug} />
    </>
  );
}
