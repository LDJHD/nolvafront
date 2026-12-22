/** Écrans de l'application de gestion : affichés sans l'en-tête, le pied de page ni les décors du site. */
export const isAppRoute = (path?: string | null) => /^\/(admin|user-dashboard|espace-organisateur|vendor-dashboard|espace-salles|espace-location|notifications|mon-site|devenir-prestataire|site|user-profile|mes-demandes|devis\/[^/]+)(\/|$)/.test(path || "");
