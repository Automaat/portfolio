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

export function startMetrics() {
  if (
    navigator.doNotTrack === '1' ||
    ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl)
  )
    return;
  const prefix = category(new URL(location.href), document.referrer);
  const count = (kind: 'view' | 'email') =>
    void fetch('/_metrics', {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain' },
      body: prefix + ':' + kind,
    }).catch(() => {
      /* The site stays usable offline. */
    });
  count('view');
  document.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a[href^="mailto:"]'))
      count('email');
  });
}
