// Keeps admin code out of public pages (R16, NFR-PERF-3, P2C-05).
//
// "Admin-only" means every way the app reaches a module goes through admin code: an icon or a
// helper used only by admin pages counts, even though it lives in a shared folder. Used twice:
// - vite.config.ts keeps admin-only modules out of the "common" chunk that every page loads;
// - the build writes which output chunks hold admin-only modules (build/admin-chunks.json), and
//   scripts/check-bundle-budget.mjs fails if any pre-rendered page loads one of them.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

/** Source files that belong to the admin dashboard (ARCHITECTURE.md §5, ADR-016). */
export const ADMIN_SOURCE =
  /[\\/]src[\\/](features[\\/]admin[\\/]|services[\\/](admin\.ts|admin-contracts\.ts|mock[\\/]admin[\\/])|mocks[\\/]fixtures[\\/]history\.ts|layouts[\\/]admin-layout\.tsx|routes[\\/]admin[\\/])/;

/**
 * Libraries only the admin may use (charts, command palette), wherever imported from. Their own
 * dependencies (Redux Toolkit, Immer and others under recharts) are admin-only through the graph.
 */
export const ADMIN_LIBRARIES =
  /[\\/]node_modules[\\/](.*[\\/])?(recharts|cmdk|victory-vendor|d3-[a-z-]+)[\\/]/;

const NODE_MODULES = /[\\/]node_modules[\\/]/;
const REEXPORT = /export\s*(\*|\{[^}]*\})\s*from\s*["']/;
const withoutQuery = (id) => id.split("?")[0] ?? id;
const fileName = (id) => withoutQuery(id).split(/[\\/]/).pop() ?? id;
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The names a barrel module re-exports from `target`, e.g. lucide-react's
 * `export { default as FileStack, default as FileStackIcon } from "./icons/file-stack.mjs"`.
 * Null when `barrelCode` has no such statement for it (then it's an ordinary importer).
 */
export function reexportedNames(barrelCode, target) {
  if (!barrelCode) return null;
  const names = [];
  for (const match of barrelCode.matchAll(/export\s*\{([^}]*)\}\s*from\s*["']([^"']+)["']/g)) {
    if (fileName(match[2] ?? "") !== fileName(target)) continue;
    for (const part of (match[1] ?? "").split(",")) {
      const name = part
        .trim()
        .split(/\s+as\s+/)
        .pop();
      if (name && name !== "default") names.push(name);
    }
  }
  return names.length > 0 ? names : null;
}

/**
 * Builds a predicate over the module graph. `getModuleInfo(id)` returns `{ importers,
 * dynamicImporters, code? }` or null, as Rolldown's chunking and plugin contexts do.
 * A module nothing imports is an entry: public unless it's an admin route.
 *
 * A library's re-export barrel (an icon library's index) imports every module it re-exports, so
 * going through one would make every icon look public. Instead, such a barrel only counts the
 * importers whose code uses one of the names it re-exports from the module in question.
 */
export function createAdminOnlyCheck(getModuleInfo) {
  const publicCache = new Map();

  function importersOf(id) {
    const info = getModuleInfo(id);
    return info ? [...info.importers, ...info.dynamicImporters] : [];
  }

  function usesAny(importer, names) {
    const code = getModuleInfo(importer)?.code;
    if (!code) return true; // can't tell: assume it does (the safe direction)
    return names.some((name) => new RegExp(`\\b${escapeRegExp(name)}\\b`).test(code));
  }

  /**
   * Whether public code uses any of `names` through `barrel`. A library module that re-exports
   * the barrel (`export * from "framer-motion"` in motion/react) passes the names on; anything
   * else counts only if its code mentions one of them.
   */
  function publicThroughBarrel(barrel, names, visiting) {
    return importersOf(barrel).some((user) => {
      if (visiting.has(user)) return false;
      if (NODE_MODULES.test(user) && REEXPORT.test(getModuleInfo(user)?.code ?? "")) {
        visiting.add(user);
        const result = publicThroughBarrel(user, names, visiting);
        visiting.delete(user);
        return result;
      }
      return usesAny(user, names) && reachableFromPublic(user, visiting);
    });
  }

  function reachableFromPublic(id, visiting) {
    const cached = publicCache.get(id);
    if (cached !== undefined) return cached;
    const file = withoutQuery(id);
    if (ADMIN_SOURCE.test(file) || ADMIN_LIBRARIES.test(file)) {
      publicCache.set(id, false);
      return false;
    }
    const importers = importersOf(id);
    if (importers.length === 0) {
      publicCache.set(id, true);
      return true;
    }
    visiting.add(id);
    // A path cut short by an import cycle can only make a module look admin-only, never public,
    // so mistakes leave code out of the common chunk instead of putting admin code into it.
    const result = importers.some((importer) => {
      if (visiting.has(importer)) return false;
      // Only a library's barrel is seen through. App modules that re-export (React Router's route
      // proxies, a feature's index.ts) are loaded by path, so they count as ordinary importers.
      const names = NODE_MODULES.test(importer)
        ? reexportedNames(getModuleInfo(importer)?.code, id)
        : null;
      if (!names) return reachableFromPublic(importer, visiting);
      visiting.add(importer);
      const result = publicThroughBarrel(importer, names, visiting);
      visiting.delete(importer);
      return result;
    });
    visiting.delete(id);
    publicCache.set(id, result);
    return result;
  }

  return (id) => !reachableFromPublic(id, new Set());
}

/** Where the build records admin chunks: next to build/client, so it's never deployed. */
export const ADMIN_CHUNK_REPORT = "build/admin-chunks.json";

/** Vite plugin: writes which client chunks contain admin-only modules, for the budget check. */
export function adminChunkReport({ root = process.cwd(), file = ADMIN_CHUNK_REPORT } = {}) {
  return {
    name: "phk-admin-chunk-report",
    apply: "build",
    generateBundle(_options, bundle) {
      if (this.environment?.name !== "client") return;
      const isAdminOnly = createAdminOnlyCheck((id) => this.getModuleInfo(id));
      // "node_modules/lucide-react/…" rather than the pnpm store path, for readable reports.
      const relative = (id) =>
        path
          .relative(root, withoutQuery(id))
          .replaceAll("\\", "/")
          .replace(/node_modules\/\.pnpm\/[^/]+\/node_modules\//, "node_modules/");
      const chunks = Object.values(bundle)
        .filter((output) => output.type === "chunk")
        .map((chunk) => ({ file: chunk.fileName, modules: chunk.moduleIds.filter(isAdminOnly) }))
        .filter((chunk) => chunk.modules.length > 0)
        .map((chunk) => ({
          file: chunk.file,
          modules: [...new Set(chunk.modules.map(relative))].sort(),
        }));
      const target = path.resolve(root, file);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, `${JSON.stringify({ chunks }, null, 2)}\n`);
    },
  };
}
