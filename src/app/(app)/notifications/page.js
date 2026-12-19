import { AccountShell } from "@/components/dashkit/shell";
import NotificationsPage from "@/components/notifications/NotificationsPage";

export const metadata = { title: "Notifications | NOLVA", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <AccountShell active="notifications" title="Notifications" sub="Tout ce qui concerne votre activité sur NOLVA.">
      <NotificationsPage />
    </AccountShell>
  );
}
