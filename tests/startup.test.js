import test from 'node:test';
import process from 'node:process';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { createServer as createSocket } from 'node:net';
import { build, createServer } from 'vite';

test('production bundle compiles in memory without replacing dist', async () => {
  const result = await build({ build: { write: false }, logLevel: 'error' });
  assert.ok(result.output.some(file => file.fileName === 'index.html'));
});

test('Vite serves the app entry on a separate local port', async t => {
  const server = await createServer({
    cacheDir: 'node_modules/.vite-baseline',
    server: { host: '127.0.0.1', port: 15173, hmr: false, open: false },
    optimizeDeps: { noDiscovery: true },
    logLevel: 'error'
  });
  t.after(() => server.close());
  await server.listen();
  for (const key of ['VITE_BUNNY_ACCESS_KEY', 'VITE_BUNNY_STREAM_API_KEY', 'VITE_MOBICOMM_AUTH_KEY']) {
    assert.ok(!Object.hasOwn(server.config.env, key), key + ' must stay on the server');
  }
  const url = server.resolvedUrls.local[0];
  const response = await fetch(url);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /src\/main\.jsx/);
  assert.equal((await fetch(new URL('/src/main.jsx', url))).status, 200);
});

test('upload server answers the local health check', { timeout: 20000 }, async t => {
  const socket = createSocket();
  socket.listen(0);
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise(resolve => socket.close(resolve));
  const child = spawn(process.execPath, ['index.js'], {
    cwd: new URL('../server/', import.meta.url),
    env: { ...process.env, PORT: String(port) },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'inherit']
  });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null && child.pid) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
  });
  await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', code => reject(new Error('Server exited with code ' + code)));
    child.stdout.on('data', data => {
      if (data.toString().includes('Server listening')) resolve();
    });
    t.signal.addEventListener('abort', () => reject(t.signal.reason), { once: true });
  });
  const response = await fetch('http://127.0.0.1:' + port + '/');
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'Bunny upload proxy running');
  // An empty payload exercises routing without a valid phone or a real SMS.
  const otp = await fetch(new URL('/api/trainer-otp/request', response.url), {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5174' }, body: '{}'
  });
  assert.ok([400, 403, 503].includes(otp.status));
  assert.match((await otp.json()).code, /^trainer\/(phone|otp-origin|otp-config)$/);
});
