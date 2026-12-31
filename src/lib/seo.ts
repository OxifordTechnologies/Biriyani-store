import type { PublicMenuItem, PublicSiteSettings } from "@/lib/settings";

const DEFAULT_SITE_URL = "https://chankilebiriyani.vercel.app";

export function getSiteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL).trim();
  return raw.replace(/\/+$/, "") || DEFAULT_SITE_URL;
}

export const SEO_DEFAULTS = {
  siteName: "Chankile Biriyani",
  siteNameMl: "ചങ്കിലെ ബിരിയാണി",
  alternateNames: ["ചങ്കിലെ ബിരിയാണി", "Chankile Biryani"],
  title:
    "Chankile Biriyani (ചങ്കിലെ ബിരിയാണി) | Authentic Kerala Chicken Biriyani",
  description:
    "Order authentic Kerala-style chicken biriyani from Chankile Biriyani (ചങ്കിലെ ബിരിയാണി), starting at ₹120. Freshly prepared daily for home delivery, takeaway, and party orders.",
  keywords: [
    "Chankile Biriyani",
    "Chankile Biryani",
    "ചങ്കിലെ ബിരിയാണി",
    "Kerala chicken biriyani",
    "special chicken biriyani",
    "biriyani home delivery Kerala",
    "party biriyani orders Kerala",
    "Chankile Biriyani menu",
    "Chankile Biriyani order online",
  ],
};

function toAbsoluteUrl(pathOrUrl: string, siteUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const normalized = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${siteUrl}${normalized}`;
}

export function buildStructuredData(
  settings: PublicSiteSettings,
  menu: PublicMenuItem[],
) {
  const siteUrl = getSiteUrl();
  const businessName = settings.businessName || SEO_DEFAULTS.siteName;
  const alternateName = Array.from(
    new Set(
      [
        settings.businessNameMl,
        "Chankile Biriyani",
        "Chankile Biryani",
      ].filter((name): name is string => Boolean(name && name.trim())),
    ),
  );

  const logoUrl = toAbsoluteUrl(
    settings.logoUrl || "/assets/images/logo.png",
    siteUrl,
  );
  const images = [
    toAbsoluteUrl("/assets/images/closeup.jpg", siteUrl),
    toAbsoluteUrl("/assets/images/biriyani.jpg", siteUrl),
  ];

  const sameAs = Object.values(settings.socialLinks ?? {})
    .map((url) => url?.trim())
    .filter((url): url is string => Boolean(url && /^https?:\/\//i.test(url)));

  const address: Record<string, string> = {
    "@type": "PostalAddress",
    addressRegion: "Kerala",
    addressCountry: "IN",
  };
  if (settings.address && settings.address.trim()) {
    address.streetAddress = settings.address.trim();
  }

  const sectionsMap = new Map<string, PublicMenuItem[]>();
  for (const item of menu) {
    const categoryName = item.category?.trim() || "Menu";
    const list = sectionsMap.get(categoryName) ?? [];
    list.push(item);
    sectionsMap.set(categoryName, list);
  }

  const hasMenuSection = Array.from(sectionsMap.entries()).map(
    ([categoryName, items]) => ({
      "@type": "MenuSection",
      name: categoryName,
      hasMenuItem: items.map((item) => {
        const entry: Record<string, unknown> = {
          "@type": "MenuItem",
          name: item.nameEn,
          offers: {
            "@type": "Offer",
            price: item.offerPrice ?? item.price,
            priceCurrency: "INR",
            availability: item.isAvailable
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          },
        };
        if (item.description) entry.description = item.description;
        if (item.imageUrl) {
          entry.image = toAbsoluteUrl(item.imageUrl, siteUrl);
        }
        return entry;
      }),
    }),
  );

  const restaurant: Record<string, unknown> = {
    "@type": "Restaurant",
    "@id": `${siteUrl}/#restaurant`,
    name: businessName,
    alternateName,
    url: `${siteUrl}/`,
    logo: logoUrl,
    image: images,
    description: SEO_DEFAULTS.description,
    telephone: settings.phone,
    servesCuisine: ["Kerala", "Indian", "Biriyani"],
    priceRange: "₹",
    acceptsReservations: false,
    address,
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
          "Sunday",
        ],
        opens: settings.openingTime || "10:00",
        closes: settings.closingTime || "18:00",
      },
    ],
    hasMenu: {
      "@type": "Menu",
      name: `${businessName} Menu`,
      hasMenuSection,
    },
  };

  if (sameAs.length > 0) {
    restaurant.sameAs = sameAs;
  }

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: `${siteUrl}/`,
        name: businessName,
        alternateName,
        inLanguage: ["en-IN", "ml-IN"],
      },
      restaurant,
    ],
  };
}
