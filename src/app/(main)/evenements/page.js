import { Suspense } from "react";
import EventsDiscovery from "@/components/nv/EventsDiscovery";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Événements au Bénin : concerts, soirées et sorties à Cotonou | NOLVA",
  description: "Que faire au Bénin ? Tous les événements à venir à Cotonou, Abomey-Calavi et Porto-Novo : concerts, soirées, conférences, festivals et sorties, avec billets en ligne sur NOLVA.",
  path: "/evenements",
  keywords: ["événements Cotonou", "que faire à Cotonou", "concert Cotonou", "soirée Cotonou", "billetterie Bénin", "agenda Bénin"],
});

export default function EvenementsPage() {
  return (
    <Suspense fallback={<div className="nv-spinner" />}>
      <EventsDiscovery />
    </Suspense>
  );
}
