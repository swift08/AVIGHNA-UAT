import { supabase } from "./supabase";
import { isDemoAuthEnabled } from "./demo-auth";

export type RoleType = "super_admin" | "sales" | "supervisor" | "accounts" | "logistics" | "custom";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: RoleType;
  roleName: string;
  initials: string;
  company: string;
  permissions: string[];
  overrides?: {
    grant?: string[];
    deny?: string[];
  };
}

export const ROLE_NAMES: Record<RoleType, string> = {
  super_admin: "Owner / Super Admin",
  sales: "Sales Executive",
  supervisor: "Supervisor",
  /** @deprecated Merged into Supervisor — kept for legacy logins / metadata. */
  accounts: "Supervisor",
  /** Internally still `logistics` for DB/metadata compatibility. */
  logistics: "Warehouse Manager",
  custom: "Custom access",
};

/** Accounts was merged into Supervisor; normalize legacy role strings. */
export function normalizeStaffRole(role: RoleType): RoleType {
  return role === "accounts" ? "supervisor" : role;
}

export type AccessFeature = {
  id: string;
  name: string;
  description: string;
  permissions: string[];
};

/** Screens an owner can grant to a login. A login can have more than one. */
export const ACCESS_FEATURES: AccessFeature[] = [
  {
    id: "tasks",
    name: "My work",
    description: "View and assign tasks",
    permissions: ["tasks.view", "tasks.manage"],
  },
  {
    id: "leads",
    name: "Leads",
    description: "Pipeline, add leads, and convert customers",
    permissions: ["leads.view", "leads.manage", "leads.convert"],
  },
  {
    id: "customers",
    name: "Customers",
    description: "View and edit customers",
    permissions: ["customers.view", "customers.manage"],
  },
  {
    id: "suppliers",
    name: "Suppliers",
    description: "View and edit supplier profiles",
    permissions: ["suppliers.view", "suppliers.manage"],
  },
  {
    id: "field_visits",
    name: "Field visits",
    description: "Schedule visits and log GPS or audio",
    permissions: ["field_visits.view", "field_visits.schedule", "field_visits.conduct"],
  },
  {
    id: "orders",
    name: "Orders",
    description: "View, create, and edit orders",
    permissions: ["orders.view", "orders.create", "orders.edit"],
  },
  {
    id: "order_approval",
    name: "Order approval",
    description: "Approve orders for dispatch",
    permissions: ["orders.view", "orders.approve"],
  },
  {
    id: "inventory",
    name: "Inventory",
    description: "View stock and approve adjustments",
    permissions: ["inventory.view", "inventory.adjust", "inventory.shortage_approve"],
  },
  {
    id: "purchases",
    name: "Purchases",
    description: "Create, approve, and receive purchase orders",
    permissions: ["purchases.view", "purchases.create", "purchases.approve", "purchases.receive"],
  },
  {
    id: "logistics",
    name: "Warehouse",
    description: "Warehouse desk: release orders for delivery with a photo",
    permissions: [
      "logistics.view",
      "logistics.dispatch",
      "logistics.deliver",
      "orders.view",
      "tasks.view",
      "customers.view",
    ],
  },
  {
    id: "invoices",
    name: "Invoices",
    description: "Invoices and payment collection",
    permissions: [
      "invoices.view",
      "invoices.generate",
      "payments.record",
      "orders.view",
      "customers.view",
      "finance.view_amounts",
    ],
  },
  {
    id: "collections",
    name: "Payment collections",
    description: "View payments due and record field collections",
    permissions: ["invoices.view", "payments.record", "customers.view", "orders.view"],
  },
  {
    id: "analytics",
    name: "Analytics",
    description: "Revenue and performance charts",
    permissions: ["analytics.view", "finance.view_amounts"],
  },
  {
    id: "credit",
    name: "Credit control",
    description: "Limits, days, and credit or debit notes",
    permissions: ["credit.view"],
  },
  {
    id: "administration",
    name: "Administration",
    description: "Companies, team logins, and fleet",
    permissions: ["admin.manage", "audit.view"],
  },
];

