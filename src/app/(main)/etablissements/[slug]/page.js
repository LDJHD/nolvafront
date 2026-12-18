import VenueShowcase from "@/components/nv/VenueShowcase";
import { absoluteMedia, fetchForMeta } from "@/lib/serverMeta";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const data = await fetchForMeta(`/venues/${encodeURIComponent(slug)}`);
  const v = data?.venue;
  if (!v) return { title: "Établissement | NOLVA" };
  const title = `${v.name} | NOLVA`;
  const description = v.short_description || `${v.category || "Établissement"}${v.city ? ` à ${v.city}` : ""} : salles, formules et contact sur NOLVA.`;
  const image = absoluteMedia(v.cover?.url || v.logo?.url);
  return { title, description, openGraph: { title, description, images: image ? [{ url: image }] : undefined } };
}

export default async function Page({ params }) {
  const { slug } = await params;
  return <VenueShowcase slug={slug} />;
}
