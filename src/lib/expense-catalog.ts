import type { ExpenseCategory } from "@/db/schema";

export interface ExpenseSubItem {
  id: string;
  labelEn: string;
  labelMl: string;
  category: ExpenseCategory;
  defaultUnit: string;
}

export interface ExpenseGroup {
  id: string;
  emoji: string;
  labelEn: string;
  labelMl: string;
  defaultCategory: ExpenseCategory;
  items: ExpenseSubItem[];
}

export const EXPENSE_CATALOG: ExpenseGroup[] = [
  {
    id: "chicken",
    emoji: "🍗",
    labelEn: "Chicken",
    labelMl: "ചിക്കൻ",
    defaultCategory: "chicken",
    items: [
      { id: "chk-broiler", labelEn: "Broiler Chicken", labelMl: "ചിക്കൻ", category: "chicken", defaultUnit: "kg" },
      { id: "chk-whole", labelEn: "Whole Chicken", labelMl: "ഫുൾ ചിക്കൻ", category: "chicken", defaultUnit: "kg" },
      { id: "chk-leg", labelEn: "Leg / Special Piece", labelMl: "ലെഗ് പീസ്", category: "chicken", defaultUnit: "kg" },
      { id: "chk-liver", labelEn: "Liver / Gizzard", labelMl: "ലിവർ / ഗിസാർഡ്", category: "chicken", defaultUnit: "kg" },
    ],
  },
  {
    id: "beef",
    emoji: "🥩",
    labelEn: "Beef",
    labelMl: "ബീഫ്",
    defaultCategory: "beef",
    items: [
      { id: "bf-meat", labelEn: "Beef Meat", labelMl: "ബീഫ് ഇറച്ചി", category: "beef", defaultUnit: "kg" },
      { id: "bf-bone", labelEn: "Beef Bone / Nalli", labelMl: "ബീഫ് എല്ല്", category: "beef", defaultUnit: "kg" },
    ],
  },
  {
    id: "rice",
    emoji: "🍚",
    labelEn: "Rice",
    labelMl: "ബിരിയാണി അരി",
    defaultCategory: "rice",
    items: [
      { id: "rice-kaima", labelEn: "Jeerakasala / Kaima", labelMl: "ജീരകശാല അരി", category: "rice", defaultUnit: "kg" },
      { id: "rice-basmati", labelEn: "Basmati Rice", labelMl: "ബസ്മതി അരി", category: "rice", defaultUnit: "kg" },
      { id: "rice-normal", labelEn: "Normal Rice", labelMl: "സാധാരണ അരി", category: "rice", defaultUnit: "kg" },
    ],
  },
  {
    id: "vegetables",
    emoji: "🥬",
    labelEn: "Vegetables",
    labelMl: "പച്ചക്കറികൾ",
    defaultCategory: "vegetables",
    items: [
      { id: "veg-tomato", labelEn: "Tomato", labelMl: "തക്കാളി", category: "tomato", defaultUnit: "kg" },
      { id: "veg-onion", labelEn: "Onion", labelMl: "സവാള", category: "onion", defaultUnit: "kg" },
      { id: "veg-shallot", labelEn: "Small Onion", labelMl: "ചെറിയ ഉള്ളി", category: "onion", defaultUnit: "kg" },
      { id: "veg-chilli", labelEn: "Green Chilli", labelMl: "പച്ചമുളക്", category: "vegetables", defaultUnit: "kg" },
      { id: "veg-ginger", labelEn: "Ginger", labelMl: "ഇഞ്ചി", category: "vegetables", defaultUnit: "kg" },
      { id: "veg-garlic", labelEn: "Garlic", labelMl: "വെളുത്തുള്ളി", category: "vegetables", defaultUnit: "kg" },
      { id: "veg-mint", labelEn: "Mint & Coriander", labelMl: "പുതിന & മല്ലിയില", category: "vegetables", defaultUnit: "packet" },
      { id: "veg-lemon", labelEn: "Lemon", labelMl: "നാരങ്ങ", category: "vegetables", defaultUnit: "pcs" },
      { id: "veg-curryleaf", labelEn: "Curry Leaves", labelMl: "കറിവേപ്പില", category: "vegetables", defaultUnit: "packet" },
      { id: "veg-coconut", labelEn: "Coconut", labelMl: "തേങ്ങ", category: "vegetables", defaultUnit: "pcs" },
      { id: "veg-salad", labelEn: "Cucumber / Carrot", labelMl: "സാലഡ് സാധനങ്ങൾ", category: "vegetables", defaultUnit: "kg" },
    ],
  },
  {
    id: "spices",
    emoji: "🌶️",
    labelEn: "Masala & Spices",
    labelMl: "മസാല",
    defaultCategory: "spices_masala",
    items: [
      { id: "sp-bmasala", labelEn: "Biryani Masala", labelMl: "ബിരിയാണി മസാല", category: "spices_masala", defaultUnit: "packet" },
      { id: "sp-garam", labelEn: "Garam Masala", labelMl: "ഗരം മസാല", category: "spices_masala", defaultUnit: "packet" },
      { id: "sp-ghee", labelEn: "Ghee", labelMl: "നെയ്യ്", category: "spices_masala", defaultUnit: "L" },
      { id: "sp-curd", labelEn: "Curd", labelMl: "തൈര്", category: "spices_masala", defaultUnit: "packet" },
      { id: "sp-cashew", labelEn: "Cashew & Raisins", labelMl: "കശുവണ്ടി & മുന്തിരി", category: "spices_masala", defaultUnit: "g" },
      { id: "sp-powder", labelEn: "Chilli / Turmeric", labelMl: "മുളക് / മഞ്ഞൾപൊടി", category: "spices_masala", defaultUnit: "packet" },
      { id: "sp-whole", labelEn: "Whole Spices", labelMl: "ഏലക്ക / ഗ്രാമ്പൂ / പട്ട", category: "spices_masala", defaultUnit: "g" },
      { id: "sp-salt", labelEn: "Salt", labelMl: "ഉപ്പ്", category: "spices_masala", defaultUnit: "packet" },
      { id: "sp-rose", labelEn: "Rose Water / Essence", labelMl: "റോസ് വാട്ടർ / എസ്സെൻസ്", category: "spices_masala", defaultUnit: "pcs" },
    ],
  },
  {
    id: "oil",
    emoji: "🛢️",
    labelEn: "Oil",
    labelMl: "പാചക എണ്ണ",
    defaultCategory: "cooking_oil",
    items: [
      { id: "oil-sun", labelEn: "Sunflower Oil", labelMl: "സൺഫ്ലവർ എണ്ണ", category: "cooking_oil", defaultUnit: "L" },
      { id: "oil-palm", labelEn: "Palm Oil", labelMl: "പാം ഓയിൽ", category: "cooking_oil", defaultUnit: "L" },
      { id: "oil-coco", labelEn: "Coconut Oil", labelMl: "വെളിച്ചെണ്ണ", category: "cooking_oil", defaultUnit: "L" },
    ],
  },
  {
    id: "packaging",
    emoji: "📦",
    labelEn: "Packaging",
    labelMl: "പാക്കിംഗ്",
    defaultCategory: "packaging_boxes",
    items: [
      { id: "pk-750", labelEn: "Biryani Box 750ml", labelMl: "ബിരിയാണി ബോക്സ് 750ml", category: "packaging_boxes", defaultUnit: "pcs" },
      { id: "pk-1000", labelEn: "Biryani Box 1000ml", labelMl: "ബിരിയാണി ബോക്സ് 1000ml", category: "packaging_boxes", defaultUnit: "pcs" },
      { id: "pk-cup", labelEn: "Raita / Pickle Cup", labelMl: "ചട്ണി / അച്ചാർ കപ്പ്", category: "packaging_boxes", defaultUnit: "pcs" },
      { id: "pk-foil", labelEn: "Parcel Paper / Foil", labelMl: "പാർസൽ പേപ്പർ / ഫോയിൽ", category: "packaging_boxes", defaultUnit: "packet" },
      { id: "pk-bags", labelEn: "Carry Bags", labelMl: "ക്യാരി ബാഗ്", category: "carry_bags", defaultUnit: "packet" },
    ],
  },
  {
    id: "gas_power",
    emoji: "🔥",
    labelEn: "Gas & Power",
    labelMl: "ഗ്യാസ് & കറന്റ്",
    defaultCategory: "gas",
    items: [
      { id: "gp-comm", labelEn: "Commercial Gas", labelMl: "കമേഴ്സ്യൽ ഗ്യാസ്", category: "gas", defaultUnit: "cylinder" },
      { id: "gp-dom", labelEn: "Domestic Gas", labelMl: "ഗ്യാസ് സിലിണ്ടർ", category: "gas", defaultUnit: "cylinder" },
      { id: "gp-elec", labelEn: "Electricity Bill", labelMl: "കറന്റ് ബിൽ", category: "electricity", defaultUnit: "unit" },
    ],
  },
  {
    id: "salary",
    emoji: "👷",
    labelEn: "Salary & Wage",
    labelMl: "ശമ്പളം & കൂലി",
    defaultCategory: "labour_salary",
    items: [
      { id: "sal-cook", labelEn: "Master / Cook", labelMl: "കുക്ക് ശമ്പളം", category: "labour_salary", defaultUnit: "unit" },
      { id: "sal-helper", labelEn: "Helper", labelMl: "ഹെൽപ്പർ", category: "labour_salary", defaultUnit: "unit" },
      { id: "sal-daily", labelEn: "Daily Wage", labelMl: "ദിവസക്കൂലി", category: "labour_salary", defaultUnit: "unit" },
      { id: "sal-delivery", labelEn: "Delivery Staff", labelMl: "ഡെലിവറി സ്റ്റാഫ്", category: "labour_salary", defaultUnit: "unit" },
    ],
  },
  {
    id: "transport",
    emoji: "🚚",
    labelEn: "Travel & Delivery",
    labelMl: "യാത്ര & ഡെലിവറി",
    defaultCategory: "transportation",
    items: [
      { id: "tr-auto", labelEn: "Auto / Tempo", labelMl: "ഓട്ടോ / വണ്ടി കൂലി", category: "transportation", defaultUnit: "unit" },
      { id: "tr-fuel", labelEn: "Petrol / Diesel", labelMl: "പെട്രോൾ / ഡീസൽ", category: "transportation", defaultUnit: "L" },
      { id: "tr-del", labelEn: "Delivery Charge", labelMl: "ഡെലിവറി ചാർജ്", category: "delivery_charges", defaultUnit: "unit" },
    ],
  },
  {
    id: "other",
    emoji: "🧾",
    labelEn: "Other",
    labelMl: "മറ്റുള്ളവ",
    defaultCategory: "other",
    items: [
      { id: "oth-clean", labelEn: "Cleaning Items", labelMl: "ക്ലീനിംഗ് സാധനങ്ങൾ", category: "maintenance", defaultUnit: "unit" },
      { id: "oth-repair", labelEn: "Kitchen Repair", labelMl: "റിപ്പയർ", category: "maintenance", defaultUnit: "unit" },
      { id: "oth-ads", labelEn: "Poster / Ads", labelMl: "പരസ്യം / മാർക്കറ്റിംഗ്", category: "marketing", defaultUnit: "unit" },
      { id: "oth-misc", labelEn: "Misc Expense", labelMl: "മറ്റ് ചെലവ്", category: "other", defaultUnit: "unit" },
    ],
  },
];

export function findGroupForCategory(category: ExpenseCategory): ExpenseGroup {
  return (
    EXPENSE_CATALOG.find(
      (g) =>
        g.defaultCategory === category ||
        g.items.some((item) => item.category === category),
    ) ?? EXPENSE_CATALOG[EXPENSE_CATALOG.length - 1]
  );
}
