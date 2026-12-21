import { Suspense } from "react";
import ProvidersDiscovery from "@/components/nv/ProvidersDiscovery";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Prestataires événementiels au Bénin : DJ, traiteurs, photographes | NOLVA",
  description: "Trouvez les bons professionnels pour votre événement au Bénin : DJ, traiteurs, photographes, décorateurs, animateurs, hôtesses. Services, tarifs et devis gratuits sur NOLVA.",
  path: "/prestataires",
  keywords: ["prestataire événementiel Bénin", "DJ Cotonou", "traiteur Cotonou", "photographe mariage Cotonou", "décorateur événement Bénin", "animateur Cotonou"],
});

const page = () => {
  return (
    <Suspense fallback={<div className="nv-spinner" />}>
      <ProvidersDiscovery />
    </Suspense>
  );
};

export default page;
