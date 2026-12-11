# 0.158.0: een screensaver met een grote klok, en Zoeken op de Nest Hub

## De vraag

**De screensaver.** De eigenaar, via de beheersessie. Op 11 december 2026: "door lovelace een eigen screen saver laten maken",
"lovelace moet dan een grote klok tonen". Op 12 december 2026: "maak de screensaver met grote klok nu ook". Het is voor de
Nest Hub in de slaapkamer (1024 × 600, Home Assistant Cast). De beheersessie gaf de wensen:
- een grote klok op de tijd van Home Assistant, met de datum en eventueel het weer;
- donker en rustig;
- één tik sluit hem, en die tik gaat niet door naar de kaart eronder;
- `wacht`, `weer` en een nacht (een venster of een entiteit) waarin hij dimmer is;
- of hij alleen op Cast werkt of overal;
- de klok meteen goed als de pagina weer zichtbaar wordt, want de Hub bevriest een verborgen pagina;
- tegen inbranden af en toe een paar pixels verschuiven.

**Zoeken op de Hub.** De eigenaar, via de beheersessie: *"als ik zoeken doe in de mediakaart en dan kruisje klik kan ik niet
meer scrollen"*. Een herlading van het dashboard hielp.

## Wat er gebouwd is

### De screensaver

`custom:domotiapp-screensaver-card`, met het rekenwerk in `src/cards/screensaver-logica.js`.

```yaml
type: custom:domotiapp-screensaver-card
wacht: 60                  # seconden zonder aanraking (10 tot 3600)
weer: weather.thuis        # optioneel
nacht_van: "22:00"         # optioneel, ook over middernacht
nacht_tot: "07:00"
nacht_entiteit: input_boolean.slaapstand   # optioneel; aan is nacht, en die gaat voor het venster
helderheid: 80             # procent overdag
nacht_helderheid: 35       # procent 's nachts
alleen_cast: false         # true: alleen op een Cast-scherm
```

- **Op het dashboard onzichtbaar.** Net als de navigatiebalk haalt de kaart zijn vak uit het raster. De helpers daarvoor
  staan nu gedeeld in `src/voorouders.js`. In de bewerkmodus en in de editor staat hij als één regel, met "Na 60 seconden
  zonder aanraking" en een knop **Nu tonen**; daar slaat hij niet aan.
- **De laag:**
  - hangt aan `document.body`, over alles heen;
  - de grond is `--dac-bg`, vrijwel zwart;
  - de klok in de tijd van Home Assistant (`wandklok.js`), zonder voorloopnul ("7:05"), met de datum en het weer (icoon,
    temperatuur en de toestand in de taal van Home Assistant);
  - de helderheid is de doorzichtigheid van wat erop staat; 's nachts dimmer.
- **Eén tik sluit hem.** De laag vangt `pointerdown` en `touchstart` en blijft daarna nog een halve seconde onzichtbaar
  liggen. Zo vangt hij ook de `touchend`, de `mouseup` en de `click` van dezelfde tik.
- **Wat als bezig zijn telt:** aanraken, vegen, scrollen, een toets of het muiswiel. Wordt de pagina weer zichtbaar, dan telt
  dat als net begonnen. In een verborgen pagina komt hij niet.
- **Tekenen:** elke minuut opnieuw, en meteen bij `visibilitychange` naar zichtbaar.
- **Tegen inbranden:** elke minuut een andere plek in een rondgang van negen, tot 14 pixels opzij.
- **Eén laag per pagina,** ook met de kaart op meer views.
- **Een editor** met de velden hierboven. "Achtergrond weglaten" staat er met opzet niet in: de kaart staat niet in beeld.

### Zoeken op de Hub

In de testinstance was het niet na te spelen. Met dezelfde maat, aanraking en de user agent van de Hub scrolde de pagina na
Zoeken en het kruisje gewoon (347 → 732 → 335 → 0), en de scrollslot was netjes los. Het verschil zit dus in de ontvanger op
de Hub. Wat opviel: bij het openen krijgt het zoekveld focus, en dat roept op een toestel met aanraking een toetsenbord op.

- **Op een Cast-scherm krijgt het zoekveld geen focus meer** bij het openen. Elders blijft het zoals het was.
- **Bij het sluiten gaat de focus uit het scherm**, overal.
- **Op een Cast-scherm meldt de bundel een tel na het sluiten** hoe het scrollen erbij staat, als event `domotiapp_proef` met
  `soort: na_sluiten`. Daarin staan de stijl van de body, of er een slot op zit, waar de pagina staat, de hoogtes van venster
  en visual viewport, de focus en de overflow. Werkt scrollen dan nog steeds niet, dan staat in dat event waar het vastzit.

## Bewijs

### Proeven

`tests/js/screensaver-logica.test.mjs`, 10 proeven, **NIEUW GEDRAG**:
- het wachten en zijn grenzen;
- de nacht over middernacht, met de tijdkiezer van Home Assistant (seconden erbij), en met een entiteit die voorgaat;
- de helderheid;
- de klok en de datum in het Nederlands en het Engels;
- de rondgang tegen inbranden en de volgende minuut.

Tegen `main` faalt het bestand: `ERR_MODULE_NOT_FOUND`.

