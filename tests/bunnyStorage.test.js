import assert from 'node:assert/strict';
import test from 'node:test';
import { storageConfig, checkStorage } from '../server/bunnyStorage.js';

const env = {
  BUNNY_STORAGE_ENDPOINT: 'https://sg.storage.bunnycdn.com/',
  BUNNY_STORAGE_ZONE: 'demo-zone',
  BUNNY_ACCESS_KEY: ' fixture-only ',
  BUNNY_CDN_URL: 'https://cdn.example.test/'
};

test('Bunny uses the same regional zone for reads and writes and keeps the key server-side', async () => {
  const config = storageConfig(env);
  assert.equal(config.base, 'https://sg.storage.bunnycdn.com/demo-zone');
  assert.equal(config.cdn, 'https://cdn.example.test');
  const fromUrl = storageConfig({ BUNNY_STORAGE_URL: config.base + '/', BUNNY_ACCESS_KEY: env.BUNNY_ACCESS_KEY });
  assert.equal(fromUrl.base, config.base);
  const response = new Response('private listing');
  const result = await checkStorage(config, async (url, init) => {
    assert.equal(url, config.base + '/');
    assert.equal(init.method, 'GET');
    assert.equal(init.headers.AccessKey, 'fixture-only');
    assert.equal(init.redirect, 'error');
    return response;
  });
  assert.deepEqual(result, { ok: true, status: 200 });
  assert.ok(response.bodyUsed);
});

test('Bunny rejects non-storage endpoints and missing server keys before connecting', async () => {
  for (const overrides of [
    { BUNNY_STORAGE_ENDPOINT: 'http://storage.bunnycdn.com' },
    { BUNNY_STORAGE_ENDPOINT: 'https://storage.bunnycdn.com.example.test' },
    { BUNNY_STORAGE_ZONE: 'demo/other' },
    { BUNNY_ACCESS_KEY: '', VITE_BUNNY_ACCESS_KEY: 'client-key' }
  ]) {
    const config = storageConfig({ ...env, ...overrides });
    assert.ok(config.error);
    const result = await checkStorage(config, () => assert.fail('Unexpected network request'));
    assert.equal(result.status, 503);
  }
});

test('Bunny authorization failures are distinct from network failures and exclude provider data', async () => {
  const config = storageConfig(env);
  for (const status of [401, 403]) {
    const denied = await checkStorage(config, async () => new Response('private', { status }));
    assert.equal(denied.status, status);
    assert.match(denied.error, /zone password/);
    assert.doesNotMatch(JSON.stringify(denied), /fixture-only|private/);
  }
  const offline = await checkStorage(config, async () => { throw Error('private'); });
  assert.equal(offline.status, 502);
  assert.doesNotMatch(offline.error, /private/);
});
