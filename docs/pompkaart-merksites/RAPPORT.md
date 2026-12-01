# De pompkaart: een TinQ of Argos aanvullen vanaf de site van het merk, versie 0.148.0

Op 27 november 2026 vroeg de eigenaar bij een TinQ op de kaart: "waarom geen openingstijden en welke brandstof?".
OpenStreetMap weet bij 1290 van de 4031 stations de openingstijden niet, en bij 2455 de brandstoffen. Sinds 0.144.1 staat
er dan "onbekend". Aanvullen vanaf de sites van de merken lag bij hem, met dit voorstel: op een tik, door de Home
Assistant van de klant, alleen die ene pomp. Daarmee komt er niets van een merk in de openbare repo of in het bestand met
de stations, en dat bestand valt onder de ODbL. Op de afvinklijst van 1 december 2026 zei hij: ja.

## Wat er nu gebeurt

De klant tikt op een TinQ of Argos waarvan iets onbekend is. Er verschijnt "Opzoeken bij TinQ…". Een tel later staan de
brandstoffen en de openingstijden er, als de site van het merk die noemt, met eronder een link "Aangevuld van de site van
TinQ". Vindt de server niets, dan blijft "onbekend" staan en gaat de regel weg. Wat OpenStreetMap wel wist, blijft
staan.

## Hoe

- **De server leest, de kaart niet** (`brandstof_merk.py`, commando `brandstof/station`). De kaart stuurt alleen het
  nummer van het station in `tankstations-nl.json`. Een adres meesturen kan niet: het schema kent alleen `station`.
- **Welke pagina.** Eerst de link uit OpenStreetMap: het nieuwe veld `site`, alleen het pad, en alleen bij de hosts van
  TinQ en Argos. Anders een gok op het patroon van het merk: TinQ `<plaats>-<straat>`, Argos
  `argos-tankstation-<plaats>`. Hooguit twee pagina's per station.
- **Een pagina telt alleen met de postcode van het station erop.** Een gok zonder postcode in OpenStreetMap telt niet.
  Een omleiding naar een andere host wordt niet gelezen.
- **Wat er gelezen wordt:**
  - TinQ: "Service & voorzieningen" (24/7 tanken) en de producten in het blok met de prijzen. De filters bovenaan de
    pagina noemen alle brandstoffen, dus die niet. De pompprijs wordt niet gelezen; de eigenaar wil geen prijs per pomp.
  - Argos: de schema.org-gegevens `GasStation` (`openingHoursSpecification`, `postalCode`) en de "Beschikbare
    producten".
- **Grenzen.**
  - Gevonden blijft een week in de opslag, niet gevonden twee dagen.
  - Een fout wordt niet bewaard; daarna vijf minuten niets.
  - Hooguit 30 pagina's per uur voor de hele installatie, en één tegelijk per station.
  - De opslag overleeft een herstart.
- **Esso doet niet mee.** Zijn site weigert elk automatisch verzoek, ook `robots.txt` (403). Shell heeft alleen een
  app. robots.txt van TinQ en Argos staat de stationspagina's toe.
- **Het bestand met de stations is ververst** (`scripts/tankstations.py`, Overpass, met de hand). Het is van
  2026-12-01, met 4031 stations en het veld `site`.

Wat er te vinden is:

| merk | met link | gok met postcode | niet te vinden |
|---|---|---|---|
| TinQ (377) | 105 | 126 | 146 |
| Argos (176) | 94 | 36 | 46 |

## Proeven

**NIEUW GEDRAG**:
- `tests/test_brandstof_merk.py`: 12 proeven;
- `tests/js/brandstof-merk.test.mjs`: 6 proeven, waarvan 1 REGRESSIEWACHT;
- `tests/test_tankstations.py`: 1 nieuwe proef, en de bestaande kent het veld `site`.

De proefpagina's zijn NAGEBOUWD naar de vorm van de echte, met een verzonnen adres. Er staat geen pagina van een merk in
de repo. Dat de lezers kloppen op de echte pagina's is daarom apart gemeten, op zeven echte pagina's van 1 december 2026
(niet in de repo):

```
argos Limmen        {'postcodes': {'1906BH'}, 'open': '24/7', 'brandstoffen': 'd9'}
argos Gasselternijveen {'postcodes': {'9514BT'}, 'open': '24/7', 'brandstoffen': 'd9a'}
argos Giekerk       {'postcodes': {'9061DA'}, 'open': 'Mo-Fr 07:00-20:00; Sa 08:00-20:00; Su 09:00-20:00', 'brandstoffen': 'd98'}
argos Bergen        {'postcodes': {'1862XD'}, 'open': '24/7', 'brandstoffen': 'd98'}
tinq Rhenen         {'postcodes': {'3911AS'}, 'open': '24/7', 'brandstoffen': 'd98'}
tinq Delfgauw       {'postcodes': {'2645AC'}, 'open': '24/7', 'brandstoffen': 'd98'}
tinq Groningen      {'postcodes': {'9727BE'}, 'open': '24/7', 'brandstoffen': 'd98'}
tinq Leeuwarden     {'postcodes': {'8931BM'}, 'open': '24/7', 'brandstoffen': 'd98'}
tinq (404)          {'postcodes': set(), 'open': '', 'brandstoffen': ''}
```

