import type { Metadata } from "next";
import type { ReactNode } from "react";
import { fetchForMeta } from "@/lib/serverMeta";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbJsonLd, eventJsonLd, pageMeta, uniq } from "@/lib/seo";

type Params = { params: Promise<{ id: string }> };

const dateFr = (d: any) =>
  d ? new Date(d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Porto-Novo" }) : null;

/** Événement : titre avec ville et date, billets, aperçu de partage et URL canonique. */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const e = await fetchForMeta(`/events/${encodeURIComponent(id)}`);
  if (!e?.title) return { title: "Événement | NOLVA", robots: { index: false, follow: true } };
  const date = dateFr(e.eventDate);
  const place = [e.location, e.city].filter(Boolean).join(", ");
  const prices: number[] = (e.ticket_types || []).map((t: any) => Number(t.price)).filter((n: number) => n >= 0);
  const from = prices.length ? Math.min(...prices) : Number(e.ticketPrice) || 0;
  const ticket = from > 0 ? `Billets dès ${from.toLocaleString("fr-FR")} FCFA` : "Entrée gratuite";
  const title = `${e.title}${e.city ? ` — ${e.city}` : ""}${date ? `, ${date.replace(/^\w+ /, "")}` : ""} | NOLVA`;
  const description = [date && `Le ${date}`, place && `à ${place}`].filter(Boolean).join(" ") + `. ${ticket} sur NOLVA. ${e.description || ""}`;
  return pageMeta({
    title,
    description,
    path: `/evenements/${e.shareSlug || e.id}`,
    image: e.image,
    keywords: uniq([e.title, e.eventType, e.city && `événement ${e.city}`, e.city && `que faire à ${e.city}`, "billetterie", "concert", "sortie"]),
  });
}

export default async function Layout({ children, params }: { children: ReactNode } & Params) {
  const { id } = await params;
  const e = await fetchForMeta(`/events/${encodeURIComponent(id)}`);
  const path = e ? `/evenements/${e.shareSlug || e.id}` : "";
  return (
    <>
      {e?.title && (
        <JsonLd
          data={[
            eventJsonLd(e, path),
            breadcrumbJsonLd([
              { name: "Accueil", path: "/home" },
              { name: "Événements", path: "/evenements" },
              { name: e.title, path },
            ]),
          ]}
        />
      )}
      {children}
    </>
  );
}
