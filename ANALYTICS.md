# Portfolio measurement

The static site sends one optional same-origin event on load and one per click on a mail link. The browser skips both for Do Not Track or Global Privacy Control. The payload is a fixed page category, an Instagram flag and a view or email action. It omits cookies, referrer headers, full URLs, form fields and visitor identifiers. Cloudflare still handles the HTTP request.

An Instagram event requires a single `utm_source=instagram` or, in the absence of that parameter, an Instagram referrer. Attribution ends on navigation. Email clicks do not confirm enquiries or sales. Counts can include repeat visits and automated requests.

The Cloudflare Worker routes only `/_metrics` ahead of assets. A SQLite Durable Object per hostname keeps daily aggregates and drops rows older than the 28-day UTC window on writes. Only the production hostname sends measurements. Branch previews serve static assets without binding a production database. The test job runs the Worker in Miniflare with a temporary signing key. The read endpoint returns only the current window.

## Reading from Lightdesk

Provision a separate Ed25519 key pair for each installation. The public verification key is the JWK x coordinate in the Worker. Only the private Lightdesk configuration holds the base64 PKCS#8 key. Rotate both together. Never commit the private configuration.

Send GET to the exact HTTPS endpoint without a query string. Sign the URL, newline and decimal Unix time in seconds. Send the time in `X-Lightdesk-Time` and the base64 signature in `X-Lightdesk-Signature`. Signatures expire within 60 seconds of the timestamp. Never log the headers.

Run `npm ci`, `mise run check`, `mise run test`, `npx astro check` and `mise run build` before deployment. Apply the SQLite class migration with the production Worker deployment. Validate using the signed read. The Netlify form is a separate integration and isn't a source of verified submissions on Workers.
