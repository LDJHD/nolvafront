import { AccountShell } from "@/components/dashkit/shell";
import QuoteDetailPage from "@/components/quote-request/QuoteDetailPage";

export const metadata = { title: "Suivi du devis | NOLVA", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <AccountShell active="quotes" title="Suivi du devis" sub="Échanges, prix proposé et paiement.">
      <QuoteDetailPage />
    </AccountShell>
  );
}
