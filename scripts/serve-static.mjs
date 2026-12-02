// Serves build/client the way the production static host (Cloudflare) will
// (API_AND_INTEGRATIONS.md §14), so `pnpm preview`, Playwright and Lighthouse see what visitors get:
//
// - `_redirects` (written by scripts/write-host-files.mjs): the first matching rule wins and a 200
//   rule rewrites even when a file exists at the path, as Cloudflare does.
// - Files: `/path` → `/path` or `/path/index.html`.
// - Not found: the nearest `404.html` up the directory tree, with a 404 status.
// - `_headers`: every matching rule applies, a header set twice is joined with ", ", and
//   `! Name` removes a header an earlier rule added. Rules match the requested path.
// - Text is compressed (Brotli, else gzip), as static hosts do.
//
// Usage: node scripts/serve-static.mjs [--dir build/client] [--port 4173] [--host 127.0.0.1]
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { constants, createBrotliCompress, createGzip } from "node:zlib";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const root = path.resolve(option("dir", "build/client"));
const port = Number(option("port", process.env.PORT ?? "4173"));
const host = option("host", "127.0.0.1");

if (!existsSync(root)) {
  console.error(`No build found at ${root}. Run "pnpm build" first.`);
  process.exit(1);
}
for (const file of ["_redirects", "_headers"]) {
  if (!existsSync(path.join(root, file))) {
    console.error(`No ${file} in ${root}. Run "pnpm build", which writes it.`);
    process.exit(1);
  }
}

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".data": "text/x-script; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

const COMPRESSIBLE = new Set([".html", ".js", ".css", ".json", ".data", ".xml", ".txt", ".svg"]);

/** Cloudflare's default for responses without a Cache-Control rule. */
const DEFAULT_CACHE_CONTROL = "public, max-age=0, must-revalidate";

// --- Host rule files ------------------------------------------------------------------------------

/** `/products/:slug/*` → a RegExp with named groups for placeholders and the splat. */
function patternToRegExp(pattern) {
  let source = "";
  for (const part of pattern.split(/(\*|:[A-Za-z]\w*)/)) {
    if (part === "*") source += "(?<splat>.*)";
    else if (part.startsWith(":")) source += `(?<${part.slice(1)}>[^/]+)`;
    else source += part.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${source}$`);
}

function readLines(file) {
  return readFileSync(path.join(root, file), "utf8")
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trimStart().startsWith("#"));
}

const redirectRules = readLines("_redirects").map((line) => {
  const [from, to, status = "302"] = line.trim().split(/\s+/);
  return { pattern: patternToRegExp(from), to, status: Number(status) };
});

const headerRules = [];
for (const line of readLines("_headers")) {
  if (!/^\s/.test(line)) {
    headerRules.push({ pattern: patternToRegExp(line.trim()), actions: [] });
    continue;
  }
  const rule = headerRules.at(-1);
  const text = line.trim();
  if (text.startsWith("! ")) {
    rule.actions.push({ remove: text.slice(2).trim().toLowerCase() });
  } else {
    const colon = text.indexOf(":");
    rule.actions.push({ name: text.slice(0, colon).trim(), value: text.slice(colon + 1).trim() });
  }
}

function substitute(target, groups) {
  return target.replace(/:([A-Za-z]\w*)/g, (_, name) => groups?.[name] ?? "");
}

function headersFor(pathname) {
  const headers = new Map(); // lower-case name → [display name, value]
  for (const rule of headerRules) {
    const match = rule.pattern.exec(pathname);
    if (!match) continue;
    for (const action of rule.actions) {
      if (action.remove) {
        headers.delete(action.remove);
        continue;
      }
      const key = action.name.toLowerCase();
      const value = substitute(action.value, match.groups);
      const existing = headers.get(key);
      headers.set(key, [action.name, existing ? `${existing[1]}, ${value}` : value]);
    }
  }
  return Object.fromEntries(headers.values());
}

// --- Request handling -----------------------------------------------------------------------------

/** A file inside the build for this URL path, or null. Blocks path traversal. */
function resolveFile(urlPath) {
  const candidate = path.normalize(path.join(root, urlPath));
  if (candidate !== root && !candidate.startsWith(root + path.sep)) return null;
  for (const file of [candidate, path.join(candidate, "index.html")]) {
    if (existsSync(file) && statSync(file).isFile()) return file;
  }
  return null;
}

/** The closest 404.html at or above the requested path's directory. */
function nearestNotFoundPage(urlPath) {
  let dir = path.posix.dirname(urlPath.endsWith("/") ? `${urlPath}x` : urlPath);
  for (;;) {
    const file = resolveFile(path.posix.join(dir, "404.html"));
    if (file) return file;
    if (dir === "/") return null;
    dir = path.posix.dirname(dir);
  }
}

/** Brotli when the browser accepts it, else gzip; images and fonts are already compressed. */
function encodingFor(request, file) {
  if (!COMPRESSIBLE.has(path.extname(file))) return null;
  const accepted = request.headers["accept-encoding"] ?? "";
  if (/\bbr\b/.test(accepted)) return "br";
  if (/\bgzip\b/.test(accepted)) return "gzip";
  return null;
}

createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
  } catch {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Bad request");
    return;
  }

  let servedPath = pathname;
  for (const rule of redirectRules) {
    const match = rule.pattern.exec(pathname);
    if (!match) continue;
    const target = substitute(rule.to, match.groups);
    if (rule.status === 200) {
      servedPath = target;
      break;
    }
    response.writeHead(rule.status, { Location: target });
    response.end();
    return;
  }

  let file = resolveFile(servedPath);
  let status = 200;
  if (!file) {
    file = nearestNotFoundPage(pathname);
    status = 404;
  }
  if (!file) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
    return;
  }

  const encoding = encodingFor(request, file);
  const ruleHeaders = headersFor(pathname);
  const hasCacheControl = Object.keys(ruleHeaders).some((name) => /^cache-control$/i.test(name));
  response.writeHead(status, {
    ...(hasCacheControl ? {} : { "Cache-Control": DEFAULT_CACHE_CONTROL }),
    ...ruleHeaders,
    ...(encoding ? { "Content-Encoding": encoding, Vary: "Accept-Encoding" } : {}),
    "Content-Type": CONTENT_TYPES[path.extname(file)] ?? "application/octet-stream",
  });
  if (request.method === "HEAD") {
    response.end();
    return;
  }
  const stream = createReadStream(file);
  if (encoding === "br") {
    stream
      .pipe(createBrotliCompress({ params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }))
      .pipe(response);
  } else if (encoding === "gzip") {
    stream.pipe(createGzip()).pipe(response);
  } else {
    stream.pipe(response);
  }
}).listen(port, host, () => {
  console.log(
    `Serving ${root} at http://${host}:${port} ` +
      `(${redirectRules.length} rewrites, ${headerRules.length} header rules)`,
  );
});
