# Security

[← Back to the README](../README.md) · [Nederlands](../handleiding/beveiliging.md)

How HomeyView protects your home and your keys, and what you need to do yourself.

## Your network

- For your home network only. Don't expose the server to the internet, and don't put it behind a tunnel or proxy: HomeyView can then no longer tell who comes from outside.
- If `TOEGESTANE_IPS` is filled in, only the addresses on that list get in.
- A screen's camera stays off until you choose it and Android gives permission. The app compares coarse brightness values in memory, saves and sends no image, and only tells the page how long ago something moved.
- Connecting uses `http`, without encryption. Anyone who can eavesdrop on your network can read a key at that moment.

## Who gets in

- A new screen only gets in with the PIN, and only from your own network. It then gets its own key; the server only stores a hash of it. Anyone who is on your Wi-Fi and knows the PIN can add a screen. On a new installation, the first device to open the page chooses the PIN.
- A phone that hasn't been admitted only gets in with an active connection code, only from your own network, and only to the connection page, which also shows your own photos. A code works once and for 5 minutes; after that the phone has 15 minutes.
- After 5 wrong PINs, the PIN stops working for fifteen minutes, also for the settings.
- Don't make `BEHEER_IPS` the same as the address of a screen: anyone in the house could then change the settings, and even choose a new PIN. On a regular screen, the Settings button asks for the PIN. That only gives access to the settings, not to the keys.

## What HomeyView can do

- The panel only controls what belongs to the chosen place, with a valid value. Locks, garage doors and alarm systems don't exist for the panel. Anyone who can touch an admitted screen can choose any place, though.
- The server only passes on photos from the chosen albums and photos you added yourself, and changes nothing in Immich.
- Where there is motion is only sent to a screen that shows it.

## Keys and links

- The keys stay on the server. Never put `.env` or the `gegevens` folder in git.
- The doorbell link only works with the right key and only from your own network. If you fill in `TOEGESTANE_IPS` and Homey is listed there with an IP address, it only works from that address. The link can only show a camera; it can't switch anything. If you didn't select that camera, it can only be viewed while someone is ringing, for 2.5 minutes at most.
- The link for messages has its own key and works the same way. It can only show a short text; it can't switch anything. Opening it in a browser on your own network shows the link so you can copy it.

Found a vulnerability? Report it privately, see [SECURITY.md](../SECURITY.md).
