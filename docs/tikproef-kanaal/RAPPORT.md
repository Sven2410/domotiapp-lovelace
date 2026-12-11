# 0.153.1: de tikproef ook voor de gebruiker van Cast

## De vraag

De eerste proef met 0.153.0 op de Nest Hub van de eigenaar, 11 december 2026, via de beheersessie: de kaart stond op de Hub,
maar er kwam geen enkel event binnen. Het log zei:

```
Error handling message: Unauthorized (unauthorized) Home Assistant Cast from ... (Mozilla/5.0 (Fuchsia) ... CrKey/1.56.500000)
```

`fire_event` mag alleen een beheerder, en de gebruiker van Home Assistant Cast is dat niet. De beheersessie vroeg een kanaal
dat een gewone gebruiker mag, met `system_log.write` als terugval, en een regel op de kaart als ook dat geweigerd wordt.

## Wat er gebouwd is

- **Een eigen websocketcommando `domotiapp_lovelace/tikproef`** (`tikproef.py`), dat iedere ingelogde gebruiker mag. Het zet
  hetzelfde event `domotiapp_proef` op de bus, namens wie het vraagt: de context draagt zijn `user_id`. Het uitlezen blijft
  dus hetzelfde. Omdat iedereen het mag, zijn er grenzen:
  - alleen een plat woordenboek, met hooguit 40 sleutels;
  - tekst van hooguit 600 tekens;
  - hooguit 25 per seconde per gebruiker. Wat erboven komt, valt stil weg.
- **Kanalen op volgorde** (`KANALEN` in `tikproef-logica.js`): `eigen`, dan `fire_event` (voor een integratie van vóór
  0.153.1), dan `system_log.write`. Bij `system_log.write` staat elke regel als waarschuwing van `domotiapp.tikproef`, met de
  gegevens als JSON achter `domotiapp_proef`.
  - Weigert een kanaal, dan gaat hetzelfde event over het volgende.
  - Weigeren ze allemaal, dan staat per kanaal de fout in rood op de kaart.
  - Bovenaan de kaart staat welk kanaal werkt ("via eigen").
  - `kanaal: fire_event` of `kanaal: system_log` in de config laat de kaart daar beginnen.

## Bewijs

### Proeven

| Bestand | Wat | Tegen `main` |
|---|---|---|
| `tests/test_tikproef.py`, 3 proeven, **NIEUW GEDRAG** | een gebruiker die alleen mag lezen krijgt `unauthorized` op `fire_event` en zet via het eigen commando het event op de bus, met zijn `user_id`; genest, lijsten, te lange tekst en 41 sleutels geven `invalid_format`; het plafond van 25 per seconde | `ModuleNotFoundError: ... domotiapp_lovelace.tikproef` |
| `tests/js/tikproef-logica.test.mjs`, 3 proeven erbij, **NIEUW GEDRAG** | het bericht per kanaal, het inkorten, de volgorde en waar hij begint | 3 van 10 falen |

| Wat | Uitslag |
|---|---|
| JS | 2676 groen |
| Python | 1293 groen |
| `verify`, `check:registratie`, `check:css`, `check:controls`, `check:taal` | OK |

### In de testinstance, als gewone gebruiker

Ingelogd als het account **Receptie**, dat geen beheerder is (`hass.user.is_admin: false`), net als de gebruiker van Cast.
Het meten ging verder als bij 0.153.0: 390 bij 844, `isMobile` en `hasTouch`, met een echte tik, een veeg (CDP) en een tik op
een tile.
- **Luisteren:** een gewone gebruiker mag `domotiapp_proef` niet volgen. Er luisterde daarom een aparte verbinding als
  beheerder mee.
- **Verse code:** de pagina laadde `?v=5711c15ac90b`, gelijk aan de bundel op schijf.

| View | Op de kaart | Wat er aankwam |
|---|---|---|
| `tikproef` (standaard) | "via eigen · 21 verstuurd", geen fout | alle events op de bus: de tik met click (1 klik), de veeg, de tile (die opent). Elk met de `user_id` van Receptie |
| `tikproef-log` (`kanaal: fire_event`) | "via system_log · 21 verstuurd", geen fout | `fire_event` geweigerd, daarna alles in het systeemlog: één item van `domotiapp.tikproef`, WARNING, `count` 24 |

- Kaart en pagina zijn 372/372 en 390/390, de kaart is 248 hoog, en er waren geen paginafouten.
- **Wat de beheersessie moet weten over `system_log/list`:** dat bewaart per bron alleen de **laatste 5 berichten**. Er
  stonden er 5, terwijl er 24 binnenkwamen. Het hele spoor staat in het logbestand van Home Assistant. Het eigen commando
  heeft dat probleem niet: elk event staat op de bus.

Schermafdrukken hiernaast: `receptie-via-eigen.png` en `receptie-via-system-log.png`.

## Samenvatting

0.153.1 laat de tikproef ook werken voor een gebruiker die geen beheerder is, zoals die van Home Assistant Cast. Dat gaat via
een eigen commando dat hetzelfde event op de bus zet, met `fire_event` en `system_log.write` als terugval en een regel op de
kaart als niets lukt. Gemeten als een gewone gebruiker: via het eigen commando komt alles op de bus, en via de terugval komt
alles in het systeemlog.

## Wat niet lukte

- **De Nest Hub zelf** kan ik hier niet meten. De beheersessie doet dat na de installatie.
- **De twee "Script error."-meldingen** die de beheersessie om 22:44 zag, zijn cross-origin en zonder details. Of ze van ons
  komen, is daaruit niet te zeggen. In de testinstance gaf de kaart geen paginafouten.

## Aannames

- Het eigen commando mag iedereen. Het event heeft een vaste naam, kleine platte gegevens en een plafond. Daarmee kan een
  gebruiker de bus niet volgooien of iets anders laten doen.
- De volgorde `eigen` → `fire_event` → `system_log` houdt het log van Home Assistant schoon zolang het eigen commando werkt.
  Op `fire_event` logt Home Assistant zelf bij elke weigering een fout.

## `git status --porcelain`

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/__init__.py
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M src/cards/tikproef-card.js
 M src/cards/tikproef-logica.js
 M tests/js/tikproef-logica.test.mjs
?? custom_components/domotiapp_lovelace/tikproef.py
?? docs/tikproef-kanaal/
?? tests/test_tikproef.py
```
