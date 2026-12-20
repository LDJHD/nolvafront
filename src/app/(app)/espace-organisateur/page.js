import { Suspense } from "react";
import UserDashboard from "@/components/user-dashboard/UserDashboard";

export const metadata = {
  title: "Espace organisateur | NOLVA",
  robots: { index: false, follow: false },
};

// Espace séparé de l'organisateur : ventes, audience et gestion de ses événements.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <UserDashboard organizer />
    </Suspense>
  );
}
