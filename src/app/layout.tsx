import "./globals.css";

import Providers from "@/store/Provider";
import { Loader } from "@/components/loader";
import PwaRegister from "@/components/pwa/PwaRegister";
import HolidayFestive from "@/components/festive/HolidayFestive";
import JsonLd from "@/components/seo/JsonLd";
import { SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME, SITE_URL, siteJsonLd } from "@/lib/seo";

interface RootLayoutProps {
  children: React.ReactNode;
}

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: "NOLVA — Événements, salles et prestataires au Bénin",
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  applicationName: SITE_NAME,
  creator: SITE_NAME,
  publisher: SITE_NAME,
  formatDetection: { telephone: false },
  openGraph: {
    siteName: SITE_NAME,
    locale: "fr_BJ",
    type: "website",
    title: "NOLVA — Événements, salles et prestataires au Bénin",
    description: SITE_DESCRIPTION,
    images: [{ url: "/assets/img/logo/nolva-logo.png" }],
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } } : {}),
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
        <JsonLd data={siteJsonLd()} />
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
