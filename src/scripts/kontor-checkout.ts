import type { KontorField } from '~/lib/kontor'
import { isIyzicoPage, isValidTaxIdChecksum, KONTOR_API, KONTOR_CONSENTS, KONTOR_FIELDS, KONTOR_TURNSTILE_SITE_KEY, kontorError, kontorResultKey, kontorReturnOrder } from '~/lib/kontor'
import { track } from './analytics'
import { loadTurnstile } from './lead-form'

/**
 * Kontör satın alma formu (src/lib/kontor.ts; merkez › kontorSales.ts):
 *   1. paketler merkezden canlı okunur (fiyat tek kaynak: merkez D1); satış kapalıysa form kapanır,
 *   2. alanlar denetlenir, Turnstile jetonu alınır,
 *   3. POST /public/kontor/checkout → iyzico'nun ödeme sayfasına (paymentPageUrl) gidilir;
 *      kart verisi ve iyzico betiği bu sayfaya hiç değmez,
 *   4. dönüşte (/kontor/?siparis=…) sonuç URL'den değil merkezden okunur
 *      (GET /public/kontor/orders/:id).
 * Merkezin hata kodları alanlara ya da genel iletiye eşlenir (kontorError).
 */
interface Config {
  locale: string
  kvkkVersion: string
  contractVersion: string
  preinfoVersion: string
  configured: boolean
  fields: { name: KontorField, label: string }[]
  messages: Record<string, string>
}

interface PackageView { code: string, credits: number, totalKurus: number }

const EMAIL_RE = /^[^\s@]+@[^\s.@]+\.[^\s@]+$/
const fill = (tpl: string, label: string, n?: number) => tpl.replace('{label}', label).replace('{n}', String(n ?? ''))

function formatTry(kurus: number, locale: string): string {
  return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(kurus / 100)
}

