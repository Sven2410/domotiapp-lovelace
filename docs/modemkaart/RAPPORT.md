# 0.150.0: een kaart voor het kabelmodem

## De vraag

De eigenaar, 6 december 2026, via de beheersessie: *"vraag lovelace om een mooie kaart te maken voor de belangrijke
entiteiten etc. Ook wil ik een afbeelding kunnen toevoegen van het modem."* Het gaat om de integratie
`ziggo_modem` (versie 1.8.1, uit de Marketplace) met een Sagemcom SmartWifi-modem (DOCSIS 3.1). De beheersessie gaf de
entiteiten, hun stand en wat belangrijk is en wat diagnose.

## Wat er gebouwd is

`custom:domotiapp-modem-card`, met het rekenwerk in `src/cards/modem-logica.js`.

- **De kop:** foto of icoon, de naam, en of het internet werkt.
  - De stip is groen als het werkt.
  - Hij is oranje bij een kabelprobleem: "Internet werkt, kabel let op".
  - Hij is rood bij "Geen internet" of "Internetstoring".
  - Eronder staat "Online sinds 5 dagen 21 uur · DOCSIS 3.1".
- **Acht tegels:**
  - signaal (Goed, Matig of Slecht, met "60 van 100");
  - lijn (Stabiel, Licht wisselend of Instabiel);
  - download en upload van het abonnement;
  - signaal-ruis, vermogen ontvangen, vermogen zenden, en de kanalen (32/32, en 6 upstream).
  - Elke waarde heeft een stip in de kleur van de grens die de integratie zelf gebruikt; het getal blijft neutraal.
  - Een tik opent de entiteit.
- **Een melding als het signaal niet goed is:** de vermoedelijke oorzaak ("Mogelijk een probleem met de kabel") met de
  reden en het advies van de integratie.
- **Diagnose,** dicht tot je erop tikt:
  - de fouten OFDM en SC-QAM, en de T3-timeouts, elk als totaal en per uur;
  - de onderbrekingen, de laatste herstart en DOCSIS;
  - de mislukte metingen en de laatste meting.
- **Modem herstarten:** alleen met `herstart: true` (standaard uit), onder Diagnose, en altijd met een vraag ervoor. Het
  haalt het internet in huis plat.
- **De afbeelding:**
  - Er is een standaardfoto van het SmartWifi-modem, die Automatisch kiest op fabrikant Sagemcom en model "SmartWifi
    modem". De foto is van de eigenaar, en hij zei ja op het fotorecht (6 december 2026, via de beheersessie).
  - Een eigen afbeelding gaat voor. Die kies je met de fotokiezer: uploaden of een pad.
  - Met "Geen afbeelding" staat er een nieuw icoon `modem`.
- **De editor:** modem (leeg is het eerste), naam, merk en type, eigen afbeelding, icoon, Diagnose tonen, en de knop
  Modem herstarten.

### Hoe de kaart de entiteiten vindt

De integratie zet geen `translation_key`. De namen komen uit haar eigen vertaling, in de taal die bij de integratie
gekozen is: `sensor.ziggo_modem_signaalkwaliteit` heet in het Engels `..._signal_quality`.

Vast is de `unique_id`, `<config_entry_id>_<sleutel>`. Die staat in `config/entity_registry/list`, waarvoor geen beheerder
nodig is. De kaart haalt dat één keer op, voor alle modemkaarten samen. Lukt dat niet, dan zoekt ze op het einde van de
entity_id, in beide talen. `_status` pakt daarbij niet `_api_status`: de sleutel moet precies achter de config entry
staan.

### Waarom niet op de tekst

"Matig" is in het Engels "Moderate". De kaart rekent daarom met de attributen van de signaalkwaliteit, met dezelfde
regels als `sensor.py` van de integratie:
- de `score`;
- de gemiddelden;
- de fouten per uur;
- `signal_thresholds`.