const FEATURE_IDS = new Set(ACCESS_FEATURES.map((feature) => feature.id));

export function parseFeatureIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is string => typeof id === "string" && FEATURE_IDS.has(id));
}

export function permissionsForFeatures(featureIds: string[]): string[] {
  const granted = new Set<string>();
  for (const id of parseFeatureIds(featureIds)) {
    const feature = ACCESS_FEATURES.find((item) => item.id === id);
    feature?.permissions.forEach((permission) => granted.add(permission));
  }
  return [...granted];
}

export function featureLabel(featureIds: string[]) {
  const names = parseFeatureIds(featureIds).map(
    (id) => ACCESS_FEATURES.find((feature) => feature.id === id)?.name || id,
  );
  return names.join(", ");
}

/** Fixed staff roles — never rewrite these to "custom" when editing the permission matrix. */
export const FIXED_STAFF_ROLES: RoleType[] = [
  "super_admin",
  "sales",
  "supervisor",
  "accounts",
  "logistics",
];

export function isFixedStaffRole(role: string | undefined | null): role is RoleType {
  return typeof role === "string" && FIXED_STAFF_ROLES.includes(role as RoleType);
}

/** Default feature matrix for a base role (editable without changing the role). */
export function defaultFeaturesForRole(role: RoleType): string[] {
  switch (role) {
    case "sales":
      return ["leads", "customers", "field_visits", "orders", "collections", "tasks", "inventory"];
    case "logistics":
      return ["logistics", "tasks"];
    case "accounts":
      // Legacy alias — same feature pack as supervisor
      return defaultFeaturesForRole("supervisor");
    case "supervisor":
      return [
        "orders",
        "order_approval",
        "inventory",
        "leads",
        "customers",
        "field_visits",
        "tasks",
        "logistics",
        "invoices",
        "suppliers",
        "purchases",
        "collections",
        "analytics",
      ];
    case "super_admin":
      return ACCESS_FEATURES.map((f) => f.id);
    default:
      return [];
  }
}

/**
 * Legacy helper: infer a role from features only when metadata has no fixed role.
 * Prefer keeping an explicit sales/logistics/accounts/supervisor/super_admin label.
 */
export function roleForFeatures(featureIds: string[]): RoleType {
  const features = parseFeatureIds(featureIds);
  if (!features.length) return "custom";
  if (features.every((id) => id === "logistics" || id === "tasks")) return "logistics";
  const salesFeatures = new Set(defaultFeaturesForRole("sales"));
  if (
    features.every((id) => salesFeatures.has(id)) &&
    features.some((id) => id === "field_visits" || id === "leads" || id === "orders")
  ) {
    return "sales";
  }
  // Legacy accounts-only feature packs resolve to supervisor (roles are merged).
  if (features.includes("invoices") && features.includes("purchases")) {
    return "supervisor";
  }
  return "custom";
}

export function featuresCreatorCanAssign(role: RoleType | undefined): string[] {
  if (role === "super_admin") return ACCESS_FEATURES.map((feature) => feature.id);
  // Supervisors can propose feature access; Super Admin must approve before the login is active.
  if (role === "supervisor") {
    return ACCESS_FEATURES.filter((feature) => feature.id !== "administration").map(
      (feature) => feature.id,
    );
  }
  return [];
}

export function rolesCreatorCanAssign(role: RoleType | undefined): RoleType[] {
  if (role === "super_admin") {
    return ["sales", "logistics", "supervisor", "super_admin"];
  }
  // Supervisors may propose fixed job roles; Super Admin still must approve.
  // Accounts is no longer assignable — merged into supervisor.
  if (role === "supervisor") {
    return ["sales", "logistics", "supervisor"];
  }
  return [];
}

