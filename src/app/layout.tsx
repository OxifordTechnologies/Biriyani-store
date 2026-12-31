import type { Metadata, Viewport } from "next";
import {
  DM_Sans,
  Noto_Sans_Malayalam,
  Playfair_Display,
} from "next/font/google";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-serif",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const malayalam = Noto_Sans_Malayalam({
  subsets: ["malayalam"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ml",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://chankilebiriyani.vercel.app",
  ),
  title: "Chankile Biriyani | Kerala-style chicken biriyani",
  description:
    "Enjoy authentic Kerala-style chicken biriyani from Chankile Biriyani, starting at ₹120. Order for home delivery or your next celebration.",
  openGraph: {
    title: "Chankile Biriyani | ചങ്കിലെ ബിരിയാണി",
    description:
      "Enjoy authentic Kerala-style chicken biriyani from Chankile Biriyani, starting at ₹120. Order for home delivery or your next celebration.",
    images: ["/assets/images/closeup.jpg"],
    type: "website",
  },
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
