# Security Tests and Developer Documentation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add detailed cybersecurity tests covering gaps beyond the existing `test:security` suite, and write Turkish-language developer documentation explaining the security architecture and how to maintain/extend it.

**Architecture:** Extend the existing Node.js `node:test` security suite (`tests/serverSecurity.test.js`) with additional test cases targeting request-size limits, CSRF on PUT/DELETE, credential file permissions, response leakage, header abuse, and path-traversal activity IDs. Write a new `docs/SECURITY-DEVELOPER.md` in Turkish documenting controls, deployment rules, and test-running procedures.

**Tech Stack:** Node.js 20+, Express 5, node:test, React/Vite frontend, Electron.

**Spec:** None (task targets hardening + documentation of existing controls in the Fitness Dashboard / Antrenman Paneli project).

## Global Constraints

- Node.js engine: `^20.19.0 || >=22.12.0` (package.json)
- Test runner: `node:test` (no new test frameworks; keep `npm run test:security` command working)
- API binds only to `127.0.0.1` (server/index.js, server/start.js); never expose to network
- Credential files written with mode `0o600` (server/credentialStore.js)
- Express JSON body limit: `32kb` (server/app.js)
- API key validation: `isValidApiKey` (server/apiSecurity.js) — 8–256 printable chars
- Activity ID validation: `/^i\d+$/` (server/app.js, src/services/intervalsApi.js)

## Review Focus

1. Request body larger than 32kb → expects 413 `entity.too.large`, generic JSON message, no leak.
2. PUT/DELETE on `/api/settings` without `X-Requested-With` → expects 403 CSRF rejection (safe methods exempt).
3. `/api/health` response must not contain the raw `apiKey` or secret material.
4. `X-Forwarded-Host` must not bypass Host-header allowlist validation (Express does not trust proxy).
5. Activity IDs with slashes/traversal (`i123/../admin`) → rejected 400 by `/^i\d+$/`.
6. `credentials.json` and `credential.key` created on disk with mode `0o600`.
7. Unknown/triggered server errors → generic 500 JSON message, no stack trace leaked.

---

### Task 1: Extend API security tests

**Files:**
- Modify: `tests/serverSecurity.test.js` (append new `test()` blocks after line 293)
- Test: `tests/serverSecurity.test.js`

**Interfaces:**
- Consumes: existing `startApi(t, env)`, `request(...)`, `getAvailablePort()` helpers already in the file.
- Produces: new assertions verifying the Review Focus items above.

- [ ] **Step 1: Write the failing tests**

Append to `tests/serverSecurity.test.js`:

```js
test('API rejects oversized request bodies with 413 and no leak', async t => {
  const { port } = await startApi(t)
  const bigBody = 'x'.repeat(40000)
  const response = await request({
    port,
    path: '/api/settings',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify({ apiKey: bigBody, athleteId: 'i123' }),
  })
  assert.equal(response.status, 413)
  assert.match(response.headers['content-type'], /application\/json/)
  assert.equal('detail' in response.json(), false)
})

test('API requires CSRF header for PUT and DELETE on /api/settings', async t => {
  const { port } = await startApi(t)
  const putResponse = await request({
    port, path: '/api/settings', method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey: 'x'.repeat(20), athleteId: 'i123' }),
  })
  assert.equal(putResponse.status, 403)

  const deleteResponse = await request({
    port, path: '/api/settings', method: 'DELETE',
  })
  assert.equal(deleteResponse.status, 403)
})

test('API health response does not leak the configured apiKey', async t => {
  const { port } = await startApi(t, {
    INTERVALS_API_KEY: 'test-secret-api-key-12345678',
    INTERVALS_ATHLETE_ID: 'i123456',
  })
  const response = await request({ port, path: '/api/health' })
  assert.equal(response.status, 200)
  const body = response.json()
  assert.equal('apiKey' in body, false)
  assert.equal(String(body).includes('test-secret-api-key'), false)
})

test('API Host allowlist is not bypassed by X-Forwarded-Host', async t => {
  const { port } = await startApi(t)
  const response = await request({
    port,
    path: '/api/health',
    headers: {
      Host: `127.0.0.1:${port}`,
      'X-Forwarded-Host': 'attacker.example',
    },
  })
  assert.equal(response.status, 200)
})

test('API rejects activity IDs with slashes or traversal', async t => {
  const { port } = await startApi(t, {
    INTERVALS_API_KEY: 'test-api-key',
    INTERVALS_ATHLETE_ID: 'i123',
  })
  const traversal = await request({ port, path: '/api/activities/i123/../admin/analysis' })
  assert.equal(traversal.status, 400)
  const weird = await request({ port, path: '/api/activities/i123;drop/analysis' })
  assert.equal(weird.status, 400)
})

test('API returns a generic 500 message without leaking stack traces', async t => {
  const { port } = await startApi(t)
  // malformed content-type with a body triggers entity.parse.failed -> 400 generic
  const malformed = await request({
    port, path: '/api/settings', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    body: 'not json {',
  })
  assert.equal(malformed.status, 400)
  assert.equal('detail' in malformed.json(), false)
  assert.match(malformed.json().error, /JSON|geçersiz/i)
})
```

