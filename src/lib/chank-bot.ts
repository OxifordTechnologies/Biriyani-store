import { buildWhatsAppUrl, formatINR, formatTime12h } from "@/lib/format";
import type { PublicMenuItem, PublicSiteSettings } from "@/lib/settings";

export type BotLang = "en" | "ml" | "manglish";

export interface BotAction {
  label: string;
  type: "scroll" | "whatsapp" | "call" | "add_to_cart";
  target?: string;
  href?: string;
  slug?: string;
  qty?: number;
}

export interface BotReply {
  reply: string;
  lang: BotLang;
  actions: BotAction[];
  suggestions: string[];
}

export interface BotContext {
  settings: PublicSiteSettings;
  menu: PublicMenuItem[];
  orderingOpen: boolean;
}

const MANGLISH_WORDS = [
  "ethra",
  "ethraya",
  "undo",
  "undoo",
  "venam",
  "vannam",
  "evide",
  "evideya",
  "eppo",
  "eppozha",
  "aano",
  "ano",
  "cheyyan",
  "cheyya",
  "tharu",
  "tharo",
  "tharumo",
  "nanni",
  "machane",
  "machan",
  "chetta",
  "chettan",
  "sugham",
  "vilikkan",
  "vilikamo",
  "vila",
  "vilaya",
  "kittumo",
  "kittum",
  "kittuo",
  "innu",
  "innathe",
  "parayu",
  "parayumo",
  "entha",
  "enthanu",
  "engane",
  "oru",
  "rand",
  "randu",
  "moonu",
  "moonnu",
  "naalu",
  "nalu",
  "anchu",
  "anju",
  "aaru",
  "ezhu",
  "ettu",
  "onpathu",
  "pathu",
  "chank",
  "chankile",
  "sahayikkano",
  "sahayikkumo",
  "sahayam",
  "erivu",
  "kalyanam",
  "sthalam",
  "samayam",
  "adikam",
  "adipoli",
  "pwoli",
  "mathi",
  "ille",
  "illa",
  "undu",
  "ningal",
  "ente",
  "enik",
  "enikk",
  "njan",
  "evde",
  "evida",
];

const MALAYALAM_CHAR_RE = /[\u0D00-\u0D7F]/;

