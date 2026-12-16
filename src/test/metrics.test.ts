import { expect, it } from 'vitest';
import { category } from '../metrics';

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
