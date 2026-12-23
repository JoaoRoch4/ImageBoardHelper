// The app's address as the user types it (src/post/app-address.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'

// Loaded at run time, as redact.test.mts does.
const addressModule = new URL('../src/post/app-address.ts', import.meta.url).href
const { parseAppAddress } = await import(addressModule) as { parseAppAddress: (text: string) => string }

test('the address as the app shows it', () => {
  assert.equal(parseAppAddress('127.4.52.9:41234'), '127.4.52.9:41234')
})

test('what a phone keyboard does to it', () => {
  for (const text of [' 127.4.52.9:41234 ', '127.4.52.9 41234', '127.4.52.9: 41234', 'http://127.4.52.9:41234/']) assert.equal(parseAppAddress(text), '127.4.52.9:41234', text)
})

test('nothing off the phone, and no old token', () => {
  for (const text of ['', 'Q7wK2mPz', '192.168.0.2:8000', '127.4.52.9', '127.4.52.999:8000', '127.4.52.9:0', '127.4.52.9:70000', '127.4.52.9:8000@evil.com', '127.4.52.9.evil.com:80']) assert.equal(parseAppAddress(text), '', text)
})
