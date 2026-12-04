import type { Plugin } from "vite";

export interface ModuleGraphInfo {
  importers: readonly string[];
  dynamicImporters: readonly string[];
  /** The module's (transformed) source, when the bundler has it. */
  code?: string | null;
}

export type GetModuleInfo = (id: string) => ModuleGraphInfo | null;

export const ADMIN_SOURCE: RegExp;
export const ADMIN_LIBRARIES: RegExp;
export const ADMIN_CHUNK_REPORT: string;

export function reexportedNames(
  barrelCode: string | null | undefined,
  target: string,
): string[] | null;

export function createAdminOnlyCheck(getModuleInfo: GetModuleInfo): (id: string) => boolean;

export function adminChunkReport(options?: { root?: string; file?: string }): Plugin;
