import { beforeEach, describe, expect, it } from "vitest";

import { DEMO_ACCOUNT, DEMO_ADMIN, DEMO_STAFF } from "@/config/demo";

import {
  DEMO_STATE_STORAGE_KEY,
  DEMO_STATE_VERSION,
  migrateState,
  readState,
  resetDemoState,
} from "./state";

// Visitors keep their demo data across releases (P2C-02): a placed order, a new account or a saved
// address must survive the v1 → v2 upgrade, and the new admin collections must start empty.

/** A v1 record exactly as the Phase 2 build stored it (no roles, no message status). */
function v1Record() {
  return {
    version: 1,
    nextOrderSeq: 1102,
    users: [
      {
        id: "usr-demo",
        email: DEMO_ACCOUNT.email,
        password: DEMO_ACCOUNT.password,
        fullName: "Wanjiru Demo",
        phone: "+254700000001",
        marketingOptIn: false,
        confirmed: true,
        addresses: [{ id: "adr-1", label: "Home" }],
      },
      {
        id: "usr_visitor",
        email: "visitor@example.com",
        password: "secret-pass",
        fullName: "A Visitor",
        phone: null,
        marketingOptIn: true,
        confirmed: true,
        addresses: [],
      },
    ],
    sessionUserId: "usr_visitor",
    authCodes: [],
    orders: [{ orderNumber: "PH001101", reservesStock: true }],
    contactMessages: [
      {
        id: "msg-1",
        name: "A Visitor",
        subject: "general",
        message: "Hello there",
        createdAt: "x",
      },
    ],
  };
}

beforeEach(() => {
  resetDemoState();
});

describe("migrateState", () => {
  it("upgrades a v1 record without losing anything the visitor did", () => {
    const state = migrateState(v1Record());

    expect(state?.version).toBe(DEMO_STATE_VERSION);
    expect(state?.nextOrderSeq).toBe(1102);
    expect(state?.sessionUserId).toBe("usr_visitor");
    expect(state?.orders).toEqual([{ orderNumber: "PH001101", reservesStock: true }]);
    const visitor = state?.users.find((user) => user.id === "usr_visitor");
    expect(visitor).toMatchObject({ email: "visitor@example.com", password: "secret-pass" });
    expect(visitor?.roles).toEqual([]);
    expect(state?.users.find((user) => user.id === "usr-demo")?.addresses).toHaveLength(1);
  });

  it("adds the demo team, gives users a join date and messages a status", () => {
    const state = migrateState(v1Record());

    const emails = state?.users.map((user) => user.email);
    expect(emails).toEqual(expect.arrayContaining([DEMO_ADMIN.email, DEMO_STAFF.email]));
    expect(state?.users.find((user) => user.email === DEMO_ADMIN.email)?.roles).toEqual(["admin"]);
    expect(state?.users.find((user) => user.email === DEMO_STAFF.email)?.roles).toEqual(["staff"]);
    for (const user of state?.users ?? []) expect(user.createdAt).toBeTruthy();
    expect(state?.contactMessages[0]?.status).toBe("new");
  });

  it("starts the admin collections empty and fixes when the generated history ends", () => {
    const state = migrateState(v1Record());

    expect(Number.isNaN(Date.parse(state?.historyEndsAt ?? ""))).toBe(false);
    expect(state).toMatchObject({
      orderNotes: [],
      movements: [],
      documents: [],
      documentSequences: {},
      audit: [],
      notificationsSeenAt: {},
      funnel: [],
    });
  });

  it("doesn't add a team member twice", () => {
    const once = migrateState(v1Record());
    const record = { ...v1Record(), users: once?.users ?? [] };

    const twice = migrateState(record);

    const admins = twice?.users.filter((user) => user.email === DEMO_ADMIN.email);
    expect(admins).toHaveLength(1);
  });

  it("passes the current version through and refuses unknown ones", () => {
    const current = readState();
    expect(migrateState(current)).toBe(current);
    expect(migrateState({ ...current, version: DEMO_STATE_VERSION + 1 })).toBeNull();
    expect(migrateState({ version: 0 })).toBeNull();
    expect(migrateState("not a state")).toBeNull();
  });
});

describe("readState", () => {
  it("migrates a stored v1 record and saves the result", () => {
    window.localStorage.setItem(DEMO_STATE_STORAGE_KEY, JSON.stringify(v1Record()));

    const state = readState();

    expect(state.version).toBe(DEMO_STATE_VERSION);
    expect(state.users.some((user) => user.id === "usr_visitor")).toBe(true);
    const saved = JSON.parse(window.localStorage.getItem(DEMO_STATE_STORAGE_KEY) ?? "{}") as {
      version: number;
    };
    expect(saved.version).toBe(DEMO_STATE_VERSION);
  });

  it("starts again from the sample data when the record is corrupt or from a newer release", () => {
    window.localStorage.setItem(DEMO_STATE_STORAGE_KEY, "{not json");
    expect(readState().users.map((user) => user.id)).toContain("usr-demo-admin");

    window.localStorage.setItem(
      DEMO_STATE_STORAGE_KEY,
      JSON.stringify({ version: DEMO_STATE_VERSION + 1, users: [] }),
    );
    expect(readState().users.map((user) => user.id)).toContain("usr-demo");
  });
});
