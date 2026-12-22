// Resolve the zone once for the read check, uploads and deletes. The AccessKey
// belongs to the storage zone and is independent of the Bunny Stream API key.
export function storageConfig(env) {
  const value = name => (env[name] || env['VITE_' + name] || '').trim().replace(/\/+$/, '');
  const zone = value('BUNNY_STORAGE_ZONE');
  const endpoint = value('BUNNY_STORAGE_ENDPOINT');
  const accessKey = env.BUNNY_ACCESS_KEY?.trim();
  if (!accessKey) return { error: 'Set BUNNY_ACCESS_KEY in the server environment.' };
  let url;
  try {
    url = new URL(endpoint && zone ? endpoint + '/' + zone : value('BUNNY_STORAGE_URL'));
  } catch {
    return { error: 'Set the Bunny Storage endpoint and zone name on the server.' };
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash ||
      !/^(?:[a-z0-9-]+\.)?storage\.bunnycdn\.com$/.test(url.hostname) ||
      !/^\/[a-zA-Z0-9_-]+$/.test(url.pathname)) {
    return { error: 'Check the regional endpoint and zone name in Bunny Storage settings.' };
  }
  return { base: url.href, cdn: value('BUNNY_CDN_URL') || url.href, accessKey };
}

export async function checkStorage(config, request = fetch) {
  if (config.error) return { ok: false, status: 503, error: config.error };
  try {
    const response = await request(config.base + '/', {
      method: 'GET', headers: { AccessKey: config.accessKey },
      redirect: 'error', signal: AbortSignal.timeout(10000)
    });
    // The listing can contain private filenames. Never send it to the browser.
    await response.body?.cancel();
    const { ok, status } = response;
    if (ok) return { ok, status };
    const error = [401, 403].includes(status)
      ? 'Bunny rejected storage access. Check the zone password, name and regional endpoint.'
      : 'Bunny Storage did not accept the read check.';
    return { ok, status, error };
  } catch {
    return { ok: false, status: 502, error: 'Could not reach the configured Bunny Storage endpoint.' };
  }
}
