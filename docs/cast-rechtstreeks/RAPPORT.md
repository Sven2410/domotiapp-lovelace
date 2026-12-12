# `cast_herstel` rechtstreeks op het kanaal van Home Assistant (0.161.0)

## Wat de Hub meldde

In 0.160.0 startte `cast_herstel` de app opnieuw met `force_launch` als het kanaal `urn:x-cast:com.nabucasa.hast` ontbrak. Dat deed op de Nest Hub niets. De beheersessie zette pychromecast op 12 december om 09:15 tijdelijk op debug en liet de ruwe RECEIVER_STATUS zien.

- **Op de LAUNCH volgde binnen 5 ms een antwoord**, met dezelfde `sessionId` en `transportId`. Er werd niets opnieuw gestart.
- **De Hub meldde één app:** `A078F6B0`, "Home Assistant Lovelace", met `senderConnected: true`. De namespaces waren `debugoverlay`, `cac` en `media`. Hast stond er niet bij.
- **De pagina leefde intussen gewoon door.** De titel van het plaatje dat de ontvanger elke 9 minuten opnieuw laadt (`playDummyMedia` in `cast/src/receiver/entrypoint.ts` van de frontend) veranderde mee. Rond 09:15 werd die de titel van een view van het dashboard.
- **Daarna liep `show_lovelace_view` vast.** Eerst kwam "Not launching app A078F6B0 - already running", dan `UnsupportedNamespace`. Er ging geen enkel bericht op hast de deur uit.

Er is dus een pagina die het dashboard toont, terwijl de Hub het kanaal niet meldt. pychromecast weigert elk bericht op een kanaal dat niet in die lijst staat (`SocketClient.send_app_message`). Of de pagina nog luistert, kon niemand zien.

## Wat erbij is

`cast_herstel` heeft drie nieuwe, optionele velden.

| veld | wat |
|---|---|
| `proef_kanaal: true` | stuurt `{"type": "get_status"}` op hast naar de `transportId` van de app, met `SocketClient.send_message`. Die toetst de namespacelijst niet. Een tijdelijke luisteraar op hast vangt het antwoord op. |
| `dashboard_path`, `view_path` | stuurt daarna `{"type": "show_lovelace_view", "urlPath", "viewPath"}`, maar alleen als de pagina antwoordt met `connected: true`. |

Het antwoord staat in `details.<entiteit>.kanaal`. Mogelijke waarden:

- `geen app`;
- `geen antwoord` (na 3 s);
- `antwoordt` met `pagina`: `connected`, `urlPath`, `lovelacePath`, en `error_code`/`error_message` als die er zijn;
- na een show ook `tonen: verstuurd` en `daarna`: wat de pagina terugmeldde, binnen 10 s.

`hassUrl` en `hassUUID` geeft de dienst met opzet niet terug.

**Er gaat nooit een token mee.** Gelezen in `cast/src/receiver/layout/hc-main.ts` van de frontend:

- `_handleShowLovelaceMessage` toetst `hassUUID` en `hassUrl` alleen als ze in het bericht staan.
- Zonder verbinding stuurt de pagina een fout terug, en verder niets.

Een pagina die niet verbonden is, krijgt van ons ook geen `connect`. Dat bericht heeft het verversingstoken van Home Assistant nodig, en daar blijven we af.

## Proeven

`tests/test_cast_herstel.py`, 20 groen. De pagina wordt nagebootst: hij antwoordt zoals `hc-main.ts`, of hij zwijgt.

**NIEUW GEDRAG.** Deze vier vallen om op main (0.160.0): 4 rood, 16 groen.
- `proef_kanaal` vraagt rechtstreeks naar de transportId. Het antwoord komt terug zonder `hassUrl`, en de luisteraar gaat er weer af.
- Met een dashboard volgt de show met precies `type`, `urlPath` en `viewPath`. Er gaat geen `connect` en geen token mee.
- Een pagina zonder verbinding krijgt geen show.
- Een pagina die zwijgt geeft "geen antwoord", en zonder app gaat er niets uit.

**REGRESSIEWACHT.**
- Zonder `proef_kanaal` en zonder `dashboard_path` gaat er niets op hast.
- `SocketClient.send_message` toetst geen namespaces. Daar leunt de proef op.

## Samenvatting

`cast_herstel` kan de pagina op de Hub nu rechtstreeks vragen of hij luistert, en hem dan het dashboard laten tonen. Daarvoor is geen token nodig, en de controle van pychromecast doet niet mee. Versie 0.161.0.

## Wat niet lukte

- Op een echte Hub is het niet beproefd. Dat doet de beheersessie: eerst `proef_kanaal: true`, en antwoordt de pagina, dan met `dashboard_path`.
- Waarom de Hub het kanaal niet meer meldt, is nog niet bekend. Om 08:37 meldde hij het wel: toen kwamen `connect` en de show binnen.

## Aannames

- De Hub geeft een bericht op een kanaal dat hij niet meldt door aan de pagina, als het framework in die pagina er nog naar luistert. Dat is precies wat `proef_kanaal` uitwijst.

## git status --porcelain

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/cast_herstel.py
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M custom_components/domotiapp_lovelace/services.yaml
 M custom_components/domotiapp_lovelace/strings.json
 M custom_components/domotiapp_lovelace/translations/en.json
 M custom_components/domotiapp_lovelace/translations/nl.json
 M tests/test_cast_herstel.py
?? docs/cast-rechtstreeks/
```
