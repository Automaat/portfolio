import { Miniflare } from 'miniflare';
import assert from 'node:assert/strict';
import { createHash, sign, generateKeyPairSync } from 'node:crypto';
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
  assert.deepEqual(result.campaigns, { partial: false, rows: [] });
  const tag = 'a'.repeat(32);
  for (const body of [
    'home:other:view:' + tag,
    'home:ig:view:invalid',
    'home:ig:view:' + tag + '0',
    'x'.repeat(65),
  ])
    assert.equal((await post(body)).status, 404);
  for (const kind of ['view', 'email'])
    assert.equal((await post('contact:ig:' + kind + ':' + tag)).status, 204);
  const digest = createHash('sha256').update(tag).digest('hex');
  const first = await (await read()).json();
  assert.equal(first.rows[0].views, 3);
  assert.deepEqual(first.campaigns, { partial: false, rows: [{ digest, views: 1, clicks: 1 }] });
  for (let i = 0; i < 64; i++) await post('contact:ig:view:' + i.toString(16).padStart(32, '0'));
  await post('contact:ig:view:' + tag);
  const full = await (await read()).json();
  assert.equal(full.rows[0].views, 68);
  assert.equal(full.campaigns.partial, true);
  assert.equal(full.campaigns.rows.length, 64);
  assert.equal(full.campaigns.rows.find((r) => r.digest === digest).views, 2);
} finally {
  await mf.dispose();
}
