# Geluid en berichten

[← Terug naar de README](../README.md) · [English](../guide/sound.md)

Het scherm maakt zelf geluid, of laat een speaker in huis klinken via een flow in Homey. Een flow kan ook een tekst op je schermen zetten.

## Geluid

Heeft je scherm een luidspreker, dan klinkt het zelf bij de wekker, de timer, de deurbel, een nieuwe melding (een deur die lang open staat, een batterij die bijna leeg is) en een alarm van een rook-, CO-, hitte- of watermelder. Bij een alarm is dat een sirene op volle sterkte, tot iemand de melding sluit en hooguit 10 minuten. Op dat scherm kies je bij Instellingen, Geluid hoe hard, en voor elk een eigen geluid.

Tik erop om het te horen. Behalve bij de wekker en de timer kan dat ook stil zijn. Heeft het scherm geen luidspreker, zet dat daar dan uit: de keuzes verdwijnen en het scherm blijft stil.

**Stil.** Tik in het menu op het belletje, dan maken de deurbel en meldingen op dat scherm geen geluid tot 07:00. Nog een tik en het geluid is terug. Bij Instellingen, Geluid zet je het ook elke dag stil, en kies je de tijden.

Je ziet nog wel wie er aanbelt. De wekker, de timer en een alarm klinken altijd. Speakers die via een flow in Homey klinken gaan hier niet van uit.

Niet elk scherm heeft een luidspreker. Laat dan een speaker in huis klinken, met een flow in Homey. Dat kan met elke speaker die in Homey iets kan afspelen of uitspreken; de namen van de kaarten verschillen per merk. Deze stappen staan ook op de instelpagina, bij Geluid.

**Wekker en timer** bestaan alleen op het scherm. Het scherm start daarom zelf een flow:

1. Maak in Homey een flow. Als: "Deze Flow is gestart". Dan: zet het volume van je speaker en laat hem iets afspelen.
2. Speelt hij door, zoals bij muziek? Maak dan nog zo'n flow die de speaker stopt.
3. Zet de flows aan bij Instellingen, Apparaten per kamer, Flows, bij de plek van het scherm, en sla op.
4. Tik op het scherm op de tijd voor de wekker (in Appie op de ronde klok bij Thuis), of links op het klokje voor de timer. Kies je flows bij Geluid en bij Stop of Klaar. Dat geldt per scherm.

Start de flow niet, dan probeert het scherm het elke 5 seconden opnieuw en staat dat in beeld. Is Homey of de server weg, dan is er dus geen geluid: zet voor iets belangrijks ook een andere wekker.

**Deurbel, rook, CO, hitte, water en deuren** komen al uit Homey. Maak daar een flow die het geluid geeft, los van het paneel. Dan klinkt het ook als het scherm uit staat.

- Deurbel. Als: er wordt aangebeld. Dan: laat je speaker een geluid afspelen of iets zeggen. De kaart voor het camerabeeld kan in dezelfde flow.
- Rook, CO, hitte en water. Een flow per melder. Als: het alarm van die melder gaat aan. Dan: zet het volume hoog en laat een speaker klinken. Kan hij spreken, laat hem dan zeggen wat er is en waar. Vertrouw op het geluid van de melder zelf.
- Deur of raam. Als: de sensor gaat open of staat al een tijd open. Dan: laat een speaker klinken.

## Berichten van Homey

Een flow in Homey kan een tekst op al je schermen zetten, bijvoorbeeld als de was klaar is. De stappen en de link staan bij Instellingen, Berichten:

1. Maak in Homey een flow. Kies bij Als wanneer het bericht moet komen.
2. Kies bij Dan de kaart "Maak een HTTP-verzoek" (Logica), met POST en de link uit de instellingen bij URL.
3. Typ bij Body je bericht. Tags van Homey passen er ook in. Headers mag leeg blijven.

Een bericht is hoogstens 120 tekens en staat op het rustscherm tot iemand op Gezien tikt, of tot het een dag oud is. Dan is het van alle schermen weg. 's Nachts blijft alleen de klok staan. Een scherm dat geen berichten hoort te tonen zet je uit bij Instellingen, Klok.
