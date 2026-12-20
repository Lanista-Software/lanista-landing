/**
 * Lanista panel (SaaS) addresses. The landing only links there: sign-up,
 * trial and payment live in the panel.
 */
// v2026.12.2 (2026-11-30) opened the new address; the old hesap-takip.lanista.com.tr
// keeps working during the transition, but links point here.
export const APP_URL = 'https://app.lanista.com.tr'
export const APP_LOGIN = `${APP_URL}/panel/giris`
/** Kontör purchase in the panel (Ayarlar › e-Fatura kontör; shown to the Owner or a manager while e-Fatura is on); signed-out visitors return here after login. */
export const APP_KONTOR = `${APP_URL}/panel/ayarlar#kontor`

/** Sign-up, optionally preselecting a panel product (underscore ids, e.g. `yedek_parca`, `efatura`). */
export function appSignup(product?: string) {
  return product ? `${APP_URL}/panel/kayit?urun=${encodeURIComponent(product)}` : `${APP_URL}/panel/kayit`
}
