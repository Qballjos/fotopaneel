// Zet een nieuwe pincode als de oude vergeten is: node pincode.js 1234. Daarna de server opnieuw starten; elk scherm typt dan de nieuwe.
import { maakKoppel } from './koppel.js'

const pin = process.argv[2] ?? ''
if (!/^\d{4,8}$/.test(pin)) { console.error('Een pincode heeft 4 tot 8 cijfers'); process.exit(1) }
maakKoppel(process.env.GEGEVENS || 'gegevens', Date.now).zetPin(pin)
console.log('De nieuwe pincode werkt na opnieuw starten.')
