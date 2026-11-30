/**
 * Lanista panel (SaaS) addresses. The landing only links there: sign-up,
 * trial and payment live in the panel.
 */
// v2026.12.2 (2026-11-30) opened the new address; the old hesap-takip.lanista.com.tr
// keeps working during the transition, but links point here.
export const APP_URL = 'https://app.lanista.com.tr'
export const APP_LOGIN = `${APP_URL}/panel/giris`

/** Sign-up, optionally preselecting a panel product (underscore ids, e.g. `yedek_parca`, `efatura`). */
export function appSignup(product?: string) {
  return product ? `${APP_URL}/panel/kayit?urun=${encodeURIComponent(product)}` : `${APP_URL}/panel/kayit`
}
