<img src="docs/beeld/icoon.svg" width="72" alt="">

# HomeyView

A photo frame for your home that also controls your Homey. When idle, it shows your photos with a large clock. Tap the screen and the menu appears.

[![Container](https://github.com/Qballjos/homeyview/actions/workflows/container.yml/badge.svg?branch=main)](https://github.com/Qballjos/homeyview/actions/workflows/container.yml) [![Tests](https://github.com/Qballjos/homeyview/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/Qballjos/homeyview/actions/workflows/test.yml)

**[Try the demo](https://qballjos.github.io/homeyview/?taal=en)** · **[Installation](#installation)** · **[Guides](#guides)**

![The idle screen: the time in glass digits behind a lighthouse](docs/beeld/en/avond.webp)

| | |
|---|---|
| ![Home screen with lights, thermostat, camera and music](docs/beeld/en/thuis.webp) | ![Chart of energy used and returned](docs/beeld/en/energie.webp) |
| ![Music with large cover art and a volume bar](docs/beeld/en/muziek.webp) | ![Calendar in light colors](docs/beeld/en/agenda.webp) |
| ![Two portrait photos side by side](docs/beeld/en/paar.webp) | ![Night mode with dark red digits](docs/beeld/nacht.webp) |
| ![The Amethyst theme: dark, with an illuminated dial](docs/beeld/en/amethist.webp) | ![The Porcelain theme: soft blue relief](docs/beeld/en/porselein.webp) |
| ![The Appie theme: large glass tiles with the menu on the left](docs/beeld/en/appie.webp) | ![Weather with the hours and days ahead](docs/beeld/en/weer.webp) |

The images show a fictional home.

## Features

| | |
|---|---|
| **Photos and clock** | Photos from Immich or from your own phone or computer, with twelve clocks. At night, a dark red clock on black |
| **Controls** | Lights, blinds, climate, music, moods, flows and switches, per room |
| **Security** | Cameras side by side, doors and windows, motion, and the doorbell on screen |
| **Energy** | Usage, solar panels, and electricity prices for today and tomorrow |
| **Around the house** | Calendar, weather, alarms, timer, messages, household members and "Heading out?" |
| **Appearance** | Four themes, light and dark, landscape and portrait |
| **Languages** | Dutch, English, German, French and Spanish |

**What do you need?**

- A Homey Pro. Tested with one Homey Pro.
- A computer that stays on, with Docker: a Raspberry Pi 4 or 5 with a 64-bit system, a mini PC, a NAS, a Mac or a Windows PC.
- A touchscreen with Chrome 106 or newer, a [digital photo frame with Frameo](guide/photo-frame.md), or a [Lenovo ThinkSmart View with LineageOS](guide/photo-frame.md#lenovo-thinksmart-view).
- Immich is optional. Tested with version 3.4.3.

## Installation

Prefer to watch? [The website has a video](https://qballjos.github.io/homeyview/?taal=en#zelf) of these steps. If you have a Raspberry Pi, you can also [flash a ready-made image](guide/installation.md#raspberry-pi-flash-and-switch-on).

1. Put [`compose.yaml`](compose.yaml) in a new folder. You don't need to change anything in it.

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

2. Open a terminal in that folder and start HomeyView:

   ```bash
   docker compose up -d
   ```

3. On your screen or computer, open `http://<IP address of this computer>:8090`. Do this right away: whoever gets there first chooses the PIN. Use the IP address, not `localhost`, otherwise the QR code for your phone won't work.
4. Follow the steps on the screen: language, PIN, Homey and photos. You connect Homey and your photos with your phone, using a QR code. HomeyView finds the address of your Homey on your network by itself.

To add another screen, open the same address on it. Enter the PIN once; after that, HomeyView remembers the screen.

**To update**, run `docker compose pull` and then `docker compose up -d` in the same folder. The screens follow automatically.

## Guides

The guides are also available [in Dutch](handleiding).

| Page | What it covers |
|---|---|
| [Installing and updating](guide/installation.md) | Raspberry Pi, Unraid, running without Docker, updating, and a forgotten PIN |
| [The screen and the photo frame](guide/photo-frame.md) | Preparing a photo frame, yourself or with Claude or ChatGPT, and the kiosk app |
| [How the screen works](guide/using.md) | Everything you see and how to control it, by topic |
| [Settings, language and theme](guide/settings.md) | Choices per screen, themes, brightness and server settings |
| [Sound and messages](guide/sound.md) | Sounds for the alarm clock, doorbell and safety alarms, and messages from a flow |
| [Security](guide/security.md) | Who gets in and where your keys are stored |
| [Development and testing](guide/development.md) | Testing, updating the demo and building the image |

> [!IMPORTANT]
> HomeyView is only for your own home network. Do not expose it to the internet.

## License and credits

The code is available under the [MIT License](LICENSE). The fonts and the model below keep their own licenses.

Colors and most icons come from [huispaneel](https://github.com/Qballjos/huispaneel). Fonts: Inter and Montserrat, both under the SIL Open Font License ([Inter](public/inter-licentie.txt), [Montserrat](public/montserrat-licentie.txt)).

The model that separates people and animals from the background is u2netp from [U-2-Net](https://github.com/xuebinqin/U-2-Net), under the [Apache License 2.0](model/licentie.txt).

The photos in `docs/beeld` come from Unsplash and are covered by the [Unsplash License](https://unsplash.com/license), not MIT. Photographers: [Jf Brou](https://unsplash.com/photos/915UJQaxtrk), [Andreas Conrad FrontRowSociety](https://unsplash.com/photos/106n31yd7uY), [William Bout](https://unsplash.com/photos/7cdFZmLlWOM), [Daniel J. Schwarz](https://unsplash.com/photos/XAfyShV-bAo), [Oscar Sutton](https://unsplash.com/photos/yihlaRCCvd4) and [Josh Lemmon](https://unsplash.com/photos/uzNUoanh8ok).

This is a hobby project and not a product of Homey, Athom, Apple, Google or Immich.
