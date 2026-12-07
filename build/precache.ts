import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const LIST_MARKER = "/* PRECACHE */ []";
const CACHE_MARKER = '"stock-count-dev"';

function filesIn(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile())
    .map((e) => relative(dir, join(e.parentPath, e.name)).split(sep).join("/"));
}

/**
 * Writes the list of built files into dist/sw.js, so the service worker caches the whole app
 * on its first install, and names the cache after a hash of those files, so a new build
 * gets a new cache and the old one is deleted. Returns the URLs it listed.
 */
export function injectPrecache(outDir: string): string[] {
  const files = filesIn(outDir).filter((f) => f !== "sw.js").sort();
  const hash = createHash("sha256");
  for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)));
  const urls = files.map((f) => (f === "index.html" ? "/" : `/${f}`));

  const swPath = join(outDir, "sw.js");
  const sw = readFileSync(swPath, "utf8");
  if (!sw.includes(LIST_MARKER) || !sw.includes(CACHE_MARKER)) {
    throw new Error(`${swPath} is missing the precache markers ${LIST_MARKER} and ${CACHE_MARKER}`);
  }
  writeFileSync(
    swPath,
    sw.replace(LIST_MARKER, JSON.stringify(urls)).replace(CACHE_MARKER, JSON.stringify(`stock-count-${hash.digest("hex").slice(0, 12)}`)),
  );
  return urls;
}
