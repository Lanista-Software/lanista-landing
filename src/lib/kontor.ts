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
 * Turnstile site anahtarı: merkezdeki TURNSTILE_SECRET ile aynı Cloudflare widget'ı.
 * Studio formlarının anahtarına düşülmez (yanlış anahtar her denemede sessizce
 * `captcha` döndürürdü); anahtar yoksa form "satış kapalı" gösterir.
 */
export const KONTOR_TURNSTILE_SITE_KEY = import.meta.env.PUBLIC_KONTOR_TURNSTILE_SITE_KEY || ''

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
  field?: KontorField | KontorConsent | 'package'
  key: string
}

/** Zorunlu onay kutuları (merkez › parseExternalBuyer) */
export const KONTOR_CONSENTS = ['contract', 'business', 'waiver', 'kvkk'] as const
export type KontorConsent = typeof KONTOR_CONSENTS[number]

const BUYER_FIELD: Record<string, KontorField | KontorConsent> = {
  buyer_tax_id: 'taxId',
  buyer_title: 'title',
  buyer_tax_office: 'taxOffice',
  buyer_address: 'address',
  buyer_city: 'city',
  buyer_email: 'email',
  buyer_phone: 'phone',
  buyer_contact_name: 'contactName',
  buyer_kvkk: 'kvkk',
  buyer_contract: 'contract',
  buyer_business: 'business',
  buyer_waiver: 'waiver',
}

/** Bilinen genel kodlar; bilinmeyen kod `kontor.error.generic` */
const GENERAL = new Set(['use_panel', 'captcha', 'rate_limited', 'sales_closed', 'payment_not_configured', 'unknown_package', 'iyzico', 'documents_changed'])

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

/**
 * Dönüş adresindeki sipariş (merkez › /pay/kontor/callback → /kontor/?durum=…&siparis=kd-…).
 * `durum` parametresine güvenilmez: sonuç merkezden okunur (kontorResultKey).
 */
export function kontorReturnOrder(search: string): string | null {
  const order = new URLSearchParams(search).get('siparis') ?? ''
  return /^kd-[0-9a-f]{20}$/.test(order) ? order : null
}

/** Merkezin sipariş durumu (GET /public/kontor/orders/:id) → sonuç iletisi; okunamazsa "e-postayla bildireceğiz" */
export function kontorResultKey(view: unknown): { key: string, tone: 'success' | 'neutral' | 'danger' } {
  const v = (view ?? {}) as { status?: unknown, loaded?: unknown }
  if (v.status === 'paid')
    return { key: v.loaded === true ? 'result_loaded' : 'result_success', tone: 'success' }
  if (v.status === 'failed')
    return { key: 'result_failed', tone: 'danger' }
  if (v.status === 'pending')
    return { key: 'result_pending', tone: 'neutral' }
  return { key: 'result_unknown', tone: 'neutral' }
}

/** iyzico ödeme sayfası (merkezin döndürdüğü paymentPageUrl): yalnız https *.iyzipay.com */
export function isIyzicoPage(url: unknown): url is string {
  if (typeof url !== 'string')
    return false
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && (u.hostname === 'iyzipay.com' || u.hostname.endsWith('.iyzipay.com'))
  }
  catch {
    return false
  }
}

/**
 * VKN (10 hane, GİB algoritması) ya da TCKN (11 hane) denetim haneleri. Merkez aynı denetimi
 * yapar (lanista-platform app/utils/validation.ts › isValidTaxIdChecksum; tek kaynak orada,
 * landing ayrı repo olduğu için buradaki kopya onunla aynı tutulur). Tek hane yazım hatası
 * başka bir gerçek VKN'ye kontör yükletirdi.
 */
export function isValidTaxIdChecksum(value: string): boolean {
  const v = value.replace(/\D/g, '')
  if (v.length === 10) {
    let sum = 0
    for (let i = 0; i < 9; i++) {
      const t = (Number(v[i]) + 9 - i) % 10
      let x = (t * 2 ** (9 - i)) % 9
      if (t !== 0 && x === 0)
        x = 9
      sum += x
    }
    return (10 - (sum % 10)) % 10 === Number(v[9])
  }
  if (v.length === 11 && v[0] !== '0') {
    const d = [...v].map(Number)
    const odd = d[0]! + d[2]! + d[4]! + d[6]! + d[8]!
    const even = d[1]! + d[3]! + d[5]! + d[7]!
    return (((odd * 7 - even) % 10) + 10) % 10 === d[9] && d.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === d[10]
  }
  return false
}
