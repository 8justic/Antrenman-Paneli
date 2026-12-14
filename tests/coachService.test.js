import test from 'node:test'
import assert from 'node:assert/strict'
import { getCoachAdvice } from '../src/services/coachService.js'

test('getCoachAdvice returns mock advice with expected fields', async () => {
    const res = await getCoachAdvice({ activityType: 'running', context: 'Demo koşu' })
    assert.equal(res.provider, 'freellmapi-mock')
    assert.equal(res.model, 'coach-mock-v1')
    assert.equal(res.activityType, 'running')
    assert.ok(typeof res.message === 'string' && res.message.length > 0)
    assert.ok(res.generatedAt)
})

test('getCoachAdvice defaults to default pool for unknown activity type', async () => {
    const res = await getCoachAdvice({ activityType: 'swimming' })
    assert.equal(res.activityType, 'swimming')
    assert.ok(typeof res.message === 'string')
})

test('getCoachAdvice returns running advice for running type', async () => {
    const res = await getCoachAdvice({ activityType: 'running' })
    const message = res.message.toLocaleLowerCase('tr-TR')
    assert.ok(
        message.includes('%10') ||
        message.includes('dinlenme') ||
        message.includes('ısınma')
    )
})

test('getCoachAdvice resolves within reasonable time', async () => {
    const start = Date.now()
    await getCoachAdvice({ activityType: 'cycling' })
    const elapsed = Date.now() - start
    assert.ok(elapsed < 5000, 'cevap 5 saniyeden kısa süremeli')
})
