# 0.151.0: de UniFi-router op de modemkaart

## De vraag

De eigenaar, 6 december 2026, via de beheersessie: *"zeg tegen lovelace om de modem kaart uit te breiden ook voor unifi
routers. dus check van de dream machine van mij de belangrijkste entiteiten"*.

De beheersessie leverde een echte dump van zijn Dream Machine Pro. Daarin zit het register (78 entiteiten, met
`unique_id`, `translation_key` en `disabled_by`), de toestanden en de twee apparaten (UniFi Network en UniFi Protect).
Hij is geanonimiseerd en staat als `tests/js/vaste-invoer/unifi-udm-pro.json`.

## Wat er gebouwd is

Een optie `router` op `custom:domotiapp-modem-card`: een apparaat van UniFi Network. Het rekenwerk staat in
`src/cards/router-logica.js`.

- **Onder het modem:** een eigen kopregel met de naam, de stand en hoe lang de router al aan staat. Bijvoorbeeld:
  "Verbonden · online sinds 5 dagen 23 uur".
- **Tegels:**
  - vertraging naar internet (WAN 1, het gemiddelde van Cloudflare, Google en Microsoft);
  - vertraging WAN 2, alleen als die er is;
  - het verkeer nu op de WAN-poort ("↓ 37 · ↑ 0,5", met de eenheid eronder);
  - de poortsnelheid;
  - processor, geheugen en temperatuur;
  - de firmware.
- **De poortsnelheid naast het abonnement:** linkt de WAN-poort langzamer dan de download van het modem, dan is de stip
  oranje met "lager dan het abonnement (1.070 Mbit/s)". Zo is het bij de eigenaar: poort 9 linkt op 1000, het abonnement
  is 1070.
- **Zonder modem** (`modem: false`, of geen modem in Home Assistant) is de router de hele kaart. De kop zegt dan "Internet
  werkt" als hij verbonden is en de vertraging meet.
- **Wat uit staat noemt de kaart bij naam:** "Staat uit in Home Assistant: Ontvangen op de WAN-poort, ... Zet ze aan bij
  het apparaat Dream Machine Pro." UniFi maakt honderden entiteiten, en bij de eigenaar stonden er 1304 uit.
- **De WAN-poort:** Home Assistant zegt niet welke poort de WAN is. De standaard staat per model in `WAN_POORT`, alleen de
  UDM Pro (poort 9, uit de dump). Anders kies je `wan_poort` in de editor, en tot die tijd zegt de kaart dat.
- **Niet op de kaart:**
  - de poorten aan- of uitzetten, want dat kan de verbinding verbreken;
  - herstarten van de router;
  - de Protect-kant (opslag, schijf);
  - het aantal clients, want dat telt bij een gateway alleen de bekabelde.

### De rollen

Op `translation_key` waar UniFi die zet:
- `device_state`;
- `device_cpu_utilization` en `device_memory_utilization`;
- `device_sub_temperature` (de CPU eerst);
- `wan_latency` (WAN 2 aan `wan2` in de unique_id);
- `port_bandwidth_rx`/`_tx` en `port_link_speed`.

Waar UniFi geen `translation_key` zet, op het begin van de unique_id:
- `device_uptime-` voor de uptime;
- `device_update-` voor de firmware.

Het poortnummer staat achteraan in de unique_id (`port_rx-<mac>_9`). Het register komt uit `config/entity_registry/list`, al
opgehaald voor het modem, en daar staan ook de uitgezette in. Zonder register zoekt de kaart in `hass.entities`, en dan weet
ze niet wat er uit staat.

De stand van UniFi (`connected`, `heartbeat_missed`, `upgrading`, ...) is een vaste sleutel en geen tekst. Een onbekende
stand blijft staan als let op.

## Bewijs

### Proeven

`tests/js/router-logica.test.mjs`, 12 proeven, **NIEUW GEDRAG**, op de echte dump. Tegen `main` faalt het bestand:

```
# Error [ERR_MODULE_NOT_FOUND]: Cannot find module '.../src/cards/router-logica.js'
not ok 1 - .../tests/js/router-logica.test.mjs
```

