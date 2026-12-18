"use client";
import NvHeader from "./header/NvHeader";
import FeatureTools from "@/theme/ThemeSwitcher";

/**
 * En-tête de la refonte NOLVA : une seule ligne
 * (Logo | Événements, Salles, Prestataires | compte).
 * L'ancienne barre de contact et la barre « Catégories » sont retirées
 * (les anciens composants HeaderOne/HeaderTwo/HeaderManu restent dans le dépôt).
 */
function Header() {
  return (
    <header className="gi-header nv-header-wrap">
      <FeatureTools />
      <NvHeader />
    </header>
  );
}

export default Header;
