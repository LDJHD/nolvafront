import { Suspense } from "react";
import UserDashboard from "@/components/user-dashboard/UserDashboard";

export const metadata = {
  title: "Mon Espace | NOLVA",
};

// Suspense : l'onglet affiché est lu dans l'adresse (?tab=…)
export default function Page() {
  return (
    <Suspense fallback={null}>
      <UserDashboard />
    </Suspense>
  );
}
