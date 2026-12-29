const RAD = Math.PI / 180, DAG = 86_400_000, J2000 = Date.UTC(2000, 0, 1, 12)

/** Zonsopkomst en -ondergang rond de middag die het dichtst bij `nu` ligt, in ms. Op een paar minuten na goed, ruim genoeg voor een overgang van een uur. */
export function zontijden({ latitude, longitude }, nu) {
  const n = Math.round((nu - J2000) / DAG + longitude / 360), dag = n - longitude / 360
  const m = (357.5291 + .98560028 * dag) * RAD
  const lengte = m + (1.9148 * Math.sin(m) + .02 * Math.sin(2 * m) + 282.9372) * RAD
  const middag = J2000 + (dag + .0053 * Math.sin(m) - .0069 * Math.sin(2 * lengte)) * DAG
  const hoogte = Math.asin(Math.sin(lengte) * Math.sin(23.44 * RAD)), b = latitude * RAD
  const boog = (Math.sin(-.833 * RAD) - Math.sin(b) * Math.sin(hoogte)) / (Math.cos(b) * Math.cos(hoogte))
  if (boog >= 1) return { op: 0, onder: 0 } // de zon komt niet op
  if (boog <= -1) return { op: 0, onder: Number.MAX_SAFE_INTEGER } // de zon gaat niet onder
  const helft = Math.acos(boog) / (2 * Math.PI) * DAG
  return { op: Math.round(middag - helft), onder: Math.round(middag + helft) }
}
