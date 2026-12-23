// The app's own page, http://127.x.y.z:port/connect: Connect in the app's
// settings opens it, and the script, which runs there too (the header's
// @include), takes the server's address off the URL, so nobody types it
// (the user, 2026-12-23: "o host pode ser o proprio app"). The page is the
// app's (its src/ts/bridge.mts); the script only writes in its #ibh.
import { CFG, CFG_FOUND, readJSON, writeJSON } from '../core/config'
import { t } from '../core/i18n'
import { info } from '../core/log'
import { GM_STORE, setCfg } from '../storage/storage'
import { appCall } from './app'
import { parseAppAddress } from './app-address'

// The last connection each site has seen, in its localStorage: when it was made.
const SEEN_KEY = 'IBH_CONNECTED'

export const onConnectPage = () => location.protocol === 'http:' && location.pathname === '/connect' && parseAppAddress(location.host) !== ''

export async function connectPage() {
  const say = (text: string) => {
    const row = document.getElementById('ibh')
    if (row) row.textContent = text
  }
  if (!GM_STORE) { say(t('appNoStore')); return }
  const address = parseAppAddress(location.host)
  // Any app on the phone could open such a page, and the script sends the
  // app the site's login: a new address is asked about, in the browser's own
  // dialog, which no page can draw over nor tap.
  const known = GM_getValue('appAddress', '') === address
  if (!known && !confirm(t('connectAsk').replace('%1', address))) { say(t('connectNo')); return }
  const r = await appCall('GET', 'v1/status', undefined, undefined, address)
  if (!r.ok || (r.json as AppStatus).app !== 'QtMediaPlayer') { say(t('appDown')); return }
  GM_setValue('appAddress', address)
  GM_setValue('appConnected', Date.now())
  say(t('connectDone'))
}

// On the sites: a connection made since the last visit switches the app's
// server on in the panel, once, so off stays off afterwards.
export function noteConnection() {
  // Settings about to come back from their copy (restoreCfg) reload the page.
  if (!GM_STORE || (!CFG_FOUND && GM_getValue('cfg', null))) return
  const made = Number(GM_getValue('appConnected', 0)) || 0
  if (!made || readJSON(SEEN_KEY, 0) === made) return
  writeJSON(SEEN_KEY, made)
  if (CFG.appBridge) return
  setCfg('appBridge', true)
  info('app server: connected from the app, switched on here')
}
