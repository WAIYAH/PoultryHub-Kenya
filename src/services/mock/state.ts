// The mock data source's "database": everything the demo writes (orders, payments, accounts,
// sessions, messages, and from Phase 2C the admin's changes). Kept in localStorage so a placed
// order survives a reload, as it would on the real backend; in memory where there is no browser
// (pre-rendering, Node scripts). The ~6 months of admin history is generated from
// `historyEndsAt` on demand and never stored, which keeps this record far below the quota.
import {
  exampleOrders,
  users,
  type FixtureOrder,
  type FixtureUser,
} from "@/mocks/fixtures/accounts";
import type {
  AuditEntry,
  BusinessDocument,
  ContactStatus,
  FunnelCount,
  InventoryMovement,
  OrderNote,
} from "@/types/admin";
import type { ContactInput } from "@/types/domain";

export interface DemoOrder extends FixtureOrder {
  /** True for orders placed in the demo: their quantities are held from stock (BR-08). */
  reservesStock: boolean;
}

export interface DemoContactMessage extends ContactInput {
  id: string;
  createdAt: string;
  status: ContactStatus;
}

export interface DemoState {
  version: 2;
  nextOrderSeq: number;
  users: FixtureUser[];
  sessionUserId: string | null;
  authCodes: { code: string; userId: string; expiresAt: string }[];
  /** Demo orders, plus any history order an admin has changed (copied here on first change). */
  orders: DemoOrder[];
  contactMessages: DemoContactMessage[];
  // ---- v2 (Phase 2C) -------------------------------------------------------------------------
  /** When the generated SAMPLE history ends (ISO); fixed at seed time so its order numbers stay stable. */
  historyEndsAt: string;
  orderNotes: OrderNote[];
  /** Stock changes made in the demo (adjustments); generated history adds its own. */
  movements: InventoryMovement[];
  documents: BusinessDocument[];
  /** Last number issued per "docType:year", so numbering stays gapless (BR-36). */
  documentSequences: Record<string, number>;
  audit: AuditEntry[];
  /** When each user last opened their notifications (ISO); newer items count as unread. */
  notificationsSeenAt: Record<string, string>;
  /** Funnel counters recorded in the demo; generated history adds its own. */
  funnel: FunnelCount[];
}

export const DEMO_STATE_STORAGE_KEY = "phk-demo-state";
export const DEMO_STATE_VERSION = 2;

let memory: DemoState | null = null;

function seed(): DemoState {
  return {
    version: 2,
    nextOrderSeq: 1101,
    users: structuredClone(users),
    sessionUserId: null,
    authCodes: [],
    orders: exampleOrders().map((order) => ({ ...order, reservesStock: false })),
    contactMessages: [],
    historyEndsAt: new Date().toISOString(),
    orderNotes: [],
    movements: [],
    documents: [],
    documentSequences: {},
    audit: [],
    notificationsSeenAt: {},
    funnel: [],
  };
}

type StoredState = Record<string, unknown> & { version: number };

/**
 * Upgrades from version N to N + 1. Each step only adds or reshapes data, so nothing the visitor
 * did in the demo (orders, sign-ups, addresses) is lost when a release changes the shape.
 */
const MIGRATIONS: Record<number, (state: StoredState) => StoredState> = {
  // v1 → v2 (Phase 2C): roles and join dates on users, the demo team, message status, and the
  // admin collections.
  1: (state) => {
    const fresh = seed();
    const stored = (state.users ?? []) as Partial<FixtureUser>[];
    const migrated = stored.map((user) => ({
      ...user,
      roles: user.roles ?? [],
      createdAt: user.createdAt ?? fresh.historyEndsAt,
    }));
    const team = fresh.users.filter(
      (user) => user.roles.length > 0 && !migrated.some((existing) => existing.id === user.id),
    );
    const messages = (state.contactMessages ?? []) as Partial<DemoContactMessage>[];
    return {
      ...state,
      version: 2,
      users: [...migrated, ...team],
      contactMessages: messages.map((message) => ({ ...message, status: message.status ?? "new" })),
      historyEndsAt: fresh.historyEndsAt,
      orderNotes: [],
      movements: [],
      documents: [],
      documentSequences: {},
      audit: [],
      notificationsSeenAt: {},
      funnel: [],
    };
  },
};

/** Brings stored state up to the current version; null when it can't (corrupt or from the future). */
export function migrateState(stored: unknown): DemoState | null {
  if (typeof stored !== "object" || stored === null) return null;
  let state = stored as StoredState;
  if (!Number.isInteger(state.version) || state.version > DEMO_STATE_VERSION) return null;
  while (state.version < DEMO_STATE_VERSION) {
    const step = MIGRATIONS[state.version];
    if (!step) return null;
    state = step(state);
  }
  return state as unknown as DemoState;
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readState(): DemoState {
  const store = storage();
  if (!store) return (memory ??= seed());
  const raw = store.getItem(DEMO_STATE_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { version?: unknown };
      const state = migrateState(parsed);
      if (state) {
        if (parsed.version !== state.version) writeState(state);
        return state;
      }
    } catch {
      // Corrupt or foreign data: start again from the sample data.
    }
  }
  const fresh = seed();
  writeState(fresh);
  return fresh;
}

function writeState(state: DemoState): void {
  const store = storage();
  if (!store) {
    memory = state;
    return;
  }
  try {
    store.setItem(DEMO_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    memory = state; // quota exceeded: keep working for this page view
  }
}

/** Reads, changes and saves the demo state in one step. */
export function mutateState<T>(change: (state: DemoState) => T): T {
  const state = readState();
  const result = change(state);
  writeState(state);
  return result;
}

/** Back to the sample data (tests, and the "reset demo data" control). */
export function resetDemoState(): void {
  memory = null;
  storage()?.removeItem(DEMO_STATE_STORAGE_KEY);
}
