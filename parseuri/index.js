// Vervangt het pakket parseuri, dat vastloopt op een lang adres (GHSA-6fx8-h7jm-663j) en waarvan geen passende herstelde versie is.
// Geeft alleen wat socket.io-client 2 en engine.io-client 3 ervan gebruiken. Kan weg zodra homey-api het niet meer meebrengt.
module.exports = tekst => {
  const u = new URL(/^[a-z]+:\/\//i.test(tekst) ? tekst : `http://${tekst}`)
  return { source: tekst, protocol: u.protocol.slice(0, -1), host: u.hostname.replace(/^\[|\]$/g, ''), port: u.port, path: u.pathname, query: u.search.slice(1) }
}
