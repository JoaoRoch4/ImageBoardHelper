// The board's md5 of a card's file, read off its thumbnail's name
// (src/urls/board-md5.ts): what the script sends with POST /v1/known, so the
// app finds the file even kept under another post (the user, 2026-12-22:
// "quando o script identificar um post, faz ele mandar um ping pro app para
// ver se o MD5 já foi baixado").
import { test } from 'node:test'
import assert from 'node:assert/strict'

// Loaded at run time, as tools/rub.test.mts does.
const md5Module = new URL('../src/urls/board-md5.ts', import.meta.url).href
const { boardMd5 } = await import(md5Module) as {
  boardMd5: (thumbUrl: string | null | undefined) => string
}

test("rule34's and gelbooru's thumbnails are named by the md5", () => {
  assert.equal(
    boardMd5('https://wimg.rule34.xxx//thumbnails//2389/thumbnail_0123456789ABCDEF0123456789abcdef.jpg?123'),
    '0123456789abcdef0123456789abcdef')
  assert.equal(
    boardMd5('https://img4.gelbooru.com/thumbnails/ab/cd/thumbnail_abcdef0123456789abcdef0123456789.jpg'),
    'abcdef0123456789abcdef0123456789')
  // A sample's name too.
  assert.equal(
    boardMd5('https://wimg.rule34.xxx/samples/2389/sample_0123456789abcdef0123456789abcdef.jpg'),
    '0123456789abcdef0123456789abcdef')
})

test("safebooru's names aren't the md5: nothing is sent", () => {
  // Post 3533564: thumbnail a116e850…, md5 5a216008… (safebooru's API).
  assert.equal(
    boardMd5('https://safebooru.org/thumbnails/3396/thumbnail_a116e850c9de5f84f2c21f5a7b31202570971a6d.jpg'),
    '')
})

test('no thumbnail, or not a board thumbnail: nothing', () => {
  assert.equal(boardMd5(null), '')
  assert.equal(boardMd5(''), '')
  assert.equal(boardMd5('https://example.com/a.jpg'), '')
  assert.equal(boardMd5('https://wimg.rule34.xxx/thumbnails/1/thumbnail_0123456789abcdef0123456789abcdeg.jpg'), '')
})
