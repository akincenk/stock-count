import { describe, expect, it, vi } from "vitest";
import { showUpdate, watchForUpdate } from "../src/sw-update";

class FakeWorker extends EventTarget {
  state = "installing";
  postMessage = vi.fn();
}

function fakeRegistration(waiting: FakeWorker | null = null) {
  const reg = Object.assign(new EventTarget(), { waiting, installing: null as FakeWorker | null });
  // The fake only has what watchForUpdate uses; tests set `installing` on it directly.
  return reg as unknown as Omit<ServiceWorkerRegistration, "installing"> & { installing: FakeWorker | null };
}

function install(reg: ReturnType<typeof fakeRegistration>): FakeWorker {
  const worker = new FakeWorker();
  reg.installing = worker;
  reg.dispatchEvent(new Event("updatefound"));
  worker.state = "installed";
  worker.dispatchEvent(new Event("statechange"));
  return worker;
}

describe("watchForUpdate", () => {
  it("reports a worker that finished installing while a version is running", () => {
    const reg = fakeRegistration();
    const onReady = vi.fn();
    watchForUpdate(reg as unknown as ServiceWorkerRegistration, onReady, () => true);
    expect(onReady).toHaveBeenCalledWith(install(reg));
  });

  it("reports a worker already waiting when the page loads", () => {
    const worker = new FakeWorker();
    const onReady = vi.fn();
    watchForUpdate(fakeRegistration(worker) as unknown as ServiceWorkerRegistration, onReady, () => true);
    expect(onReady).toHaveBeenCalledWith(worker);
  });

  it("stays quiet on the first install, when nothing controls the page yet", () => {
    const reg = fakeRegistration(new FakeWorker());
    const onReady = vi.fn();
    watchForUpdate(reg as unknown as ServiceWorkerRegistration, onReady, () => false);
    install(reg);
    expect(onReady).not.toHaveBeenCalled();
  });
});

describe("showUpdate", () => {
  it("shows the bar and asks the waiting worker to take over on Reload", () => {
    document.body.innerHTML = '<p id="update" hidden>A new version is ready. <button>Reload</button></p>';
    const bar = document.getElementById("update")!;
    const worker = new FakeWorker();
    showUpdate(bar, worker as unknown as ServiceWorker);
    expect(bar.hidden).toBe(false);
    bar.querySelector("button")!.click();
    expect(worker.postMessage).toHaveBeenCalledWith("skip-waiting");
  });
});
