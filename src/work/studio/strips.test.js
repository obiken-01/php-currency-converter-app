import { describe, expect, it, vi } from "vitest";
const { createStripCache } = await import("./strips");

// studioApi pulls in the Work client, which reads localStorage at import.
vi.mock("../api/workApi", () => ({ getAccessToken: vi.fn(), refreshAccessToken: vi.fn() }));

const layout = { count: 4, interval: 1.5, tileWidth: 160, tileHeight: 90 };
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};
const flush = () => new Promise((r) => setTimeout(r, 0));
const busy = () => Object.assign(new Error("busy"), { response: { status: 503, data: { code: "strip_busy" } } });

function setup(load, extra = {}) {
  let n = 0;
  const makeUrl = vi.fn(() => `blob:${++n}`);
  const revoke = vi.fn();
  const cache = createStripCache({ load, makeUrl, revoke, retryDelay: () => Promise.resolve(), ...extra });
  return { cache, makeUrl, revoke };
}

describe("createStripCache", () => {
  it("dedupes concurrent gets into one load", async () => {
    const load = vi.fn(() => Promise.resolve({ blob: "b", ...layout }));
    const { cache } = setup(load);
    const [a, b] = await Promise.all([cache.get("f1"), cache.get("f1")]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
    expect(a).toEqual({ url: "blob:1", ...layout });
    expect(cache.peek("f1")).toBe(a);
    expect(await cache.get("f1")).toBe(a);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("remembers a failure and retries only after forget", async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error("x")).mockResolvedValue({ blob: "b", ...layout });
    const { cache } = setup(load);
    await expect(cache.get("f1")).rejects.toThrow("x");
    expect(cache.peek("f1")).toBe("failed");
    await expect(cache.get("f1")).rejects.toThrow();
    expect(load).toHaveBeenCalledTimes(1);
    cache.forget("f1");
    expect(cache.peek("f1")).toBeUndefined();
    await cache.get("f1");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("forget revokes the url and the next get reloads", async () => {
    const load = vi.fn(() => Promise.resolve({ blob: "b", ...layout }));
    const { cache, revoke } = setup(load);
    await cache.get("f1");
    cache.forget("f1");
    expect(revoke).toHaveBeenCalledWith("blob:1");
    expect((await cache.get("f1")).url).toBe("blob:2");
  });

  it("clear revokes everything", async () => {
    const load = vi.fn(() => Promise.resolve({ blob: "b", ...layout }));
    const { cache, revoke } = setup(load);
    await cache.get("a");
    await cache.get("b");
    cache.clear();
    expect(revoke).toHaveBeenCalledTimes(2);
    expect(cache.peek("a")).toBeUndefined();
  });

  it("revokes a load that finishes after it was forgotten", async () => {
    const d = deferred();
    const { cache, revoke, makeUrl } = setup(() => d.promise);
    const p = cache.get("f1");
    const rejected = expect(p).rejects.toThrow("forgotten");
    cache.forget("f1");
    d.resolve({ blob: "b", ...layout });
    await rejected;
    expect(cache.peek("f1")).toBeUndefined();
    expect(makeUrl).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith(makeUrl.mock.results[0].value);
  });

  it("loads at most two strips at once, the rest in order", async () => {
    const ds = [deferred(), deferred(), deferred()];
    const load = vi.fn((id) => ds[Number(id)].promise);
    const { cache } = setup(load);
    const ps = [cache.get("0"), cache.get("1"), cache.get("2")];
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
    ds[1].resolve({ blob: "b", ...layout });
    await flush();
    expect(load).toHaveBeenCalledTimes(3);
    expect(load.mock.calls[2][0]).toBe("2");
    ds[0].resolve({ blob: "b", ...layout });
    ds[2].resolve({ blob: "b", ...layout });
    await Promise.all(ps);
  });

  it("skips a strip forgotten while queued", async () => {
    const ds = [deferred(), deferred()];
    const load = vi.fn((id) => (ds[Number(id)] ?? deferred()).promise);
    const { cache } = setup(load);
    cache.get("0");
    cache.get("1");
    const queued = cache.get("2");
    const rejected = expect(queued).rejects.toThrow("forgotten");
    cache.forget("2");
    ds[0].resolve({ blob: "b", ...layout });
    ds[1].resolve({ blob: "b", ...layout });
    await rejected;
    expect(load.mock.calls.map((c) => c[0])).toEqual(["0", "1"]);
  });

  it("retries a busy strip once, then marks it failed", async () => {
    const load = vi.fn().mockRejectedValueOnce(busy()).mockResolvedValue({ blob: "b", ...layout });
    const { cache } = setup(load);
    await cache.get("f1");
    expect(load).toHaveBeenCalledTimes(2);

    const always = vi.fn().mockRejectedValue(busy());
    const second = setup(always);
    await expect(second.cache.get("f2")).rejects.toBeTruthy();
    expect(always).toHaveBeenCalledTimes(2);
    expect(second.cache.peek("f2")).toBe("failed");
  });

  it("does not retry other errors", async () => {
    const load = vi.fn().mockRejectedValue(Object.assign(new Error("x"), { response: { status: 500, data: { code: "strip_failed" } } }));
    const { cache } = setup(load);
    await expect(cache.get("f1")).rejects.toBeTruthy();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("notifies subscribers on change until unsubscribed", async () => {
    const { cache } = setup(() => Promise.resolve({ blob: "b", ...layout }));
    const fn = vi.fn();
    const off = cache.subscribe(fn);
    await cache.get("f1");
    expect(fn).toHaveBeenCalled();
    off();
    fn.mockClear();
    cache.forget("f1");
    expect(fn).not.toHaveBeenCalled();
  });
});
