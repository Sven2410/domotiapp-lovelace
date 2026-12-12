# Nest Hub: `verbonden` na een herstart, `cast_herstel` start de app zelf, load op het prototype (0.165.0)

## Wat de uitrol van 0.164.0 liet zien

De beheersessie mat dit op 12 december, na de uitrol van 0.164.0 bij de eigenaar thuis.

1. **Om 10:59:33 deed de start-tak van de automatisering `cast_herstel`.** De pagina stopte zoals bedoeld. Daarna faalde de show van Home Assistant. In de thread van pychromecast verscheen dan `TypeError: 'NoneType' object is not callable`, via deze keten:
   - `handle_launch_response`
   - `send_message_nocheck`
   - `self._message_func`

   Daarna kwam er elke 30 s "_connect_hass failed", en de Hub bleef op het scherm "Connected" staan. De controller van de Cast-integratie startte de app via `launch_app`, met een callback. Toen het antwoord binnenkwam, was zijn `_message_func` al None. Om 11:03 werkte het wel, toen er een andere app (CC1AD845) tussen zat en `cast_herstel` niets stopte.
2. **Hast verdween in sessie `6f091996` binnen 2 s:** van `hast: true` om 11:04:13 naar `false` om 11:04:15. De titel was toen "Dummy 11:04:14". Het omhulsel van 0.164.0 meldde geen `load`.

En een inzicht dat alles anders maakt. Sinds 0.160.0 herlaadt de pagina op de Hub zichzelf niet meer na een update. Na een herstart van Home Assistant staat het dashboard er dus nog, en de pagina verbindt zelf opnieuw. Het kanaal hast heeft Home Assistant alleen nodig om een ANDER dashboard te tonen. Een herstel met een show na elke start van Home Assistant is dan niet nodig. Juist die stap geeft het gepiep en het vastlopen in pychromecast.

## Wat erbij is

- **`stand: verbonden`** (`cast.js`, `tikproef.py`). Is de verbinding na een herverbinding terug (`ready`), dan meldt de pagina `domotiapp_cast` met `stand: verbonden`. Vlak na een herstart kent Home Assistant het commando nog niet (valkuil 28). Bij `unknown_command` probeert de pagina het daarom elke 5 s opnieuw, twee minuten lang. Een automatisering ziet zo dat het dashboard er nog staat, en hoeft dan niets te doen.
- **`cast_herstel` start de app zelf** na "pagina gestopt". Dat gaat met `Chromecast.start_app("A078F6B0")`, zonder `force_launch` en zonder controller ertussen. Daarna wacht de dienst tot 15 s tot de Hub hast meldt. De show daarna vindt de app met het kanaal en stuurt `connect` rechtstreeks, zonder het startpad dat vastliep. In de uitslag staat "app gestart", "app gestart, zonder kanaal" of "starten mislukt: <fout>".
- **Het omhulsel van `load` zit op het prototype** van de playerManager. Op de Hub ging de load langs het omhulsel op het object heen. In `caf_aanroep` staat `op: prototype` of `op: object`.

## Gemeten

Gemeten met Playwright, met de user agent van de Hub, ingelogd als receptie. De bundel was `0f8afbebd9a6`, gelijk aan de hash op schijf.

**Load op het prototype** (`meetload2.cjs`). Het framework was nagemaakt zodat `getPlayerManager()` elke keer een NIEUW object geeft, met `load` op het prototype. De meting laadt via zo'n nieuw object, net als de ontvanger die zijn eigen object heeft.

```
caf          hast true   aanleiding start
caf_aanroep  load        hast_voor true   op prototype
caf_media    PLAYER_LOAD_COMPLETE   hast false
caf          hast false  aanleiding na load 300
```

**`verbonden` na een echte herstart** (`meetvolg2.cjs herstart`, met `pm2 restart ha-lovelace`). De pagina stuurde twee keer `verbonden`:

| id | antwoord |
|---|---|
| 41 | `unknown_command`: de integratie was nog niet geladen |
| 62 | `success: true`, vijf seconden later |

Het abonnement `cast_volg` kwam ook terug (id 62, gelukt).

## Proeven

`tests/test_cast_herstel.py`, 22 groen. Op main (0.164.0) vallen er drie om (**NIEUW GEDRAG**):

- na het stoppen start de dienst de app gewoon (zonder `force_launch`), en het kanaal is er daarna;
- "zonder kanaal" en "starten mislukt" komen in de uitslag;
- `verbonden` is een stand.

De regressiewacht "de standen zijn die van de server" (`cast-logica.test.mjs`) ving dat `STANDEN` in de rekenkant nog niet bijgewerkt was. Dat is in dezelfde ronde gerepareerd. JS 2709 en Python 1316 groen.

## Samenvatting

- Na een herstart van Home Assistant meldt de pagina op de Hub nu `verbonden`. Een automatisering hoeft dan niets te doen.
- Moet er toch hersteld worden, dan start `cast_herstel` de app zelf. Zo loopt de show niet meer vast.
- Het meten van de load werkt ook als het framework een ander object geeft.

Versie 0.165.0.

## Wat niet lukte

- Op de Hub is dit niet beproefd.
- Dat de load van het plaatje hast laat wegvallen, is nog niet bewezen. Daarvoor is een melding van `caf_aanroep` load van de Hub zelf nodig.
- Of `start_app` op de Hub na een stop wel een app met het kanaal oplevert, is niet gemeten. Om 10:46:32 deed een verse start dat wel.

## Aannames

- De callbackketen met `_message_func` None ontstaat in het startpad van de controller (`launch_app` met callback). Als de app al draait, met hast, gaat de show buiten die keten om. Gelezen in pychromecast 14.0.10, niet op de Hub gemeten.

## git status --porcelain

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/cast_herstel.py
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M custom_components/domotiapp_lovelace/tikproef.py
 M src/cast-logica.js
 M src/cast.js
 M tests/test_cast_herstel.py
?? docs/cast-verbonden/
```
