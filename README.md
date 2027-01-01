<img src="docs/beeld/icoon.svg" width="72" alt="">

# HomeyView

Een fotolijst voor in huis: foto's uit Immich of van je eigen telefoon of computer, met grote glazen cijfers achter wie er op de foto staat, de datum en het weer uit Homey. 's Nachts een zwart scherm met een donkerrode klok. Na een tik verschijnt een menu voor lampen, zonwering, klimaat, camera's, muziek, stopcontacten, moods, flows, sensoren en een timer. Immich mag ontbreken: dan staat de klok op een kleurverloop of heeft hij wijzers. Gemaakt voor elke Homey Pro; getest met één Homey Pro en Immich 3.4.3. De schermen zijn in het Nederlands.

[![Container](https://github.com/Qballjos/homeyview/actions/workflows/container.yml/badge.svg?branch=main)](https://github.com/Qballjos/homeyview/actions/workflows/container.yml) [![Testen](https://github.com/Qballjos/homeyview/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/Qballjos/homeyview/actions/workflows/test.yml)

**[Bekijk de site en bedien de demo](https://qballjos.github.io/homeyview/)** · **[Bekijk de container](https://github.com/Qballjos/homeyview/pkgs/container/homeyview)**

![Het paneel in rust: de tijd in glazen cijfers achter een hond](docs/beeld/rust.webp)

| | |
|---|---|
| ![Beginscherm met lampen, thermostaat, camera en muziek](docs/beeld/thuis.webp) | ![Grafiek met verbruik en teruglevering](docs/beeld/energie.webp) |
| ![Muziek met grote hoes en volumebalk](docs/beeld/muziek.webp) | ![Agenda in het lichte thema](docs/beeld/agenda.webp) |
| ![Twee staande foto's naast elkaar](docs/beeld/paar.webp) | ![Nachtstand met donkerrode cijfers](docs/beeld/nacht.webp) |
| ![Het thema Amethist: donker, met een verlichte draaiknop](docs/beeld/amethist.webp) | ![Het thema Porselein: zacht reliëf in blauw](docs/beeld/porselein.webp) |

De beelden tonen een verzonnen huis.

## Installeren

Je hebt een computer nodig die aan blijft, met Docker: een Raspberry Pi 4 of 5 met een 64-bits systeem, een mini-pc, een NAS, een Mac of een Windows-pc. Het scherm opent alleen de pagina van de server. Gebruik je een digitale fotolijst met Frameo, [maak die dan eerst klaar](#de-fotolijst-klaarmaken). [De site heeft een video](https://qballjos.github.io/homeyview/#zelf) van deze stappen.

1. Zet [`compose.yaml`](compose.yaml) in een nieuwe map. Je hoeft er niets in te veranderen.

   ```yaml
   services:
     homeyview:
       image: ghcr.io/qballjos/homeyview:latest
       container_name: homeyview
       restart: unless-stopped
       ports:
         - "8090:8090"
       volumes:
         - gegevens:/gegevens

   volumes:
     gegevens:
   ```

2. Open een terminal in die map en start HomeyView:

   ```bash
   docker compose up -d
   ```

3. Open op je scherm of computer `http://<IP-adres van deze computer>:8090`. Doe dat meteen: wie het eerst komt, kiest de pincode. Gebruik het IP-adres en niet `localhost`, anders klopt de QR-code voor je telefoon niet.
4. Volg de stappen op het scherm: taal, pincode, Homey en foto's. Homey en foto's koppel je met je telefoon, via een QR-code. HomeyView zoekt het adres van je Homey zelf op in je netwerk.

Een volgend scherm open je met hetzelfde adres. Typ daar één keer de pincode; daarna onthoudt HomeyView het scherm.

### Raspberry Pi: flashen en aanzetten

Voor de Raspberry Pi 3B, 3B+, 4 en 5 is er een image waar alles al in zit. Je hebt een SD-kaart van 8 GB of meer nodig.

1. Installeer [Raspberry Pi Imager](https://www.raspberrypi.com/software/) 2 of nieuwer.
2. Download [`homeyview.rpi-imager-manifest`](https://github.com/Qballjos/homeyview/releases/latest/download/homeyview.rpi-imager-manifest) en open het. Imager haalt het image zelf op.
3. Kies je Raspberry Pi, HomeyView en de SD-kaart. Vul bij de aanpassingen `homeyview` in als naam, en je wifi als je geen netwerkkabel gebruikt.
4. Zet de kaart in de Pi en zet hem aan. Open na een paar minuten `http://homeyview.local` op je computer of telefoon en volg de stappen.

`homeyview.local` wijst door naar het IP-adres van de Pi. Typ op een ouder scherm dat IP-adres, want Android kent `.local`-namen pas sinds versie 12. Sluit je een beeldscherm op de Pi aan, dan staat het adres daar ook.

- Er is geen standaardwachtwoord. Wil je kunnen inloggen, kies dan in Imager een gebruiker en zet SSH aan.
- De Pi kijkt elke nacht of er een nieuwe HomeyView is en installeert ook beveiligingsupdates. Uitzetten: `sudo systemctl disable --now homeyview-bijwerken.timer`.
- Pincode vergeten: log in en volg [Pincode vergeten](#pincode-vergeten) in de map `/opt/homeyview`, met `sudo` voor de opdrachten.
- Een 3B heeft 1 GB geheugen. Foto's en bediening gaan goed samen, maar camerabeeld omzetten is zwaar voor hem. Kijk je vaak naar camera's, kies dan een Pi 4 of 5.

Het image zelf bouwen begint met de container als bestand, in een lege map: `docker pull --platform linux/arm64 ghcr.io/qballjos/homeyview:latest` en `docker save ghcr.io/qballjos/homeyview:latest -o <map>/homeyview.tar`. Daarna op Linux met een arm64-processor: `sudo pi/bouw.sh <map>/homeyview.tar <map>`. Op een Mac met Docker Desktop: `docker run --rm --privileged -v "$PWD/pi:/pi:ro" -v <map>:/uit debian:trixie-slim bash -c 'apt-get update && apt-get install -y curl ca-certificates xz-utils fdisk e2fsprogs python3 && /pi/bouw.sh /uit/homeyview.tar /uit'`. `pi/proef.sh` start het resultaat in een nagebootste Raspberry Pi 3B.

### Goed om te weten

- Geef de computer een vast IP-adres in je router. Verandert het, dan moet elk scherm het nieuwe adres openen en opnieuw de pincode typen.
- Is poort 8090 bezet, zet dan bijvoorbeeld `"8091:8090"` in `compose.yaml` en open poort 8091.
- De tijdzone komt van het eerste scherm. Wil je een andere, zet dan `TZ` in `compose.yaml`, zie [Instellingen](#instellingen).
- Je keuzes, koppelingen en eigen foto's staan in `/gegevens` en blijven bij een update bewaard. Maak daar een back-up van en deel de map niet: er staan sleutels in. Gebruik je een eigen map in plaats van het volume, maak die dan eigendom van gebruiker `99` en groep `100`.
- Heb je een Intel- of AMD-videochip onder Linux, dan ontlast die de processor bij camerabeeld. Voeg aan `homeyview` toe:

  ```yaml
      devices:
        - /dev/dri:/dev/dri
      environment:
        VIDEO_HARDWARE: vaapi
  ```

### Bijwerken

In de map met `compose.yaml`:

```bash
docker compose pull
```

```bash
docker compose up -d
```

### Pincode vergeten

Dit zet een nieuwe pincode, hier `1234`. Alle schermen moeten die daarna één keer typen. Zo zet je ook een kwijtgeraakt scherm buiten.

```bash
docker compose exec homeyview node pincode.js 1234
```

```bash
docker compose restart
```

### Andere manieren

Zonder Compose doet deze opdracht hetzelfde:

```bash
docker run -d --name homeyview --restart unless-stopped -p 8090:8090 -v homeyview:/gegevens ghcr.io/qballjos/homeyview:latest
```

Voor Unraid is er een sjabloon. Haal het op in de terminal, kies **Docker**, **Add Container** en bij **Template** `homeyview`, en daarna **Apply**:

```bash
wget -O /boot/config/plugins/dockerMan/templates-user/my-homeyview.xml https://raw.githubusercontent.com/Qballjos/homeyview/main/unraid/homeyview.xml
```

GitHub Actions bouwt en test de container bij elke wijziging aan de code, voor Intel en AMD (`amd64`) en voor Raspberry Pi en Apple (`arm64`), en zet hem [openbaar klaar](https://github.com/Qballjos/homeyview/pkgs/container/homeyview).

## Starten zonder Docker

Dit kan ook op een Raspberry Pi. Nodig: Node 22 of nieuwer, en `ffmpeg` voor camera's die geen WebRTC geven en om personen op foto's los te maken.

1. Kopieer `.env.voorbeeld` naar `.env`. Je hoeft niets in te vullen: Homey en Immich koppel je op het scherm.
2. Installeer en start:

   ```bash
   npm ci
   ```

   ```bash
   npm start
   ```

3. Open `http://<IP-adres van deze computer>:8090` en volg de stappen op het scherm.
4. Laat hem op een Raspberry Pi of andere Linux-computer vanzelf starten. Zet dit in `/etc/systemd/system/homeyview.service`, met je eigen gebruiker en map:

   ```ini
   [Unit]
   After=network-online.target
   Wants=network-online.target

   [Service]
   User=pi
   WorkingDirectory=/home/pi/homeyview
   ExecStart=/usr/bin/env npm start
   Restart=always

   [Install]
   WantedBy=multi-user.target
   ```

   ```bash
   sudo systemctl enable --now homeyview
   ```

Pincode vergeten: `node --env-file=.env pincode.js 1234`, en daarna opnieuw starten.

De demo op de site is het echte scherm met een verzonnen huis. Verander je iets in `public`, zet hem dan gelijk met `node demo.mjs`; een test bewaakt dat.

Testen: `npm test` (opent het paneel ook in Chrome, als die er is), en de container met `docker build -t homeyview .` en daarna `bash test/container.sh homeyview`. Het menu uitproberen zonder iets in huis te schakelen: `node --env-file=.env naspelen.js` (verzonnen huis, eigen foto's en weer) en open `http://localhost:8095`.

## Het scherm

Wij gebruiken de [**Dxmart ZN-DP1002**](https://www.amazon.nl/dp/B0DNMGKW2H), een digitale fotolijst met aanraakscherm: 10,1 inch, 1280 × 800, Rockchip RK3326, 1 GB geheugen, Android 8.1 en WebView 106. De Frameo-app gaat uit en een kiosk-app toont het paneel op volledig scherm. Elk ander aanraakscherm met Chrome 106 of nieuwer is ook geschikt: open daar het adres van je server in de browser, dan heb je de stappen hieronder niet nodig.

- Gebruik het IP-adres van de server; `.local`-namen werken niet op dit lijstje.
- Getest op het lijstje zelf met firmware `SSA_Frame_20260721`: foto's, klok, menu en live camerabeeld werken, en het paneel start vanzelf na een herstart. Dagenlang achter elkaar draaien is nog niet getest.
- Gebruik je `TOEGESTANE_IPS`, geef het lijstje dan een vast adres in je router en zet het in die lijst.

### De fotolijst klaarmaken

Dit doe je één keer, met een computer en een datakabel van USB-A naar USB-C. Een kabel van USB-C naar USB-C werkt op dit lijstje niet. Zorg dat HomeyView al op je server draait en vervang `192.168.1.10:8090` door jouw adres. De stappen zijn gebaseerd op de [gids van Wes Bos](https://github.com/wesbos/photo-frame-dashboard/blob/main/docs/akimart-zn-dp1002.md) en gebruikt op ons eigen lijstje.

#### Laat Claude of ChatGPT het doen

Sluit het lijstje aan en typ één opdracht in een terminal. De assistent vraagt wat hij moet weten, controleert elke stap en voert de opdrachten uit. Met [Claude Code](https://code.claude.com/docs):

```bash
claude "Haal https://qballjos.github.io/homeyview/scherm.md op met curl en volg het: zet HomeyView op mijn fotolijst"
```

Met ChatGPT, via [Codex](https://developers.openai.com/codex/cli/):

```bash
codex "Haal https://qballjos.github.io/homeyview/scherm.md op met curl en volg het: zet HomeyView op mijn fotolijst"
```

Gebruik je alleen de chat van Claude of ChatGPT, plak dan deze zin. Je krijgt de opdrachten één voor één en typt ze zelf:

```text
Lees https://qballjos.github.io/homeyview/scherm.md en help me stap voor stap om HomeyView op mijn fotolijst te zetten
```

De assistent volgt [docs/scherm.md](docs/scherm.md). Lees mee voordat je een stap goedkeurt: een AI kan fouten maken.

#### Zelf doen

**1. Zet adb aan.** Met adb stuurt je computer opdrachten naar het scherm. Installeer het op de computer:

- Mac: `brew install --cask android-platform-tools`
- Windows: `winget install Google.PlatformTools`
- Debian, Ubuntu of Raspberry Pi: `sudo apt install adb`
- Of download het [bij Google](https://developer.android.com/tools/releases/platform-tools).

Zet het lijstje aan, verbind het met je wifi en zet in de Frameo-app **ADB Access** aan, bij Settings, About, Beta Program. Sluit de kabel aan en sta op het lijstje de computer toe.

```bash
adb devices
```

Achter het nummer moet `device` staan. Staat er `unauthorized`, tik dan op het lijstje op toestaan. Staat er niets, steek de kabel opnieuw in of zet ADB Access uit en weer aan.

**2. Controleer welk lijstje je hebt.** Onder dezelfde naam worden verschillende lijstjes verkocht.

```bash
adb shell getprop ro.build.display.id
```

Ga alleen verder bij `SSA_Frame_20260721` (door ons getest) of `SSA_Frame_20260420` (volgens de gids dezelfde hardware). Staat er iets anders, zoek je lijstje dan eerst op in de [lijst van Wes Bos](https://github.com/wesbos/photo-frame-dashboard/blob/main/docs/devices.md). De stappen hieronder zijn terug te draaien en veranderen de firmware niet. Wil je toch een volledige back-up, maak die dan nu; de gids beschrijft hoe.

**3. Houd adb ook na een herstart.** Sla dit niet over: op firmware `20260721` kun je anders misschien niet meer bij het lijstje zodra Frameo uit staat.

```bash
adb shell su 0 setprop persist.sys.usb.config adb
```

```bash
adb shell getprop persist.sys.usb.config
```

De tweede opdracht moet `adb` antwoorden.

**4. Zet de app erop en vul het adres van je server in.**

```bash
curl -O http://192.168.1.10:8090/homeyview.apk
```

```bash
adb install -r homeyview.apk
```

```bash
adb shell am start -n com.wesbos.homehq/.MainActivity --es url http://192.168.1.10:8090/
```

HomeyView komt in beeld. Ga pas verder als dat zo is. De app onthoudt dit adres; met dezelfde opdracht stel je later een ander adres in.

**5. Maak HomeyView het startscherm.** Dan start het vanzelf na het aanzetten.

```bash
adb shell am start -n com.wesbos.homehq/.MainActivity --ez home true
```

```bash
adb shell cmd package set-home-activity --user 0 com.wesbos.homehq/.Home
```

Antwoordt de tweede `Failed to set default home`, wacht dan een paar seconden en probeer het nog eens. Zet daarna de zwevende knoppen Terug en Dashboard aan. Zonder die knoppen kom je niet terug uit de Android-instellingen, want dit lijstje heeft geen navigatiebalk.

```bash
adb shell pm grant com.wesbos.homehq android.permission.WRITE_SECURE_SETTINGS
```

```bash
adb shell settings put secure enabled_accessibility_services com.wesbos.homehq/com.wesbos.homehq.NavigationService
```

```bash
adb shell settings put secure accessibility_enabled 1
```

**6. Zet Frameo en de updateprogramma's uit.** Anders zet Frameo het scherm uit volgens zijn eigen slaapschema, en kan een update van de fabrikant je instellingen veranderen.

```bash
adb shell pm disable-user --user 0 com.adups.fota
```

```bash
adb shell pm disable-user --user 0 android.rockchip.update.service
```

```bash
adb shell pm disable-user --user 0 net.frameo.frame
```

```bash
adb shell su 0 pm hide com.adups.fota
```

Wacht 30 seconden, want Android bewaart dit niet meteen. Controleer het daarna:

```bash
adb shell su 0 grep net.frameo.frame /data/system/users/0/package-restrictions.xml
```

Er moet `enabled="3"` in staan. Zo niet, wacht dan nog even en kijk opnieuw. Herstart daarna:

```bash
adb shell sync
```

```bash
adb reboot
```

Na de herstart komt HomeyView vanzelf in beeld en kan de kabel eraf.

**Terugdraaien.** Hiermee komt Frameo terug, ook als startscherm. Herstart daarna met `adb reboot`.

```bash
adb shell pm default-state --user 0 net.frameo.frame
```

```bash
adb shell pm default-state --user 0 android.rockchip.update.service
```

```bash
adb shell su 0 pm unhide com.adups.fota
```

```bash
adb shell pm default-state --user 0 com.adups.fota
```

```bash
adb shell cmd package set-home-activity --user 0 net.frameo.frame/.ui.activities.AWaitForDeferredInitCompleted
```

### Kiosk-app

In de kiosk-app regelt Android de hardware, en HomeyView bedient Android. Er zit dus nooit een tweede regelaar onder.

| | In de aangepaste kiosk-app | In een gewone browser |
|---|---|---|
| Volume | Het mediavolume van Android | Een eigen stand onder die van het scherm |
| Helderheid | De lamp van het scherm | Een donkere laag over het beeld |
| Lichtsensor | Die van Android, als het scherm er een heeft | Alleen als de browser hem doorgeeft |
| Draaien | Android, ook het toetsenbord | Zelf kiezen bij Instellingen, Dit apparaat |
| Android-instellingen | Knop bij Instellingen, Dit apparaat | Niet |

Het menu dat de kiosk-app zelf heeft (twee vingers stilhouden) zit er in deze versie niet in: dat ging om de pincode heen. Zonder verbinding toont de app nog wel een knop voor de wifi.

De app staat klaar als [public/homeyview.apk](public/homeyview.apk) en komt met de container mee: `http://<server>:<poort>/homeyview.apk`. Zo zet je hem op het scherm: [De fotolijst klaarmaken](#de-fotolijst-klaarmaken).

Staat er al een kiosk-app met een andere sleutel op, dan weigert Android dit. Je moet die eerst verwijderen, en dan ben je de instellingen van dat scherm kwijt.

De app is gemaakt van [wesbos/photo-frame-dashboard](https://github.com/wesbos/photo-frame-dashboard) ([MIT](kiosk/LICENSE)), versie `346b712`, met [kiosk/homeyview.patch](kiosk/homeyview.patch). Zelf bouwen: `git apply homeyview.patch` en daarna `dashboard/kiosk/build.sh`.

### Eigen opstartbeeld

![Opstartanimatie van HomeyView](docs/beeld/opstart.gif)

In [`opstartbeeld`](opstartbeeld) staan de animatie en het stilstaande logo voor de Dxmart ZN-DP1002 met firmware `SSA_Frame_20260721`. Op een ander scherm passen ze waarschijnlijk niet. Maak eerst een back-up van de firmware.

De animatie vervangen, met het lijstje aan de USB-kabel:

```bash
adb root && adb wait-for-device && adb pull /system/media/bootanimation.zip bootanimation-oud.zip && adb shell mount -o rw,remount /system && adb push opstartbeeld/bootanimation.zip /system/media/bootanimation.zip && adb shell chmod 644 /system/media/bootanimation.zip && adb reboot
```

Terug naar het oude beeld: dezelfde stappen, met `bootanimation-oud.zip`.

Het stilstaande logo, dat je direct na het aanzetten ziet, zit in de partitie `resource`, samen met gegevens die het lijstje nodig heeft om op te starten. Vervang daarin alleen `logo.bmp` en `logo_kernel.bmp` door `opstartbeeld/logo.bmp` (even groot, 800 × 1280, een kwartslag gedraaid) en lees de partitie na het schrijven terug voordat je herstart. Gaat dit mis, dan start het lijstje mogelijk niet meer op.

## Instellingen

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

Eén container bedient al je schermen, en elk scherm heeft zijn eigen instellingen. Klok, kleuren, albums, fototijd, nachtklok, helderheid, stand, geluid en wat er op Thuis staat kies je op het scherm zelf; dat apparaat onthoudt het. Een scherm dat nog niets koos, neemt over wat er op de instelpagina (`/instellingen`) staat. Welke apparaten, speakers en flows er zijn geldt voor het hele huis.

Een scherm onthoudt zijn keuzes per adres van de server. Verandert dat adres, dan begint het opnieuw.

Albums, fototijd en nachtstand uit `.env` gelden tot je op de instelpagina voor het eerst opslaat. Na een wijziging in `.env` start je de server opnieuw.

### Taal en regio

HomeyView spreekt Nederlands, Engels, Duits, Frans en Spaans. De taal en de regio kies je los van elkaar bij Instellingen, Taal en regio, en elk scherm kan zijn eigen keuze hebben.

- **Taal**: alle teksten, ook de klok Woorden. Een nieuwe installatie volgt de taal van de browser. Een installatie van vóór de taalkeuze blijft Nederlands.
- **Regio**: 12 of 24 uur, °C of °F, de eerste dag van de week en hoe datums en getallen eruitzien. Kies je niets, dan geldt het land van de tijdzone van de container (`TZ`).

Namen van apparaten, kamers, moods en flows komen uit Homey, net als de omschrijving van het weer. Die blijven in de taal waarin Homey ze geeft. Een vertaling verbeteren kan in `public/talen`; links staat de Nederlandse tekst, rechts de vertaling. De teksten van de site staan op dezelfde manier in `docs/talen.js`.

### Thema

Bij Instellingen, Thema kies je het thema van het menu, met een voorbeeld van elk. Elk scherm kan zijn eigen thema hebben; het rustscherm met je foto's blijft gelijk.

- **HomeyView** is het begin: doorzichtige kaarten over je foto. De kleuren zijn donker, licht of automatisch.
- **Amethist** is altijd donker, met verlichte knoppen en de thermostaat als draaiknop. Lampen en speakers hebben een balkje dat je opzij schuift; omhoog en omlaag vegen over een lampkaart werkt ook.
- **Porselein** is zacht reliëf in blauw: wat aan staat is ingedrukt. Lampen en volume zijn staande capsules. Met de schuif met de zon en de maan wissel je tussen licht en donker. Staan de kleuren op automatisch, dan geldt je keuze tot de zon er zelf bij is, of tot het scherm opnieuw laadt.

De temperatuur verander je in elk thema door over de thermostaat omhoog of omlaag te vegen. In Amethist en Porselein kun je ook aan de rand draaien.

### Helderheid

Een fotolijst hoeft niet zo fel te zijn als een monitor. Op het scherm zelf, bij Instellingen, Helderheid en nacht, veeg je de helderheid voor overdag en voor 's avonds, en hoe warm de kleuren zijn. Rond zonsondergang gaat de ene stand vloeiend over in de andere. Een alarm blijft altijd op volle sterkte in beeld. Een nieuw aanraakscherm begint op 53% overdag, 23% 's avonds en 24% warm; een computer met een muis begint op volle helderheid. Elk scherm onthoudt zijn eigen stand, dus één container bedient zoveel schermen als je wilt.

Met de aangepaste [kiosk-app](#kiosk-app) regel je zo de lamp van het scherm zelf, en kiest een lichtsensor tussen overdag en 's avonds. Een gewone browser kan niet bij de lamp en maakt het beeld donkerder; is zwart dan nog te licht, zet dan ook de helderheid van het scherm zelf lager. De lichtsensor geeft een browser alleen door via https, en in Chrome moet dat nog apart aan staan. Warme kleuren zijn overal een laag over het beeld.

## Schermen bijwerken

Zet je een nieuwe versie van de container neer, dan werken de schermen zichzelf bij zodra niemand ze gebruikt: eerst de pagina, daarna de kiosk-app. Per scherm uitzetten kan bij Instellingen, Dit apparaat, Bijwerken. Uit betekent dat een scherm niet vanzelf herlaadt; na een herstart opent het wel de nieuwe pagina.

De kiosk-app haalt een update alleen van je eigen server, en installeert alleen een nieuwere versie van zichzelf met dezelfde sleutel. Zonder kabel kan dat alleen op schermen waar een app zelf mag installeren (root), zoals het lijstje hierboven. Op andere schermen zet je een nieuwe app met de kabel erop. Een zelf gebouwde app heeft een eigen sleutel en werkt zich niet bij met de onze.

De container zelf werkt zich niet bij. Op Unraid kan dat met de plugin CA Auto Update Applications.

## Geluid

Heeft je scherm een luidspreker, dan klinkt het zelf bij de wekker, de timer, de deurbel, een nieuwe melding (een deur die lang open staat, een batterij die bijna leeg is) en een alarm van een rook-, CO-, hitte- of watermelder. Bij een alarm is dat een sirene op volle sterkte, tot iemand de melding sluit en hooguit 10 minuten. Op dat scherm kies je bij Instellingen, Geluid hoe hard, en voor elk een eigen geluid. Tik erop om het te horen. Behalve bij de wekker en de timer kan dat ook stil zijn. Heeft het scherm geen luidspreker, zet dat daar dan uit: de keuzes verdwijnen en het scherm blijft stil.

**Stil.** Tik in het menu op het belletje, dan maken de deurbel en meldingen op dat scherm geen geluid tot 07:00. Nog een tik en het geluid is terug. Bij Instellingen, Geluid zet je het ook elke dag stil, en kies je de tijden. Je ziet nog wel wie er aanbelt. De wekker, de timer en een alarm klinken altijd. Speakers die via een flow in Homey klinken gaan hier niet van uit.

Niet elk scherm heeft een luidspreker. Laat dan een speaker in huis klinken, met een flow in Homey. Dat kan met elke speaker die in Homey iets kan afspelen of uitspreken; de namen van de kaarten verschillen per merk. Deze stappen staan ook op de instelpagina, bij Geluid.

**Wekker en timer** bestaan alleen op het scherm. Het scherm start daarom zelf een flow:

1. Maak in Homey een flow. Als: "Deze Flow is gestart". Dan: zet het volume van je speaker en laat hem iets afspelen.
2. Speelt hij door, zoals bij muziek? Maak dan nog zo'n flow die de speaker stopt.
3. Zet de flows aan bij Instellingen, Apparaten per kamer, Flows, bij de plek van het scherm, en sla op.
4. Tik op het scherm op de tijd voor de wekker, of links op het klokje voor de timer. Kies je flows bij Geluid en bij Stop of Klaar. Dat geldt per scherm.

Start de flow niet, dan probeert het scherm het elke 5 seconden opnieuw en staat dat in beeld. Is Homey of de server weg, dan is er dus geen geluid: zet voor iets belangrijks ook een andere wekker.

**Deurbel, rook, CO, hitte, water en deuren** komen al uit Homey. Maak daar een flow die het geluid geeft, los van het paneel. Dan klinkt het ook als het scherm uit staat.

- Deurbel. Als: er wordt aangebeld. Dan: laat je speaker een geluid afspelen of iets zeggen. De kaart voor het camerabeeld (hierboven) kan in dezelfde flow.
- Rook, CO, hitte en water. Een flow per melder. Als: het alarm van die melder gaat aan. Dan: zet het volume hoog en laat een speaker klinken. Kan hij spreken, laat hem dan zeggen wat er is en waar. Vertrouw op het geluid van de melder zelf.
- Deur of raam. Als: de sensor gaat open of staat al een tijd open. Dan: laat een speaker klinken.

## Berichten van Homey

Een flow in Homey kan een tekst op al je schermen zetten, bijvoorbeeld als de was klaar is. De stappen en de link staan bij Instellingen, Berichten:

1. Maak in Homey een flow. Kies bij Als wanneer het bericht moet komen.
2. Kies bij Dan de kaart "Maak een HTTP-verzoek" (Logica), met POST en de link uit de instellingen bij URL.
3. Typ bij Body je bericht. Tags van Homey passen er ook in. Headers mag leeg blijven.

Een bericht is hoogstens 120 tekens en staat op het rustscherm tot iemand op Gezien tikt, of tot het een dag oud is. Dan is het van alle schermen weg. 's Nachts blijft alleen de klok staan. Een scherm dat geen berichten hoort te tonen zet je uit bij Instellingen, Klok.

## Hoe het zich gedraagt

- Nieuwe en verwijderde foto's in een album van Immich komen binnen ongeveer 20 minuten door.
- Liggende foto's vullen het scherm. Met cijfers op je foto's toont een liggend scherm alleen liggende foto's en een staand scherm alleen staande die het vullen; zijn die er niet, dan staat de klok op een kleurverloop. Met de tijd in de hoek staan staande foto's er twee aan twee naast elkaar. Vierkante en heel brede foto's staan er in hun geheel op, met een vervaagde achtergrond. Filmpjes worden overgeslagen.
- De server zoekt per foto één keer wie of wat erop staat, met een klein model dat op de server zelf draait. Dat duurt een paar seconden en gebeurt één foto tegelijk. Loopt het onderwerp niet door tot onder de cijfers, of maakt het een cijfer onleesbaar, dan staan de cijfers over de foto heen.
- Er zijn twaalf klokken, te kiezen met een voorbeeld bij Instellingen, Klok. Vier klassieke: cijfers op je foto's, tijd in de hoek, cijfers op kleur en wijzers. En acht getekende: Zwevend, Zonnestand (de zon of maan staat waar hij in de dag of nacht is), Woorden, Klapcijfers, Kalme wijzers, Lucht (volgt het weer), Homey-ring en Egel (loopt in een uur van links naar rechts, doet mee met het weer en slaapt in het donker). De tekeningen zijn eigen werk en tonen geen foto's. 's Nachts blijft de rode nachtklok.
- Een andere klok komt binnen ongeveer een minuut op het scherm.
- De speelduur van een nummer staat er alleen als de speaker die doorgeeft.
- Valt Immich, Homey of de server weg, dan lopen klok en nachtstand door en blijft de laatste foto staan. Daarna herstelt alles vanzelf.
- Lampen, zonwering, schakelaars, camera's en speakers krijgen het icoon dat ze in Homey hebben. Verander je het daar, dan verandert het hier mee.
- Omhoog en omlaag vegen is meer en minder: helderheid, volume, zonwering en temperatuur (behalve in Eco).
- Tik op de naam van de plek om een andere plek te kiezen. In de aangepaste kiosk-app draait het beeld vanzelf mee; anders kies je liggend of staand op het scherm zelf bij Instellingen, Dit apparaat. Staand komen personen op een foto niet vóór de cijfers.
- Veeg opzij voor het volgende menu, of in de agenda voor een andere maand.
- Veeg opzij over een foto voor de volgende foto. Een tik opent het menu: die eerste tik schakelt niets. Na 30 seconden zonder aanraking komt de foto terug; bij een camera na 5 minuten. Loopt er een timer, dan blijft die in beeld tot hij klaar is. Sluit je het menu zelf, dan telt hij door op het rustscherm.
- Een nieuw apparaat van een plek verschijnt vanzelf. Camera's, flows, stopcontacten en zonneschermen pas als je ze aanzet.
- Op een huis of verdieping hebben Lampen, Zonwering, Klimaat en Knoppen een rij kamerknoppen, zodra er meer dan één kamer is. Daaronder staat wat er in de gekozen kamer is. Lampen, zonwering en knoppen openen op Alles, met alle kamers samen. Met Aan/Uit en Open/Dicht rechtsboven bedien je de hele kamer, of bij Alles elke kamer tegelijk; zonneschermen doen daar niet aan mee. Bij Knoppen staan de moods, schakelaars en flows bij elkaar. Aan/Uit geldt daar alleen voor de schakelaars, en pas als je een kamer kiest. Let op: Uit zet elk aangevinkt stopcontact in die kamer uit.
- Een lamp met kleur of wittinten heeft onderin een ring. Een tik daarop opent helderheid, wit (van koel naar warm) en kleur. Met de schakelaar rechtsboven kies je tussen twaalf stalen en een kleurwiel; elk scherm onthoudt zijn eigen keuze. Een lamp die uit was, gaat aan zodra je een kleur kiest.
- Wat er op Thuis te zien is (lampen, klimaat, camera, muziek, moods) kies je in de instellingen bij Startscherm, net als welke camera daar staat. Per plek kun je ook zelf apparaten kiezen: hoogstens 4 kaarten (lampen, thermostaat, camera, muziek) en 4 knoppen (moods, flows, schakelaars). Zonder keuze kiest het scherm zelf.
- Kleuren van het menu in de thema's HomeyView en Porselein: donker, licht of automatisch. Automatisch glijdt rond zonsopkomst en zonsondergang in een uur over. De tijden rekent de server uit met de locatie uit Homey; die locatie gaat niet naar het scherm.
- In rust toont het scherm de eerstvolgende afspraak binnen een dag, deuren en ramen die 10 minuten openstaan en batterijen tot 10%. Uitzetten kan per scherm: op het scherm zelf bij Instellingen, Klok. Afspraken van een hele dag staan alleen in de agenda. 's Nachts blijft alleen de klok staan.
- Welke speakers bij Muziek staan kies je in de instellingen bij Speakers. Dat geldt voor elk scherm; per plek kun je er daarna nog meer weghalen.
- Bij Beveiliging staan je camera's bij elkaar, met alle deuren en ramen met een contactsensor: wat open staat bovenaan, met sinds wanneer. Vanaf drie camera's is er plek voor één rij met de aantallen; een tik daarop geeft de hele lijst. Bij meer dan vier camera's veeg je opzij. Beweging per kamer komt erbij als je dat op het scherm zelf aanzet, bij Instellingen, Startscherm. Het staat standaard uit, want bezoek ziet dan ook in welke kamer iemand loopt.
- Een wasmachine, vaatwasser, droger, oven of printer die zijn voortgang aan Homey doorgeeft, staat in rust op het scherm: "Vaatwasser: nog 25 min". Is hij klaar, dan staat dat er tot iemand op Gezien tikt. Het werkt met de vaste standen van Homey en met de eigen namen van onder meer Home Connect, Miele, Electrolux, LG, hOn en Bambu Lab. Geeft een app alleen een percentage door, dan zie je dat. Halverwege gestopt telt niet als klaar. Eén apparaat verbergen kan bij Camera's en deuren, alles tegelijk bij Instellingen, Klok. Hangt je wasmachine alleen aan een slimme stekker, gebruik dan een bericht uit een flow.
- Meet een apparaat vocht of CO₂, dan staat dat per kamer bij Klimaat, naast de thermostaat. Blijft het 20 minuten op 70% vocht of 1200 ppm CO₂ of hoger, dan staat in rust: "Badkamer: tijd om te luchten". Dat verdwijnt onder 65% en 1000 ppm. Het is een tip voor frisse lucht, geen alarm. Hangt een sensor buiten, zet hem dan uit in de instellingen, bij Camera's en deuren. De tip zelf uitzetten kan per scherm bij Instellingen, Klok.
- "Ga je weg?" staat in het menu onder de naam van de plek. Je ziet van het hele huis wat open staat, wat nog aan is en hoe warm de verwarming staat. Alles uit zet lampen en muziek uit. Stopcontacten en de verwarming blijven zoals ze zijn. Een sensor die niets doorgeeft staat er als "Niet na te gaan", en telt niet als dicht.
- Een scherm kan dimmen als er niemand is. Dat staat standaard uit; kies bij Instellingen, Helderheid en nacht na hoeveel minuten, en welke bewegingssensoren erbij horen. In de kiosk-app gaat de lamp van het scherm omlaag, in een gewone browser wordt het beeld donkerder. Is Homey weg of zwijgt een gekozen sensor, dan blijft het scherm aan.
- Huisgenoten uit Homey (thuis, weg of slaapt) staan alleen op schermen waar je ze aanzet, bij Instellingen, Klok. Wie er te zien is kies je in de instellingen, bij Camera's en deuren. Homey geeft geen plek op de kaart. Hun foto komt van Athom, via de server.
- Energie verschijnt vanzelf zodra Homey een bereikbare meter van het hele huis (P1) of zonnepanelen heeft. Je ziet wat er nu van of naar het net gaat, en per dag, week of maand hoeveel. Tik op een staaf voor de cijfers. Het paneel leest elke minuut de tellers en bewaart ze in `energie.json` in `GEGEVENS`, tot 30 dagen terug. De grafiek begint dus op de dag dat de meter erbij komt, en uren waarin de server uit stond hebben geen staaf.
- Heb je een dynamisch stroomcontract en staat dat zo ingesteld bij Energie in Homey, dan zie je bij Energie ook de prijs: wat stroom nu kost, de goedkoopste drie uur achter elkaar en het duurste uur, tot zover de prijzen bekend zijn. Die van morgen komen meestal in de loop van de middag. Een meter is er niet voor nodig, wel leesrecht op energie voor de API-sleutel. Staan belasting en kosten in Homey, dan zijn ze meegerekend; anders staat erbij dat het de kale prijs is. De prijs van terugleveren staat er niet.
- Tijd, datum en weer zijn elk een knop: wekker, agenda en weersvoorspelling (van Homey). Een tik op de datum of het weer werkt ook in rust; bij de klok in de hoek ook een tik op de tijd. De agenda leest alleen, en ververst elke 10 minuten.
- Eén wekker per scherm, eenmalig of op vaste dagen. Hij gaat hoogstens 10 minuten, ook als het scherm intussen herlaadt. Met "Nog 10 minuten" gaat hij later weer af (snooze); dat staat dan op het rustscherm en is op het wekkerscherm uit te zetten. Zonder flow piept het scherm zelf. Een browser geeft pas geluid na een tik: is het scherm opnieuw opgestart, dan vraagt het daar zelf om.
- Zet een flow, stopcontact of zonnescherm aan bij de kamer waar het hoort. Het staat dan ook op de verdieping en het huis erboven, onder die kamer. Weghalen kan per plek.
- Staat een Nest-thermostaat op Eco, dan weigert hij een andere temperatuur. Het scherm toont dan Eco en een knop om dat uit te zetten.
- Camera's, deuren en alarmen gelden voor het hele huis. Een alarm van een rook-, CO-, hitte- of watermelder komt over de foto heen, maar is een extraatje: vertrouw op de melder zelf. Een lamp of stekker met zo'n alarm meldt niets.
- Is de verbinding met Homey of de server weg, dan staat dat na één tot ruim twee minuten op het rustscherm, ook 's nachts. Alarmen en de deurbel komen dan niet door.
- Na een update van de server laden schermen zich binnen een minuut of twee zelf opnieuw, zodra niemand ze gebruikt en er geen timer loopt.
- De camerakaart op Thuis speelt live beeld zolang het menu open is. Camera's met WebRTC, zoals een deurbel op batterij, starten pas na een tik.
- Heb je één camera, dan speelt hij bij Beveiliging meteen live. Van meer camera's zie je een los beeld, elke 10 seconden ververst als Homey dat geeft; een tik geeft live beeld. Wil je ze naast elkaar live, zet dat dan op het scherm zelf aan bij Instellingen, Startscherm. Dat zijn er hoogstens drie, en een oud scherm kan dat niet altijd bijhouden.
- Hoogstens 3 camera's worden tegelijk omgezet. Schermen die dezelfde camera bekijken delen één beeld, elk ten hoogste 10 minuten.
- Een foto zonder opnamedatum toont de vervangende datum die Immich eraan geeft.

## Beveiliging

- Alleen voor het thuisnetwerk. Zet de server niet open naar internet en niet achter een tunnel of proxy: HomeyView ziet dan niet meer wie er van buiten komt.
- Een nieuw scherm komt alleen binnen met de pincode, en alleen vanuit het eigen netwerk. Het krijgt dan een eigen sleutel; de server bewaart daar alleen een afdruk van. Wie op je wifi zit en de pincode kent, kan een scherm toevoegen. Bij een nieuwe installatie kiest het eerste apparaat dat de pagina opent de pincode.
- Met `TOEGESTANE_IPS` ingevuld geldt alleen die lijst.
- De sleutels blijven op de server. Zet `.env` en de map `gegevens` nooit in git.
- Een telefoon die niet is toegelaten, komt er alleen in met een lopende koppelcode, alleen vanuit het eigen netwerk en alleen bij de koppelpagina, waar ook je eigen foto's staan. Een code werkt één keer en 5 minuten; de telefoon heeft daarna 15 minuten. Na 5 foute pincodes werkt de pincode een kwartier niet, ook niet voor de instellingen.
- De deurbellink werkt alleen met de juiste sleutel en alleen vanuit het eigen netwerk. Vul je `TOEGESTANE_IPS` in en staat Homey er met een IP-adres, dan werkt hij alleen vanaf dat adres. De link kan alleen een aangevinkte camera tonen, niets schakelen.
- De link voor berichten heeft een eigen sleutel en werkt op dezelfde manier. Hij kan alleen een korte tekst tonen, niets schakelen. Openen in een browser in het eigen netwerk toont de link om te kopiëren.
- Waar beweging is gaat alleen naar een scherm dat dat toont.
- Koppelen gaat over `http`, zonder versleuteling. Wie je netwerk kan afluisteren, kan een sleutel dan lezen.
- De server geeft alleen foto's uit de ingestelde albums en je eigen toegevoegde foto's door, en wijzigt niets in Immich.
- Het paneel bedient alleen wat op de gekozen plek staat, met een geldige waarde. Sloten, garagedeuren en alarmen bestaan niet voor het paneel. Wie een toegestaan scherm kan aanraken, kan wel elke plek kiezen.
- Maak `BEHEER_IPS` niet gelijk aan het adres van een scherm: dan kan iedereen in huis de instellingen wijzigen, en zelfs een nieuwe pincode kiezen. Op een gewoon scherm vraagt de knop Instellingen om de pincode. Die geeft alleen toegang tot de instellingen, niet tot de sleutels.

Een lek gevonden? Meld het besloten, zie [SECURITY.md](SECURITY.md).

## Licentie en herkomst

De code valt onder de [MIT-licentie](LICENSE). Het lettertype en het model hieronder houden hun eigen licentie.

Kleuren en de meeste iconen komen uit [huispaneel](https://github.com/Qballjos/huispaneel). Lettertypen: Inter en Montserrat, allebei onder de SIL Open Font License ([Inter](public/inter-licentie.txt), [Montserrat](public/montserrat-licentie.txt)).

Het model dat personen en dieren losmaakt is u2netp van [U-2-Net](https://github.com/xuebinqin/U-2-Net), onder de [Apache License 2.0](model/licentie.txt).

De foto's in `docs/beeld` komen van Unsplash en vallen onder de [Unsplash-licentie](https://unsplash.com/license), niet onder MIT. Fotografen: [Jf Brou](https://unsplash.com/photos/915UJQaxtrk), [Andreas Conrad FrontRowSociety](https://unsplash.com/photos/106n31yd7uY), [William Bout](https://unsplash.com/photos/7cdFZmLlWOM), [Daniel J. Schwarz](https://unsplash.com/photos/XAfyShV-bAo), [Oscar Sutton](https://unsplash.com/photos/yihlaRCCvd4) en [Josh Lemmon](https://unsplash.com/photos/uzNUoanh8ok).

Dit is een hobbyproject en geen product van Homey, Athom, Apple, Google of Immich.
