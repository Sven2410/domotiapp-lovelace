# Cast: de dienst `cast_stop` (0.170.0)

## De vraag

De eigenaar, 16 december 2026, via de beheersessie: 's nachts met het licht uit moet het scherm van de Nest Hub terug naar Google. Op zijn foto van 22:51 (0.169.0, de zwarte nachtvorm) gaf het hele scherm nog licht door de achtergrondverlichting. Op de eigen klok van Google gaat die zo laag dat je het scherm niet ziet. Met een Cast-app erop lukt dat niet.

## Wat erbij is

**`domotiapp_lovelace.cast_stop`**, met als doel een `media_player` van Cast. Alleen een beheerder mag hem gebruiken.
- Draait de app van Home Assistant (A078F6B0), dan vraagt de dienst de pagina van precies die sessie te stoppen. Dat gaat via `cast_volg`, net als bij `cast_herstel` sinds 0.163.0. De pagina meldt `stand: gestopt` met `reden: nacht` en stopt zichzelf. De Hub valt terug op zijn eigen scherm.
- Daarna vergeet de dienst de controller van de Cast-integratie. Dan begint een latere `show_lovelace_view` vers, en loopt hij niet vast op `UnsupportedNamespace` (0.155.0).
- Er wordt niets gestart. Er gaat geen STOP naar de Hub en geen `media_player.turn_off`, want dat liet Cast op 11 december vastlopen.
- Draait er een andere app of geen app, dan doet de dienst niets en zegt hij dat.

**Ook nieuw:**
- `vraag_stop` stuurt de reden mee (`{"stop": sessie, "reden": "herstel" | "nacht"}`).
- `stand: gestopt` kent `reden: nacht`.
- De pagina neemt de reden over (`stopReden`): `nacht` blijft `nacht`, al het andere is `herstel`, ook van een oudere server.

**Terugzetten** gaat zoals na wegvegen: `cast_herstel` en dan de show. De app draait dan niet meer, dus `cast_herstel` vergeet alleen de controller (als dat nog niet gebeurd is), en de show start de app vers.

## Proeven

NIEUW GEDRAG. Op main vallen ze om:
- `tests/test_cast_herstel.py`:
  - `test_cast_stop_laat_de_pagina_stoppen_en_start_niets`: de vraag gaat met `nacht`, de controller wordt vergeten, er komt geen `start_app` en geen `quit_app`, en een andere app krijgt "niets te doen";
  - `test_cast_stop_geen_cast_of_geen_beheerder`;
  - `test_gestopt_met_reden_nacht`, over de echte websocket.
- `tests/js/cast-logica.test.mjs`: `de reden van een stop op verzoek`.

De proef `test_een_echte_pagina_hoort_de_vraag_via_cast_volg` verwacht nu de reden in het bericht; dat is de bedoelde wijziging.

JS 2730 groen, Python 1322 groen. Verder groen:
- `verify`;
- `check:taal`, `check:css`, `check:controls` en `check:registratie`.

## Samenvatting

`domotiapp_lovelace.cast_stop` laat de pagina op een Cast-scherm zichzelf stoppen (`gestopt`, `reden: nacht`), vergeet de controller en start niets. Een Nest Hub valt dan terug op Google. Daarna brengen `cast_herstel` en de show het dashboard terug. Versie 0.170.0.

## Wat niet lukte

- Niet in een browser gemeten: in de testinstance zit geen Cast-apparaat, en de pagina kent zijn sessie alleen in het framework van Cast. Dit is wel hetzelfde stoppad als dat van `cast_herstel`, dat sinds 0.163.0 op de Hub werkt; alleen de reden is anders. De beheersessie probeert het thuis meteen na de uitrol.

## Aannames

- Na een stop op verzoek toont de Hub zijn eigen scherm. Zo ging het na wegvegen en na `cast_herstel`.

## git status --porcelain

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/cast_herstel.py
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M custom_components/domotiapp_lovelace/services.yaml
 M custom_components/domotiapp_lovelace/strings.json
 M custom_components/domotiapp_lovelace/tikproef.py
 M custom_components/domotiapp_lovelace/translations/en.json
 M custom_components/domotiapp_lovelace/translations/nl.json
?? docs/cast-stop-nacht/
 M src/cast-logica.js
 M src/cast.js
 M tests/js/cast-logica.test.mjs
 M tests/test_cast_herstel.py
```
