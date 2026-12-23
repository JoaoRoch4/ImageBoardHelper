// Where the app's server is, as the user types it (the app draws it and
// shows it: 127.x.y.z:port). Imports nothing: tools/app-address.test.mts
// loads it as it is.

/**
 * text as the app writes it, "127.4.52.9:41234", or "" when it isn't an
 * address of the phone's own with a port. The phone's keyboard may put
 * spaces around, or one in place of the colon.
 */
export function parseAppAddress(text: string): string {
  const m = /^\s*(?:https?:\/\/)?(127(?:\.\d{1,3}){3})\s*[:\s]\s*(\d{1,5})\/?\s*$/i.exec(text)
  if (!m) return ''
  const host = m[1].split('.').map(Number)
  const port = Number(m[2])
  return host.every(n => n <= 255) && port > 0 && port <= 65535 ? `${host.join('.')}:${port}` : ''
}
