import { Suspense } from "react";
import ProvidersDiscovery from "@/components/nv/ProvidersDiscovery";

export const metadata = {
  title: "Prestataires | NOLVA",
  description: "Trouvez les bons professionnels pour votre événement au Bénin : DJ, traiteurs, photographes, décorateurs.",
};

const page = () => {
  return (
    <Suspense fallback={<div className="nv-spinner" />}>
      <ProvidersDiscovery />
    </Suspense>
  );
};

export default page;