Tegen de code van 0.147.0 (`git archive main`):
- Python: `ImportError: cannot import name 'brandstof_merk'`;
- JS: 5 van de 6 falen; de REGRESSIEWACHT (een bestand zonder `site`) slaagt.

Alles samen:
- JS: 2629 groen;
- Python: 1285 groen;
- verify, check:css, check:registratie, check:controls en check:taal: groen.

## Gemeten in de testinstance

Na `pm2 restart ha-lovelace` (er is Python veranderd), op `kaart-test/brandstof`. Gemeten op 390 × 844, met `isMobile`
en `hasTouch`, in donker en in licht.

- **Typen.** In het zoekveld getypt met echte toetsen: "tinq akersloot" en "argos appeltern". De spaties kwamen binnen met
  `isTrusted: true`, en alle 33 toetsen waren echt.
- **Tikken.** Getikt op het zoekveld en op de uitkomst, allebei met `isTrusted: true`.
- **De server haalde de pagina's van TinQ en Argos echt op:**

```
→ {type: "domotiapp_lovelace/brandstof/station", station: 864}
← {gevonden: true, bron: "TinQ", url: "https://www.tinq.nl/tankstations/akersloot-dorpsstraat", open: "", brandstoffen: "d98"}
→ {type: "domotiapp_lovelace/brandstof/station", station: 1036}
← {gevonden: true, bron: "Argos", url: "https://www.argos.nl/tankstation/argos-tankstation-appeltern/", open: "24/7", brandstoffen: "d9"}
```

Onder de kaart:

| station | via | wat er staat |
|---|---|---|
| TinQ Akersloot | de link uit OpenStreetMap | "Openingstijden onbekend · Diesel · Euro95 · 98 · Aangevuld van de site van TinQ" (de pagina noemt geen 24/7) |
| Argos Appeltern | de gok, bevestigd door de postcode | "Dag en nacht open · Diesel · Euro95 · Aangevuld van de site van Argos" |

- **Uit de opslag.** De ronde in licht kreeg hetzelfde antwoord met hetzelfde tijdstip (22:17:01). De opslag
  antwoordde dus, zonder dat de server opnieuw ophaalde.
- **Breedte.** Niets steekt uit: het vak is 346/346, de kaart 372/372 en de pagina 390/390. Het zoekveld heeft 16px tekst.
- **Fouten.** Er waren geen fouten op de pagina.
- **Verse code.** Het commando en de tekst "Aangevuld van de site" bestaan alleen in 0.148.0.

## Samenvatting

Tikt een klant op een TinQ of Argos waarvan OpenStreetMap de openingstijden of brandstoffen niet weet, dan leest zijn
eigen Home Assistant de pagina van dat ene station op de site van het merk. De openingstijden of brandstoffen komen dan
op de kaart, met de bron erbij, en het antwoord blijft een week in de opslag. Er staat niets van een merk in de repo. In
het echt gemeten met een TinQ en een Argos.

## Wat niet lukte

- **Esso** doet niet mee: de site weigert automatische verzoeken.
- **Niet elke pomp is te vinden.** Een TinQ of Argos zonder link en zonder postcode in OpenStreetMap is niet te vinden
  (146 en 46). Daar blijft "onbekend" staan.
- **TinQ noemt niet altijd 24/7**, en verder geen openingstijden. Bij TinQ Akersloot blijven de openingstijden dus
  onbekend.
- Niet op een echte telefoon gemeten, wel met het rekenmodel van een telefoon (Playwright).

## Aannames

- Alleen aanvullen wat OpenStreetMap niet weet. Waar OpenStreetMap iets zegt, wordt het niet overschreven, en dan vraagt
  de kaart niets.
- Een week bewaren is vers genoeg voor openingstijden en brandstoffen.
- 30 pagina's per uur is ruim voor een gezin dat tikt, en te weinig om een merk lastig te vallen.

## git status --porcelain

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/__init__.py
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/gegevens/LEESMIJ.md
 M custom_components/domotiapp_lovelace/gegevens/tankstations-nl.json
 M custom_components/domotiapp_lovelace/manifest.json
 M scripts/tankstations.py
 M src/cards/brandstof-kaart.js
 M src/cards/brandstof-logica.js
 M src/i18n/en/brandstof.js
 M tests/test_tankstations.py
?? custom_components/domotiapp_lovelace/brandstof_merk.py
?? docs/pompkaart-merksites/
?? tests/js/brandstof-merk.test.mjs
?? tests/test_brandstof_merk.py
```
