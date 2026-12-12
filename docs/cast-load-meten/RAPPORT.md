# Meten of de media-LOAD van de ontvanger het kanaal van Home Assistant laat wegvallen (0.164.0)

## Wat 0.163.0 op de Hub liet zien

De beheersessie mat dit op 12 december met de meldingen van 0.162.0 en 0.163.0.

- **Stoppen op verzoek werkt.** `caf_verzoek` meldde gevraagd = eigen = `a91cdc62`. Daarna kwamen `gestopt` met `reden: herstel`, een `caf_aanroep` stop en `shutdown`.
- **Sessie `8873eae3` begon met hast.** Om 10:46:32 stond in `caf` (aanleiding start) `hast: true`.
- **Zes seconden later was hast al weg.** Om 10:46:38 gaf een show `UnsupportedNamespace`, dus pychromecast zag hast toen al niet meer.
- **Om 10:47:32 meldde de pagina zelf `hast: false`** (aanleiding minuut). Ertussen kwam geen `caf_event` en geen `caf_aanroep`.
- **Sessie `a91cdc62` had al bij `ready` geen hast.** Dat was een seconde na de start van het dashboard.

Hast verdwijnt dus binnen een verse sessie uit `getApplicationData().namespaces`. Dat gebeurt zonder herstart van Home Assistant, zonder systeemevent en zonder `removeCustomMessageListener`.

**Het vermoeden.** In de ontvanger van Home Assistant (`cast/src/receiver/entrypoint.ts`) komt elke `cast-view-changed` bij `playDummyMedia` uit. Dat is een `playerManager.load` van het plaatje `google-nest-hub.png`. Op een aanraakscherm volgt die load direct na het tonen van het dashboard, en daarna elke 9 minuten. Het past bij beide sessies: het dashboard stond er (start van onze bundel) vóór `ready`, en kort voor de show van 10:46:38.

## Wat erbij is

Alleen op een ontvanger van Cast:

- **Elke `load` van de playerManager** wordt gemeld als `domotiapp_proef` `soort: caf_aanroep`, `naam: load`. Daarbij staan de `contentId`, de titel en `hast_voor`: de stand vlak voor het laden. Daarna kijkt de pagina na 300 ms, 1,5 s en 5 s opnieuw (`aanleiding: na load ...`).
- **De mediaevents rond het laden** worden gemeld als `soort: caf_media`, met `hast` erbij. Het gaat om `REQUEST_LOAD`, `LOAD_START`, `PLAYER_LOAD_COMPLETE`, `REQUEST_STOP`, `MEDIA_FINISHED` en `ERROR`.
- **De eerste twee minuten** na het laden kijkt de pagina elke 2 s, daarna weer elke minuut. Er gaat alleen iets uit als er iets verandert.

Het herstel zelf zit hier niet in. Wordt het vermoeden bevestigd, dan moet de oplossing het wakker houden van de Hub op een andere manier doen, of het kanaal na de load terughalen. Dat is een volgende ronde.

## Gemeten

Gemeten met Playwright, met de user agent van de Hub, ingelogd als receptie. Het script is `meetload.cjs`. De `CastReceiverContext` en de playerManager waren nagemaakt: de nagemaakte `load` van het plaatje haalt hast uit de lijst. De bundel was `59854da116b3`, gelijk aan de hash op schijf, en er waren geen paginafouten.

```
caf          hast true   aanleiding start
caf_aanroep  load        eerste https://cast.home-assistant.io/images/google-nest-hub.png   hast_voor true
caf_media    PLAYER_LOAD_COMPLETE   hast false
caf          hast false  aanleiding na load 300
```

## Rechtgezet

In `docs/cast-kanaal-bewaken/RAPPORT.md` (0.162.0) schreef ik dat de dubbele `start` op de bus van een oude luisteraar kwam. Dat klopte niet. Home Assistant herlaadt de pagina één keer bij de eerste lading in een vers browserprofiel. In de meting van 0.163.0 stond daarom "start, weg, verborgen, start". Daar staat het nu goed.

## Proeven

`tests/js/cast-logica.test.mjs` heeft twee proeven erbij, voor de constanten. De rest is lijm in `cast.js` en is in de browser gemeten. JS 2709 groen, Python 1314 groen.

## Samenvatting

De pagina op een Cast-scherm meldt nu elke media-LOAD, met de stand van het kanaal ervoor en erna. Zo is op de Hub te zien of het plaatje van de ontvanger hast laat wegvallen. Versie 0.164.0.

## Wat niet lukte

Het vermoeden is niet bevestigd. Daarvoor is een verse start op de Hub met 0.164.0 nodig. Na de uitrol van deze versie gebeurt dat vanzelf: Home Assistant herstart, `cast_herstel` stopt de pagina en de show start hem vers. Dat geeft één keer een piep bij de eigenaar, maar geen extra proef.

## Aannames

- De ontvanger roept `playerManager.load` aan via de eigenschap van hetzelfde object dat `getPlayerManager()` teruggeeft. In `entrypoint.ts` staat `playerManager.load(loadRequestData)`, met `playerManager = castContext.getPlayerManager()`.

## git status --porcelain

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M docs/cast-kanaal-bewaken/RAPPORT.md
 M src/cast-logica.js
 M src/cast.js
 M tests/js/cast-logica.test.mjs
?? docs/cast-load-meten/
```
