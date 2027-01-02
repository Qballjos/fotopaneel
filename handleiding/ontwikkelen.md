# Ontwikkelen en testen

[← Terug naar de README](../README.md) · [English](../guide/development.md)

Voor wie aan HomeyView zelf wil werken.

## Testen

```bash
npm test
```

Dit opent het paneel ook in Chrome, als die er is. De container test je zo:

```bash
docker build -t homeyview .
```

```bash
bash test/container.sh homeyview
```

## Uitproberen zonder iets in huis te schakelen

Dit start het menu met een verzonnen huis, je eigen foto's en het weer. Open daarna `http://localhost:8095`.

```bash
node --env-file=.env naspelen.js
```

## De demo op de site

De demo is het echte scherm met een verzonnen huis. Verander je iets in `public`, zet hem dan gelijk; een test bewaakt dat.

```bash
node demo.mjs
```

## Het image voor de Raspberry Pi bouwen

1. Haal de container op en bewaar hem als bestand in een lege map:

   ```bash
   docker pull --platform linux/arm64 ghcr.io/qballjos/homeyview:latest
   ```

   ```bash
   docker save ghcr.io/qballjos/homeyview:latest -o <map>/homeyview.tar
   ```

2. Bouw het image. Op Linux met een arm64-processor:

   ```bash
   sudo pi/bouw.sh <map>/homeyview.tar <map>
   ```

   Op een Mac met Docker Desktop:

   ```bash
   docker run --rm --privileged -v "$PWD/pi:/pi:ro" -v <map>:/uit debian:trixie-slim bash -c 'apt-get update && apt-get install -y curl ca-certificates xz-utils fdisk e2fsprogs python3 && /pi/bouw.sh /uit/homeyview.tar /uit'
   ```

3. `pi/proef.sh` start het resultaat in een nagebootste Raspberry Pi 3B.
