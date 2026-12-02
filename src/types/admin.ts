// Admin domain types (Phase 2C, ADR-016). Shapes mirror DATABASE.md so the Supabase implementation
// in Phase 5 maps rows into the same types. Type-only: importing this file costs no JavaScript.
import type { MinorUnits, OrderStatus } from "./domain";

// ---------------------------------------------------------------------------
// Enums (DATABASE.md §3, §16)
// ---------------------------------------------------------------------------

/** `inventory_reason`: the sign of `delta` follows the reason (DATABASE.md §4.3). */
export type InventoryReason =
  | "initial_stock"
  | "restock"
  | "order_reserved"
  | "order_released"
  | "mortality"
  | "damage"
  | "customer_return"
  | "count_correction";

export type ContactStatus = "new" | "in_progress" | "resolved" | "spam";

export type DocumentType = "receipt" | "invoice" | "quotation" | "credit_note" | "delivery_note";

export type DocumentStatus = "issued" | "void";

/** `analytics_event`: the counts-only shop funnel (ADR-018, BR-39). */
export type AnalyticsEvent = "product_view" | "add_to_cart" | "checkout_start" | "order_placed";

// ---------------------------------------------------------------------------
// Records (one per table row)
// ---------------------------------------------------------------------------

/** `inventory_movements`: append-only; for each variant, stock = Σ delta (DATABASE.md §4.3). */
export interface InventoryMovement {
  id: string;
  variantId: string;
  delta: number;
  reason: InventoryReason;
  balanceAfter: number;
  orderNumber: string | null;
  /** Required for mortality, damage and count corrections. */
  note: string | null;
  /** Null when the system made the change (an order reservation, for example). */
  actorId: string | null;
  createdAt: string;
}

/** Internal staff notes on an order; never shown to the customer. */
export interface OrderNote {
  id: string;
  orderNumber: string;
  body: string;
  authorId: string;
  createdAt: string;
}

/** `documents` (DATABASE.md §16.2): an immutable, gaplessly numbered snapshot (ADR-017). */
export interface BusinessDocument {
  id: string;
  docType: DocumentType;
  /** Prefix, EAT year and sequence, e.g. "INV-2026-00001" (BR-36). */
  number: string;
  sequenceYear: number;
  sequenceNumber: number;
  status: DocumentStatus;
  orderNumber: string | null;
  paymentId: string | null;
  refundId: string | null;
  sourceDocumentId: string | null;
  customerId: string | null;
  totalMinor: MinorUnits;
  /** Seller, buyer, lines and totals as at issue; validated by the C5 schema when read. */
  snapshot: unknown;
  snapshotVersion: number;
  validUntil: string | null;
  convertedOrderNumber: string | null;
  issuedAt: string;
  issuedBy: string | null;
  voidedAt: string | null;
  voidedBy: string | null;
  voidReason: string | null;
}

/** `audit_logs`: who changed what (NFR-SEC-7). `changes` holds changed fields only. */
export interface AuditEntry {
  id: string;
  actorId: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  changes: Record<string, { from: unknown; to: unknown }>;
  createdAt: string;
}

/** `analytics_daily`: one counter per EAT day, event and product (null when not product-specific). */
export interface FunnelCount {
  day: string;
  event: AnalyticsEvent;
  productId: string | null;
  count: number;
}

// ---------------------------------------------------------------------------
// Views for the admin shell (C1)
// ---------------------------------------------------------------------------

/** What the bell reports (ADM-17). Derived from orders, payments, stock and messages, not stored. */
export type AdminNotificationType = "new_order" | "payment_review" | "low_stock" | "new_message";

export interface AdminNotification {
  id: string;
  type: AdminNotificationType;
  title: string;
  detail: string;
  /** The admin page that deals with it. */
  href: string;
  at: string;
  unread: boolean;
}

export interface AdminNotificationFeed {
  items: AdminNotification[];
  unreadCount: number;
}

/** Command palette results (ADM-29): a few of each kind, best matches first. */
export interface AdminSearchResults {
  query: string;
  orders: {
    orderNumber: string;
    customerName: string;
    status: OrderStatus;
    totalMinor: MinorUnits;
    placedAt: string;
  }[];
  /** Empty for staff, who can't open customer records (ARCHITECTURE.md §6.2). */
  customers: { id: string; name: string; phone: string | null; orderCount: number }[];
  products: { id: string; name: string; categoryName: string; variantCount: number }[];
}
