import { Suspense } from "react";
import AgencyDashboard from "@/components/nv/dash/rental/AgencyDashboard";

export const metadata = {
  title: "Mon agence de location | NOLVA",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AgencyDashboard />
    </Suspense>
  );
}
