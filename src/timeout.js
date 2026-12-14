// Every wait that belongs to a browser tab must be bounded. After DSH restarts,
// a cited tab belongs to a browser session that no longer exists, and its
// cleanup or read can stay pending forever. A wait that never settles keeps the
// agent stuck before its first model request, where the stop button cannot reach
// it, so the turn never ends. A bounded wait turns that into an ordinary
// "this tab is stale" error the turn can finish on.
export const STOP_TIMEOUT_MS = 8000;

export function boundedWait(promise, ms, message, signal) {
  if (promise == null) return Promise.resolve(promise);
  return new Promise((resolve, reject) => {
    let settled = false;
    let timer;
    const finish = (settle, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener?.("abort", onAbort);
      settle(value);
    };
    const aborted = () => (signal?.reason instanceof Error ? signal.reason : new Error("已取消"));
    const onAbort = () => finish(reject, aborted());
    if (signal?.aborted) {
      finish(reject, aborted());
      return;
    }
    timer = setTimeout(() => finish(reject, new Error(message)), ms);
    timer.unref?.();
    signal?.addEventListener?.("abort", onAbort, { once: true });
    Promise.resolve(promise).then(value => finish(resolve, value), error => finish(reject, error));
  });
}