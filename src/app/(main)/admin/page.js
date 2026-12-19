import { Suspense } from "react";
import AdminDashboard from "@/components/admin/AdminDashboard";

// Suspense : l'onglet affiché est lu dans l'adresse (?tab=…)
export default function Page() {
  return (
    <Suspense fallback={null}>
      <AdminDashboard />
    </Suspense>
  );
}
