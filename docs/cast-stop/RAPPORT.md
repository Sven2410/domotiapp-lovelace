# 0.156.0: de app van Cast stoppen na wegvegen

## De vraag

De beheersessie mat 0.155.0 op de Nest Hub van de eigenaar, 11 december 2026 rond middernacht:

- **Na een herstart van de Hub werkt het:** de automatisering (`cast_herstel`, dan `cast.show_lovelace_view`) zette het
  dashboard zichtbaar neer, en tikken werkt.
- **Na wegvegen niet:** om 23:57:10 kwam `domotiapp_cast` met `verborgen` (een echte `visibilitychange`). De automatisering
  deed een minuut later herstel en show, zonder fout, maar de pagina werd niet zichtbaar. De lezing van de beheersessie: de
  app leeft verborgen door, de verse controller vindt de namespace, en het dashboard komt in die verborgen pagina terecht.
  Die komt niet naar voren.
- **Twee keer begon de pagina verborgen** bij het starten (23:49 en 23:51), tot de Hub herstartte.

Het voorstel van de beheersessie: laat de bundel na een echte `visibilitychange` naar hidden op een Cast-scherm, na een korte
vertraging, de sessie zelf beëindigen. Dan is de app echt weg, en kan herstel plus show hem vers op de voorgrond zetten. Het
nadeel noemde ze erbij: na "Hey Google" is het dashboard dan ook weg, maar de automatisering zet het een minuut later terug.

## Wat er gebouwd is

In `src/cast.js`, alleen in een ontvanger van Cast:

- **Wanneer de app stopt:** is de pagina eerst zichtbaar geweest en daarna **10 seconden aan één stuk verborgen**
  (`STOP_NA_MS`), dan stopt de bundel de app. Eerst meldt hij `domotiapp_cast` met `stand: gestopt` (hij wacht daar hooguit
  een tel op), en dan roept hij `cast.framework.CastReceiverContext.getInstance().stop()` aan. Is die er niet, dan
  `window.close()`.
- **Een pagina die verborgen begint, stopt nooit** (`moetStoppen` in `cast-logica.js`). Anders zet de automatisering hem
  terug, begint hij weer verborgen, en stopt hij weer, zonder eind. Wat er gebeurt als de pagina na een start verborgen
  blijft, lost dit dus niet op.
- **Komt de pagina binnen 10 seconden terug** (een korte melding of "Hey Google" die snel weg is), dan stopt er niets.
- `gestopt` is een vierde stand op de server (`CAST_STANDEN` in `tikproef.py`). De JS-proef eist dat beide lijsten gelijk
  zijn.

## Bewijs

### Proeven

| Bestand | Wat | Tegen `main` |
|---|---|---|
| `tests/js/cast-logica.test.mjs`, 4 proeven erbij, **NIEUW GEDRAG** | stoppen na precies 10 s verborgen en niet eerder; nooit als hij verborgen begon; niet als hij weer zichtbaar is; `gestopt` is een stand | 4 van 7 falen |
| `tests/test_tikproef.py`, uitgebreid, **NIEUW GEDRAG** | `gestopt` wordt aangenomen en komt op de bus | 1 van 4 faalt |

| Wat | Uitslag |
|---|---|
| JS | 2683 groen |
| Python | 1301 groen |
| `verify`, `check:css` | OK |

### In de testinstance

De opstelling:
- Playwright met 1024 bij 600, met de user agent van de Hub (`CrKey/1.56.500000`), ingelogd als Receptie (geen beheerder),
  op view `cast`.
- Headless wordt een pagina niet verborgen. De meting zet daarom `document.visibilityState` zelf en stuurt
  `visibilitychange`.
- Een **nagemaakte** `cast.framework.CastReceiverContext`, waarvan `stop()` het tijdstip noteert.
- Er luisterde een beheerder naar `domotiapp_cast`.
- **Verse code:** de pagina laadde `?v=5b0a187a3966`, gelijk aan de bundel op schijf.

| Geval | `stop()` | Op de bus |
|---|---|---|
| zichtbaar geladen, dan verborgen | na **10.056 ms** | `verborgen`, `gestopt` |
| verborgen begonnen | nooit (13 s gewacht) | `verborgen` |
| verborgen, na 5 s weer zichtbaar | nooit | `verborgen`, `zichtbaar` |

Er waren geen paginafouten.

## Samenvatting

0.156.0 stopt op een Cast-scherm de app zelf, als het dashboard is weggeveegd en 10 seconden verborgen blijft. Zo leeft de
app niet verborgen door, en zet de automatisering van de beheersessie het dashboard vers en zichtbaar terug. Een pagina die
verborgen begint, stopt nooit, zodat er geen lus ontstaat.

## Wat niet lukte

- **Op de Hub zelf** is het niet gemeten. Of `stop()` van het framework de app daar echt sluit, en of de volgende show hem dan
  op de voorgrond zet, meet de beheersessie.
- **Een pagina die verborgen begint** (23:49 en 23:51) lost dit niet op, met opzet: stoppen zou een lus geven.
- **"Hey Google"** maakt de pagina waarschijnlijk ook verborgen. Duurt dat langer dan 10 seconden, dan is het dashboard weg
  tot de automatisering het terugzet.

## Aannames

- De ontvanger van Home Assistant Cast draait op het framework van Cast (`window.cast` bestond volgens de tikproef op de
  Hub). `CastReceiverContext.stop()` is daar de manier om de app te sluiten.
- 10 seconden is lang genoeg voor een korte onderbreking en kort genoeg om te merken dat het dashboard weg is. De
  automatisering wacht zelf een minuut.

## `git status --porcelain`

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M custom_components/domotiapp_lovelace/tikproef.py
 M src/cast-logica.js
 M src/cast.js
 M tests/js/cast-logica.test.mjs
 M tests/test_tikproef.py
?? docs/cast-stop/
```
