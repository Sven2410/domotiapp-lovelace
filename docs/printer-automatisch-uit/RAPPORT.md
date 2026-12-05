# 0.149.0: de 3D-printerkaart krijgt een knop Automatisch uit

## De vraag

De eigenaar, 5 december 2026, via de beheersessie: *"ik wil op de 3d printer kaart ook een knop hebben om de
automatisering uit te schakelen als ik de printer aan zet nu en hij print niet gaat hij automatisch uit [...] Dus
misschien moet lovelace extra functieknoppen toevoegen naast de powerknop bijvoorbeeld?"*

Bij hem zet een automatisering de printer uit als hij een paar minuten weinig verbruikt. Zet hij de printer aan om
iets anders te doen dan printen, dan gaat hij dus vanzelf weer uit. Beheer heeft er een helper bij gemaakt die de
automatisering leest. Staat de helper aan, dan gaat de printer vanzelf uit. Staat hij uit, dan blijft de printer aan.
Gaat de stekker uit, dan zet de automatisering de helper vanzelf weer aan.

## Wat er gebouwd is

- **Een nieuwe optie `auto_off`** op `custom:domotiapp-printer-card`: een `input_boolean` of `switch`. In de editor heet
  hij "Automatisch uit", direct onder de aan/uit-schakelaar.
- **Een knop links naast de aan/uit-knop**, even groot (40 bij 34). Een tik zet de helper om, zonder vraag, want er
  gaat niets verloren.
  - Helper aan: een klokje in de rustige kleur van een knop die uit staat. Dit is de gewone stand.
  - Helper uit: een hand in oranje (`--dac-warn`), en achter de stand staat "blijft aan". Zo zie je dat de printer
    niet vanzelf uitgaat.
  - Helper niet bereikbaar: de knop half doorzichtig, en een tik doet niets.
- "blijft aan" staat er alleen als de printer ook echt aan staat. Een printer die uit staat blijft niet aan. Heeft de
  kaart geen aan/uit-schakelaar, dan staat het er wel, want de kaart weet dan niet beter.
- De kaart weet niets van de automatisering zelf. Die is van Home Assistant en van beheer.

Het rekenwerk staat in `autoUit` en `toonBlijftAan` in `src/cards/printer-logica.js`.

Er is bewust geen algemene lijst `buttons` gekomen. Eén knop met een eigen betekenis kan laten zien wat afwijkt (oranje
en "blijft aan"). Een algemene schakelknop weet niet welke stand de gewone is.

## Bewijs

### Proeven

`tests/js/printer-automatisch-uit.test.mjs`, 2 proeven, **NIEUW GEDRAG**. Tegen de code van 0.148.0
(`git archive main`):

```
not ok 1 - de stand van de helper
  name: 'TypeError'
not ok 2 - 'blijft aan' alleen als de helper uit staat en de printer aan
  name: 'TypeError'
# pass 0
# fail 2
```

Op deze tak:

| Wat | Uitslag |
|---|---|
| JS | 2631 groen |
| Python | 1286 groen |
| `verify`, `check:registratie`, `check:css`, `check:controls`, `check:taal` | OK |

### In de testinstance, op 390 breed met tikken

Gemeten met Playwright: 390 bij 844, `isMobile` en `hasTouch`, in het donkere en het lichte standaardthema.

- **Testopstelling:** view `printer` op `kaart-test` met twee kaarten.
  - De eerste heeft stekker en helper.
  - De tweede heeft alleen de helper.
  - De helpers zijn `input_boolean.test_printer_stekker` en `input_boolean.test_printer_automatisch_uit`.
- **Verse code:** de bundel op schijf begint met `1a7adffa952c`, en de pagina laadde `?v=1a7adffa952c`.

| Stap | Thema | Stand van de knop | Helper | Statusregel | Kleur van de knop |
|---|---|---|---|---|---|
| begin | donker | auto | on | Klaar voor gebruik | rgba(232, 228, 222, 0.38) |
| na tik 1 | donker | blijft_aan | off | Klaar voor gebruik · blijft aan | rgb(250, 178, 25) |
| na tik 2 | donker | auto | on | Klaar voor gebruik | rgba(232, 228, 222, 0.38) |
| begin | licht | auto | on | Klaar voor gebruik | rgba(28, 27, 24, 0.6) |
| na tik 1 | licht | blijft_aan | off | Klaar voor gebruik · blijft aan | rgb(148, 98, 0) |
| na tik 2 | licht | auto | on | Klaar voor gebruik | rgba(28, 27, 24, 0.6) |

**Tikken:** alle vier landden op de knop (`composedPath` bevat `.autouit`), allemaal met `isTrusted: true`.

**Maten:** bij elke stap gelijk.

| Wat | Waarde |
|---|---|
| knop Automatisch uit (links, boven, rechts, onder) | 279, 93, 319, 127 |
| aan/uit-knop | 329, 93, 369, 127 |
| ruimte ertussen | 10 px |
| bovenkant van beide knoppen | gelijk (93) |
| kaart, `scrollWidth`/`clientWidth` | 372/372 |
| pagina, `scrollWidth`/`clientWidth` | 390/390 |
| hoogte van de kaart | 184, drie rasterrijen, zoals voorheen |

**Tweede kaart (zonder stekker):** de aan/uit-knop is verborgen. De statusregel zegt "Klaar voor gebruik · blijft
aan".

**Paginafouten:** geen.

Er is geen tekstveld bijgekomen. Het nieuwe veld in de editor is een entiteitkiezer van Home Assistant.

De schermafdrukken staan hiernaast:
- `printer-donker-auto.png`
- `printer-donker-blijft-aan.png`
- `printer-licht-auto.png`
- `printer-licht-blijft-aan.png`

## Samenvatting

0.149.0 zet op de 3D-printerkaart een knop naast de aan/uit-knop. Die zet de helper om die de automatisering leest.
Staat de helper uit, dan is de knop oranje en staat er "blijft aan" achter de stand. De knop is op 390 breed met
echte tikken gemeten, in licht en donker, en niets steekt uit. De proeven zijn groen.

## Wat niet lukte

- **Editor niet in de browser gemeten:** het nieuwe veld is niet in de editordialoog van Home Assistant met een tik
  gemeten. Het is een standaard entiteitkiezer, en de kaart zelf is wel met tikken gemeten.
- **Niet gezien bij de eigenaar:** wat de beheersessie bij hem thuis zet, ziet hij pas na de uitrol.

## Aannames

- **Werking van de helper:** zoals de beheersessie hem beschreef. Aan betekent dat de printer vanzelf uitgaat (de
  standaard). Uit betekent dat hij aan blijft.
- **Geen bevestiging:** omzetten vraagt niets, want er gaat niets verloren. Dat is anders dan bij het uitzetten van
  de printer zelf.
- **Knop altijd zichtbaar:** ook als de printer uit staat. Zo is altijd te zien hoe de helper staat.

## `git status --porcelain`

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M src/cards/printer-card.js
 M src/cards/printer-logica.js
 M src/i18n/en/apparatuur.js
?? docs/printer-automatisch-uit/
?? tests/js/printer-automatisch-uit.test.mjs
```