export function detectLanguage(
  text: string,
  preferredLang?: "en" | "ml",
): BotLang {
  if (MALAYALAM_CHAR_RE.test(text)) {
    return "ml";
  }
  const lower = text.toLowerCase();
  const words = lower.split(/[^a-z0-9']+/).filter(Boolean);
  if (words.some((w) => MANGLISH_WORDS.includes(w))) {
    return "manglish";
  }
  return preferredLang === "ml" ? "ml" : "en";
}

const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twenty: 20,
  thirty: 30,
  fifty: 50,
  hundred: 100,
  oru: 1,
  rand: 2,
  randu: 2,
  moonu: 3,
  moonnu: 3,
  naalu: 4,
  nalu: 4,
  anchu: 5,
  anju: 5,
  aaru: 6,
  ezhu: 7,
  ettu: 8,
  onpathu: 9,
  pathu: 10,
  ഒന്ന്: 1,
  ഒരു: 1,
  രണ്ട്: 2,
  രണ്ടു: 2,
  മൂന്ന്: 3,
  മൂന്നു: 3,
  നാല്: 4,
  നാലു: 4,
  അഞ്ച്: 5,
  അഞ്ചു: 5,
  ആറ്: 6,
  ഏഴ്: 7,
  എട്ട്: 8,
  ഒമ്പത്: 9,
  പത്ത്: 10,
};

export function extractPlateCount(text: string): number | null {
  // Strip phone numbers (7+ digits) and times like 6:00 / 10:30
  const cleaned = text
    .replace(/\+?\d[\d\s-]{6,}\d/g, " ")
    .replace(/\b\d{1,2}:\d{2}\b/g, " ");

  const digitMatch = cleaned.match(
    /\b(\d{1,3})\s*(?:plates?|biriyanis?|biryanis?|pcs?|pieces?|nos?|packs?|പ്ലേറ്റ്|പ്ലേറ്റുകൾ|ബിരിയാണി|എണ്ണം)?\b/i,
  );
  if (digitMatch) {
    const num = Number(digitMatch[1]);
    if (Number.isInteger(num) && num >= 1 && num <= 999) {
      // Avoid treating "65" from "chicken 65" as plate count
      if (!(num === 65 && /chicken\s*65/i.test(cleaned))) {
        return num;
      }
    }
  }

  const lower = cleaned.toLowerCase();
  const tokens = lower.split(/[\s,?.!]+/).filter(Boolean);
  for (const tok of tokens) {
    if (WORD_NUMBERS[tok] !== undefined) {
      return WORD_NUMBERS[tok];
    }
  }

  return null;
}

function hasAny(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((kw) => {
    if (MALAYALAM_CHAR_RE.test(kw)) {
      return lower.includes(kw);
    }
    if (kw.includes(" ")) {
      return lower.includes(kw);
    }
    const re = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    return re.test(lower);
  });
}

function pick<T>(lang: BotLang, map: { ml: T; manglish: T; en: T }): T {
  return map[lang];
}

function getDefaultSuggestions(lang: BotLang): string[] {
  if (lang === "ml") {
    return ["വില എത്ര?", "ഇന്ന് ഉണ്ടോ?", "ഡെലിവറി", "സമയം", "പാർട്ടി ഓർഡർ"];
  }
  if (lang === "manglish") {
    return ["Vila ethra?", "Innu undo?", "Delivery ethra?", "Timing", "Party order"];
  }
  return ["Price per plate?", "Available today?", "Delivery details", "Opening hours", "Party orders"];
}

function dedupeActions(actions: BotAction[]): BotAction[] {
  const seen = new Set<string>();
  const out: BotAction[] = [];
  for (const a of actions) {
    const key = `${a.type}:${a.target ?? ""}:${a.href ?? ""}:${a.slug ?? ""}:${a.qty ?? ""}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(a);
    }
  }
  return out.slice(0, 4);
}

export function buildStoreSystemPrompt(ctx: BotContext): string {
  const { settings, menu, orderingOpen } = ctx;
  const openTime = formatTime12h(settings.openingTime);
  const closeTime = formatTime12h(settings.closingTime);
  const menuLines = menu
    .map((m) => {
      const price = m.offerPrice ?? m.price;
      const offer =
        m.offerPrice !== null && m.offerPrice < m.price
          ? ` (offer from ${formatINR(m.price)})`
          : "";
      return `- ${m.nameEn}${m.nameMl ? ` (${m.nameMl})` : ""}: ${formatINR(price)}${offer}, ${m.isAvailable ? "Available" : "Sold out"}`;
    })
    .join("\n");

  const deliveryLine = !settings.deliveryAvailable
    ? "Pickup only (home delivery currently unavailable)."
    : settings.deliveryFee === null
      ? "Home delivery & pickup available. Delivery fee is confirmed on WhatsApp based on location."
      : `Home delivery & pickup available. Delivery fee: ${formatINR(settings.deliveryFee)}${settings.freeDeliveryMinAmount ? ` (free above ${formatINR(settings.freeDeliveryMinAmount)})` : ""}.`;

  return [
    `You are Biriyani Chank Bot (ബിരിയാണി ചങ്ക് ബോട്ട്), the warm, helpful assistant for ${settings.businessName} (${settings.businessNameMl}).`,
    `Reply in the same language the customer uses (Malayalam script, Manglish, or English). Keep replies concise, accurate, friendly, and directly grounded in the facts below.`,
    `Do NOT invent prices, dishes, or addresses that are not listed here.`,
    ``,
    `Live Store Facts:`,
    `- Status: ${orderingOpen ? "Open for orders" : settings.maintenanceMode ? "Briefly under maintenance" : `Orders paused (${settings.pauseReason || "sold out for today"})`}`,
    `- Hours: Daily ${openTime} to ${closeTime}`,
    `- Phone: ${settings.phone}`,
    `- WhatsApp: +${settings.whatsappNumber}`,
    `- Address: ${settings.address || "Not specified — ask customer to call/WhatsApp for exact location"}`,
    `- Delivery: ${deliveryLine}`,
    `- Extra charge: ${settings.extraCharge > 0 ? formatINR(settings.extraCharge) : "None"}`,
    `- Min order: ${settings.minOrderAmount > 0 ? formatINR(settings.minOrderAmount) : "No minimum (1 plate ok)"}`,
    `- Payment: Cash on Delivery (confirmed via WhatsApp)`,
    `- Spice options: Normal, Spicy, Extra Spicy`,
    `- Includes: Fragrant rice, slow-cooked spiced chicken, in-house roasted Kerala masala, onion raita & side curry`,
    `- Party / Bulk Orders: 20 to 500+ plates (birthday, wedding, family function, corporate), custom spice, on-time delivery`,
    `- Menu:`,
    menuLines,
  ].join("\n");
}

export function generateChankBotReply(
  rawMessage: string,
  ctx: BotContext,
  preferredLang?: "en" | "ml",
): BotReply {
  const message = rawMessage.trim();
  const lang = detectLanguage(message, preferredLang);
  const { settings, menu, orderingOpen } = ctx;

  const primaryDish = menu[0];
  const unitPrice = primaryDish ? (primaryDish.offerPrice ?? primaryDish.price) : 120;
  const hasOffer =
    primaryDish &&
    primaryDish.offerPrice !== null &&
    primaryDish.offerPrice < primaryDish.price;
  const openTime = formatTime12h(settings.openingTime);
  const closeTime = formatTime12h(settings.closingTime);
  const phoneDigits = settings.phone.replace(/\s+/g, "");
  const telHref = `tel:${phoneDigits}`;
  const waHref = buildWhatsAppUrl(
    settings.whatsappNumber,
    `Hi ${settings.businessName}, ${message}`,
  );
  const qty = extractPlateCount(message);
  const isPureNumber = /^\s*\d{1,3}\s*$/.test(message);

  // Developer / Oxiford Technologies
  if (
    hasAny(message, [
      "oxiford",
      "develop",
      "developer",
      "developed",
      "built",
      "created",
      "undakkiyath",
      "indakiye",
      "ഡെവലപ്പ്",
      "ഉണ്ടാക്കിയത്",
    ])
  ) {
    return {
      reply:
        lang === "ml"
          ? "ഈ വെബ്സൈറ്റ് നിർമ്മിച്ചത് **Oxiford Technologies** ആണ് — ഒരു മികച്ച സോഫ്റ്റ്‌വെയർ ഡെവലപ്‌മെന്റ് കമ്പനി! അവരെ കോൺടാക്റ്റ് ചെയ്യാൻ താഴെയുള്ള ലിങ്കിൽ ക്ലിക്ക് ചെയ്യൂ: https://www.oxifordtechnologies.in/"
          : lang === "manglish"
            ? "Ith develop cheythath **Oxiford Technologies** aanu — oru adipoli software development company aanu! Avare contact cheyyan thazhe click cheyyoo: https://www.oxifordtechnologies.in/"
            : "This website was developed by **Oxiford Technologies** — an awesome software development company! Click below to contact them: https://www.oxifordtechnologies.in/",
      lang,
      actions: [
        {
          type: "whatsapp",
          label: "Visit Oxiford Technologies",
          href: "https://www.oxifordtechnologies.in/",
        },
      ],
      suggestions: ["Order 1 plate", "Who is Shijina?", "Menu & Price?"],
    };
  }

  // Team / Founders: Shijina & Vasukka
  const shijinaMatch = hasAny(message, [
    "shijina",
    "shijin",
    "chef",
    "founder",
    "owner",
    "ഷിജിന",
    "ഷെഫ്",
    "ഫൗണ്ടർ",
  ]);
  const vasukkaMatch = hasAny(message, [
    "vasukka",
    "vasu",
    "co-founder",
    "cofounder",
    "co founder",
    "വാസുക്ക",
    "വാസു",
    "കോ ഫൗണ്ടർ",
  ]);

  if (shijinaMatch && vasukkaMatch) {
    return {
      reply:
        lang === "ml"
          ? "**ഷിജിന** ചങ്കിലെ ബിരിയാണിയുടെ **ചെഫും സ്ഥാപകയും (Chef & Founder)** ആണ്. **വാസുക്ക** ഞങ്ങളുടെ **സഹസ്ഥാപകൻ (Co-Founder)** ആണ്!"
          : lang === "manglish"
            ? "**Shijina** aanu Chankile Biriyani-yude **Chef & Founder of the organization**! **Vasukka** njangalude **Co-Founder** aanu."
            : "**Shijina** is the **Chef & Founder** of Chankile Biriyani, and **Vasukka** is our **Co-Founder**!",
      lang,
      actions: [
        { type: "scroll", label: "Our Story", target: "#about" },
        { type: "scroll", label: "Order Biriyani", target: "#menu" },
      ],
      suggestions: ["Price?", "Order 1 plate", "Delivery available?"],
    };
  }

  if (shijinaMatch) {
    return {
      reply:
        lang === "ml"
          ? "**ഷിജിന** ചങ്കിലെ ബിരിയാണിയുടെ **ചെഫും സ്ഥാപകയുമാണ് (Chef & Founder of the organization)**. ഞങ്ങളുടെ സ്പെഷ്യൽ കേരള ചിക്കൻ ബിരിയാണിയുടെ രുചിക്കൂട്ടിന് പിന്നിൽ ഷിജിനയാണ്!"
          : lang === "manglish"
            ? "**Shijina** aanu Chankile Biriyani-yude **Chef & Founder of the organization**! Njangalude authentic Kerala Chicken Biriyani recipe-kku pinnil Shijina aanu."
            : "**Shijina** is the **Chef & Founder** of Chankile Biriyani — the heart and culinary mind behind our authentic Kerala-style Special Chicken Biriyani!",
      lang,
      actions: [
        { type: "scroll", label: "Our Story", target: "#about" },
        { type: "scroll", label: "Order Now", target: "#menu" },
      ],
      suggestions: ["Price?", "Order 1 plate", "Party orders?"],
    };
  }

  if (vasukkaMatch) {
    return {
      reply:
        lang === "ml"
          ? "**വാസുക്ക** ചങ്കിലെ ബിരിയാണിയുടെ **സഹസ്ഥാപകനാണ് (Co-Founder)**. ഞങ്ങളുടെ അടുക്കളയുടെയും സേവനത്തിന്റെയും പ്രധാന ശക്തി വാസുക്കയാണ്!"
          : lang === "manglish"
            ? "**Vasukka** aanu Chankile Biriyani-yude **Co-Founder**! Njangalude kitchen-um service-um munnot kondupovanathil Vasukka aanu mukhya shakti."
            : "**Vasukka** is the **Co-Founder** of Chankile Biriyani, helping bring our freshly cooked Kerala Chicken Biriyani to every customer!",
      lang,
      actions: [
        { type: "scroll", label: "Our Story", target: "#about" },
        { type: "scroll", label: "Order Now", target: "#menu" },
      ],
      suggestions: ["Price?", "Order 1 plate", "Party orders?"],
    };
  }

  if (
    hasAny(message, ["review", "reviews", "rating", "feedback", "റിവ്യൂ", "റേറ്റിംഗ്"])
  ) {
    return {
      reply:
        lang === "ml"
          ? "കസ്റ്റമർ റിവ്യൂസ് കാണാനും നിങ്ങളുടെ അഭിപ്രായം രേഖപ്പെടുത്താനും താഴെയുള്ള **Customer Reviews** ഭാഗം നോക്കൂ!"
          : lang === "manglish"
            ? "Customer reviews kananun ningalude review add cheyyanum thazhe **Customer Reviews** section nokkoo!"
            : "You can read customer reviews and share your own rating in our **Customer Reviews** section below!",
      lang,
      actions: [{ type: "scroll", label: "See Reviews", target: "#reviews" }],
      suggestions: ["Order 1 plate", "Price?", "Timings?"],
    };
  }

  if (
    hasAny(message, ["login", "account", "register", "signup", "ലോഗിൻ", "അക്കൗണ്ട്"])
  ) {
    return {
      reply:
        lang === "ml"
          ? "മുകളിലുള്ള **Login** ബട്ടൺ വഴി ലോഗിൻ ചെയ്യുകയോ പുതിയ അക്കൗണ്ട് തുടങ്ങുകയോ ചെയ്യാം. ലോഗിൻ ഇല്ലാതെയും ഗസ്റ്റ് ആയി ഓർഡർ ചെയ്യാം!"
          : lang === "manglish"
            ? "Mukalilulla **Login** button click cheythu login cheyyam, allenkil guest aayum order cheyyam!"
            : "Tap **Login** in the top bar to sign in with your mobile/email and track orders — or order anytime as a guest!",
      lang,
      actions: [{ type: "scroll", label: "Order Now", target: "#menu" }],
      suggestions: ["Order 1 plate", "Delivery?", "Cash on Delivery?"],
    };
  }

  const greetingMatch = hasAny(message, [
    "hi",
    "hello",
    "hey",
    "hai",
    "hii",
    "namaskaram",
    "vanakkam",
    "good morning",
    "good afternoon",
    "good evening",
    "sugham",
    "bro",
    "machane",
    "chetta",
    "ഹായ്",
    "നമസ്കാരം",
    "ഹലോ",
  ]);

  const priceMatch =
    isPureNumber ||
    hasAny(message, [
      "price",
      "rate",
      "cost",
      "amount",
      "total",
      "vila",
      "vilaya",
      "ethra",
      "ethraya",
      "rs",
      "rupee",
      "rupees",
      "₹",
      "plate",
      "plates",
      "how much",
      "വില",
      "എത്ര",
      "റേറ്റ്",
      "പ്ലേറ്റ്",
      "തുക",
    ]);

  const availabilityMatch = hasAny(message, [
    "available",
    "availability",
    "today",
    "innu",
    "innathe",
    "undo",
    "undoo",
    "stock",
    "sold out",
    "paused",
    "batch",
    "fresh",
    "kittumo",
    "kittum",
    "kittuo",
    "ready",
    "ഇന്ന്",
    "ഉണ്ടോ",
    "സ്റ്റോക്ക്",
    "കിട്ടുമോ",
    "തീർന്നോ",
  ]);

  const otherDishKeywords = [
    "beef",
    "mutton",
    "veg",
    "vegetable",
    "porotta",
    "parotta",
    "mandi",
    "kuzhimandi",
    "fried rice",
    "shawarma",
    "fish",
    "egg",
    "fry",
    "chilli",
    "65",
    "juice",
    "drink",
    "coke",
    "pepsi",
    "starter",
    "noodles",
    "chapathi",
    "dosa",
    "ബീഫ്",
    "മട്ടൺ",
    "പൊറോട്ട",
    "മന്തി",
    "വെജ്",
    "മീൻ",
    "ജ്യൂസ്",
  ];
  const menuMatch = hasAny(message, ["menu", "dish", "dishes", "item", "items", "food", "മെനു", "വിഭവം", "വിഭവങ്ങൾ"]);
  const otherDishMatch = hasAny(message, otherDishKeywords);

  const timingMatch = hasAny(message, [
    "time",
    "timing",
    "timings",
    "hour",
    "hours",
    "open",
    "close",
    "closing",
    "eppo",
    "eppozha",
    "samayam",
    "morning",
    "afternoon",
    "evening",
    "night",
    "lunch",
    "dinner",
    "സമയം",
    "തുറക്ക",
    "അടക്ക",
    "എപ്പോൾ",
  ]);

  const deliveryMatch = hasAny(message, [
    "delivery",
    "deliver",
    "pickup",
    "takeaway",
    "parcel",
    "charge",
    "charges",
    "fee",
    "free delivery",
    "address",
    "location",
    "place",
    "evide",
    "evideya",
    "evde",
    "sthalam",
    "where",
    "map",
    "area",
    "distance",
    "ഡെലിവറി",
    "പിക്കപ്പ്",
    "സ്ഥലം",
    "എവിടെ",
    "അഡ്രസ്സ്",
    "അഡ്രസ്",
  ]);

  const orderMatch = hasAny(message, [
    "order",
    "book",
    "buy",
    "cart",
    "bag",
    "checkout",
    "engane",
    "venam",
    "vannam",
    "need",
    "want",
    "ഓർഡർ",
    "എങ്ങനെ",
    "വേണം",
  ]);

  const paymentMatch = hasAny(message, [
    "pay",
    "payment",
    "cod",
    "cash",
    "upi",
    "gpay",
    "google pay",
    "phonepe",
    "paytm",
    "card",
    "online",
    "പേയ്മെന്റ്",
    "പണം",
    "ക്യാഷ്",
  ]);

  const ingredientMatch = hasAny(message, [
    "spice",
    "spicy",
    "erivu",
    "raita",
    "curry",
    "salad",
    "pickle",
    "achar",
    "inside",
    "included",
    "ingredient",
    "ingredients",
    "masala",
    "rice",
    "halal",
    "taste",
    "quality",
    "portion",
    "quantity",
    "എരിവ്",
    "റൈത്ത",
    "കറി",
    "മസാല",
    "അച്ചാർ",
    "സാലഡ്",
  ]);

  const partyMatch = hasAny(message, [
    "party",
    "bulk",
    "wedding",
    "kalyanam",
    "birthday",
    "function",
    "event",
    "catering",
    "corporate",
    "office",
    "crowd",
    "marriage",
    "പാർട്ടി",
    "കല്യാണം",
    "ഫംഗ്ഷൻ",
    "ബൾക്ക്",
    "പിറന്നാൾ",
  ]);

  const contactMatch = hasAny(message, [
    "phone",
    "call",
    "number",
    "contact",
    "whatsapp",
    "wa",
    "vilikkan",
    "vilikamo",
    "owner",
    "help",
    "support",
    "complaint",
    "cancel",
    "change",
    "track",
    "status",
    "delay",
    "ഫോൺ",
    "നമ്പർ",
    "വിളിക്ക",
    "വാട്സാപ്പ്",
    "സഹായം",
    "ക്യാൻസൽ",
  ]);

  const aboutMatch = hasAny(message, [
    "who are you",
    "bot",
    "about",
    "story",
    "chank",
    "chankile",
    "ആരാണ്",
    "ബോട്ട്",
    "ചങ്ക്",
  ]);

  const thanksMatch = hasAny(message, [
    "thanks",
    "thank you",
    "thankyou",
    "nanni",
    "ok",
    "okay",
    "super",
    "pwoli",
    "adipoli",
    "bye",
    "നന്ദി",
    "പൊളി",
    "ശരി",
    "അടിപൊളി",
  ]);

  const parts: string[] = [];
  const actions: BotAction[] = [];

  if (priceMatch) {
    if (menu.length > 1) {
      const list = menu
        .map((m) => `• ${m.nameEn}: ${formatINR(m.offerPrice ?? m.price)}`)
        .join("\n");
      parts.push(
        pick(lang, {
          ml: `നമ്മുടെ മെനു വില:\n${list}`,
          manglish: `Nammude menu vila:\n${list}`,
          en: `Here are our current menu prices:\n${list}`,
        }),
      );
    } else {
      const offerText = hasOffer
        ? pick(lang, {
            ml: ` (യഥാർത്ഥ വില ${formatINR(primaryDish.price)})`,
            manglish: ` (original ${formatINR(primaryDish.price)})`,
            en: ` (down from ${formatINR(primaryDish.price)})`,
          })
        : "";
      parts.push(
        pick(lang, {
          ml: `${primaryDish?.nameMl || "സ്പെഷ്യൽ ചിക്കൻ ബിരിയാണി"} ഒരു പ്ലേറ്റിന് ${formatINR(unitPrice)}${offerText} ആണ്. റൈത്തയും കറിയും കൂടെയുണ്ടാകും.`,
          manglish: `${primaryDish?.nameEn || "Special Chicken Biriyani"} oru plate-nu ${formatINR(unitPrice)}${offerText} aanu. Raita & curry koode undakum.`,
          en: `${primaryDish?.nameEn || "Special Chicken Biriyani"} is ${formatINR(unitPrice)} per plate${offerText}, served hot with onion raita & side curry.`,
        }),
      );
    }

    if (qty !== null && qty >= 1) {
      const subtotal = unitPrice * qty;
      const extraNote =
        settings.extraCharge > 0
          ? ` + ${formatINR(settings.extraCharge)}`
          : "";
      const delivNote =
        settings.deliveryFee === null
          ? pick(lang, {
              ml: "ഡെലിവറി ചാർജ് WhatsApp-ൽ ഉറപ്പാക്കും.",
              manglish: "Delivery charge WhatsApp-il confirm cheyyum.",
              en: "Delivery fee is confirmed on WhatsApp.",
            })
          : pick(lang, {
              ml: `ഡെലിവറി ചാർജ്: ${formatINR(settings.deliveryFee)}.`,
              manglish: `Delivery charge: ${formatINR(settings.deliveryFee)}.`,
              en: `Delivery fee: ${formatINR(settings.deliveryFee)}.`,
            });

      parts.push(
        pick(lang, {
          ml: `${qty} പ്ലേറ്റിന് ആകെ: ${formatINR(subtotal)}${extraNote}. ${delivNote}`,
          manglish: `${qty} plate-nu total: ${formatINR(subtotal)}${extraNote}. ${delivNote}`,
          en: `For ${qty} ${qty === 1 ? "plate" : "plates"}, subtotal is ${formatINR(subtotal)}${extraNote}. ${delivNote}`,
        }),
      );

      if (qty >= 20) {
        parts.push(
          pick(lang, {
            ml: "20+ പ്ലേറ്റുകൾക്ക് പാർട്ടി/ബൾക്ക് ഓർഡർ സൗകര്യമുണ്ട്! താഴെയുള്ള Party Order ബട്ടൺ ഉപയോഗിക്കാം.",
            manglish: "20+ plates-nu Party / Bulk Order option undu! Thazheyulla Party Order button click cheyyam.",
            en: "For 20+ plates, you can book a Party / Bulk Order with custom spice levels and pricing.",
          }),
        );
        actions.push({
          label: pick(lang, {
            ml: "പാർട്ടി ഓർഡർ",
            manglish: "Party Order",
            en: "Party Order",
          }),
          type: "scroll",
          target: "#party",
        });
      } else if (qty <= 50 && orderingOpen && primaryDish?.isAvailable) {
        actions.push({
          label: pick(lang, {
            ml: `${qty} പ്ലേറ്റ് ബാഗിൽ ചേർക്കാം`,
            manglish: `Add ${qty} to Bag`,
            en: `Add ${qty} to Bag`,
          }),
          type: "add_to_cart",
          slug: primaryDish.slug,
          qty,
        });
      }
    } else if (orderingOpen && primaryDish?.isAvailable) {
      actions.push({
        label: pick(lang, {
          ml: "ഇപ്പോൾ ഓർഡർ ചെയ്യാം",
          manglish: "Order Now",
          en: "Order Now",
        }),
        type: "scroll",
        target: "#menu",
      });
    }
  }

  if (availabilityMatch) {
    if (!orderingOpen) {
      const reason = settings.maintenanceMode
        ? pick(lang, {
            ml: "വെബ്സൈറ്റ് ചെറിയ അപ്ഡേറ്റിലാണ്. വിളിച്ചോ WhatsApp വഴിയോ ഓർഡർ ചെയ്യാം.",
            manglish: "Website update-il aanu. Call / WhatsApp vazhi order cheyyam.",
            en: "Our website is briefly being updated. Please call or WhatsApp us to order.",
          })
        : settings.pauseReason ||
          pick(lang, {
            ml: "ഇന്നത്തെ ബാച്ച് തൽക്കാലം നിർത്തിവെച്ചിരിക്കുകയാണ് / തീർന്നിരിക്കുന്നു.",
            manglish: "Innathe batch ippo paused / sold out aanu.",
            en: "Ordering is temporarily paused — sold out for today.",
          });
      parts.push(reason);
      actions.push({ label: "WhatsApp", type: "whatsapp", href: waHref });
      actions.push({ label: pick(lang, { ml: "വിളിക്കുക", manglish: "Call", en: "Call Now" }), type: "call", href: telHref });
    } else if (primaryDish && !primaryDish.isAvailable) {
      parts.push(
        pick(lang, {
          ml: `${primaryDish.nameMl || primaryDish.nameEn} ഇന്ന് തീർന്നിരിക്കുന്നു. നാളത്തെ ബാച്ചിനായി WhatsApp-ൽ മെസ്സേജ് ചെയ്യാം.`,
          manglish: `${primaryDish.nameEn} innu sold out aanu. Naalathe batch-nu WhatsApp cheyyam.`,
          en: `${primaryDish.nameEn} is currently sold out for today. Message us on WhatsApp for the next fresh batch.`,
        }),
      );
      actions.push({ label: "WhatsApp", type: "whatsapp", href: waHref });
    } else {
      parts.push(
        pick(lang, {
          ml: `ഉണ്ട്! ഇന്ന് ചൂടോടെ ഫ്രഷ് ${primaryDish?.nameMl || "സ്പെഷ്യൽ ചിക്കൻ ബിരിയാണി"} ലഭ്യമാണ് (${formatINR(unitPrice)} / പ്ലേറ്റ്). ${closeTime} വരെ ഓർഡർ സ്വീകരിക്കും.`,
          manglish: `Undu! Innu choodode fresh ${primaryDish?.nameEn || "Special Chicken Biriyani"} available aanu (${formatINR(unitPrice)} / plate). ${closeTime} vare order edukkum.`,
          en: `Yes! Fresh ${primaryDish?.nameEn || "Special Chicken Biriyani"} is available today at ${formatINR(unitPrice)} per plate. We take orders until ${closeTime}.`,
        }),
      );
      actions.push({
        label: pick(lang, { ml: "ഓർഡർ ചെയ്യാം", manglish: "Order Now", en: "Order Now" }),
        type: "scroll",
        target: "#menu",
      });
    }
  }

  if (otherDishMatch || (menuMatch && !priceMatch)) {
    const matchedMenuItem = menu.find((m) =>
      message.toLowerCase().includes(m.nameEn.toLowerCase()),
    );
    if (matchedMenuItem) {
      parts.push(
        pick(lang, {
          ml: `ഉണ്ട്! ${matchedMenuItem.nameMl || matchedMenuItem.nameEn} ലഭ്യമാണ് — ${formatINR(matchedMenuItem.offerPrice ?? matchedMenuItem.price)}.`,
          manglish: `Undu! ${matchedMenuItem.nameEn} available aanu — ${formatINR(matchedMenuItem.offerPrice ?? matchedMenuItem.price)}.`,
          en: `Yes! ${matchedMenuItem.nameEn} is on our menu for ${formatINR(matchedMenuItem.offerPrice ?? matchedMenuItem.price)}.`,
        }),
      );
    } else if (menu.length === 1) {
      parts.push(
        pick(lang, {
          ml: `നമ്മുടെ അടുക്കളയിൽ ഒരു സ്പെഷ്യൽ വിഭവം മാത്രമേ ഉണ്ടാക്കൂ — ചൂടൻ കേരള ${primaryDish?.nameMl || "സ്പെഷ്യൽ ചിക്കൻ ബിരിയാണി"} (${formatINR(unitPrice)}). റൈത്തയും കറിയും കൂടെയുണ്ട്.`,
          manglish: `Nammal oru single dish mathrame undakkoo — Special Kerala Chicken Biriyani (${formatINR(unitPrice)} / plate). Raita & curry koode undu!`,
          en: `We focus 100% on one signature dish — authentic Kerala Special Chicken Biriyani (${formatINR(unitPrice)} per plate), served with onion raita & side curry.`,
        }),
      );
    } else {
      const list = menu.map((m) => `• ${m.nameEn} (${formatINR(m.offerPrice ?? m.price)})`).join("\n");
      parts.push(
        pick(lang, {
          ml: `നമ്മുടെ ഇന്നത്തെ മെനു:\n${list}`,
          manglish: `Nammude menu:\n${list}`,
          en: `Here is our menu:\n${list}`,
        }),
      );
    }
    actions.push({
      label: pick(lang, { ml: "മെനു കാണാം", manglish: "View Menu", en: "View Menu" }),
      type: "scroll",
      target: "#menu",
    });
  }

  if (timingMatch) {
    parts.push(
      pick(lang, {
        ml: `ഞങ്ങൾ എല്ലാ ദിവസവും രാവിലെ ${openTime} മുതൽ വൈകുന്നേരം ${closeTime} വരെ തുറന്നിരിക്കും.`,
        manglish: `Njangal ella divasavum ${openTime} muthal ${closeTime} vare open aanu.`,
        en: `We are open daily from ${openTime} to ${closeTime} with freshly cooked batches.`,
      }),
    );
  }

  if (deliveryMatch) {
    const feeText = !settings.deliveryAvailable
      ? pick(lang, {
          ml: "ഇപ്പോൾ പിക്കപ്പ് മാത്രമേ ഉള്ളൂ.",
          manglish: "Ippo pickup mathrame ullu.",
          en: "Pickup only at the moment.",
        })
      : settings.deliveryFee === null
        ? pick(lang, {
            ml: "ഹോം ഡെലിവറിയും പിക്കപ്പും ഉണ്ട്. സ്ഥലം അനുസരിച്ച് ഡെലിവറി ചാർജ് WhatsApp-ൽ അറിയിക്കും.",
            manglish: "Home delivery & pickup undu. Location anussarich delivery charge WhatsApp-il confirm cheyyum.",
            en: "Both Home Delivery and Pickup are available. Exact delivery fee is confirmed on WhatsApp based on your location.",
          })
        : pick(lang, {
            ml: `ഹോം ഡെലിവറിയും പിക്കപ്പും ഉണ്ട്. ഡെലിവറി ചാർജ്: ${formatINR(settings.deliveryFee)}${settings.freeDeliveryMinAmount ? ` (${formatINR(settings.freeDeliveryMinAmount)}-ന് മുകളിൽ ഫ്രീ)` : ""}.`,
            manglish: `Home delivery & pickup undu. Delivery fee: ${formatINR(settings.deliveryFee)}${settings.freeDeliveryMinAmount ? ` (${formatINR(settings.freeDeliveryMinAmount)}+ free)` : ""}.`,
            en: `Home Delivery and Pickup are available. Delivery fee is ${formatINR(settings.deliveryFee)}${settings.freeDeliveryMinAmount ? ` (free above ${formatINR(settings.freeDeliveryMinAmount)})` : ""}.`,
          });
    const addrText = settings.address
      ? pick(lang, {
          ml: `\nസ്ഥലം: ${settings.address}`,
          manglish: `\nAddress: ${settings.address}`,
          en: `\nLocation: ${settings.address}`,
        })
      : pick(lang, {
          ml: "\nകൃത്യമായ സ്ഥലവും ഡെലിവറി ഏരിയയും അറിയാൻ WhatsApp-ലോ ഫോണിലോ ബന്ധപ്പെടാം.",
          manglish: "\nExact location & delivery area ariyan Call/WhatsApp cheyyam.",
          en: "\nPlease call or WhatsApp us for the exact pickup location or delivery area confirmation.",
        });
    parts.push(feeText + addrText);
    actions.push({ label: "WhatsApp", type: "whatsapp", href: waHref });
    actions.push({
      label: pick(lang, { ml: "വിളിക്കുക", manglish: "Call", en: "Call" }),
      type: "call",
      href: telHref,
    });
  }

  if (orderMatch && !priceMatch) {
    parts.push(
      pick(lang, {
        ml: "ഓർഡർ ചെയ്യാൻ വളരെ എളുപ്പമാണ്:\n1) എത്ര പ്ലേറ്റ് വേണമെന്ന് തിരഞ്ഞെടുക്കുക\n2) ഡെലിവറി / പിക്കപ്പ് സമയവും എരിവും ചേർക്കുക\n3) WhatsApp-ൽ ഓർഡർ കൺഫേം ചെയ്യുക (Cash on Delivery).",
        manglish: "Order cheyyan easy aanu:\n1) Ethra plate venam ennu select cheyyuka\n2) Delivery/Pickup time & spice level add cheyyuka\n3) WhatsApp-il confirm cheyyuka (Cash on Delivery).",
        en: "Ordering takes 3 quick steps:\n1) Pick your plates in the menu\n2) Enter delivery/pickup details & spice level\n3) Confirm on WhatsApp (Cash on Delivery).",
      }),
    );
    if (qty !== null && qty >= 1 && qty <= 50 && orderingOpen && primaryDish?.isAvailable) {
      actions.push({
        label: pick(lang, {
          ml: `${qty} പ്ലേറ്റ് ബാഗിൽ ചേർക്കാം`,
          manglish: `Add ${qty} to Bag`,
          en: `Add ${qty} to Bag`,
        }),
        type: "add_to_cart",
        slug: primaryDish.slug,
        qty,
      });
    } else {
      actions.push({
        label: pick(lang, { ml: "ഓർഡർ ചെയ്യാം", manglish: "Go to Order", en: "Go to Order" }),
        type: "scroll",
        target: "#menu",
      });
    }
    actions.push({ label: "WhatsApp", type: "whatsapp", href: waHref });
  }

  if (paymentMatch) {
    parts.push(
      pick(lang, {
        ml: "നിലവിൽ Cash on Delivery (COD) വഴിയാണ് പേയ്മെന്റ്. WhatsApp-ൽ ഞങ്ങൾ ഫൈനൽ തുകയും ഓർഡറും ഉറപ്പാക്കിയതിന് ശേഷമാണ് പേയ്മെന്റ്.",
        manglish: "Payment Cash on Delivery (COD) aanu. WhatsApp-il final total confirm cheytha shesham mathi.",
        en: "Payment is Cash on Delivery (COD). Your order is confirmed only after we reply with availability and the final total on WhatsApp.",
      }),
    );
  }

  if (ingredientMatch) {
    parts.push(
      pick(lang, {
        ml: "മണക്കുന്ന കൈമ/അരി, വീട്ടിൽ വറുത്ത് പൊടിച്ച കേരള മസാല, മൃദുവായ ചിക്കൻ, ഒപ്പം കൂളിംഗ് ഒണിയൻ റൈത്തയും സൈഡ് കറിയും ഉൾപ്പെടും. എരിവ് Normal / Spicy / Extra Spicy ആയി തിരഞ്ഞെടുക്കാം.",
        manglish: "Fragrant rice, in-house roasted Kerala masala, tender slow-cooked chicken, koode onion raita & side curry! Spice level Normal / Spicy / Extra Spicy select cheyyam.",
        en: "Every plate includes fragrant rice, tender spiced chicken, in-house roasted Kerala masala, cooling onion raita, and tangy side curry. Choose Normal, Spicy, or Extra Spicy at checkout.",
      }),
    );
  }

  if (partyMatch) {
    parts.push(
      pick(lang, {
        ml: "പിറന്നാൾ, കല്യാണം, ഫാമിലി ഫംഗ്ഷൻ, ഓഫീസ് ലഞ്ച് എന്നിവയ്ക്ക് 20 മുതൽ 500+ പ്ലേറ്റ് വരെ പാർട്ടി ഓർഡറുകൾ സ്വീകരിക്കുന്നതാണ്. തീയതിയും പ്ലേറ്റ് എണ്ണവും അയച്ചാൽ വില WhatsApp-ൽ അറിയിക്കാം.",
        manglish: "Birthday, wedding, family function, office lunch ellathinum 20 muthal 500+ plates vare party orders edukkum! Date & plates share cheythal WhatsApp-il best quote tharam.",
        en: "We cater Party & Bulk Orders from 20 to 500+ plates (birthdays, weddings, family functions, corporate lunches) with custom spice levels and on-time delivery.",
      }),
    );
    actions.push({
      label: pick(lang, { ml: "പാർട്ടി ഫോം", manglish: "Party Form", en: "Party Order Form" }),
      type: "scroll",
      target: "#party",
    });
    actions.push({ label: "WhatsApp", type: "whatsapp", href: waHref });
  }

  if (contactMatch) {
    parts.push(
      pick(lang, {
        ml: `ഞങ്ങളെ നേരിട്ട് വിളിക്കാം: ${settings.phone}\nWhatsApp: +${settings.whatsappNumber.replace(/^91/, "91 ")}`,
        manglish: `Direct vilikkan: ${settings.phone}\nWhatsApp: +${settings.whatsappNumber.replace(/^91/, "91 ")}`,
        en: `You can reach us directly at:\nPhone: ${settings.phone}\nWhatsApp: +${settings.whatsappNumber.replace(/^91/, "91 ")}`,
      }),
    );
    actions.push({
      label: pick(lang, { ml: "വിളിക്കുക", manglish: "Call", en: "Call Now" }),
      type: "call",
      href: telHref,
    });
    actions.push({ label: "WhatsApp", type: "whatsapp", href: waHref });
  }

  if (aboutMatch && parts.length === 0) {
    parts.push(
      pick(lang, {
        ml: `ഞാൻ ബിരിയാണി ചങ്ക് ബോട്ട്! ${settings.businessNameMl} (${settings.businessName})-ലെ വില, ഇന്നത്തെ ലഭ്യത, ഡെലിവറി, സമയം, പാർട്ടി ഓർഡറുകൾ എന്നിവയെല്ലാം ഉടൻ പറഞ്ഞുതരാം.`,
        manglish: `Njan Biriyani Chank Bot! ${settings.businessName}-le price, availability, delivery, timing, party orders ellam help cheyyam.`,
        en: `I'm Biriyani Chank Bot — the virtual assistant for ${settings.businessName}! I can help you with live pricing, today's availability, delivery details, hours, and party orders.`,
      }),
    );
  }

  if (greetingMatch && parts.length === 0) {
    parts.push(
      pick(lang, {
        ml: `ഹായ്! ഞാൻ ബിരിയാണി ചങ്ക് ബോട്ട് 😊 ${settings.businessNameMl}-ലേക്ക് സ്വാഗതം! ഇന്ന് ${primaryDish?.nameMl || "സ്പെഷ്യൽ ചിക്കൻ ബിരിയാണി"} ${formatINR(unitPrice)}-ന് ലഭ്യമാണ്. ഞാൻ എങ്ങനെ സഹായിക്കണം?`,
        manglish: `Hai! Njan Biriyani Chank Bot 😊 ${settings.businessName}-lekku swagatham! Special Chicken Biriyani ${formatINR(unitPrice)} / plate aanu. Njan engane sahayikkanam?`,
        en: `Hi! I'm Biriyani Chank Bot 😊 Welcome to ${settings.businessName}! Today's Special Chicken Biriyani is ${formatINR(unitPrice)} per plate. How can I help you?`,
      }),
    );
    actions.push({
      label: pick(lang, { ml: "ഓർഡർ ചെയ്യാം", manglish: "Order Now", en: "Order Now" }),
      type: "scroll",
      target: "#menu",
    });
  }

  if (thanksMatch && parts.length === 0) {
    parts.push(
      pick(lang, {
        ml: "സന്തോഷം! എപ്പോഴെങ്കിലും ബിരിയാണി വേണമെന്നുണ്ടെങ്കിൽ ചോദിച്ചാൽ മതി. നല്ലൊരു ദിവസം ആശംസിക്കുന്നു!",
        manglish: "Santhosham! Eppozhenkilum biriyani venamennundenkil chodichaal mathi. Have a great day!",
        en: "You're very welcome! Let me know anytime you're craving hot Kerala Chicken Biriyani. Have a great day!",
      }),
    );
  }

  // Smart fallback when nothing matched
  if (parts.length === 0) {
    parts.push(
      pick(lang, {
        ml: `നല്ല ചോദ്യം! അതിന് ഏറ്റവും കൃത്യമായ മറുപടി നൽകാൻ WhatsApp വഴി നമ്മുടെ ടീമുമായി ബന്ധപ്പെടാം. അതുവരെ വില (${formatINR(unitPrice)}), ഇന്നത്തെ ലഭ്യത, ഡെലിവറി, സമയം (${openTime}–${closeTime}), പാർട്ടി ഓർഡറുകൾ എന്നിവ ഇവിടെ ചോദിക്കാം.`,
        manglish: `Nalla chodyam! Athinu exact answer tharan WhatsApp vazhi team-umaayi bandhappettam. Ivde price (${formatINR(unitPrice)}), availability, delivery, timing (${openTime}–${closeTime}), party orders okke chodikkam.`,
        en: `Great question! For the most accurate answer, tap WhatsApp below to send it straight to our kitchen team. I can also help instantly with prices (${formatINR(unitPrice)}), today's availability, delivery, hours (${openTime}–${closeTime}), or party orders.`,
      }),
    );
    actions.push({ label: "WhatsApp", type: "whatsapp", href: waHref });
    actions.push({
      label: pick(lang, { ml: "വിളിക്കുക", manglish: "Call", en: "Call Us" }),
      type: "call",
      href: telHref,
    });
  }

  return {
    reply: parts.join("\n\n"),
    lang,
    actions: dedupeActions(actions),
    suggestions: getDefaultSuggestions(lang),
  };
}
