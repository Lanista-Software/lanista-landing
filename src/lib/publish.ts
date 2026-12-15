/**
 * The only reader of Contentrain status at build time (decision: orchestrator, 2026-12-15).
 *
 * `query` is a drop-in replacement for `query` from `#contentrain` for **collection** models:
 * `.all()` and `.first()` drop entries whose meta status is set and not `published`.
 * Singletons, dictionaries and documents are not filtered (MCP 3.1.x cannot publish
 * documents; see docs/CHECKLIST.md). Rules and the safe default live in publish-core.ts.
 *
 * The status comes from `.contentrain/meta/<model>/<locale>.json` because the generated
 * query client has no status. Models without i18n keep their meta under a varying locale
 * name (guides → tr.json, references → en.json), so a query without `.locale()` reads
 * every meta file of the model.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { query as contentrainQuery } from '#contentrain'
import { filterPublished, statusMap } from './publish-core'

// CONTENTRAIN_META_DIR: only to try the filter against a copy of meta/ (never edit meta/ by hand)
const META_DIR = process.env.CONTENTRAIN_META_DIR || join(process.cwd(), '.contentrain', 'meta')
const cache = new Map<string, Map<string, string> | null>()
const reported = new Set<string>()

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  }
  catch {
    return null
  }
}

function metaFor(model: string, locale?: string): Map<string, string> | null {
  const key = `${model}:${locale ?? '*'}`
  if (!cache.has(key)) {
    const dir = join(META_DIR, model)
    const files = !existsSync(dir)
      ? []
      : locale
        ? [join(dir, `${locale}.json`)].filter(existsSync)
        : readdirSync(dir).filter(f => f.endsWith('.json')).map(f => join(dir, f))
    cache.set(key, files.length ? statusMap(files.map(readJson)) : null)
  }
  return cache.get(key)!
}

/** Build log: each drop and each warning once per build. */
function report(lines: string[]) {
  for (const line of lines) {
    if (reported.has(line))
      continue
    reported.add(line)
    console.warn(`[contentrain] ${line}`)
  }
}

function only<T>(model: string, locale: string | undefined, items: T[]): T[] {
  const { items: kept, report: r } = filterPublished(model, items, metaFor(model, locale))
  report([...r.skipped.map(s => `${model}${locale ? `/${locale}` : ''}: unpublished entry ${s.id} (${s.status}) left out of the build`), ...r.warnings])
  return kept
}

/** Wraps the query builder: records `.locale()`, filters `.all()` / `.first()`. */
function wrap<Q extends object>(model: string, builder: Q, locale?: string): Q {
  return new Proxy(builder, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver)
      if (typeof value !== 'function')
        return value
      if (prop === 'all')
        return () => only(model, locale, (value as () => unknown[]).call(target))
      if (prop === 'first') {
        return () => {
          const rest = only(model, locale, (Reflect.get(target, 'all', receiver) as () => unknown[]).call(target))
          return rest[0]
        }
      }
      return (...args: unknown[]) => {
        const next = (value as (...a: unknown[]) => unknown).apply(target, args)
        const nextLocale = prop === 'locale' && typeof args[0] === 'string' ? args[0] : locale
        return next && typeof next === 'object' ? wrap(model, next as object, nextLocale) : next
      }
    },
  })
}

export const query = ((model: Parameters<typeof contentrainQuery>[0]) => wrap(String(model), contentrainQuery(model) as object)) as typeof contentrainQuery