| Wat | Uitslag |
|---|---|
| JS | 2694 groen (de bewaker op `--mdc-icon-size` ving eerst een icoon zonder die maat) |
| Python | 1301 groen |
| `verify`, `check:css`, `check:taal`, `check:controls`, `check:registratie` | OK |

### In de testinstance

View `screensaver` op `kaart-test`: de screensaver (`wacht: 10`, `weer`, `nacht_entiteit`), een tile van een lamp, de
mediakaart en de modemkaart. Ingelogd als Receptie (geen beheerder), met echte tikken en vegen. **Verse code:** de pagina
laadde de bundel van schijf (`?v=533cb4f3c97d`; daarna is alleen nog de icoonmaat en de hoogte van de bewerkregel
veranderd).

**Zoals op de Hub** (1024 × 600, aanraking, user agent `CrKey/1.56`):

| Stap | Uitkomst |
|---|---|
| op het dashboard | de kaart 0 × 0; de tile staat bovenaan (y 80), zonder gat |
| 6 s niets doen | geen laag |
| 12 s niets doen | de laag, 1024 × 600, klok "0:42" (de tijd van Home Assistant, Europe/Amsterdam), 276 px; "zaterdag 12 december"; "3°C · Gedeeltelijk bewolkt"; helderheid 0,8 |
| een tik midden op de tile eronder | de laag is weg; **geen venster van de lamp, de lamp bleef uit**; het venster zag alleen de `touchend` op de laag, de `click` kwam er niet door |
| 16 s lang elke 4 s een veeg | geen laag |
| daarna 12 s niets | de laag weer, 14 px verschoven |
| `nacht_entiteit` aan | helderheid 0,35 |
| verborgen en weer zichtbaar, met de klok eerst op "--" gezet | meteen weer "0:43" |
| pagina | 1024/1024, geen paginafouten |

**Op 390 breed** (`isMobile`): de laag is 390 × 844, de klok 117 px (van x 96 tot 294), en de pagina 390/390. Een tik sluit
hem zonder door te gaan.

**De bewerkregel en de editor**, in een eigen laag op 390 breed:
- de kaart in een voorbeeld (`*-preview`) is één regel van 358 × 56, zonder dat er iets uitsteekt;
- hij slaat daar niet aan, ook niet na 11 s;
- een echte tik op Nu tonen (`isTrusted: true`) toont de laag, en een tik sluit hem;
- de editor heeft 8 velden met hun Nederlandse namen, en de pagina is 390/390.

In die losse opstelling gaven de tijdkiezers van Home Assistant fouten over `time_format` en `localize`. De editor van de
meldingenkaart, die al uitgebracht is en dezelfde tijdkiezer heeft, geeft op dezelfde manier dezelfde fouten. Ze horen bij de
opstelling, waar die kiezers hun `hass` te laat krijgen.

**Zoeken** (de mediakaart, `layout: groot`, met zoeken, speakers, radio en slaaptimer):

| | Focus na openen | Na het kruisje | `na_sluiten` |
|---|---|---|---|
| user agent van de Hub | het scherm, niet het veld | body zonder stijl, geen slot; scrollen 347 → 732 → 335 → 0 | binnen: `slot: false`, `body_stijl: ""`, `focus: body`, viewport 600 |
| gewone browser | het zoekveld, zoals altijd | scrollen 347 → 743 → 344 → 0 | geen (alleen op Cast) |

Schermafdrukken hiernaast: `hub-klok.png`, `telefoon-klok.png` en `editor.png`.

## Samenvatting

0.158.0 brengt de screensaver:
- na een tijd zonder aanraking een grote, rustige klok op de tijd van Home Assistant, met de datum en het weer;
- 's nachts dimmer, op een venster of een entiteit;
- één tik sluit hem, zonder dat die tik iets op het dashboard doet.

Op het dashboard is hij onzichtbaar, en hij werkt op de Nest Hub en elk ander scherm.

Daarnaast krijgt het zoekveld van de mediakaart op een Cast-scherm geen focus meer, en meldt de Hub na het sluiten hoe het
scrollen erbij staat. Of dat het scrollen op de Hub oplost, is daar te meten; in de testinstance was de fout niet na te spelen.

## Wat niet lukte

- **Op de Hub zelf** is niets gemeten: de screensaver niet, en het scrollen na Zoeken niet. Of de focus de oorzaak was, zegt
  pas de Hub. Is hij het niet, dan wijst het event `na_sluiten` aan waar het wel zit.
- **In de dialoog van Home Assistant** is de editor niet geopend. Hij is gemeten in een eigen laag, zoals bij eerdere kaarten.

## Aannames

- **Het wachten:** standaard 60 seconden. De wandtablet gebruikt 30 seconden, maar daar ging het niet om.
- **Helderheid:** 80% overdag en 35% 's nachts. Het scherm zelf dimt de Hub met zijn eigen lichtsensor.
- **Geen voorloopnul op het uur:** dat leest op afstand rustiger.

## `git status --porcelain`

Vóór de laatste commit. Het zoekscherm, `cast.js` en `voorouders.js` staan in eerdere commits op deze tak.

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M src/i18n/en.js
 M src/index.js
?? docs/screensaver/
?? src/cards/screensaver-card.js
?? src/cards/screensaver-logica.js
?? src/i18n/en/screensaver.js
?? tests/js/screensaver-logica.test.mjs
```
