import { describe, expect, it } from 'vitest';
import { readAccountConfig } from './config';
import { isAuthCallback, restoredUrl, safeUrl } from './returnUrl';

const NOW = 1_000_000;

describe('isAuthCallback', () => {
  it('spots the Auth0 redirect back', () => {
    expect(isAuthCallback('http://localhost:5173/?code=abc&state=xyz')).toBe(true);
    expect(isAuthCallback('http://localhost:5173/?error=access_denied&state=xyz')).toBe(true);
    expect(isAuthCallback('http://localhost:5173/#room-1')).toBe(false);
    expect(isAuthCallback('http://localhost:5173/?code=abc')).toBe(false);
  });
});

describe('restoredUrl', () => {
  it('strips Auth0 params and puts the room hash back', () => {
    const saved = { href: 'http://localhost:5173/#igloo-42', at: NOW - 5000 };
    expect(restoredUrl('http://localhost:5173/?code=abc&state=xyz', saved, NOW)).toBe('http://localhost:5173/#igloo-42');
  });

  it('keeps unrelated query params', () => {
    expect(restoredUrl('http://localhost:5173/?debug=1&code=abc&state=xyz', null, NOW)).toBe('http://localhost:5173/?debug=1');
  });

  it('restores the room after logout too (no Auth0 params)', () => {
    const saved = { href: 'https://brr.example.com/#room-7', at: NOW - 1000 };
    expect(restoredUrl('https://brr.example.com/', saved, NOW)).toBe('https://brr.example.com/#room-7');
  });

  it('ignores stale, cross-origin or other-page saves, and never overrides a hash already present', () => {
    const href = 'http://localhost:5173/?code=a&state=b';
    expect(restoredUrl(href, { href: 'http://localhost:5173/#old', at: NOW - 11 * 60_000 }, NOW)).toBe('http://localhost:5173/');
    expect(restoredUrl(href, { href: 'https://evil.example.com/#x', at: NOW }, NOW)).toBe('http://localhost:5173/');
    expect(restoredUrl(href, { href: 'http://localhost:5173/other#x', at: NOW }, NOW)).toBe('http://localhost:5173/');
    expect(restoredUrl('http://localhost:5173/#mine', { href: 'http://localhost:5173/#theirs', at: NOW }, NOW)).toBe(
      'http://localhost:5173/#mine',
    );
  });
});

describe('safeUrl', () => {
  it('accepts same-origin targets only', () => {
    const base = new URL('http://localhost:5173/');
    expect(safeUrl('/#room', base)?.href).toBe('http://localhost:5173/#room');
    expect(safeUrl('https://evil.example.com/', base)).toBeNull();
    expect(safeUrl('javascript:alert(1)', base)).toBeNull();
  });
});

describe('readAccountConfig', () => {
  const full = {
    VITE_AUTH0_DOMAIN: 'https://brr.us.auth0.com/',
    VITE_AUTH0_CLIENT_ID: 'abc',
    VITE_AUTH0_AUDIENCE: 'https://api.example.com',
    VITE_API_URL: 'http://localhost:8787/',
  } as unknown as ImportMetaEnv;

  it('normalizes a complete config', () => {
    expect(readAccountConfig(full)).toEqual({
      domain: 'brr.us.auth0.com',
      clientId: 'abc',
      audience: 'https://api.example.com',
      apiUrl: 'http://localhost:8787',
    });
  });

  it('turns login off when anything is missing', () => {
    expect(readAccountConfig({ ...full, VITE_API_URL: '' } as ImportMetaEnv)).toBeNull();
    expect(readAccountConfig({} as ImportMetaEnv)).toBeNull();
  });
});
