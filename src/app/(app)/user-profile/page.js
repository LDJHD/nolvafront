import { AccountShell } from "@/components/dashkit/shell";
import UserProfile from "@/components/user-profile/UserProfile";

export const metadata = { title: "Mon profil | NOLVA", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <AccountShell active="account" title="Mon profil" sub="Vos informations et la sécurité de votre compte.">
      <UserProfile />
    </AccountShell>
  );
}