export function profileFromAuth(user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
}): UserProfile | null {
  const rawRole = user.user_metadata?.["role"];
  const features = parseFeatureIds(user.user_metadata?.["features"]);
  // Sticky base role: never demote sales/logistics/… to custom just because features changed.
  const rawTyped: RoleType | null = isFixedStaffRole(typeof rawRole === "string" ? rawRole : null)
    ? (rawRole as RoleType)
    : features.length
      ? roleForFeatures(features)
      : typeof rawRole === "string" && rawRole in ROLE_PERMISSIONS
        ? (rawRole as RoleType)
        : null;
  if (!rawTyped) return null;
  const typed = normalizeStaffRole(rawTyped);
  const name = String(user.user_metadata?.["full_name"] || user.email || "User");
  const initials =
    name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "NA";
  return {
    id: user.id,
    name,
    email: user.email || "",
    phone: String(user.user_metadata?.["phone"] || ""),
    role: typed,
    roleName: ROLE_NAMES[typed],
    initials,
    company: String(user.user_metadata?.["company"] || "all"),
    // Feature matrix overlays permissions; role label stays fixed (accounts → supervisor).
    permissions: features.length
      ? permissionsForFeatures(features)
      : [...ROLE_PERMISSIONS[typed]],
  };
}

export const ROLE_PERMISSIONS: Record<RoleType, string[]> = {
  super_admin: ["*"],
  sales: [
    "orders.view",
    "orders.create",
    "leads.view",
    "leads.manage",
    "leads.convert",
    "customers.view",
    "customers.manage",
    "field_visits.view",
    "field_visits.schedule",
    "field_visits.conduct",
    "tasks.view",
    "inventory.view",
    "invoices.view",
    "payments.record",
  ],
  // Supervisor = former supervisor + accounts (procurement, invoices, payments, amounts)
  supervisor: [
    "orders.view",
    "orders.create",
    "orders.edit",
    "orders.approve",
    "leads.view",
    "leads.manage",
    "leads.convert",
    "inventory.view",
    "inventory.adjust",
    "inventory.shortage_approve",
    "logistics.view",
    "tasks.view",
    "tasks.manage",
    "field_visits.view",
    "customers.view",
    "purchases.view",
    "purchases.create",
    "purchases.receive",
    "invoices.view",
    "invoices.generate",
    "payments.record",
    "finance.view_amounts",
    "suppliers.view",
    "suppliers.manage",
    "analytics.view",
  ],
  /** @deprecated Alias of supervisor — do not assign to new logins. */
  accounts: [
    "orders.view",
    "orders.create",
    "orders.edit",
    "orders.approve",
    "leads.view",
    "leads.manage",
    "leads.convert",
    "inventory.view",
    "inventory.adjust",
    "inventory.shortage_approve",
    "logistics.view",
    "tasks.view",
    "tasks.manage",
    "field_visits.view",
    "customers.view",
    "purchases.view",
    "purchases.create",
    "purchases.receive",
    "invoices.view",
    "invoices.generate",
    "payments.record",
    "finance.view_amounts",
    "suppliers.view",
    "suppliers.manage",
    "analytics.view",
  ],
  logistics: [
    "logistics.view",
    "logistics.dispatch",
    "logistics.deliver",
    "orders.view",
    "tasks.view",
    "customers.view",
  ],
  custom: [],
};

