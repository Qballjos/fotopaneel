# Instellingen, taal en thema

[← Terug naar de README](../README.md) · [English](../guide/settings.md)

Bijna alles kies je op het scherm zelf. De namen in de tabel zijn alleen nodig als je iets op de server wilt vastleggen.

## Per scherm of voor het hele huis

Eén container bedient al je schermen, en elk scherm heeft zijn eigen instellingen. Klok, kleuren, albums, fototijd, nachtklok, helderheid, stand, geluid en wat er op Thuis staat kies je op het scherm zelf; dat apparaat onthoudt het. Een scherm dat nog niets koos, neemt over wat er op de instelpagina (`/instellingen`) staat. Welke apparaten, speakers en flows er zijn geldt voor het hele huis.

Een scherm onthoudt zijn keuzes per adres van de server. Verandert dat adres, dan begint het opnieuw.

## Taal en regio

HomeyView spreekt Nederlands, Engels, Duits, Frans en Spaans. De taal en de regio kies je los van elkaar bij Instellingen, Taal en regio, en elk scherm kan zijn eigen keuze hebben.

- **Taal**: alle teksten, ook de klok Woorden. Een nieuwe installatie volgt de taal van de browser. Een installatie van vóór de taalkeuze blijft Nederlands.
- **Regio**: 12 of 24 uur, °C of °F, de eerste dag van de week en hoe datums en getallen eruitzien. Kies je niets, dan geldt het land van de tijdzone van de container (`TZ`).

Namen van apparaten, kamers, moods en flows komen uit Homey, net als de omschrijving van het weer. Die blijven in de taal waarin Homey ze geeft. Een vertaling verbeteren kan in `public/talen`; links staat de Nederlandse tekst, rechts de vertaling. De teksten van de site staan op dezelfde manier in `docs/talen.js`.

## Thema

Bij Instellingen, Thema kies je het thema van het menu, met een voorbeeld van elk. Elk scherm kan zijn eigen thema hebben; het rustscherm met je foto's blijft gelijk.

- **HomeyView** is het begin: doorzichtige kaarten over je foto. De kleuren zijn donker, licht of automatisch.
- **Amethist** is altijd donker, met verlichte knoppen en de thermostaat als draaiknop. Lampen en speakers hebben een balkje dat je opzij schuift; omhoog en omlaag vegen over een lampkaart werkt ook.
- **Porselein** is zacht reliëf in blauw: wat aan staat is ingedrukt. Lampen en volume zijn staande capsules. Met de schuif met de zon en de maan wissel je tussen licht en donker. Staan de kleuren op automatisch, dan geldt je keuze tot de zon er zelf bij is, of tot het scherm opnieuw laadt.
- **Appie** heeft grote glazen tegels en het menu links. Wit betekent aan. Lampen en zonwering staan per kamer bij elkaar: een tik op het icoon zet iets aan of uit, een tik op de naam zet de grote schuif ernaast, en het rondje op die schuif opent de kleuren. Een tik op de naam van een kamer laat alleen die kamer zien. De agenda toont een week met de afspraken van één dag; veeg opzij voor een andere week, of tik op de pijl voor de hele maand. Bij Klimaat opent het rondje rechtsonder de standen van de thermostaat. Onder het voorbeeld kies je de achtergrond: Steen, Blad, Golf, Boog of een eigen foto van je scherm. Bij een lichte foto maakt het scherm het glas donkerder, zodat de tekst leesbaar blijft.

De temperatuur verander je in elk thema door over de thermostaat omhoog of omlaag te vegen. In Amethist en Porselein kun je ook aan de rand draaien.

## Helderheid

Een fotolijst hoeft niet zo fel te zijn als een monitor. Op het scherm zelf, bij Instellingen, Helderheid en nacht, veeg je de helderheid voor overdag en voor 's avonds, en hoe warm de kleuren zijn. Rond zonsondergang gaat de ene stand vloeiend over in de andere.

