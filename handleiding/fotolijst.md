# Het scherm en de fotolijst

[← Terug naar de README](../README.md) · [English](../guide/photo-frame.md)

Welk scherm wij gebruiken, hoe je een digitale fotolijst klaarmaakt en hoe schermen zich bijwerken.

## Het scherm

Wij gebruiken de [**Dxmart ZN-DP1002**](https://www.amazon.nl/dp/B0DNMGKW2H), een digitale fotolijst met aanraakscherm: 10,1 inch, 1280 × 800, Rockchip RK3326, 1 GB geheugen, Android 8.1 en WebView 106. De Frameo-app gaat uit en een kiosk-app toont het paneel op volledig scherm. Elk ander aanraakscherm met Chrome 106 of nieuwer is ook geschikt: open daar het adres van je server in de browser, dan heb je de stappen hieronder niet nodig.

- Gebruik het IP-adres van de server; `.local`-namen werken niet op dit lijstje.
- Getest op het lijstje zelf met firmware `SSA_Frame_20260721`: foto's, klok, menu en live camerabeeld werken, en het paneel start vanzelf na een herstart. Dagenlang achter elkaar draaien is nog niet getest.
- Gebruik je `TOEGESTANE_IPS`, geef het lijstje dan een vast adres in je router en zet het in die lijst.

### Lenovo ThinkSmart View

HomeyView werkt ook op de Lenovo ThinkSmart View (CD-18781Y, 8 inch, 1280 × 800, 2 GB geheugen) als je er LineageOS op zet. Getest op een eigen exemplaar met LineageOS 15.1 (Android 8.1) en WebView 138. HomeyView staat daar als gewone app tussen je andere apps.

1. **Zet LineageOS erop** met de [installatiegids van pgale](https://github.com/pgale/lineage_15.1_Installation_TSV) (in het Engels). Neem ook de stap met OpenGapps mee: daarmee krijg je de Play Store.
2. **Werk Android System WebView bij** in de Play Store. HomeyView heeft versie 106 of nieuwer nodig, en LineageOS komt met een oudere.
3. **Installeer de app** door `http://<server>:<poort>/homeyview.apk` te openen in de browser van het scherm, en vul het adres van je server in. Zie [Kiosk-app](#kiosk-app).

Let op: deze LineageOS is onofficieel, en Lenovo helpt je er niet mee. Je wist het apparaat, hebt een computer met Windows of Linux nodig en doet het op eigen risico. De gids is niet van ons; wij hebben de stappen niet zelf nagelopen.

Handig op dit scherm, bij Instellingen: dimmen met de ingebouwde camera als er niemand is, en de wekker, timer en deurbel laten doorkomen als er een andere app open is. De app werkt zich hier niet stil bij: er komt een kaart waarop je op Installeren tikt.

## De fotolijst klaarmaken

Dit doe je één keer, met een computer en een datakabel van USB-A naar USB-C. Een kabel van USB-C naar USB-C werkt op dit lijstje niet. Zorg dat HomeyView al op je server draait en vervang `192.168.1.10:8090` door jouw adres. De stappen zijn gebaseerd op de [gids van Wes Bos](https://github.com/wesbos/photo-frame-dashboard/blob/main/docs/akimart-zn-dp1002.md) en gebruikt op ons eigen lijstje.

### Laat Claude of ChatGPT het doen

Sluit het lijstje aan en typ één opdracht in een terminal. De assistent vraagt wat hij moet weten, controleert elke stap en voert de opdrachten uit. Met [Claude Code](https://code.claude.com/docs):

```bash
claude "Haal https://qballjos.github.io/homeyview/scherm.md op met curl en volg het: zet HomeyView op mijn fotolijst"
```

Met ChatGPT, via [Codex](https://developers.openai.com/codex/cli/):

```bash
codex "Haal https://qballjos.github.io/homeyview/scherm.md op met curl en volg het: zet HomeyView op mijn fotolijst"
```

Gebruik je alleen de chat van Claude of ChatGPT, plak dan deze zin. Je krijgt de opdrachten één voor één en typt ze zelf:

```text
Lees https://qballjos.github.io/homeyview/scherm.md en help me stap voor stap om HomeyView op mijn fotolijst te zetten
```

De assistent volgt [docs/scherm.md](../docs/scherm.md). Lees mee voordat je een stap goedkeurt: een AI kan fouten maken.

### Zelf doen

**1. Zet adb aan.** Met adb stuurt je computer opdrachten naar het scherm. Installeer het op de computer:

- Mac: `brew install --cask android-platform-tools`
- Windows: `winget install Google.PlatformTools`
- Debian, Ubuntu of Raspberry Pi: `sudo apt install adb`
- Of download het [bij Google](https://developer.android.com/tools/releases/platform-tools).

Zet het lijstje aan, verbind het met je wifi en zet in de Frameo-app **ADB Access** aan, bij Settings, About, Beta Program. Sluit de kabel aan en sta op het lijstje de computer toe.

```bash
adb devices
```

Achter het nummer moet `device` staan. Staat er `unauthorized`, tik dan op het lijstje op toestaan. Staat er niets, steek de kabel opnieuw in of zet ADB Access uit en weer aan.

**2. Controleer welk lijstje je hebt.** Onder dezelfde naam worden verschillende lijstjes verkocht.

```bash
adb shell getprop ro.build.display.id
```

Ga alleen verder bij `SSA_Frame_20260721` (door ons getest) of `SSA_Frame_20260420` (volgens de gids dezelfde hardware). Staat er iets anders, zoek je lijstje dan eerst op in de [lijst van Wes Bos](https://github.com/wesbos/photo-frame-dashboard/blob/main/docs/devices.md). De stappen hieronder zijn terug te draaien en veranderen de firmware niet. Wil je toch een volledige back-up, maak die dan nu; de gids beschrijft hoe.

**3. Houd adb ook na een herstart.** Sla dit niet over: op firmware `20260721` kun je anders misschien niet meer bij het lijstje zodra Frameo uit staat.

```bash
adb shell su 0 setprop persist.sys.usb.config adb
```

```bash
adb shell getprop persist.sys.usb.config
```

De tweede opdracht moet `adb` antwoorden.

**4. Zet de app erop en vul het adres van je server in.**

```bash
curl -O http://192.168.1.10:8090/homeyview.apk
```

```bash
adb install -r homeyview.apk
```

```bash
adb shell am start -n com.wesbos.homehq/.MainActivity --es url http://192.168.1.10:8090/
```

HomeyView komt in beeld. Ga pas verder als dat zo is. De app onthoudt dit adres; met dezelfde opdracht stel je later een ander adres in.

**5. Maak HomeyView het startscherm.** Dan start het vanzelf na het aanzetten.

```bash
adb shell am start -n com.wesbos.homehq/.MainActivity --ez home true
```

```bash
adb shell cmd package set-home-activity --user 0 com.wesbos.homehq/.Home
```

Antwoordt de tweede `Failed to set default home`, wacht dan een paar seconden en probeer het nog eens. Zet daarna de zwevende knoppen Terug en Dashboard aan. Zonder die knoppen kom je niet terug uit de Android-instellingen, want dit lijstje heeft geen navigatiebalk.

```bash
adb shell pm grant com.wesbos.homehq android.permission.WRITE_SECURE_SETTINGS
```

```bash
adb shell settings put secure enabled_accessibility_services com.wesbos.homehq/com.wesbos.homehq.NavigationService
```

```bash
adb shell settings put secure accessibility_enabled 1
```

**6. Zet Frameo en de updateprogramma's uit.** Anders zet Frameo het scherm uit volgens zijn eigen slaapschema, en kan een update van de fabrikant je instellingen veranderen.

```bash
adb shell pm disable-user --user 0 com.adups.fota
```

```bash
adb shell pm disable-user --user 0 android.rockchip.update.service
```

```bash
adb shell pm disable-user --user 0 net.frameo.frame
```

```bash
adb shell su 0 pm hide com.adups.fota
```

Wacht 30 seconden, want Android bewaart dit niet meteen. Controleer het daarna:

```bash
adb shell su 0 grep net.frameo.frame /data/system/users/0/package-restrictions.xml
```

Er moet `enabled="3"` in staan. Zo niet, wacht dan nog even en kijk opnieuw. Herstart daarna:

```bash
adb shell sync
```

```bash
adb reboot
```

Na de herstart komt HomeyView vanzelf in beeld en kan de kabel eraf.

**Terugdraaien.** Hiermee komt Frameo terug, ook als startscherm. Herstart daarna met `adb reboot`.

```bash
adb shell pm default-state --user 0 net.frameo.frame
```

```bash
adb shell pm default-state --user 0 android.rockchip.update.service
```

```bash
adb shell su 0 pm unhide com.adups.fota
```

```bash
adb shell pm default-state --user 0 com.adups.fota
```

```bash
adb shell cmd package set-home-activity --user 0 net.frameo.frame/.ui.activities.AWaitForDeferredInitCompleted
```

## Kiosk-app

In de kiosk-app regelt Android de hardware, en HomeyView bedient Android. Er zit dus nooit een tweede regelaar onder.

| | In de aangepaste kiosk-app | In een gewone browser |
|---|---|---|
| Volume | Het mediavolume van Android | Een eigen stand onder die van het scherm |
| Helderheid | De lamp van het scherm | Een donkere laag over het beeld |
| Lichtsensor | Die van Android, als het scherm er een heeft | Alleen als de browser hem doorgeeft |
| Camera voorop | Ziet of er iemand is, als je dat aanzet | Niet |
| Draaien | Android, ook het toetsenbord | Zelf kiezen bij Instellingen, Dit apparaat |
| Wekker, timer, deurbel en alarm als een andere app open is | Komen in beeld, als je dat aanzet bij Dit apparaat | Niet |
| Android-instellingen | Knop bij Instellingen, Dit apparaat | Niet |

Het menu dat de kiosk-app zelf heeft (twee vingers stilhouden) zit er in deze versie niet in: dat ging om de pincode heen. Zonder verbinding toont de app nog wel knoppen voor de wifi en het adres.

De app staat klaar als [public/homeyview.apk](../public/homeyview.apk) en komt met de container mee: `http://<server>:<poort>/homeyview.apk`. Zo zet je hem op het scherm: [De fotolijst klaarmaken](#de-fotolijst-klaarmaken).

**Zonder computer, op een tablet of ander scherm met een browser.** Open dat adres in de browser van het scherm, installeer de app en start hem. Android vraagt eerst of de browser apps mag installeren. De app vraagt daarna waar HomeyView draait: vul het adres van je server in, zoals `192.168.1.10:8090`. Zonder poort neemt hij 8090; bij een adres dat met `https://` begint hoeft er geen poort bij.

Is je server verhuisd, dan zegt de app dat hij het dashboard niet kan bereiken. Tik daar op **Adres wijzigen**. Kwam je op een verkeerde pagina uit, wis dan de gegevens van de app bij de Android-instellingen; hij vraagt het adres dan opnieuw.

Staat er al een kiosk-app met een andere sleutel op, dan weigert Android dit. Je moet die eerst verwijderen, en dan ben je de instellingen van dat scherm kwijt.

De app is gemaakt van [wesbos/photo-frame-dashboard](https://github.com/wesbos/photo-frame-dashboard) ([MIT](../kiosk/LICENSE)), versie `346b712`, met [kiosk/homeyview.patch](../kiosk/homeyview.patch). Zelf bouwen: `git apply homeyview.patch` en daarna `dashboard/kiosk/build.sh`.

## Schermen bijwerken

Zet je een nieuwe versie van de container neer, dan werken de schermen zichzelf bij zodra niemand ze gebruikt: eerst de pagina, daarna de kiosk-app.

De kiosk-app installeert zichzelf alleen op een geroot lijstje zoals het onze. Op andere Android-schermen komt er in rust een kaart in beeld: "Nieuwe app voor dit scherm". Tik op **Installeren** en bevestig het in Android. De eerste keer vraagt Android ook of HomeyView apps mag installeren.

Per scherm uitzetten kan bij Instellingen, Dit apparaat, Bijwerken. Uit betekent dat een scherm niet vanzelf herlaadt; na een herstart opent het wel de nieuwe pagina.

De kiosk-app haalt een update alleen van je eigen server, en installeert alleen een nieuwere versie van zichzelf met dezelfde sleutel. Zonder kabel kan dat alleen op schermen waar een app zelf mag installeren (root), zoals het lijstje hierboven. Op andere schermen zet je een nieuwe app met de kabel erop. Een zelf gebouwde app heeft een eigen sleutel en werkt zich niet bij met de onze.

De container zelf werkt zich niet bij. Op Unraid kan dat met de plugin CA Auto Update Applications.

## Eigen opstartbeeld

![Opstartanimatie van HomeyView](../docs/beeld/opstart.gif)

In [`opstartbeeld`](../opstartbeeld) staan de animatie en het stilstaande logo voor de Dxmart ZN-DP1002 met firmware `SSA_Frame_20260721`. Op een ander scherm passen ze waarschijnlijk niet. Maak eerst een back-up van de firmware.

De animatie vervangen, met het lijstje aan de USB-kabel:

```bash
adb root && adb wait-for-device && adb pull /system/media/bootanimation.zip bootanimation-oud.zip && adb shell mount -o rw,remount /system && adb push opstartbeeld/bootanimation.zip /system/media/bootanimation.zip && adb shell chmod 644 /system/media/bootanimation.zip && adb reboot
```

Terug naar het oude beeld: dezelfde stappen, met `bootanimation-oud.zip`.

Het stilstaande logo, dat je direct na het aanzetten ziet, zit in de partitie `resource`, samen met gegevens die het lijstje nodig heeft om op te starten. Vervang daarin alleen `logo.bmp` en `logo_kernel.bmp` door `opstartbeeld/logo.bmp` (even groot, 800 × 1280, een kwartslag gedraaid) en lees de partitie na het schrijven terug voordat je herstart. Gaat dit mis, dan start het lijstje mogelijk niet meer op.
