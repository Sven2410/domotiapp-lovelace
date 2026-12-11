# 0.154.0: tikken op een Nest Hub met Home Assistant Cast

## De vraag

Op de Nest Hub (2e generatie) van de eigenaar, met Home Assistant Cast, werkt scrollen, maar doet een tik niets. De eigenaar,
11 december 2026, via de beheersessie: *"ik wil dat het werkt of een andere oplossing"*. De tikproef (0.153.1) gaf op de Hub
zelf uitsluitsel. De beheersessie las de events uit:

- het start-event: `touch_controls: 1`, 1024 × 600, dpr 1, `cast: true`, user agent Fuchsia, Chrome/152, `CrKey/1.56.500000`;
- bij elke tik de volledige reeks, van pointerdown tot click, allemaal `echt`, en **allemaal met doel
  `div.touch-layer < touch-controls`**;
- een veeg geeft pointercancel, touchmove en scroll: scrollen gaat wel door;
- bij het sluiten van de sessie `blur`, `visibilitychange` (hidden) en `pagehide`, allemaal `echt`.

De ontvanger van Cast legt dus een eigen laag over de pagina, en een tik komt nooit bij een kaart. De beheersessie stelde
voor de laag te verbergen, niet in een kaart maar in de bundel zelf. Zo is elk dashboard op een Hub bedienbaar. Daarbij
vroeg ze om een licht kanaal naar Home Assistant als de pagina weggaat, zodat een automatisering het dashboard kan
terugzetten.

## Wat er gebouwd is

`src/cast.js`, geladen door `index.js`. Het is geen kaart. Het doet alleen iets in een ontvanger van Cast: `CrKey/` in de
user agent, wat elk Cast-toestel zet (`isCastOntvanger` in `cast-logica.js`).

- **De laag weg:** elke `touch-controls` gaat op `display: none` en `pointer-events: none`, ook in open shadow roots. Dat
  gebeurt op drie momenten:
  - meteen bij het laden;
  - bij elke wijziging in de body (MutationObserver);
  - en elke 2 seconden, want een shadow root ziet geen waarnemer.
- **Melden als de pagina weggaat:** `visibilitychange` en `pagehide` gaan als event `domotiapp_cast` naar Home Assistant,
  met `stand` (`zichtbaar`, `verborgen` of `weg`) en `pad`.
  - Dat loopt via het nieuwe commando `domotiapp_lovelace/cast`, dat iedere gebruiker mag, want de gebruiker van Cast is
    geen beheerder.
  - De grenzen zijn dezelfde als bij de tikproef (`tikproef.py`): vaste standen en 25 per seconde.
- **De tikproef** meldt in zijn start-event ook `bundel_verbergt` en `bundel_verborgen`.

Op elk ander scherm (telefoon, tablet, pc) doet `cast.js` niets.

## Bewijs

### Proeven

| Bestand | Wat | Tegen `main` |
|---|---|---|
| `tests/js/cast-logica.test.mjs`, 3 proeven, **NIEUW GEDRAG** | de user agent van de Hub wel, Android, iPhone en de app niet; de standen bij een event; en de standen gelijk aan die van de server | `ERR_MODULE_NOT_FOUND` |
| `tests/test_tikproef.py`, 1 proef erbij, **NIEUW GEDRAG** | een gebruiker die alleen mag lezen zet `domotiapp_cast` op de bus, met zijn `user_id`; een onbekende stand is `invalid_format` | `ImportError: cannot import name 'EVENT_CAST'` |

| Wat | Uitslag |
|---|---|
| JS | 2679 groen |
| Python | 1294 groen |
| `verify`, `check:registratie`, `check:css`, `check:controls`, `check:taal` | OK |

### In de testinstance, zoals op de Hub

De opstelling:
- Playwright met 1024 bij 600 en `hasTouch`, ingelogd als **Receptie** (geen beheerder), met echte tikken.
- Een **nagemaakte laag** van Cast: een `<touch-controls>` met een `div.touch-layer` over het hele scherm, in een shadow root,
  gezet voordat de pagina laadt.
