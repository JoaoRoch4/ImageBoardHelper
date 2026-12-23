// What must never leave the script in a log line (the app's log, appLog):
// the app's address, the page's cookies, rule34's API key and user id. The
// log isn't meant to hold any of them; this is the guard in case a line
// ever quotes one (a URL with the key, a request's headers). Imports
// nothing: tools/redact.test.mts loads it as it is.

// Shorter values stay: a cookie of "1" or "true" would blank common words.
const SECRET_MIN = 8

/**
 * The line with every secret replaced by "…".
 * @param secrets   values known only at run time (the app's address, the cookies' values)
 */
export function redact(text: string, secrets: readonly string[]): string {
  let out = text
    // key=value pairs of the site's logins, in a URL or a cookie header
    .replace(/\b(api_key|user_id|pass_hash|cf_clearance)=[^&\s;"']+/gi, '$1=…')
    // an Authorization header's value
    .replace(/\bBearer\s+[^\s"']+/gi, 'Bearer …')
  for (const secret of secrets) {
    if (secret.length >= SECRET_MIN) out = out.split(secret).join('…')
  }
  return out
}

/** The values of a cookie header ("a=1; b=2"), for redact()'s secrets. */
export function cookieValues(cookie: string): string[] {
  return cookie.split(';').map(pair => pair.slice(pair.indexOf('=') + 1).trim()).filter(Boolean)
}
