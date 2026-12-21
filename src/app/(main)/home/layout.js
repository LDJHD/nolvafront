import { SITE_DESCRIPTION, SITE_KEYWORDS, pageMeta } from "@/lib/seo";

/** Accueil : page canonique du site (la racine « / » y redirige). */
export const metadata = pageMeta({
  title: "NOLVA — Événements, salles et prestataires au Bénin",
  description: SITE_DESCRIPTION,
  path: "/home",
  keywords: SITE_KEYWORDS,
});

export default function Layout({ children }) {
  return children;
}
