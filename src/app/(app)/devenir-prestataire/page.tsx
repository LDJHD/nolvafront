import { AccountShell } from "@/components/dashkit/shell";
import BecomeProvider from "@/components/account/BecomeProvider";

export const metadata = { title: "Passer en compte prestataire | NOLVA", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <AccountShell active="become" title="Passer en compte prestataire" sub="Complétez votre profil professionnel pour proposer vos services sur NOLVA.">
      <BecomeProvider />
    </AccountShell>
  );
}
