import { AccountShell } from "@/components/dashkit/shell";
import MyRequests from "@/components/nv/MyRequests";

export const metadata = { title: "Mes demandes | NOLVA", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <AccountShell active="requests" title="Salles et matériel" sub="Vos demandes de salles, de location de matériel et de devis auprès des prestataires.">
      <MyRequests />
    </AccountShell>
  );
}
