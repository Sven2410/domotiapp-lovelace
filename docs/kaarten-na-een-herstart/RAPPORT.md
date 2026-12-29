# Rode kaarten op een wandtablet na een herstart (0.171.0)

## De vraag

De eigenaar, 29 december 2026, via de beheersessie: *"veel klanten hebben na dat HA gerestart wordt na update en vooral op een ipad aan de muur die 24/7 aanstaat dat die kaarten dan allemaal rood zijn. Klanten moeten dan de HA app helemaal afsluiten en dan opstarten en dan zie je alles weer"*. En: *"Ik wil daar een fix voor hebben"*.

Beheer keek bij de eigenaar thuis na, zonder herstart. Alle kaartsoorten stonden in de bundel, alle resources gaven inhoud en er ontbrak geen entiteit. Het speelt dus alleen rond een herstart. Het vermoeden van beheer was dat de pagina laadt voordat deze integratie opgezet is. Dat is nagemeten en klopt.

## Wat er gebeurt

Home Assistant geeft tijdens zijn opstart al pagina's uit, voordat deze integratie opgezet is. In dat venster:

- staat onze lader nog niet in `index.html`, want `add_extra_js_url` draait pas in onze setup;
- geven de lader (`/api/domotiapp_lovelace/loader.js`) en de bundel (`/domotiapp_lovelace/...`) een 404;
- laadt de frontend de Lovelace-resources maar één keer per pagina. In `ha-panel-lovelace` van 2026.8 staat daarvoor een vlag op moduleniveau, en hij probeert het niet opnieuw;
- onthoudt de browser een module die mislukte. Die URL haalt hij in dezelfde pagina nooit meer op (valkuil 81).

Een tablet die de bundel niet in zijn HTTP-cache heeft en in dat venster laadt, houdt dus "Configuratiefout" op elke kaart. Dat duurt tot iemand de pagina herlaadt, en op een tablet in kioskmodus kan niemand dat.

Wat wel goed zat: als een kaart onbekend is, tekent Home Assistant hem opnieuw zodra het element bestaat (`customElements.whenDefined` en dan `ll-rebuild`, in de frontend van 2026.8). Laadt de bundel later alsnog, dan herstellen de kaarten zichzelf.

## Nagespeeld

Het script is `meetherstart.cjs`. Het draait Playwright als tablet (1024 × 768, `isMobile`, `hasTouch`, `serviceWorkers: "block"`, zoals een webview zonder service worker). Het doet `pm2 restart ha-lovelace` en herlaadt de pagina zodra de server er weer is, zoals de app doet als hij terug is. Daarna kijkt het twee minuten lang elke 5 s of `domotiapp-entities-card` bestaat en of er foutkaarten in beeld zijn. Ondertussen vraagt het elke 250 ms de lader en de bundel op, om te zien wanneer de integratie opgezet is.

**Een vers profiel (de bundel niet in de cache), op 0.170.0:**

```
 0.6  server weg
 4.4  pagina geladen                 lader 404, bundel 404   (Home Assistant geeft al pagina's, wij zijn er nog niet)
 5.8  404 /domotiapp_lovelace/domotiapp-lovelace.js?v=edc1e8e2da14   (de resource)
 7.9  lader 200, bundel 200          (de integratie is opgezet)
      verder niets: geen enkel verzoek meer
 9.4 .. 124.5   gedefinieerd: false, foutkaarten: 1 ("Configuratiefout")
```

Het venster was hier 3,5 s. Op een kale testinstance is dat kort. Bij een klant met veel integraties, en na een update, is het langer.

**Met de bundel in de HTTP-cache**, op 0.170.0, ging het goed: de resource kwam uit de cache (`max-age` van een maand). Daarom treft het niet elke tablet. Het treft wel een tablet waarvan de cache de bundel niet meer heeft.

**De modulekaart in Chromium.** Gemeten met `proefmodule.cjs`, met een eigen server die eerst 404 geeft en daarna 200:

```
eerste tag: error  verzoeken 1
tweede tag: error  verzoeken 1          (dezelfde URL, nieuwe <script type=module>: geen verzoek)
import(): fout Failed to fetch dynamically imported module   verzoeken 1
import() met andere query: ok  verzoeken 2
```

## Wat erbij is

**Een startbestand in `/local/`** (`start.py`). Zonder dat bestand is er in dat venster niets van ons dat werkt. `/local/` (de map `www`) zet de frontend van Home Assistant zelf open, in zijn eigen setup, ruim vóór de onze.

