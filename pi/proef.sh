#!/usr/bin/env bash
# Start het image twee keer in een nagebootste Raspberry Pi 3B en kijkt of HomeyView antwoordt: pi/proef.sh <image.img.xz>
# Nodig: qemu-system-aarch64, mtools, xz, sfdisk. Het netwerk van de Pi zelf wordt niet getest: dat bootst QEMU niet bruikbaar na.
set -euo pipefail
werk=$(mktemp -d)
LOG=${LOG:-$werk/log}
trap 'kill $(jobs -p) 2>/dev/null || true; rm -rf "$werk"' EXIT
fout() { echo "FOUT  $1"; tail -60 "$LOG.$keer"; exit 1; }
xz -dc -T0 "$1" > "$werk/kaart.img"
truncate -s 8G "$werk/kaart.img" # alsof hij op een kaart van 8 GB staat
begin=$(($(sfdisk -d "$werk/kaart.img" | sed -n 's/.*start= *\([0-9]*\).*/\1/p' | head -1) * 512))

# De Pi vraagt het zelf en zet het antwoord op zijn seriële uitgang.
cat > "$werk/user-data" <<'P'
#cloud-config
bootcmd:
  - [sh, -c, '(until a=$(curl -sf -m 20 http://127.0.0.1/api/begin); do sleep 3; done; echo "PROEF $a $(curl -s -m 20 -o /dev/null -w "%{redirect_url}" -H "host: homeyview.local" http://127.0.0.1/) EIND" > /dev/console) &']
P
mcopy -n -o -i "$werk/kaart.img@@$begin" "$werk/user-data" ::user-data

aan() {
  # De firmware van een Pi leest de kernel van de eerste partitie; QEMU wil die los hebben.
  for f in kernel8.img initramfs8 bcm2710-rpi-3-b.dtb cmdline.txt; do mcopy -n -o -i "$werk/kaart.img@@$begin" "::$f" "$werk/$f"; done
  # Zonder waakhond: QEMU herstart meteen zodra die aangaat, een echte Pi telt dan pas af.
  # Zonder fstrim: QEMU schrijft de lege ruimte dan blok voor blok vol, een echte kaart wist die zelf.
  qemu-system-aarch64 -M raspi3b -kernel "$werk/kernel8.img" -initrd "$werk/initramfs8" -dtb "$werk/bcm2710-rpi-3-b.dtb" \
    -append "$(sed 's/console=[^ ]*//g; s/\bquiet\b//' "$werk/cmdline.txt" | tr -d '\n') console=ttyAMA1,115200 console=ttyAMA0,115200 dwc_otg.fiq_fsm_enable=0 initcall_blacklist=bcm2835_wdt_driver_init systemd.mask=fstrim.service systemd.default_timeout_start_sec=900" \
    -drive "file=$werk/kaart.img,format=raw,if=sd" -display none -serial "file:$LOG.$keer" -no-reboot &
  pi=$!
}

# De eerste start vergroot de schijf en geeft hem een eigen nummer, de tweede moet daarmee overweg kunnen.
for keer in 1 2; do
  aan
  begonnen=$SECONDS
  until antwoord=$(grep -ao 'PROEF {.*EIND' "$LOG.$keer" 2>/dev/null); do
    kill -0 $pi 2>/dev/null || fout "start $keer: de Pi is gestopt"
    [ $((SECONDS - begonnen)) -lt $((${MINUTEN:-20} * 60)) ] || fout "start $keer: geen antwoord"
    sleep 3
  done
  [ "$antwoord" = 'PROEF {"pin":false,"mag":true,"binnen":true} http://127.0.0.1/ EIND' ] || fout "start $keer: onverwacht: $antwoord"
  echo "goed  start $keer: HomeyView antwoordt en homeyview.local wijst door, na $((SECONDS - begonnen)) seconden (nagebootst)"
  sleep 40 # alles laten wegschrijven, en dan de stekker eruit
  kill $pi; wait $pi || true
done