Zo komen kwaliteit, lijnstabiliteit en oorzaak uit de getallen. De redenen van het kabelprobleem komen uit `reason_codes`.

De uitleg van de integratie zelf staat er alleen als die in de taal van de kaart is. `reden` is Nederlands en `reason` is
Engels.

## Bewijs

### Proeven

`tests/js/modem-logica.test.mjs`, 21 proeven, **NIEUW GEDRAG**. Tegen `main` (`git archive main`) faalt het bestand,
omdat de module niet bestaat:

```
# Error [ERR_MODULE_NOT_FOUND]: Cannot find module '.../src/cards/modem-logica.js'
not ok 1 - .../tests/js/modem-logica.test.mjs
```

De testinvoer `tests/js/vaste-invoer/ziggo-modem-1.8.1.json` is **opgebouwd, geen dump**: zie "Wat niet lukte".

De stand van de beheersessie rekent precies uit zoals de integratie:
- SNR 34 tegen grens 34 geeft -25;
- 269.217 SC-QAM-fouten in 141,55 uur is 1902 per uur, en dat geeft -15;
- samen is dat score 60, "Matig".

Lijn "Licht wisselend" en oorzaak "coax" kloppen ook met wat de beheersessie las.

| Wat | Uitslag |
|---|---|
| JS | 2652 groen |
| Python | 1288 groen (de nieuwe foto in `VASTE_WEBP`) |
| `verify`, `check:registratie`, `check:css`, `check:controls`, `check:taal` | OK |

### In de testinstance, op 390 breed met tikken

Gemeten met Playwright: 390 bij 844, `isMobile` en `hasTouch`, in het donkere en het lichte standaardthema.

**Opstelling:**
- Een nagebootst modem in `.ha-dev-config` (niet in git): hetzelfde domein, dezelfde unique_id's en entity_id's, met de
  stand uit de testinvoer.
- View `modem` op `kaart-test`, met drie kaarten:
  - de eerste met de foto van de eigenaar als eigen afbeelding (via `/local/`) en de herstartknop aan;
  - een zonder afbeelding;
  - een halve breedte, waar Automatisch de standaardfoto kiest.

**Verse code:** de bundel op schijf begint met `f4f8aea78985`, en de pagina laadde `?v=f4f8aea78985`.

| Stap | Kop (donker) | Hoogtes | Kaart en pagina, `scrollWidth`/`clientWidth` |
|---|---|---|---|
| begin | Internet werkt, groen | 568, 568, 952 | 372/372, 372/372, 181/181; pagina 390/390 |
| Diagnose open (tik) | idem | 824, 568, 952 | idem |
| score 30 en kabelprobleem | Internet werkt, kabel let op, oranje | 824, 568, 952 | idem |
| 3 seconden later | idem | 824, 568, 952 | idem |
| internettoegang uit | Geen internet, rood `rgb(208, 59, 59)` | | |

- **Hoogtes:** alle hoogtes vallen op het raster: 568 is 56 + 8 × 64, 824 is 56 + 12 × 64, en 952 is 56 + 14 × 64.
- **Licht:** dezelfde getallen, met de lichte statuskleuren: groen `rgb(10, 138, 10)`, oranje `rgb(148, 98, 0)`, rood
  `rgb(198, 49, 49)`.
- **Tikken:** alle vijf landden waar ze moesten, met `isTrusted: true`. Het ging om Diagnose, Modem herstarten, Annuleren,
  opnieuw Modem herstarten, en Herstarten.
- **Herstarten:**
  - De vraag was "Modem herstarten?".
  - Na Annuleren kwam er geen druk op de knop (`nep_ziggo`: 0).
  - Na Herstarten precies één (`{knop: "reboot"}`).
- **De halve kaart** zet de tegels onder elkaar, vanaf een breedte onder 280. Daarvoor stak een waarde 6 pixels uit
  (79/73).
- **Paginafouten:** geen.