Bij elke start schrijft de integratie daar `www/domotiapp_lovelace/start.js`, met een vaste inhoud. Dat bestand registreert ze als **eigen** Lovelace-resource, `/local/domotiapp_lovelace/start.js?v=1`. Het staat naast de resource van de bundel, en die blijft precies zoals SPEC 16.5 hem wil. Het bestand laadt de lader en probeert dat opnieuw zolang die er nog niet is. Elke poging heeft een eigen URL (`?poging=1`, `2`, ...), met 1, 2, 3 ... tot 30 s ertussen, en het stopt na 150 pogingen (ruim een uur).

**De lader probeert de bundel opnieuw** (`BUNDEL_JS` in `loader.py`). De resource van de bundel kan in die pagina al mislukt zijn, en dan helpt alleen een andere URL. De lader probeert daarom tot vier keer opnieuw met `&herkansing=`. Hij doet dat één keer per pagina (`globalThis.__domotiappBundel`): een tweede uitvoering, vanuit het startbestand, vindt de belofte al. `&herkansing=` en niet een tweede `?v=`, want `verouderd.js` leest de hash met `/[?&]v=/`. Een proef bewaakt dat er één staat.

Drie dingen die erbij horen:
- **`/local/` bestaat alleen als de map `www` er was toen de frontend opstartte.** Is hij er niet, dan maakt de integratie hem, maar de resource komt pas bij de volgende start (`local_actief`). Anders gaf elke pagina een 404 in de console.
- **De frontend geeft `/local/` een cache van een maand.** De inhoud ligt daarom vast, met `START_VERSIE` in de URL. Een bewaker eist dat `START_HASH` bij de inhoud hoort.
- **Het bestand is van de integratie.** Wijkt het af, dan zet ze het bij de start terug. Verwijder je de integratie, dan haalt ze het weg, met de map als die leeg is. De map `www` zelf blijft.

## Gemeten na de wijziging

**Een vers profiel, tijdens de opstart:**

```
 3.6  pagina geladen
 4.9  404 /domotiapp_lovelace/domotiapp-lovelace.js?v=edc1e8e2da14      (de resource van de bundel, zoals eerst)
 4.9  200 /local/domotiapp_lovelace/start.js?v=1                         (het startbestand)
 5.0  404 /api/domotiapp_lovelace/loader.js
 6.0  404 /api/domotiapp_lovelace/loader.js?poging=1
 6.7  (de integratie is opgezet)
 8.2  200 /api/domotiapp_lovelace/loader.js?poging=2
10.5  200 /domotiapp_lovelace/domotiapp-lovelace.js?v=edc1e8e2da14&herkansing=1
 8.6  gedefinieerd: false, foutkaarten 1
13.6 .. 123.7   gedefinieerd: true, foutkaarten 0
```

De kaarten kwamen terug zonder dat de pagina herlaadde.

**Een gewone paginalading na de opstart** (`meetgewoon.cjs`, 390 breed): de bundel werd één keer opgevraagd en één keer uitgevoerd. De regel `DOMOTIAPP-LOVELACE` stond één keer in de console. De verzoeken:

```
/api/domotiapp_lovelace/loader.js                          (index.html)
/domotiapp_lovelace/domotiapp-lovelace.js?v=edc1e8e2da14
/local/domotiapp_lovelace/start.js?v=1                     (het startbestand: de lader is er al, geen nieuw verzoek)
/api/domotiapp_lovelace/loader.js                          (verouderd.js leest de hash)
```

Op `home/overview`, waar Home Assistant geen resources laadt, gaat het zoals altijd via `index.html`.

**Een update: de oude bundel in de cache, een nieuwe na de herstart.** De server draaide met hash `edc1e8e2da14`, en op schijf stond de nieuwe bundel (`7270893d1b25`). De tablet laadde eerst gewoon, daarna kwam de herstart:

```
 3.9  pagina geladen (tijdens de opstart)
 4.9  200 /local/domotiapp_lovelace/start.js?v=1
 5.0  200 /domotiapp_lovelace/domotiapp-lovelace.js?v=edc1e8e2da14   (de oude resource, uit de cache)
 5.1  DOMOTIAPP-LOVELACE in de console                              (één keer)
 5.9  404 /api/domotiapp_lovelace/loader.js?poging=1
 8.3  200 /api/domotiapp_lovelace/loader.js?poging=2                 (de lader: er draait al een bundel, dus niets)
 8.9 .. 124.0   gedefinieerd: true, foutkaarten 0
```