export const PERMISSION_LABELS: Record<string, { name: string; module: string }> = {
  "orders.view": { name: "View Orders", module: "Orders" },
  "orders.create": { name: "Create Orders", module: "Orders" },
  "orders.edit": { name: "Edit Orders", module: "Orders" },
  "orders.approve": { name: "Approve Orders", module: "Orders" },
  "inventory.view": { name: "View Inventory", module: "Inventory" },
  "inventory.adjust": { name: "Add / Adjust Stock", module: "Inventory" },
  "inventory.shortage_approve": { name: "Approve Stock Shortages", module: "Inventory" },
  "purchases.view": { name: "View Purchase Orders", module: "Procurement" },
  "purchases.create": { name: "Create Purchase Order", module: "Procurement" },
  "purchases.approve": { name: "Approve Purchase Order", module: "Procurement" },
  "purchases.receive": { name: "Receive Goods to Stock", module: "Procurement" },
  "invoices.view": { name: "View Invoices", module: "Finance" },
  "invoices.generate": { name: "Generate Invoices", module: "Finance" },
  "payments.record": { name: "Record Payments", module: "Finance" },
  "finance.view_amounts": { name: "View Revenue & Amounts", module: "Finance" },
  "logistics.view": { name: "View Warehouse Orders", module: "Warehouse" },
  "logistics.dispatch": { name: "Release Orders for Delivery", module: "Warehouse" },
  "logistics.deliver": { name: "Confirm Warehouse Releases", module: "Warehouse" },
  "leads.view": { name: "View Lead Pipeline", module: "CRM" },
  "leads.manage": { name: "Add & Manage Leads", module: "CRM" },
  "leads.convert": { name: "Convert Leads to Customers", module: "CRM" },
  "customers.view": { name: "View Customers", module: "CRM" },
  "customers.manage": { name: "Add & Edit Customers", module: "CRM" },
  "suppliers.view": { name: "View Suppliers", module: "Procurement" },
  "suppliers.manage": { name: "Add & Edit Suppliers", module: "Procurement" },
  "field_visits.view": { name: "View Field Visits", module: "Field Operations" },
  "field_visits.schedule": { name: "Schedule Field Visits", module: "Field Operations" },
  "field_visits.conduct": { name: "Log Visits & Record Audio/GPS", module: "Field Operations" },
  "tasks.view": { name: "View Tasks", module: "Work" },
  "tasks.manage": { name: "Assign & Create Tasks", module: "Work" },
  "analytics.view": { name: "View Analytics", module: "Analytics" },
  "credit.view": { name: "Credit Control", module: "Credit" },
  "admin.manage": { name: "System Administration", module: "Admin" },
  "audit.view": { name: "View Audit Trail", module: "Audit" },
};

/** Public demo user directory (no passwords). Used for role labels / switcher UI. */
export const SYSTEM_USERS: UserProfile[] = [
  {
    id: "55555555-5555-5555-5555-555555555555",
    name: "Harshith (Owner)",
    email: "owner@avighna.com",
    phone: "+91 98450 55667",
    role: "super_admin",
    roleName: "Owner / Super Admin",
    initials: "HA",
    company: "all",
    permissions: ["*"],
  },
  {
    id: "11111111-1111-1111-1111-111111111111",
    name: "Ravi Kumar",
    email: "sales@avighna.com",
    phone: "+91 98450 11223",
    role: "sales",
    roleName: "Sales Executive",
    initials: "RK",
    company: "asian",
    permissions: ROLE_PERMISSIONS.sales,
  },
  {
    id: "44444444-4444-4444-4444-444444444444",
    name: "Arun Nair",
    email: "supervisor@avighna.com",
    phone: "+91 98450 44556",
    role: "supervisor",
    roleName: "Supervisor",
    initials: "AN",
    company: "atharva",
    permissions: ROLE_PERMISSIONS.supervisor,
  },
  {
    id: "22222222-2222-2222-2222-222222222222",
    name: "Suresh Rao",
    email: "accounts@avighna.com",
    phone: "+91 98450 22334",
    role: "accounts",
    roleName: ROLE_NAMES.supervisor,
    initials: "SR",
    company: "avighna",
    permissions: ROLE_PERMISSIONS.supervisor,
  },
  {
    id: "33333333-3333-3333-3333-333333333333",
    name: "Mahesh Patel",
    email: "logistics@avighna.com",
    phone: "+91 98450 33445",
    role: "logistics",
    roleName: ROLE_NAMES.logistics,
    initials: "MP",
    company: "ganesh",
    permissions: ROLE_PERMISSIONS.logistics,
  },
];