- View `cast` op `kaart-test`, **zonder tikproef**, met een tile van Home Assistant en de modemkaart.
- **Verse code:** de pagina laadde `?v=c90a55a41321`, gelijk aan de bundel op schijf.

| | Gewone user agent | User agent van de Hub (`CrKey/1.56.500000`) |
|---|---|---|
| de laag | `display: block` | `display: none` (verborgen door de bundel) |
| tik op Diagnose van de modemkaart | landt op `div.touch-layer`, Diagnose blijft dicht | landt op de kaart, **Diagnose gaat open** |
| tik op de tile van de lamp | landt op `div.touch-layer` | landt op de tile, **het venster van de lamp gaat open** |
| `domotiapp_cast` | geen | `zichtbaar` en `weg` met pad `/kaart-test/cast` en de `user_id` van Receptie |
| pagina | 1024/1024 | 1024/1024 |

Er waren geen paginafouten.

Schermafdrukken hiernaast:
- `hub-tik-door-de-laag.png`: het venster van de lamp is open;
- `zonder-cast-laag-blijft.png`: er gebeurde niets.

### Op de echte Nest Hub

De beheersessie mat het daarna bij de eigenaar thuis. Ze gebruikte de tikproef (0.153.1) met `verberg_touch_controls: true`:
dezelfde manier van verbergen, maar dan in de kaart.

- De laag werd gevonden en verborgen (`touch_controls_verborgen`, aantal 1).
- Het doel van elke tik was daarna een kaart en nooit meer `touch-controls`. Het ging om de schuif en de knop van een
  lampkaart, het hoesje en de knoppen van de mediakaart.
- Een tik op de knop van een lamp schakelde die lamp echt uit en weer aan, met de gebruiker van Cast in het logboek.
- Bij het wegvegen door de eigenaar kwam er een echte `visibilitychange` (hidden). Home Assistant zag de Hub daarna nog op
  "playing" staan. Het event is dus het enige teken dat het dashboard weg is.
- Wegvegen werkt nog met de laag verborgen. Of "Hey Google" nog werkt, vraagt de beheersessie na.

## Samenvatting

0.154.0 maakt een dashboard van DomotiApp op een Nest Hub met Home Assistant Cast bedienbaar. De bundel verbergt de laag
waarmee de ontvanger van Cast elke tik opving, en dat geldt ook voor de kaarten van Home Assistant zelf op dat dashboard.
Daarnaast meldt hij als event `domotiapp_cast` wanneer de pagina verborgen raakt of weggaat, zodat beheer het dashboard kan
terugzetten. Op elk ander scherm verandert er niets.

## Wat niet lukte

- **Op de echte Hub** is het verbergen gemeten met de tikproef, niet met deze versie zelf. Het verbergen is hetzelfde, maar
  dan in de bundel. De beheersessie kijkt het na de installatie na.
- **Wat de laag op de Hub nog meer doet** is niet helemaal bekend. Wegvegen werkt nog; "Hey Google" is nog niet nagevraagd.
- **Verborgen en weg** zijn headless niet echt op te wekken. Er is gemeten met een nagemaakt event; de luisteraar kijkt niet
  naar `isTrusted`. Op de Hub kwamen ze bij het sluiten van de sessie echt.

## Aannames

- `CrKey/` in de user agent is het kenmerk van een Cast-ontvanger. Een Chromecast zonder scherm met aanraking heeft geen
  `touch-controls`, en dan gebeurt er niets.
- Een dichte shadow root is niet te bereiken. De tikproef op de Hub liet zien dat de laag gevonden wordt
  (`touch_controls: 1`).

## `git status --porcelain`

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M custom_components/domotiapp_lovelace/tikproef.py
 M src/cards/tikproef-card.js
 M src/index.js
 M tests/test_tikproef.py
?? docs/cast-aanraking/
?? src/cast-logica.js
?? src/cast.js
?? tests/js/cast-logica.test.mjs
```
