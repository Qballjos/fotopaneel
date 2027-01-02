# Development and testing

[← Back to the README](../README.md) · [Nederlands](../handleiding/ontwikkelen.md)

For anyone who wants to work on HomeyView itself. The code, comments and tests are in Dutch.

## Testing

```bash
npm test
```

This also opens the panel in Chrome, if it is installed. To test the container:

```bash
docker build -t homeyview .
```

```bash
bash test/container.sh homeyview
```

## Trying it without switching anything at home

This starts the menu with a fictional home, your own photos and your weather. Then open `http://localhost:8095`.

```bash
node --env-file=.env naspelen.js
```

## The demo on the website

The demo is the real screen with a fictional home. If you change something in `public`, sync the demo; a test checks this.

```bash
node demo.mjs
```

## Building the Raspberry Pi image

1. Download the container and save it as a file in an empty folder:

   ```bash
   docker pull --platform linux/arm64 ghcr.io/qballjos/homeyview:latest
   ```

   ```bash
   docker save ghcr.io/qballjos/homeyview:latest -o <map>/homeyview.tar
   ```

2. Build the image. On Linux with an arm64 processor:

   ```bash
   sudo pi/bouw.sh <map>/homeyview.tar <map>
   ```

   On a Mac with Docker Desktop:

   ```bash
   docker run --rm --privileged -v "$PWD/pi:/pi:ro" -v <map>:/uit debian:trixie-slim bash -c 'apt-get update && apt-get install -y curl ca-certificates xz-utils fdisk e2fsprogs python3 && /pi/bouw.sh /uit/homeyview.tar /uit'
   ```

3. `pi/proef.sh` starts the result in an emulated Raspberry Pi 3B.
