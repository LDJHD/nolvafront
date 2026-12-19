import { redirect } from "next/navigation";

// Ancienne page du modèle : remplacée par l'onglet du tableau de bord prestataire
export default function Page() {
  redirect("/vendor-dashboard?tab=bookings");
}
