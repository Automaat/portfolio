import { DurableObject } from 'cloudflare:workers';

// The matching private signing key only lives on the owner's Mac.
const reader = '1i2VAphgMuDI__0-rEFqcIpdpNOlZoQlwvtN2gWYB2Q';

async function authorized(request) {
  const timestamp = request.headers.get('x-lightdesk-time') ?? '';
  const signature = request.headers.get('x-lightdesk-signature') ?? '';
  if (
    !/^\d{10}$/.test(timestamp) ||
    Math.abs(Date.now() / 1000 - Number(timestamp)) > 60 ||
    !/^[a-zA-Z0-9+/]{86}==$/.test(signature)
  )
    return false;
  const key = await crypto.subtle.importKey(
    'jwk',
    { kty: 'OKP', crv: 'Ed25519', x: reader },
    'Ed25519',
    false,
    ['verify']
  );
  return crypto.subtle.verify(
    'Ed25519',
    key,
    Uint8Array.from(atob(signature), (c) => c.charCodeAt(0)),
    new TextEncoder().encode(request.url + '\n' + timestamp)
  );
}

const day = (ago = 0) => new Date(Date.now() - ago * 86400000).toISOString().slice(0, 10);

export class DailyMetrics extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(
      'CREATE TABLE IF NOT EXISTS totals (day TEXT, page TEXT, ig INTEGER, views INTEGER, clicks INTEGER, PRIMARY KEY(day,page,ig))'
    );
  }

  record(page, ig, click) {
    this.sql.exec(
      'INSERT INTO totals VALUES(?,?,?,?,?) ON CONFLICT(day,page,ig) DO UPDATE SET views=views+excluded.views,clicks=clicks+excluded.clicks',
      day(),
      page,
      Number(ig),
      Number(!click),
      Number(click)
    );
    this.sql.exec('DELETE FROM totals WHERE day < ?', day(27));
  }

  read() {
    return this.sql
      .exec('SELECT * FROM totals WHERE day >= ? ORDER BY day DESC,page,ig', day(27))
      .toArray();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/_metrics') return env.ASSETS.fetch(request);
    const denied = () =>
      new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
    if (url.search) return denied();
    const store = () => env.METRICS.getByName(url.hostname);
    if (request.method === 'GET' && (await authorized(request))) {
      return Response.json(
        { as_of: day(), rows: await store().read() },
        { headers: { 'cache-control': 'private, no-store' } }
      );
    }
    if (
      request.method !== 'POST' ||
      request.headers.get('origin') !== url.origin ||
      request.headers.get('content-type') !== 'text/plain' ||
      !request.body
    )
      return denied();
    let body = '';
    for await (const chunk of request.body) {
      if (chunk.length + body.length > 32) return denied();
      body += new TextDecoder().decode(chunk);
    }
    const event = /^(home|trips|work|blog|contact|other):(ig|other):(view|email)$/.exec(body);
    if (!event) return denied();
    await store().record(event[1], event[2] === 'ig', event[3] === 'email');
    return new Response(null, { status: 204 });
  },
};
