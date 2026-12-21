import { Suspense } from "react";
import SpaceDetail from "@/components/nv/SpaceDetail";
import JsonLd from "@/components/seo/JsonLd";
import { fetchForMeta } from "@/lib/serverMeta";
import { breadcrumbJsonLd, offerJsonLd, pageMeta, placeJsonLd, uniq } from "@/lib/seo";

const load = (slug) => fetchForMeta(`/venues/spaces/${encodeURIComponent(slug)}`);
const coverOf = (space) =>
  (space?.media || []).find((m) => m.kind === "photo" && m.is_cover) || (space?.media || []).find((m) => m.kind === "photo");

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const data = await load(slug);
  const space = data?.space;
  if (!space) return { title: "Salle | NOLVA", robots: { index: false, follow: true } };
  const city = [space.location?.district, space.location?.city].filter(Boolean).join(", ");
  const kind = space.space_type_label || "Salle";
  const title = `${space.name}${data.venue?.name ? ` — ${data.venue.name}` : ""} · ${kind}${space.location?.city ? ` à ${space.location.city}` : ""} | NOLVA`;
  const description = `${kind}${city ? ` à ${city}` : ""}${space.capacity_max ? `, jusqu’à ${space.capacity_max} invités` : ""}. ${space.description || "Photos, formules, disponibilités et demande de réservation sur NOLVA."}`;
  return pageMeta({
    title,
    description,
    path: `/salles/${space.slug || slug}`,
    image: coverOf(space)?.url,
    keywords: uniq([space.name, data.venue?.name, kind, space.location?.city && `salle de fête ${space.location.city}`, space.location?.city && `location de salle ${space.location.city}`, "salle de réception", "salle de mariage"]),
  });
}

export default async function SpacePage({ params }) {
  const { slug } = await params;
  const data = await load(slug);
  const space = data?.space;
  const path = `/salles/${space?.slug || slug}`;
  return (
    <>
      {space && (
        <JsonLd
          data={[
            {
              ...placeJsonLd({
                name: data.venue?.name ? `${space.name} — ${data.venue.name}` : space.name,
                path,
                description: space.description,
                image: (space.media || []).filter((m) => m.kind === "photo").slice(0, 6).map((m) => m.url),
                city: space.location?.city,
                district: space.location?.district,
                address: space.location?.address,
                lat: space.location?.latitude,
                lng: space.location?.longitude,
                capacity: space.capacity_max,
                phone: data.venue?.phone,
                containedIn: data.venue?.slug ? { name: data.venue.name, path: `/etablissements/${data.venue.slug}` } : null,
              }),
              ...((space.packages || []).length
                ? {
                    makesOffer: (space.packages || [])
                      .filter((p) => p.pricing && !p.pricing.is_quote && p.pricing.price)
                      .map((p) => offerJsonLd({ name: p.name, price_min: p.pricing.price, price_max: p.pricing.price })),
                  }
                : {}),
            },
            breadcrumbJsonLd([
              { name: "Accueil", path: "/home" },
              { name: "Salles", path: "/salles" },
              { name: space.name, path },
            ]),
          ]}
        />
      )}
      <Suspense fallback={<div className="nv-spinner" />}>
        <SpaceDetail slug={slug} />
      </Suspense>
    </>
  );
}