Een alarm blijft altijd op volle sterkte in beeld. Een nieuw aanraakscherm begint op 53% overdag, 23% 's avonds en 24% warm; een computer met een muis begint op volle helderheid. Elk scherm onthoudt zijn eigen stand, dus één container bedient zoveel schermen als je wilt.

Met de aangepaste [kiosk-app](fotolijst.md#kiosk-app) regel je zo de lamp van het scherm zelf, en kiest een lichtsensor tussen overdag en 's avonds. Blijft het overdag te donker, veeg dan de balk Lichtsensor omhoog. Een gewone browser kan niet bij de lamp en maakt het beeld donkerder; is zwart dan nog te licht, zet dan ook de helderheid van het scherm zelf lager. De lichtsensor geeft een browser alleen door via https, en in Chrome moet dat nog apart aan staan. Warme kleuren zijn overal een laag over het beeld.

## Instellingen op de server

| Naam | Betekenis | Standaard |
|---|---|---|
| `HOMEY_URL`, `IMMICH_URL` | Adressen in het thuisnetwerk. Gebruik IP-adressen, geen `.local`-namen. Koppelen kan ook op het scherm | geen |
| `IMMICH_API_KEY` | Rechten: `album.read`, `asset.read`, `asset.view`. Laat dit en `IMMICH_URL` weg als je geen Immich hebt | geen |
| `HOMEY_TOKEN` | Leesrecht op zones, apparaten, moods, flows en locatie (weer en zonsondergang); leesrecht op gebruikers als je huisgenoten wilt tonen; leesrecht op energie als je de stroomprijs wilt zien; recht om apparaten te bedienen en om moods en flows te starten. Ontbreekt een recht voor moods of flows, dan werkt de rest gewoon | geen |
| `TOEGESTANE_IPS` | Strenger dan de pincode: alleen deze adressen krijgen antwoord, met komma's ertussen. Geef die apparaten dan een vast adres, en zet er nooit een adres van Docker zelf op (zoals `172.17.0.1`). Werkt niet met Docker Desktop, want dat verbergt het adres | leeg: een scherm komt binnen met de pincode |
| `BEHEER_IPS` | Deze adressen openen de instelpagina zonder pincode | `127.0.0.1,::1` |
| `GEGEVENS` | Map voor wat je op de instelpagina kiest, voor koppelingen (`sleutels.json`), voor berichten (`berichten.json`), voor foto's die je zelf toevoegt (`fotos`) en voor de uitsneden van foto's | `gegevens`, in de container `/gegevens` |
| `AGENDAS` | iCal-links van agenda's, met komma's ertussen. Een geheime link werkt als een sleutel: hij blijft op de server | geen |
| `VIDEO_HARDWARE` | Camerabeeld omzetten met `geen` (processor), `vaapi` (Intel/AMD), `nvidia` of `apple`. Lukt het niet, dan neemt de processor het over | `geen` |
| `TZ` | Tijdzone van klok en nachtstand, bijvoorbeeld `Europe/Amsterdam` | die van de server; staat die op UTC, dan die van het eerste scherm |
| `ALBUMS` | Namen van albums om mee te beginnen, met komma's ertussen. Kiezen kan ook op de instelpagina | `Fotopaneel` |
| `FOTO_SECONDEN` | Tijd per foto, minstens 5 | `30` |
| `NACHT_VAN`, `NACHT_TOT` | Nachtstand als `UU:MM`. Gelijke tijden zetten hem uit | `23:00`, `07:00` |
| `POORT` | Poort van de server | `8090` |
| `NAAM` | Naam die doorwijst naar het IP-adres, zoals `homeyview.local`. Alleen voor een server die rechtstreeks op het netwerk zit, zoals het image voor de Raspberry Pi | geen |

Albums, fototijd en nachtstand uit `.env` gelden tot je op de instelpagina voor het eerst opslaat. Na een wijziging in `.env` start je de server opnieuw.
