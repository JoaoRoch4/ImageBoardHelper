// A .zip archive of whole files, written by hand: the page download saves a
// listing's posts as one file instead of one Firefox prompt per post.
// Imports nothing, so tools/zip.test.mts loads it in Node as it is.
//
// The files go in "stored" (method 0, no compression): pictures and videos
// are compressed already, and deflating them again would cost the phone
// time for almost no bytes. A stored archive is the file's bytes with a
// small header in front, plus a directory at the end that lists every
// header's offset. The format: APPNOTE.TXT, sections 4.3.7 (local header),
// 4.3.12 (central directory) and 4.3.16 (end record). No ZIP64: a part
// stays far below 4 GiB and 65,535 files.

// CRC-32 (the polynomial 0xEDB88320, reflected), one byte at a time from a
// 256-entry table: each entry is what 8 bit steps would do to that byte.
const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

/**
 * The CRC-32 of `bytes`, going on from `crc` (the result of the bytes
 * before them), so a big file can be read in pieces. Starts at 0.
 */
export function crc32(bytes: Uint8Array, crc: number = 0): number {
  let c = ~crc >>> 0   // the running value is kept inverted
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8)
  return ~c >>> 0
}

/** One file in the archive, as both of its headers describe it. */
export type ZipEntry = {
  name: Uint8Array,   // UTF-8 (flag bit 11 says so)
  crc: number,
  size: number,       // stored: the same before and after
  offset: number,     // where its local header starts in the archive
  time: number,       // MS-DOS time and date (dosStamp)
  date: number,
}

/** A Date in MS-DOS form: 2-second steps, years from 1980. */
export function dosStamp(d: Date): { time: number, date: number } {
  const year = Math.min(Math.max(d.getFullYear(), 1980), 2107)
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    date: ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  }
}

const UTF8_NAMES = 0x0800   // general purpose flag bit 11: the names are UTF-8
const ZIP_VERSION = 20          // 2.0: what a reader needs for stored files and folders

/** The 30-byte local header and the name, which go right before the file's bytes. */
export function zipLocalHeader(e: ZipEntry): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(30 + e.name.length)
  const v = new DataView(out.buffer)
  v.setUint32(0, 0x04034B50, true)   // "PK\3\4"
  v.setUint16(4, ZIP_VERSION, true)
  v.setUint16(6, UTF8_NAMES, true)
  v.setUint16(8, 0, true)             // stored
  v.setUint16(10, e.time, true)
  v.setUint16(12, e.date, true)
  v.setUint32(14, e.crc, true)
  v.setUint32(18, e.size, true)       // compressed size
  v.setUint32(22, e.size, true)       // uncompressed size
  v.setUint16(26, e.name.length, true)
  v.setUint16(28, 0, true)            // no extra field
  out.set(e.name, 30)
  return out
}

/**
 * The central directory (one 46-byte record and the name per entry) and the
 * end record: the archive's last bytes. `at` is where the directory starts,
 * the archive's length so far.
 */
export function zipDirectory(entries: ZipEntry[], at: number): Uint8Array<ArrayBuffer> {
  const dirSize = entries.reduce((sum, e) => sum + 46 + e.name.length, 0)
  const out = new Uint8Array(dirSize + 22)
  const v = new DataView(out.buffer)
  let p = 0
  for (const e of entries) {
    v.setUint32(p, 0x02014B50, true)   // "PK\1\2"
    v.setUint16(p + 4, ZIP_VERSION, true)   // made by: 2.0, MS-DOS attributes
    v.setUint16(p + 6, ZIP_VERSION, true)   // needed to extract
    v.setUint16(p + 8, UTF8_NAMES, true)
    v.setUint16(p + 10, 0, true)        // stored
    v.setUint16(p + 12, e.time, true)
    v.setUint16(p + 14, e.date, true)
    v.setUint32(p + 16, e.crc, true)
    v.setUint32(p + 20, e.size, true)
    v.setUint32(p + 24, e.size, true)
    v.setUint16(p + 28, e.name.length, true)
    // 30: extra field, 32: comment, 34: disk, 36: internal and 38: external
    // attributes, all 0 (the buffer starts zeroed).
    v.setUint32(p + 42, e.offset, true)
    out.set(e.name, p + 46)
    p += 46 + e.name.length
  }
  v.setUint32(p, 0x06054B50, true)      // "PK\5\6"
  // 4 and 6: this disk and the directory's, both 0.
  v.setUint16(p + 8, entries.length, true)
  v.setUint16(p + 10, entries.length, true)
  v.setUint32(p + 12, dirSize, true)
  v.setUint32(p + 16, at, true)
  // 20: no comment.
  return out
}
