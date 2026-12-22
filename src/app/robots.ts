import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/** /robots.txt : pages publiques ouvertes, espaces privés et pages de démonstration du thème fermés. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          // Espaces connectés
          "/admin",
          "/user-dashboard",
          "/vendor-dashboard",
          "/espace-organisateur",
          "/espace-salles",
          "/espace-location",
          "/mon-site",
          "/devenir-prestataire",
          "/mes-demandes",
          "/notifications",
          "/user-profile",
          "/devis/",
          "/profile-edit",
          // Achats, billets et suivi (liens personnels)
          "/paiement",
          "/billets/",
          "/suivi",
          "/checkout",
          "/cart",
          "/orders",
          "/track-order",
          "/wishlist",
          "/compare",
          "/auth/",
          "/mot-de-passe",
          "/reset-password",
          "/forgot-password",
          // Pages de démonstration héritées du thème
          "/shop-",
          "/product-",
          "/blog-",
          "/banner-",
          "/catalog-",
          "/fashion",
          "/vendor-",
          "/user-follow",
          "/user-history",
          "/user-invoice",
          "/email-template",
          "/*?*token=",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
