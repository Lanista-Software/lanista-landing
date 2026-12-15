/**
 * Draft filter (publish-core.ts). Run: yarn test (node --test, part of yarn build).
 */
import assert from 'node:assert/strict'
// The landing has no vitest; node --test needs no dependency
// eslint-disable-next-line test/no-import-node-test
import { test } from 'node:test'
import { entryStatus, filterPublished, statusMap } from './publish-core.ts'

const meta = {
  a1: { status: 'published', source: 'agent' },
  b2: { status: 'draft' },
  c3: { status: 'changed' },
  d4: { source: 'agent' },
}

test('statusMap: collection meta → id → status; entries without status are left out', () => {
  const map = statusMap([meta])!
  assert.deepEqual([...map], [['a1', 'published'], ['b2', 'draft'], ['c3', 'changed']])
})

test('statusMap merges files (models without i18n keep meta under any locale name)', () => {
  const map = statusMap([{ a1: { status: 'draft' } }, null, { e5: { status: 'published' } }])!
  assert.equal(map.get('a1'), 'draft')
  assert.equal(map.get('e5'), 'published')
})

test('statusMap: unexpected shapes give null (never "everything is a draft")', () => {
  for (const bad of [[], [null], ['x'], [[1, 2]], [{ status: 'draft', updated_at: 'x' }]])
    assert.equal(statusMap(bad), null, JSON.stringify(bad))
})

test('entryStatus: only an explicit non-published status hides an entry', () => {
  const map = statusMap([meta])
  assert.equal(entryStatus(map, 'a1'), 'published')
  assert.equal(entryStatus(map, 'b2'), 'unpublished')
  assert.equal(entryStatus(map, 'c3'), 'unpublished')
  assert.equal(entryStatus(map, 'd4'), 'unknown')
  assert.equal(entryStatus(map, 'zz'), 'unknown')
  assert.equal(entryStatus(null, 'b2'), 'unknown')
  assert.equal(entryStatus(map, undefined), 'unknown')
})

test('filterPublished drops drafts, keeps order, reports drops and unknowns', () => {
  const items = [{ id: 'a1' }, { id: 'b2' }, { id: 'zz' }, { id: 'c3' }]
  const { items: kept, report } = filterPublished('plans', items, statusMap([meta]))
  assert.deepEqual(kept.map(i => i.id), ['a1', 'zz'])
  assert.deepEqual(report.skipped, [{ id: 'b2', status: 'draft' }, { id: 'c3', status: 'changed' }])
  assert.deepEqual(report.warnings, ['plans: no status for entry zz; treated as published'])
})

test('filterPublished without meta keeps everything and warns once', () => {
  const items = [{ id: 'a1' }, { id: 'b2' }]
  const { items: kept, report } = filterPublished('plans', items, null)
  assert.equal(kept.length, 2)
  assert.equal(report.skipped.length, 0)
  assert.equal(report.warnings.length, 1)
  assert.equal(filterPublished('plans', [], null).report.warnings.length, 0)
})
