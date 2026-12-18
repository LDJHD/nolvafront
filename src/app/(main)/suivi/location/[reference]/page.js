import { Suspense } from "react";
import TrackingPage from "@/components/nv/TrackingPage";

export const metadata = { title: "Suivi de ma demande | NOLVA", robots: { index: false, follow: false } };

export default async function Page({ params }) {
  const { reference } = await params;
  return (
    <Suspense fallback={<div className="nv-spinner" />}>
      <TrackingPage kind="location" reference={reference} />
    </Suspense>
  );
}
