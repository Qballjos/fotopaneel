#!/usr/bin/env bash
# Maakt een image voor de Raspberry Pi (3B en nieuwer) uit Raspberry Pi OS Lite, met HomeyView er al in.
# Als root, op Linux met een arm64-processor: pi/bouw.sh <container of .tar> <map voor het resultaat>
# Op een Mac: zie README, "Het image zelf bouwen".
set -euo pipefail
BEELD=$1 UIT=$(realpath "$2") HIER=$(cd "$(dirname "$0")" && pwd)
NAAM=2026-12-24-raspios-trixie-arm64-lite
BRON=https://downloads.raspberrypi.com/raspios_lite_arm64/images/raspios_lite_arm64-2026-12-24/$NAAM.img.xz
SOM=32c714792587ada27dc9fb56fce9fe6f5232705d2321635ee6866078427e8e34
LATEST=ghcr.io/qballjos/homeyview:latest

[ -f "$UIT/$NAAM.img.xz" ] || curl -fsSL -o "$UIT/$NAAM.img.xz" "$BRON"
echo "$SOM  $UIT/$NAAM.img.xz" | sha256sum -c
werk=$(mktemp -d) img=$werk/homeyview.img wortel=$werk/wortel lus=''
opruimen() {
  [ -f "$wortel/run/docker.pid" ] && kill "$(cat "$wortel/run/docker.pid")" && sleep 3
  mountpoint -q "$wortel" && umount -R "$wortel"
  [ -n "$lus" ] && losetup -d "$lus"
  lus=''
}
# Lukt loskoppelen niet, dan hangen /dev en /sys van deze computer er nog in: dan blijft de map staan.
trap 'opruimen || true; mountpoint -q "$wortel" || rm -rf --one-file-system "$werk"' EXIT
xz -dc -T0 "$UIT/$NAAM.img.xz" > "$img"

# Ruimte maken in de tweede partitie. Via een offset, want in een container bestaan losse partities niet als apparaat.
deel() { sfdisk -J "$img" | python3 -c "import json,sys; p=json.load(sys.stdin)['partitiontable']['partitions'][$1]; print(p['$2'])"; }
start=$(deel 1 start)
truncate -s +2500M "$img"
echo ', +' | sfdisk -q -N 2 "$img"
lus=$(losetup -f --show -o $((start * 512)) "$img")
e2fsck -fp "$lus"; resize2fs "$lus"
mkdir "$wortel"; mount "$lus" "$wortel"
for m in proc sys dev; do mount --rbind /$m "$wortel/$m"; mount --make-rslave "$wortel/$m"; done
mount -t tmpfs tmpfs "$wortel/run"
binnen() { DEBIAN_FRONTEND=noninteractive LC_ALL=C chroot "$wortel" "$@"; }

mv "$wortel/etc/resolv.conf" "$werk/resolv.conf"; cp -L /etc/resolv.conf "$wortel/etc/resolv.conf" # alleen tijdens het bouwen
cp -r "$HIER/bestanden/." "$wortel/"
printf '#!/bin/sh\nexit 101\n' > "$wortel/usr/sbin/policy-rc.d"; chmod +x "$wortel/usr/sbin/policy-rc.d" # niets starten tijdens het bouwen
binnen apt-get update -qq
binnen apt-get install -y -qq --no-install-recommends docker.io docker-cli docker-compose unattended-upgrades

# HomeyView er alvast in, met de Docker van de Pi zelf
chroot "$wortel" dockerd > "$werk/dockerd.log" 2>&1 &
for _ in $(seq 60); do chroot "$wortel" docker info >/dev/null 2>&1 && break; sleep 1; done
if [ -f "$BEELD" ]; then
  nieuw=$(chroot "$wortel" docker load < "$BEELD" | sed -n 's/^Loaded image: //p')
  chroot "$wortel" docker tag "$nieuw" "$LATEST"
  [ "$nieuw" = "$LATEST" ] || chroot "$wortel" docker rmi "$nieuw" >/dev/null
else
  [ "$BEELD" = "$LATEST" ] || { echo "Geef $LATEST of een .tar" >&2; exit 1; }
  chroot "$wortel" docker pull -q "$LATEST"
fi
chroot "$wortel" docker images
kill "$(cat "$wortel/run/docker.pid")"; wait || true

echo homeyview > "$wortel/etc/hostname"
sed -i 's/\braspberrypi\b/homeyview/' "$wortel/etc/hosts"
printf 'HomeyView\nOpen in een browser: http://\\4\n\n' > "$wortel/etc/issue"
binnen systemctl enable -q homeyview.service homeyview-bijwerken.timer docker.service
# Zonder keuze in Imager is er geen gebruiker, dus ook geen wachtwoord om te raden. De vraag daarom zou op een scherm blijven wachten.
binnen systemctl disable -q userconfig.service
binnen apt-get clean
rm -rf "$wortel"/var/lib/apt/lists/* "$wortel/usr/sbin/policy-rc.d"
mv -f "$werk/resolv.conf" "$wortel/etc/resolv.conf"
: > "$wortel/etc/machine-id"
opruimen

# Zo klein mogelijk maken; bij de eerste start vult Raspberry Pi OS de hele kaart.
lus=$(losetup -f --show -o $((start * 512)) "$img")
e2fsck -fp "$lus" || [ $? -eq 1 ]
resize2fs -M "$lus"
blokken=$(dumpe2fs -h "$lus" 2>/dev/null | awk -F: '/^Block count/ { print $2 + 0 }')
resize2fs "$lus" $((blokken + 51200)) # 200 MB lucht voor de eerste start
losetup -d "$lus"; lus=''
sectoren=$(((blokken + 51200) * 8))
echo ", $sectoren" | sfdisk -q -N 2 "$img"
truncate -s $(((start + sectoren) * 512)) "$img"

xz -T0 -c "$img" > "$UIT/homeyview-raspberrypi.img.xz"
# Hiermee weet Raspberry Pi Imager dat wifi en gebruiker in te vullen zijn.
python3 - "$img" "$UIT/homeyview-raspberrypi.img.xz" "$UIT/homeyview.rpi-imager-manifest" <<'P'
import datetime, hashlib, json, os, sys
img, xz, uit = sys.argv[1:]
som = lambda p: hashlib.file_digest(open(p, 'rb'), 'sha256').hexdigest()
json.dump({'os_list': [{
  'name': 'HomeyView', 'description': 'Foto\'s en Homey op een scherm in huis. Raspberry Pi 3B, 4 en 5.',
  'icon': 'https://qballjos.github.io/homeyview/beeld/icoon.svg', 'website': 'https://qballjos.github.io/homeyview/',
  'url': 'https://github.com/Qballjos/homeyview/releases/latest/download/homeyview-raspberrypi.img.xz',
  'extract_size': os.path.getsize(img), 'extract_sha256': som(img), 'image_download_size': os.path.getsize(xz), 'image_download_sha256': som(xz),
  'release_date': datetime.date.today().isoformat(), 'init_format': 'cloudinit-rpi', 'devices': ['pi3-64bit', 'pi4-64bit', 'pi5-64bit'],
}]}, open(uit, 'w'), indent=2)
P
ls -la "$UIT"
