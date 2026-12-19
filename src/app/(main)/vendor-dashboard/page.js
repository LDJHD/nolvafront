import { Suspense } from "react";
import VendorDeshboard from "@/components/vendor/VendorDeshboard";

// Suspense : l'onglet affiché est lu dans l'adresse (?tab=…)
export default function Page() {
  return (
    <Suspense fallback={null}>
      <VendorDeshboard />
    </Suspense>
  );
}
