import { Suspense } from "react";
import RentalDirectory from "@/components/nv/rental/RentalDirectory";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Location de matériel événementiel au Bénin | NOLVA",
  description: "Louez le matériel de votre événement au Bénin : chaises, tables, chapiteaux, sonorisation, éclairage, décoration. Catalogues, prix et devis auprès des agences sur NOLVA.",
  path: "/prestataires/location",
  keywords: ["location matériel événementiel Cotonou", "location chaises Cotonou", "location chapiteau Bénin", "location sonorisation Cotonou"],
});

export default function Page() {
  return (
    <Suspense fallback={<div className="nv-spinner" />}>
      <RentalDirectory />
    </Suspense>
  );
}
