"use client";

import LayoutOne from "@/components/layout/layout-one";
import HelpButton from "@/components/help/HelpButton";
import PushNotificationManager from "@/components/pwa/PushNotificationManager";
import VisitTracker from "@/components/dashkit/VisitTracker";
import "@/styles/nolva-marketplace.css";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <LayoutOne>{children}</LayoutOne>
      <VisitTracker />
      <HelpButton />
      <PushNotificationManager />
    </>
  );
}
