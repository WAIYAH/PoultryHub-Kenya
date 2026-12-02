import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";

import {
  adminChunkReport,
  createAdminOnlyCheck,
  type GetModuleInfo,
} from "./scripts/bundle-isolation.mjs";

// App modules that only declare things (components, hooks, stores, helpers). Marking them free of
// side effects lets Rollup drop whatever a page doesn't use from a feature's index.ts barrel;
// otherwise importing CartLink from "@/features/cart" pulls the whole cart UI onto every page
// (NFR-PERF-3). Route modules, layouts, root and CSS keep the default (side effects assumed).
const SIDE_EFFECT_FREE =
  /[\\/]src[\\/](features|components|lib|domain|config|services|mocks)[\\/].*\.tsx?$/;

// Shared building blocks (helpers, UI components, icons, TanStack Query) used by at least
// COMMON_MIN_ROUTES chunks go into one "common" chunk. Left to itself, Rolldown splits code by the
// exact set of routes using it, so each new route fragments these small modules into more tiny
// files (60 on the home page by milestone 4, 25 of them a single icon), and every file costs its
// own gzip and import overhead. 6 measured best: 4 pulled too much onto every page, 12 left the
// fragments (NFR-PERF-3). Admin code never joins this chunk (R16): `commonChunkName` leaves out
// any module only admin code reaches, such as an icon or helper used by admin pages alone, and
// the build checks the result (scripts/bundle-isolation.mjs, scripts/check-bundle-budget.mjs).
const COMMON_CHUNK =
  /[\\/](src[\\/](domain|lib|config|components[\\/](layout|shared|ui))|node_modules[\\/].*(lucide-react|@tanstack))[\\/]/;
const COMMON_MIN_ROUTES = 6;

// The share count includes the client-only sign-in, account and checkout pages, so code that only
// forms use (fields, mutations, idempotency keys) would otherwise reach the common chunk and every
// public page with it. It stays out and is split as usual. (A group of its own doesn't work: a
// group takes its modules' dependencies too, and React with them.)
const FORMS_ONLY =
  /[\\/](src[\\/](components[\\/](shared[\\/]form-field|ui[\\/](input|textarea))|lib[\\/]ids|domain[\\/]email)\.tsx?$|node_modules[\\/].*@tanstack[\\/](query-core[\\/].*[\\/]mutationObserver|react-query[\\/].*[\\/]useMutation)\.js$)/;

const inCommonChunk = (id: string) => COMMON_CHUNK.test(id) && !FORMS_ONLY.test(id);

// One graph walk per chunking pass, shared by every module the pass asks about.
const adminOnlyChecks = new WeakMap<object, (id: string) => boolean>();

/** "common" for shared public code; null (left to normal splitting) for admin-only modules. */
function commonChunkName(id: string, ctx: { getModuleInfo: GetModuleInfo }): string | null {
  const isAdminOnly =
    adminOnlyChecks.get(ctx) ?? createAdminOnlyCheck((moduleId) => ctx.getModuleInfo(moduleId));
  adminOnlyChecks.set(ctx, isAdminOnly);
  return isAdminOnly(id) ? null : "common";
}

export default defineConfig(({ mode }) => {
  // Expose VITE_* values from .env files to Node-side config (routes.ts, react-router.config.ts),
  // which otherwise only see the shell environment. Shell values take precedence.
  for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), "VITE_"))) {
    process.env[key] ??= value;
  }

  return {
    plugins: [tailwindcss(), reactRouter(), adminChunkReport()],
    resolve: { tsconfigPaths: true },
    build: {
      // Fonts always stay files. Vite would inline a small font subset as a data: URL, which puts
      // bytes most pages never use into the render-blocking stylesheet and needs `font-src data:`
      // in the Content-Security-Policy (P2B-04).
      assetsInlineLimit: (filePath: string) => (filePath.endsWith(".woff2") ? false : undefined),
      rollupOptions: {
        treeshake: {
          moduleSideEffects: (id) => !SIDE_EFFECT_FREE.test(id.split("?")[0] ?? id),
        },
        output: {
          codeSplitting: {
            groups: [
              {
                name: commonChunkName,
                debugName: "common",
                test: inCommonChunk,
                minShareCount: COMMON_MIN_ROUTES,
              },
            ],
          },
        },
      },
    },
  };
});
