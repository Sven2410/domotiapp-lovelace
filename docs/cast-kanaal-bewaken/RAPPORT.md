# De pagina op de Hub meldt zelf wanneer het kanaal van Home Assistant wegvalt (0.162.0)

## Wat de proef van 0.161.0 liet zien

De beheersessie deed op 12 december om 09:31 de proef op de Nest Hub. Het ging om sessie `3f90580d`, die sinds 08:37 liep. `cast_herstel` met `proef_kanaal: true` stuurde `get_status` op `urn:x-cast:com.nabucasa.hast` rechtstreeks naar de transportId. Daar kwam geen antwoord op.

Op het mediakanaal sprak de pagina wel. Om 09:31:08 kwamen twee berichten MEDIA_STATUS binnen: het plaatje dat de ontvanger elke 9 minuten opnieuw laadt (`playDummyMedia`). Die timer liep sinds 08:37:08 zonder onderbreking. De pagina is dus niet herladen. Het is dezelfde JavaScript als om 08:37, en toen kwamen `connect` en de show nog wel binnen op hast. Onze bundel meldde om 08:37:07 een `start`, en dat kan alleen met Lovelace in beeld.

Daaruit volgen twee dingen.

- **Het kanaal valt weg terwijl de pagina blijft draaien.** Eerst luisterde de ontvanger op hast, daarna niet meer, en de Hub meldt het kanaal dan ook niet meer.
- **De verklaring van 0.160.0 geldt niet voor deze sessie.** Die verklaring was dat `verouderd.js` herlaadde, en dat is hier niet gebeurd. Herladen op een Cast-scherm blijft uit, want het kan nog steeds misgaan. Maar dit is het niet.

Wat het kanaal laat wegvallen, weten we niet. In de ontvanger van Home Assistant staat niets dat het weghaalt. Onze `cast.js` roept alleen `stop()` aan na verbergen, en die zou eerst `verborgen` en `gestopt` melden. Die meldingen kwamen niet.

## Wat erbij is

Alleen op een ontvanger van Cast. Elke minuut, bij het laden, en een halve seconde na elk systeemevent van Cast kijkt `cast.js` in `CastReceiverContext`. Dat doet `cafStand` in `cast-logica.js`. Het leest:

- `getApplicationData().namespaces` en of hast erbij staat;
- `sessionId`;
- het aantal zenders (`getSenders`);
- `isSystemReady`, `getStandbyState` en `getVisibilityState`.

Is iets anders dan de vorige keer, dan gaat er een `domotiapp_proef` met `soort: caf` uit. Daarbij staan de aanleiding (`start`, `minuut` of het systeemevent), `zichtbaar` en `tijd`.

Daarnaast gaan er nog twee soorten berichten uit:

- **`soort: caf_event`** bij elk systeemevent van Cast: `ready`, `shutdown`, `senderconnected`, `senderdisconnected`, `error`, `visibilitychanged`, `standbychanged` en `feedbackstarted`. Bij elk event staat de reden.
- **`soort: caf_aanroep`** bij elke aanroep van `stop` of `removeCustomMessageListener` op de context. Daarbij staan het eerste argument en de stapel (zeven regels). Zo zien we wie het kanaal weghaalt, als het via die weg gaat.

Alles gaat via het commando `domotiapp_lovelace/tikproef`, dat iedere gebruiker mag gebruiken. De gebruiker van Cast is geen beheerder.

## Gemeten

Gemeten met Playwright, met de user agent van de Hub, 1024 × 600 en aanraking. Ingelogd als receptie, een gewone gebruiker. De `CastReceiverContext` was nagemaakt, met een namespacelijst die de meting zelf zet. Het meetscript is `meetcaf.cjs`. Een luisteraar als beheerder ving `domotiapp_proef` op. De `?v=` van de geladen bundel was gelijk aan de hash op schijf. Er waren geen paginafouten.

| stap | op de bus |
|---|---|
| laden | `caf` met `hast: true`, `namespaces: "...cac ...media ...hast"`, `sessie`, `zenders: 1`, `klaar: true`, `aanleiding: start` |
| hast eruit, `standbychanged` met `isStandby: true` | `caf_event` `standbychanged`, `reden: "true"`, en 500 ms later `caf` met `hast: false`, `aanleiding: standbychanged` |
| `removeCustomMessageListener(hast)` en `stop()` | twee keer `caf_aanroep`: `eerste: urn:x-cast:com.nabucasa.hast`, met de stapel. De echte `stop` werd daarna nog steeds aangeroepen (`gestopt: 1`) |

Alle acht luisteraars waren aangemeld.

`caf` met `aanleiding: start` stond twee keer op de bus. Eerst dacht ik dat er een oude luisteraar naar hetzelfde bestand schreef, maar dat was het niet (rechtgezet in 0.164.0). De meting van 0.163.0 liet "start, weg, verborgen, start" zien: Home Assistant herlaadt de pagina één keer bij de eerste lading in een vers browserprofiel. Het zijn dus twee paginaladingen met elk één melding. Op `WebSocket.send` was de tweede geteld.

## Proeven

`tests/js/cast-logica.test.mjs` heeft er vijf bij (**NIEUW GEDRAG**; `cafStand` en `cafAnders` bestonden niet):

- met hast;
- zonder hast, zoals op de Hub;
- wat gooit of ontbreekt wordt null;
- de stand is plat;
- wanneer iets anders is.

JS 2705 groen.

## Samenvatting

De pagina op een Cast-scherm meldt nu zelf wanneer het kanaal van Home Assistant uit het framework van Cast verdwijnt. Hij meldt ook wat Cast er vlak voor deed, en wie `stop` of `removeCustomMessageListener` aanroept. Versie 0.162.0. Het herstel zelf zit hier niet in. Eerst moet duidelijk zijn wat het kanaal weghaalt.

## Wat niet lukte

- Waarom het kanaal wegvalt, is nog niet bekend. Dat moet de volgende keer op de Hub blijken.
- De systeemevents en de `ApplicationData` van het echte framework zijn niet gezien. Ze zijn nagemaakt volgens de documentatie van de Web Receiver. Een naam die het echte framework niet kent, levert geen event op en geen fout.

## Aannames

- `getApplicationData().namespaces` geeft weer wat het framework op dat moment voor de app aangemeld heeft.
- De namen van de systeemevents zijn de waarden van `cast.framework.system.EventType` (`standbychanged` en zo verder).

## git status --porcelain

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M src/cast-logica.js
 M src/cast.js
 M tests/js/cast-logica.test.mjs
?? docs/cast-kanaal-bewaken/
```