| Wat | Uitslag |
|---|---|
| JS | 2664 groen |
| Python | 1288 groen |
| `verify`, `check:registratie`, `check:css`, `check:controls`, `check:taal` | OK |

### In de testinstance, op 390 breed met tikken

Gemeten met Playwright: 390 bij 844, `isMobile` en `hasTouch`, in het donkere en het lichte standaardthema.

**Opstelling:**
- Een nagebootste UniFi Network in `.ha-dev-config` (niet in git), uit dezelfde dump: dezelfde unique_id's,
  translation_keys en entity_id's, en wat in de dump uit stond staat ook hier uit.
- View `modem`, met drie kaarten:
  - modem en router samen;
  - alleen de router;
  - alleen de router op een halve breedte, met `wan_poort: 1`. Die poort staat uit.

**Verse code:** de bundel op schijf begint met `87e0b5c60f32`, en de pagina laadde `?v=87e0b5c60f32`.

| Stap | Modem en router | Alleen router | Poort 1 (half) |
|---|---|---|---|
| begin | 952 | 440 | 632 |
| Diagnose open | 1208 | 440 | 632 |
| modem slecht | 1208 | 440 | 632 |
| router zonder contact, met update | 1208 | 440 | 632 |

- **Hoogtes:** elke hoogte valt op het raster (56 + n × 64).
- **Breedte:** kaart en pagina zijn steeds `scrollWidth` gelijk aan `clientWidth` (372/372, 181/181, 390/390). Geen tegel
  steekt uit.
- **Tikken:** alle vijf met `isTrusted: true`. Annuleren gaf 0 drukken op de herstartknop van het modem, Herstarten precies
  één.
- **Router zonder contact:** de kopregel wordt rood ("Geen contact"), en de firmware "Update beschikbaar 6.1.0" in oranje.
- **Poort 1:** de kaart noemt de drie WAN-sensoren die uit staan.
- **Paginafouten:** geen.
- **De editor** (in een eigen laag, 390/390) toont Router en WAN-poort. In het veld Naam kwam een getypte spatie aan met
  `isTrusted: true`.

**Schermafdrukken** staan hiernaast:
- `donker-begin.png`;
- `donker-router.png`;
- `licht-geen-contact-pagina.png` (de hele pagina);
- `editor.png`.

## Samenvatting

0.151.0 zet de UniFi-router op de modemkaart. Hij staat onder het modem, of is zonder modem de hele kaart. De kaart toont:
- de stand en hoe lang de router aan staat;
- de vertraging naar internet;
- het verkeer en de snelheid van de WAN-poort, met de poortsnelheid naast het abonnement van het modem;
- processor, geheugen en temperatuur;
- de firmware.

Wat uit staat noemt de kaart bij naam. Het rekenwerk is getoetst op de echte dump, en de kaart is gemeten op 390 breed met
tikken, in licht en donker.

## Wat niet lukte

- **Alleen de UDM Pro heeft een standaard-WAN-poort.** Van een andere gateway (UCG Ultra, UDR, UDM SE) is er geen dump.
  Daar kies je de WAN-poort in de editor, en de kaart zegt dat.
- **Niet gezien bij de eigenaar.** De beheersessie zet de router op zijn kaart na de uitrol.
- **Het apparaatveld van Home Assistant** in de editor is niet met een tik bediend. De router is in de proef in de config
  gezet.

## Aannames

- **Kleuren:**
  - vertraging onder 50 ms groen, onder 150 oranje, daarboven rood;
  - processor en geheugen oranje vanaf 90%;
  - temperatuur oranje vanaf 80 °C en rood vanaf 90.

  Dat zijn eigen grenzen, niet die van UniFi.
- **Het abonnement** is de download van het modem (`ds_rate`). Zonder modem wordt de poort nergens naast gelegd.
- **De vertraging van WAN 1** is het gemiddelde van de drie metingen die er zijn.

## `git status --porcelain`

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M src/cards/modem-card.js
 M src/cards/modem-logica.js
 M src/i18n/en/modem.js
?? docs/router-op-de-modemkaart/
?? src/cards/router-logica.js
?? tests/js/router-logica.test.mjs
?? tests/js/vaste-invoer/unifi-udm-pro.json
```