/** @deprecated passwords removed from public profile — use demo credential store when enabled */
export type SystemUserWithPassword = UserProfile & { defaultPassword?: string };

function demoCredentialStore(): Record<
  string,
  { role: RoleType; defaultPass: string; name: string }
> {
  if (!isDemoAuthEnabled()) return {};
  return {
    "admin@avighnya.local": { role: "super_admin", defaultPass: "admin123", name: "Super Admin" },
    "owner@avighnya.local": {
      role: "super_admin",
      defaultPass: "owner123",
      name: "Harshith (Owner)",
    },
    "sales@avighnya.local": { role: "sales", defaultPass: "sales123", name: "Ravi Kumar" },
    "accounts@avighnya.local": {
      role: "accounts",
      defaultPass: "accounts123",
      name: "Suresh Rao",
    },
    "supervisor@avighnya.local": {
      role: "supervisor",
      defaultPass: "super123",
      name: "Arun Nair",
    },
    "logistics@avighnya.local": {
      role: "logistics",
      defaultPass: "logistics123",
      name: "Mahesh Patel",
    },
    "ravi@avighnya.local": { role: "logistics", defaultPass: "driver123", name: "Ravi (Driver)" },
    "suresh@avighnya.local": {
      role: "logistics",
      defaultPass: "driver123",
      name: "Suresh (Driver)",
    },
  };
}

/** Demo aliases — empty in production unless VITE_ALLOW_DEMO_AUTH=true. */
export const DEMO_CREDENTIALS: Record<
  string,
  { role: RoleType; defaultPass: string; name: string }
> = new Proxy({} as Record<string, { role: RoleType; defaultPass: string; name: string }>, {
  get(_target, prop: string | symbol) {
    if (typeof prop !== "string") return undefined;
    return demoCredentialStore()[prop];
  },
  ownKeys() {
    return Reflect.ownKeys(demoCredentialStore());
  },
  getOwnPropertyDescriptor(_target, prop) {
    if (typeof prop !== "string") return undefined;
    const value = demoCredentialStore()[prop];
    if (!value) return undefined;
    return { configurable: true, enumerable: true, value };
  },
});

// In-memory passwords for demo/local auth only (never populated in production builds).
const userPasswords: Record<string, string> = isDemoAuthEnabled()
  ? {
      "owner@avighna.com": "Password@123",
      "admin@avighnaone.com": "Password@123",
      "sales@avighna.com": "Password@123",
      "ravi.kumar@avighnaone.com": "Password@123",
      "supervisor@avighna.com": "Password@123",
      "arun.nair@avighnaone.com": "Password@123",
      "accounts@avighna.com": "Password@123",
      "suresh.rao@avighnaone.com": "Password@123",
      "logistics@avighna.com": "Password@123",
      "mahesh.patel@avighnaone.com": "Password@123",
      "admin@avighnya.local": "admin123",
      "owner@avighnya.local": "owner123",
      "sales@avighnya.local": "sales123",
      "accounts@avighnya.local": "accounts123",
      "supervisor@avighnya.local": "super123",
      "logistics@avighnya.local": "logistics123",
      "ravi@avighnya.local": "driver123",
      "suresh@avighnya.local": "driver123",
    }
  : {};

