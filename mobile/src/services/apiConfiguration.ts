export function resolveApiConfiguration(value: string | undefined, distribution: boolean) {
  const address = value?.trim() ?? '';
  if (!/^https?:\/\//i.test(address)) return null;
  try {
    const url = new URL(address);
    if (!['http:', 'https:'].includes(url.protocol) ||
        (distribution && url.protocol !== 'https:') ||
        !url.hostname || url.username || url.password || url.search || url.hash ||
        !/\/api\/?$/.test(url.pathname)) return null;

    const api = url.href.replace(/\/$/, '');
    return { api, websocket: api.replace(/^http/, 'ws').replace(/\/api$/, '') };
  } catch {
    return null;
  }
}
