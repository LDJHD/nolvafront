import type { Metadata } from "next";
import type { ReactNode } from "react";
import { absoluteMedia, fetchForMeta } from "@/lib/serverMeta";

/** Aperçu de partage du profil prestataire : photo, nom, métier et ville. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await fetchForMeta(`/providers/${encodeURIComponent(id)}`);
  if (!p?.businessName) return { title: "Prestataire | NOLVA" };
  const description = [p.specialty || p.type, p.city].filter(Boolean).join(" · ") || "Prestataire événementiel au Bénin sur NOLVA";
  const image = absoluteMedia(p.profilePhoto || p.logo);
  return {
    title: `${p.businessName} | NOLVA`,
    description,
    openGraph: { title: p.businessName, description, type: "profile", images: image ? [{ url: image }] : undefined },
    twitter: { card: image ? "summary_large_image" : "summary", title: p.businessName, description, images: image ? [image] : undefined },
  };
}

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
