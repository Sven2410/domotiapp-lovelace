# 0.153.0: de tikproef

## De vraag

Op een Nest Hub (2e generatie) met Home Assistant Cast kan de eigenaar scrollen, maar een tik doet niets, ook niet op een
tile-kaart van Home Assistant zelf. De beheersessie stelde voor om te meten wat er op de Hub aankomt, zonder dat iemand naar
het scherm hoeft te kijken. De eigenaar, 11 december 2026, via de beheersessie: *"ik wil dat het werkt of een andere
oplossing"* en *"oke eerst spoor 1 maak dat"*.

Er waren twee aanvullingen van de beheersessie:
- **Een onzichtbare laag:** volgens een gids legt de Cast-ontvanger op een Nest Hub een element `touch-controls` over de
  pagina. Dat moet te verbergen zijn, zodat je voor en na kunt meten.
- **Wegvegen:** `visibilitychange` en `pagehide` melden, zodat later een kaart kan zeggen dat het dashboard weggeveegd is.

## Wat er gebouwd is

`custom:domotiapp-tikproef-card`, met het rekenwerk in `src/cards/tikproef-logica.js`. De kaart staat alleen in YAML en
met opzet niet in de kaartkiezer: het is gereedschap, geen kaart voor een klant.

```yaml
type: custom:domotiapp-tikproef-card
verberg_touch_controls: false   # true: elk <touch-controls> op display: none, ook in open shadow roots
```

- **Elke gebeurtenis gaat als event `domotiapp_proef` naar de bus** (`fire_event`). Het gaat om:
  - touchstart, touchmove, touchend en touchcancel;
  - de pointer- en muisevents, en click en contextmenu;
  - wheel, keydown en scroll;
  - visibilitychange, pagehide, pageshow, focus, blur, freeze en resume.
- **De gegevens per event:**
  - `soort`, `tijd`, `nr` (één nummer per gebaar), `echt` (isTrusted) en `zichtbaar` (visibilityState);
  - `aanwijzer` (pointerType), `x`/`y`, `vingers`;
  - `bewegingen` bij het einde van een veeg;
  - `doel`: de eerste elementen uit `composedPath()`, zonder shadow roots en slots.
- **Bewegingen:** alleen de eerste per gebaar gaat mee; het aantal staat bij het einde. Een veeg is zo zes events en geen
  tachtig.
- **Bij het laden** stuurt de kaart één event `start`. Daarin staan:
  - de schermmaat, de devicePixelRatio en het aantal aanraakpunten;
  - of `window.cast` bestaat;
  - hoeveel `touch-controls` er zijn;
  - de user agent.
- **De laag zoeken:** elke 2 seconden door het document en alle open shadow roots naar `touch-controls`.
  - Verandert het aantal, dan volgt `touch_controls_gezien`.
  - Met de schakelaar aan gaat elke gevonden laag op `display: none` en `pointer-events: none`, met event
    `touch_controls_verborgen`. Dat gebeurt meteen bij het laden, en met een MutationObserver ook zodra er een bij komt.
- **Op de kaart zelf:**
  - een tikvlak met een teller van de klikken die echt binnenkwamen;
  - hoeveel events er verstuurd zijn;
  - de laatste zes regels.
  - Weigert Home Assistant het event (geen beheerdersrechten), dan staat de fout op de kaart.

## Bewijs

### Proeven

`tests/js/tikproef-logica.test.mjs`, 7 proeven, **NIEUW GEDRAG**: gebaren en nummers, de gegevens van een event, en diep
zoeken in shadow roots. Tegen `main` (`git archive main`) faalt het bestand:

```
# Error [ERR_MODULE_NOT_FOUND]: Cannot find module '.../src/cards/tikproef-logica.js'
```

| Wat | Uitslag |
|---|---|
| JS | 2673 groen |
| Python | 1290 groen |
| `verify`, `check:registratie`, `check:css`, `check:controls`, `check:taal` | OK |

### In de testinstance, op 390 breed met tikken

Gemeten met Playwright: 390 bij 844, `isMobile` en `hasTouch`.
- Een tik is `touchscreen.tap`.
- Een veeg is een echte reeks aanraakgebeurtenissen via CDP (`Input.dispatchTouchEvent`).
- De events zijn in de pagina zelf van de bus gelezen (`subscribeEvents` op `domotiapp_proef`).
- **Verse code:** de bundel op schijf begint met `145c68b72940`, en de pagina laadde `?v=145c68b72940`.

