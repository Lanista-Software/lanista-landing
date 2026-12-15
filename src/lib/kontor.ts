/**
 * Kontör satın alma formu (is-listesi 225; Lanista Merkezi › hub/src/kontorSales.ts,
 * PLAN D-5 seçenek B). Panel kullanmayan işletme e-Fatura kontör paketini buradan
 * alır. Landing ödeme kodu tutmaz: fiyat, paket ve doğrulama merkezde; form yalnız
 * alıcı bilgisini ve paketi gönderir, ödeme iyzico'nun kendi formunda yapılır.
 *
 * Tarayıcı kodu da bu dosyayı içe aktarır: `#contentrain` içe aktarılmaz, metin yok.
 */

/** Lanista Merkezi kökü (canlı: api.lanista.com.tr). Uç: POST /public/kontor/checkout */
export const KONTOR_API = (import.meta.env.PUBLIC_LANISTA_API || 'https://api.lanista.com.tr').replace(/\/+$/, '')

/**
 * Turnstile site anahtarı. Merkezdeki TURNSTILE_SECRET ile aynı Cloudflare
 * widget'ına ait olmalı; Studio formlarınınkinden farklıysa
 * PUBLIC_KONTOR_TURNSTILE_SITE_KEY verilir.
 */
export const KONTOR_TURNSTILE_SITE_KEY = import.meta.env.PUBLIC_KONTOR_TURNSTILE_SITE_KEY || import.meta.env.PUBLIC_TURNSTILE_SITE_KEY || ''

export type KontorField = 'taxId' | 'title' | 'taxOffice' | 'address' | 'district' | 'city' | 'email' | 'phone' | 'contactName'

export interface KontorFieldRule {
  name: KontorField
  required: boolean
  min?: number
  max: number
  type?: 'email' | 'tel' | 'taxId'
  autocomplete: string
}

/** Sunucunun (kontorSales.ts › parseBuyer) sınırlarıyla aynı; son söz sunucunun */
export const KONTOR_FIELDS: readonly KontorFieldRule[] = [
  { name: 'taxId', required: true, min: 10, max: 11, type: 'taxId', autocomplete: 'off' },
  { name: 'title', required: true, min: 2, max: 200, autocomplete: 'organization' },
  // VKN (10 hane) ise zorunlu; TCKN'de boş kalabilir (betik ayrıca denetler)
  { name: 'taxOffice', required: false, min: 2, max: 60, autocomplete: 'off' },
  { name: 'address', required: true, min: 5, max: 300, autocomplete: 'street-address' },
  { name: 'district', required: false, max: 60, autocomplete: 'address-level2' },
  { name: 'city', required: true, min: 2, max: 40, autocomplete: 'address-level1' },
  { name: 'contactName', required: true, min: 3, max: 120, autocomplete: 'name' },
  { name: 'email', required: true, max: 120, type: 'email', autocomplete: 'email' },
  { name: 'phone', required: true, max: 20, type: 'tel', autocomplete: 'tel' },
]

/** Merkezin hata kodu → ilgili alan ve ileti anahtarı (ui sözlüğü › kontor.error.*) */
export interface KontorErrorView {
  field?: KontorField | 'kvkk' | 'package'
  key: string
}

const BUYER_FIELD: Record<string, KontorField | 'kvkk'> = {
  buyer_tax_id: 'taxId',
  buyer_title: 'title',
  buyer_tax_office: 'taxOffice',
  buyer_address: 'address',
  buyer_city: 'city',
  buyer_email: 'email',
  buyer_phone: 'phone',
  buyer_contact_name: 'contactName',
  buyer_kvkk: 'kvkk',
}

/** Bilinen genel kodlar; bilinmeyen kod `kontor.error.generic` */
const GENERAL = new Set(['use_panel', 'captcha', 'rate_limited', 'sales_closed', 'payment_not_configured', 'unknown_package', 'iyzico'])

export function kontorError(code: unknown): KontorErrorView {
  const c = typeof code === 'string' ? code : ''
  const field = BUYER_FIELD[c]
  if (field)
    return { field, key: `kontor.error.${c}` }
  if (c === 'unknown_package')
    return { field: 'package', key: 'kontor.error.unknown_package' }
  // Merkez göçü uygulanmadan yayın: kullanıcı için satış kapalıyla aynı
  if (c === 'not_migrated')
    return { key: 'kontor.error.payment_not_configured' }
  return { key: GENERAL.has(c) ? `kontor.error.${c}` : 'kontor.error.generic' }
}

/** Formun gösterdiği bütün ileti anahtarları (derlemede ui sözlüğünden okunur) */
export const KONTOR_ERROR_KEYS = [
  ...Object.keys(BUYER_FIELD).map(c => `kontor.error.${c}`),
  ...[...GENERAL].map(c => `kontor.error.${c}`),
  'kontor.error.generic',
] as const

/** Dönüş adresindeki sonuç (merkez › /pay/kontor/callback → /kontor/?durum=…&siparis=…) */
export function kontorResult(search: string): { state: 'success' | 'failed' | null, order: string } {
  const q = new URLSearchParams(search)
  const durum = q.get('durum')
  const order = (q.get('siparis') ?? '').replace(/[^\w-]/g, '').slice(0, 40)
  return { state: durum === 'basarili' ? 'success' : durum === 'hata' ? 'failed' : null, order }
}
