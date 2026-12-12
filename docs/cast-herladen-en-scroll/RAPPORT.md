# Nest Hub: scrollen na het zoekscherm, herladen na een uitgave, en een app zonder kanaal (0.160.0)

De beheersessie meldde drie dingen van de Nest Hub van de eigenaar, die Home Assistant Cast draait.

1. Na Zoeken in de mediakaart en het kruisje scrolde het dashboard niet meer. De eigenaar zei het zo: "als ik zoeken doe in de mediakaart en dan kruisje klik kan ik niet meer scrollen".
2. Na de herstart van Home Assistant door de uitrol van 0.159.0 (12 december, 05:57) kwam het dashboard niet meer op de Hub. `cast.show_lovelace_view` gaf `UnsupportedNamespace`. De Hub meldde voor de app A078F6B0 alleen `debugoverlay`, `cac` en `media`, zonder `urn:x-cast:com.nabucasa.hast`.
3. `cast_herstel` (0.155.0) loste dat niet op.

## 1. Scrollen: onze eigen scrollvergrendeling

De ontvanger van Home Assistant Cast zet de stijl van de body zelf. Uit `cast/src/receiver/entrypoint.ts` van de frontend, `showLovelaceController`:

```js
document.body.setAttribute("style", "overflow-y: auto !important");
```

Dat staat tegenover een stijlblad van Cast dat de body op `overflow: hidden` zet. Tot 0.160.0 bewaarde `src/scrollslot.js` de verkorte vorm `body.style.overflow`. Die leest leeg als alleen `overflow-y` er staat. Bij het loslaten zette hij `overflow = ""`, en dat wist ook `overflow-y`. Daarna won het stijlblad van Cast.

Dat past bij wat de Hub zelf meldde na het sluiten (`na_sluiten`, 0.159.0): in de inline stijl stond alleen nog een variabele van bubble-card, er was geen slot meer, en `body_overflow: hidden` kwam uit een stijlblad.

**Reparatie:** losse eigenschappen (`overflow-x`, `overflow-y` en de rest), met hun prioriteit. Wat leeg was, wordt weggehaald met `removeProperty`.

**Gemeten** met Playwright op 1024 × 600, met de user agent van de Hub en aanraking. Op de pagina stonden een nagemaakt stijlblad `body { overflow: hidden }` en de inline stijl van de ontvanger (`meetscroll3.cjs`, de view `media-hub`). Elke stap meet de inline stijl, `overflow-y` van de body en hoeveel er gescrold werd met een veeg (CDP-touch) plus een muiswiel.

| stap | oud (`81af62948326`, main) | nieuw (`7c0d55a0dfdc`) |
|---|---|---|
| begin | `overflow-y: auto !important`, auto, 605 px | idem |
| zoekscherm open | `overflow: hidden; position: fixed; ...`, hidden | idem |
| na het kruisje: inline | `""` | `overflow-y: auto !important;` |
| na het kruisje: `overflow-y` | **hidden** | auto |
| na het kruisje: geveegd | **0 px** | 869 px |

In beide gevallen was de geladen `?v=` gelijk aan de hash op schijf. Er waren geen paginafouten.

Proef `tests/js/scrollslot.test.mjs`. Die gebruikt een nagemaakte `CSSStyleDeclaration` die de verkorte vorm net zo behandelt als de browser. De nieuwe proef "overflow-y: auto !important van de Cast-ontvanger overleeft het" (**NIEUW GEDRAG**) faalt op de code van main: 7 groen, 1 rood. Op de nieuwe code zijn alle 8 groen. De andere zeven zijn **REGRESSIEWACHTEN**.

## 2. Herladen na een uitgave: nooit meer op een ontvanger van Cast

`src/verouderd.js` herlaadt de pagina één keer als de lader een andere bundelhash geeft. Dat gebeurt na elke uitgave. Op de Hub is die pagina `receiver.html` van Cast. Die krijgt zijn verbinding met Home Assistant van de zender (het bericht `connect` over het hast-kanaal), niet uit zichzelf. Een herladen ontvanger staat dus op het startscherm, en Home Assistant ziet de app nog draaien. Bovendien zet de navigatie van Home Assistant het pad van die pagina op het dashboard (`history.pushState`). Herladen haalt dan `cast.home-assistant.io/<dashboard>/<view>` op, en dat geeft "Page not found" (gemeten met `/lovelace/0`: 404).

**Niet bevestigd.** De logger van de beheersessie zag tussen de herstart en 08:36 geen enkel `domotiapp_cast`-event. Een herlading vlak na de herstart kan zijn `weg` niet meer kwijt, dus dit spreekt de verklaring niet tegen, maar bewijst hem ook niet.

