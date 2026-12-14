// The page download's .zip writer (src/post/zip.ts): the CRC-32 against
// its standard check value, and an archive read back the way an unzip tool
// reads it, from the end record to the directory to each local header.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

type Entry = { name: Uint8Array, crc: number, size: number, offset: number, time: number, date: number }
// Loaded at run time: src/ isn't part of the tools' program, and Node
// strips the module's types itself.
const zipModule = new URL('../src/post/zip.ts', import.meta.url).href
const { crc32, dosStamp, zipDirectory, zipLocalHeader } = await import(zipModule) as {
  crc32: (bytes: Uint8Array, crc?: number) => number,
  dosStamp: (d: Date) => { time: number, date: number },
  zipDirectory: (entries: Entry[], at: number) => Uint8Array,
  zipLocalHeader: (e: Entry) => Uint8Array,
}

const bytes = (text: string) => new TextEncoder().encode(text)

// The archive as the page download builds it: header, bytes, header,
// bytes…, then the directory.
function archive(files: Array<[string, Uint8Array]>, when: Date) {
  const parts: Uint8Array[] = []
  const entries: Entry[] = []
  let at = 0
  for (const [name, data] of files) {
    const e = { name: bytes(name), crc: crc32(data), size: data.length, offset: at, ...dosStamp(when) }
    const head = zipLocalHeader(e)
    parts.push(head, data)
    entries.push(e)
    at += head.length + data.length
  }
  parts.push(zipDirectory(entries, at))
  return Buffer.concat(parts)
}

test('crc32 gives the standard check value', () => {
  assert.equal(crc32(bytes('123456789')), 0xCBF43926)
  assert.equal(crc32(new Uint8Array(0)), 0)
})

test('crc32 goes on from a previous piece', () => {
  const whole = bytes('The quick brown fox jumps over the lazy dog')
  assert.equal(crc32(whole), 0x414FA339)
  assert.equal(crc32(whole.subarray(10), crc32(whole.subarray(0, 10))), 0x414FA339)
})

test('the MS-DOS stamp', () => {
  const { time, date } = dosStamp(new Date(2026, 11, 14, 15, 30, 59))
  assert.equal(time, (15 << 11) | (30 << 5) | 29)   // seconds in 2 s steps
  assert.equal(date, (46 << 9) | (12 << 5) | 14)
})

test('the archive reads back: end record, directory, local headers', () => {
  const files: Array<[string, Uint8Array]> = [['rule34_123.jpg', bytes('a picture')], ['rule34_456.mp4', new Uint8Array(1000).fill(7)], ['ação.gif', bytes('')]]
  const zip = archive(files, new Date(2026, 11, 14, 12, 0, 0))
  const end = zip.length - 22
  assert.equal(zip.readUInt32LE(end), 0x06054B50)
  assert.equal(zip.readUInt16LE(end + 10), files.length)
  const dirSize = zip.readUInt32LE(end + 12)
  let p = zip.readUInt32LE(end + 16)
  assert.equal(p + dirSize, end)
  for (const [name, data] of files) {
    assert.equal(zip.readUInt32LE(p), 0x02014B50)
    assert.equal(zip.readUInt16LE(p + 8) & 0x0800, 0x0800)   // UTF-8 names
    const nameLen = zip.readUInt16LE(p + 28)
    assert.equal(zip.subarray(p + 46, p + 46 + nameLen).toString('utf8'), name)
    const local = zip.readUInt32LE(p + 42)
    assert.equal(zip.readUInt32LE(local), 0x04034B50)
    assert.equal(zip.readUInt32LE(local + 14), crc32(data))
    assert.equal(zip.readUInt32LE(local + 18), data.length)
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    assert.deepEqual(new Uint8Array(zip.subarray(start, start + data.length)), data)
    p += 46 + nameLen
  }
})

// A real reader, where the machine has one (the runners and the container
// have Python): it checks every CRC as it extracts.
test('Python’s zipfile accepts it', t => {
  const python = ['python3', 'python'].find(cmd => { try { execFileSync(cmd, ['--version'], { stdio: 'ignore' }); return true } catch { return false } })
  if (!python) { t.skip('no Python here'); return }
  const dir = mkdtempSync(join(tmpdir(), 'ibh-zip-'))
  try {
    const file = join(dir, 'page.zip')
    writeFileSync(file, archive([['rule34_1.png', bytes('png bytes')], ['rule34_2.webm', new Uint8Array(70000).map((_, i) => i & 0xFF)]], new Date()))
    const out = execFileSync(python, ['-I', '-c', 'import sys, zipfile; z = zipfile.ZipFile(sys.argv[1]); print(z.testzip()); print(len(z.read("rule34_2.webm")))', file]).toString().trim().split('\n')
    assert.deepEqual(out, ['None', '70000'])   // testzip: None when every CRC matches
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
