import { Suspense } from "react";
import RentalDirectory from "@/components/nv/rental/RentalDirectory";

export const metadata = {
  title: "Location de matériel événementiel | NOLVA",
  description: "Louez le matériel idéal pour votre événement au Bénin : chaises, chapiteaux, sonorisation, éclairage, décoration.",
};

export default function Page() {
  return (
    <Suspense fallback={<div className="nv-spinner" />}>
      <RentalDirectory />
    </Suspense>
  );
}
