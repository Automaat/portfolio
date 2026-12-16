# Portfolio measurement

The static site sends one optional same-origin event on load and one per click on a mail link. The browser skips both for Do Not Track or Global Privacy Control. The payload is a fixed page category, an Instagram flag and a view or email action. It omits cookies, referrer headers, full URLs, form fields and visitor identifiers. Cloudflare still handles the HTTP request.

An Instagram event requires a single `utm_source=instagram` or, in the absence of that parameter, an Instagram referrer. A complete Lightdesk link adds a 32-character lowercase hexadecimal campaign token to the payload. The page carries only the four validated UTM fields into direct, untagged contact links on this origin. Following such a link counts a second page view. Other navigation drops the attribution. Email drafts include an editable IG reference with the first ten token characters. DNT and GPC also disable link decoration. Email clicks do not confirm enquiries or sales. Counts can include repeat visits and automated requests.

The Cloudflare Worker routes only `/_metrics` ahead of assets. A SQLite Durable Object per hostname keeps daily aggregates and drops rows older than the 28-day UTC window on writes. Only the production hostname sends measurements. Branch previews serve static assets without binding a production database. The test job runs the Worker in Miniflare with a temporary signing key. The read endpoint returns only the current window.

The optional campaign breakdown is a subset of Instagram counts. It stores SHA-256 digests of public campaign tokens and daily totals. The Worker accepts at most 64 distinct digests per UTC day. Overflow sets `campaigns.partial` for the reporting window. Existing buckets and overall counters keep updating. A public token and a mail subject can be copied or forged. Neither proves who visited or sent mail.

## Reading from Lightdesk

Provision a separate Ed25519 key pair for each installation. The public verification key is the JWK x coordinate in the Worker. Only the private Lightdesk configuration holds the base64 PKCS#8 key. Rotate both together. Never commit the private configuration.

Send GET to the exact HTTPS endpoint without a query string. Sign the URL, newline and decimal Unix time in seconds. Send the time in `X-Lightdesk-Time` and the base64 signature in `X-Lightdesk-Signature`. Signatures expire within 60 seconds of the timestamp. Never log the headers.

Run `npm ci`, `mise run check`, `mise run test`, `npx astro check` and `mise run build` before deployment. Apply the SQLite class migration with the production Worker deployment. Validate using the signed read. Netlify builds use the Netlify form. Other builds open an editable email draft and display the direct address. No message goes through the Worker.