Hier kwam een vondst uit. De eerste versie van de lader zou de nieuwe bundel er in deze pagina náást hebben geladen: twee bundels en elke luisteraar twee keer. De lader kijkt daarom eerst of `domotiapp-entities-card` al in `window.customCards` staat. Elke versie van de bundel zet die erin zodra hij draait. Zo'n pagina draait dan de oude bundel tot hij herlaadt, en `verouderd.js` herlaadt hem zoals altijd als hij zichtbaar wordt. Met 0.170.0 ging dat net zo.

## Proeven

`tests/test_start.py` heeft tien proeven. Op main valt het bestand om met `ImportError: cannot import name 'start'`.

**NIEUW GEDRAG**, acht proeven:
- het bestand wordt geschreven, ook zonder de map `www`;
- een gewijzigd bestand wordt teruggezet;
- met `/local/` komt er een eigen resource, en die van de bundel blijft `?v=<hash>`;
- zonder `/local/` komt er geen resource;
- een oude versie wordt bijgewerkt en niet verdubbeld, ook na herladen;
- verwijderen haalt de resource en het bestand weg, en laat `www` staan;
- als schrijven niet lukt, faalt de setup niet;
- de lader probeert de bundel opnieuw onder `&herkansing=`, en niet als er al een bundel draait.

**BEWAKER**, één proef: `START_VERSIE` hoort bij de inhoud.

**REGRESSIEWACHT**, binnen de laderproef: precies één `?v=`.

Vier bestaande proeven zochten de regel `import("…?v=…");` in de lader. Ze zoeken nu `const u="…?v=…";`. Wat ze bewaken blijft hetzelfde: de URL waarmee de lader importeert, is die van de resource.

`tests/conftest.py` stuurt het startbestand in elke proef naar een eigen tijdelijke map (`www_in_tijdelijke_map`). Anders zou het in de `testing_config` van het testpakket komen.

JS 2730 groen en Python 1332 groen. Verder groen:
- `check:taal`, `check:css`, `check:controls` en `check:registratie`;
- `verify`.

## Samenvatting

Een tablet die de pagina laadde terwijl Home Assistant nog opstartte, voordat deze integratie er was, hield rode kaarten tot iemand herlaadde. Sinds 0.171.0 zet de integratie een klein startbestand in `/local/`, dat al vroeg in de opstart te halen is. Dat bestand haalt de kaarten zelf terug zodra de integratie er is, zonder dat de pagina herlaadt. Versie 0.171.0.

## Wat niet lukte

- Niet op een echte iPad of in de companion-app gemeten. Gemeten is in Chromium als tablet, zonder service worker. Dat de modulekaart in WebKit een mislukte module ook onthoudt, is aangenomen. De oplossing werkt in beide gevallen, want elke herkansing heeft een eigen URL.
- Niet bij een klant beproefd. Dat kan pas bij de eerstvolgende herstart na de uitrol. De eerste start na de update zet het bestand en de resource neer. Pas de herstart daarna is beschermd.
- Niet gemeten met een pagina die verbonden bleef tijdens de herstart en daarna niet herlaadde. Daar verandert deze ronde niets: de bundel draait dan al.

## Aannames

- Het rood bij de klanten is deze foutkaart ("Configuratiefout"). Er is geen schermafdruk van een klant gezien. Beheer heeft er een gevraagd.
- Na ruim een uur stopt het startbestand met proberen. Een opstart die langer duurt, is een andere storing.
- Een klant zonder map `www` krijgt de bescherming pas na de tweede herstart na deze update. De meeste installaties met HACS hebben die map al.

## git status --porcelain

```
M  CLAUDE.md
M  custom_components/domotiapp_lovelace/__init__.py
M  custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
M  custom_components/domotiapp_lovelace/loader.py
M  custom_components/domotiapp_lovelace/manifest.json
M  custom_components/domotiapp_lovelace/resource.py
A  custom_components/domotiapp_lovelace/start.py
A  docs/kaarten-na-een-herstart/RAPPORT.md
M  tests/conftest.py
M  tests/test_init.py
A  tests/test_start.py
M  tests/test_taal.py
M  tests/test_thema.py
```