const PERMISSION_ALIASES: Record<string, string[]> = {
  "orders.view": ["sales.view", "quotations.view"],
  "sales.view": ["orders.view"],
  "quotations.view": ["orders.view"],
  "orders.create": ["sales.create", "quotations.create"],
  "sales.create": ["orders.create"],
  "quotations.create": ["orders.create"],
  "orders.edit": ["sales.edit", "quotations.edit"],
  "sales.edit": ["orders.edit"],
  "quotations.edit": ["orders.edit"],
  "invoices.generate": ["invoices.create"],
  "invoices.create": ["invoices.generate"],
  "payments.record": ["payments.create"],
  "payments.create": ["payments.record"],
  "field_visits.conduct": ["visits.create"],
  "visits.create": ["field_visits.conduct"],
  "field_visits.view": ["visits.view"],
  "visits.view": ["field_visits.view"],
  "field_visits.schedule": ["visits.schedule"],
  "visits.schedule": ["field_visits.schedule"],
  "inventory.adjust": ["inventory.edit"],
  "inventory.edit": ["inventory.adjust"],
  "leads.manage": ["leads.create", "leads.edit"],
  "customers.manage": ["customers.create", "customers.edit"],
  "suppliers.manage": ["suppliers.create", "suppliers.edit"],
};

/** Revenue, invoice totals, catalog prices, and other ₹ amounts — supervisor (incl. former accounts) + super admin. */
export function canViewAmounts(user: UserProfile | null): boolean {
  return hasUserPermission(user, "finance.view_amounts");
}

export function hasUserPermission(user: UserProfile | null, permission: string): boolean {
  if (!user) return false;
  const role = normalizeStaffRole(user.role);

  // 1. Explicit individual user override: Deny takes absolute precedence
  if (user.overrides?.deny?.includes(permission)) return false;

  // 1b. Supervisors only review sales visits — never log or schedule them
  if (
    role === "supervisor" &&
    (permission === "field_visits.conduct" ||
      permission === "field_visits.schedule" ||
      permission === "visits.create" ||
      permission === "visits.schedule")
  ) {
    return false;
  }

  // 1b2. Sales only receives tasks — cannot create or assign
  if (role === "sales" && permission === "tasks.manage") {
    return false;
  }

  // 2. Explicit individual user override: Grant takes precedence over default role limits
  if (user.overrides?.grant?.includes(permission)) return true;

  // 3. Super Admin universal access
  if (role === "super_admin" || user.permissions.includes("*")) return true;

  // 3b. Supervisor operations oversight for logistics queue view
  if (role === "supervisor" && permission === "logistics.view") {
    return true;
  }

  // 4. Direct check
  if (user.permissions.includes(permission)) return true;

  // 5. Wildcard check (e.g., "customers.*" grants "customers.view")
  const [targetPrefix] = permission.split(".");
  if (user.permissions.includes(`${targetPrefix}.*`)) return true;

  // 6. Canonical aliases check
  const aliases = PERMISSION_ALIASES[permission] || [];
  for (const alias of aliases) {
    if (user.overrides?.deny?.includes(alias)) return false;
    if (user.overrides?.grant?.includes(alias)) return true;
    if (user.permissions.includes(alias)) return true;
    const [aliasPrefix] = alias.split(".");
    if (user.permissions.includes(`${aliasPrefix}.*`)) return true;
  }

  return false;
}

/**
 * Convenient shorthand for hasUserPermission:
 * can(user, "orders.create")
 */
export const can = hasUserPermission;

