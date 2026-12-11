# 0.157.0: op de Nest Hub stoppen bij bevriezen, en melden hoe een start begint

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

Daarna kwam de meting van 00:22 en 00:25: met 0.156.0 stopte de app daar wel na tien seconden, en zette de automatisering
het dashboard zichtbaar terug. De mislukte poging van 00:15 was een pagina die vlak na een herstart van Home Assistant begon.
Een eerste opzet van deze versie stopte meteen bij elk verbergen. Die is teruggedraaid, omdat de timer werkt en een korte
onderbreking ("Hey Google") daarmee met rust blijft.

## Wat er gebouwd is

In `src/cast.js`, alleen in een ontvanger van Cast (`bijVerbergen` en `magStoppen` in `cast-logica.js`):

- **Verbergen:** de timer van 0.156.0 blijft. Na 10 seconden verborgen stopt de bundel de app.
- **Bevriezen (nieuw):** komt er `freeze` terwijl de pagina verborgen is, dan stopt de bundel de app meteen. Een bevroren
  pagina laat zijn timer nooit aflopen. `freeze` komt nog vóór het bevriezen, en dan draait de code nog.
- **Alleen na 5 seconden zichtbaar:** beide gebeuren alleen als de pagina daarvoor minstens 5 seconden aan één stuk zichtbaar
  was (`ZICHTBAAR_MIN_MS`). Een pagina die verborgen begint of net zichtbaar werd, stopt nooit, zodat er geen lus ontstaat.
- **Melden hoe een start begint.** Bij het laden meldt de pagina `domotiapp_cast` met `stand: start`, `zichtbaarheid`
  (visible of hidden) en `weggegooid` (`document.wasDiscarded`). Is de verbinding er nog niet, dan probeert hij het tot 30
  keer, elke seconde.
- **Op de server** zijn `start` en de twee velden erbij gekomen (`tikproef.py`).

## Bewijs

### Proeven

| Bestand | Wat | Tegen `main` |
|---|---|---|
| `tests/js/cast-logica.test.mjs`, **NIEUW GEDRAG** | alleen na 5 s zichtbaar en nooit na een verborgen begin; bij verbergen de timer van 10 s; bij bevriezen meteen; `start` is een stand | faalt tegen main |
| `tests/test_tikproef.py`, uitgebreid, **NIEUW GEDRAG** | `start` met `zichtbaarheid` en `weggegooid` komt op de bus | 1 van 4 faalt |

| Wat | Uitslag |
|---|---|
| JS | 2684 groen |
| Python | 1301 groen |
| `verify` | OK |

### In de testinstance

Gemeten zoals bij 0.156.0:
- de user agent van de Hub, ingelogd als Receptie;
- een zelf gezette `visibilityState` en een nagemaakte `CastReceiverContext`;
- er luisterde een beheerder mee vanaf vóór het laden;
- **verse code:** de pagina laadde `?v=3630008181d5`, gelijk aan de bundel op schijf.

| Geval | `stop()` | Op de bus (zonder de ene herlading van een vers profiel) |
|---|---|---|
| zichtbaar geladen, dan verborgen | na **10.002 ms** (de timer) | `start/visible/false`, `verborgen`, `gestopt` |
| zichtbaar geladen, verborgen, na 2 s `freeze` | na **2.009 ms** (meteen bij `freeze`) | `start/visible/false`, `verborgen`, `gestopt` |
| verborgen begonnen, blijft verborgen | nooit | `start/hidden/false`, `verborgen` |
| verborgen begonnen, 2 s zichtbaar, weer verborgen | nooit | `start/hidden/false`, `zichtbaar`, `verborgen` |

- **Herlading:** een vers browserprofiel herlaadt na een tel of zes één keer (Home Assistant zelf). Daarom staan er in de
  ruwe opname een `weg` en een tweede `start`.
- **Paginafout bij `freeze`:** bij het nagemaakte `freeze` geeft de pagina "Error: Suspend promise not set". Die komt uit de
  websocketcode van Home Assistant zelf (`core.*.js`), die op `freeze` de verbinding wil pauzeren. Met een gewone user agent,
  waar onze code niets doet, komt dezelfde fout. Hij hoort bij het nagemaakte event.

## Samenvatting

0.157.0 houdt het stoppen na 10 seconden van 0.156.0, dat op de Hub werkte. Het stopt daarnaast meteen als de Hub de pagina
bevriest, want dan loopt de timer nooit af. Elke start meldt of de pagina zichtbaar begint en of de Hub hem eerder weggooide;
zo is een geval als dat van 00:15 voortaan te zien.

## Wat niet lukte

- **Of `freeze` op de Hub komt** voordat de pagina bevriest, is niet gemeten. Komt het niet, dan blijft de timer, net als in
  0.156.0.
- **De oorzaak van 00:15** is niet bekend. De melding `start` en de logger van de beheersessie moeten dat vangen.

## Aannames

- 5 seconden zichtbaar is genoeg om een pagina die verborgen begint (of meteen weer weggaat) niet te stoppen, en kort genoeg
  om een dashboard dat er even stond wel te stoppen. In 0.156.0 telde elk moment zichtbaar, en dat ging op de Hub goed;
  dit is strenger.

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
