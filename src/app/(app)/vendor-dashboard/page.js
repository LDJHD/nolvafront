import { Suspense } from "react";
import VendorDeshboard from "@/components/vendor/VendorDeshboard";

export const metadata = {
  title: "Espace prestataire | NOLVA",
  robots: { index: false, follow: false },
};

// Suspense : l'onglet affiché est lu dans l'adresse (?tab=…)
export default function Page() {
  return (
    <Suspense fallback={null}>
      <VendorDeshboard />
    </Suspense>
  );
}
