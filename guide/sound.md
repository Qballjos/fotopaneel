# Sound and messages

[← Back to the README](../README.md) · [Nederlands](../handleiding/geluid.md)

The screen makes sound itself, or lets a speaker in your home play through a flow in Homey. A flow can also put a text on your screens.

## Sound from the screen

If your screen has a speaker, it makes a sound for:

- the alarm clock and the timer;
- the doorbell;
- a new notification, such as a door that has been open for a long time or a battery that is almost empty;
- an alarm from a smoke, CO, heat or water detector. This is a siren at full volume, until someone closes the alert and for at most 10 minutes.

On that screen, under Settings, Sound, you choose how loud it is and a sound for each. Tap a sound to hear it. Except for the alarm clock and the timer, you can also choose silence.

If the screen has no speaker, turn it off there: the choices disappear and the screen stays silent.

## Quiet

Tap the bell in the menu, and the doorbell and notifications on that screen stay silent until 07:00. Tap again and the sound is back. Under Settings, Sound you can also make it quiet every day, and choose the times.

You still see who is at the door. The alarm clock, the timer and a safety alarm always sound. Speakers that play through a flow in Homey are not affected.

## Sound from a speaker in your home

Not every screen has a speaker. In that case, let a speaker in your home play, with a flow in Homey. This works with any speaker that can play or say something through Homey; the names of the cards differ per brand. These steps are also on the settings page, under Sound.

### Alarm clock and timer

These only exist on the screen. That is why the screen starts a flow itself:

1. Create a flow in Homey. When: "This Flow is started". Then: set your speaker's volume and let it play something.
2. Does it keep playing, as with music? Then create another flow that stops the speaker.
3. Turn on the flows under Settings, Devices per room, Flows, for the place of the screen, and save.
4. On the screen, tap the time for the alarm clock (in Appie, the round clock on Home), or the small clock on the left for the timer. Choose your flows under Sound and under Stop or Done. This applies per screen.

If the flow doesn't start, the screen tries again every 5 seconds and says so. If Homey or the server is down, there is no sound: for anything important, set another alarm clock as well.

### Doorbell, smoke, CO, heat, water and doors

These already come from Homey. Create a flow there that makes the sound, separate from the panel. You then hear it even when the screen is off.

- **Doorbell.** When: someone rings the doorbell. Then: let your speaker play a sound or say something. The card for the camera image can go in the same flow.
- **Smoke, CO, heat and water.** One flow per detector. When: that detector's alarm turns on. Then: turn the volume up and let a speaker play. If it can speak, let it say what is wrong and where. Rely on the sound of the detector itself.
- **Door or window.** When: the sensor opens, or has been open for a while. Then: let a speaker play.

## Messages from Homey

A flow in Homey can put a text on all your screens, for example when the laundry is done. The steps and the link are under Settings, Messages:

1. Create a flow in Homey. Under When, choose when the message should appear.
2. Under Then, choose the card "Make an HTTP request" (Logic), with POST and the link from the settings as the URL.
3. Type your message in Body. Homey tags work there too. You can leave Headers empty.

A message has at most 120 characters. It stays on the idle screen until someone taps Got it, or until it is a day old, and then disappears from every screen. At night, only the clock remains. If a screen shouldn't show messages, turn them off there under Settings, Clock.
