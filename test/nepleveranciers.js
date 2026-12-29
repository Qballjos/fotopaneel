/** Verzonnen Google, Apple en Microsoft. Apple: wachtwoord goed-achtig "abcd-efgh-ijkl-mnop". Geeft null bij een ander adres. */
export function nepLeveranciers(dag = '2026-09-01') {
  const n = { verzoeken: [], vernieuwd: 0, geweigerd: false, ingelogd: true }
  const json = (x, status = 200) => new Response(JSON.stringify(x), { status })
  const xml = x => new Response(`<?xml version="1.0"?><multistatus xmlns="DAV:">${x}</multistatus>`, { status: 207 })
  const kaal = dag.replaceAll('-', ''), kop = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'
  n.haal = async (url, o = {}) => {
    const u = new URL(url), vorm = Object.fromEntries(new URLSearchParams(o.body)), bearer = o.headers?.authorization
    if (u.host === 'inloggen.proef') return n.haal('https://oauth2.googleapis.com/token', { ...o, body: `${o.body}&client_secret=geheim-app` })
    if (!/(google|googleapis|icloud|microsoft|microsoftonline)\.com$/.test(u.hostname)) return null
    n.verzoeken.push({ url: u.href, method: o.method, vorm, bearer })
    if (u.hostname === 'oauth2.googleapis.com') {
      if (vorm.grant_type === 'authorization_code') return vorm.code === 'goed' && vorm.code_verifier && vorm.client_secret === 'geheim-app' ? json({ access_token: 'g-toegang', refresh_token: 'geheim-g', expires_in: 3600 }) : json({ error: 'invalid_grant' }, 400)
      return n.geweigerd ? json({ error: 'invalid_grant' }, 400) : json({ access_token: 'g-toegang', expires_in: 3600 })
    }
    if (u.hostname === 'www.googleapis.com') {
      if (bearer !== 'Bearer g-toegang') return json({}, 401)
      if (n.apiUit) return json({}, 403)
      if (u.pathname.endsWith('/calendarList')) return u.searchParams.get('pageToken')
        ? json({ items: [{ id: 'gezin@group', summary: 'Gezin', backgroundColor: '#ff7537', selected: true }] })
        : json({ items: [{ id: 'ik@voorbeeld.nl', summary: 'ik@voorbeeld.nl', summaryOverride: 'Eigen', primary: true, selected: true }, { id: 'feest', summary: 'Feestdagen' }], nextPageToken: '2' })
      if (u.pathname.includes('gezin')) return json({ items: [{ summary: 'Zwemles', location: 'Zwembad', start: { dateTime: `${dag}T16:00:00Z` }, end: { dateTime: `${dag}T17:00:00Z` } }, { summary: 'Vakantie', start: { date: dag }, end: { date: `${dag.slice(0, 8)}${String(Number(dag.slice(8)) + 1).padStart(2, '0')}` } }, { summary: 'Afgezegd', status: 'cancelled' }] })
      return json({ items: [] })
    }
    if (u.hostname.endsWith('.icloud.com')) {
      if (bearer !== 'Basic ' + Buffer.from('ik@voorbeeld.nl:abcd-efgh-ijkl-mnop').toString('base64')) return json({}, 401)
      if (u.pathname === '/') return xml('<response><href>/</href><propstat><prop><current-user-principal><href>/1/principal/</href></current-user-principal></prop></propstat></response>')
      if (u.pathname === '/1/principal/') return xml('<response><propstat><prop><calendar-home-set xmlns="urn:ietf:params:xml:ns:caldav"><href xmlns="DAV:">https://p1-caldav.icloud.com:443/1/calendars/</href></calendar-home-set></prop></propstat></response>')
      const map = (id, naam, soort, comp) => `<response><href>/1/calendars/${id}</href><propstat><prop><displayname>${naam}</displayname><resourcetype><collection/>${soort}</resourcetype><calendar-color xmlns="http://apple.com/ns/ical/">#34AADCFF</calendar-color><C:supported-calendar-component-set xmlns:C="urn:ietf:params:xml:ns:caldav">${comp}</C:supported-calendar-component-set></prop></propstat></response>`
      if (o.method === 'PROPFIND') return xml(map('', '', '', '') + map('thuis/', 'Thuis &amp; werk', '<C:calendar xmlns:C="x"/>', '<C:comp name="VEVENT"/>') + map('taken/', 'Herinneringen', '<C:calendar xmlns:C="x"/>', '<C:comp name="VTODO"/>'))
      const deel = x => `<response><propstat><prop><calendar-data xmlns="urn:ietf:params:xml:ns:caldav">${x}</calendar-data></prop></propstat></response>`
      const reeks = `${kop}BEGIN:VEVENT\r\nUID:r\r\nSUMMARY:Sport &amp; spel\r\nDTSTART:${kaal}T190000\r\nDTEND:${kaal}T200000\r\nRRULE:FREQ=DAILY;COUNT=2\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:r\r\nRECURRENCE-ID:${kaal}T190000\r\nSUMMARY:Sport later\r\nDTSTART:${kaal}T210000\r\nDTEND:${kaal}T220000\r\nEND:VEVENT\r\nEND:VCALENDAR`
      return xml(deel(reeks) + deel('kapot') + deel(`<![CDATA[${kop}BEGIN:VEVENT\r\nUID:k\r\nSUMMARY:Kapper\r\nDTSTART:${kaal}T090000\r\nDTEND:${kaal}T093000\r\nEND:VEVENT\r\nEND:VCALENDAR]]>`))
    }
    if (u.hostname === 'login.microsoftonline.com') {
      if (u.pathname.endsWith('/devicecode')) return json({ user_code: 'ABCD1234', device_code: 'geheim-apparaat', verification_uri: 'https://www.microsoft.com/link', expires_in: 900, interval: 1 })
      if (vorm.device_code && !n.ingelogd) return json({ error: 'authorization_pending' }, 400)
      if (vorm.refresh_token && vorm.refresh_token !== `geheim-m${n.vernieuwd}`) return json({ error: 'invalid_grant' }, 400)
      if (vorm.refresh_token) n.vernieuwd++
      return json({ access_token: 'm-toegang', refresh_token: `geheim-m${n.vernieuwd}`, expires_in: 3600 })
    }
    if (bearer !== 'Bearer m-toegang') return json({}, 401)
    if (u.pathname.endsWith('/calendars')) return json({ value: [{ id: 'w=', name: 'Werk', hexColor: '', isDefaultCalendar: true, owner: { address: 'ik@werk.nl' } }, { id: 'v=', name: 'Verjaardagen', hexColor: '#00ff00' }] })
    const t = x => ({ dateTime: `${x}.0000000`, timeZone: 'UTC' })
    return json({ value: u.pathname.includes('w%3D') ? [{ subject: 'Overleg', location: { displayName: 'Kantoor' }, start: t(`${dag}T09:00:00`), end: t(`${dag}T10:00:00`) }, { subject: 'Vrij', isAllDay: true, start: t(`${dag}T00:00:00`), end: t(`${dag.slice(0, 8)}${String(Number(dag.slice(8)) + 1).padStart(2, '0')}T00:00:00`) }] : [] })
  }
  return n
}
