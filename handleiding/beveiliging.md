# Beveiliging

[← Terug naar de README](../README.md) · [English](../guide/security.md)

Hoe HomeyView je huis en je sleutels beschermt, en wat je zelf moet doen.

- Alleen voor het thuisnetwerk. Zet de server niet open naar internet en niet achter een tunnel of proxy: HomeyView ziet dan niet meer wie er van buiten komt.
- Een nieuw scherm komt alleen binnen met de pincode, en alleen vanuit het eigen netwerk. Het krijgt dan een eigen sleutel; de server bewaart daar alleen een afdruk van. Wie op je wifi zit en de pincode kent, kan een scherm toevoegen. Bij een nieuwe installatie kiest het eerste apparaat dat de pagina opent de pincode.
- Met `TOEGESTANE_IPS` ingevuld geldt alleen die lijst.
- De sleutels blijven op de server. Zet `.env` en de map `gegevens` nooit in git.
- Een telefoon die niet is toegelaten, komt er alleen in met een lopende koppelcode, alleen vanuit het eigen netwerk en alleen bij de koppelpagina, waar ook je eigen foto's staan. Een code werkt één keer en 5 minuten; de telefoon heeft daarna 15 minuten. Na 5 foute pincodes werkt de pincode een kwartier niet, ook niet voor de instellingen.
- De deurbellink werkt alleen met de juiste sleutel en alleen vanuit het eigen netwerk. Vul je `TOEGESTANE_IPS` in en staat Homey er met een IP-adres, dan werkt hij alleen vanaf dat adres. De link kan alleen een camera tonen, niets schakelen. Staat die camera niet aangevinkt, dan is hij alleen te bekijken zolang er wordt gebeld, hooguit 2,5 minuut.
- De link voor berichten heeft een eigen sleutel en werkt op dezelfde manier. Hij kan alleen een korte tekst tonen, niets schakelen. Openen in een browser in het eigen netwerk toont de link om te kopiëren.
- Waar beweging is gaat alleen naar een scherm dat dat toont.
- De camera van een scherm staat uit tot je hem kiest en Android toestemming geeft. De app vergelijkt grove helderheden in het geheugen, bewaart en verstuurt geen beeld, en vertelt de pagina alleen hoe lang geleden er iets bewoog.
- Koppelen gaat over `http`, zonder versleuteling. Wie je netwerk kan afluisteren, kan een sleutel dan lezen.
- De server geeft alleen foto's uit de ingestelde albums en je eigen toegevoegde foto's door, en wijzigt niets in Immich.
- Het paneel bedient alleen wat op de gekozen plek staat, met een geldige waarde. Sloten, garagedeuren en alarmen bestaan niet voor het paneel. Wie een toegestaan scherm kan aanraken, kan wel elke plek kiezen.
- Maak `BEHEER_IPS` niet gelijk aan het adres van een scherm: dan kan iedereen in huis de instellingen wijzigen, en zelfs een nieuwe pincode kiezen. Op een gewoon scherm vraagt de knop Instellingen om de pincode. Die geeft alleen toegang tot de instellingen, niet tot de sleutels.

Een lek gevonden? Meld het besloten, zie [SECURITY.md](../SECURITY.md).
