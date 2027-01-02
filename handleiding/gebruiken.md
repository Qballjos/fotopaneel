# Zo werkt het scherm

[← Terug naar de README](../README.md) · [English](../guide/using.md)

Alles wat HomeyView laat zien en hoe je het bedient, per onderwerp.

## Bedienen

### Menu openen en sluiten

Veeg opzij over een foto voor de volgende foto. Een tik opent het menu: die eerste tik schakelt niets. Na 30 seconden zonder aanraking komt de foto terug; bij een camera na 5 minuten.

Loopt er een timer, dan blijft die in beeld tot hij klaar is. Sluit je het menu zelf, dan telt hij door op het rustscherm.

### Meer en minder

Omhoog en omlaag vegen is meer en minder: helderheid, volume, zonwering en temperatuur (behalve in Eco).

### Bladeren

Veeg opzij voor het volgende menu, of in de agenda voor een andere maand.

### Plek en stand van het scherm

Tik op de naam van de plek om een andere plek te kiezen. In de aangepaste kiosk-app draait het beeld vanzelf mee; anders kies je liggend of staand op het scherm zelf bij Instellingen, Dit apparaat. Staand komen personen op een foto niet vóór de cijfers.

### Kamers

Op een huis of verdieping hebben Lampen, Zonwering, Klimaat en Knoppen een rij kamerknoppen, zodra er meer dan één kamer is. Daaronder staat wat er in de gekozen kamer is. Lampen, zonwering en knoppen openen op Alles, met alle kamers samen.

Met Aan/Uit en Open/Dicht rechtsboven bedien je de hele kamer, of bij Alles elke kamer tegelijk; zonneschermen doen daar niet aan mee. Bij Knoppen staan de moods, schakelaars en flows bij elkaar. Aan/Uit geldt daar alleen voor de schakelaars, en pas als je een kamer kiest. Let op: Uit zet elk aangevinkt stopcontact in die kamer uit.

### Ga je weg?

"Ga je weg?" staat in het menu onder de naam van de plek. Je ziet van het hele huis wat open staat, wat nog aan is en hoe warm de verwarming staat. Alles uit zet lampen en muziek uit.

Stopcontacten en de verwarming blijven zoals ze zijn. Een sensor die niets doorgeeft staat er als "Niet na te gaan", en telt niet als dicht.

## Foto's en klok

### Nieuwe foto's

Nieuwe en verwijderde foto's in een album van Immich komen binnen ongeveer 20 minuten door.

### Liggend en staand

Liggende foto's vullen het scherm. Met cijfers op je foto's toont een liggend scherm alleen liggende foto's en een staand scherm alleen staande die het vullen; zijn die er niet, dan staat de klok op een kleurverloop. Met de tijd in de hoek staan staande foto's er twee aan twee naast elkaar.

Vierkante en heel brede foto's staan er in hun geheel op, met een vervaagde achtergrond. Filmpjes worden overgeslagen.

### Personen vóór de cijfers

De server zoekt per foto één keer wie of wat erop staat, met een klein model dat op de server zelf draait. Dat duurt een paar seconden en gebeurt één foto tegelijk. Loopt het onderwerp niet door tot onder de cijfers, of maakt het een cijfer onleesbaar, dan staan de cijfers over de foto heen.

### Twaalf klokken

Er zijn twaalf klokken, te kiezen met een voorbeeld bij Instellingen, Klok. Vier klassieke: cijfers op je foto's, tijd in de hoek, cijfers op kleur en wijzers. En acht getekende: Zwevend, Zonnestand (de zon of maan staat waar hij in de dag of nacht is), Woorden, Klapcijfers, Kalme wijzers, Lucht (volgt het weer), Homey-ring en Egel (loopt in een uur van links naar rechts, doet mee met het weer en slaapt in het donker). De tekeningen zijn eigen werk en tonen geen foto's. 's Nachts blijft de rode nachtklok.

### Klok wisselen

Een andere klok komt binnen ongeveer een minuut op het scherm.

### Opnamedatum

Een foto zonder opnamedatum toont de vervangende datum die Immich eraan geeft.

## In rust op het scherm

### Afspraken, deuren en batterijen

In rust toont het scherm de eerstvolgende afspraak binnen een dag, deuren en ramen die 10 minuten openstaan en batterijen tot 10%. Uitzetten kan per scherm: op het scherm zelf bij Instellingen, Klok. Afspraken van een hele dag staan alleen in de agenda. 's Nachts blijft alleen de klok staan.

### Apparaat klaar

