# Settings, language and theme

[← Back to the README](../README.md) · [Nederlands](../handleiding/instellingen.md)

You choose almost everything on the screen itself. You only need the names in the table if you want to fix something on the server.

## Per screen or for the whole house

One container serves all your screens, and every screen has its own settings. You choose the clock, colors, albums, time per photo, night clock, brightness, orientation, sound and what is on Home on the screen itself; that device remembers it.

A screen that hasn't chosen anything yet uses what is set on the settings page (`/instellingen`). Which devices, speakers and flows there are applies to the whole house.

A screen remembers its choices per server address. If that address changes, it starts again.

## Language and region

HomeyView speaks Dutch, English, German, French and Spanish. You choose the language and the region separately under Settings, Language and region, and every screen can have its own choice.

- **Language**: all texts, including the Words clock. A new installation follows the language of the browser. An installation from before the language choice existed stays Dutch.
- **Region**: 12 or 24 hours, °C or °F, the first day of the week, and how dates and numbers look. If you choose nothing, the country of the container's time zone (`TZ`) is used.

Names of devices, rooms, moods and flows come from Homey, as does the description of the weather. They stay in the language Homey provides.

You can improve a translation in `public/talen`: the Dutch text is on the left, the translation on the right. The texts of the website work the same way, in `docs/talen.js`.

## Theme

Under Settings, Theme you choose the theme of the menu, with a preview of each. Every screen can have its own theme; the idle screen with your photos stays the same.

- **HomeyView** is the default: translucent cards over your photo. The colors are dark, light or automatic.
- **Amethyst** is always dark, with illuminated buttons and the thermostat as a dial. Lights and speakers have a bar that you slide sideways; swiping up and down over a light card works too.
- **Porcelain** is soft blue relief: whatever is on looks pressed in. Lights and volume are upright capsules. The slider with the sun and the moon switches between light and dark. If the colors are set to automatic, your choice lasts until the sun catches up with it, or until the screen reloads.
- **Appie** has large glass tiles and the menu on the left. White means on. Lights and blinds are grouped by room: tap the icon to switch something on or off, tap the name to get its large slider next to the list, and tap the circle on that slider for colors. Tap the name of a room to see only that room. The calendar shows a week with the events of one day; swipe sideways for another week, or tap the arrow for the whole month. Under Climate, the circle at the bottom right opens the thermostat modes. Below the preview you choose the background: Stone, Leaf, Wave, Arch or one of the photos on your screen. With a bright photo, the screen makes the glass darker so the text stays readable.

In every theme, you change the temperature by swiping up or down over the thermostat. In Amethyst and Porcelain you can also turn the edge.

## Brightness

A photo frame doesn't need to be as bright as a monitor. On the screen itself, under Settings, Brightness and night, you swipe to set the brightness for the daytime and the evening, and how warm the colors are. Around sunset, one level fades smoothly into the other.

A safety alarm is always shown at full brightness. A new touchscreen starts at 53% in the daytime, 23% in the evening and 24% warm; a computer with a mouse starts at full brightness.

With the modified [kiosk app](photo-frame.md#kiosk-app), this controls the backlight of the screen itself, and a light sensor chooses between daytime and evening. If it stays too dark in the daytime, swipe the Light sensor bar up. A regular browser can't reach the backlight and darkens the image instead. If black is still too bright then, also lower the brightness of the screen itself.

A browser only provides the light sensor over https, and in Chrome it has to be turned on separately. Warm colors are always a layer over the image.

## Server settings

The names and some of the values are in Dutch. Enter them exactly as shown.

| Name | Meaning | Default |
|---|---|---|
| `HOMEY_URL`, `IMMICH_URL` | Addresses on your home network. Use IP addresses, not `.local` names. You can also connect on the screen | none |
| `IMMICH_API_KEY` | Permissions: `album.read`, `asset.read`, `asset.view`. Leave this and `IMMICH_URL` out if you don't have Immich | none |
| `HOMEY_TOKEN` | Read access to zones, devices, moods, flows and location (weather and sunset); read access to users if you want to show household members; read access to energy if you want to see the electricity price; permission to control devices and to start moods and flows. If a permission for moods or flows is missing, the rest still works | none |
| `TOEGESTANE_IPS` | Allowed addresses. Stricter than the PIN: only these addresses get an answer, separated by commas. Give those devices a fixed address, and never list an address of Docker itself (such as `172.17.0.1`). Doesn't work with Docker Desktop, because that hides the address | empty: a screen gets in with the PIN |
| `BEHEER_IPS` | Admin addresses. These open the settings page without a PIN | `127.0.0.1,::1` |
| `GEGEVENS` | Data folder: what you choose on the settings page, connections (`sleutels.json`), messages (`berichten.json`), photos you add yourself (`fotos`) and the cut-outs of photos | `gegevens`, in the container `/gegevens` |
| `AGENDAS` | iCal links of calendars, separated by commas. A secret link works like a key: it stays on the server | none |
| `VIDEO_HARDWARE` | Converts camera video with `geen` (processor), `vaapi` (Intel/AMD), `nvidia` or `apple`. If that fails, the processor takes over | `geen` |
| `TZ` | Time zone for the clock and night mode, for example `Europe/Amsterdam` | that of the server; if that is UTC, that of the first screen |
| `ALBUMS` | Names of albums to start with, separated by commas. You can also choose them on the settings page | `Fotopaneel` |
| `FOTO_SECONDEN` | Seconds per photo, at least 5 | `30` |
| `NACHT_VAN`, `NACHT_TOT` | Start and end of night mode as `HH:MM`. Equal times turn it off | `23:00`, `07:00` |
| `POORT` | Port of the server | `8090` |
| `NAAM` | Name that redirects to the IP address, such as `homeyview.local`. Only for a server directly on the network, such as the Raspberry Pi image | none |

Albums, time per photo and night mode from `.env` apply until you first save on the settings page. After a change in `.env`, restart the server.
