import type { Metadata } from "next";
import type { ReactNode } from "react";
import { absoluteMedia, fetchForMeta } from "@/lib/serverMeta";

/** Aperçu de partage (WhatsApp, réseaux) : affiche, nom, date et ville de l'événement. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const e = await fetchForMeta(`/events/${encodeURIComponent(id)}`);
  if (!e?.title) return { title: "Événement | NOLVA" };
  const date = e.eventDate
    ? new Date(e.eventDate).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Porto-Novo" })
    : null;
  const description = [date, [e.location, e.city].filter(Boolean).join(", ")].filter(Boolean).join(" · ") || "Événement au Bénin sur NOLVA";
  const image = absoluteMedia(e.image);
  return {
    title: `${e.title} | NOLVA`,
    description,
    openGraph: { title: e.title, description, type: "website", images: image ? [{ url: image }] : undefined },
    twitter: { card: image ? "summary_large_image" : "summary", title: e.title, description, images: image ? [image] : undefined },
  };
}

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
