# stock-count

[![CI](https://github.com/akincenk/stock-count/actions/workflows/ci.yml/badge.svg)](https://github.com/akincenk/stock-count/actions/workflows/ci.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/akincenk/stock-count/badge)](https://scorecard.dev/viewer/?uri=github.com/akincenk/stock-count)

A small web app for warehouse cycle counts on a phone. You scan barcodes with the camera (or type SKU codes), each scan adds one to the count, and when you finish, the counts are queued and sent to a [Warehouse-inventory-api](https://github.com/akincenk/Warehouse-inventory-api) server. If there is no signal, counts wait in the queue on the device and are sent when the connection comes back.

## Who it is for

Small warehouses or stock rooms that already run Warehouse-inventory-api and want a way to count shelves without a dedicated handheld scanner.

## How it works

- **Scanning**: uses the browser's `BarcodeDetector` when available. Otherwise it loads [ZXing](https://github.com/zxing-js/browser) (only then, so the main bundle stays small). The same barcode held in front of the camera is counted once; take it away or scan another one to count again. Each counted scan gives a short tone and, where the browser supports it, a vibration; the switch under the camera button turns both off.
- **Codes**: 1 to 64 characters, the limit of the API. A longer scan or typed code is refused with a message and not counted; it is never cut to 64 characters, because the shorter code could belong to another item.
- **Count in progress**: kept in `localStorage`, so a reload or a locked phone does not lose it. Quantities can be edited by hand.
- **Sync**: each finished count becomes `PUT /api/v1/inventory/{id}` with `{"on_hand": <counted>}`. A count replaces the stored quantity; it does not add to it.
- **Errors**: if the network is down or the server returns 5xx, 408 or 429, syncing stops and the rest of the queue is tried later (on the `online` event or with "Sync now"). If the server rejects a count (unknown SKU, SKU without an inventory row, other 4xx), that count stays in the queue marked as rejected until someone retries or drops it.
- **Offline and install**: the production build has a web app manifest and a service worker (`public/sw.js`). After one visit with signal, the app opens with no connection, and phones offer "Add to Home screen" / "Install". The worker caches only the built files, listed at build time by `build/precache.ts`; API requests are never cached, so stock levels and the key never end up in the cache. When a new build is deployed, the app shows "A new version is ready" and switches only when you press Reload (the count and the queue are kept). The dev server does not register the worker.

## Stack

Vite, TypeScript without a framework, Vitest with jsdom, Playwright for the end-to-end tests. One runtime dependency: `@zxing/browser`.

## Run

You need Node 22.12+ and a running Warehouse-inventory-api (see its README; by default it listens on `localhost:8000`).

```sh
npm install
INVENTORY_API_URL=http://localhost:8000 npm run dev
```

Open the printed address, enter the API key under "Server settings" and start counting. The base URL stays `/api/v1`.

Camera access needs HTTPS or `localhost`. To use a phone on the same network during development, put the dev server behind an HTTPS tunnel or a local certificate (see [ROADMAP.md](ROADMAP.md)).

### Why a proxy

Warehouse-inventory-api does not send CORS headers, so the browser cannot call it from another origin. The Vite dev and preview servers forward `/api` to `INVENTORY_API_URL`. For a real deployment, serve `dist/` and the API from the same origin (for example one nginx or Caddy site with `/api` proxied to the API).

## Security notes

- The API key is stored in the browser's `localStorage` on the device. Anyone with that device and browser profile can use it. Use a device you control, and rotate the key on the server if a device is lost.
- Scanned codes are treated as untrusted text and only ever written with `textContent`.

## Test

```sh
npm test          # unit tests
npm run test:e2e  # browser smoke test (first time: npx playwright install chromium)
npm run build     # type check and production build
```

The smoke test starts a small mock of Warehouse-inventory-api on port 18080 (`e2e/mock-api.ts`), runs the Vite dev server against it, counts a few codes on a phone-sized screen, finishes the count and checks the `PUT` requests and the `X-API-Key` header that reached the mock. The offline test (`e2e/offline.spec.ts`) builds the app, serves it with `vite preview` on port 4173, checks that Chromium finds nothing missing for install, then reloads with the network off and keeps counting, and checks that no `/api` response is in the cache. The accessibility test (`e2e/a11y.spec.ts`) runs axe-core on each state of the page, checks that every control is at least 44 by 44 pixels, and that the keyboard focus and the status messages follow Remove, Retry and Drop.

See [ROADMAP.md](ROADMAP.md) for planned work and [CONTRIBUTING.md](CONTRIBUTING.md) for how to send a change.

## License

MIT, see [LICENSE](LICENSE).
