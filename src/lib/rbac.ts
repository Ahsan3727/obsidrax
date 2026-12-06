export type AdminRole = "owner" | "finance" | "support";
export type UserRole = AdminRole | "member";

export type Permission =
  | "dash"
  | "users"
  | "users.edit"
  | "tx"
  | "promo"
  | "give"
  | "announce"
  | "support"
  | "parrot"
  | "parrot.edit"
  | "network"
  | "network.edit"
  | "analytics"
  | "audit"
  | "settings";

export const ADMIN_ROLES: Record<AdminRole, { label: string; description: string }> = {
  owner: {
    label: "Owner",
    description: "Full access to every section, settings and team",
  },
  finance: {
    label: "Finance",
    description: "Users, promo codes, analytics, reference pages and audit log",
  },
  support: {
    label: "Support",
    description: "Tickets, announcements, giveaways, reference pages and read-only users",
  },
};

const ROLE_PERMISSIONS: Record<AdminRole, Permission[]> = {
  owner: [
    "dash",
    "users",
    "users.edit",
    "tx",
    "promo",
    "give",
    "announce",
    "support",
    "parrot",
    "parrot.edit",
    "network",
    "network.edit",
    "analytics",
    "audit",
    "settings",
  ],
  finance: [
    "dash",
    "users",
    "users.edit",
    "tx",
    "promo",
    "parrot",
    "network",
    "analytics",
    "audit",
  ],
  support: [
    "dash",
    "users",
    "support",
    "announce",
    "give",
    "parrot",
    "network",
  ],
};

export const PERMISSION_MATRIX: Array<{ label: string; perm: Permission }> = [
  { label: "Dashboard", perm: "dash" },
  { label: "Users (view)", perm: "users" },
  { label: "Users (edit status & notes)", perm: "users.edit" },
  { label: "Transactions (deposits & withdrawals)", perm: "tx" },
  { label: "Promo codes", perm: "promo" },
  { label: "Giveaways", perm: "give" },
  { label: "Announcements", perm: "announce" },
  { label: "Support tickets", perm: "support" },
  { label: "Parrot Lab (view)", perm: "parrot" },
  { label: "Parrot Lab (edit tiers & rates)", perm: "parrot.edit" },
  { label: "Team Network (view)", perm: "network" },
  { label: "Team Network (edit levels & rates)", perm: "network.edit" },
  { label: "Analytics", perm: "analytics" },
  { label: "Audit log", perm: "audit" },
  { label: "Settings and team", perm: "settings" },
];

export function isAdminRole(role?: string | null): role is AdminRole {
  return role === "owner" || role === "finance" || role === "support";
}

export function can(role: string | null | undefined, perm: Permission): boolean {
  if (!isAdminRole(role)) return false;
  return ROLE_PERMISSIONS[role].includes(perm);
}
