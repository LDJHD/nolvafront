import { Suspense } from "react";
import SpacesDiscovery from "@/components/nv/SpacesDiscovery";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Salles de fête et lieux de réception au Bénin | NOLVA",
  description: "Trouvez et réservez une salle de fête, de mariage, de conférence, un jardin ou une terrasse à Cotonou, Abomey-Calavi et Porto-Novo : photos, capacités, formules et prix sur NOLVA.",
  path: "/salles",
  keywords: ["salle de fête Cotonou", "location de salle Cotonou", "salle de mariage Bénin", "salle de conférence Cotonou", "lieu de réception Bénin"],
});

export default function SallesPage() {
  return (
    <Suspense fallback={<div className="nv-spinner" />}>
      <SpacesDiscovery />
    </Suspense>
  );
}
