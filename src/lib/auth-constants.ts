/**
 * Shared authentication constants (safe for both client and server).
 */
export const PRIMARY_ADMIN_EMAIL = 'blalysryalsydmhmd739@gmail.com';

export const REVIEWER_ROLE = 'moderator' as const;
export const ADMIN_ROLE = 'admin' as const;

export const ROLE_LABELS_AR: Record<'user' | 'moderator' | 'admin', string> = {
  user: 'مستخدم',
  moderator: 'مراجع موثوق',
  admin: 'مسؤول النظام',
};
