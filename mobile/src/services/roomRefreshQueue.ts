export function createRoomRefreshQueue(load: (signal: AbortSignal) => Promise<void>) {
  let current: AbortController | null = null;
  let pending = false;

  function cancel() {
    const previous = current;
    current = null;
    pending = false;
    previous?.abort();
  }

  async function refresh(force = false) {
    if (current && !force) {
      pending = true;
      return;
    }

    cancel();
    const request = new AbortController();
    current = request;

    try {
      await load(request.signal);
    } finally {
      if (current === request) {
        current = null;
        if (pending) void refresh();
      }
    }
  }

  return { refresh, cancel };
}
