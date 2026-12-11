import { describe, expect, it } from 'vitest';
import { isExpiring } from './deezer';

const NOW = 1_797_000_000_000;
const link = (expiresInSeconds: number) =>
  `https://cdnt-preview.dzcdn.net/api/1/1/a/b/c/0/abc.mp3?hdnea=exp=${NOW / 1000 + expiresInSeconds}~acl=/api/*~hmac=00`;

describe('isExpiring', () => {
  it('accepts a link valid for the whole round', () => {
    expect(isExpiring(link(900), NOW)).toBe(false);
  });

  it('rejects a link that expires within the margin', () => {
    expect(isExpiring(link(60), NOW)).toBe(true);
  });

  it('rejects an expired link', () => {
    expect(isExpiring(link(-86_400), NOW)).toBe(true);
  });

  it('trusts a link without expiry date', () => {
    expect(isExpiring('https://example.com/extrait.mp3', NOW)).toBe(false);
  });
});
