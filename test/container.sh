#!/usr/bin/env bash
# Probeert een gebouwd beeld: bash test/container.sh <beeld>
set -euo pipefail
beeld=$1 naam=homeyview-proef-$$ poort=18090
trap 'docker rm -fv $naam >/dev/null 2>&1 || true' EXIT
start() { docker rm -fv $naam >/dev/null 2>&1 || true; docker run -d --name $naam -p 127.0.0.1:$poort:8090 -e TZ=Asia/Tokyo -e BEHEER_IPS=192.0.2.2 -e TOEGESTANE_IPS="$1" --health-interval=2s "$beeld" >/dev/null; }
code() { curl -s -o /dev/null -w '%{http_code}' --retry 30 --retry-delay 1 --retry-all-errors "http://127.0.0.1:$poort/api/status"; }
is() { [ "$2" = "$3" ] && echo "goed  $1" || { echo "FOUT  $1: $2 in plaats van $3"; docker logs $naam; exit 1; }; }

start 192.0.2.1
is 'adres buiten de lijst krijgt niets' "$(code)" 403
# Verkeer vanaf deze computer zelf komt binnen als de brug van Docker. Zet dat adres thuis nooit op de lijst.
start "$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.Gateway}}{{end}}' $naam)"
is 'adres op de lijst krijgt antwoord' "$(code)" 200
is 'tijdzone' "$(curl -s "http://127.0.0.1:$poort/api/status" | grep -o Asia/Tokyo)" Asia/Tokyo
for _ in $(seq 20); do [ "$(docker inspect -f '{{.State.Health.Status}}' $naam)" = healthy ] && break; sleep 1; done
is 'gezond, ook als de container niet op de lijst staat' "$(docker inspect -f '{{.State.Health.Status}}' $naam)" healthy
is 'draait niet als root' "$(docker exec $naam id -u)" 99
is 'geen sleutels of gegevens in het beeld' "$(docker exec $naam sh -c 'ls -A /app /gegevens | grep -E "^\.env|^gegevens$|sleutels|naspelen|^\.git" || true')" ''
los=$(docker exec -i $naam node <<'JS'
  import { execFileSync } from 'node:child_process'
  import { readdirSync } from 'node:fs'
  import { maakLosser } from '/app/los.js'
  const foto = execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=s=640x400', '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'mjpeg', '-'])
  await maakLosser({ map: '/gegevens/los', haalFoto: async () => foto })({ id: 'proef', breedte: 640, hoogte: 400 })
  console.log(readdirSync('/gegevens/los').join())
JS
)
is 'losmaken, ffmpeg en opslaan' "$los" proef.png
beeldtest=$(docker exec -i $naam node <<'JS'
  import { execFileSync } from 'node:child_process'
  import { HARDWARE } from '/app/video.js'
  const uit = execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=s=1920x1080:d=1', ...HARDWARE.geen.na, '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', '-'], { maxBuffer: 1e8 })
  const kan = execFileSync('ffmpeg', ['-hide_banner', '-encoders']) + '' + execFileSync('ffmpeg', ['-hide_banner', '-filters'])
  console.log(uit.length > 1000 && ['h264_vaapi', 'scale_vaapi', 'h264_nvenc'].every(x => kan.includes(x)))
JS
)
is 'camerabeeld omzetten' "$beeldtest" true
# Zo start iemand hem met compose.yaml: geen enkele instelling. De eerste pincode opent het, en de tijdzone komt van dat scherm.
docker rm -fv $naam >/dev/null; docker run -d --name $naam -p 127.0.0.1:$poort:8090 --health-interval=2s "$beeld" >/dev/null
is 'zonder instellingen: eerst de pincode' "$(code)" 403
koek=$(mktemp)
is 'pincode kiezen' "$(curl -s -c "$koek" -H "origin: http://127.0.0.1:$poort" -H 'content-type: application/json' -d '{"pin":"1234","tijdzone":"Asia/Tokyo"}' "http://127.0.0.1:$poort/api/begin")" '{"klaar":true}'
is 'daarna binnen, in de tijdzone van het scherm' "$(curl -s -b "$koek" "http://127.0.0.1:$poort/api/status" | grep -o Asia/Tokyo)" Asia/Tokyo
is 'nieuwe pincode vanaf de opdrachtregel' "$(docker exec $naam node pincode.js 5678)" 'De nieuwe pincode werkt na opnieuw starten.'
is 'stopt netjes' "$(docker stop -t 8 $naam >/dev/null; docker inspect -f '{{.State.ExitCode}}' $naam)" 143
