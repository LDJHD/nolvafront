import AgencyShowcase from "@/components/nv/rental/AgencyShowcase";
import { absoluteMedia, fetchForMeta } from "@/lib/serverMeta";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const data = await fetchForMeta(`/rental/agencies/${encodeURIComponent(slug)}`);
  const a = data?.agency;
  if (!a) return { title: "Location de matériel | NOLVA" };
  const title = `${a.name} — location de matériel${a.city ? ` à ${a.city}` : ""} | NOLVA`;
  const description = a.short_description || `Catalogue et demande de devis auprès de ${a.name} sur NOLVA.`;
  const image = absoluteMedia(a.cover?.url || a.logo?.url);
  return { title, description, openGraph: { title, description, images: image ? [{ url: image }] : undefined } };
}

export default async function Page({ params }) {
  const { slug } = await params;
  return <AgencyShowcase slug={slug} />;
}
