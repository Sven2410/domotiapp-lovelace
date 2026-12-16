# Weerstation: regen per periode (0.168.0)

## De vraag

Bij een klant stond op de weerstationkaart "Neerslag 140 mm", en dat werd gelezen als de regen van nu. Het was de teller van de Shelly BLU Weather Station (BTHome), die meetelt sinds het station aanging en alleen omhoog gaat. De eigenaar, 16 december 2026, via de beheersessie: *"Wil je de dag neerslag hebben denk ik?"*, met de lijst: laatste uur, 3 uur, 12 uur, 24 uur, 3 dagen en 7 dagen.

## Wat erbij is

Is de neerslagsensor een **teller**, dan is zijn tegel nu een brede tegel:
- bovenaan **Neerslag vandaag**, gerekend vanaf middernacht op de klok van Home Assistant;
- daaronder **1 uur, 3 uur, 12 uur, 24 uur, 3 dagen en 7 dagen**: drie naast elkaar, en zes op een rij vanaf 620 px kaartbreedte.

Een teller is een sensor met `device_class: precipitation` of `state_class: total_increasing`. In Home Assistant is `precipitation` een opgetelde hoeveelheid; een hoeveelheid per uur is `precipitation_intensity`, en die houdt de oude tegel.

De kaart rekent het zelf uit de geschiedenis. Er zijn geen hulpentiteiten nodig, dus het werkt bij elke klant met zo'n teller.
- **Ophalen:** `history/history_during_period` over 7 dagen en een uur, elke vijf minuten. Wat er sindsdien bij kwam, komt uit de stand van nu. De recorder schrijft met vertraging (valkuil 32), en zo hoeft de kaart daar niet op te wachten.
- **Waarom niet de statistiek:** de sensor heeft `state_class: measurement`, en dan houdt Home Assistant geen `change` bij.
- **Alleen stijgingen tellen** (`regenSinds`). Na een batterijwissel begint de teller bij 0; die daling telt niet als min, en de regen daarna telt wel. Een hapering, een daling waarna de teller terugkomt op zijn oude stand, telt niet als een bui van 167 mm.
- **Geen getal ("–")** voor een periode waarvoor de recorder niet ver genoeg teruggaat, en zolang de geschiedenis nog niet binnen is.
- Een tik op de tegel opent de teller, net als voorheen.

De teller zelf staat niet meer op de kaart. Die las als de regen van nu, en daar ging het mis.

De logica staat in `weerstation-logica.js`: `REGEN_PERIODES`, `isRegenteller`, `regenPunten`, `regenSinds`, `vandaagVan` en `regenPerPeriode`.

## Proeven

`tests/js/weerstation-regen.test.mjs`, **NIEUW GEDRAG**, zeven proeven. Op main vallen ze om met `SyntaxError: ... does not provide an export named 'REGEN_PERIODES'`.

De vaste invoer is `tests/js/vaste-invoer/shelly-blu-neerslag-7d.json`: een echte week van de teller, 61 standen van 141,0 naar 167,4 mm, met een bui op de laatste dag. Er staan alleen tijden en waarden in. Daarop zijn de uitkomsten:

| vandaag | 1 u | 3 u | 12 u | 24 u | 3 d | 7 d |
|---|---|---|---|---|---|---|
| 25,7 | 0,0 | 0,4 | 25,6 | 25,7 | 25,9 | 26,4 |

Elk getal is los nagerekend als de stand van nu min de stand aan het begin; er zit geen daling in deze week. De andere proeven dekken:
- een geschiedenis die te kort is;
- een batterijwissel;
- een hapering, ook als die vóór het begin van de periode viel;
- onbereikbaar tussendoor;
- middernacht in UTC en in Amsterdam;
- teller tegenover intensiteit.

JS 2724 groen, Python 1317 groen. Verder groen:
- `verify`;
- `check:taal`, `check:css`, `check:controls` en `check:registratie`.

## Gemeten

Gemeten met Playwright als telefoon: 390 × 844, `isMobile`, `hasTouch` en een echte tik. Ingelogd als dev, op view `kaart-test/weerstation`, met het nagebootste weerstation. De bundel `?v=94ec13fd1b05` was gelijk aan de hash op schijf. Daarna is alleen het versienummer opgehoogd, en dat gaf de hash `a4b9be2b4154`. Het script is `meetregen.cjs`.

Met `nep_weerstation.zet` kreeg de teller de standen 0 → 0,4 → 1,2 → 2,0 → **0** (batterijwissel) → 0,3. Na een herlading stond er:

```
Neerslag vandaag | 2,3 mm
1 uur 2,3 mm   3 uur 2,3 mm   12 uur 2,3 mm
24 uur 2,3 mm  3 dagen 2,3 mm  7 dagen 2,3 mm
```

Dat is 0,4 + 0,8 + 0,8 + 0,3. De daling naar 0 telt niet mee.
- **Breedte:** de tegel liep van x=21 tot x=369, met drie kolommen per rij (32–135, 143–247 en 255–358). `scrollWidth` en `clientWidth` van de tegel waren allebei 346, en van de pagina allebei 390.
- **Tik:** een tik op de kop (`isTrusted: true`) opende het meer-info-venster.
- **Paginafout:** alleen de bekende `addEventListener` uit `app.js` van Home Assistant, die door `serviceWorkers: "block"` komt (valkuil 80).

![De regentegel op 390 breed](regen.png)

## Samenvatting

De weerstationkaart toont bij een neerslagteller niet meer de stand van de teller, maar de regen van vandaag en van het laatste uur, 3 uur, 12 uur, 24 uur, 3 dagen en 7 dagen. De kaart rekent dat zelf uit de geschiedenis, en een batterijwissel of een hapering geeft geen rare getallen. Versie 0.168.0.

## Wat niet lukte

- Niet bij de klant zelf gezien. De beheersessie van die klant kijkt het na de uitrol na.
- Niet op een echte iPhone, alleen in Chromium als telefoon.

## Aannames

- Een sensor met `device_class: precipitation` is altijd een teller die oploopt. Zo staat het in Home Assistant, en zo doet de Shelly het. Een sensor die elke dag zelf naar 0 gaat, telt ook goed: de daling telt niet, en de regen daarna wel.
- 7 dagen past in de standaard bewaartijd van de recorder (10 dagen). Bewaart een klant korter, dan staat er bij 7 dagen "–".

## git status --porcelain

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M src/cards/weerstation-card.js
 M src/cards/weerstation-logica.js
 M src/i18n/en/weerstation.js
?? docs/regen-per-periode/
?? tests/js/vaste-invoer/shelly-blu-neerslag-7d.json
?? tests/js/weerstation-regen.test.mjs
```
