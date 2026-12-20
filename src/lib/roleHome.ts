/** Espace de gestion principal selon le rôle du compte. */
export const roleHome = (role?: string | null) =>
  role === "admin" ? "/admin" : role === "provider" ? "/vendor-dashboard" : "/user-dashboard";

/** Libellé du lien principal vers cet espace. */
export const roleHomeLabel = (role?: string | null) =>
  role === "admin" ? "Administration" : role === "provider" ? "Tableau de bord prestataire" : "Mon espace";
