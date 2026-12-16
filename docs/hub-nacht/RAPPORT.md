# Nest Hub: 's nachts zwart, geen "Verbinding verbroken", en geen verkeerde nagezonden (0.169.0)

## De meldingen

Van de beheersessie, 16 december 2026 tussen 22:20 en 22:40, met de woorden van de eigenaar:

1. Bij een herstart om 22:22 stond onderin de Hub dat de verbinding weg was. De eigenaar veegde de pagina daarom weg: *"Ik veegde de pagina weg maar onderin stond ook geen verbinding maar ik zag wel de pagina"*.
2. Daarna kwam om 22:23:01 een nagezonden `verbonden` (0.167.0), terwijl die pagina zich om 22:22:47 al gestopt had. Met het licht aan had de automatisering dan gedacht dat het dashboard er nog stond.
3. De screensaver 's nachts: *"ik vind de helderheid te licht nog"*. De eigenaar vergeleek hem met die van Google: *"Bij google merk je niet dat het scherm aan is"*. Op zijn foto van onze screensaver was de hele rechthoek van het scherm te zien. Er is geen lichtsensor in de kamer. Erachteraan: *"En ik wil de letters dik hebben net als google"*. Volgens de eigenaar dimt de Hub zijn achtergrondverlichting ook met onze pagina erop; het verschil zat in de achtergrond.

## Wat er veranderd is

**1. Geen "Verbinding verbroken" op Cast.** `cast.js` vangt de gebeurtenis `hass-notification` op `window` af, vóór de frontend zelf, en houdt alleen de twee meldingen met de id's `connection-lost` en `server-startup` tegen (`STILLE_MELDINGEN` in `cast-logica.js`). Een andere melding, bijvoorbeeld een actie die mislukt, blijft staan. De pagina verbindt sinds 0.165.0 zelf opnieuw. Elk ander scherm doet niets anders.

**2. De nagezonden `verbonden` vervalt** (`tikproef.py`) als:
- dezelfde verbinding daarna `verborgen`, `gestopt` of `weg` meldt;
- `verbonden` zelf `zichtbaarheid: hidden` zegt (de pagina stuurt dat sinds 0.169.0 mee);
- de verbinding al dicht is. Home Assistant heeft daar geen openbare vlag voor; zie `_dicht`. De proef toetst het tegen de echte websocket.

Verder:
- `gestopt` zegt nu waarom: `verborgen`, `bevroren` of `herstel`.
- Elke stand probeert het opnieuw als Home Assistant het commando nog niet kent (valkuil 28). Een `verborgen` uit de opstart ging tot nu toe verloren.

**3. De screensaver:**
- De achtergrond is pikzwart (`#000`), ook overdag; eerst was het `--dac-bg`. De kop van het bestand zei al "zwart".
- De letters zijn dik, zoals bij Google: de klok heeft gewicht 500 (was 200), datum en weer 400 (was 300).
- 's Nachts toont hij alleen een kleinere, grijze klok, zonder datum en zonder weer.
- `nacht_als: uit`: met een lamp als `nacht_entiteit` is het nacht zodra die lamp uit staat. De keuzelijst van de entiteit kent nu ook `light`.
- De helderheid kan nu tot 1% (was 5%).

**4. Een eenmalige meting op de Hub:** bij de start meldt de pagina met `domotiapp_proef` (`soort: sensoren`) of de browser `AmbientLightSensor` of `ondevicelight` kent. Dimmen op het licht in de kamer bouw ik pas als dat ja zegt.

## Proeven

Allemaal **NIEUW GEDRAG**. Elke proef valt om op main en slaagt nu.
- `tests/test_tikproef.py`:
  - `test_geen_nagezonden_als_de_pagina_daarna_stopte_of_verborgen_was`, met vier pagina's: gestopt, verborgen, dicht, en één die blijft. Alleen die laatste krijgt de nagezonden. Ik heb `_dicht` ook tijdelijk uitgezet; dan valt de proef om op de pagina die wegging zonder iets te zeggen.
  - `test_gestopt_zegt_waarom`.
- `tests/js/cast-logica.test.mjs`: `stille meldingen op Cast`.
- `tests/js/screensaver-logica.test.mjs`: `nacht volgt een lamp, en dimmen tot 1%`. In de proef van 0.158.0 is de ondergrens van 0,05 naar 0,01 gegaan, en daar staat bij waarom.

JS 2729 groen, Python 1319 groen. Verder groen:
- `verify`;
- `check:taal`, `check:css`, `check:controls` en `check:registratie`.

## Gemeten

**De herstart** (`meettoast.cjs`). Twee pagina's stonden naast elkaar op de testinstance: een met de user agent van een Chromecast (`CrKey/1.56`) en een gewone. Daarna `pm2 restart ha-lovelace`. Beide kregen dezelfde zes meldingen van de frontend:
- `connection-lost`, "Verbinding verbroken. Opnieuw verbinden…";
- vier keer `server-startup`, tot en met "Home Assistant is gestart!".

| pagina | meldingen ontvangen | in beeld | `notification-manager` |
|---|---|---|---|
| gewoon | 6 | 4 | ja |
| Cast | 6 | **0** | niet gemaakt |

De Cast-pagina stuurde `verbonden` met `zichtbaarheid: visible`. De eerste poging liep op `unknown_command` en de tweede, 5 s later, kwam aan.

**De screensaver** (`meetnacht.cjs`, 1024 × 600 zoals de Hub, view `kaart-test/screensaver`, met `input_boolean.camera_stil` als nacht). De bundel `?v=7bc7c4fce1d0` was gelijk aan de hash op schijf.

| | achtergrond | klok | dikte | kleur | datum, weer | helderheid |
|---|---|---|---|---|---|---|
| dag | `rgb(0, 0, 0)` | 276 px | 500 | `rgb(232, 228, 222)` | te zien | 0.8 |
| nacht | `rgb(0, 0, 0)` | 156 px | 500 | `rgba(255, 255, 255, 0.6)` | `display: none` | 0.35 |

![Overdag](dag.png)

!['s Nachts](nacht.png)

## Samenvatting

Op de Hub staat tijdens een herstart geen "Verbinding verbroken" meer, en een nagezonden `verbonden` komt niet meer voor een pagina die al weg of verborgen is. De screensaver is pikzwart, met dikke letters. 's Nachts toont hij alleen een kleine, grijze klok, kan hij op een lamp volgen wanneer het nacht is, en dimt hij tot 1%. Versie 0.169.0.

## Wat niet lukte

- Niet op de Hub zelf gezien. Beheer kijkt het thuis na.
- Een helderheid die meegaat met het licht in de kamer, zoals Google die heeft, is er niet. In de kamer is geen bruikbare lichtsensor. Of de Hub zijn eigen sensor aan de pagina geeft, zegt de meting van punt 4 na de uitrol.

## Aannames

- De ontvanger op de Hub gebruikt dezelfde id's als de frontend van de testinstance (`connection-lost` en `server-startup`). Beide komen uit dezelfde broncode van Home Assistant. Gebruikt de Hub een andere versie met andere id's, dan staat de melding er gewoon weer.

## git status --porcelain

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M custom_components/domotiapp_lovelace/tikproef.py
 M src/cards/screensaver-card.js
 M src/cards/screensaver-logica.js
 M src/cast-logica.js
 M src/cast.js
 M src/i18n/en/screensaver.js
 M tests/js/cast-logica.test.mjs
 M tests/js/screensaver-logica.test.mjs
 M tests/test_tikproef.py
?? docs/hub-nacht/
```
