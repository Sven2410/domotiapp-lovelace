# 0.157.0: op de Nest Hub meteen stoppen, en melden hoe een start begint

## De vraag

De beheersessie mat 0.156.0 op de Nest Hub van de eigenaar, 12 december 2026:

- **00:12:21** start, zichtbaar.
- **00:15:28** wegvegen: `domotiapp_cast` met `verborgen` en een echte `visibilitychange` naar hidden.
- **80 seconden later** was er nog geen `gestopt`. De mediaspeler bleef op "playing" staan met Home Assistant Lovelace.

De lezing van de beheersessie: de Hub bevriest of smoort de timers van een verborgen Cast-pagina, waardoor de 10 seconden van
0.156.0 nooit aflopen. Daarbij past wat ze eerder die avond zag: apps die na een veeg vers gestart werden, begonnen
verborgen, tot de Hub herstartte. Dan zou zelfs stoppen en vers starten niet helpen.

Ze stelde twee dingen voor om te meten:
- **(a)** meteen stoppen in de handler, zonder timer, of op `freeze`;
- **(b)** bij elke start de zichtbaarheid en `document.wasDiscarded` melden.

Allebei zitten in deze versie, zodat één meting met de eigenaar beide vragen beantwoordt.

## Wat er gebouwd is

In `src/cast.js`, alleen in een ontvanger van Cast:

- **Meteen stoppen.** Bij `visibilitychange` naar verborgen of bij `freeze` stopt de bundel de app nog in de handler, zonder
  timer: hij stuurt `stand: gestopt` en roept `CastReceiverContext.getInstance().stop()` aan (anders `window.close()`). Dat
  gebeurt alleen als de pagina daarvoor minstens **5 seconden aan één stuk zichtbaar** was (`ZICHTBAAR_MIN_MS`,
  `moetStoppen`). Een pagina die verborgen begint of net zichtbaar werd, stopt niet, zodat er geen lus ontstaat. De timer van
  0.156.0 is weg.
- **Melden hoe een start begint.** Bij het laden meldt de pagina `domotiapp_cast` met `stand: start`, `zichtbaarheid`
  (visible of hidden) en `weggegooid` (`document.wasDiscarded`). Is de verbinding er nog niet, dan probeert hij het tot 30
  keer, elke seconde.
- **Op de server** zijn `start` en de twee velden erbij gekomen (`tikproef.py`).

## Bewijs

### Proeven

| Bestand | Wat | Tegen `main` |
|---|---|---|
| `tests/js/cast-logica.test.mjs`, **NIEUW GEDRAG** | meteen stoppen na 5 s zichtbaar en niet eerder; nooit na een verborgen begin; niet als hij zichtbaar is; `start` is een stand; er is geen timer meer | 2 van 7 falen |
| `tests/test_tikproef.py`, uitgebreid, **NIEUW GEDRAG** | `start` met `zichtbaarheid` en `weggegooid` komt op de bus | 1 van 4 faalt |

| Wat | Uitslag |
|---|---|
| JS | 2683 groen |
| Python | 1301 groen |
| `verify` | OK |

### In de testinstance

Gemeten zoals bij 0.156.0:
- de user agent van de Hub, ingelogd als Receptie;
- een zelf gezette `visibilityState` en een nagemaakte `CastReceiverContext`;
- er luisterde een beheerder mee vanaf vóór het laden;
- **verse code:** de pagina laadde `?v=d685931022ef`, gelijk aan de bundel op schijf.

| Geval | `stop()` | Op de bus (zonder de ene herlading van een vers profiel) |
|---|---|---|
| zichtbaar geladen, dan verborgen | na **2 ms** | `start/visible/false`, `gestopt`, `verborgen` |
| zichtbaar geladen, dan `freeze` | na **4 ms** | `start/visible/false`, `gestopt` |
| verborgen begonnen, blijft verborgen | nooit | `start/hidden/false`, `verborgen` |
| verborgen begonnen, 2 s zichtbaar, weer verborgen | nooit | `start/hidden/false`, `zichtbaar`, `verborgen` |

- **Herlading:** een vers browserprofiel herlaadt na een tel of zes één keer (Home Assistant zelf). Daarom staan er in de
  ruwe opname een `weg` en een tweede `start`.
- **Paginafout bij `freeze`:** bij het nagemaakte `freeze` geeft de pagina "Error: Suspend promise not set". Die komt uit de
  websocketcode van Home Assistant zelf (`core.*.js`), die op `freeze` de verbinding wil pauzeren. Met een gewone user agent,
  waar onze code niets doet, komt dezelfde fout. Hij hoort bij het nagemaakte event.

## Samenvatting

0.157.0 stopt de app op een Cast-scherm meteen bij wegvegen of bevriezen, als het dashboard minstens 5 seconden zichtbaar was.
De timer van 0.156.0 liep op de Hub nooit af. Daarnaast meldt elke start of de pagina zichtbaar begint en of de Hub hem eerder
weggooide. Eén meting op de Hub zegt dan of stoppen werkt, en of een verse start na een veeg zichtbaar begint. Doet die dat
niet, dan ligt het aan de Hub zelf.

## Wat niet lukte

- **Op de Hub zelf** is het niet gemeten. Of `stop()` binnen de handler daar de app sluit, meet de beheersessie met de
  eigenaar.
- **"Hey Google"** maakt de pagina waarschijnlijk verborgen, en dan stopt de app nu meteen. De automatisering zet het
  dashboard daarna terug. De beheersessie noemde dat nadeel zelf.
- **Begint een verse start na een veeg verborgen**, dan helpt geen enkele versie hiervan. Dat zegt de melding `start` nu
  zwart op wit.

## Aannames

- 5 seconden zichtbaar is genoeg om een pagina die verborgen begint (of meteen weer weggaat) niet te stoppen, en kort genoeg
  om een dashboard dat er even stond wel te stoppen.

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
?? docs/cast-meteen/
```
