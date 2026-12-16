export function category(url: URL, referrer: string) {
  const slug = url.pathname.replace(/^\/pl(?=\/|$)/, '').split('/')[1] || 'home';
  const page = ['home', 'trips', 'work', 'blog', 'contact'].includes(slug) ? slug : 'other';
  const tagged = url.searchParams.getAll('utm_source');
  let instagram = tagged.length === 1 && tagged[0] === 'instagram';
  if (!tagged.length && referrer) {
    try {
      const host = new URL(referrer).hostname;
      instagram = host === 'instagram.com' || host.endsWith('.instagram.com');
    } catch {
      instagram = false;
    }
  }
  return page + ':' + (instagram ? 'ig' : 'other');
}

export function campaign(url: URL) {
  const values = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].map((key) =>
    url.searchParams.getAll(key)
  );
  if (values.some((v) => v.length !== 1)) return;
  const [[source], [medium], [slug], [tag]] = values;
  if (
    source !== 'instagram' ||
    medium !== 'social' ||
    !/^[a-z][a-z0-9_-]{0,79}$/.test(slug) ||
    !/^[a-f0-9]{32}$/.test(tag)
  )
    return;
  return { slug, tag };
}

export function linkCampaign(url: URL, ref: { slug: string; tag: string }) {
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    const target = new URL(a.href, url);
    if (target.protocol === 'mailto:' && target.pathname === 'marcin@skalski.com') {
      const subject = target.searchParams.get('subject') || 'Portfolio';
      target.searchParams.set('subject', subject + ' [IG-' + ref.tag.slice(0, 10) + ']');
      a.href = target.href.replaceAll('+', '%20');
    } else if (
      target.origin === url.origin &&
      /^\/(pl\/)?contact\/?$/.test(target.pathname) &&
      !target.search
    ) {
      target.search = new URLSearchParams({
        utm_source: 'instagram',
        utm_medium: 'social',
        utm_campaign: ref.slug,
        utm_content: ref.tag,
      }).toString();
      a.href = target.href;
    }
  }
}

export function startMetrics() {
  if (
    navigator.doNotTrack === '1' ||
    ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl)
  )
    return;
  const url = new URL(location.href);
  const ref = campaign(url);
  const prefix = category(url, document.referrer);
  if (ref) linkCampaign(url, ref);
  const count = (kind: 'view' | 'email') =>
    void fetch('/_metrics', {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain' },
      body: prefix + ':' + kind + (ref ? ':' + ref.tag : ''),
    }).catch(() => {
      /* The site stays usable offline. */
    });
  count('view');
  document.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a[href^="mailto:"]'))
      count('email');
  });
}