**Reparatie:** `startVerversing` doet niets als de user agent die van een Cast-ontvanger is (`isCastOntvanger`). De pagina vraagt dan ook de lader niet en zet geen klok. De websocket van de ontvanger herstelt zich na een herstart vanzelf, en de nieuwe bundel komt bij de volgende start van de app.

Proef `tests/js/verouderd.test.mjs`. De nieuwe proef "herlaadt NOOIT op een ontvanger van Home Assistant Cast" (**NIEUW GEDRAG**) faalt op main: 18 groen, 1 rood, `actual: 1`. Op de nieuwe code zijn alle 19 groen.

## 3. `cast_herstel` start de app zelf opnieuw als het kanaal ontbreekt

Gelezen in pychromecast 14.0.10, `controllers/receiver.py`, `_send_launch_message`: een LAUNCH gaat alleen uit bij `force_launch` of als er een andere app draait. Anders logt hij "Not launching app - already running" en meldt hij succes. Een verse controller (0.155.0) stuurt dan `connect`, en dat faalt op dezelfde namespacelijst.

**Reparatie.** Draait A078F6B0 en ontbreekt `urn:x-cast:com.nabucasa.hast` in `socket_client.app_namespaces`, dan doet de dienst het volgende:

- hij vergeet de controller, zoals in 0.155.0;
- hij roept `Chromecast.start_app("A078F6B0", force_launch=True)` aan, in de executor.

Met opzet geen STOP of `quit_app`: dat is de weg van `media_player.turn_off`, en daarna liep `show_lovelace_view` op de Hub vast tot een herstart van Home Assistant (beheersessie, 11 december).

De uitslag zegt per entiteit wat er gedaan is: "hersteld", "app opnieuw gestart", of "opnieuw starten mislukt: <fout>". Een Hub die niet antwoordt is dus een uitslag, geen crash. Nieuw is `details`, met de app en de namespaces vóór en na de nieuwe start. Daaruit is af te lezen of de Hub het kanaal daarna wel meldt.

Proeven in `tests/test_cast_herstel.py` (14):

- **NIEUW GEDRAG**, rood op main: opnieuw starten met `force_launch` en zonder `quit_app`, opnieuw starten ook zonder controller, en een time-out die een uitslag wordt.
- **REGRESSIEWACHT**: met het kanaal of met een andere app geen nieuwe start.
- **REGRESSIEWACHT**: de constanten zijn gelijk aan die van pychromecast.
- **REGRESSIEWACHT**: `start_app` kent `force_launch`.
- Met de echte `ReceiverController`: zonder `force_launch` gaat er geen LAUNCH uit als A078F6B0 al draait, met `force_launch` wel.

**Niet op een Hub beproefd.** Dat doet de beheersessie bij de volgende herstart, met een show erachteraan, twee keer achter elkaar.

## Samenvatting

- Scrollen na het zoekscherm op een Cast-scherm is gerepareerd en in de browser gemeten, oud tegen nieuw.
- Een Cast-ontvanger herlaadt zichzelf niet meer na een uitgave.
- `cast_herstel` start de app van Home Assistant opnieuw als het hast-kanaal ontbreekt, en meldt wat het zag.
- Versie 0.160.0.

## Wat niet lukte

- De oorzaak van het ontbrekende kanaal na de herstart van 05:57 is niet bewezen. De herlading door `verouderd.js` is de waarschijnlijkste verklaring, maar er is geen event dat het laat zien.
- Of een LAUNCH met `force_launch` op de Nest Hub een ontvanger met kanaal oplevert, is niet gemeten. Er is hier geen Hub.
- Na de nieuwe start van 08:37 meldde de Hub het kanaal later toch weer niet. Wat dat veroorzaakte, is niet bekend. De `details` van de dienst laten het voortaan zien.

## Aannames

- Het stijlblad van Cast zet de body op `overflow: hidden`. Dat is afgeleid uit de meting van de Hub (`body_overflow: hidden` uit een stijlblad) en nagemaakt in de meting, niet gelezen in de bron van Cast.
- Een LAUNCH van dezelfde app met `force_launch` start op een Cast-apparaat een nieuwe sessie met een verse `receiver.html`.

## git status --porcelain

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/cast_herstel.py
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M src/scrollslot.js
 M src/verouderd.js
 M tests/js/scrollslot.test.mjs
 M tests/js/verouderd.test.mjs
 M tests/test_cast_herstel.py
?? docs/cast-herladen-en-scroll/
```
