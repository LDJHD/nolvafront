import "./globals.css";

import Providers from "@/store/Provider";
import { Loader } from "@/components/loader";
import PwaRegister from "@/components/pwa/PwaRegister";
import HolidayFestive from "@/components/festive/HolidayFestive";

interface RootLayoutProps {
  children: React.ReactNode;
}

export const metadata = {
  title: "NOLVA - L'outil des pros de l'événementiel au Bénin",
  description: "Trouvez les meilleurs prestataires événementiels au Bénin : DJs, photographes, hôtesses, animateurs, sécurité et plus encore.",
  keywords: "prestataires événementiels, Bénin, DJ, photographe, hôtesse, Cotonou, événement",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "NOLVA",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/favicon.ico",
    apple: "/assets/img/logo/icone.png",
  },
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="fr">
      <body style={{ background: "none" }}>
        <Loader>
          <Providers>
            <PwaRegister />
            {/* Holiday festive overlay + bell sound. Disable by commenting the HOLIDAY block in globals.css */}
            <HolidayFestive />
            <div>{children}</div>
          </Providers>
        </Loader>
      </body>
    </html>
  );
}