export function authenticateUser(
  emailOrRole: string,
  password?: string,
): { user: UserProfile | null; error?: string } {
  if (!isDemoAuthEnabled()) {
    return {
      user: null,
      error: "No user found with the provided credentials.",
    };
  }

  const normalized = emailOrRole.trim().toLowerCase();
  const store = demoCredentialStore();

  // Match demo credential alias (@avighnya.local)
  const demoEntry = store[normalized];
  if (demoEntry) {
    const baseUser = SYSTEM_USERS.find((u) => u.role === demoEntry.role) || SYSTEM_USERS[0];
    if (!baseUser) {
      return { user: null, error: "System user not found." };
    }
    const expectedPass = userPasswords[normalized] || demoEntry.defaultPass;

    if (password === undefined || password !== expectedPass) {
      return { user: null, error: "Incorrect password. Please try again." };
    }

    const role = normalizeStaffRole(demoEntry.role);
    const permSource =
      SYSTEM_USERS.find((u) => u.role === role) ||
      SYSTEM_USERS.find((u) => normalizeStaffRole(u.role) === role) ||
      baseUser;
    return {
      user: {
        id: baseUser.id,
        name: demoEntry.name || baseUser.name,
        email: normalized,
        phone: baseUser.phone,
        role,
        roleName: ROLE_NAMES[role],
        initials: (demoEntry.name || baseUser.name)
          .split(" ")
          .map((n) => n[0])
          .join("")
          .slice(0, 2)
          .toUpperCase(),
        company: baseUser.company,
        permissions: [...(permSource?.permissions || ROLE_PERMISSIONS[role])],
      },
    };
  }

  // Match by role or email in SYSTEM_USERS (password required — no passwordless role switch)
  const found = SYSTEM_USERS.find(
    (u) =>
      u.email.toLowerCase() === normalized ||
      u.role.toLowerCase() === normalized ||
      u.name.toLowerCase().includes(normalized),
  );

  if (!found) {
    return { user: null, error: "No user found with the provided credentials." };
  }

  const validPass = userPasswords[found.email];
  if (!validPass || password === undefined || password !== validPass) {
    return { user: null, error: "Incorrect password. Please try again." };
  }

  const role = normalizeStaffRole(found.role);
  const permSource =
    SYSTEM_USERS.find((u) => u.role === role) || found;
  return {
    user: {
      id: found.id,
      name: found.name,
      email: found.email,
      phone: found.phone,
      role,
      roleName: ROLE_NAMES[role],
      initials: found.initials,
      company: found.company,
      permissions: [...(permSource.permissions || ROLE_PERMISSIONS[role])],
    },
  };
}

/** Passwordless role switch — DEV/demo only. */
export function authenticateAsRole(role: RoleType): { user: UserProfile | null; error?: string } {
  if (!isDemoAuthEnabled()) {
    return { user: null, error: "Role switching is disabled." };
  }
  const target = normalizeStaffRole(role);
  const found =
    SYSTEM_USERS.find((u) => u.role === target) ||
    SYSTEM_USERS.find((u) => u.role === role);
  if (!found) return { user: null, error: "Unknown role." };
  return {
    user: {
      ...found,
      role: target,
      roleName: ROLE_NAMES[target],
      permissions: [...ROLE_PERMISSIONS[target]],
    },
  };
}

export async function changeUserPassword(
  user: UserProfile,
  currentPass: string,
  newPass: string,
): Promise<{ success: boolean; message: string }> {
  if (!newPass || newPass.length < 6) {
    return { success: false, message: "New password must be at least 6 characters long." };
  }

  // Prefer Supabase Auth password change for real sessions.
  const { data: sessionData } = await supabase.auth.getUser();
  if (sessionData.user) {
    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email: sessionData.user.email || user.email,
      password: currentPass,
    });
    if (reauthError) {
      return { success: false, message: "Current password is incorrect." };
    }
    const { error } = await supabase.auth.updateUser({ password: newPass });
    if (error) return { success: false, message: error.message };
  } else if (isDemoAuthEnabled()) {
    const validPass = userPasswords[user.email];
    if (!validPass || currentPass !== validPass) {
      return { success: false, message: "Current password is incorrect." };
    }
    userPasswords[user.email] = newPass;
  } else {
    return { success: false, message: "Authentication required to change password." };
  }

  // Record audit log to Supabase
  try {
    await supabase.from("audit_logs").insert({
      user_name: user.name,
      company_id: user.company === "all" ? null : user.company,
      module: "security",
      action: "password_change",
      record_id: user.id,
      description: `User ${user.name} (${user.roleName}) successfully changed their account password.`,
    });
  } catch (err) {
    console.warn("Security audit log write notice:", err);
  }

  return { success: true, message: "Password updated successfully!" };
}
