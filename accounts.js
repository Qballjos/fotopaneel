import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { leesAgenda } from './agenda.js'

/** Een fout die zo op het scherm mag: zonder adres, sleutel of antwoord. */
export class Melding extends Error {}
export const APPWACHTWOORD = /^[a-z]{4}(-[a-z]{4}){3}$/

const JAAR = 365 * 86_400_000, INLOGTIJD = 10 * 60_000, WACHTTIJD = 15_000, PAGINAS = 40
const GRAPH = 'https://graph.microsoft.com/v1.0/', MS = 'https://login.microsoftonline.com/common/oauth2/v2.0/', GOOGLE = 'https://www.googleapis.com/calendar/v3/'
const MS_RECHT = 'offline_access Calendars.ReadBasic'

// Genoeg om de antwoorden van een CalDAV-server te lezen; voorvoegsels als d: en cal: verschillen per server.
const blokken = (xml, naam) => [...xml.matchAll(new RegExp(`<(?:[\\w-]+:)?${naam}(?:\\s[^>]*[^/>])?>([\\s\\S]*?)</(?:[\\w-]+:)?${naam}>`, 'gi'))].map(m => m[1])
const heeft = (xml, naam) => new RegExp(`<(?:[\\w-]+:)?${naam}(?=[\\s/>])`, 'i').test(xml ?? '')
const TEKENS = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }
const tekst = t => t === undefined ? '' : /^\s*<!\[CDATA\[/.test(t) ? t.trim().slice(9, -3) : t.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, x, d, n) => n ? TEKENS[n] ?? m : String.fromCodePoint(parseInt(x ?? d, x ? 16 : 10)))
const kleurVan = k => /^#[0-9a-f]{6}/i.test(k ?? '') ? k.slice(0, 7) : null

