# Afval: een eigen tijd per persoon, versie 0.146.0

Gevraagd op 27 november 2026. Na de garagedeur (0.145.0) zei de eigenaar: "ik wil dat elke melding zo ingesteld kan
worden". Per soort is voorgelegd wat er per persoon kan. Hij koos alleen **afval: eigen tijden**. Op zijn keuze blijven
voor het hele huis: de accugrens en de wachttijd voor laden klaar van de auto, de wachttijd van de camera, en het negeren
van de garagedeur.

## Wat er nu kan

In de pop-up van een persoon staan onder afval, na Wanneer en Welke bakken, twee rijtjes:

| rijtje | tijden |
|---|---|
| **Avond ervoor om** | 18:00, 19:00, 19:30, 20:00, 21:00, 22:00 |
| **Ochtend zelf om** | 06:00, 06:30, 07:00, 07:30, 08:00 |

De tijd van de kaart (en een eigen tijd die er niet in staat) komt erbij. Een rijtje staat er alleen voor een moment dat
hij krijgt. De regel onder afval noemt zijn eigen tijd: "De avond ervoor om 21:00 en de ochtend zelf om 06:30".

De tijden in de editor zijn de **standaard**. Wie niets kiest, krijgt hetzelfde als voor deze uitgave. Kiest iemand de
tijd van de kaart, dan gaat zijn keuze weg uit de opslag, zodat hij de kaart blijft volgen.

"Staat buiten" blijft één ding voor het huis. Tikt iemand dat de avond ervoor, dan komt de ochtendmelding bij niemand,
ook niet bij wie een latere ochtend koos.

## Hoe

- **Opslag.** In `keuzes` staan `tijd_morgen` en `tijd_vandaag`, elk een lijst van één waarde. `meldingen/keuze` neemt
  ze aan. `afval.tijd_voor` geeft de tijd van een persoon: zijn keuze als die deugt, anders de kaart.
- **Klok.** De klok van elke minuut vraagt per melding en per moment wie het nu is (`_wie_nu`), en stuurt alleen naar
  hen (`async_verstuur(..., personen=...)`).
- **Al verstuurd.** "Vandaag al verstuurd" geldt nu per persoon (`verstuurd_per` in de opslag, en in de stand naar de
  kaart). Een herstart in dezelfde minuut stuurt niets dubbel. Wie om 21:00 aan de beurt is, krijgt hem ook als het huis
  om 19:30 al ging. Wie hem om 19:30 kreeg en daarna 21:00 kiest, krijgt er geen tweede.
- **Een opslag van daarvoor** heeft nog geen `verstuurd_per`. Dan geldt wat het huis kreeg. Een uitgave op de avond zelf
  geeft dus geen tweede melding voor wie daarna een latere tijd kiest.
- **Kaart.** `afvalTijdKeuzes`, `afvalTijd` en `nieuweAfvalTijd` in `meldingen-logica.js` doen dezelfde controle als de
  server. De rijtjes gebruiken de `enkel`-groep van 0.145.0.

## Proeven

**NIEUW GEDRAG**:
- 9 Python-tests in `tests/meldingen/test_afval_tijden.py`, waarvan 1 gelabelde REGRESSIEWACHT;
- 5 JS-tests in `tests/js/meldingen-afval-tijden.test.mjs`, met 1 regressiewachtregel.

Ze lopen tegen de code van 0.145.0 (`git archive main`):

```
8 failed, 1 passed in 1.04s      (de ene is de REGRESSIEWACHT "een latere tijd na de eigen melding is niets")
# pass 0
# fail 5
```

Eén proef slaagde eerst ook op de oude code, maar toevallig: daar kreeg ook Anna haar melding om 19:30. Er staat nu bij
dat om 19:30 alleen Bram hem krijgt, en dan faalt hij op de oude code.

Alles samen:
- JS: 2617 groen;
- Python: 1273 groen;
- verify, check:css, check:registratie, check:controls en check:taal: groen.

## Gemeten in de testinstance

**In de pop-up.** Gemeten op 390 × 844, met `isMobile` en `hasTouch`, in donker en licht. Het gaat om de view
`afvalagenda`, de meldingenkaart met de agenda als bron, en de verse bundel (`6c99af7df1b2`, gelijk aan schijf).
- Echte tikken op 21:00 en 06:30 (`click:true`). De server stuurde
  `{"person.dev":{"tijd_morgen":["21:00"],"tijd_vandaag":["06:30"]}}`, en de regel werd "De avond ervoor om 21:00 en de
  ochtend zelf om 06:30".
- Terug op 19:30 en 07:30 (de kaart) gaf `{"person.dev":{}}`.
- Alle keuzes zijn 34 px hoog, niets steekt uit (vak 356/356, pagina 390/390), en er waren geen fouten.

**Een echte melding op de klok.** In de proefagenda kwam een ophaling Papier voor morgen. dev kreeg als eigen tijd voor de
avond ervoor twee minuten later (10:10). De melding (een melding in Home Assistant, de proeftelefoon van dev) kwam op:

```
2026-11-29T09:10:00.337490+00:00 Morgen Papier | Morgen wordt Papier opgehaald. Zet de container vanavond aan de straat.
verstuurd_per {'morgen': {'person.dev': '2026-11-29'}}
```

09:10 UTC is 10:10 in Amsterdam: op de eigen tijd, niet op 19:30 van de kaart. De proefafspraak en de keuze zijn daarna
weggehaald.

De opslag overleeft een herstart: dat zit in de proef `test_de_keuze_en_wat_verstuurd_is_overleven_een_herstart`. Met
dezelfde opslag (`keuzes`) is dat in 0.145.0 ook met een echte `pm2 restart` nagemeten.

## Samenvatting

Ieder kiest in zijn pop-up een eigen tijd voor de afvalmelding van de avond ervoor en van de ochtend zelf. De editor is de
standaard, "Staat buiten" blijft van het huis, en "al verstuurd" geldt per persoon. Gemeten op 390 breed, en een echte
melding kwam op de minuut van de eigen tijd.

## Wat niet lukte

- **Geen echte telefoon.** De testinstance stuurt naar een melding in Home Assistant zelf. Dat is dezelfde titel en tekst
  die een telefoon krijgt (zie CLAUDE.md, *De meldingenkaart*).
- **Een herstart van precies de minuut van een eigen tijd** is niet echt nagespeeld, alleen in de proef (dezelfde minuut
  twee keer).

## Aannames

- Vaste rijtjes met tijden in plaats van een vrij tijdveld: op een telefoon is tikken sneller dan typen, net als bij de
  garagedeur. Wie een tijd buiten het rijtje wil, krijgt die via de editor als standaard.
- Een rijtje met een tijd staat er alleen voor een moment dat iemand ook krijgt.

## git status --porcelain

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M custom_components/domotiapp_lovelace/meldingen/afval.py
 M custom_components/domotiapp_lovelace/meldingen/motor.py
 M custom_components/domotiapp_lovelace/meldingen/store.py
 M custom_components/domotiapp_lovelace/meldingen/websocket.py
 M src/cards/meldingen-card.js
 M src/cards/meldingen-logica.js
 M src/i18n/en/meldingen.js
?? docs/afval-tijden-per-persoon/
?? tests/js/meldingen-afval-tijden.test.mjs
?? tests/meldingen/test_afval_tijden.py
```
