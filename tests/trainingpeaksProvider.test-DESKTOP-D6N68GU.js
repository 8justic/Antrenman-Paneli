import test from 'node:test'
import assert from 'node:assert/strict'
import { createTPProvider } from '../src/auth/providers/trainingpeaks.js'

test('generates OAuth auth URL', () => {
  const provider = createTPProvider({ clientId: '123', redirectUri: 'http://localhost/callback' })
  const url = provider.getAuthUrl()
  assert.ok(url.includes('response_type=code'))
  assert.ok(url.includes('client_id=123'))
})

test('handles callback and exchanges code', async () => {
  const provider = createTPProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost/callback' })
  provider.getAuthUrl() // Generate PKCE pair first
  global.fetch = async (url) => {
    if (url.includes('/oauth/token')) return new Response(JSON.stringify({ access_token: 'tp_at', refresh_token: 'tp_rt', expires_in: 3600 }), { status: 200 })
    throw new Error('Unexpected')
  }
  const tokens = await provider.handleCallback('code_123')
  assert.equal(tokens.accessToken, 'tp_at')
})

test('stub returns empty activities for now', async () => {
  const provider = createTPProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost/callback' })
  const activities = await provider.fetchWorkouts({ accessToken: 'test' })
  assert.equal(activities.length, 0)
})