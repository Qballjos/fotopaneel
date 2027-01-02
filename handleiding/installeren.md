# Installeren en bijwerken

[← Terug naar de README](../README.md) · [English](../guide/installation.md)

De gewone installatie met Docker Compose staat in de [README](../README.md#installation). Hier vind je de andere manieren en het onderhoud.

## Goed om te weten

- Geef de computer een vast IP-adres in je router. Verandert het, dan moet elk scherm het nieuwe adres openen en opnieuw de pincode typen.
- Is poort 8090 bezet, zet dan bijvoorbeeld `"8091:8090"` in `compose.yaml` en open poort 8091.
- De tijdzone komt van het eerste scherm. Wil je een andere, zet dan `TZ` in `compose.yaml`, zie [Instellingen](instellingen.md).
- Je keuzes, koppelingen en eigen foto's staan in `/gegevens` en blijven bij een update bewaard. Maak daar een back-up van en deel de map niet: er staan sleutels in. Gebruik je een eigen map in plaats van het volume, maak die dan eigendom van gebruiker `99` en groep `100`.
- Heb je een Intel- of AMD-videochip onder Linux, dan ontlast die de processor bij camerabeeld. Voeg aan `homeyview` toe:

  ```yaml
      devices:
        - /dev/dri:/dev/dri
      environment:
        VIDEO_HARDWARE: vaapi
  ```

## Bijwerken

In de map met `compose.yaml`:

```bash
docker compose pull
```

```bash
docker compose up -d
```

## Pincode vergeten

Dit zet een nieuwe pincode, hier `1234`. Alle schermen moeten die daarna één keer typen. Zo zet je ook een kwijtgeraakt scherm buiten.

```bash
docker compose exec homeyview node pincode.js 1234
```

```bash
docker compose restart
```

## Raspberry Pi: flashen en aanzetten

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

## Andere manieren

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
