# 0.152.0: een foto van de router op de modemkaart

## De vraag

De eigenaar leverde via de beheersessie een foto van zijn UniFi Dream Machine Pro, met zijn ja op het fotorecht
(6 december 2026). Hij komt als standaardfoto bij de router, net als bij het modem.

De eerste foto die binnenkwam was van een **UDM Pro Max**: twee schijfvakken, en "UDM Pro Max" op het schermpje. Die staat er
bewust niet in. Bij de eigenaar staat een UDM Pro, en van de Pro Max is geen modelcode uit een dump bekend. De tweede foto is
de gewone UDM Pro: één schijfvak, acht poorten, één losse RJ45 en twee SFP+.

## Wat er gebouwd is

- **De foto zelf:** `afbeeldingen/routers/unifi-dream-machine-pro.webp`.
  - Uit de AVIF van de eigenaar (828 × 559, met een doorzichtige achtergrond: de hoeken hebben alfa 0).
  - Bijgesneden en verkleind tot 396 × 267, 14 kB. Het pad staat in `VASTE_WEBP`.
- **De koppeling:** `ROUTERS` en `routerAfbeelding` in `router-logica.js`.
  - Alleen op de codes uit de dump: `UDM-PRO` (model_id) en `UDMPRO` (model).
  - Een ander model, ook een UDM Pro Max, krijgt geen foto.
- **Router onder het modem:** de foto (64 × 42) staat in de kopregel van het routerdeel, op de plek van het wifi-icoon.
- **Alleen de router:** de foto staat in de kop van de kaart, in een liggend vak van 88 × 64. Een eigen afbeelding (`image`)
  gaat voor.
- **Een smalle kaart** (onder 280 px) krijgt een kleinere foto (56 × 40), en voor het modem 48 × 60. Anders bleef er naast de
  foto alleen "Ge…" over van "Geen contact".
- **"Online sinds"** staat in de kopregel van de router nu op een eigen regel. Achter de stand brak het af over twee regels.

## Bewijs

### Proeven

Twee nieuwe proeven in `tests/js/router-logica.test.mjs` (**NIEUW GEDRAG**). Tegen `main` falen ze:

```
not ok 3 - de foto
# pass 12
# fail 2
```

| Wat | Uitslag |
|---|---|
| JS | 2666 groen |
| Python | 1290 groen (de nieuwe foto in `VASTE_WEBP`) |
| `verify`, `check:registratie`, `check:css`, `check:controls`, `check:taal` | OK |

### In de testinstance, op 390 breed met tikken

Dezelfde opstelling als bij 0.151.0 (`docs/router-op-de-modemkaart/`), met de nagebootste UDM Pro uit de dump
(model UDMPRO, model_id UDM-PRO). Donker en licht.

**Verse code:** de bundel op schijf begint met `e7ed455c215d`, en de pagina laadde `?v=e7ed455c215d`.

| Kaart | Foto | Vak (links, boven, rechts, onder) |
|---|---|---|
| modem en router | in de routerkop, geladen (396 breed) | 21, 679, 85, 721 |
| alleen router | in de kop, `foto liggend`, geladen | 21, 1153, 109, 1217 |
| alleen router, halve breedte | in de kop, kleiner | 21, 1623, 77, 1663 |

- **Hoogtes:** 952, 440 en 632; met Diagnose open 1208. Alles valt op het raster.
- **Breedte:** kaart en pagina zijn steeds `scrollWidth` gelijk aan `clientWidth` (372/372, 181/181, 390/390).
- **Tikken:** alle vijf met `isTrusted: true`. Annuleren gaf 0 drukken op de herstartknop, Herstarten precies één.
- **Paginafouten:** geen.

**Schermafdrukken** staan hiernaast:
- `router-donker.png` en `router-licht.png` (het routerdeel);
- `alleen-router-smal-donker.png` (de kop op een halve breedte).

## Samenvatting

0.152.0 zet de foto van de UDM Pro op de modemkaart. Hij staat in de kopregel van het routerdeel, of in de kop als alleen de
router getoond wordt. De foto komt alleen bij de modelcodes uit de echte dump. De foto van de UDM Pro Max staat er bewust niet
in. Gemeten op 390 breed in licht en donker; een smalle kaart krijgt een kleinere foto.

## Wat niet lukte

- **Niet gezien bij de eigenaar.** De beheersessie kijkt na de uitrol na of de foto verschijnt.
- **Geen foto voor andere gateways.** Er is alleen een foto en een dump van de UDM Pro.

## Aannames

- **De codes:** UDM-PRO en UDMPRO zijn de enige van de UDM Pro. Allebei staan ze in de dump.
- **Geen merkkeuze voor de router in de editor:** de router heeft alleen Automatisch. Een eigen afbeelding geldt alleen als
  de router de hele kaart is.

## `git status --porcelain`

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M src/cards/modem-card.js
 M src/cards/router-logica.js
 M src/i18n/en/modem.js
 M tests/js/router-logica.test.mjs
 M tests/test_afbeeldingen.py
?? custom_components/domotiapp_lovelace/afbeeldingen/routers/
?? docs/routerfoto/
```
