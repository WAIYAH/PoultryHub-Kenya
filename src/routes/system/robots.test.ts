import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppEnv } from "@/lib/env";

// Production builds refuse mock data, so the production robots.txt can't be built locally; this
// test covers it (P2B-11). getEnv() is cached per module, hence a fresh module per environment.

async function robotsFor(env: AppEnv["VITE_APP_ENV"]): Promise<string> {
  vi.resetModules();
  vi.doMock("@/lib/env", () => ({
    getEnv: (): AppEnv => ({
      VITE_APP_ENV: env,
      VITE_SITE_URL: "https://poultryhub.example",
      VITE_DATA_SOURCE: "supabase",
    }),
  }));
  const { loader } = await import("./robots");
  return loader().text();
}

describe("robots.txt", () => {
  beforeEach(() => {
    vi.doUnmock("@/lib/env");
  });

  it("blocks all crawling outside production", async () => {
    expect(await robotsFor("staging")).toBe("User-agent: *\nDisallow: /\n");
  });

  it("in production, blocks private and client-rendered paths and points to the sitemap", async () => {
    const robots = await robotsFor("production");
    for (const path of ["/cart", "/checkout", "/account", "/admin", "/__spa-fallback.html"]) {
      expect(robots).toContain(`Disallow: ${path}\n`);
    }
    expect(robots).not.toContain("Disallow: /\n");
    expect(robots).toContain("Sitemap: https://poultryhub.example/sitemap.xml");
  });
});
