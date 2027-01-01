# Put HomeyView on a Frameo photo frame: instructions for an AI assistant

You are helping someone turn a digital photo frame (Android, Frameo app) into a HomeyView screen. Follow these steps in order. Talk to the user in their own language, in plain words, and keep it short: assume they have never used a terminal.

HomeyView is a web page served by the user's own computer. This frame gets a small kiosk app that opens that page full screen.

## How to work

- **If you can run commands** on the user's computer, run them yourself. Ask the user only for what you cannot do: tapping on the frame, plugging in the cable, giving the server address.
- **If you can only chat**, give one command at a time, ask the user to paste the answer, and check it before you continue.
- Use the commands exactly as written. They are the same on Mac, Linux and Windows (use `curl.exe` in Windows PowerShell).
- After each command compare the answer with what is expected here. If it differs, stop and explain. Do not guess and do not try other commands that change the frame.
- Never flash, unlock, factory reset, or write to a partition. Nothing in these steps needs that.
- Never ask for the HomeyView PIN, Homey keys or other passwords. The user types those on the screen or phone.
- If `adb devices` shows more than one device, ask which one is the frame and add `-s <serial>` after `adb` in every command.

## Step 0: what you need

Ask the user:

1. What is the address of your HomeyView server? For example `http://192.168.1.10:8090/`. It must be an IP address, not `localhost` and not a `.local` name: this frame cannot open those.
2. Is the screen a photo frame with the Frameo app? Any other touchscreen with Chrome 106 or newer only has to open the address in its browser. Then you are done here.
3. Do you have a USB-A to USB-C **data** cable? USB-C to USB-C does not work on this frame, and the supplied cable only carries power.

Check that the server answers and has the app. Replace the address everywhere below with the user's own.

```
curl -O http://192.168.1.10:8090/homeyview.apk
```

The file must be larger than 10 kB and start with the letters `PK`. If it does not, HomeyView is not running yet: point the user to https://qballjos.github.io/homeyview/#zelf and stop. If the answer is "forbidden", the server uses `TOEGESTANE_IPS`: both this computer and the frame must be on that list.

## Step 1: turn on adb

Check whether `adb version` works. If not, install it after the user agrees:

- Mac: `brew install --cask android-platform-tools`
- Windows: `winget install Google.PlatformTools` (then open a new terminal)
- Debian, Ubuntu, Raspberry Pi OS: `sudo apt install adb`
- Otherwise: https://developer.android.com/tools/releases/platform-tools

Ask the user to do this on the frame:

1. Connect the frame to wifi.
2. Open the Frameo settings, About, Beta Program, and turn on **ADB Access**.
3. Plug in the cable and tap Allow when the frame asks about this computer.

```
adb devices
```

Expected: a number followed by `device`. `unauthorized` means the user still has to tap Allow. Nothing listed: plug the cable in again, or turn ADB Access off and on. On Linux, `no permissions` means a udev rule for USB vendor `2207` is missing.

## Step 2: check the frame

Different frames are sold under the same name.

```
adb shell getprop ro.build.display.id
```

- `SSA_Frame_20260721`: tested with HomeyView. Continue.
- `SSA_Frame_20260420`: same hardware according to Wes Bos's guide, not tested by HomeyView. Tell the user and continue if they agree.
- Anything else: **stop**. These steps may not fit. Point the user to https://github.com/wesbos/photo-frame-dashboard/blob/main/docs/devices.md

Everything below can be undone and does not change the firmware. If the user wants a full backup first, https://github.com/wesbos/photo-frame-dashboard/blob/main/docs/akimart-zn-dp1002.md describes one.

## Step 3: keep adb after a restart

Do not skip this. Without it the frame can become unreachable over USB once Frameo is off.

```
adb shell su 0 setprop persist.sys.usb.config adb
adb shell getprop persist.sys.usb.config
```

Expected from the second command: `adb`. The connection may drop for a few seconds; wait and try again.

## Step 4: install the app and open HomeyView

```
adb install -r homeyview.apk
adb shell am start -n com.wesbos.homehq/.MainActivity --es url http://192.168.1.10:8090/
```

Expected: `Success`, then `Starting: Intent`. The app remembers this address. If Android refuses because of a different signature, another version of this kiosk app is installed. Removing it erases its settings, so ask first.

**Ask the user whether HomeyView is showing on the frame. Do not continue until they say yes.** If it asks for a PIN, the user types it on the frame.

## Step 5: make HomeyView the home screen

```
adb shell am start -n com.wesbos.homehq/.MainActivity --ez home true
adb shell cmd package set-home-activity --user 0 com.wesbos.homehq/.Home
```

Expected from the second command: `Success`. If it says `Failed to set default home`, wait a few seconds and run it again.

The frame has no navigation bar. These add floating Back and Dashboard buttons, so the user can get back from the Android settings:

```
adb shell pm grant com.wesbos.homehq android.permission.WRITE_SECURE_SETTINGS
adb shell settings put secure enabled_accessibility_services com.wesbos.homehq/com.wesbos.homehq.NavigationService
adb shell settings put secure accessibility_enabled 1
```

These print nothing when they work.

## Step 6: turn off Frameo

Tell the user that Frameo and the manufacturer's two update programs are now turned off, not removed, and **ask for a yes first**.

Only do this if step 3 answered `adb`, HomeyView is showing, and step 5 answered `Success`.

```
adb shell pm disable-user --user 0 com.adups.fota
adb shell pm disable-user --user 0 android.rockchip.update.service
adb shell pm disable-user --user 0 net.frameo.frame
adb shell su 0 pm hide com.adups.fota
```

Wait 30 seconds, because Android saves this later. Then check:

```
adb shell su 0 grep net.frameo.frame /data/system/users/0/package-restrictions.xml
```

Expected: a line with `enabled="3"`. If not, wait and check again. Do not restart before it is there.

```
adb shell sync
adb reboot
```

## Step 7: check the result

After about a minute:

```
adb devices
adb shell getprop ro.build.display.id
```

Ask the user whether HomeyView came up by itself. If so, they can unplug the cable and use a normal charger. Mention that the frame updates itself from their own server from now on.

## Undo

```
adb shell pm default-state --user 0 net.frameo.frame
adb shell pm default-state --user 0 android.rockchip.update.service
adb shell su 0 pm unhide com.adups.fota
adb shell pm default-state --user 0 com.adups.fota
adb shell cmd package set-home-activity --user 0 net.frameo.frame/.ui.activities.AWaitForDeferredInitCompleted
adb reboot
```
