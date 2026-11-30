import { useEffect, useSyncExternalStore } from "react";
import { studioApi, errorCode } from "./studioApi";

// The service holds a thread for every waiting strip request, so only a few
// are asked for at once; the rest queue here in order.
const MAX_LOADING = 2;
// A strip still being made answers 503 strip_busy; it is asked for once more.
const BUSY_RETRY_MS = 3000;

const isBusy = (error) => error?.response?.status === 503 && errorCode(error) === "strip_busy";

/**
 * Frame strips by file id. `get` loads once per id (concurrent callers share
 * it); `peek` reads without loading: a strip, "failed", or undefined.
 */
export function createStripCache({
  load = studioApi.strip,
  makeUrl = (blob) => URL.createObjectURL(blob),
  revoke = (url) => URL.revokeObjectURL(url),
  retryDelay = () => new Promise((resolve) => setTimeout(resolve, BUSY_RETRY_MS)),
} = {}) {
  // id -> { state: "loading" | "ready" | "failed", promise, strip?, error? }
  const entries = new Map();
  const listeners = new Set();
  const queue = [];
  let running = 0;

  const emit = () => listeners.forEach((fn) => fn());

  function pump() {
    while (running < MAX_LOADING && queue.length) {
      running += 1;
      queue.shift()().finally(() => {
        running -= 1;
        pump();
      });
    }
  }

  async function loadWithRetry(fileId) {
    try {
      return await load(fileId);
    } catch (error) {
      if (!isBusy(error)) throw error;
      await retryDelay();
      return load(fileId);
    }
  }

  function get(fileId) {
    const existing = entries.get(fileId);
    if (existing) {
      return existing.state === "failed" ? Promise.reject(existing.error) : existing.promise;
    }
    const entry = { state: "loading" };
    entries.set(fileId, entry);
    entry.promise = new Promise((resolve, reject) => {
      queue.push(async () => {
        try {
          const loaded = await loadWithRetry(fileId);
          const url = makeUrl(loaded.blob);
          if (entries.get(fileId) !== entry) {
            revoke(url); // forgotten while loading
          } else {
            entry.state = "ready";
            entry.strip = {
              url, count: loaded.count, interval: loaded.interval,
              tileWidth: loaded.tileWidth, tileHeight: loaded.tileHeight,
            };
            emit();
          }
          resolve(entry.strip ?? loaded);
        } catch (error) {
          if (entries.get(fileId) === entry) {
            entry.state = "failed";
            entry.error = error;
            emit();
          }
          reject(error);
        }
      });
      pump();
    });
    // Callers that ignore the promise (the hook) must not raise unhandled rejections.
    entry.promise.catch(() => {});
    emit();
    return entry.promise;
  }

  function peek(fileId) {
    const entry = entries.get(fileId);
    if (!entry || entry.state === "loading") return undefined;
    return entry.state === "failed" ? "failed" : entry.strip;
  }

  function drop(fileId) {
    const entry = entries.get(fileId);
    if (entry?.strip) revoke(entry.strip.url);
    entries.delete(fileId);
  }

  return {
    get,
    peek,
    forget(fileId) {
      drop(fileId);
      emit();
    },
    clear() {
      [...entries.keys()].forEach(drop);
      emit();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

export const stripCache = createStripCache();

/** A file's strip: the strip, "loading", "failed", or null when there is no file. */
export function useStrip(fileId) {
  const value = useSyncExternalStore(
    stripCache.subscribe,
    () => (fileId ? stripCache.peek(fileId) ?? "loading" : null),
  );
  useEffect(() => {
    if (fileId) stripCache.get(fileId);
  }, [fileId]);
  return value;
}
