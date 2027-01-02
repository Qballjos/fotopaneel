# How the screen works

[← Back to the README](../README.md) · [Nederlands](../handleiding/gebruiken.md)

Everything HomeyView shows and how to control it, by topic.

## Controls

### Opening and closing the menu

Swipe sideways over a photo for the next photo. A tap opens the menu: that first tap doesn't switch anything. After 30 seconds without touch the photo returns; with a camera open, after 5 minutes.

If a timer is running, it stays on screen until it is done. If you close the menu yourself, it keeps counting down on the idle screen.

### More and less

Swiping up and down means more and less: brightness, volume, blinds and temperature (except in Eco).

### Browsing

Swipe sideways for the next menu, or in the calendar for another month.

### Place and orientation

Tap the name of the place to choose another one. In the modified kiosk app, the image rotates by itself; otherwise you choose landscape or portrait on the screen itself under Settings, This device. In portrait, people in a photo don't appear in front of the digits.

### Rooms

For a house or floor, Lights, Blinds, Climate and Buttons have a row of room buttons, as soon as there is more than one room. Below it you see what is in the chosen room. Lights, Blinds and Buttons open on All, with all rooms together.

With On/Off and Open/Close at the top right, you control the whole room, or with All every room at once; awnings don't take part in this.

Buttons brings together the moods, switches and flows. On/Off there only applies to the switches, and only once you choose a room. Note: Off turns off every selected socket in that room.

### Heading out?

"Heading out?" is in the menu below the name of the place. For the whole house, you see what is open, what is still on and what the heating is set to. Turn everything off turns off the lights and the music. Sockets and the heating stay as they are.

A sensor that reports nothing is shown as "Can't be checked", and doesn't count as closed.

## Photos and clock

### New photos

New and deleted photos in an Immich album come through within about 20 minutes.

### Landscape and portrait

Landscape photos fill the screen. With digits over your photos, a landscape screen only shows landscape photos, and a portrait screen only portrait photos that fill it; if there are none, the clock is shown on a color gradient. With the time in the corner, portrait photos are shown two by two.

Square and very wide photos are shown in full, with a blurred background. Videos are skipped.

### People in front of the digits

The server looks once per photo at who or what is in it, with a small model that runs on the server itself. This takes a few seconds and happens one photo at a time. If the subject doesn't extend below the digits, or makes a digit unreadable, the digits are placed over the photo.

### Twelve clocks

You choose a clock with a preview under Settings, Clock.

- **Four classic clocks:** Digits over your photos, Time in the corner, Digits on color and Hands.
- **Eight drawn clocks:** Floating, Sun position (the sun or moon is where it is at that time of day or night), Words, Flip clock, Calm hands, Sky (follows the weather), Homey ring and Hedgehog (walks from left to right in an hour, joins in with the weather and sleeps in the dark). The drawings are our own work and don't show photos.

At night, the red night clock remains. Another clock appears on the screen within about a minute.

### Date taken

A photo without a date taken shows the substitute date that Immich gives it.

## When idle

### Appointments, doors and batteries

When idle, the screen shows the next appointment within a day, doors and windows that have been open for 10 minutes, and batteries at 10% or lower. You can turn this off on the screen itself under Settings, Clock. All-day appointments are only in the calendar. At night, only the clock remains.

### Appliance done

A washing machine, dishwasher, dryer, oven or printer that reports its progress to Homey is shown on the idle screen, with the time remaining. When it is done, the screen says so until someone taps Got it. If an app only reports a percentage, you see that. Stopping halfway doesn't count as done.

It works with Homey's standard values and with the custom names of Home Connect, Miele, Electrolux, LG, hOn and Bambu Lab, among others. If your washing machine is only connected to a smart plug, use a [message from a flow](sound.md#messages-from-homey) instead.

You can hide a single appliance under Cameras and doors, or all of them under Settings, Clock.

### Household

Household members from Homey (home, away or asleep) are only shown on screens where you turn them on, under Settings, Clock. You choose who is shown in the settings, under Cameras and doors. Homey doesn't provide a location on the map. Their photo comes from Athom, through the server.

### Dimming when nobody is there

A screen can dim when nobody is there. This is off by default; under Settings, Brightness and night, choose after how many minutes, and what watches: motion sensors from Homey or, in the kiosk app, the screen's own camera. In the kiosk app the backlight dims, in a regular browser the image gets darker. If Homey is down, a chosen sensor is silent or the camera only sees black, the screen stays on.

The camera sees movement, not people: anyone who sits still for long counts as gone. It sees little in the dark; tap the screen then. The image stays in the app and is not saved. When you open another app, the camera turns off.

## Home and devices

### What is on Home

You choose what Home shows (lights, climate, camera, music, moods) in the settings under Start screen, as well as which camera is there. You can also choose devices per place: at most 4 cards (lights, thermostat, camera, music) and 4 buttons (moods, flows, switches). Without a choice, the screen chooses for itself.

### New devices

A new device in a place appears by itself. Cameras, flows, sockets and awnings only appear when you turn them on.

### Flows and sockets in a room