/** Inloggen bij Google, Apple en Microsoft, en de afspraken ophalen. `lees` leest een antwoord tot een grens; `bewaar` slaat een vernieuwde sleutel op. */
export function maakAccounts({ haal, nu, lees, bewaar, inlogdienst, microsoft }) {
  const toegang = new Map(), verlopen = new Set()
  let inlog = null, apparaat = null

  const roep = (url, opties = {}) => haal(url, { redirect: 'error', signal: AbortSignal.timeout(WACHTTIJD), ...opties })
  async function token(url, velden) {
    const r = await roep(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(velden).toString() })
    // De melding van JSON.parse zou een stuk van het antwoord bevatten.
    try { return { ...JSON.parse(await lees(r)), goed: r.ok } } catch { throw new Error(`gaf ${r.status}`) }
  }

  /** Een geldig toegangsbewijs. Agenda's die tegelijk laden delen één aanvraag: Microsoft vervangt de sleutel bij elk gebruik. */
  function bewijs(a) {
    const er = toegang.get(a.id)
    if (er && nu() < er.tot) return er.token
    const vraag = (async () => {
      const t = await token(...(a.soort === 'google'
        ? [inlogdienst + '/sleutel', { grant_type: 'refresh_token', refresh_token: a.sleutel }]
        : [MS + 'token', { client_id: microsoft, scope: MS_RECHT, grant_type: 'refresh_token', refresh_token: a.sleutel }]))
      if (!t.goed) { if (['invalid_grant', 'interaction_required'].includes(t.error)) verlopen.add(a.id); throw new Error('inloggen geweigerd') }
      if (t.refresh_token && t.refresh_token !== a.sleutel) bewaar(a.id, t.refresh_token)
      verlopen.delete(a.id)
      toegang.set(a.id, { token: vraag, tot: nu() + (t.expires_in - 120) * 1000 })
      return t.access_token
    })()
    toegang.set(a.id, { token: vraag, tot: nu() + WACHTTIJD })
    vraag.catch(() => toegang.delete(a.id))
    return vraag
  }

  async function json(url, bearer, koppen) {
    const r = await roep(url, { headers: { authorization: `Bearer ${bearer}`, ...koppen } })
    if (!r.ok) throw new Error(`gaf ${r.status}`)
    return JSON.parse(await lees(r))
  }
  async function alles(url, bearer, rij, volgende, koppen) {
    const uit = []
    for (let n = 0; url; n++) {
      if (n >= PAGINAS) throw new Error('te veel afspraken')
      const j = await json(url, bearer, koppen)
      uit.push(...j[rij] ?? [])
      url = volgende(j)
    }
    return uit
  }
  const googleRij = (pad, vragen, bearer) => {
    const link = p => `${GOOGLE}${pad}?${new URLSearchParams({ ...vragen, ...(p && { pageToken: p }) })}`
    return alles(link(), bearer, 'items', j => j.nextPageToken && link(j.nextPageToken))
  }
  // Het toegangsbewijs gaat nooit naar een ander adres dan dat van Microsoft zelf.
  const graphRij = (pad, bearer) => alles(GRAPH + pad, bearer, 'value', j => j['@odata.nextLink']?.startsWith(GRAPH) && j['@odata.nextLink'], { prefer: 'outlook.timezone="UTC"' })

  async function dav(a, url, methode, diepte, vraag) {
    const u = new URL(url)
    if (u.protocol !== 'https:' || !u.hostname.endsWith('.icloud.com')) throw new Error('onverwacht adres')
    const r = await roep(u.href, { method: methode, body: vraag, headers: { depth: String(diepte), 'content-type': 'application/xml; charset=utf-8', authorization: 'Basic ' + Buffer.from(`${a.naam}:${a.sleutel}`).toString('base64') } })
    if (r.status === 401) { if (a.id) verlopen.add(a.id); throw new Melding('Apple weigert dit wachtwoord. Controleer je e-mailadres en het app-wachtwoord.') }
    if (!r.ok) throw new Error(`gaf ${r.status}`)
    if (a.id) verlopen.delete(a.id)
    return { xml: await lees(r), basis: u }
  }
  const PROP = velden => `<?xml version="1.0"?><d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:a="http://apple.com/ns/ical/"><d:prop>${velden}</d:prop></d:propfind>`
  async function wijzer(a, url, veld, ruimte) {
    const { xml, basis } = await dav(a, url, 'PROPFIND', 0, PROP(`<${ruimte}:${veld}/>`))
    const pad = blokken(blokken(xml, veld)[0] ?? '', 'href')[0]
    if (!pad) throw new Error('onverwacht antwoord')
    return new URL(tekst(pad).trim(), basis).href
  }

  const account = (soort, naam, sleutel, agendas) => {
    if (!agendas.length) throw new Melding('Er staat geen agenda in dit account.')
    return { id: randomUUID(), soort, naam: naam || soort, sleutel, agendas: agendas.slice(0, 50) }
  }

  return {
    verlopen,
    vergeet(id) { toegang.delete(id); verlopen.delete(id) },

    async apple(naam, sleutel) {
      const a = { naam, sleutel }
      const thuis = await wijzer(a, await wijzer(a, 'https://caldav.icloud.com/', 'current-user-principal', 'd'), 'calendar-home-set', 'c')
      const { xml, basis } = await dav(a, thuis, 'PROPFIND', 1, PROP('<d:displayname/><d:resourcetype/><a:calendar-color/><c:supported-calendar-component-set/>'))
      return account('apple', naam, sleutel, blokken(xml, 'response').filter(r => {
        const soorten = blokken(r, 'supported-calendar-component-set')[0] // Herinneringen staan er ook tussen
        return heeft(blokken(r, 'resourcetype')[0], 'calendar') && (!soorten || /VEVENT/.test(soorten))
      }).map(r => ({ id: new URL(tekst(blokken(r, 'href')[0]).trim(), basis).href, naam: tekst(blokken(r, 'displayname')[0]).trim() || 'Agenda', kleur: kleurVan(tekst(blokken(r, 'calendar-color')[0]).trim()), aan: true })))
    },

    /** Google stuurt via de inlogdienst terug naar `host`, het adres waarop dit paneel nu open staat. */
    googleLink(host) {
      inlog = { state: `${randomBytes(16).toString('base64url')}.${Buffer.from(host).toString('base64url')}`, bewijs: randomBytes(32).toString('base64url'), tot: nu() + INLOGTIJD }
      return `${inlogdienst}/begin?${new URLSearchParams({ state: inlog.state, bewijs: createHash('sha256').update(inlog.bewijs).digest('base64url') })}`
    },
    async googleKlaar(state, code) {
      const i = inlog
      if (!i || nu() >= i.tot || state !== i.state) throw new Melding('Dit inloggen is verlopen. Probeer het opnieuw.')
      inlog = null // werkt één keer
      if (!code) throw new Melding('Het inloggen bij Google is afgebroken.')
      const t = await token(inlogdienst + '/sleutel', { grant_type: 'authorization_code', code, code_verifier: i.bewijs })
      if (!t.goed || !t.refresh_token) throw new Melding('Google heeft geen toegang gegeven. Probeer het opnieuw.')
      const lijst = await googleRij('users/me/calendarList', { minAccessRole: 'reader', maxResults: 250 }, t.access_token)
      return account('google', lijst.find(c => c.primary)?.id, t.refresh_token, lijst.map(c => ({ id: c.id, naam: c.summaryOverride ?? c.summary ?? 'Agenda', kleur: kleurVan(c.backgroundColor), aan: Boolean(c.selected) })))
    },

    async microsoftBegin() {
      const t = await token(MS + 'devicecode', { client_id: microsoft, scope: MS_RECHT })
      if (!t.goed) throw new Melding('Microsoft geeft geen code. Controleer MICROSOFT_ID.')
      apparaat = { code: t.device_code, tot: nu() + t.expires_in * 1000 }
      return { code: t.user_code, link: t.verification_uri, wacht: t.interval ?? 5 }
    },
    /** Null zolang er nog niet is ingelogd. */
    async microsoftKlaar() {
      if (!apparaat || nu() >= apparaat.tot) throw new Melding('De code is verlopen. Probeer het opnieuw.')
      const deze = apparaat, t = await token(MS + 'token', { client_id: microsoft, grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code: deze.code })
      if (['authorization_pending', 'slow_down'].includes(t.error)) return null
      if (apparaat === deze) apparaat = null
      if (!t.goed || !t.refresh_token) throw new Melding('Microsoft heeft geen toegang gegeven. Probeer het opnieuw.')
      const lijst = await graphRij('me/calendars?$top=100', t.access_token)
      return account('microsoft', (lijst.find(c => c.isDefaultCalendar) ?? lijst[0])?.owner?.address, t.refresh_token, lijst.map(c => ({ id: c.id, naam: c.name ?? 'Agenda', kleur: kleurVan(c.hexColor), aan: true })))
    },

    // shortcut: van een jaar terug tot twee jaar vooruit; daarbuiten meldt het scherm dat de agenda ontbreekt. Per maand ophalen als iemand verder wil bladeren.
    async afspraken(a, { id, kleur }) {
      const van = new Date(nu() - JAAR), tot = new Date(nu() + 2 * JAAR), venster = { kleur, van: van.getTime(), tot: tot.getTime(), reeksen: [], los: [], gewijzigd: new Map() }
      if (a.soort === 'apple') {
        const t = d => d.toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z'
        const { xml } = await dav(a, id, 'REPORT', 1, `<?xml version="1.0"?><c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="${t(van)}" end="${t(tot)}"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>`)
        for (const b of blokken(xml, 'calendar-data')) {
          let deel
          try { deel = leesAgenda(tekst(b).trim()) } catch { continue } // één kapotte afspraak mag de rest niet tegenhouden
          venster.reeksen.push(...deel.reeksen); venster.los.push(...deel.los)
          for (const [k, v] of deel.gewijzigd) venster.gewijzigd.set(k, v)
        }
        return venster
      }
      const bearer = await bewijs(a)
      const vast = a.soort === 'google'
        ? (await googleRij(`calendars/${encodeURIComponent(id)}/events`, { singleEvents: true, fields: 'nextPageToken,items(summary,location,start,end,status,eventType)', timeMin: van.toISOString(), timeMax: tot.toISOString(), maxResults: 2500 }, bearer))
            .filter(e => e.status !== 'cancelled' && e.eventType !== 'workingLocation' && (e.start?.date || e.start?.dateTime))
            .map(e => ({ titel: e.summary, plaats: e.location, heel: Boolean(e.start.date), begin: e.start.date ?? e.start.dateTime, eind: e.end?.date ?? e.end?.dateTime ?? e.start.date ?? e.start.dateTime }))
        : (await graphRij(`me/calendars/${encodeURIComponent(id)}/calendarView?${new URLSearchParams({ startDateTime: van.toISOString(), endDateTime: tot.toISOString(), $select: 'subject,location,start,end,isAllDay,isCancelled', $top: 1000 })}`, bearer))
            .filter(e => !e.isCancelled)
            .map(e => { const t = d => e.isAllDay ? d.dateTime.slice(0, 10) : d.dateTime.slice(0, 19) + 'Z'; return { titel: e.subject, plaats: e.location?.displayName, heel: Boolean(e.isAllDay), begin: t(e.start), eind: t(e.end) } })
      return { ...venster, vast }
    },
  }
}
