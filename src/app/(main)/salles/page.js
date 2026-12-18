import { Suspense } from "react";
import SpacesDiscovery from "@/components/nv/SpacesDiscovery";

export const metadata = {
  title: "Salles et lieux événementiels | NOLVA",
  description: "Trouvez le lieu idéal pour votre événement au Bénin : salles de fête, jardins, terrasses, salles de conférence.",
};

export default function SallesPage() {
  return (
    <Suspense fallback={<div className="nv-spinner" />}>
      <SpacesDiscovery />
    </Suspense>
  );
}
