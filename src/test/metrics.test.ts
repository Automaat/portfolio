import { expect, it, vi } from 'vitest';
import { campaign, category, linkCampaign, startMetrics } from '../metrics';

it('projects only a section and an Instagram flag', () => {
  const url = new URL('https://example.org/pl/trips/private?utm_source=instagram&user=hidden');
  expect(category(url, '')).toBe('trips:ig');
  url.searchParams.append('utm_source', 'instagram');
  expect(category(url, '')).toBe('trips:other');
  expect(category(new URL('https://example.org/pl/'), 'https://l.instagram.com/x')).toBe('home:ig');
  expect(category(new URL('https://example.org/contact/'), 'https://notinstagram.com')).toBe(
    'contact:other'
  );
  expect(category(new URL('https://example.org/customer/123'), 'bad url')).toBe('other:other');
});

it('carries only a complete campaign into contact links and an editable email reference', () => {
  const tag = 'beef'.repeat(8);
  const url = new URL(
    'https://example.org/pl/?utm_source=instagram&utm_medium=social&utm_campaign=ice&utm_content=' +
      tag +
      '&name=private'
  );
  expect(campaign(url)).toEqual({ slug: 'ice', tag });
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
    const bad = new URL(url);
    bad.searchParams.append(key, 'extra');
    expect(campaign(bad)).toBeUndefined();
    bad.searchParams.set(key, 'invalid field');
    expect(campaign(bad)).toBeUndefined();
    bad.searchParams.delete(key);
    expect(campaign(bad)).toBeUndefined();
  }
  document.body.innerHTML =
    '<a href="https://example.org/pl/contact/">PL</a><a href="https://outside.example/contact/">outside</a><a href="mailto:marcin@skalski.com?subject=Brief&body=two%20words">mail</a>';
  linkCampaign(url, { slug: 'ice', tag });
  const [pl, external, mail] = Array.from(document.links);
  expect(campaign(new URL(pl.href))).toEqual({ slug: 'ice', tag });
  expect(pl.href).not.toContain('private');
  expect(external.search).toBe('');
  expect(decodeURIComponent(mail.href)).toBe(
    'mailto:marcin@skalski.com?subject=Brief [IG-beefbeefbe]&body=two words'
  );
  document.body.replaceChildren();
});

it('honours privacy signals and counts a draft click without its contents', () => {
  const tag = 'a'.repeat(32);
  const url =
    'https://example.org/pl/contact/?utm_source=instagram&utm_medium=social&utm_campaign=ice&utm_content=' +
    tag +
    '&name=private';
  const send = vi.fn().mockResolvedValue({});
  vi.stubGlobal('fetch', send);
  vi.stubGlobal('location', new URL(url));
  document.body.innerHTML =
    '<a href="mailto:marcin@skalski.com?body=private"><span>Draft</span></a>';
  try {
    for (const optOut of [{ doNotTrack: '1' }, { globalPrivacyControl: true }]) {
      vi.stubGlobal('navigator', optOut);
      startMetrics();
    }
    expect(send).not.toHaveBeenCalled();
    expect(document.links[0].href).not.toContain('IG-');
    vi.stubGlobal('navigator', {});
    startMetrics();
    const label = document.querySelector('span')!;
    label.addEventListener('click', (e) => e.preventDefault());
    label.click();
    expect(send.mock.calls.map(([, init]) => init.body)).toEqual([
      'contact:ig:view:' + tag,
      'contact:ig:email:' + tag,
    ]);
    expect(JSON.stringify(send.mock.calls)).not.toContain('private');
  } finally {
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  }
});
