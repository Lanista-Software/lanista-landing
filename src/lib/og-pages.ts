/**
 * Every page that gets a generated 1200×630 share card. Keyed by the localized
 * path segment ('' = TR home, 'en/works/x' …), matching ogImagePath() in seo.ts.
 */
import type { Locale } from './i18n'
import { getHome, getLocalPages, getProductPages, getServicePages, getSolutionPages, getWorks, productPath, productStatus } from './content'
import { getGuides, guidePath, GUIDES_PATH } from './guides'
import { localePath, LOCALES, ROUTES, t } from './i18n'
import { getLegalPages, legalPath } from './legal'
import { clampDescription, SITE_NAME } from './seo'

export interface OgCard { title: string, description: string, label: string }

function key(path: string, locale: Locale) {
  return localePath(path, locale).replace(/^\/|\/$/g, '') || 'index'
}

let cache: Record<string, OgCard> | undefined

export function getOgCards(): Record<string, OgCard> {
  if (cache)
    return cache
  const cards: Record<string, OgCard> = {}
  for (const locale of LOCALES) {
    const u = t(locale)
    const meta = getHome(locale).metaTags
    cards[key('/', locale)] = {
      label: u('og.home'),
      title: meta.ogTitle || meta.title || SITE_NAME,
      description: clampDescription(meta.ogDescription || meta.description, 130),
    }
    cards[key('/works', locale)] = {
      label: u('og.works'),
      title: u('works.title'),
      description: u('og.works_text'),
    }
    for (const w of getWorks(locale).filter(w => w.slug)) {
      cards[key(`/works/${w.slug}`, locale)] = {
        label: w.categoryName || u('work.title_suffix'),
        title: w.title,
        description: clampDescription(w.description, 130),
      }
    }
    for (const p of getServicePages(locale)) {
      cards[key(`/services/${p.slug}`, locale)] = {
        label: u('og.service'),
        title: p.title,
        description: clampDescription(p.hero_description, 130),
      }
    }
    for (const p of getLocalPages(locale)) {
      cards[key(`/${p.slug}`, locale)] = { label: u('og.local'), title: p.title, description: clampDescription(p.meta_description || p.hero_text, 130) }
    }
    cards[key(ROUTES.services[locale], locale)] = { label: u('og.service'), title: u('services.page_title'), description: clampDescription(u('services.page_description'), 130) }
    cards[key(ROUTES.process[locale], locale)] = { label: SITE_NAME, title: u('process.page_title'), description: clampDescription(u('process.page_description'), 130) }
    cards[key(ROUTES.contact[locale], locale)] = { label: SITE_NAME, title: u('nav.contact'), description: clampDescription(u('contact.description'), 130) }
  }
  // Kontör satın alma (Turkish-only, iş 225)
  {
    const u = t('tr')
    cards[key('/kontor', 'tr')] = { label: SITE_NAME, title: u('kontor.title'), description: clampDescription(u('kontor.description'), 130) }
  }
  // Legal and corporate pages (Hakkımızda, KVKK, …): one card each, labelled by group.
  for (const locale of LOCALES) {
    const u = t(locale)
    for (const p of getLegalPages(locale)) {
      cards[key(legalPath(p, locale), locale)] = {
        label: u(p.group === 'legal' ? 'footer.legal' : 'footer.corporate'),
        title: p.title,
        description: clampDescription(p.description || u('og.home'), 130),
      }
    }
  }
  for (const locale of LOCALES) {
    const u = t(locale)
    cards[key(ROUTES.products[locale], locale)] = { label: u('products.og_label'), title: u('products.title'), description: clampDescription(u('products.description'), 130) }
    for (const p of getProductPages(locale)) {
      cards[key(productPath(p.slug, locale), locale)] = { label: `${u('common.product')} · ${productStatus(p, u)}`, title: p.hero_title, description: clampDescription(p.tagline, 130) }
    }
  }
  for (const p of getSolutionPages())
    cards[key(`/${p.slug}`, 'tr')] = { label: t('tr')('og.service'), title: p.title, description: clampDescription(p.meta_description || p.hero_text, 130) }
  const tr = t('tr')
  cards[key(GUIDES_PATH, 'tr')] = { label: tr('og.guide'), title: tr('guides.page_title'), description: clampDescription(tr('guides.description'), 130) }
  for (const g of getGuides())
    cards[key(guidePath(g.slug), 'tr')] = { label: tr('og.guide'), title: g.title, description: clampDescription(g.description, 130) }
  cache = cards
  return cards
}
