# Na een herstart van Home Assistant: `cast_herstel` laat de pagina op de Hub stoppen (0.163.0)

## De oorzaak

De beheersessie mat dit op 12 december op de Nest Hub, met pychromecast op debug:

| tijd | wat |
|---|---|
| 09:35:31 | een verse sessie `aff612a4`: connect, get_status en show. De RECEIVER_STATUS meldt `debugoverlay`, `cac`, `urn:x-cast:com.nabucasa.hast` en `media` |
| 09:40:24 | Home Assistant stopt voor de uitrol. pychromecast stuurt CLOSE |
| 09:41:08 | Home Assistant is terug |
| 09:42:38 | `UnsupportedNamespace`. Voor dezelfde sessie meldt de Hub alleen nog `debugoverlay`, `cac` en `media`. De pagina toont het dashboard nog |

Na een herstart van Home Assistant meldt de Hub het kanaal dus niet meer. Hij negeert een nieuwe LAUNCH zolang de app draait (0.160.0). De pagina antwoordt ook niet meer op hast (0.161.0). Alleen een verse start van de app helpt, en die komt pas als de app stopt.

Stoppen met `media_player.turn_off` blijft uitgesloten: daarna liep een show op de Hub vast tot de volgende herstart (11 december). De bundel stopt de app zelf al na wegvegen (`CastReceiverContext.stop()`, sinds 0.156.0), en dat werkt.

## Wat erbij is

**Server.** Het commando `domotiapp_lovelace/cast_volg` in `tikproef.py` is een abonnement dat iedere gebruiker mag nemen. Met `vraag_stop(hass, sessie)` stuurt `cast_herstel` `{stop: <sessie>}` naar elke pagina die luistert. Dat gebeurt alleen als de app van Home Assistant draait zonder hast. De sessie komt uit `socket_client.session_id` van de Chromecast. Daarna wacht `cast_herstel` tot 10 s tot de Hub een andere sessie of geen app meldt.

De uitslag is een van deze drie:

- "pagina gestopt";
- "pagina stopte niet";
- "geen pagina om te stoppen". Dat gebeurt bij een pagina met een oudere bundel.

De LAUNCH met `force_launch` uit 0.160.0 is eruit. Het commando `domotiapp_lovelace/cast` kent nu ook `reden: herstel` bij `gestopt`.

**Pagina** (`cast.js`, alleen op een ontvanger van Cast). De pagina abonneert zich met `BlijvendAbonnement`, en opnieuw bij elke `ready` van de verbinding. Na een herstart van Home Assistant komt een abonnement niet vanzelf terug (valkuil 70). Bij een bericht meldt de pagina `domotiapp_proef` `soort: caf_verzoek` met de gevraagde en de eigen sessie. Is het zijn eigen sessie (`moetStoppen`, de sessie van `getApplicationData()`), dan:

1. meldt hij `stand: gestopt` met `reden: herstel`;
2. stopt hij de app.

Zonder eigen sessie stopt de pagina nooit.

**Met opzet niet** wat de beheersessie voorstelde: de pagina zichzelf laten stoppen bij elke herverbinding. Bij een klant zonder een automatisering die het dashboard terugzet, zou het dashboard dan na elke update van het scherm verdwijnen. Nu stopt de pagina alleen op verzoek van wie daarna ook toont.

## Gemeten

Gemeten met Playwright, met de user agent van de Hub, ingelogd als receptie (een gewone gebruiker). De `CastReceiverContext` was nagemaakt, met sessie `sessie-1`. Het bericht van de server is als `MessageEvent` in de echte websocket van de pagina gezet, op het id van het echte abonnement. De `?v=` was gelijk aan de hash op schijf (`b41205edf3ef`). Het meetscript is `meetvolg.cjs`.

| stap | uitkomst |
|---|---|
| laden | inschrijving `cast_volg` (id 46), antwoord `success: true` |
| `{stop: "andere-sessie"}` | `caf_verzoek` (gevraagd andere-sessie, eigen sessie-1), niet gestopt (`stop` 0 keer) |
| `{stop: "sessie-1"}` | gestopt (`stop` 1 keer), `domotiapp_cast` `{stand: gestopt, reden: herstel}`, `caf_aanroep` stop met de stapel tot in `WebSocket._handleMessage` |
| nog eens `{stop: "sessie-1"}` | niet nog een keer gestopt |
| `pm2 restart ha-lovelace` en 75 s wachten | opnieuw ingeschreven op de nieuwe verbinding (ids 40, 46, 58). De laatste antwoordt `success: true` |

Bij de herstart kwam één onafgevangen fout langs: `{"code":"not_found","message":"Subscription not found."}`. Die komt met de bundel van main precies zo. Daar is geen `cast_volg`, en er is na de herstart zelfs geen inschrijving. De fout is dus niet van ons. De andere meldingen in de console zijn de verbindingsfouten tijdens de herstart.

## Proeven

`tests/test_cast_herstel.py`, 20 groen. Op main (0.162.0) vallen deze om (**NIEUW GEDRAG**):

- stoppen vragen met de sessie, zonder LAUNCH en zonder `quit_app`;
- geen pagina, of een pagina die niet stopt;
- het echte abonnement over de websocket van de testinstance krijgt `{stop}`, en na opzeggen niet meer;
- `gestopt` met `reden: herstel` komt op de bus.

`tests/js/cast-logica.test.mjs`: twee nieuwe voor `moetStoppen`. Op main vallen die om: 13 groen, 2 rood. In totaal JS 2707 en Python 1314, alles groen.

## Samenvatting

Na een herstart van Home Assistant raakt de Hub het kanaal kwijt. Nu laat `cast_herstel` de pagina van die sessie zichzelf stoppen, zodat de show daarna de app vers start, met het kanaal. Versie 0.163.0.

## Wat niet lukte

- Op een echte Hub is het niet beproefd. De pagina die nu op de Hub draait heeft de bundel van 0.161.0, en kent het abonnement dus niet. Pas na een verse start van de app (wegvegen, of een herstart van de Hub) draait daar 0.163.0.
- Dat `getApplicationData().sessionId` op de Hub gelijk is aan de `sessionId` uit de RECEIVER_STATUS, is aangenomen, niet gemeten. De `caf`-meldingen van 0.162.0 laten het zien (`sessie`). Is het anders, dan zegt `caf_verzoek` het: de gevraagde en de eigen sessie staan er allebei in.

## Aannames

- De sessie van de pagina is gelijk aan de sessie in de RECEIVER_STATUS.

## git status --porcelain

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/cast_herstel.py
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M custom_components/domotiapp_lovelace/tikproef.py
 M src/cast-logica.js
 M src/cast.js
 M tests/js/cast-logica.test.mjs
 M tests/test_cast_herstel.py
?? docs/cast-pagina-stoppen/
```