Een wasmachine, vaatwasser, droger, oven of printer die zijn voortgang aan Homey doorgeeft, staat in rust op het scherm: "Vaatwasser: nog 25 min". Is hij klaar, dan staat dat er tot iemand op Gezien tikt. Het werkt met de vaste standen van Homey en met de eigen namen van onder meer Home Connect, Miele, Electrolux, LG, hOn en Bambu Lab.

Geeft een app alleen een percentage door, dan zie je dat. Halverwege gestopt telt niet als klaar. Eén apparaat verbergen kan bij Camera's en deuren, alles tegelijk bij Instellingen, Klok. Hangt je wasmachine alleen aan een slimme stekker, gebruik dan een bericht uit een flow.

### Huisgenoten

Huisgenoten uit Homey (thuis, weg of slaapt) staan alleen op schermen waar je ze aanzet, bij Instellingen, Klok. Wie er te zien is kies je in de instellingen, bij Camera's en deuren. Homey geeft geen plek op de kaart. Hun foto komt van Athom, via de server.

### Dimmen als er niemand is

Een scherm kan dimmen als er niemand is. Dat staat standaard uit; kies bij Instellingen, Helderheid en nacht na hoeveel minuten, en wat er kijkt: bewegingssensoren uit Homey, of in de kiosk-app de camera van het scherm zelf. In de kiosk-app gaat de lamp van het scherm omlaag, in een gewone browser wordt het beeld donkerder. Is Homey weg, zwijgt een gekozen sensor of ziet de camera alleen zwart, dan blijft het scherm aan.

De camera ziet beweging, geen personen: wie lang stilzit, telt als weg. In het donker ziet hij weinig; tik dan op het scherm. Het beeld blijft in de app en wordt niet bewaard. Open je een andere app, dan gaat de camera uit.

## Thuis en apparaten

### Wat er op Thuis staat

Wat er op Thuis te zien is (lampen, klimaat, camera, muziek, moods) kies je in de instellingen bij Startscherm, net als welke camera daar staat. Per plek kun je ook zelf apparaten kiezen: hoogstens 4 kaarten (lampen, thermostaat, camera, muziek) en 4 knoppen (moods, flows, schakelaars). Zonder keuze kiest het scherm zelf.

### Nieuwe apparaten

Een nieuw apparaat van een plek verschijnt vanzelf. Camera's, flows, stopcontacten en zonneschermen pas als je ze aanzet.

### Flows en stopcontacten bij een kamer

Zet een flow, stopcontact of zonnescherm aan bij de kamer waar het hoort. Het staat dan ook op de verdieping en het huis erboven, onder die kamer. Weghalen kan per plek.

### Iconen

Lampen, zonwering, schakelaars, camera's en speakers krijgen het icoon dat ze in Homey hebben. Verander je het daar, dan verandert het hier mee.

### Kleur en wit van een lamp

Een lamp met kleur of wittinten heeft onderin een ring. Een tik daarop opent helderheid, wit (van koel naar warm) en kleur. Met de schakelaar rechtsboven kies je tussen twaalf stalen en een kleurwiel; elk scherm onthoudt zijn eigen keuze. Een lamp die uit was, gaat aan zodra je een kleur kiest.

### Kleuren van het menu

Kleuren van het menu in de thema's HomeyView, Porselein en Appie: donker, licht of automatisch. Automatisch glijdt rond zonsopkomst en zonsondergang in een uur over. De tijden rekent de server uit met de locatie uit Homey; die locatie gaat niet naar het scherm.

## Klimaat

### Thermostaat op Eco

Staat een Nest-thermostaat op Eco, dan weigert hij een andere temperatuur. Het scherm toont dan Eco en een knop om dat uit te zetten.

### Vocht en CO₂

Meet een apparaat vocht of CO₂, dan staat dat per kamer bij Klimaat, naast de thermostaat. Blijft het 20 minuten op 70% vocht of 1200 ppm CO₂ of hoger, dan staat in rust: "Badkamer: tijd om te luchten". Dat verdwijnt onder 65% en 1000 ppm.

Het is een tip voor frisse lucht, geen alarm. Hangt een sensor buiten, zet hem dan uit in de instellingen, bij Camera's en deuren. De tip zelf uitzetten kan per scherm bij Instellingen, Klok.

## Camera's en beveiliging

### Het scherm Beveiliging

Bij Beveiliging staan je camera's bij elkaar, met alle deuren en ramen met een contactsensor: wat open staat bovenaan, met sinds wanneer. Vanaf drie camera's is er plek voor één rij met de aantallen; een tik daarop geeft de hele lijst. Bij meer dan vier camera's veeg je opzij.

