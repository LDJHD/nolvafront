import { AccountShell } from "@/components/dashkit/shell";
import SiteEditor from "@/components/site/SiteEditor";

export const metadata = { title: "Mon site vitrine | NOLVA", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <AccountShell active="site" title="Mon site vitrine" sub="Votre site à vous sur NOLVA : personnalisez-le, publiez-le, partagez-le.">
      <SiteEditor />
    </AccountShell>
  );
}
