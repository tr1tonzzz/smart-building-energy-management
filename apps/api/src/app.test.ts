import assert from 'node:assert/strict';
import test from 'node:test';

import { createApp } from './app.js';

test('health endpoint responds successfully', async () => {
  const app = createApp();
  const server = app.listen();
  const address = server.address();
  assert.ok(address && typeof address !== 'string');

  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok' });
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
