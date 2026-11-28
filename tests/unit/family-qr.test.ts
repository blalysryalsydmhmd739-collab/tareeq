import { describe, expect, it } from 'vitest';
import {
  THREE_DAYS_MS,
  validateFamilyQrPayload,
} from '@/lib/family-qr';

describe('FamilyQrLinker Security & Validation', () => {
  it('accepts a valid QR payload within 3 days', () => {
    const now = Date.now();
    const raw = JSON.stringify({
      token: '11111111-1111-4111-8111-111111111111',
      childName: 'عمر',
      createdAt: now,
      expiresAt: now + THREE_DAYS_MS,
    });

    const res = validateFamilyQrPayload(raw, now + 1000);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.payload.childName).toBe('عمر');
    }
  });

  it('rejects expired QR payloads (> 3 days)', () => {
    const now = Date.now();
    const raw = JSON.stringify({
      token: '11111111-1111-4111-8111-111111111111',
      childName: 'عمر',
      createdAt: now,
      expiresAt: now + THREE_DAYS_MS,
    });

    const res = validateFamilyQrPayload(raw, now + THREE_DAYS_MS + 5000);
    expect(res.ok).toBe(false);
  });

  it('rejects tampered QR payloads with expiry > 3 days', () => {
    const now = Date.now();
    const raw = JSON.stringify({
      token: '11111111-1111-4111-8111-111111111111',
      childName: 'عمر',
      createdAt: now,
      expiresAt: now + THREE_DAYS_MS * 10,
    });

    const res = validateFamilyQrPayload(raw, now);
    expect(res.ok).toBe(false);
  });

  it('rejects malformed or non-Tareeq QR strings', () => {
    expect(validateFamilyQrPayload('not-json').ok).toBe(false);
    expect(validateFamilyQrPayload(JSON.stringify({ token: 'short' })).ok).toBe(
      false
    );
  });
});
