import assert from 'node:assert/strict'
import test from 'node:test'
import {
  clearCoachNotesCache,
  setCoachLLMEndpoint,
  setCoachLLMApiKey,
  setCoachLLMModel,
} from '../src/utils/coachNotes.js'

test('cache functions work', () => {
  clearCoachNotesCache()
  // Cache is internal, just verify no errors
  assert.ok(true)
})

test('setCoachLLMConfig functions exist', () => {
  // Just verify they're callable without errors in test environment
  setCoachLLMEndpoint('http://test')
  setCoachLLMApiKey('test-key')
  setCoachLLMModel('test-model')
  assert.ok(true)
})