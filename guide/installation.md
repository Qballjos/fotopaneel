# Installing and updating

[← Back to the README](../README.md) · [Nederlands](../handleiding/installeren.md)

The standard installation with Docker Compose is in the [README](../README.md#installation). This page covers the other methods and maintenance.

## Good to know

- Give the computer a fixed IP address in your router. If it changes, every screen has to open the new address and enter the PIN again.
- If port 8090 is already in use, put `"8091:8090"` in `compose.yaml`, for example, and open port 8091.
- The time zone comes from the first screen. If you want a different one, set `TZ` in `compose.yaml`, see [Settings](settings.md#server-settings).
- Your choices, connections and own photos are stored in `/gegevens` and are kept when you update. Back it up and don't share the folder: it contains keys. If you use your own folder instead of the volume, make user `99` and group `100` its owner.
- If you have an Intel or AMD graphics chip on Linux, it can take over work from the processor for camera video. Add this to `homeyview`:

  ```yaml
      devices:
        - /dev/dri:/dev/dri
      environment:
        VIDEO_HARDWARE: vaapi
  ```

## Updating

In the folder with `compose.yaml`:

```bash
docker compose pull
```

```bash
docker compose up -d
```

## Forgotten PIN

This sets a new PIN, here `1234`. Every screen then has to enter it once. This is also how you lock out a lost screen.

```bash
docker compose exec homeyview node pincode.js 1234
```

```bash
docker compose restart
```

## Raspberry Pi: flash and switch on

For the Raspberry Pi 3B, 3B+, 4 and 5 there is an image with everything already in it. You need an SD card of 8 GB or more.

1. Install [Raspberry Pi Imager](https://www.raspberrypi.com/software/) 2 or newer.
2. Download [`homeyview.rpi-imager-manifest`](https://github.com/Qballjos/homeyview/releases/latest/download/homeyview.rpi-imager-manifest) and open it. Imager downloads the image itself.
3. Choose your Raspberry Pi, HomeyView and the SD card. In the customization step, enter `homeyview` as the name, and your Wi-Fi details if you don't use a network cable.
4. Put the card in the Pi and switch it on. After a few minutes, open `http://homeyview.local` on your computer or phone and follow the steps.

`homeyview.local` redirects to the IP address of the Pi. On an older screen, enter that IP address instead, because Android has only supported `.local` names since version 12. If you connect a display to the Pi, the address is shown there too.

- There is no default password. If you want to be able to log in, choose a user in Imager and turn on SSH.
- Every night, the Pi checks for a new HomeyView and also installs security updates. To turn this off: `sudo systemctl disable --now homeyview-bijwerken.timer`.
- Forgotten PIN: log in and follow [Forgotten PIN](#forgotten-pin) in the folder `/opt/homeyview`, with `sudo` before the commands.
- A 3B has 1 GB of memory. Photos and controls work well together, but converting camera video is heavy for it. If you often watch cameras, choose a Pi 4 or 5.

## Other methods

Without Compose, this command does the same:

```bash
docker run -d --name homeyview --restart unless-stopped -p 8090:8090 -v homeyview:/gegevens ghcr.io/qballjos/homeyview:latest
```

There is a template for Unraid. Download it in the terminal, choose **Docker**, **Add Container** and, under **Template**, `homeyview`, and then **Apply**:

```bash
wget -O /boot/config/plugins/dockerMan/templates-user/my-homeyview.xml https://raw.githubusercontent.com/Qballjos/homeyview/main/unraid/homeyview.xml
```

GitHub Actions builds and tests the container with every code change, for Intel and AMD (`amd64`) and for Raspberry Pi and Apple (`arm64`), and makes it [publicly available](https://github.com/Qballjos/homeyview/pkgs/container/homeyview).

## Running without Docker

This also works on a Raspberry Pi. You need Node 22 or newer, and `ffmpeg` for cameras that don't offer WebRTC and for separating people from the background in photos.

1. Copy `.env.voorbeeld` to `.env`. You don't have to fill in anything: you connect Homey and Immich on the screen.
2. Install and start:

   ```bash
   npm ci
   ```

   ```bash
   npm start
   ```

3. Open `http://<IP address of this computer>:8090` and follow the steps on the screen.
4. To start it automatically on a Raspberry Pi or other Linux computer, put this in `/etc/systemd/system/homeyview.service`, with your own user and folder:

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

Forgotten PIN: `node --env-file=.env pincode.js 1234`, and then restart.
