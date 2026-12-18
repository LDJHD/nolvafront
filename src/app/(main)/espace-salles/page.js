import { Suspense } from "react";
import VenueDashboard from "@/components/nv/dash/venue/VenueDashboard";

export const metadata = {
  title: "Gestion de mes salles | NOLVA",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <VenueDashboard />
    </Suspense>
  );
}
