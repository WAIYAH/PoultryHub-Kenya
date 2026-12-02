import { describe, expect, it } from "vitest";

import {
  ADMIN_SOURCE,
  createAdminOnlyCheck,
  reexportedNames,
  type ModuleGraphInfo,
} from "./bundle-isolation.mjs";

// R16 (P2C-05): code only the admin reaches must never join the chunk every public page loads.
// The graph below stands in for Rolldown's: each module lists who imports it.

const ROOT = "/app/src/root.tsx";
const HOME = "/app/src/routes/public/home.tsx?__react-router-build-client-route";
const ADMIN_LAYOUT = "/app/src/layouts/admin-layout.tsx?__react-router-build-client-route";
const ADMIN_ORDERS = "/app/src/routes/admin/orders.tsx";
const ADMIN_KIT = "/app/src/features/admin/components/data-table.tsx";
const BUTTON = "/app/src/components/ui/button.tsx";
const ADMIN_ICON = "/app/node_modules/lucide-react/dist/esm/icons/file-stack.js";
const SHARED_ICON = "/app/node_modules/lucide-react/dist/esm/icons/search.js";
const RECHARTS = "/app/node_modules/.pnpm/recharts@3.11.3/node_modules/recharts/es6/index.js";
const CYCLE_A = "/app/src/lib/a.ts";
const CYCLE_B = "/app/src/lib/b.ts";

function graph(edges: Record<string, string[]>, dynamic: Record<string, string[]> = {}) {
  return (id: string): ModuleGraphInfo | null =>
    id in edges || id in dynamic
      ? { importers: edges[id] ?? [], dynamicImporters: dynamic[id] ?? [] }
      : null;
}

describe("createAdminOnlyCheck", () => {
  const isAdminOnly = createAdminOnlyCheck(
    graph(
      {
        [ROOT]: [],
        [ADMIN_KIT]: [ADMIN_ORDERS],
        [BUTTON]: [HOME, ADMIN_KIT],
        [ADMIN_ICON]: [ADMIN_KIT, ADMIN_LAYOUT],
        [SHARED_ICON]: [HOME, ADMIN_KIT],
        [RECHARTS]: [HOME], // a mistake the check must still flag
        [CYCLE_A]: [CYCLE_B, ADMIN_KIT],
        [CYCLE_B]: [CYCLE_A],
      },
      { [HOME]: [ROOT], [ADMIN_LAYOUT]: [ROOT], [ADMIN_ORDERS]: [ROOT] },
    ),
  );

  it("treats an icon only admin code uses as admin-only, even in a shared library", () => {
    expect(isAdminOnly(ADMIN_ICON)).toBe(true);
  });

  it("keeps code that public pages also use public", () => {
    expect(isAdminOnly(SHARED_ICON)).toBe(false);
    expect(isAdminOnly(BUTTON)).toBe(false);
    expect(isAdminOnly(HOME)).toBe(false);
    expect(isAdminOnly(ROOT)).toBe(false);
  });

  it("always treats admin sources and admin-only libraries as admin code", () => {
    expect(isAdminOnly(ADMIN_LAYOUT)).toBe(true);
    expect(isAdminOnly(ADMIN_ORDERS)).toBe(true);
    expect(isAdminOnly(RECHARTS)).toBe(true);
  });

  it("follows import cycles without looping", () => {
    expect(isAdminOnly(CYCLE_A)).toBe(true);
    expect(isAdminOnly(CYCLE_B)).toBe(true);

    const withPublicEntry = createAdminOnlyCheck(
      graph({ [CYCLE_A]: [CYCLE_B], [CYCLE_B]: [CYCLE_A, HOME], [HOME]: [] }),
    );
    expect(withPublicEntry(CYCLE_A)).toBe(false);
  });
});

describe("ADMIN_SOURCE", () => {
  it.each([
    "src/features/admin/index.ts",
    "src/services/admin.ts",
    "src/services/admin-contracts.ts",
    "src/services/mock/admin/notifications.ts",
    "src/mocks/fixtures/history.ts",
    "src/layouts/admin-layout.tsx",
    "src/routes/admin/orders.tsx",
  ])("matches %s on both path styles", (file) => {
    expect(ADMIN_SOURCE.test(`/app/${file}`)).toBe(true);
    expect(ADMIN_SOURCE.test(`D:\\app\\${file.replaceAll("/", "\\")}`)).toBe(true);
  });

  it.each([
    "src/features/administration/x.ts",
    "src/services/mock/orders.ts",
    "src/mocks/fixtures/catalog.ts",
    "src/layouts/public-layout.tsx",
  ])("doesn't match %s", (file) => {
    expect(ADMIN_SOURCE.test(`/app/${file}`)).toBe(false);
  });
});

