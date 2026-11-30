import assert from 'node:assert/strict'
import test from 'node:test'
import { parseRaceTypes } from '../src/utils/raceClassification.js'

test('parseRaceTypes accepts only explicit road and trail classifications', () => {
  assert.deepEqual(parseRaceTypes('{"activity-1":"road","activity-2":"trail"}'), {
    'activity-1': 'road',
    'activity-2': 'trail',
  })
  assert.throws(() => parseRaceTypes('{"activity-1":"run"}'), /geçersiz değer/)
  assert.throws(() => parseRaceTypes('[]'), /geçersiz biçimde/)
})
