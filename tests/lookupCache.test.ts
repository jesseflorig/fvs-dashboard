import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLookupCache } from '../src/services/lookupCache.ts'

const DAY_MS = 24 * 60 * 60 * 1000

function fakeStorage(initial: string | null = null): Storage {
  let value = initial
  return {
    getItem: () => value,
    setItem: (_key: string, next: string) => { value = next },
  } as unknown as Storage
}

const answer = (data: unknown) => async () => data
const unused = async () => assert.fail('looked up again')
const offline = async () => { throw new Error('offline') }

test('keeps an answer across reloads for 30 days', async () => {
  const storage = fakeStorage()
  await createLookupCache(() => storage, () => 0).get('a', answer('first'))
  assert.equal(await createLookupCache(() => storage, () => 30 * DAY_MS - 1).get('a', unused), 'first')
  assert.equal(await createLookupCache(() => storage, () => 30 * DAY_MS).get('a', answer('second')), 'second')
})

test('a page left open also looks up an expired answer again', async () => {
  let time = 0
  const cache = createLookupCache(() => fakeStorage(), () => time)
  await cache.get('a', answer('first'))
  time = 30 * DAY_MS
  assert.equal(await cache.get('a', answer('second')), 'second')
})

test('uses an expired answer when the source cannot be reached, then tries again', async () => {
  const storage = fakeStorage()
  await createLookupCache(() => storage, () => 0).get('a', answer('old'))
  const later = createLookupCache(() => storage, () => 40 * DAY_MS)
  assert.equal(await later.get('a', offline), 'old')
  assert.equal(await later.get('a', answer('new')), 'new')
})

test('reports a failure when nothing is saved, and does not remember it', async () => {
  const cache = createLookupCache(() => fakeStorage())
  await assert.rejects(cache.get('a', offline), /offline/)
  assert.equal(await cache.get('a', answer('found')), 'found')
})

test('removes other expired answers once the source answers again', async () => {
  const storage = fakeStorage()
  await createLookupCache(() => storage, () => 0).get('old', answer('old'))
  await createLookupCache(() => storage, () => 31 * DAY_MS).get('new', answer('new'))
  await assert.rejects(createLookupCache(() => storage, () => 31 * DAY_MS).get('old', offline), /offline/)
})

test('remembers that nothing was found only until the page reloads', async () => {
  for (const nothing of [null, []]) {
    const storage = fakeStorage()
    const cache = createLookupCache(() => storage)
    await cache.get('a', answer(nothing))
    assert.deepEqual(await cache.get('a', unused), nothing)
    assert.equal(await createLookupCache(() => storage).get('a', answer('found')), 'found')
  }
})

test('ignores unreadable contents and answers from a clock set ahead', async () => {
  for (const saved of ['not json', 'null', '[]', '{"a":null}', '{"a":{"data":"x"}}', '{"a":{"savedAt":1}}', '{"a":{"savedAt":99,"data":"x"}}']) {
    assert.equal(await createLookupCache(() => fakeStorage(saved), () => 50).get('a', answer('new')), 'new')
  }
})

test('still works when the browser blocks storage', async () => {
  const cache = createLookupCache(() => { throw new Error('blocked') })
  await cache.get('a', answer('first'))
  assert.equal(await cache.get('a', unused), 'first')
})