**De editor** is in een eigen laag op 390 breed gemeten (390/390):
- Hij toont de velden en de fotokiezer.
- In het veld Naam is met echte toetsen "Modem boven" getypt. De spatie kwam aan met `isTrusted: true`, en de config
  kreeg `name: "Modem boven"`.

**Schermafdrukken** staan hiernaast:
- `donker-begin.png` en `licht-begin.png`;
- `donker-diagnose.png`;
- `licht-slecht.png`;
- `donker-vraag.png`;
- `editor.png`.

## Samenvatting

0.150.0 brengt de modemkaart:
- of het internet werkt;
- hoe goed het signaal op de kabel is, met de grenzen van de integratie;
- waarom het niet goed is, als dat zo is;
- de foutentellers onder Diagnose.

Er is een standaardfoto van het SmartWifi-modem en een veld voor een eigen afbeelding. Herstarten kan alleen als de
beheerder het aanzet, en altijd met een vraag. Gemeten op 390 breed met echte tikken, in licht en donker. Niets steekt
uit en elke hoogte valt op het raster.

## Wat niet lukte

- **Geen dump van de echte installatie.** Het alleen-lezen uitlezen van de Home Assistant van de eigenaar werd in deze
  sessie geweigerd door de toestemmingscontrole. De testinvoer is daarom opgebouwd uit twee bronnen:
  - de broncode van de integratie (1.8.1: `sensor.py`, `binary_sensor.py`, `entity.py`, `i18n.py`);
  - de stand die de beheersessie doorgaf.
  
  De teksten van de integratie zijn vervangen. Dat de kaart thuis klopt, ziet de beheersessie na de uitgave.
- **De `unique_id` in het echt:** de keten via `config/entity_registry/list` is alleen tegen de nep gemeten. Die geeft
  dezelfde vorm als de broncode. Valt hij weg, dan vangt het einde van de entity_id het op (getoetst).
- **Schermafdrukken van de hele pagina** gaven één keer een te hoge kaart (1336). Zonder die afdrukken bleef elke hoogte
  gelijk, ook drie seconden later. Het hoort bij hoe Playwright de pagina even groter maakt, niet bij de kaart.
- **Het apparaatveld van Home Assistant** in de editor is niet met een tik bediend. Leeg laten (het eerste modem) is
  gemeten.
- **Het naamveld** is een veld van Home Assistant zelf; de lettergrootte daarvan is niet van ons.
- **Een vers browserprofiel** herlaadt na een tel of zes één keer, met dezelfde bundel. Dat is Home Assistant zelf. Het
  meetscript wacht dat af.

## Aannames

- **De grenzen:** als de integratie ze niet meestuurt, gelden die van haar `const.py`: SNR 34, downstream -10 tot +10,
  upstream 52.
- **Herstarten:** standaard uit, zoals de beheersessie vroeg ("liefst niet op de kaart of alleen met bevestiging").
  Sessie vrijgeven, pauzeren en uitgebreide diagnostiek staan er niet op.
- **De uptime** komt uit `uptime_hours`, niet uit de tekst "5d 21u 33m", want die tekst verschilt per taal.
- **De foto:** Automatisch kiest de standaardfoto alleen bij fabrikant Sagemcom en model "SmartWifi modem". Een ander modem
  krijgt het icoon.

## `git status --porcelain`

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/afbeeldingen/iconen.json
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M src/editor/icoon-zoek.js
 M src/i18n/en.js
 M src/icons.js
 M src/index.js
 M tests/test_afbeeldingen.py
?? custom_components/domotiapp_lovelace/afbeeldingen/modems/
?? docs/modemkaart/
?? src/cards/modem-card.js
?? src/cards/modem-logica.js
?? src/i18n/en/modem.js
?? tests/js/modem-logica.test.mjs
?? tests/js/vaste-invoer/ziggo-modem-1.8.1.json
```
