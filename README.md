<img src="docs/beeld/icoon.svg" width="72" alt="">

# HomeyView

Een fotolijst voor in huis waarmee je ook je Homey bedient. In rust zie je je foto's met een grote klok. Tik erop en het menu verschijnt.

[![Container](https://github.com/Qballjos/homeyview/actions/workflows/container.yml/badge.svg?branch=main)](https://github.com/Qballjos/homeyview/actions/workflows/container.yml) [![Testen](https://github.com/Qballjos/homeyview/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/Qballjos/homeyview/actions/workflows/test.yml)

**[Probeer de demo](https://qballjos.github.io/homeyview/)** · **[Installeren](#installeren)** · **[Handleiding](#handleiding)**

![Het paneel in rust: de tijd in glazen cijfers achter een hond](docs/beeld/rust.webp)

| | |
|---|---|
| ![Beginscherm met lampen, thermostaat, camera en muziek](docs/beeld/thuis.webp) | ![Grafiek met verbruik en teruglevering](docs/beeld/energie.webp) |
| ![Muziek met grote hoes en volumebalk](docs/beeld/muziek.webp) | ![Agenda in het lichte thema](docs/beeld/agenda.webp) |
| ![Twee staande foto's naast elkaar](docs/beeld/paar.webp) | ![Nachtstand met donkerrode cijfers](docs/beeld/nacht.webp) |
| ![Het thema Amethist: donker, met een verlichte draaiknop](docs/beeld/amethist.webp) | ![Het thema Porselein: zacht reliëf in blauw](docs/beeld/porselein.webp) |

De beelden tonen een verzonnen huis.

## Wat kan het?

| | |
|---|---|
| **Foto's en klok** | Foto's uit Immich of van je eigen telefoon of computer, met twaalf klokken. 's Nachts een donkerrode klok op zwart |
| **Bedienen** | Lampen, zonwering, klimaat, muziek, moods, flows en schakelaars, per kamer |
| **Beveiliging** | Camera's naast elkaar, deuren en ramen, beweging en de deurbel in beeld |
| **Energie** | Verbruik, zonnepanelen en de stroomprijs van vandaag en morgen |
| **Handig in huis** | Agenda, weer, wekker, timer, berichten, huisgenoten en "Ga je weg?" |
| **Uiterlijk** | Drie thema's, licht en donker, liggend en staand |
| **Talen** | Nederlands, Engels, Duits, Frans en Spaans |

**Wat heb je nodig?**

- Een Homey Pro. Getest met één Homey Pro.
- Een computer die aan blijft, met Docker: een Raspberry Pi 4 of 5 met een 64-bits systeem, een mini-pc, een NAS, een Mac of een Windows-pc.
- Een aanraakscherm met Chrome 106 of nieuwer, of een [digitale fotolijst met Frameo](handleiding/fotolijst.md).
- Immich mag, maar hoeft niet. Getest met versie 3.4.3.

## Installeren

Liever kijken? [De site heeft een video](https://qballjos.github.io/homeyview/#zelf) van deze stappen. Heb je een Raspberry Pi, dan kun je ook een [kant-en-klaar image flashen](handleiding/installeren.md#raspberry-pi-flashen-en-aanzetten).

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

**Bijwerken** doe je in dezelfde map met `docker compose pull` en daarna `docker compose up -d`. De schermen volgen vanzelf.

## Handleiding

| Pagina | Wat staat erin |
|---|---|
| [Installeren en bijwerken](handleiding/installeren.md) | Raspberry Pi, Unraid, zonder Docker, bijwerken en pincode vergeten |
| [Het scherm en de fotolijst](handleiding/fotolijst.md) | Een fotolijst klaarmaken, zelf of met Claude of ChatGPT, en de kiosk-app |
| [Zo werkt het scherm](handleiding/gebruiken.md) | Alles wat je ziet en hoe je het bedient, per onderwerp |
| [Instellingen, taal en thema](handleiding/instellingen.md) | Keuzes per scherm, thema's, helderheid en instellingen op de server |
| [Geluid en berichten](handleiding/geluid.md) | Geluid bij wekker, deurbel en alarm, en berichten uit een flow |
| [Beveiliging](handleiding/beveiliging.md) | Wie erin komt en waar je sleutels staan |
| [Ontwikkelen en testen](handleiding/ontwikkelen.md) | Testen, de demo bijwerken en het image bouwen |

> [!IMPORTANT]
> HomeyView is alleen voor je eigen thuisnetwerk. Zet het niet open naar internet.

## Licentie en herkomst

De code valt onder de [MIT-licentie](LICENSE). Het lettertype en het model hieronder houden hun eigen licentie.

Kleuren en de meeste iconen komen uit [huispaneel](https://github.com/Qballjos/huispaneel). Lettertypen: Inter en Montserrat, allebei onder de SIL Open Font License ([Inter](public/inter-licentie.txt), [Montserrat](public/montserrat-licentie.txt)).

Het model dat personen en dieren losmaakt is u2netp van [U-2-Net](https://github.com/xuebinqin/U-2-Net), onder de [Apache License 2.0](model/licentie.txt).

De foto's in `docs/beeld` komen van Unsplash en vallen onder de [Unsplash-licentie](https://unsplash.com/license), niet onder MIT. Fotografen: [Jf Brou](https://unsplash.com/photos/915UJQaxtrk), [Andreas Conrad FrontRowSociety](https://unsplash.com/photos/106n31yd7uY), [William Bout](https://unsplash.com/photos/7cdFZmLlWOM), [Daniel J. Schwarz](https://unsplash.com/photos/XAfyShV-bAo), [Oscar Sutton](https://unsplash.com/photos/yihlaRCCvd4) en [Josh Lemmon](https://unsplash.com/photos/uzNUoanh8ok).

Dit is een hobbyproject en geen product van Homey, Athom, Apple, Google of Immich.
