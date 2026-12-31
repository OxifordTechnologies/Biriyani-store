import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

export interface PublicSiteSettings {
  businessName: string;
  businessNameMl: string;
  logoUrl: string;
  phone: string;
  whatsappNumber: string;
  address: string | null;
  mapEmbedUrl: string | null;
  openingTime: string;
  closingTime: string;
  deliveryAvailable: boolean;
  deliveryFee: number | null;
  freeDeliveryMinAmount: number | null;
  extraCharge: number;
  minOrderAmount: number;
  orderingPaused: boolean;
  pauseReason: string | null;
  maintenanceMode: boolean;
  heroHeading: string;
  heroSubheading: string;
  announcementText: string;
  socialLinks: Record<string, string>;
}

// Preserved defaults from legacy scripts/data.js and index.html
export const DEFAULT_PUBLIC_SETTINGS: PublicSiteSettings = {
  businessName: "Chankile Biriyani",
  businessNameMl: "ചങ്കിലെ ബിരിയാണി",
  logoUrl: "/assets/images/logo.webp",
  phone: "+91 85472 51619",
  whatsappNumber: "919656567490",
  address: null,
  mapEmbedUrl: null,
  openingTime: "10:00",
  closingTime: "18:00",
  deliveryAvailable: true,
  deliveryFee: null,
  freeDeliveryMinAmount: null,
  extraCharge: 0,
  minOrderAmount: 0,
  orderingPaused: false,
  pauseReason: null,
  maintenanceMode: false,
  heroHeading: "One dish. Pure Kerala Chicken Biriyani.",
  heroSubheading:
    "We make just one thing — authentic Kerala-style Special Chicken Biriyani — cooked fresh every day for home delivery, pickup, and celebrations.",
  announcementText:
    "പാർട്ടി ഓർഡറുകൾ സ്വീകരിക്കുന്നതാണ് • Freshly prepared daily until 6:00 PM",
  socialLinks: { Instagram: "", Facebook: "" },
};

export async function getPublicSettings(): Promise<PublicSiteSettings> {
  if (process.env.VERCEL === "1" && !process.env.DATABASE_URL) {
    return DEFAULT_PUBLIC_SETTINGS;
  }
  try {
    const db = getDb();
    const [row] = await db
      .select()
      .from(schema.siteSettings)
      .where(eq(schema.siteSettings.id, 1))
      .limit(1);
    if (!row) return DEFAULT_PUBLIC_SETTINGS;

    return {
      businessName: row.businessName,
      businessNameMl: row.businessNameMl,
      logoUrl: row.logoUrl,
      phone: row.phone,
      whatsappNumber: row.whatsappNumber,
      address: row.address,
      mapEmbedUrl: row.mapEmbedUrl,
      openingTime: row.openingTime,
      closingTime: row.closingTime,
      deliveryAvailable: row.deliveryAvailable,
      deliveryFee: row.deliveryFee !== null ? Number(row.deliveryFee) : null,
      freeDeliveryMinAmount:
        row.freeDeliveryMinAmount !== null
          ? Number(row.freeDeliveryMinAmount)
          : null,
      extraCharge: Number(row.extraCharge ?? 0),
      minOrderAmount: Number(row.minOrderAmount ?? 0),
      orderingPaused: row.orderingPaused,
      pauseReason: row.pauseReason,
      maintenanceMode: row.maintenanceMode,
      heroHeading: row.heroHeading,
      heroSubheading: row.heroSubheading,
      announcementText: row.announcementText,
      socialLinks: row.socialLinks ?? { Instagram: "", Facebook: "" },
    };
  } catch {
    return DEFAULT_PUBLIC_SETTINGS;
  }
}

export interface PublicMenuItem {
  id: number;
  slug: string;
  nameEn: string;
  nameMl: string | null;
  category: string;
  description: string | null;
  imageUrl: string | null;
  price: number;
  offerPrice: number | null;
  badge: string | null;
  isAvailable: boolean;
}

export const DEFAULT_MENU_ITEMS: PublicMenuItem[] = [
  {
    id: 0,
    slug: "scb",
    nameEn: "Special Chicken Biriyani",
    nameMl: "സ്പെഷ്യൽ ചിക്കൻ ബിരിയാണി",
    category: "Chicken Biriyani",
    description:
      "Kerala-style chicken biriyani, cooked with fragrant rice and spices.",
    imageUrl: "/assets/images/biriyani.jpg",
    price: 120,
    offerPrice: null,
    badge: "Bestseller",
    isAvailable: true,
  },
];

export async function getPublicMenu(): Promise<PublicMenuItem[]> {
  if (process.env.VERCEL === "1" && !process.env.DATABASE_URL) {
    return DEFAULT_MENU_ITEMS;
  }
  try {
    const db = getDb();
    const rows = await db
      .select({
        id: schema.products.id,
        slug: schema.products.slug,
        nameEn: schema.products.nameEn,
        nameMl: schema.products.nameMl,
        category: schema.categories.nameEn,
        description: schema.products.description,
        imageUrl: schema.products.imageUrl,
        price: schema.products.price,
        offerPrice: schema.products.offerPrice,
        badge: schema.products.badge,
        isAvailable: schema.products.isAvailable,
      })
      .from(schema.products)
      .innerJoin(
        schema.categories,
        eq(schema.products.categoryId, schema.categories.id),
      )
      .where(eq(schema.products.isEnabled, true));

    if (!rows.length) return DEFAULT_MENU_ITEMS;
    return rows.map((r) => ({
      ...r,
      price: Number(r.price),
      offerPrice: r.offerPrice !== null ? Number(r.offerPrice) : null,
    }));
  } catch {
    return DEFAULT_MENU_ITEMS;
  }
}
