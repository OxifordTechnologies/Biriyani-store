import type { Metadata, Viewport } from "next";
import {
  DM_Sans,
  Noto_Sans_Malayalam,
  Playfair_Display,
} from "next/font/google";
import { getSiteUrl, SEO_DEFAULTS } from "@/lib/seo";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-playfair",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const malayalam = Noto_Sans_Malayalam({
  subsets: ["malayalam"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-ml",
  display: "swap",
});

const googleVerification =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  applicationName: SEO_DEFAULTS.siteName,
  title: {
    default: SEO_DEFAULTS.title,
    template: "%s | Chankile Biriyani",
  },
  description: SEO_DEFAULTS.description,
  keywords: SEO_DEFAULTS.keywords,
  alternates: {
    canonical: "/",
  },
  category: "food",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [
      { url: "/assets/images/logo.png", type: "image/png" },
      { url: "/assets/images/logo.webp", type: "image/webp" },
    ],
    apple: "/assets/images/logo.png",
    shortcut: "/assets/images/logo.png",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    alternateLocale: ["ml_IN"],
    url: "/",
    siteName: SEO_DEFAULTS.siteName,
    title: SEO_DEFAULTS.title,
    description: SEO_DEFAULTS.description,
    images: [
      {
        url: "/assets/images/closeup.jpg",
        width: 1200,
        height: 630,
        alt: "Chankile Biriyani — Authentic Kerala-style chicken biriyani",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SEO_DEFAULTS.title,
    description: SEO_DEFAULTS.description,
    images: ["/assets/images/closeup.jpg"],
  },
  ...(googleVerification
    ? { verification: { google: googleVerification } }
    : {}),
};

export const viewport: Viewport = {
  themeColor: "#942821",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${dmSans.variable} ${malayalam.variable}`}
    >
      <body className="min-h-dvh bg-obsidian text-ivory antialiased selection:bg-gold selection:text-espresso">
        {children}
      </body>
    </html>
  );
}
