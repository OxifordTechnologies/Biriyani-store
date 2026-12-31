import type { UserRole } from "@/db/schema";

export type Permission =
  | "dashboard:view"
  | "orders:view"
  | "orders:manage"
  | "menu:manage"
  | "inventory:manage"
  | "recipes:manage"
  | "expenses:view"
  | "expenses:manage"
  | "sales:view"
  | "sales:create"
  | "sales:manage"
  | "profit:view"
  | "analytics:view"
  | "insights:view"
  | "customers:view"
  | "marketing:manage"
  | "party:manage"
  | "notifications:view"
  | "settings:manage"
  | "users:manage"
  | "audit:view";

const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  super_admin: new Set<Permission>([
    "dashboard:view",
    "orders:view",
    "orders:manage",
    "menu:manage",
    "inventory:manage",
    "recipes:manage",
    "expenses:view",
    "expenses:manage",
    "sales:view",
    "sales:create",
    "sales:manage",
    "profit:view",
    "analytics:view",
    "insights:view",
    "customers:view",
    "marketing:manage",
    "party:manage",
    "notifications:view",
    "settings:manage",
    "users:manage",
    "audit:view",
  ]),
  manager: new Set<Permission>([
    "dashboard:view",
    "orders:view",
    "orders:manage",
    "menu:manage",
    "inventory:manage",
    "recipes:manage",
    "expenses:view",
    "expenses:manage",
    "sales:view",
    "sales:create",
    "analytics:view",
    "insights:view",
    "customers:view",
    "marketing:manage",
    "party:manage",
    "notifications:view",
  ]),
  staff: new Set<Permission>([
    "dashboard:view",
    "orders:view",
    "orders:manage",
    "sales:create",
    "notifications:view",
  ]),
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function getPermissionsForRole(role: UserRole): Permission[] {
  return [...(ROLE_PERMISSIONS[role] ?? [])];
}

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  manager: "Manager",
  staff: "Staff",
};

export interface AdminNavItem {
  href: string;
  label: string;
  group: "Operations" | "Finance" | "Growth" | "System";
  permission: Permission;
  icon:
    | "layout"
    | "orders"
    | "menu"
    | "inventory"
    | "recipes"
    | "expenses"
    | "sales"
    | "profit"
    | "analytics"
    | "insights"
    | "customers"
    | "marketing"
    | "party"
    | "notifications"
    | "users"
    | "settings";
  phase?: number;
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { href: "/admin", label: "Overview", group: "Operations", permission: "dashboard:view", icon: "layout" },
  { href: "/admin/orders", label: "Orders", group: "Operations", permission: "orders:view", icon: "orders", phase: 4 },
  { href: "/admin/menu", label: "Food Menu", group: "Operations", permission: "menu:manage", icon: "menu", phase: 4 },
  { href: "/admin/inventory", label: "Inventory & Stock", group: "Operations", permission: "inventory:manage", icon: "inventory", phase: 3 },
  { href: "/admin/recipes", label: "Recipes & Costing", group: "Operations", permission: "recipes:manage", icon: "recipes", phase: 3 },
  { href: "/admin/expenses", label: "Expenses", group: "Finance", permission: "expenses:view", icon: "expenses", phase: 3 },
  { href: "/admin/daily-uploads", label: "Daily Uploads", group: "Finance", permission: "expenses:view", icon: "inventory", phase: 3 },
  { href: "/admin/sales", label: "Sales & Offline", group: "Finance", permission: "sales:create", icon: "sales", phase: 3 },
  { href: "/admin/profit-loss", label: "Profit & Loss", group: "Finance", permission: "profit:view", icon: "profit", phase: 5 },
  { href: "/admin/analytics", label: "Sales Analytics", group: "Finance", permission: "analytics:view", icon: "analytics", phase: 5 },
  { href: "/admin/insights", label: "Business Insights", group: "Growth", permission: "insights:view", icon: "insights", phase: 6 },
  { href: "/admin/customers", label: "Customers", group: "Growth", permission: "customers:view", icon: "customers", phase: 6 },
  { href: "/admin/marketing", label: "Offers & Banners", group: "Growth", permission: "marketing:manage", icon: "marketing", phase: 6 },
  { href: "/admin/party-orders", label: "Party Orders", group: "Growth", permission: "party:manage", icon: "party", phase: 6 },
  { href: "/admin/notifications", label: "Notifications", group: "System", permission: "notifications:view", icon: "notifications", phase: 6 },
  { href: "/admin/users", label: "Staff & Audit", group: "System", permission: "users:manage", icon: "users" },
  { href: "/admin/settings", label: "Website Settings", group: "System", permission: "settings:manage", icon: "settings" },
];