Turn on a flow, socket or awning for the room it belongs to. It then also appears for the floor and the house above it, under that room. You can remove it per place.

### Icons

Lights, blinds, switches, cameras and speakers get the icon they have in Homey. If you change it there, it changes here too.

### Color and white of a light

A light with color or shades of white has a ring at the bottom. Tap it to open brightness, white (from cool to warm) and color. With the switch at the top right, you choose between twelve swatches and a color wheel; every screen remembers its own choice. A light that was off turns on as soon as you choose a color.

### Menu colors

In the HomeyView, Porcelain and Appie themes, the menu colors are dark, light or automatic. Automatic fades over an hour around sunrise and sunset. The server calculates the times with the location from Homey; that location isn't sent to the screen.

## Climate

### Thermostat in Eco

If a Nest thermostat is in Eco, it refuses a different temperature. The screen then shows Eco and a button to turn it off.

### Humidity and CO₂

If a device measures humidity or CO₂, you see it per room under Climate, next to the thermostat. If it stays at or above 70% humidity or 1200 ppm CO₂ for 20 minutes, the idle screen says, for example: "Bathroom: time to air". That disappears below 65% and 1000 ppm.

It is a tip for fresh air, not an alarm. If a sensor is outside, turn it off in the settings, under Cameras and doors. You can turn off the tip itself per screen under Settings, Clock.

## Cameras and security

### The Security screen

Security brings your cameras together, with all doors and windows that have a contact sensor: what is open is at the top, with how long. From three cameras, there is room for one row with the totals; tap it for the full list. With more than four cameras, swipe sideways.

Motion per room is added if you turn it on on the screen itself, under Settings, Start screen. It is off by default, because visitors can then also see which room someone is in.

### One or more cameras

If you have one camera, it plays live right away under Security. With more cameras, you see a still image, refreshed every 10 seconds if Homey provides it; tap it for live video.

If you want them live side by side, turn that on on the screen itself under Settings, Start screen. At most three play at once, and an old screen can't always keep up.

### Camera on Home

The camera card on Home plays live video as long as the menu is open. Cameras with WebRTC, such as a battery-powered doorbell, only start after a tap.

### Watching at the same time

At most 3 cameras are converted at the same time. Screens watching the same camera share one stream, each for at most 10 minutes.

### Safety alarms

Cameras, doors and alarms apply to the whole house. An alarm from a smoke, CO, heat or water detector appears over the photo, but it is an extra: rely on the detector itself. A light or plug with such an alarm doesn't trigger an alert.

## Energy

### Usage and solar panels

Energy appears by itself as soon as Homey has a reachable meter for the whole house (P1) or solar panels. You see what is going from or to the grid now, and how much per day, week or month. Tap a bar for the figures.

The panel reads the meters every minute and stores them in `energie.json` in `GEGEVENS`, going back up to 30 days. So the chart starts on the day the meter is added, and hours when the server was off have no bar.

### Electricity price

If you have a dynamic electricity contract and it is set up that way under Energy in Homey, Energy also shows the price: what electricity costs now, the cheapest three hours in a row and the most expensive hour, as far ahead as the prices are known. Tomorrow's prices usually arrive during the afternoon.

You don't need a meter for this, but the API key needs read access to energy. If taxes and costs are set in Homey, they are included; otherwise it says that this is the bare price. The price for returning electricity is not shown.

## Music

### Speakers

You choose which speakers appear under Music in the settings, under Speakers. This applies to every screen; you can then remove more of them per place.

### Track length

The length of a track is only shown if the speaker reports it.

## Alarm clock, calendar and weather

### Time, date and weather

Time, date and weather are each a button: alarm clock, calendar and weather forecast (from Homey). Tapping the date or the weather also works when idle; with the clock in the corner, so does tapping the time. The calendar is read-only and refreshes every 10 minutes.

### Alarm clock

You can set as many alarms per screen as you like, each for one time or on fixed days. Tap the plus to add one. In the Appie theme, you open them by tapping the round clock on Home, or from the timer. An alarm rings for at most 10 minutes, even if the screen reloads in the meantime. With "10 more minutes" it rings again later (snooze); that is then shown on the idle screen, and you can turn it off on the alarm clock screen.

### Timer

The timer is behind the small clock on the left. You can pause it, and add minutes while it runs.

### Sound

Without a flow, the screen beeps itself. A browser only makes sound after a tap: if the screen has restarted, it asks for one.

## When something goes down

### Doorbell

With a flow in Homey, the doorbell camera appears by itself when someone rings. The explanation and the link are under Settings, Cameras and doors. The camera doesn't have to be in the menu for this. Don't want this on a screen? Turn off "Show the doorbell" there, under Settings, Start screen, Security.

### Outage

If Immich, Homey or the server goes down, the clock and night mode keep running and the last photo stays. Everything then recovers by itself.

### Notice

If the connection to Homey or the server is lost, the idle screen says so after one to just over two minutes, also at night. Alarms and the doorbell don't come through then.

### After an update

After a server update, screens reload themselves within a minute or two, as soon as nobody is using them and no timer is running.