describe("re-export barrels (icon libraries)", () => {
  const BARREL = "/app/node_modules/lucide-react/dist/esm/lucide-react.mjs";
  const STACK = "/app/node_modules/lucide-react/dist/esm/icons/file-stack.mjs";
  const SEARCH = "/app/node_modules/lucide-react/dist/esm/icons/search.mjs";
  const PUBLIC_HEADER = "/app/src/components/layout/site-header.tsx";
  const ADMIN_PAGE = "/app/src/routes/admin/documents.tsx";

  const barrelCode = [
    'export { default as FileStack, default as FileStackIcon } from "./icons/file-stack.mjs";',
    'export { default as Search, default as SearchIcon } from "./icons/search.mjs";',
  ].join("\n");
  const modules: Record<string, ModuleGraphInfo> = {
    [STACK]: { importers: [BARREL], dynamicImporters: [] },
    [SEARCH]: { importers: [BARREL], dynamicImporters: [] },
    [BARREL]: { importers: [PUBLIC_HEADER, ADMIN_PAGE], dynamicImporters: [], code: barrelCode },
    [PUBLIC_HEADER]: {
      importers: [],
      dynamicImporters: [],
      code: 'import { Search } from "lucide-react";\nexport const Header = () => jsx(Search, {});',
    },
    [ADMIN_PAGE]: {
      importers: [],
      dynamicImporters: [],
      code: 'import { FileStack, Search } from "lucide-react";',
    },
  };
  const isAdminOnly = createAdminOnlyCheck((id) => modules[id] ?? null);

  it("sees through the barrel: an icon only admin pages use is admin-only", () => {
    expect(isAdminOnly(STACK)).toBe(true);
  });

  it("keeps an icon that public code uses public", () => {
    expect(isAdminOnly(SEARCH)).toBe(false);
  });

  it("reads the names a barrel re-exports from a module", () => {
    expect(reexportedNames(barrelCode, STACK)).toEqual(["FileStack", "FileStackIcon"]);
    expect(reexportedNames(barrelCode, "/elsewhere/other.mjs")).toBeNull();
    expect(reexportedNames(null, STACK)).toBeNull();
  });
});

it("treats an app module that re-exports (a route proxy) as an ordinary importer", () => {
  const ROUTE = "/app/src/routes/public/about.tsx";
  const PROXY = "/app/src/routes/public/about.tsx?__react-router-build-client-route";
  const MANIFEST = "\0virtual:react-router/client-manifest";
  const modules: Record<string, ModuleGraphInfo> = {
    [ROUTE]: { importers: [PROXY], dynamicImporters: [] },
    [PROXY]: {
      importers: [],
      dynamicImporters: [MANIFEST],
      code: 'export { default, meta } from "/app/src/routes/public/about.tsx";',
    },
    [MANIFEST]: { importers: [], dynamicImporters: [], code: 'import("./about.tsx?…")' },
  };

  expect(createAdminOnlyCheck((id) => modules[id] ?? null)(ROUTE)).toBe(false);
});

it("sees through a library barrel that re-exports another (motion/react → framer-motion)", () => {
  const PRESENCE = "/app/node_modules/framer-motion/dist/es/components/AnimatePresence/index.mjs";
  const FRAMER = "/app/node_modules/framer-motion/dist/es/index.mjs";
  const MOTION_REACT = "/app/node_modules/motion/dist/es/react.mjs";
  const DRAWER = "/app/src/features/cart/components/cart-drawer.tsx";
  const modules: Record<string, ModuleGraphInfo> = {
    [PRESENCE]: { importers: [FRAMER], dynamicImporters: [] },
    [FRAMER]: {
      importers: [MOTION_REACT],
      dynamicImporters: [],
      code: 'export { AnimatePresence } from "./components/AnimatePresence/index.mjs";',
    },
    [MOTION_REACT]: {
      importers: [DRAWER],
      dynamicImporters: [],
      code: 'export * from "framer-motion";',
    },
    [DRAWER]: { importers: [], dynamicImporters: [], code: "jsx(AnimatePresence, {})" },
  };

  expect(createAdminOnlyCheck((id) => modules[id] ?? null)(PRESENCE)).toBe(false);
});
