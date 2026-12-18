import { Suspense } from "react";
import EventsDiscovery from "@/components/nv/EventsDiscovery";

export const metadata = {
  title: "Événements | NOLVA",
  description: "Que faire au Bénin ? Les événements à venir : concerts, soirées, conférences et sorties.",
};

export default function EvenementsPage() {
  return (
    <Suspense fallback={<div className="nv-spinner" />}>
      <EventsDiscovery />
    </Suspense>
  );
}
