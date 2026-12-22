// The board's md5 of a card's file, read off its thumbnail's name. rule34
// and gelbooru name their files by it (thumbnail_<md5>.jpg); safebooru's
// names have 40 digits and aren't the md5, so nothing is read there. The
// script sends it with POST /v1/known, so the app finds the file even kept
// under another post (the user, 2026-12-22: "quando o script identificar um
// post, faz ele mandar um ping pro app para ver se o MD5 já foi baixado").
// Imports nothing: tools/board-md5.test.mts loads it.

/**
 * The md5, lowercase, or '' when the name isn't one.
 * @param thumbUrl  a card's thumbnail or sample address
 */
export function boardMd5(thumbUrl: string | null | undefined): string {
  if (!thumbUrl) return ''
  const m = thumbUrl.replace(/\?.*$/, '').match(/\/(?:thumbnail|sample)_([0-9a-f]{32})\.(?:jpe?g|png)$/i)
  return m ? m[1].toLowerCase() : ''
}