export function initKontorCheckout() {
  const root = document.querySelector<HTMLElement>('[data-kontor]')
  const form = root?.querySelector<HTMLFormElement>('form[data-kontor-form]')
  if (!root || !form)
    return
  const c = JSON.parse(form.dataset.config!) as Config
  const m = c.messages
  const summary = form.querySelector<HTMLElement>('[data-part="summary"]')!
  const list = form.querySelector<HTMLElement>('[data-part="summary-list"]')!
  const status = form.querySelector<HTMLElement>('[data-part="status"]')!
  const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]')!
  const packages = form.querySelector<HTMLElement>('[data-part="packages"]')!
  const closed = root.querySelector<HTMLElement>('[data-part="closed"]')!
  const result = root.querySelector<HTMLElement>('[data-part="result"]')!
  const panelHint = form.querySelector<HTMLElement>('[data-part="use-panel"]')!
  const captchaBox = form.querySelector<HTMLElement>('[data-part="captcha"]')
  const label = (name: string) => c.fields.find(f => f.name === name)?.label ?? name

  // 4. Dönüş: sonuç merkezden (durum parametresine güvenilmez); ödendiyse form gizlenir
  const TONES = {
    success: 'rounded-lg border border-success-200 bg-success-50 p-4 text-sm text-success-800',
    neutral: 'rounded-lg border border-border-color bg-white p-4 text-sm text-body-text',
    danger: 'rounded-lg border border-danger-200 bg-danger-50 p-4 text-sm text-danger-800',
  }
  const order = kontorReturnOrder(window.location.search)
  let paid = false
  if (order) {
    result.hidden = false
    result.className = TONES.neutral
    result.textContent = m.result_checking!
    fetch(`${KONTOR_API}/public/kontor/orders/${order}`)
      .then(res => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((view) => {
        const { key, tone } = kontorResultKey(view)
        result.className = TONES[tone]
        result.textContent = m[key]!.replace('{order}', order)
        paid = tone === 'success'
        if (paid)
          form.hidden = true
        track('kontor_return', { state: key.replace('result_', '') })
      })
  }

  const setError = (name: string, msg: string) => {
    const out = form.querySelector<HTMLElement>(`[data-error-for="${name}"]`)
    const input = form.elements.namedItem(name) as HTMLInputElement | null
    if (out)
      out.textContent = msg
    if (msg)
      input?.setAttribute('aria-invalid', 'true')
    else input?.removeAttribute('aria-invalid')
  }
  const showSummary = (errors: { name: string, message: string }[]) => {
    list.replaceChildren(...errors.map((e) => {
      const li = document.createElement('li')
      const a = document.createElement('a')
      a.href = `#kontor-${e.name}`
      a.className = 'link'
      a.textContent = e.message
      li.append(a)
      return li
    }))
    summary.hidden = errors.length === 0
    if (errors.length)
      summary.focus()
  }

  // 1. Paketler merkezden (fiyat ve satış durumu tek kaynak)
  const preselect = new URLSearchParams(window.location.search).get('paket') ?? ''
  let salesOpen = false
  fetch(`${KONTOR_API}/public/kontor/packages`)
    .then(res => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
    .then((body: { packages?: PackageView[], purchase?: { enabled?: boolean } }) => {
      const items = (body.packages ?? []).filter(p => p && typeof p.code === 'string')
      salesOpen = c.configured && body.purchase?.enabled === true && items.length > 0
      if (!salesOpen) {
        closed.hidden = false
        form.hidden = true
        return
      }
      if (paid)
        return
      const chosen = items.some(p => p.code === preselect) ? preselect : items[0]!.code
      packages.replaceChildren(...items.map((p) => {
        const wrap = document.createElement('label')
        wrap.className = 'flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border-color px-4 py-3 text-sm has-[:checked]:border-primary-800 has-[:checked]:bg-primary-50'
        const input = document.createElement('input')
        input.type = 'radio'
        input.name = 'packageCode'
        input.value = p.code
        input.checked = p.code === chosen
        input.className = 'accent-primary-800'
        const name = document.createElement('span')
        name.className = 'flex items-center gap-2 font-medium text-heading-text'
        name.append(input, document.createTextNode(m.package_credits.replace('{n}', p.credits.toLocaleString('tr-TR'))))
        const price = document.createElement('span')
        price.className = 'font-semibold text-heading-text'
        price.textContent = formatTry(p.totalKurus, c.locale)
        wrap.append(name, price)
        return wrap
      }))
      btn.disabled = false
    })
    .catch(() => {
      packages.textContent = m.packages_failed
    })

  // 2. Turnstile, biri doldurmaya başlayınca
  let captchaToken = ''
  if (KONTOR_TURNSTILE_SITE_KEY && captchaBox) {
    form.addEventListener('focusin', () => loadTurnstile(captchaBox, c.locale, (token) => {
      captchaToken = token
    }, KONTOR_TURNSTILE_SITE_KEY, () => {
      status.className = 'text-sm font-medium text-danger-700'
      status.textContent = m['kontor.error.captcha']!
    }), { once: true })
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (!salesOpen)
      return
    const data = new FormData(form)
    const value = (name: string) => String(data.get(name) ?? '').trim()
    const errors: { name: string, message: string }[] = []
    panelHint.hidden = true
    for (const f of KONTOR_FIELDS) {
      const v = value(f.name)
      const digits = v.replace(/\D/g, '')
      const required = f.required || (f.name === 'taxOffice' && value('taxId').replace(/\D/g, '').length === 10)
      let msg = ''
      if (!v && required)
        msg = fill(m.required, label(f.name))
      else if (v && f.type === 'taxId' && !isValidTaxIdChecksum(digits))
        msg = m['kontor.error.buyer_tax_id']!
      else if (v && f.type === 'email' && !EMAIL_RE.test(v))
        msg = m.email
      else if (v && f.type === 'tel' && digits.length < 10)
        msg = m.tel
      else if (v && f.name === 'contactName' && !v.includes(' '))
        msg = m['kontor.error.buyer_contact_name']!
      else if (v && f.min && v.length < f.min && f.type !== 'taxId')
        msg = fill(m.min, label(f.name), f.min)
      setError(f.name, msg)
      if (msg)
        errors.push({ name: f.name, message: msg })
    }
    for (const name of KONTOR_CONSENTS) {
      const msg = data.get(name) === 'on' ? '' : m[`kontor.error.buyer_${name}`]!
      setError(name, msg)
      if (msg)
        errors.push({ name, message: msg })
    }
    if (!captchaToken)
      errors.push({ name: 'captcha', message: m['kontor.error.captcha']! })
    showSummary(errors)
    if (errors.length)
      return

    let redirecting = false
    btn.disabled = true
    btn.textContent = btn.dataset.sending!
    status.className = 'text-sm'
    status.textContent = ''
    const packageCode = String(data.get('packageCode') ?? '')
    try {
      const res = await fetch(`${KONTOR_API}/public/kontor/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packageCode,
          taxId: value('taxId').replace(/\D/g, ''),
          title: value('title'),
          taxOffice: value('taxOffice'),
          address: value('address'),
          district: value('district'),
          city: value('city'),
          email: value('email'),
          phone: value('phone'),
          contactName: value('contactName'),
          kvkkAccepted: true,
          kvkkVersion: c.kvkkVersion,
          contractAccepted: true,
          contractVersion: c.contractVersion,
          preinfoVersion: c.preinfoVersion,
          businessPurpose: true,
          waiverAccepted: true,
          turnstileToken: captchaToken,
        }),
      })
      const body = await res.json().catch(() => ({})) as { error?: string, paymentPageUrl?: string }
      if (res.ok && isIyzicoPage(body.paymentPageUrl)) {
        track('kontor_checkout', { package: packageCode })
        status.className = 'text-sm'
        status.textContent = m.redirecting!
        redirecting = true
        window.location.assign(body.paymentPageUrl)
        return
      }
      const view = kontorError(res.ok ? 'iyzico' : body.error)
      const msg = m[view.key] ?? m['kontor.error.generic']!
      track('kontor_checkout_error', { code: body.error ?? `http_${res.status}` })
      // VKN panelde kayıtlı: yalnız panel bağlantılı ipucu (ileti iki kez çıkmasın)
      if (body.error === 'use_panel') {
        panelHint.hidden = false
        panelHint.focus()
        return
      }
      if (view.field && view.field !== 'package') {
        setError(view.field, msg)
        showSummary([{ name: view.field, message: msg }])
      }
      status.className = 'text-sm font-medium text-danger-700'
      status.textContent = msg
    }
    catch {
      status.className = 'text-sm font-medium text-danger-700'
      status.textContent = m['kontor.error.generic']!
    }
    finally {
      if (!redirecting) {
        btn.disabled = false
        btn.textContent = btn.dataset.label!
        // Jeton tek kullanımlık: yeniden denemede yenisi alınır
        captchaToken = ''
        if (captchaBox && window.turnstile)
          (window.turnstile as unknown as { reset?: () => void }).reset?.()
      }
    }
  })
}
