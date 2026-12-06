import { createHash, randomInt } from 'crypto';

export const OTP_TTL_SECONDS = 300;
export const OTP_MAX_ATTEMPTS = 5;

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

/**
 * Normalizes Arabic-Indic digits (٠-٩) to ASCII (0-9) and strips non-digits.
 */
export function normalizeOtpDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch)
    .replace(/\D/g, '');
}

/**
 * Generates a cryptographically secure 6-digit numeric OTP.
 */
export function generateNumericOtp(): string {
  return String(randomInt(100000, 1000000));
}

/**
 * Hashes an OTP with a server-side salt using SHA-256.
 */
export function hashOtp(
  otp: string,
  salt = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'tareeq-otp-salt'
): string {
  return createHash('sha256').update(`${otp}:${salt}`).digest('hex');
}
