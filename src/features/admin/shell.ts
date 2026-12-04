import { accessFor, type AdminRole } from "./access";
import { ADMIN_NAV } from "./navigation";

// The admin shell's logic, kept free of React so it can be tested directly: breadcrumbs from the
// URL (ADM-01) and keyboard shortcuts (ADM-29). Labels come from ADMIN_NAV, the same source as
// the sidebar and the command palette, so the three never disagree.

export interface Crumb {
  label: string;
  href: string;
}

const OVERVIEW: Crumb = { label: "Overview", href: "/admin" };

/** Words for path segments below a module ("/admin/settings/team" → "Team"). */
const SEGMENT_LABELS: Record<string, string> = {
  new: "New",
  movements: "Stock movements",
  team: "Team",
  faqs: "FAQs",
  testimonials: "Testimonials",
  "ui-kit": "UI kit",
};

const MODULES = ADMIN_NAV.flatMap((group) => group.items).filter((item) => item.href !== "/admin");

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment; // a malformed escape in a hand-typed URL: show it as typed
  }
}

/** Overview, then the module, then each deeper segment; the last crumb is the current page. */
export function adminCrumbs(pathname: string): Crumb[] {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === "/admin" || !path.startsWith("/admin/")) return [OVERVIEW];

  const module = MODULES.filter(
    (item) => path === item.href || path.startsWith(`${item.href}/`),
  ).sort((a, b) => b.href.length - a.href.length)[0];
  const crumbs = [OVERVIEW];
  let href = "/admin";
  if (module) {
    crumbs.push({ label: module.label, href: module.href });
    href = module.href;
  }
  for (const segment of path.slice(href.length).split("/").filter(Boolean)) {
    href = `${href}/${segment}`;
    crumbs.push({ label: SEGMENT_LABELS[segment] ?? decode(segment), href });
  }
  return crumbs;
}

// ---------------------------------------------------------------------------
// Keyboard shortcuts
// ---------------------------------------------------------------------------

/** "g" then a key goes to a module, like Gmail and GitHub. */
export const GO_TO: readonly { key: string; href: string; label: string }[] = [
  { key: "h", href: "/admin", label: "Overview" },
  { key: "o", href: "/admin/orders", label: "Orders" },
  { key: "p", href: "/admin/products", label: "Products" },
  { key: "i", href: "/admin/inventory", label: "Inventory" },
  { key: "c", href: "/admin/customers", label: "Customers" },
  { key: "m", href: "/admin/messages", label: "Messages" },
  { key: "a", href: "/admin/analytics", label: "Analytics" },
];

/** How long "g" waits for its second key. */
export const GO_TO_TIMEOUT_MS = 1_500;

export type ShortcutAction =
  { type: "palette" } | { type: "help" } | { type: "go"; href: string } | { type: "await-go" };

export interface ShortcutKey {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  /** Whether focus is in a text field, select or editable element. */
  inField: boolean;
}

/** The go-to keys a role may use: staff don't get shortcuts to owner-only pages. */
export function goToFor(role: AdminRole) {
  return GO_TO.filter((target) => accessFor(role, target.href) !== "none");
}

/**
 * What a key press does in the admin. Ctrl/⌘+K works everywhere, even while typing; the
 * single-key shortcuts only work outside text fields, so they never eat a typed letter.
 */
export function shortcutFor(
  press: ShortcutKey,
  awaitingGo: boolean,
  role: AdminRole,
): ShortcutAction | null {
  const key = press.key.toLowerCase();
  if ((press.ctrlKey || press.metaKey) && !press.altKey && key === "k") return { type: "palette" };
  if (press.inField || press.ctrlKey || press.metaKey || press.altKey) return null;
  if (awaitingGo) {
    const target = goToFor(role).find((candidate) => candidate.key === key);
    return target ? { type: "go", href: target.href } : null;
  }
  if (press.key === "/") return { type: "palette" };
  if (press.key === "?") return { type: "help" };
  if (key === "g") return { type: "await-go" };
  return null;
}
