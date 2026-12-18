import { Suspense } from "react";
import SpaceDetail from "@/components/nv/SpaceDetail";
import { absoluteMedia, fetchForMeta } from "@/lib/serverMeta";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const data = await fetchForMeta(`/venues/spaces/${encodeURIComponent(slug)}`);
  const space = data?.space;
  if (!space) return { title: "Salle | NOLVA" };
  const city = [space.location?.district, space.location?.city].filter(Boolean).join(", ");
  const cover = (space.media || []).find((m) => m.kind === "photo" && m.is_cover) || (space.media || []).find((m) => m.kind === "photo");
  const title = `${space.name}${data.venue?.name ? ` — ${data.venue.name}` : ""} | NOLVA`;
  const description = `${space.space_type_label}${city ? ` à ${city}` : ""}${space.capacity_max ? ` · jusqu’à ${space.capacity_max} invités` : ""}. Photos, formules et demande de réservation sur NOLVA.`;
  const image = absoluteMedia(cover?.url);
  return {
    title,
    description,
    openGraph: { title, description, type: "website", images: image ? [{ url: image }] : undefined },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image] : undefined },
  };
}

export default async function SpacePage({ params }) {
  const { slug } = await params;
  return (
    <Suspense fallback={<div className="nv-spinner" />}>
      <SpaceDetail slug={slug} />
    </Suspense>
  );
}
