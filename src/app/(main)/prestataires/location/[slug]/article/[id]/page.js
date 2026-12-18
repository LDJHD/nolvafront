import ProductPage from "@/components/nv/rental/ProductPage";
import { absoluteMedia, fetchForMeta } from "@/lib/serverMeta";

export async function generateMetadata({ params }) {
  const { slug, id } = await params;
  const data = await fetchForMeta(`/rental/agencies/${encodeURIComponent(slug)}/products/${encodeURIComponent(id)}`);
  const p = data?.product;
  if (!p) return { title: "Article | NOLVA" };
  const title = `${p.name} — ${data.agency?.name || "Location"} | NOLVA`;
  const description = p.summary || `Location de ${p.name} sur NOLVA.`;
  const image = absoluteMedia(p.cover?.url);
  return { title, description, openGraph: { title, description, images: image ? [{ url: image }] : undefined } };
}

export default async function Page({ params }) {
  const { slug, id } = await params;
  return <ProductPage slug={slug} id={id} />;
}
