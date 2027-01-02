# The screen and the photo frame

[← Back to the README](../README.md) · [Nederlands](../handleiding/fotolijst.md)

Which screen we use, how to prepare a digital photo frame, and how screens update themselves.

## The screen

We use the [**Dxmart ZN-DP1002**](https://www.amazon.nl/dp/B0DNMGKW2H), a digital photo frame with a touchscreen: 10.1 inch, 1280 × 800, Rockchip RK3326, 1 GB of memory, Android 8.1 and WebView 106. The Frameo app is turned off and a kiosk app shows the panel full screen.

Any other touchscreen with Chrome 106 or newer works too: open the address of your server in its browser, and you can skip the steps below.

- Use the IP address of the server; `.local` names don't work on this frame.
- Tested on the frame itself with firmware `SSA_Frame_20260721`: photos, clock, menu and live camera video work, and the panel starts by itself after a restart. Running for days on end has not been tested yet.
- If you use `TOEGESTANE_IPS`, give the frame a fixed address in your router and add it to that list.

### Lenovo ThinkSmart View

HomeyView also works on the Lenovo ThinkSmart View (CD-18781Y, 8 inch, 1280 × 800, 2 GB of memory) once you install LineageOS on it. Tested on our own device with LineageOS 15.1 (Android 8.1) and WebView 138. HomeyView sits there as a normal app among your other apps.

1. **Install LineageOS** with [pgale's installation guide](https://github.com/pgale/lineage_15.1_Installation_TSV). Include the OpenGapps step: it gives you the Play Store.
2. **Update Android System WebView** in the Play Store. HomeyView needs version 106 or newer, and LineageOS comes with an older one.
3. **Install the app** by opening `http://<server>:<port>/homeyview.apk` in the browser on the screen, and enter the address of your server. See [Kiosk app](#kiosk-app).

Please note: this LineageOS is unofficial, and Lenovo doesn't support it. You erase the device, need a computer with Windows or Linux, and do this at your own risk. The guide isn't ours; we haven't gone through the steps ourselves.

Useful on this screen, under Settings: dimming with the built-in camera when nobody is there, and letting the alarm clock, timer and doorbell come through while another app is open. The app doesn't update itself silently here: a card appears on which you tap Install.

## Preparing the photo frame

You do this once, with a computer and a USB-A to USB-C data cable. A USB-C to USB-C cable doesn't work on this frame. Make sure HomeyView is already running on your server, and replace `192.168.1.10:8090` with your own address.

The steps are based on [Wes Bos's guide](https://github.com/wesbos/photo-frame-dashboard/blob/main/docs/akimart-zn-dp1002.md) and were used on our own frame.

### Let Claude or ChatGPT do it

Connect the frame and type one command in a terminal. The assistant asks what it needs to know, checks every step and runs the commands. With [Claude Code](https://code.claude.com/docs):

```bash
claude "Fetch https://qballjos.github.io/homeyview/scherm.md with curl and follow it: put HomeyView on my photo frame"
```

With ChatGPT, through [Codex](https://developers.openai.com/codex/cli/):

```bash
codex "Fetch https://qballjos.github.io/homeyview/scherm.md with curl and follow it: put HomeyView on my photo frame"
```

If you only use the chat of Claude or ChatGPT, paste this sentence. You get the commands one by one and type them yourself:

```text
Read https://qballjos.github.io/homeyview/scherm.md and help me put HomeyView on my photo frame step by step
```

The assistant follows [docs/scherm.md](../docs/scherm.md). Read along before you approve a step: an AI can make mistakes.

### Do it yourself

**1. Turn on adb.** Your computer uses adb to send commands to the screen. Install it on the computer:

- Mac: `brew install --cask android-platform-tools`
- Windows: `winget install Google.PlatformTools`
- Debian, Ubuntu or Raspberry Pi: `sudo apt install adb`
- Or download it [from Google](https://developer.android.com/tools/releases/platform-tools).

Switch on the frame, connect it to your Wi-Fi and turn on **ADB Access** in the Frameo app, under Settings, About, Beta Program. Plug in the cable and allow the computer on the frame.

```bash
adb devices
```

It should say `device` after the number. If it says `unauthorized`, tap allow on the frame. If nothing is listed, plug the cable in again or turn ADB Access off and on.

**2. Check which frame you have.** Different frames are sold under the same name.

```bash
adb shell getprop ro.build.display.id
```

Only continue if it says `SSA_Frame_20260721` (tested by us) or `SSA_Frame_20260420` (the same hardware, according to the guide). If it says something else, look up your frame in [Wes Bos's list](https://github.com/wesbos/photo-frame-dashboard/blob/main/docs/devices.md) first.

The steps below can be undone and don't change the firmware. If you still want a full backup, make it now; the guide describes how.

**3. Keep adb after a restart.** Don't skip this: on firmware `20260721` you may otherwise lose access to the frame once Frameo is off.

```bash
adb shell su 0 setprop persist.sys.usb.config adb
```

```bash
adb shell getprop persist.sys.usb.config
```

The second command should answer `adb`.

**4. Install the app and enter the address of your server.**

```bash
curl -O http://192.168.1.10:8090/homeyview.apk
```

```bash
adb install -r homeyview.apk
```

```bash
adb shell am start -n com.wesbos.homehq/.MainActivity --es url http://192.168.1.10:8090/
```

HomeyView appears. Don't continue until it does. The app remembers this address; use the same command later to set a different one.

**5. Make HomeyView the home screen.** It then starts by itself when the frame is switched on.

```bash
adb shell am start -n com.wesbos.homehq/.MainActivity --ez home true
```

```bash
adb shell cmd package set-home-activity --user 0 com.wesbos.homehq/.Home
```

If the second command answers `Failed to set default home`, wait a few seconds and try again. Then turn on the floating Back and Dashboard buttons. Without them you can't get back out of the Android settings, because this frame has no navigation bar.

```bash
adb shell pm grant com.wesbos.homehq android.permission.WRITE_SECURE_SETTINGS
```

```bash
adb shell settings put secure enabled_accessibility_services com.wesbos.homehq/com.wesbos.homehq.NavigationService
```

```bash
adb shell settings put secure accessibility_enabled 1
```

**6. Turn off Frameo and the update programs.** Otherwise Frameo turns the screen off on its own sleep schedule, and an update from the manufacturer could change your settings.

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

Wait 30 seconds, because Android doesn't save this right away. Then check it:

```bash
adb shell su 0 grep net.frameo.frame /data/system/users/0/package-restrictions.xml
```

It should contain `enabled="3"`. If not, wait a little longer and check again. Then restart:

```bash
adb shell sync
```

```bash
adb reboot
```

After the restart, HomeyView appears by itself and you can unplug the cable.

**Undoing it.** This brings Frameo back, also as the home screen. Restart afterwards with `adb reboot`.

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

## Kiosk app

In the kiosk app, Android controls the hardware and HomeyView controls Android. So there is never a second control underneath.

| | In the modified kiosk app | In a regular browser |
|---|---|---|
| Volume | Android's media volume | Its own level, below that of the screen |
| Brightness | The screen's backlight | A dark layer over the image |
| Light sensor | Android's, if the screen has one | Only if the browser provides it |
| Front camera | Sees whether someone is there, if you turn that on | Not available |
| Rotation | Android, including the keyboard | Choose it yourself under Settings, This device |
| Alarm clock, timer, doorbell and alarm while another app is open | Come up, if you turn that on under This device | Not available |
| Android settings | Button under Settings, This device | Not available |

The kiosk app's own menu (holding two fingers still) is not in this version, because it bypassed the PIN. Without a connection, the app still shows buttons for the Wi-Fi and the address.

The app is available as [public/homeyview.apk](../public/homeyview.apk) and comes with the container: `http://<server>:<port>/homeyview.apk`. How to put it on the screen: [Preparing the photo frame](#preparing-the-photo-frame).

**Without a computer, on a tablet or another screen with a browser.** Open that address in the browser on the screen, install the app and start it. Android first asks whether the browser may install apps. The app then asks where HomeyView runs: enter the address of your server, such as `192.168.1.10:8090`. Without a port it uses 8090; an address that starts with `https://` doesn't need one.

If your server has moved, the app says it can't reach the dashboard. Tap **Change address** there. If you ended up on a wrong page, clear the app's data in the Android settings; it then asks for the address again.

If a kiosk app with a different key is already installed, Android refuses this one. You have to remove the old app first, and you then lose the settings of that screen.

The app is made from [wesbos/photo-frame-dashboard](https://github.com/wesbos/photo-frame-dashboard) ([MIT](../kiosk/LICENSE)), version `346b712`, with [kiosk/homeyview.patch](../kiosk/homeyview.patch). To build it yourself: `git apply homeyview.patch` and then `dashboard/kiosk/build.sh`.

## Updating screens

When you install a new version of the container, the screens update themselves as soon as nobody is using them: first the page, then the kiosk app.

The kiosk app only installs itself on a rooted frame like ours. Other Android screens show a card while at rest: "New app for this screen". Tap **Install** and confirm it in Android. The first time, Android also asks whether HomeyView may install apps.

You can turn this off per screen under Settings, This device, Updates. Off means that a screen doesn't reload by itself; after a restart it does open the new page.

The kiosk app only gets updates from your own server, and only installs a newer version of itself with the same key. Without a cable, this only works on screens where an app is allowed to install software itself (root), such as the frame above. On other screens, you install a new app with the cable. An app you built yourself has its own key and doesn't update to ours.

The container doesn't update itself. On Unraid, the CA Auto Update Applications plugin can do that.

## Custom boot image

![HomeyView boot animation](../docs/beeld/opstart.gif)

[`opstartbeeld`](../opstartbeeld) contains the animation and the still logo for the Dxmart ZN-DP1002 with firmware `SSA_Frame_20260721`. They probably don't fit any other screen. Back up the firmware first.

To replace the animation, with the frame connected by USB cable:

```bash
adb root && adb wait-for-device && adb pull /system/media/bootanimation.zip bootanimation-oud.zip && adb shell mount -o rw,remount /system && adb push opstartbeeld/bootanimation.zip /system/media/bootanimation.zip && adb shell chmod 644 /system/media/bootanimation.zip && adb reboot
```

To go back to the old one: the same steps, with `bootanimation-oud.zip`.

The still logo, which you see right after switching on, is in the `resource` partition, together with data the frame needs to start. Replace only `logo.bmp` and `logo_kernel.bmp` in it with `opstartbeeld/logo.bmp` (same size, 800 × 1280, rotated a quarter turn), and read the partition back after writing, before you restart. If this goes wrong, the frame may no longer start.
