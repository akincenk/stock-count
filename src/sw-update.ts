// Registers public/sw.js and tells the page when a new version is installed and waiting.

/** Calls onReady with a new service worker once it is installed and waiting to replace the current one. */
export function watchForUpdate(
  reg: ServiceWorkerRegistration,
  onReady: (worker: ServiceWorker) => void,
  hasController = () => Boolean(navigator.serviceWorker.controller),
): void {
  // Without a controller this is the first install, not an update.
  if (reg.waiting && hasController()) onReady(reg.waiting);
  reg.addEventListener("updatefound", () => {
    const worker = reg.installing;
    worker?.addEventListener("statechange", () => {
      if (worker.state === "installed" && hasController()) onReady(worker);
    });
  });
}

/** Shows the update bar; its button lets the waiting worker take over, then the page reloads. */
export function showUpdate(bar: HTMLElement, worker: ServiceWorker): void {
  bar.hidden = false;
  bar.querySelector("button")!.onclick = () => worker.postMessage("skip-waiting");
}

export function registerServiceWorker(bar: HTMLElement): void {
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // Only reload after the user asked for the update, not when the first install takes control.
    if (!bar.hidden && !reloading) {
      reloading = true;
      location.reload();
    }
  });
  void navigator.serviceWorker.register("/sw.js").then((reg) => watchForUpdate(reg, (w) => showUpdate(bar, w)));
}
