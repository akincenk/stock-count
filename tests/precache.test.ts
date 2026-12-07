import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { injectPrecache } from "../build/precache";

function fakeDist(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "stock-count-dist-"));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(dir, name, ".."), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  return dir;
}

const sw = readFileSync("public/sw.js", "utf8");

describe("injectPrecache", () => {
  it("lists every built file except sw.js and names the cache after their contents", () => {
    const dir = fakeDist({ "index.html": "<html>", "assets/index-a1.js": "js", "icon.svg": "<svg>", "sw.js": sw });
    expect(injectPrecache(dir)).toEqual(["/assets/index-a1.js", "/icon.svg", "/"]);
    const out = readFileSync(join(dir, "sw.js"), "utf8");
    expect(out).toContain('const PRECACHE = ["/assets/index-a1.js","/icon.svg","/"];');
    const cache = out.match(/const CACHE = "(stock-count-[0-9a-f]{12})";/)?.[1];
    expect(cache).toBeTruthy();

    const changed = fakeDist({ "index.html": "<html>", "assets/index-a1.js": "js2", "icon.svg": "<svg>", "sw.js": sw });
    injectPrecache(changed);
    expect(readFileSync(join(changed, "sw.js"), "utf8")).not.toContain(cache!);
  });

  it("fails the build when sw.js has no markers, for example when run twice", () => {
    const dir = fakeDist({ "index.html": "<html>", "sw.js": sw });
    injectPrecache(dir);
    expect(() => injectPrecache(dir)).toThrow(/missing the precache markers/);
  });
});

describe("sw.js fetch handler", () => {
  // Runs public/sw.js against fake service worker globals and returns its fetch listener.
  function loadWorker(precache: string[]) {
    const listeners: Record<string, (e: unknown) => void> = {};
    const self = { location: { origin: "https://counts.example" }, addEventListener: (t: string, f: (e: unknown) => void) => (listeners[t] = f) };
    const code = sw.replace("/* PRECACHE */ []", JSON.stringify(precache));
    new Function("self", "caches", "fetch", code)(self, { match: async () => undefined }, async () => undefined);
    return (url: string, mode = "cors", method = "GET") => {
      const respondWith = vi.fn();
      listeners.fetch({ request: { url, mode, method }, respondWith });
      return respondWith.mock.calls.length > 0;
    };
  }

  it("answers only for precached files and page loads, never for API calls", () => {
    const handles = loadWorker(["/assets/index-a1.js", "/icon.svg", "/"]);
    expect(handles("https://counts.example/assets/index-a1.js")).toBe(true);
    expect(handles("https://counts.example/stock?x=1", "navigate")).toBe(true);
    expect(handles("https://counts.example/api/v1/skus")).toBe(false);
    expect(handles("https://counts.example/api/v1/inventory/10", "cors", "PUT")).toBe(false);
    expect(handles("https://counts.example/assets/other.js")).toBe(false);
    expect(handles("https://api.example/assets/index-a1.js")).toBe(false);
  });
});
