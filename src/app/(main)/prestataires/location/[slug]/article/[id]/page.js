import ProductPage from "@/components/nv/rental/ProductPage";
import JsonLd from "@/components/seo/JsonLd";
import { absoluteMedia, fetchForMeta } from "@/lib/serverMeta";
import { absoluteUrl, breadcrumbJsonLd, clip, pageMeta, uniq } from "@/lib/seo";

const load = (slug, id) => fetchForMeta(`/rental/agencies/${encodeURIComponent(slug)}/products/${encodeURIComponent(id)}`);

export async function generateMetadata({ params }) {
  const { slug, id } = await params;
  const data = await load(slug, id);
  const p = data?.product;
  if (!p) return { title: "Article | NOLVA", robots: { index: false, follow: true } };
  const city = data.agency?.city;
  const title = `Location ${p.name}${city ? ` à ${city}` : ""} — ${data.agency?.name || "NOLVA"} | NOLVA`;
  const description = p.summary || p.description || `Location de ${p.name} pour vos événements${city ? ` à ${city}` : ""} sur NOLVA.`;
  return pageMeta({
    title,
    description,
    path: `/prestataires/location/${slug}/article/${p.id || id}`,
    image: p.cover?.url,
    keywords: uniq([p.name, `location ${p.name}`, city && `location ${p.name} ${city}`, data.agency?.name]),
  });
}

export default async function Page({ params }) {
  const { slug, id } = await params;
  const data = await load(slug, id);
  const p = data?.product;
  const path = `/prestataires/location/${slug}/article/${p?.id || id}`;
  const price = Number(p?.price);
  return (
    <>
      {p && (
        <JsonLd
          data={[
            {
              "@context": "https://schema.org",
              "@type": "Product",
              name: p.name,
              description: clip(p.summary || p.description || `Location de ${p.name}`, 500),
              image: [absoluteMedia(p.cover?.url)].filter(Boolean),
              ...(p.sku ? { sku: p.sku } : {}),
              brand: data.agency?.name ? { "@type": "Brand", name: data.agency.name } : undefined,
              ...(price > 0
                ? {
                    offers: {
                      "@type": "Offer",
                      price,
                      priceCurrency: "XOF",
                      url: absoluteUrl(path),
                      availability: "https://schema.org/InStock",
                      seller: { "@type": "Organization", name: data.agency?.name || "NOLVA" },
                    },
                  }
                : {}),
            },
            breadcrumbJsonLd([
              { name: "Accueil", path: "/home" },
              { name: "Location de matériel", path: "/prestataires/location" },
              ...(data.agency?.name ? [{ name: data.agency.name, path: `/prestataires/location/${slug}` }] : []),
              { name: p.name, path },
            ]),
          ]}
        />
      )}
      <ProductPage slug={slug} id={id} />
    </>
  );
}
