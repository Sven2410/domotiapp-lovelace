# Het infoscherm in de taal van Home Assistant, en "Nu laden", versie 0.147.0

Twee antwoorden van de eigenaar op de afvinklijst van 1 december 2026.

1. **Het infoscherm stond bij een klant in het Engels**, terwijl Home Assistant daar Nederlands is. Op Automatisch
   volgden de kaarten de taal van de browser van de tablet. Gevraagd of het scherm de taal van Home Assistant moest
   volgen; hij antwoordde: "[de klant] is toch gewoon in het Nederlands?". Het scherm moet dus Nederlands zijn, en dat doet
   "de taal van Home Assistant volgen".
2. **De knop Snel op de laadpaalkaart heet nu "Nu laden"** (zijn antwoord: ja). "Snel" las als harder laden, maar de
   knop start het laden meteen.

## Hoe

- `src/taal.js` onthoudt naast de taal van de gebruiker (`hass.locale.language`) ook die van de installatie
  (`hass.config.language`). `volgInstallatie()` laat Automatisch die van de installatie volgen, zolang er een kaart is
  die hem vasthoudt.
- Dat geldt voor de hele pagina en niet per kaart. Twee kaarten die elk hun eigen taal zetten, laten elkaar bij elke
  `hass` om en om opnieuw opbouwen, want de taal staat op één plek.
- `DacCard` houdt hem vast voor een kaart met `static taalVanInstallatie = true`: het infoscherm. Dat begint al bij de
  eerste `hass`, die vóór het inhangen komt (valkuil 25), anders staat de eerste opbouw in de taal van de browser. Het
  loslaten wacht een tel, voor een kaart die Home Assistant eruit haalt en meteen terughangt.
- Een vaste keuze (Nederlands of English bij de integratie) gaat er nog steeds voor.
- Het beheer en alle andere kaarten volgen de gebruiker, zoals in `docs/taal.md` staat.
- De knop: het label van `snel` in `MODI` is "Nu laden", in het Engels "Charge now". De sleutel blijft `snel`, die is van
  de coach.

## Proeven

`tests/js/taal-installatie-en-nu-laden.test.mjs`: 6 proeven, waarvan 2 gelabeld als REGRESSIEWACHT. Tegen de code van
0.146.0 (`git archive main`) faalt het bestand op de import van `volgInstallatie`. Met een lege `volgInstallatie` erbij,
zodat elke proef apart te zien is:

```
ok 1 - REGRESSIEWACHT: zonder infoscherm volgt Automatisch de gebruiker
not ok 2 - met een infoscherm in de pagina volgt Automatisch de installatie
not ok 3 - ook als de hass pas na het vastzetten komt
not ok 4 - een andere taal van de installatie komt door, en een vaste keuze gaat voor
ok 5 - REGRESSIEWACHT: zonder taal van de installatie (een oude hass) blijft het de gebruiker
not ok 6 - de knop Snel heet Nu laden, ook in de editor; de sleutel blijft snel
```

Alles samen:
- JS: 2623 groen;
- Python: 1273 groen;
- verify, check:css, check:registratie, check:controls en check:taal: groen.

## Gemeten in de testinstance

Home Assistant staat daar op `nl`, de integratie op Taal Automatisch. De browser is Playwright met `locale: "en-GB"`.
De bundel was vers: `?v=6d8abfc283d3`, gelijk aan de sha256 op schijf.

**Het infoscherm, als het iPad-account** (`hass.locale.language` `en-GB`, `hass.config.language` `nl`):

| bundel | begin van het scherm |
|---|---|
| 0.146.0 (`45b72347c544`, even teruggezet) | "22:03 Tuesday 1 December ... Weather Forecast 4° Cloudy · 73% humidity ..." |
| 0.147.0 (`6d8abfc283d3`) | "22:03 dinsdag 1 december ... Weer Verwachting 4° Bewolkt · 73% vochtig ..." |

De zijbalk van Home Assistant blijft Engels, want dat is de browser. Het scherm is Nederlands. Er waren geen fouten op
de pagina.

**De laadpaalkaart** (view `laadpaal-knoppen`, 390 × 844, `isMobile` en `hasTouch`):

| browser | knop | breedte | scrollWidth/clientWidth knop | vak | pagina |
|---|---|---|---|---|---|
| `en-GB` | "Charge now" | 119 | 117/117 | 372/372 | 390/390 |
| `nl-NL` | "Nu laden" | 101 | 99/99 | 372/372 | 390/390 |

Een gewone kaart in een Engelse browser blijft dus Engels (REGRESSIEWACHT). Niets steekt uit.

## Samenvatting

Het infoscherm volgt op Automatisch de taal van Home Assistant zelf, niet die van de tablet. Een scherm in een
Nederlands huis is dus Nederlands, ook met een Engelse browser. De knop Snel heet "Nu laden".

## Wat niet lukte

- Niet op de tablet bij de klant zelf gezien. Dat gebeurt na de uitrol.
- Geen echte tik op de knop "Nu laden": alleen het label is veranderd, de sleutel en de handler niet.

## Aannames

- Het geldt alleen voor het infoscherm. Het beheer en de andere kaarten volgen de gebruiker, want een gebruiker met een
  Engels profiel in een Nederlands huis hoort Engels te krijgen (`docs/taal.md`).
- Ook "Charge now" in het Engels; dat is niet gevraagd, maar "Fast" past niet meer bij "Nu laden".

## git status --porcelain

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M docs/taal.md
 M src/base.js
 M src/cards/infoscherm-card.js
 M src/cards/laadpaal-card.js
 M src/cards/laadpaal-logica.js
 M src/i18n/en/coach.js
 M src/taal.js
?? docs/taal-infoscherm-en-nu-laden/
?? tests/js/taal-installatie-en-nu-laden.test.mjs
```
