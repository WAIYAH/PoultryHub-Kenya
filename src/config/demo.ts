// True whenever the mock data source is in use (Phases 1–2, local development, E2E). Drives the
// demo banner, the "Demo: no payment is processed" labels and the TEST payment controls
// (TESTING.md AC-12). Production builds refuse mock data (src/lib/env.ts), so this is false there.
export const IS_DEMO = import.meta.env.VITE_DATA_SOURCE !== "supabase";

/** SAMPLE DATA: the demo customer's sign-in (src/mocks/fixtures/accounts.ts), shown in demo builds. */
export const DEMO_ACCOUNT = { email: "demo@poultryhub.example", password: "demo1234" } as const;

/** SAMPLE DATA: demo team members for the admin dashboard (Phase 2C), shown in demo builds. */
export const DEMO_ADMIN = { email: "admin@poultryhub.example", password: "demo1234" } as const;
export const DEMO_STAFF = { email: "staff@poultryhub.example", password: "demo1234" } as const;
