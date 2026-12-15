/**
 * Draft filter core (pure, unit-tested in publish-core.test.ts; wired in publish.ts).
 *
 * Contentrain keeps each collection entry's status in `.contentrain/meta/<model>/<locale>.json`
 * as `{ "<entryId>": { "status": "draft" | "published" | … } }`. The generated query client
 * carries data only, so the build reads that file to drop entries that are not `published`.
 *
 * Safe by default: if the meta file is missing, unreadable or not in the expected shape,
 * or an entry has no status, the entry is treated as published and a warning is reported.
 * A format change in a future Contentrain version must never empty the site.
 */

export type EntryStatus = 'published' | 'unpublished' | 'unknown'

export interface MetaReport {
  /** Entry ids dropped because their status is set and not `published`. */
  skipped: { id: string, status: string }[]
  /** Why the filter could not decide (meta missing, wrong shape, entry without status). */
  warnings: string[]
}

/** Map of entry id → status from one or more parsed meta files; null when none has the expected shape. */
export function statusMap(metas: unknown[]): Map<string, string> | null {
  const map = new Map<string, string>()
  let valid = false
  for (const meta of metas) {
    if (!meta || typeof meta !== 'object' || Array.isArray(meta))
      continue
    // A document/singleton meta file ({ status, … } at the top) is not a collection map
    if (typeof (meta as Record<string, unknown>).status === 'string')
      continue
    valid = true
    for (const [id, value] of Object.entries(meta as Record<string, unknown>)) {
      const status = value && typeof value === 'object' ? (value as { status?: unknown }).status : undefined
      if (typeof status === 'string')
        map.set(id, status)
    }
  }
  return valid ? map : null
}

export function entryStatus(map: Map<string, string> | null, id: unknown): EntryStatus {
  if (!map || typeof id !== 'string')
    return 'unknown'
  const status = map.get(id)
  if (status === undefined)
    return 'unknown'
  return status === 'published' ? 'published' : 'unpublished'
}

/** Keeps published and undecidable entries; reports what was dropped and what could not be decided. */
export function filterPublished<T>(model: string, items: T[], map: Map<string, string> | null): { items: T[], report: MetaReport } {
  const report: MetaReport = { skipped: [], warnings: [] }
  if (!map && items.length)
    report.warnings.push(`${model}: meta missing or in an unexpected shape; all ${items.length} entries treated as published`)
  const kept = items.filter((item) => {
    const id = (item as { id?: unknown } | null)?.id
    const status = entryStatus(map, id)
    if (status === 'unpublished') {
      report.skipped.push({ id: String(id), status: map!.get(String(id))! })
      return false
    }
    if (status === 'unknown' && map)
      report.warnings.push(`${model}: no status for entry ${String(id)}; treated as published`)
    return true
  })
  return { items: kept, report }
}