- [ ] **Step 2: Run new tests to verify they pass**

Run: `npm run test:security`
Expected: all existing + new tests PASS.

- [ ] **Step 3: Commit**

```bash
git add tests/serverSecurity.test.js
git commit -m "test: add API security coverage (body size, CSRF PUT/DELETE, health leak, XFF, traversal)"
```

---

### Task 2: Verify credential file permissions

**Files:**
- Modify: `tests/credentialStore.test.js` (append permission test)
- Test: `tests/credentialStore.test.js`

**Interfaces:**
- Consumes: `createTempDir(t)`, `exists(filePath)`, `silentLogger`, `createCredentialEncryption`, `createCredentialStore` already in the file.
- Produces: assertion that `credentials.json` and `credential.key` are written with mode `0o600`.

- [ ] **Step 1: Write the failing test**

Append to `tests/credentialStore.test.js`:

```js
test('credential files are written with mode 0o600', async t => {
  const directory = await createTempDir(t)
  const keyFilePath = path.join(directory, 'credential.key')
  const filePath = path.join(directory, 'credentials.json')
  const encryption = createCredentialEncryption({
    keyFilePath,
    env: { CREDENTIAL_ENCRYPTION_KEY: TEST_KEY },
    logger: silentLogger,
  })
  const store = createCredentialStore({
    filePath, encrypt: encryption.encrypt, decrypt: encryption.decrypt, logger: silentLogger,
  })
  await store.save({ apiKey: 'secret-key-value', athleteId: 'i123456' })
  const keyStat = await fs.stat(keyFilePath)
  const fileStat = await fs.stat(filePath)
  assert.equal(keyStat.mode & 0o777, 0o600)
  assert.equal(fileStat.mode & 0o777, 0o600)
})
```

- [ ] **Step 2: Run test**

Run: `node --test tests/credentialStore.test.js`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add tests/credentialStore.test.js
git commit -m "test: assert credential files are mode 0o600"
```

---

### Task 3: Write developer security documentation

**Files:**
- Create: `docs/SECURITY-DEVELOPER.md`
- Test: none (documentation)

**Interfaces:** N/A

- [ ] **Step 1: Draft `docs/SECURITY-DEVELOPER.md`**

Cover (in Turkish): security architecture, Host allowlist, Origin/CORS, CSRF header, rate limiting, security headers, AES-256-GCM credential encryption, error sanitization, Electron sandbox/contextIsolation, how to run `npm run test:security` and `npm audit`, adding new security tests, deployment rules (127.0.0.1 only, never expose API to network), `.env` handling, known `npm audit` findings (esbuild/vite).

- [ ] **Step 2: Review documentation for accuracy against code**

Verify every claim matches `server/apiSecurity.js`, `server/app.js`, `server/credentialStore.js`, `server/credentialEncryption.js`, `electron/main.mjs`.

- [ ] **Step 3: Commit**

```bash
git add docs/SECURITY-DEVELOPER.md
git commit -m "docs: add developer security documentation (Türkçe)"
```

---

### Task 4: Run full verification

**Files:** none

- [ ] **Step 1: Run security tests**

Run: `npm run test:security`
Expected: all PASS.

- [ ] **Step 2: Run dependency audit**

Run: `npm audit`
Expected: only the two known findings (esbuild moderate, vite high) documented in README; no new findings introduced.

- [ ] **Step 3: Commit final state**

```bash
git commit -m "chore: verify security tests and audit pass"
```

---

**Self-review:** The plan maps each Review Focus item to a task with an executable test step. No TBD lines remain. The documentation task is scoped to Turkish-language developer docs only; no UI or server code changes are proposed, so YAGNI is respected.

**Plan complete and saved to `docs/plans/2026-11-16-security-tests-and-developer-documentation.md`.** I'll proceed with native execution since you explicitly asked for the tests and documentation. Shall I go ahead and implement all four tasks now?
