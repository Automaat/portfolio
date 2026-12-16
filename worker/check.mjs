import { Miniflare } from 'miniflare';
import assert from 'node:assert/strict';
import { sign, generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
const { privateKey: key, publicKey } = generateKeyPairSync('ed25519');
const mf = new Miniflare({
  modules: true,
  script: readFileSync('worker/index.js', 'utf8').replace(
    /const reader = '[^']+'/,
    "const reader = '" + publicKey.export({ format: 'jwk' }).x + "'"
  ),
  compatibilityDate: '2026-06-12',
  durableObjects: { METRICS: { className: 'DailyMetrics', useSQLite: true } },
});
try {
  const origin = 'https://example.org',
    url = origin + '/_metrics';
  function post(body, site = origin) {
    return mf.dispatchFetch(url, {
      method: 'POST',
      headers: { origin: site, 'content-type': 'text/plain' },
      body,
    });
  }
  function read(time = Math.floor(Date.now() / 1000), target = url) {
    return mf.dispatchFetch(target, {
      headers: {
        'x-lightdesk-time': String(time),
        'x-lightdesk-signature': sign(null, Buffer.from(url + '\n' + time), key).toString('base64'),
      },
    });
  }
  assert.equal((await mf.dispatchFetch(url)).status, 404);
  assert.equal((await read(1700000000)).status, 404);
  assert.equal((await read(undefined, 'https://other.example.org/_metrics')).status, 404);
  assert.equal((await post('contact:ig:view', 'https://foo.org')).status, 404);
  assert.equal((await post('unknown:ig:view')).status, 404);
  for (const body of [
    'contact:ig:view',
    'contact:ig:view',
    'contact:ig:email',
    'home:other:view',
  ]) {
    assert.equal((await post(body)).status, 204);
  }
  const r = await read();
  assert.equal(r.status, 200);
  const result = await r.json();
  assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0].views, 2);
  assert.equal(result.rows[0].clicks, 1);
} finally {
  await mf.dispose();
}
