const requests = new Map<string, Set<AbortController>>();

export function trackSessionRequest(token: string | undefined, controller: AbortController) {
  if (!token) return () => {};

  const active = requests.get(token) ?? new Set<AbortController>();
  requests.set(token, active);
  active.add(controller);

  return () => {
    active.delete(controller);
    if (!active.size && requests.get(token) === active) requests.delete(token);
  };
}

export function cancelSessionRequests(token: string | undefined) {
  if (!token) return;
  const active = requests.get(token);
  requests.delete(token);
  active?.forEach(controller => controller.abort());
}
