import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isOutdated } from '../src/services/updateService.ts'

const page = (script: string) => `<script type="module" crossorigin src="${script}"></script>`

test('detects a new build', () => {
  assert.equal(isOutdated(page('/assets/index-new.js'), '/assets/index-old.js'), true)
  assert.equal(isOutdated(page('/assets/index-old.js'), '/assets/index-old.js'), false)
})

test('ignores pages that are not the dashboard', () => {
  assert.equal(isOutdated('<h1>Bad gateway</h1>', '/assets/index-old.js'), false)
})
