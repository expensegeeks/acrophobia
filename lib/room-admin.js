import { env } from 'cloudflare:workers';

export async function isRoomAdmin(user) {
  if (!user?.userId || !user.email) return false;
  const bytes = new TextEncoder().encode(user.email.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return hex === env.ACRO_ADMIN_EMAIL_SHA256;
}