De opstelling: views `tikproef` (schakelaar uit) en `tikproef-aan` op `kaart-test`, elk met de tikproef en een tile van
Home Assistant eronder. Een **nagemaakte laag van Cast** is een init-script dat een `<touch-controls>` over het hele scherm
zet, in een shadow root. De drie metingen liepen na elkaar.

| Stand | Tik op de kaart | Veeg | Tik op de tile |
|---|---|---|---|
| laag, schakelaar uit | alle zeven events op `touch-controls`; **0 klikken** | op `touch-controls` | op `touch-controls`; de tile doet niets |
| laag, schakelaar aan | alle zeven op het vlak; **1 klik**; de laag staat op `none` | op de view, 15 bewegingen | op de tile; Home Assistant opent het venster van de lamp |
| geen laag, schakelaar aan | alle zeven op het vlak; 1 klik | op de view | op de tile; het venster opent |

- **Een tik** geeft, in deze volgorde: pointerdown, touchstart, pointerup, touchend, mousedown, mouseup en click. Allemaal
  `echt: true` en met hetzelfde nummer.
- **De tile van Home Assistant** reageert op touchend en houdt de click tegen: na touchend komt er geen mousedown of click
  meer, alleen de focus in het venster dat opengaat. Dat is handig bij het lezen van de uitslag op de Hub:
  - Komt touchend daar aan en gebeurt er niets, dan zit er iets anders tussen.
  - Komt touchend daar niet aan, dan ligt het aan de Hub of aan de laag.
- **Maten:**
  - de kaart is 248 hoog (vier rijen, 56 + 3 × 64);
  - kaart en pagina zijn 372/372 en 390/390;
  - geen paginafouten, en geen weigering van `fire_event` (de testinstance logt in als beheerder).

Schermafdrukken hiernaast:
- `laag-schakelaar-uit.png`: 0 klikken, elke regel op de laag.
- `laag-schakelaar-aan-tile-opent.png`: de tik op de tile kwam door de verborgen laag heen.

## Samenvatting

0.153.0 brengt de tikproef, een kaart die elke aanraking op een scherm als event naar Home Assistant stuurt, met de
volgorde, het doel en een nummer per gebaar. Hij kan een laag `touch-controls` van Cast verbergen, ook in een shadow root.

In de testinstance bewezen:
- met een nagemaakte laag komt geen tik bij de kaarten aan;
- met de schakelaar aan komen ze er weer door, ook op een tile van Home Assistant zelf.

Of dit op de Nest Hub zo werkt, meet de beheersessie met de eigenaar.

## Wat niet lukte

- **Geen Nest Hub hier.** De laag is nagemaakt naar de beschrijving in een gids. Of de echte ontvanger zo'n element heeft,
  en of het in een open shadow root staat, zegt pas de meting op de Hub. Staat hij in een dichte shadow root, dan vindt de
  kaart hem niet; dan staat er `touch-controls: 0` op de kaart.
- **visibilitychange en pagehide** zijn headless niet echt op te wekken: een ander tabblad vooraan maakt de pagina in
  headless Chrome niet verborgen. Daarom is alleen de weg van de luisteraar gemeten, met een nagemaakt event (`echt: false`
  op de bus). Een echt event meet de beheersessie op de Hub.
- **`fire_event` vraagt beheerdersrechten.** Dat de gebruiker van Cast die heeft, is niet gemeten. Weigert Home Assistant
  het, dan staat de fout op de kaart.

## Aannames

- Zichtbaar in de kaartkiezer hoeft niet: de beheersessie zet hem in YAML op het dashboard.
- Het zoeken naar de laag elke 2 seconden is licht genoeg voor een proef. Op een gewoon dashboard hoort deze kaart niet te
  blijven staan.
- Als het verbergen de oplossing blijkt, komt dat in een volgende ronde in de kaarten zelf of als eigen instelling. Het
  hoort niet bij een proefkaart.

## `git status --porcelain`

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M src/i18n/en.js
 M src/index.js
?? docs/tikproef/
?? src/cards/tikproef-card.js
?? src/cards/tikproef-logica.js
?? src/i18n/en/tikproef.js
?? tests/js/tikproef-logica.test.mjs
```
