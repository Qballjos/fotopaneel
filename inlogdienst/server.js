// De inlogdienst van het product: één keer online, voor alle panelen samen. Bewaart de productsleutel van Google en onthoudt verder niets.
import { createServer } from 'node:http'
import { BlockList, isIP } from 'node:net'
import { fileURLToPath } from 'node:url'

const THUIS = new BlockList()
for (const [net, bits] of [['10.0.0.0', 8], ['172.16.0.0', 12], ['192.168.0.0', 16], ['169.254.0.0', 16], ['127.0.0.0', 8]]) THUIS.addSubnet(net, bits, 'ipv4')
for (const [net, bits] of [['fc00::', 7], ['fe80::', 10], ['::1', 128]]) THUIS.addSubnet(net, bits, 'ipv6')

/** Het paneel uit de state, alleen als dat in iemands eigen netwerk staat: anders kon deze dienst mensen overal heen sturen. */
export function paneel(state) {
  const host = Buffer.from(state?.match(/^[\w-]{22}\.([\w-]{1,120})$/)?.[1] ?? '', 'base64url').toString()
  if (!host || !URL.canParse(`http://${host}`)) return null
  const u = new URL(`http://${host}`), ip = u.hostname.replace(/^\[|\]$/g, '')
  return u.host === host && (ip === 'localhost' || (isIP(ip) && THUIS.check(ip, `ipv${isIP(ip)}`))) ? u.origin : null
}

// shortcut: geen rem op het aantal verzoeken; zet die in de proxy ervoor voordat het product openbaar wordt.
export function maakInlogdienst({ id, geheim, adres }, haal = fetch) {
  const terug = `${adres}/terug`
  return createServer(async (req, res) => {
    const stop = (code, tekst) => res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }).end(tekst)
    res.setHeader('cache-control', 'no-store'); res.setHeader('referrer-policy', 'no-referrer')
    try {
      const u = new URL(req.url, 'http://x'), v = u.searchParams, naar = paneel(v.get('state'))
      if (req.method === 'GET' && u.pathname === '/begin') {
        if (!naar || !/^[\w-]{43}$/.test(v.get('bewijs') ?? '')) return stop(400, 'Begin opnieuw op je paneel.')
        return res.writeHead(303, { location: `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
          client_id: id, redirect_uri: terug, response_type: 'code', scope: 'https://www.googleapis.com/auth/calendar.readonly', access_type: 'offline', prompt: 'consent',
          state: v.get('state'), code_challenge: v.get('bewijs'), code_challenge_method: 'S256' })}` }).end()
      }
      if (req.method === 'GET' && u.pathname === '/terug') {
        if (!naar) return stop(400, 'Begin opnieuw op je paneel.')
        return res.writeHead(303, { location: `${naar}/inloggen/google?${new URLSearchParams({ state: v.get('state'), code: v.get('code') ?? '' })}` }).end()
      }
      if (req.method === 'POST' && u.pathname === '/sleutel') {
        let tekst = ''
        for await (const deel of req) if ((tekst += deel).length > 10_000) return stop(413, 'Te groot')
        const x = new URLSearchParams(tekst), velden = new Map([['authorization_code', ['code', 'code_verifier']], ['refresh_token', ['refresh_token']]]).get(x.get('grant_type'))
        if (!velden?.every(k => x.get(k))) return stop(400, 'Onleesbaar verzoek')
        const vraag = new URLSearchParams({ client_id: id, client_secret: geheim, grant_type: x.get('grant_type'), ...Object.fromEntries(velden.map(k => [k, x.get(k)])), ...(x.has('code') && { redirect_uri: terug }) })
        const r = await haal('https://oauth2.googleapis.com/token', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10_000), headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: vraag.toString() })
        return res.writeHead(r.status, { 'content-type': 'application/json' }).end(await r.text())
      }
      stop(404, 'Niet gevonden')
    } catch { if (!res.headersSent) stop(502, 'Dat is niet gelukt') } // nooit loggen: er kan een sleutel in staan
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { GOOGLE_ID: id, GOOGLE_SECRET: geheim, ADRES: adres, POORT = 8091 } = process.env
  if (!id || !geheim || !/^https:\/\/[^/]+$/.test(adres ?? '')) throw new Error('Nodig: GOOGLE_ID, GOOGLE_SECRET en ADRES (https://… zonder pad)')
  maakInlogdienst({ id, geheim, adres }).listen(Number(POORT), () => console.log(`Inlogdienst op poort ${POORT}`))
}