Beweging per kamer komt erbij als je dat op het scherm zelf aanzet, bij Instellingen, Startscherm. Het staat standaard uit, want bezoek ziet dan ook in welke kamer iemand loopt.

### Eén of meer camera's

Heb je één camera, dan speelt hij bij Beveiliging meteen live. Van meer camera's zie je een los beeld, elke 10 seconden ververst als Homey dat geeft; een tik geeft live beeld. Wil je ze naast elkaar live, zet dat dan op het scherm zelf aan bij Instellingen, Startscherm. Dat zijn er hoogstens drie, en een oud scherm kan dat niet altijd bijhouden.

### Camera op Thuis

De camerakaart op Thuis speelt live beeld zolang het menu open is. Camera's met WebRTC, zoals een deurbel op batterij, starten pas na een tik.

### Tegelijk kijken

Hoogstens 3 camera's worden tegelijk omgezet. Schermen die dezelfde camera bekijken delen één beeld, elk ten hoogste 10 minuten.

### Alarmen

Camera's, deuren en alarmen gelden voor het hele huis. Een alarm van een rook-, CO-, hitte- of watermelder komt over de foto heen, maar is een extraatje: vertrouw op de melder zelf. Een lamp of stekker met zo'n alarm meldt niets.

## Energie

### Verbruik en zonnepanelen

Energie verschijnt vanzelf zodra Homey een bereikbare meter van het hele huis (P1) of zonnepanelen heeft. Je ziet wat er nu van of naar het net gaat, en per dag, week of maand hoeveel. Tik op een staaf voor de cijfers.

Het paneel leest elke minuut de tellers en bewaart ze in `energie.json` in `GEGEVENS`, tot 30 dagen terug. De grafiek begint dus op de dag dat de meter erbij komt, en uren waarin de server uit stond hebben geen staaf.

### Stroomprijs

Heb je een dynamisch stroomcontract en staat dat zo ingesteld bij Energie in Homey, dan zie je bij Energie ook de prijs: wat stroom nu kost, de goedkoopste drie uur achter elkaar en het duurste uur, tot zover de prijzen bekend zijn. Die van morgen komen meestal in de loop van de middag. Een meter is er niet voor nodig, wel leesrecht op energie voor de API-sleutel.

Staan belasting en kosten in Homey, dan zijn ze meegerekend; anders staat erbij dat het de kale prijs is. De prijs van terugleveren staat er niet.

## Muziek

### Speakers

Welke speakers bij Muziek staan kies je in de instellingen bij Speakers. Dat geldt voor elk scherm; per plek kun je er daarna nog meer weghalen.

### Speelduur

De speelduur van een nummer staat er alleen als de speaker die doorgeeft.

## Wekker, agenda en weer

### Tijd, datum en weer

Tijd, datum en weer zijn elk een knop: wekker, agenda en weersvoorspelling (van Homey). Een tik op de datum of het weer werkt ook in rust; bij de klok in de hoek ook een tik op de tijd. De agenda leest alleen, en ververst elke 10 minuten.

### Wekker

Zoveel wekkers per scherm als je wilt, elk eenmalig of op vaste dagen. Met de plus maak je er een bij. In het thema Appie open je ze met een tik op de ronde klok bij Thuis, of via de timer. Een wekker gaat hoogstens 10 minuten, ook als het scherm intussen herlaadt. Met "Nog 10 minuten" gaat hij later weer af (snooze); dat staat dan op het rustscherm en is op het wekkerscherm uit te zetten.

### Timer

De timer zit links onder het kleine klokje. Je kunt hem op pauze zetten en er tijdens het lopen minuten bij doen.

### Geluid

Zonder flow piept het scherm zelf. Een browser geeft pas geluid na een tik: is het scherm opnieuw opgestart, dan vraagt het daar zelf om.

## Als er iets wegvalt

### Deurbel

Met een flow in Homey komt de camera van de deurbel vanzelf in beeld als er wordt gebeld. De uitleg en de link staan bij Instellingen, Camera's en deuren. De camera hoeft daarvoor niet in het menu te staan. Wil je dit op een scherm niet? Zet daar "Deurbel in beeld" uit bij Instellingen, Startscherm, Beveiliging.

### Storing

Valt Immich, Homey of de server weg, dan lopen klok en nachtstand door en blijft de laatste foto staan. Daarna herstelt alles vanzelf.

### Melding

Is de verbinding met Homey of de server weg, dan staat dat na één tot ruim twee minuten op het rustscherm, ook 's nachts. Alarmen en de deurbel komen dan niet door.

### Na een update

Na een update van de server laden schermen zich binnen een minuut of twee zelf opnieuw, zodra niemand ze gebruikt en er geen timer loopt.
