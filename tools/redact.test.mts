// The guard on the log lines that go to the app (src/core/redact.ts): no
// token, cookie or API key leaves the script, whatever a line quotes.
import { test } from 'node:test'
import assert from 'node:assert/strict'

// Loaded at run time: src/ isn't part of the tools' program, and Node
// strips the module's types itself.
const redactModule = new URL('../src/core/redact.ts', import.meta.url).href
const { redact, cookieValues } = await import(redactModule) as {
  redact: (text: string, secrets: readonly string[]) => string,
  cookieValues: (cookie: string) => string[],
}

const KEY = '0123456789abcdef0123456789abcdef0123'

test('the API key and user id in a URL', () => {
  const line = `rule34 API: https://api.rule34.xxx/index.php?page=dapi&id=1&api_key=${KEY}&user_id=4242`
  const out = redact(line, [])
  assert.ok(!out.includes(KEY))
  assert.ok(!out.includes('4242'))
  assert.match(out, /api_key=…&user_id=…$/)
})

test('a cookie header and a bearer token', () => {
  const out = redact('headers: Cookie: pass_hash=abcdef123456; cf_clearance=xyz.789-long Authorization: Bearer Q7wK2mPz', [])
  assert.equal(out, 'headers: Cookie: pass_hash=…; cf_clearance=… Authorization: Bearer …')
})

test('the app address and the cookies by value, wherever they appear', () => {
  const address = '127.4.52.9:41234'
  const cookie = `pass_hash=deadbeefcafe0001; theme=dark; session=S3ss10nValue99`
  const secrets = [address, ...cookieValues(cookie)]
  const out = redact(`app ${address}, session S3ss10nValue99, hash deadbeefcafe0001, theme dark`, secrets)
  assert.equal(out, 'app …, session …, hash …, theme dark')
})

test('short values and plain lines stay as they are', () => {
  const line = 'page download: done in 8.4 s — 28 of 42 posts to the app, 14 failed'
  assert.equal(redact(line, ['1', 'true', 'dark']), line)
})

test('cookieValues', () => {
  assert.deepEqual(cookieValues('a=1; b=two=2;  c = x '), ['1', 'two=2', 'x'])
  assert.deepEqual(cookieValues(''), [])
})
