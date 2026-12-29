# CLAUDE.md — DomotiApp Lovelace

Lees dit eerst, daarna `SPEC.md`. Dit bestand gaat over **hoe** we werken;
`SPEC.md` gaat over **wat** we bouwen en is bindend.

En lees daarna `C:\dev\notities\domotiapp-lovelace\waar-gebleven.md`: dat is de
lopende stand — wat er af is, wat er bij de eigenaar ligt, wat er nog beproefd
moet worden. Die map is privé (adressen, entiteiten, klantgegevens mogen daar
wél in) en hoort bijgewerkt te worden zodra er iets af is.

**Waarom die twee bestanden en niet het geheugen van Claude Code:** dat staat in
`~/.claude/projects/...` en is per machine. De eigenaar werkt ook op een MacBook,
en daar is het leeg. Sinds 26 augustus 2026 staat alles wat onthouden moet worden
daarom in git — technische kennis hier, de stand daar.

---

## Werkafspraken

- **Fases met een duidelijk stoppunt.** Elke ronde eindigt met een PR waarin het
  bewijs in de beschrijving staat. Sinds 19 augustus 2026 mag Claude Code die
  zelf mergen, maar **pas als alle CI-checks groen zijn** -- `main` is en blijft
  de laatste geverifieerde staat.
- **Branch per ronde:** `fase-<N>/<korte-naam>`, één PR naar `main`.
- **Een test telt pas als hij aantoonbaar faalt op de code van vóór de fix.**
  Toon dat ook — draai de nieuwe test tegen de oude code en plak de uitvoer.
  Regressiewachten mógen op oude code slagen, maar worden dan expliciet als
  **REGRESSIEWACHT** gelabeld; nieuw gedrag als **NIEUW GEDRAG**.
- **Frontendwijzigingen worden in een echte browser met echte kliks
  geverifieerd** via `claude-in-chrome`. Een synthetisch event bewijst de
  handler, niet de control. **Toon `isTrusted`.**
- **Tekstvelden worden met échte toetsaanslagen geverifieerd**, nooit met
  `.value =` of een programmatisch `input`-event, en **in elk tekstveld wordt
  expliciet een spatie getypt**. Toon `isTrusted` op de keydown van die spatie.
  Dit is geen formaliteit: het naamveld van de config-editor accepteerde een
  fase lang geen spatie, en de meting die dat had moeten vangen gebruikte één
  woord zonder spatie (zie `docs/fase-4b-1/RAPPORT-FIX.md`).
- **Uitlijning en verdeling worden met gemeten posities aangetoond**, niet op
  het oog: lees de `getBoundingClientRect()` van de elementen uit en toon de
  afstanden. Een screenshot laat zien dát iets scheef staat, niet hoe scheef.
- **Bewijs eerst dat je verse code meet.** De service worker wissen is niet
  genoeg. Gebruik `fetch(url, {cache:'reload'})` en vergelijk hash of lengte met
  het bestand op schijf. Toon beide getallen.
- **Geen jsdom-tests die een browser nabootsen.** jsdom stubt `ha-form` volledig
  en beoordeelt de CSS-cascade niet; geen enkele jsdom-test bewijst dat een
  control een klik accepteert of welke kleur er rendert. Pure logica mag wél in
  een gewone unittest (zie `src/apply-scene.js` en `tests/js/`).
- **Elk rapport eindigt met**, in deze volgorde: samenvatting, wat niet lukte,
  aannames (of letterlijk "geen aannames gedaan"), en `git status --porcelain`.
- **Elk rapport gaat óók naar `docs/fase-<N>/RAPPORT.md`** en wordt meegecommit.
  De terminaluitvoer is bij de eigenaar niet betrouwbaar over te nemen; hij
  leest het rapport uit de repo.
- **Alles wat we maken is mobielvriendelijk, en dat wordt gemeten.** De eigenaar, 9 november 2026, met twee
  schermafdrukken van zijn iPhone (een agendaformulier waarvan de tijdvelden over elkaar en over de rand liepen, en een
  menu dat scheef stond): *"Zorg altijd dat als je iets maakt dat het mobile friendly is."* Hij gebruikt de kaarten vooral
  op zijn telefoon, in de app. Dus bij elk scherm, elke kaart en elk menu dat je maakt of aanraakt:
  - meet op 390 CSS-pixels breed, met `isMobile` en `hasTouch` (Playwright), met tikken in plaats van kliks;
  - toon dat niets opzij uitsteekt: `scrollWidth` gelijk aan `clientWidth` van het vak en van de pagina;
  - toon de randen van velden die naast elkaar staan;
  - toon dat een veld met focus minstens 16px tekst heeft, anders zoomt Safari in;
  - voor datum- en tijdvelden ook met `box-sizing: content-box` geforceerd, want zo rekent iOS (valkuil 79). Chrome laat
    het iOS-gedrag niet vanzelf zien.
- **Kleuren lopen via HA-themavariabelen, nooit hardcoded.** Uitzondering:
  iconen mogen vaste kleuren en gradients dragen.
- **Tags en releases zonder `v`-prefix.** Sinds 19 augustus 2026 mag Claude Code
  ze zelf zetten: versie in `manifest.json` omhoog, bundel opnieuw bouwen en
  meecommitten, tag, `gh release create` met de wijzigingen in gewone taal.
  **Mergen mag ook** -- de eigenaar heeft dat op 20 augustus 2026 bevestigd toen
  deze regel de vorige tegensprak. De enige voorwaarde staat hierboven: pas
  mergen als alle CI-checks groen zijn.
- **Klaar en niets te beslissen is uitbrengen, zonder het te vragen.** De eigenaar, 31 oktober 2026: *"ALs je
  niks van mij moet weten dan mag je het altijd uitbrengen."* Dus: CI groen, mergen, tag, release, en daarna
  melden wat er uit is. Dat geldt ook voor een wens die via een andere sessie binnenkwam met zijn eigen woorden
  erbij. Vraag alleen als er echt iets van hem nodig is: een keuze die bij hem ligt, iets dat moeilijk terug te
  draaien is, of een merk of foto waar nog geen toestemming voor is.
- **`SPEC.md` is bindend.** Wijkt een opdracht ervan af, dan wint `SPEC.md` en
  meld je dat. Blijkt `SPEC.md` ergens niet uitvoerbaar of feitelijk onjuist,
  dan **wijzig je hem niet zelf**: melden en stoppen. (Uitzondering: een ronde
  waarin de eigenaar expliciet om een SPEC-correctie vraagt, zoals fase 2b en
  4a-bis.)

---

## Hoe de eigenaar werkt

Overgezet uit het geheugen van Claude Code op 26 augustus 2026: dat staat per
machine en reist niet mee.

**Hij stuurt zijn verzoeken terwijl je al aan het bouwen bent**, in losse
berichten, en hij denkt gaandeweg door. Op 25 augustus 2026 kwamen er elf in één
sessie; op 26 augustus twintig, verdeeld over zes uitgaven.

- **Hij verwacht niet dat je stopt en overlegt.** Noteer wat erbij komt, bouw af
  waar je mee bezig bent, en breng het per ronde uit.
- **Vraag je hem om te prioriteren, dan krijg je "kies zelf, uiteindelijk moet
  alles gemaakt worden".** Dus kies zelf, en zet een fout in bestaand werk vóór
  nieuw werk.
- **Zijn feedback komt in halve zinnen met een schermafdruk.** Kijk naar de
  afbeelding, meet het na in de testinstance, en repareer het in dezelfde ronde.
  Maar **neem de diagnose niet over**: de "shadows" waar hij zijn thema van
  verdacht bleken van ons eigen `--dac-shadow` te komen, en dat kwam pas boven
  water door te meten. Zie valkuil 22.
- **Wat wél werkt:** elke paar rondes een korte tussenstand — wat gemerged is,
  wat klaar is maar nog niet uitgebracht, en wat er nog open staat. Daar
  reageert hij op met de volgende vraag, en dan weet je dat de vorige goed was.
- **Het rapport in `docs/<naam>/RAPPORT.md` is hoe hij het leest.** De
  terminaluitvoer is bij hem niet betrouwbaar over te nemen.

**Waarom dit zo hoort:** hij test alles meteen zelf op zijn eigen installatie.
Een ronde die blijft liggen tot er om overleg gevraagd is, is een ronde die hij
niet kan proberen.

De lopende stand — wat er bij hem ligt, wat er open staat — hoort **niet** in
dit bestand maar in `C:\dev\notities\domotiapp-lovelace\waar-gebleven.md`. Werk
dat bij zodra er iets af is, en push het: die repo is privé en reist mee naar
zijn tweede machine.

---

## Vormregels voor elke kaart

Uitgevochten in de rondes van 17 augustus 2026 en sindsdien niet meer ter
discussie. Ze gelden voor élke kaart, ook een nieuwe. **Stel ze niet opnieuw
voor.**

**Hoogte valt op HA's rasterrijen.** Een rij is 56px met 8px ertussen, dus een
kaart is 56, 120, 184 of 248 hoog — nooit ertussenin. Past iets niet op één rij,
maak er dan twee. Reden: een DomotiApp-kaart naast een Mushroom-kaart in
dezelfde kolom moet één kolom blijven. Zie valkuil 8 en 12 voor hoe dat in de
praktijk misgaat.

**Alleen het icoon draagt de toestand**, niet het hele kaartvlak. Een kolom van
acht aanstaande knoppen wordt anders een muur in plaats van een rij.

**Icoon en kaart zijn twee knoppen.** Tikken op het icoon schakelt de entiteit,
tikken op de kaart doet wat er is ingesteld — meestal navigeren naar een pop-up.
Zo doet hij het ook met zijn Mushroom-tegels: lampje aan zonder de kamer te
openen, of andersom.

**Geen statuskleuren in de kleurkiezer.** Kleur is op deze kaarten identiteit,
geen oordeel. Goed, let op en kritiek blijven van de kaart zelf.

**Geen "kleur volgt toestand"-instelling.** Dat is geen keuze: een knop die er
hetzelfde uitziet of het apparaat aan of uit staat, is kapot. De kleur volgt wat
eraan hangt — een lamp draagt de kleur die hij maakt, al het andere krijgt het
accent.

**Er is geen kleurkiezer meer, op één plek na.** Hij bood eerst negen kleuren
aan, daarna nog twee (Automatisch en Accent), en sinds 0.17.0 geen enkele. De
eigenaar op 26 augustus 2026: *"Nu staat er accent en automatisch. Ik wil gewoon
dat dat helemaal weg is."* Kleur is op deze kaarten identiteit, en de identiteit
is het accent van het merk; een knop die zelf een kleur mag kiezen is een knop
die uit de rij gaat lopen.

De uitzondering is de **afvalkaart**, waar de kleur de bák is -- grijs naast
groen naast oranje is de enige manier om te zien welke er woensdag aan straat
moet. Ook daar staat geen Automatisch en geen Accent: één vakje dat de
systeemkleurkiezer opent, een veld voor wie liever typt, en Wissen. Leeg =
de kaart kiest zelf.

De tweede uitzondering is de **badge** (sinds 0.51.0), en ook daar is de kleur
geen identiteit maar STATUS: een verbruik dat te hoog is, een alarm dat aanstaat.
Hij vroeg er zelf om op 29 september 2026: *"bij die badges kan ik de kleur niet
instellen (...) Alarm badge ook. Uitgeschakeld en ingeschakeld en
deelingeschakeld ook de kleuren in kunnen vullen."* Het is een KEUZELIJST met
vaste namen (`KLEUREN` in `badges/badge-logica.js`: blauw, groen, geel, oranje,
rood, lampkleur, grijs), geen vrije kiezer, en "Automatisch" is blauw -- *"Alle
andere dingen gewoon blauw tenzij anders aangegeven in de GUI."* Een apparaat dat
uit staat blijft ook op de badge gedempt.

**Een `tone` die al in een config staat blijft gewoon getekend**, en een oude
paletnaam houdt zijn eigen vakje met de Nederlandse naam erbij. Hem stil
verbergen zou betekenen dat een dashboard een kleur draagt die nergens meer te
vinden is.

**Tekst verschijnt zoals het is ingetypt.** Geen `text-transform: uppercase`;
het toetsenbord gaf "Woonkamer" en het scherm maakte er "WOONKAMER" van.

**Eigen afbeelding van een entiteit gaat voor het domeinicoon**, en een
zelfgekozen icoon gaat voor allebei.

**Weergave-blokken in editors houdt hij niet.** Instellingen staan op één
niveau; hij haalde ze bij de kopkaart, het afval en de knop expliciet weg.

**Behalve als hij er zelf om vraagt, en dan met een vinkje ervoor.** Op
28 augustus 2026: *"ik wil dat de presets onder een uitklapmenu vallen, dat ik ze
kan aanzetten met 1 vinkje, iets van presets en dan een vinkje er achter -- zo
houd je overzicht op de GUI."* Het verschil met wat hij eerder weghaalde: die
blokken waren een INDELING van instellingen die er toch stonden, dit blok is een
FUNCTIE die je in zijn geheel aan of uit zet. De vorm is: een schakelaar op één
regel, en het uitklapblok eronder alleen als hij aanstaat. Zie `section()` in
`src/editor/base.js` en valkuil 33.

**Een kaart die zijn hoogte aan zijn INHOUD ontleent, hoort een knop te
hebben om dat vast te zetten.** De camerakaart volgt zijn camera, en dat is goed
in een pop-up waar er één staat. Maar in een `horizontal-stack` staan er drie
naast elkaar, en dan is elke andere beeldverhouding een andere hoogte -- gemeld
op 28 augustus 2026 met een schermafdruk: *"de linker onderste camera is groter,
zie je dat?"* Dus: standaard volgen, met een instelling om het gelijk te trekken.
Niet andersom, want een vaste maat snijdt beeld af en dat is een keuze van de
klant.

**Statusregels weglaten als er niets te melden is.** Zijn rolluiken melden niets
terug, en een zin die zegt dat er niets bekend is maakt de rij alleen hoger.
Sinds 0.34.0 mag de statusregel op de rolluikkaart ook met de hand uit, en dan
geldt: **een STORING blijft altijd staan.** "Niet bereikbaar" is geen status
maar een defect, en dat verbergen geeft een kaart die net doet alsof alles in
orde is.

**Behalve waar hij er zelf om vraagt.** Op 15 oktober 2026, met de Miele-kaarten
bij een klant: *"ik wil ook de deurstatus op de wasmachine droger en de vriezer
zien. Ook programma etc"*. Daarom staat sinds 0.71.0 op die kaarten de deur er
ALTIJD, ook dicht, en hebben wasmachine en droger tegels met een streep waar
niets is. Haal dat niet weg met een beroep op de regel hierboven.

### De vormtaal komt van DomotiApp Coach

De tokens staan in
`C:\dev\domotiapp-coach\custom_components\domotiapp_coach\frontend\src\theme.js`.
Dat bestand is de bron; hier staat de samenvatting, niet iets om opnieuw te
bedenken.

Ground `#0c0c0a`, raised `#12120f`, oppervlak wit op 3,8%/7%, inkt `#e8e4de` met
62%/38% ladders, accent `#026fa1` / hi `#198fd9` (ook zijn website-accent).
Radius 20/12/pill.

Twee regels die in dat bestand zelf gemotiveerd staan:

1. **Rood en groen zijn gereserveerd voor status** en staan bewust niet in de
   identiteitskleuren. De categorische set is zon `#dc7300`, huis `#235efa`,
   grid-in `#129be4`, grid-out `#bc10c8`, device-1 `#fd0774`, device-2 `#039580`
   — gezocht op OKLCH-scheiding en kleurenblindheidsafstand tegen `#12120f`.
   Niet vervangen zonder die zoektocht opnieuw te draaien.
2. **Het getal draagt nooit de kleur.** Waarden in neutrale inkt; identiteit zit
   in de icoonchip.

**Geen webfonts.** HA's eigen UI-font, zodat er niets geladen wordt. Previews
gebruiken datzelfde font, anders liegen ze over uitlijning en regellengte.

**Waarom dit alles:** hij bouwt een merk (DomotiTech / DomotiApp) en wil dat een
dashboard als één product leest, niet als zes HACS-kaarten naast elkaar.

### Licht en donker

Sinds 0.54.0 is er een licht thema. Gevraagd op 30 september 2026: *"kan je er
ook nog een light theme van maken? (...) En dan als we de integratie toevoegen
dat je de optie krijgt of light of dark theme of heb je een andere oplossing?"*,
en erachteraan: *"dus met een witte achtergrond moet alles ook mooi zijn"*.

De andere oplossing is dat de kaart het zelf ziet. Er is één keuze bij de
integratie (bij het toevoegen, en daarna onder Configureren → Uiterlijk):
**Automatisch**, **Licht** of **Donker**. Automatisch is de standaard, ook voor
wie al geïnstalleerd had.

| Wat | Waar |
|---|---|
| de twee tokensets | `tokens` en `lichtTokens` in `src/theme.js` |
| de beslissing (zonder DOM, getoetst) | `src/thema-logica.js` |
| meten, het attribuut zetten, de instelling ophalen | `src/thema.js` |
| het attribuut op elke kaart | `dac-thema="licht"` of `"donker"` op de host |
| de instelling op de server | `entry.options["thema"]`, doorgegeven door de lader (`loader.py`) |

**Automatisch leest NIET `hass.themes.darkMode`.** Zie valkuil 63: dat is `false`
voor zijn eigen thema, dat donker is. De kaart meet de tekstkleur van het thema
(`--primary-text-color`, via een meetprop in `themaCss`): lichte tekst is een
donker dashboard.

**Het lichte thema is geen omgekeerd donker.** Een donkere kaart is lichter dan
zijn ondergrond. Een lichte kaart is WIT met een rand, net als een tegel in het
paneel van de Coach. Wat erin ligt (knoppen, pillen) is ook wit met een rand;
een vlak zonder rand krijgt een tint. Accent, status en lampgeel zijn in licht
DONKERDER (het heldere accent haalt op wit 3,1:1, het lampgeel 1,5:1); de
contrasten staan als toets in `tests/js/thema-contrast.test.mjs`. De zes
identiteitskleuren zijn niet aangepast.

**De lichte waarden zijn die van de Coach** (sinds 0.66.0). Gevraagd op
14 oktober 2026 of kaarten en paneel in licht hetzelfde moeten zijn: *"ja
gelijktrekken"*. Het gaat om:
- grond, vlak en rand;
- de inktladder;
- het accent;
- de drie statuskleuren.

Ze staan letterlijk zoals in `lightTokens` van
`domotiapp-coach/.../frontend/src/theme.js`, en de test vergelijkt ze. Tot dan
was het een eigen set, met een zachtgrijs kaartvlak. Eén bewuste afwijking:
geen slagschaduw onder een kaart, ook niet in licht (valkuil 22).

Zes regels voor elke kaart die je schrijft of aanraakt. Regel 1, 2 en 6 bewaakt
`check:css` (bewaker 5 en 6), de rest niet:

1. **Geen `rgba(255, 255, 255, ...)` als tint.** Dat is `rgba(var(--dac-tint),
   ...)`; de tint keert om in licht. Wit over een BEELD of een gekleurd vlak
   mag wel, en staat geteld in de bewaker.
2. **Geen vast `color-scheme`.** Een invoerveld krijgt `var(--dac-scheme)`.
3. **Een slagschaduw onder iets zwevends vermenigvuldigt zijn alfa met
   `--dac-diepte`**: `rgba(0,0,0,calc(.7 * var(--dac-diepte)))`. Op wit is
   dezelfde schaduw een vlek.
4. **Tekst op een accentvlak is `--dac-on-accent` of `--dac-on-accent-hi`**,
   nooit `--dac-ink`: die is in licht donker.
5. **Een lampkleur gaat door `lampkleurCss(rgb, this.licht_, color_mode)`** (of
   `lightTone(st, this.licht_)`). Een lamp die wit licht maakt krijgt in licht
   het lampgeel; een gekleurde lamp wordt donkerder tot hij te zien is.
6. **`var(--dac-surface)` als achtergrond heeft een rand.** In licht is het
   kaartvlak wit, en dan is een vlak zonder rand wit op wit. Een hover zonder
   rand is `var(--dac-hover)` (in donker het kaartvlak, in licht een tint); een
   ander vlak zonder rand `var(--dac-surface-hi)` of `rgba(var(--dac-tint), ...)`.

Wat GEEN `DacCard` is moet het thema zelf volgen: `themaCss` in zijn stijlblad
en `volgThema(this)`. Een scherm dat aan `document.body` hangt doet dat in zijn
`open()`; een lit-element krijgt `MetThema(LitElement)` uit
`src/scene/vormtaal.js`. **Een kiezer in een dialoog van Home Assistant zelf
volgt met `{ alleenMeten: true }`**: die dialoog heeft het thema van Home
Assistant, wat onze instelling ook zegt.

**Het infoscherm doet niet mee** (`static volgtThema = false`). Dat hangt aan
een muur en heeft zijn eigen keuze Uiterlijk in het beheer.

**Donker vastzetten maakt de kaart niet dicht, Licht sinds 0.66.0 wel.** Een
donkere kaart is doorschijnend (wit op 3,8%). Op een lichte pagina is hij dus
niet te lezen, en op een dashboard met een foto als achtergrond komt de foto
erdoorheen; daar is vastzetten voor. Een lichte kaart is sinds 0.66.0 dicht
wit, net als bij de Coach. Licht vastzetten op een donkere pagina geeft dus
een leesbare witte kaart, en op een foto een witte kaart zonder de foto erdoor.
Dat laatste was tot dan juist de bedoeling (de open vraag van 30 september 2026
was of het andersom moest). Het is gevolgd uit "gelijktrekken" en zo aan de
eigenaar gemeld.

**De tokens van de Coach zijn hier letterlijk dezelfde**, in donker en in licht,
op twee dingen na:
- de slagschaduw, die hier in geen van beide staat (valkuil 22);
- de tokens die alleen hier bestaan: `--dac-scheme`, `--dac-diepte`,
  `--dac-on-accent*`, `--dac-knob*`, `--dac-veld`, `--dac-hover` en `--dac-lit`
  in licht.

`--dac-tint` heet bij de Coach `--dac-veil`. Verandert er daar een waarde,
dan hoort hij hier mee te gaan, en dan valt de test in
`tests/js/thema-contrast.test.mjs` om.

### Nederlands en Engels

Sinds 0.81.0 kunnen de kaarten Engels. De eigenaar zei het op 21 oktober 2026,
toen DomotiApp Coach Engels werd. Hoe het werkt, de regels en de woordenlijst
staan in `docs/taal.md`. Voor elke kaart die je schrijft of aanraakt geldt:

1. **Elke tekst die een mens leest gaat door `t()`**, met de Nederlandse zin
   als sleutel: `t("Laden tot {pct}%", { pct })`. Het Engels staat in
   `src/i18n/en/<deel>.js`. Een tabel op modulescope gebruikt `nt()`, en nooit
   `t()`, want bij het laden is de taal nog niet bekend.
2. **Datums en getallen gaan via `locale()`**, nooit met `"nl-NL"` erin en
   nooit met een eigen lijst dagnamen.
3. **`npm run check:taal` hoort groen te zijn**; hij draait in CI. Hij vangt
   een zin in `t()` zonder Engels, maar niet een zin die buiten `t()` staat.
4. **Wat van Home Assistant of de coach komt, vertaal je niet.** Wat
   vergeleken of herkend wordt ook niet.
5. **Een woord met twee betekenissen** krijgt `tc("context", "Stil")`.
6. **Een telling krijgt `tn()`**, met een enkelvoud: `tn(n, "{n} lamp", "{n}
   lampen")`. Geen "lamp(en)".
7. **Tekst van de coach komt alleen op de kaart als hij dezelfde taal spreekt**
   (`spreektAnders` in `coach-logica.js`, sinds 0.83.0). Anders staat er het
   eigen woord bij de stand. De kaart volgt nooit de taal van de coach.

De keuze staat bij de integratie (Uiterlijk, Taal: Automatisch, Nederlands of
English) en reist met de lader mee, net als het thema. De serverkant heeft
`taal.py` met hetzelfde patroon.

---

## Distributie via HACS

**Dit pakket is een INTEGRATIE, geen plugin, en dat scheelt de klant werk.** Het
zet zijn bundel op een eigen URL, meldt hem aan bij de frontend én registreert
hem als Lovelace-resource. De klant hoeft niets toe te voegen.

**`hacs.json` heeft `hide_default_branch: true`, en dan MOET er een
GitHub-release zijn** — zonder release biedt HACS niets aan om te installeren.
Vastgesteld op 18 augustus 2026 bij het opzetten van dit pakket. Tags zijn kaal,
zonder `v`-prefix; HACS pakt de repo-inhoud van de tag, een asset is niet nodig.

**Er is precies één resource-URL, dus één gebundeld bestand.** Daarom `src/`
gesplitst plus een esbuild-stap, en de gebouwde bundel meegecommit — `npm run
verify` bewaakt dat die niet achterloopt op de bron. Uit de tijd dat dit nog een
plugin was: `zip_release: true` werkt daar niet, want HACS registreert dan het
zipbestand zelf als JavaScript-module en er laadt geen enkele kaart.

**Een kaart mag NOOIT gooien in `setConfig`.** Dat draait bij elke toetsaanslag
in de editor, en eenmaal met een lege stub zodra je de kaart uit de lijst kiest.
Gooien geeft dan "Ongeldige configuratie" in plaats van een voorbeeld. Een lege
config toont daarom een uitlegkaart via de `INCOMPLETE`-symbol in `src/base.js`.

**HACS ververst de releaselijst van een eigen repository ongeveer eens per
etmaal.** Een verse tag is bij hem dus niet meteen zichtbaar; hij moet
"Informatie bijwerken" doen in HACS. Vastgesteld op 17 augustus 2026. Dat is
géén reden om minder te releasen — hij vraagt om een uitgave per ronde — maar
wel de reden dat hij soms zegt dat een update er nog niet is terwijl hij er wel
staat. Een release kost hem bovendien een herstart van Home Assistant, want de
bundelhash wordt berekend bij het opzetten van de integratie (valkuil 2).

---

## Omgeving

- Windows 11, PowerShell, `C:\dev\domotiapp-lovelace`. Op de MacBook is het
  `~/dev/domotiapp-lovelace`, en daar draait de testinstance ZONDER Docker --
  zie *Een testinstance zonder Docker* hieronder.
- **Testinstance:** container `ha-lovelace`, compose-project
  `domotiapp-lovelace-dev`, **poort 8127**, image gepind op `2026.8`.
  Config in `.ha-dev-config/` (gitignored).
  De container heette `ha-scene`, net als die van domotiapp-scene, en dan weigert
  Docker de tweede met een naamconflict. Staat `.ha-dev-config/` er nog niet, kopieer
  hem dan uit `domotiapp-scene` (zonder database, logboeken, `deps/` en
  `custom_components/`): daar zitten dezelfde testlampen in, en de ingelogde
  sessie komt mee zodat er geen wachtwoord aan te pas hoeft te komen.
- **De poorten 8123, 8124, 8125 en 8126 zijn bezet door andere projecten en
  mogen nooit gebruikt worden.**
- **De productie-HA (`192.168.1.88:8123`) mag GELEZEN worden als de eigenaar
  erom vraagt, en verder nooit aangeraakt.** Uitlezen gaat read-only over de
  websocket met het token uit `C:\dev\tokens\thuis.txt`; een service aanroepen of
  config wegschrijven is en blijft verboden. Deze regel stond er eerst als
  "ook niet gelezen"; op 20 augustus 2026 heeft de eigenaar hem versoepeld toen
  hij vroeg naar zijn eigen dashboard te kijken. Het tokenbestand heette tot
  26 augustus 2026 `ha-token.txt` en staat sindsdien per installatie in
  `C:\dev\tokens\` (niet in git). Wat er verder over zijn installatie bekend
  is -- dashboards, apparatuur, Music Assistant -- staat in de privérepo:
  `C:\dev\notities\domotiapp-lovelace\`. Hier niet, want deze repo is publiek.
- `C:\dev\_ref\ultimate-scene-card` is uitsluitend leesmateriaal, zonder remote.
  **Nooit in schrijven.** De analyse ervan staat in `INVENTARIS.md`.

### Een testinstance zonder Docker (macOS)

Op de MacBook staat geen Docker, en dat hoeft ook niet: Home Assistant draait
daar gewoon in een virtualenv. Opgezet en gebruikt op 26 augustus 2026; de hele
ronde 0.17.0 is er in een echte browser mee nagemeten.

```bash
python3.14 -m venv venv
./venv/bin/pip install "homeassistant==2026.8.*"
ln -s ~/dev/domotiapp-lovelace/custom_components/domotiapp_lovelace \
      ./config/custom_components/domotiapp_lovelace
./venv/bin/hass -c ./config          # poort 8127, net als in de container
```

Onboarding, de config entry, een lichtgroep en een dashboard gaan allemaal via
de API; er hoeft geen dialoog aan te pas te komen. `/api/onboarding/users` geeft
een `auth_code` die je op `/auth/token` inwisselt, en daarna is het dezelfde
REST- en WebSocket-API als altijd.

Drie dingen die daarbij tijd hebben gekost:

- **De demo-integratie start niet op macOS.** `demo/camera.py` wil
  `libturbojpeg`, die er niet is, en dan valt de HELE entry om -- inclusief de
  demolampen, die je juist nodig hebt. Sjabloonlampen in `configuration.yaml`
  doen hetzelfde werk. En let op: `light: - platform: template` bestaat niet
  meer in 2026.8, het moet onder de eigen `template:`-sleutel.
- **`hass` herstart zichzelf niet.** De service `homeassistant.restart` laat het
  proces afsluiten met code 100 en verwacht iets dat hem weer start. Een lusje
  van drie regels eromheen is genoeg -- zonder dat is je instance na één
  herstartproef weg.
- **Een access token uit de onboarding verloopt binnen het uur.** Loopt een
  `curl` ineens op `401: Unauthorized`, dan is dat het; werk verder vanuit de
  paginacontext (`window.hassConnection`) of haal een nieuw token.

**De Python-tests draaien er ook gewoon** (526 groen op 26 augustus 2026):
`./venv/bin/pip install -r requirements-test.txt` en dan `python -m pytest -q`.
Op macOS is de omweg via Docker uit *Commando's* dus niet nodig; die geldt
alleen voor Windows, waar Home Assistant `fcntl` importeert.

### Een testinstance op de mini-pc (Linux)

Sinds 25 oktober 2026 draait er ook een op de mini-pc, zonder Docker, onder
**pm2** (zoals de andere diensten daar). `pm2 ls` toont hem als `ha-lovelace`;
`pm2 restart ha-lovelace` is daar wat `docker restart ha-lovelace` op de pc is.

| Wat | Waar |
|---|---|
| Python 3.14 en Home Assistant 2026.8.1 | `~/ha-lovelace-test/venv` (Debian heeft 3.13, en 2026.8 wil `>=3.14.2`; 3.14 komt van `uv`, in `~/ha-lovelace-test/uv-env`) |
| de config | `.ha-dev-config/` in de repo, net als op de pc |
| onze integratie | een symlink in `.ha-dev-config/custom_components/`, net als de mount van de container |
| het log | `.ha-dev-config/home-assistant.log`, of `pm2 logs ha-lovelace` |

`.ha-dev-config` kwam uit de back-up van de pc op de NAS (de share
`DomotiApp`, gekoppeld op `/mnt/DomotiApp`, de map van de pc), zonder
`deps`, `.cache` en logboeken: alle nagebootste apparaten, accounts en het
dashboard `kaart-test` kwamen zo mee.

Twee dingen die tijd kostten:

- **De poort staat sinds 2026.8 in `.storage/http`, niet in de YAML.** Een
  `http: server_port:` in `configuration.yaml` wordt na de overstap
  (`yaml_migration_done`) stil genegeerd. Zonder Docker vertaalt niemand 8123
  naar 8127, dus de eerste start stond op **8123** -- een poort die niet van
  ons is. Zet `server_port` in `.storage/http` terwijl hij stilstaat.
- **`segno` hoort in de venv** (voor de nagebootste UniFi). In de container
  stond hij in `deps`; zonder hem start de entry Nep-UniFi niet.

Er is geen `ffmpeg` en geen `libturbojpeg`: de demo-camera's starten wel, maar
met een fout in het log. Dat raakt geen kaart.

**De Python-tests draaien hier rechtstreeks**, in dezelfde venv (de
testpakketten pinnen dezelfde Home Assistant): 903 groen in 16 seconden op
25 oktober 2026.

```bash
~/ha-lovelace-test/venv/bin/python -m pytest -q -n 4
```

De melding "Unable to locate turbojpeg library" in die uitvoer is een
waarschuwing, geen fout.

**`npm test` draait hier niet:** Node 20 vult de glob in `package.json` niet in
("Could not find"), en CI draait 24. Gebruik:

```bash
node --test $(find tests/js -name '*.test.mjs')
```

Meten zonder Chrome van de eigenaar kan met Playwright headless, met een token
uit de inlogstroom van de API in `localStorage.hassTokens` (`addInitScript`).
Het wachtwoord staat in `INLOG.md` en wordt door het script gelezen, nooit
getoond.

### Testmateriaal in `.ha-dev-config`

Vier testlampen die samen de vier lampsoorten uit SPEC 6 dekken, plus één
lamp waarvan de beschikbaarheid te schakelen is:

| Entiteit | `supported_color_modes` |
|---|---|
| `light.test_lamp_aanuit` | `["onoff"]` |
| `light.test_lamp_dim` | `["brightness"]` |
| `light.test_lamp_kleurtemp` | `["color_temp"]` |
| `light.test_lamp_rgb` | `["rgb"]` |
| `light.test_lamp_kleur_en_wit` | `["color_temp", "hs"]` — kan **allebei**; toegevoegd in fase 10 voor de keuze Kleur/Wit (SPEC 6.5) |
| `light.test_lamp_wegvallend` | `["brightness"]`, wordt `unavailable` als `input_boolean.lamp_bereikbaar` uit staat |

Light groups (config-entry-helpers, dus in `.storage`, niet in YAML):

| Groep | Leden | Waarvoor |
|---|---|---|
| `light.lampen_slaapkamer` | drie demolampen | de oorspronkelijke groep van de eigenaar — **niet wijzigen** |
| `light.testlampen` | de vijf testlampen | het normale geval |
| `light.lege_groep` | geen | SPEC 13.3 |
| `light.offline_groep` | alleen `light.test_lamp_wegvallend` | SPEC 13.6, "alle lampen offline" |
| `light.fase_10_groep` | `kleur_en_wit`, `kleurtemp`, `dim` | een lamp die allebei kan naast een die er één kan — de keuzeknoppen uit SPEC 6.5 |

Sinds 28 augustus 2026 staan er zes **sjabloon-bewegingsmelders** in
`configuration.yaml`, die samen de zes soorten van de cameratijdlijn dekken:
`binary_sensor.persoon_oprit`, `auto_oprit`, `huisdier_tuin`, `deurbel`,
`slot_voordeur` en `beweging_tuin`. Ze staan altijd op `off`; hun GESCHIEDENIS is
met de hand in `home-assistant_v2.db` gezet (container stoppen, `states_meta` en
`states.last_updated_ts` bijwerken, container starten), zodat er een hele dag
te meten valt. Aanzetten voor een proef kan met `POST /api/states/<id>` -- dat
overschrijft de sjabloonwaarde tot de volgende herstart, en het levert een echte
regel in de recorder op.

Sinds 25 augustus 2026 staan er ook helpers voor de keuzelijst, de tabbladen en
de vaatwasser. Allemaal met de hand aangemaakt via de websocket
(`input_select/create` en zo); ze staan in `.storage` en dus niet in git.

| Helper | Waarvoor |
|---|---|
| `input_select.testmodus` | Thuis / Weg / Nacht / Vakantie — de keuzelijst op de entiteitenkaart |
| `select.speed` | bestond al (demo-integratie), een tweede keuzedomein naast `input_select` |
| `input_select.vaatwasser_status` | Ready / Run / Pause / Finished / Inactive — de hele rangorde van de vaatwasserkaart |
| `input_select.vaatwasser_programma` | Eco 50°C / Speed 60°C / Intensief 70°C / Voorspoelen |
| `input_number.vaatwasser_rest` | resterende tijd in minuten |
| `input_number.vaatwasser_voortgang` | 0-100, voor de voortgangsbalk |
| `input_boolean.vaatwasser_klep` | de klepsensor, om de rangorde te toetsen |
| `input_boolean.vaatwasser_slim` | de slimme-sturingsknop |
| `input_button.vaatwasser_start` / `_stop` | de twee knoppen |

In `.ha-dev-config` stond nog een Lovelace-resource naar
`/domotiapp_scene/domotiapp-scene-card.js` — die integratie staat hier niet, dus
hij gaf 503. Zolang de service worker een kopie had, viel dat niet op; zodra die
gewist wordt (valkuil 15) breekt hij het laden van de views. Op 26 augustus 2026
uit de resourcelijst gehaald.

Het testdashboard heet **`kaart-test`**. De view `navbalk` is de werkbank: die
wordt per ronde opnieuw ingericht via `lovelace/config/save`.

Sinds 30 september 2026 staat er ook een view **`thema`** in: 36 kaarten, van
elk type minstens één, om licht en donker naast elkaar te zetten. Hij leunt op
een paar nagebootste toestanden (`sensor.test_gft`, `sensor.test_printer_status`,
`binary_sensor.test_rook` en zo) die met `POST /api/states/<id>` gezet zijn en
een herstart van de container niet overleven; de kaarten tonen dan "niet
bereikbaar", en dat is geen fout van de kaart.

Sinds 19 oktober 2026 staat er ook een view **`iconen`**: dezelfde kaarten als
`thema`, maar met `mdi:sofa` op elke plek waar een icoon gekozen kan worden.
Erboven staan vriezer, koelkast, stofzuiger, boiler en airco met datzelfde
icoon. Daarmee meet je een icoon van Home Assistant op elke plek tegelijk;
zie valkuil 77.

Sinds 12 oktober 2026 staat het infoscherm er ook zoals bij een klant: twee
dashboards en drie soorten accounts.

| Wat | Waarvoor |
|---|---|
| dashboard `infoscherm-wachtkamer` | het scherm, in de zijbalk; standaard voor het iPad-account |
| dashboard `infoscherm-beheer` | de beheerkaart, NIET in de zijbalk, "Alleen beheerder" uit |
| account `dev` | de beheerder (installateur) |
| account `Receptie` (inlognaam `receptie`) | een gewone gebruiker |
| account `iPad wachtkamer` (inlognaam `ipad`) | een gewone gebruiker, aangewezen als kioskaccount (`kiosk_users` in BEIDE beheerkaarten, anders zet de ene het terug zodra een beheerder de andere opent) |

Sinds 13 oktober 2026 hebben beide beheerkaarten ook `climates` (om dezelfde
reden in BEIDE): de demo-airco's `climate.hvac`, `climate.ecobee` (een bereik
in plaats van een doel, en `heat_cool` naast `auto`), `climate.heatpump`
(alleen verwarmen) en `climate.kantoor_raam`. Die laatste is NAGEBOOTST met
`POST /api/states` en de attributen van de echte MELCloud-dump
(`tests/js/vaste-invoer/melcloud-home-airco.json`): hij tekent, maar is niet
te bedienen, en een herstart haalt hem weg. Het infoscherm heeft een blok
Klimaat, en `kaart-test` een view `airco` met de airco-kaart van alle vier.

Sinds 15 oktober 2026 staat er een **nagebootste Dreame** in
`.ha-dev-config/custom_components/dreame_vacuum/` (niet in git), voor de
robotstofzuigerkaart. Hij speelt de twee dumps uit
`tests/js/vaste-invoer/dreame-*.json` na:
- de robots: `vacuum.x50_ultra_complete` en `vacuum.dreame_boven`;
- dezelfde entity_id's, `translation_key`'s, toestanden en attributen;
- het domein `dreame_vacuum`, zodat ook de dienst `vacuum_clean_segment`
  bestaat.

Hij doet de bediening na: starten, pauzeren, terug (na acht tellen in het
station), kamers, CleanGenius (dan gaan stand, zuigkracht en dweilen op
`unavailable`) en de drie stationknoppen. Elke aanroep komt als gebeurtenis
`nep_dreame` op de bus; zo meet je wat de kaart vroeg. De plattegrond is een
getekende nep, niet de geometrie uit de dump. `kaart-test` heeft een view
`stofzuiger` met beide robots en een demo-stofzuiger (een ander merk). Zie
valkuil 72 voor het versienummer in zijn manifest.

En een **nagebootste LG-boiler** in `.ha-dev-config/custom_components/nep_lg/`
(ook niet in git), voor de warmtepompboilerkaart. Hij heeft de vijf entiteiten
uit `tests/js/vaste-invoer/lg-wh27s.json`, met dezelfde entity_id's,
`translation_key`'s, fabrikant (LGE) en modelcode. Het domein is eigen, niet
`lg_thinq`, want dat is een integratie van Home Assistant zelf. De
watertemperatuur loopt naar het doel (in Turbo sneller) en koelt een graad per
minuut af als het doel lager staat. Aanroepen komen als `nep_lg` op de bus.
De GESCHIEDENIS van `sensor.water_heater_current_temperature` (een dag met een
douche om 7 uur) is met de hand in `home-assistant_v2.db` gezet, net als bij de
bewegingsmelders. Op `kaart-test` staat een view `boiler`.

De **nagebootste coach** (`.ha-dev-config/custom_components/domotiapp_coach/`,
niet in git) heeft sinds 15 oktober 2026 twee thuisbatterijen:
- "Thuisbatterij": een die de coach stuurt;
- "Accu schuur": een die hij ALLEEN UITLEEST, zoals een Growatt bij coach
  0.123.0. Die heeft `alleen_lezen: true` en `capaciteit: 15.3`, en zijn
  `entiteiten` wijzen naar het apparaat "Growatt omvormer". Dat apparaat heeft
  de sensoren uit de echte dump, met dezelfde eenheden (% en kW).

Een ontlaadbeurt zet je met `POST /api/states/sensor.growatt_omvormer_accu_ontladen_kw`
(met de attributen erbij). Op `kaart-test` staat een view `batterij` met allebei,
ook een halve breedte. Kies op een batterijkaart altijd `coach_device`: met twee
batterijen zegt een kaart zonder keuze "Kies in de editor".

Sinds 6 december 2026 staat er ook een **nagebootste UniFi Network** in `.ha-dev-config/custom_components/unifi/` (niet in git;
het domein van de echte, die hier niet gebruikt wordt, met versie `9.0.0`): de Dream Machine Pro uit
`tests/js/vaste-invoer/unifi-udm-pro.json`, met dezelfde unique_id's, translation_keys en entity_id's, en wat in de dump uit stond
staat uit. Dienst `unifi.zet` (`{entity_id, state, attributes}`). Hij staat op view `modem`.

Sinds 11 december 2026 staan er ook views `tikproef`, `tikproef-aan` en `tikproef-log` (begint bij `fire_event`, zodat een gewone gebruiker de terugval naar `system_log` ziet) op `kaart-test`: de tikproef (zonder en met `verberg_touch_controls`) naast een tile van Home Assistant. Een nagemaakte laag van Cast meet je met een init-script dat een `<touch-controls>` over het scherm zet, in een shadow root.

Sinds 6 december 2026 staat er ook een **nagebootst Ziggo-modem** in
`.ha-dev-config/custom_components/ziggo_modem/` (niet in git; hetzelfde domein als de echte, versie `9.0.0` om valkuil 72),
naar de vorm van ziggo_modem 1.8.1: dezelfde unique_id's en Nederlandse entity_id's, de stand uit
`tests/js/vaste-invoer/ziggo-modem-1.8.1.json`. De dienst `ziggo_modem.zet` (`{sleutel, state, attributes}`) zet een waarde,
een knop komt als `nep_ziggo` op de bus. Op `kaart-test` staat een view `modem`. Een foto in `.ha-dev-config/www/` is pas na een
herstart onder `/local/` te zien.

Sinds 31 oktober 2026 staat er ook een **nagebootst weerstation** in
`.ha-dev-config/custom_components/nep_weerstation/` (niet in git), naar de dump in
`tests/js/vaste-invoer/shelly-blu-weerstation.json`, met ook de twee sensoren die
allebei "Speed" heten. De dienst `nep_weerstation.zet` zet een waarde
(`{speed: 8, speed_2: 14, moisture: true}`). De geschiedenis van de luchtdruk is met de
hand in `home-assistant_v2.db` gezet. Op `kaart-test` staat een view `weerstation`.

Sinds 8 november 2026 staat er ook een view `nieuws` met twee nieuwskaarten en een navigatiebalk met het icoon `nieuws`; die
haalt het echte nieuws van internet op.

Sinds 8 november 2026 staat er ook een view `agenda` met de agendakaart (60 dagen vooruit), en via die kaart toegevoegd: de Lokale agenda `Werk Bram` en de Externe agenda `Feestdagen NL` (de openbare Google-agenda met Nederlandse feestdagen; haalt van internet). Apple iCloud is alleen met een verzonnen account geprobeerd.

Sinds 23 november 2026 staat er ook een Lokale agenda `calendar.afval` met ophalingen (de soort als titel), en een view
`afvalagenda` met twee afvalkaarten en een meldingenkaart (`id: afval-agenda`) die hem als bron hebben.

Sinds 8 november 2026 staat er ook een view `overzicht` met de overzichtskaart, en een Lokale agenda `calendar.gezin` met
afspraken voor die kaart (in `.storage`). De afvalsensoren, de lekkage in de kelder en de personen thuis zijn er met
`POST /api/states` gezet en zijn na een herstart weg.

Op `kaart-test` staat sinds 31 oktober 2026 ook een view `favorieten`. De automatiseringskaart op view `automatisering`
heeft de demo-rolluiken `cover.hall_window`, `cover.kitchen_window` (geen stand) en `cover.living_room_window`.

Sinds 31 oktober 2026 staat er ook een **nagebootst groot huis** in `.ha-dev-config/custom_components/nep_huis/` (niet in
git): 55 dimbare lampen in 21 ruimtes, als `light: - platform: nep_huis` in `configuration.yaml`. De ruimtes staan in het register, gezet
via de websocket; negen lampen staan in de ruimte `Buiten`, de lampen in `Oprit` en `Gevel` tellen met opzet niet als buiten. Op `kaart-test` staat een view `huis`, met de automatiseringskaart
zoals bij een klant. Daarop meet je de zoekbalk, de ruimtes en de vinkjes.

Sinds 2 november 2026 staat er ook een **nagebootste Music Assistant** in
`.ha-dev-config/custom_components/music_assistant/` (niet in git; hetzelfde domein als de echte, die hier niet staat, met versie
`9.0.0` om valkuil 72): `music_assistant.search` met een antwoord in emmers, de entiteitsdienst `music_assistant.play_media`, en twee
spelers met `mass_player_type`, `media_player.keuken` en `media_player.badkamer`. Elke aanroep komt als `nep_ma` op de bus. De
automatiseringskaarten op `kaart-test` hebben die twee als `speakers`, en sinds 3 november 2026 de lichtsterkte van het nagebootste
weerstation als `lichtsensor` (`sensor.weather_station_illuminance`; schemer nadoen met `nep_weerstation.zet {illuminance: 30}`), en
de demo-`cover.kitchen_window` als zonnescherm met `wind_sensor: sensor.weather_station_speed_2` (m/s; storm met `{speed_2: 10}`). Het bibliotheekdeel van de mediakaart werkt er niet mee:
dat gaat via de client van de echte integratie.

Sinds 31 oktober 2026 staat er ook een **nagebootste Atlantic** in
`.ha-dev-config/custom_components/nep_atlantic/` (niet in git), naar de dump in
`tests/js/vaste-invoer/cozytouch-atlantic-airco.json`: geen `hvac_action`,
`current_temperature` altijd `null`, `temperature` `null` bij uit en fan_only, een doel per
stand, en lamellen die vanzelf meegaan. Op `kaart-test` staat een view `atlantic`.

Sinds 15 oktober 2026 staat er ook een **nagebootste Miele** in
`.ha-dev-config/custom_components/nep_miele/` (niet in git), voor de
programmakaart en de vriezerkaart. Hij speelt de dump uit
`tests/js/vaste-invoer/miele-was-droog-vries.json` na:
- **Apparaten:** een wasmachine (WWI880), een droger (TWH780WP) en een
  vriezer (FNS 7710 E). Sinds 18 oktober 2026 ook een koelkast (K 7747 C,
  uit `tests/js/vaste-invoer/miele-koelkast.json`), met `climate.koelkast`
  van 3 tot 9.
- **Zelfde vorm als de dump:** dezelfde entity_id's, `translation_key`'s en
  opties, en `model` en `model_id` zoals Miele ze zet. De spookzones van
  vriezer en koelkast zitten er ook in, op -328 zoals Miele ze sinds
  18 oktober 2026 meldt.
- **Vertalingen:** de map `translations/` is gekopieerd uit de echte
  integratie in de container. Daardoor zegt Home Assistant "Katoen" en
  "Wassen".
- **Knoppen:** start, pauze en stop zijn alleen beschikbaar als het kan, zoals
  bij Miele. Starten kan alleen met "start op afstand" aan.
- **Een lopend programma** telt versneld af: een minuut per 10 seconden.
- **Toestanden zetten:** met de dienst `nep_miele.zet`, met `apparaat` erbij,
  bijvoorbeeld `{apparaat: "wasmachine", status: "programmed", programma:
  "cottons", rest: 90, op_afstand: true}`. Elke aanroep komt als `nep_miele` op
  de bus.

Op `kaart-test` staat een view `miele`, met een sectie Koelkast.

De **nagebootste coach** heeft sinds 16 oktober 2026 ook een wasmachine
(`was.py`, met de entity_id's uit de dump van coach v0.128.0). De dienst
`domotiapp_coach.mag_sturen {aan}` zet het vinkje "mag sturen". Op view
`miele` staat een tweede wasmachinekaart met de coach aan.

Sinds 16 oktober 2026 staat er ook een **nagebootste UniFi** in
`.ha-dev-config/custom_components/nep_unifi/` (niet in git), voor de wifikaart:
twee netwerken ("Gastnetwerk" en "Kantoor"), elk een apparaat met model "UniFi
WLAN" en een `image` met `translation_key: wlan_qr_code`, een PNG van `segno`
op schaal 4, net als UniFi zelf (`image.gastnetwerk_qr_code`). De dienst
`nep_unifi.nieuw_wachtwoord` (`netwerk: gast`) maakt een nieuw wachtwoord, en
dus een nieuwe code. LET OP: `import segno` alleen is niet genoeg, het is
`from segno import helpers`. Op `kaart-test` staat een view `wifi`, en het
wifiblok staat op het scherm waar het afvalblok stond (4,4).

Sinds 16 oktober 2026 staan er twee **Lokale agenda's** als ruimtes:
`calendar.spreekruimte` en `calendar.kleine_vergaderruimte` (aangemaakt met de
config flow van `local_calendar`, dus in `.storage`). Ze staan als `rooms` in
BEIDE beheerkaarten, om dezelfde reden als `kiosk_users`. De code om op het
scherm te boeken is in de testinstance `4821`. Het blok Ruimtes staat op het
scherm op 4,2 (2×2); het afvalblok is daarvoor een rij gezakt. De demo-agenda's
`calendar.calendar_1` en `_2` nemen geen boekingen aan: goed om de uitleg
"Kies een Lokale agenda" te zien.

De wachtwoorden staan in `.ha-dev-config/INLOG.md`. Inloggen als een van hen
gaat met `dev/inlog_als.py`, elk op een eigen origin
(`http://receptie.localhost:8127`, `http://ipad.localhost:8127`): de tokens
staan in `localStorage`, en dat is per origin. Zo staan alle drie naast elkaar
in één browser, zonder dat een wachtwoord in het gesprek komt.

In `.ha-dev-config/themes/kopo.yaml` staat het thema van de eigenaar (niet in
git). Home Assistant omzetten gaat zonder dialoog, vanuit de pagina:

```js
document.querySelector("home-assistant").dispatchEvent(new CustomEvent("settheme",
  { detail: { theme: "KOPO" }, bubbles: true, composed: true }));   // zijn thema
// { theme: "default", dark: false } is het lichte standaardthema, dark: true het donkere
```

---

## Commando's

```bash
npm run build              # bundelt src/ -> custom_components/.../frontend/
npm run verify             # faalt als de gecommitte bundel afwijkt van de bron
npm run check:registratie  # bewaakt de registratieregel (zie valkuil 1)
npm run check:css          # hover, backticks in CSS, kleuren die alleen in donker kloppen
npm run check:controls     # elk select-element in de wekkereditor in een .vak
npm test                   # JS-unittests (node --test), geen jsdom
```

**Python-tests draaien niet op Windows** — Home Assistant importeert `fcntl`.
Draai ze in Linux:

```bash
MSYS_NO_PATHCONV=1 docker run --rm -v "C:/dev/domotiapp-lovelace:/app" -w /app \
  python:3.14-slim sh -c "pip install -q -r requirements-test.txt && python -m pytest -q"
```

CI draait bundelvergelijking, registratieregel, `check:controls`, `check:css`,
de JS-tests en de Python-tests. **Draai ze vóór een PR allemaal lokaal**: op
29 september 2026 viel `check:controls` in CI om omdat hij niet in dit rijtje
stond -- hij telt `<select` in de bron, ook in een commentaar.

---

## Hoe de integratie in elkaar zit

Dit pakket is sinds 18 augustus 2026 **de plek waar alles in zit**: alle
kaarten, de scenekaart (uit domotiapp-scene) en de wekkerkaart (uit
domotiapp-alarm), in één bundel, geleverd door één integratie. Bevestigd door de
eigenaar op 20 augustus 2026: **er komt geen kaart meer bij in een losse repo.**
Start een sessie gerust in een oude map — het werk gebeurt alsnog hier.

**De laadroute is die van de wekker.** Een lader onder `/api/` met een VASTE URL
die de bundelhash in zijn *antwoord* geeft. Een gehashte URL rechtstreeks in
`index.html` overleeft HA's service worker niet. Zie ook valkuil 2 en 15.

**En een startbestand in `/local/`** (sinds 0.171.0, `start.py`). Een tablet die de pagina laadt terwijl Home Assistant
nog opstart, vóór deze integratie opgezet is, kreeg een 404 op de bundel en hield "Configuratiefout" op elke kaart tot
iemand herlaadde (de eigenaar: "vooral op een ipad aan de muur"). De integratie schrijft daarom `www/domotiapp_lovelace/start.js`
met een vaste inhoud, en zet het als EIGEN resource naast die van de bundel (die blijft zoals SPEC 16.5 hem wil). Het
probeert de lader tot hij er is (`?poging=`); de lader probeert de bundel opnieuw onder `&herkansing=`, behalve als er al
een bundel draait (`domotiapp-entities-card` in `customCards`: na een update komt de oude soms uit de cache). Home Assistant
tekent de kaarten opnieuw zodra het element bestaat. Alleen als `/local/` uitgegeven wordt (de map `www` bestond bij
het opstarten); verandert `START_JS`, dan gaat `START_VERSIE` omhoog (cache van een maand). Zie valkuil 81.

**De integratie levert ook afbeeldingen mee** (sinds 0.56.0): de map
`custom_components/domotiapp_lovelace/afbeeldingen/` staat op
`/domotiapp_lovelace/afbeeldingen/`, zonder inloggen, zodat een beheersessie ze
in een dashboard kan zetten zonder dat er iets in `/config/www` hoeft:
`achtergrond.png` (de zwarte achtergrond van het DomotiApp-dashboard) en sinds
0.57.0 vijf competitielogo's. **Die adressen staan in dashboards van klanten:
nooit hernoemen of weghalen, alleen aanvullen** (`VASTE_NAMEN` in
`tests/test_afbeeldingen.py`). Zonder cacheheaders, met opzet: de bundel krijgt
een nieuwe `?v=`, deze adressen niet. De logo's zijn merken van derden in een
publieke repo; de eigenaar heeft daar op 7 oktober 2026 bewust ja op gezegd.
Vraag het opnieuw voordat er een merk BIJ komt.

**En vijf sensoren** (sinds 0.57.0, `sensor.py`): `sensor.eredivisie`,
`premier_league`, `bundesliga`, `la_liga` en `formule_1`, toestand de naam en het
logo als `entity_picture`, voor de sportpop-up. Altijd aan, zijn keuze. Is de
entity_id al bezet (bij de oude installaties een sjabloonhelper), dan maakt de
integratie hem NIET -- geen `_2` ernaast -- en meldt ze het in het log en onder
Reparaties (`competities_bezet`). Weghalen van zo'n helper is iets bij de
klant, en dus voor een beheersessie, niet voor ons.

**Configureren begint met een menu** (sinds 0.54.0): *Uiterlijk* en *Opgeslagen
scenes opruimen*. De config flow vraagt bij het toevoegen om het thema. Dat
week tot 14 oktober 2026 af van de letter van SPEC 15.2 en 19 (lege config
flow, options flow alleen als opruimoverzicht); die dag vroeg hij `SPEC.md`
bij te werken, en dat staat nu in SPEC 15.1, 15.5 en 19. Twee dingen die
daarbij horen:

- **`async_create_entry` van een options flow VERVANGT de options.** De
  opruimstap sloot af met `data={}`, en dat zou de themakeuze wissen bij elke
  kamer die wordt opgeruimd. Elke stap die afsluit geeft de bestaande options
  mee terug.
- **Een gewijzigde keuze herlaadt de integratie niet.** Een update-listener zet
  alleen de waarde die de lader doorgeeft; de kaarten halen de lader zelf
  opnieuw op (als er een in beeld komt, als de pagina zichtbaar wordt, en elke
  vijf minuten).

**De wekkerkant is een subpakket** `alarm/`, met `alarm_`-voorvoegsels op zijn
`hass.data`-sleutels — beide kanten hadden een `store` en een `ws_registered`.

**Overnemen uit een voorganger staat in `migratie.py`**, met een bestandstoets
vóóraf. In de opslaglaag zelf zetten brak de wekkertests. Scenes én wekkers zijn
bij de eerste start automatisch overgenomen; dat is op de echte installatie
bevestigd, niet alleen in tests. De oude opslagbestanden blijven als vangnet
staan.

**Music Assistant loopt via twee bestanden.** `ma.py` (config entry opzoeken,
`music_assistant.search`, antwoord platslaan) en `labels.py` (labelnaam →
entiteiten, uitgerold over entiteit, apparaat en gebied) worden door de wekker-
én de mediakant gebruikt. De mediakant heeft twee WS-commando's, `media/search`
en `media/speakers`; al het andere — afspelen, `join`/`unjoin`, shuffle,
herhalen — doet de kaart met gewone service-aanroepen.

**Twee labels, met opzet gescheiden:** `Music Assistant Wekker` en
`Music Assistant Media`. De opzoeking gaat op **naam**, dus hernoemen in Home
Assistant breekt de koppeling. Sinds 0.8.0 is het label niet meer verplicht: de
mediakaart heeft een veld *Speakers om mee te groeperen*, en leeg laten valt
terug op het label. Sinds 0.16.1 valt een ALGEMENE mediaspeler daar niet op
terug maar op zijn eigen speakerlijst.

### Het contract met DomotiApp Coach

Sinds 0.58.0 werken de vaatwasser-, laadpaal- en batterijkaart met de coach:
per apparaat een eigen apparaat in Home Assistant (fabrikant "DomotiApp Coach"),
met de rol van elke entiteit in `translation_key`. Zie de kop van
`src/cards/coach-logica.js`. Twee regels, door de eigenaar bevestigd op
12 oktober 2026:

- **Er gaat niets uit dat een attribuut van de coach leest dat nog niet in een
  echte dump van zijn installatie heeft gestaan.** De dumps staan als vaste
  testinvoer in `tests/js/vaste-invoer/coach-<versie>-<apparaat>.json`, met een
  test erop. Dat dit geen formaliteit is, bleek in de nacht van 11 oktober: in de
  echte gegevens stuurde de coach zonder auto toch een laadplan, en kon Leegladen
  onder de ondergrens. Allebei waren de kaarten er anders mee uitgegaan. Kan iets
  niet in een dump gezien worden (het batterijplan bij een vast contract is
  leeg), lees dan de bron van de coach op dat moment en zet dat in het rapport.
- **De coach hernoemt of verwijdert niets wat een kaart leest.** Toevoegen mag;
  moet er iets anders, dan gaat `contract` omhoog. Dat is de kant van de coach
  (CLAUDE.md van domotiapp-coach, "Wat gelijk moet blijven"). Hier betekent het:
  een kaart beslist nooit op de toestandstekst (valkuil 67), en een `contract`
  dat hoger is dan `COACH_CONTRACT` is geen fout.

### Badges zijn iets anders dan kaarten

Sinds 0.43.0 zit er ook een **badge** in de bundel: `domotiapp-template-badge`,
de pil die in de kop van een view staat. Het contract is dat van een kaart --
`setConfig` en een `hass`-setter -- maar hij meldt zich in een ANDER register,
en dat verschil geeft geen enkele fout als je het verkeerd hebt. Een badge die
in `window.customCards` belandt verschijnt netjes in de KAARTkiezer, is daar
niet te gebruiken, en ontbreekt in de badgekiezer.

Gemeten tegen HA 2026.8.1 op 17 september 2026, niet uit documentatie:

| Wat | Waar |
|---|---|
| Het register | `window.customBadges` (bestaat daar al als lege array) |
| Het type in de config | `custom:<tag>`, net als bij een kaart |
| Waar HA hem hangt | `hui-badge` -> `hui-view-badges` -> `hui-view-header` |
| De maten van HA's eigen badge | 36px hoog, radius 18px, padding `0 12px`, gap 8px |

Die 36px is geen smaak: een badge van ons staat in dezelfde rij als een van
Home Assistant, en twee pixels verschil is een badge die uit de rij loopt.
Registreren gaat met `registerBadge()` uit `base.js`; de wachtlus is dezelfde
als voor kaarten, want valkuil 1 geldt hier net zo goed.

### De meldingenkaart: de server leest de dashboards zelf

Sinds 0.48.0 verstuurt de integratie herinneringen (`meldingen/`), en de
instellingen daarvan staan in een KAART. Om 07:30 heeft niemand een dashboard
open, dus de server moet ze kennen. De camerakaart schrijft zijn instellingen
naar de server als hij getekend wordt; dat gaat mis met dezelfde kaart op twee
dashboards (ze overschrijven elkaar om de beurt). De meldingen doen het daarom
andersom:

| Wat | Hoe |
|---|---|
| waar de instellingen vandaan komen | `hass.data[LOVELACE_DATA].dashboards`, per dashboard `async_load(False)`, door de hele boom gezocht naar `custom:domotiapp-meldingen-card` (ook in stapels en pop-ups) |
| wanneer er gelezen wordt | bij het opstarten, bij `lovelace_updated`, elk uur, en vlak voor het versturen |
| welke kaarten één melding zijn | gelijke `id`, standaard de soort (`afval`); personen worden samengevoegd |
| welke kaart de tijden bepaalt | die het LAATST is aangepast (`leidend` in de opslag), anders het standaarddashboard: eerst een opgeslagen dashboard `lovelace` (zo kan Overview sinds 2026.8 heten, en dan kiest Home Assistant zelf dat), dan het oude zonder naam (`None`). Tot 0.55.0 was het de eerste die Home Assistant teruggaf, en dan deed een wijziging op het ene dashboard niets als er een kopie op een ander stond. Een NIEUWE kaart (een gekopieerd dashboard) gaat niet voor |
| welke soorten er op een kaart aan staan | `afval: true/false`; zonder die sleutel is de kaart van vóór 0.50.0 en wint `soort` (standaard afval). **Deze regel staat twee keer**, als `soortAan` in `meldingen-logica.js` en `soort_aan` in `kaarten.py`, en ze moeten gelijk blijven: wat de kaart als aan toont, hoort de server te versturen |
| wat de server zelf bewaart | wie er aan staat, "staat buiten", "vandaag al verstuurd", het leidende dashboard, en sinds 0.86.0/0.87.0 per persoon zijn KEUZES (stofzuiger: waarover en welke robot; afval: wanneer en welke bakken NIET) en de bakken die de afvalsensor ooit noemde (`gezien`) |
| een latere tijd op dezelfde dag | levert GEEN tweede melding op als die van vanavond al uit is; met opzet. Testen gaat met de knop **Stuur een proefmelding** in de pop-up van een persoon (alleen voor beheerders): alleen naar die persoon, eigen tag, "Staat buiten" doet daar niets |

`LOVELACE_DATA` is interne Home Assistant. `tests/meldingen/test_kaarten.py`
draait daarom tegen de echte Lovelace; verschuift het bij een update, dan valt
die test in CI om.

**Versturen gaat via de notify-DIENST (`notify.mobile_app_...`), niet via de
notify-entiteit.** Beide bestaan in 2026.8 (`MobileAppNotifyEntity` naast de
legacy `BaseNotificationService`), maar `notify.send_message` neemt alleen een
titel en een tekst. Een `tag` (de ochtendmelding vervangt die van de avond) en
een knop in de melding ("Staat buiten") kunnen alleen via `data` op de dienst.
De telefoon wordt bij de persoon gezocht met `bewaking/meldingen.dienst_voor`,
net als bij de camera; `diensten:` in de YAML is de uitweg voor wie het anders
wil.

**Een tik op "Staat buiten"** komt binnen als `mobile_app_notification_action`
met `action: DOMOTIAPP_AFVAL_BUITEN|<id>|<ophaaldag>`. De persoon komt uit
`event.context.user_id` tegen `person.attributes.user_id`.

**Testen zonder telefoon:** zet in de YAML `diensten: {person.dev:
notify.persistent_notification}`. Dan komt de melding als melding in Home
Assistant zelf binnen, met precies de titel en tekst die een telefoon krijgt.

**Een agenda kan een afvalbron zijn** (sinds 0.136.0): een `calendar.*` mag overal staan waar een afvalsensor staat
(de afvalkaart, `installatie.afval` van het infoscherm, `afval_vandaag` en `afval_morgen` van de meldingen). Voor een
bedrijf zonder afvalintegratie: beheer zet de ophaaldagen in een Lokale agenda, elke ophaling een afspraak voor de hele
dag met de soort als titel. De kaarten vouwen de agenda uit tot een bak per soort (`src/cards/afval-agenda.js`, met een
nagebootste toestand onder `calendar.x#soort`), de server leest de afspraken van de ophaaldag (`_namen_op` in
`meldingen/motor.py`). De soort uit de titel volgt dezelfde regels als een toestand (`afvalSoorten` en `uit_titels`).
Sinds 0.137.0 haalt het infoscherm de afspraken van twee jaar op (`KALENDER_VOORUIT_DAGEN`) en toont de pagina Afval alle
ophalingen per maand; de bakken blijven overal binnen 62 dagen (`bakkenUit`), zodat kaart, scherm en meldingen dezelfde zijn.

### De automatiseringskaart: regels in de integratie, niet in Home Assistant

Sinds 0.89.0 (`automatisering/`, kop van `const.py` en `motor.py`). Vier dingen die
je niet hoort terug te draaien zonder het te vragen:

- **Geen echte automatiseringen.** `config/automation/config` mag alleen een
  beheerder, en de klant is dat meestal niet. De commando's mag iedereen; de grens
  is de lijst lampen op de kaart, en die toetst de SERVER (bij opslaan en bij
  uitvoeren), gelezen uit de dashboards.
- **Een herstart haalt alleen in wat gemist is** (`laatst` in de opslag), en zet niet
  neer wat er nu zou moeten. `laatst` gaat niet elke minuut naar de schijf; zie de kop
  van `automatisering/store.py` waarom dat ook bij een stroomstoring klopt.
- **De vakantiemodus staat apart.** De eigenaar, nadrukkelijk: niets over vakantie op
  een gewone regel. Gewone regels pauzeren, vakantieregels wisselen tot 15 minuten.
  Sinds 0.110.0 staan de vakantieregels er pas als de schakelaar aan staat (`vakantieOpen`); de eigenaar: "als
  vakantiemodus uit staat moet hij alle regels verbergen tot je hem aan zet".
- **De wissel wordt afgeleid, niet geloot** (`wissel` in `regels.py`), anders geldt na
  een herstart een andere tijd.
- **De helderheid is per lamp** (sinds 0.94.0, `helderheden`). Een regel van daarvoor heeft
  één `helderheid`, en die blijft gelden. Staat een lamp niet in `helderheden`, dan gaat hij
  aan zonder helderheid; `alleen_aan_uit` op de kaart is voor een dimblokje met vaste lampen.
  In het scherm zijn het groepen (lampen op dezelfde waarde); die bestaan niet op de server.
- **Rolluiken staan in dezelfde lijsten als de lampen** (sinds 0.97.0): `lampen` en `helderheden` in de regel, omdat
  dat in de opslag staat. Aan is open op de stand, uit is dicht. `omgekeerd` op de kaart volgt de rolluikkaart.
- **Favorieten staan in dezelfde opslag** (`favorieten`; 0 is uit of dicht). De favorietenkaart kent geen lampen en
  vraagt de server. De grens is die van de regels.
- **Een vinkje op een favoriet is geen eigen gegeven** (sinds 0.98.0). Of het aan staat, volgt uit de lampen en standen
  (`favorietVinkjes`). De server weet er niets van.
- **Een nieuwe favoriet begint leeg, zonder voorgedefinieerde opties** (sinds 0.100.1). De eigenaar: "Gewoon leeg begeinnen dan
  heeft de klant alles in eigen hand". 0.98.0 had zeven sjablonen en 0.98.2 twee; bouw dat niet terug. De vinkjes blijven, allemaal
  uit; "Behalve de buitenverlichting" is er een van. Een favoriet die al opgeslagen is, blijft gewoon staan.
- **Buitenverlichting is de ruimte Buiten** (sinds 0.98.1; `isBuiten`, ook Outside). De eigenaar: bij elke installatie komt er
  standaard een ruimte Buiten, met de buitenverlichting erin. Geen gok op de naam van een lamp of op een ruimte als Tuin.
- **De klant kiest uit onze eigen iconen, niet uit `mdi:`** (sinds 0.98.1). De eigenaar: "mdi icons gebruiken we niet alleen
  onze icons". 0.98.0 had ze wel; bouw dat niet terug. Een opgeslagen `mdi:` blijft wel getekend.
- **De ruimtes zijn één rij die opzij veegt** (sinds 0.100.0). De eigenaar: "Mensen gaan toch meer de zoekfunctie gebruiken.
  zo houden we weer veel meer ruimte over." In 0.96.0 ging zo'n rij er juist uit, omdat een muiswiel op een laptop niet opzij
  kan. Daarom doen het wiel (`wielOpzij`, `wielBeurt`) en slepen het nu ook; laat die niet weg. De rand vervaagt waar er meer is.
- **Speakers van Music Assistant staan in dezelfde lijsten** (sinds 0.101.0). De eigenaar: "ik wil dat de klant in de automatisering
  kaart ook media kan afspelen". `speakers` op de kaart (alleen spelers van Music Assistant); in een regel is `helderheden` dan het
  VOLUME, 0 is stoppen, en wat er speelt staat één keer in `media` (`{uri, naam, soort, beeld}`, uit `media/search`). De motor zet
  eerst het volume en speelt dan via `music_assistant.play_media`. **Gemiste muziek wordt niet ingehaald** (`MEDIA_INHAAL_MIN`, 5
  minuten): een wekkerlijst die na een herstart om half tien alsnog begint, is erger dan stilte. De lampen wel. Het voorbeeld laat de
  speakers met rust, want wat er speelde is niet terug te zetten.
- **Een regel kan uit onderdelen bestaan** (sinds 0.102.0). De eigenaar: "ik wil dat dat kan in 1 regel dus eigenlijk een
  automatisering net als in HA". Een onderdeel is een PAAR aan en uit met eigen lampen (`delen`), geen losse stap: zo blijft het
  inhalen per onderdeel kloppen. Naam, dagen, vakantie en `actief` zijn van de regel. Eén onderdeel staat er zonder `delen`, in de vorm
  van voor 0.102.0; daar is dus niets om te zetten, en zo hoort het te blijven. `brandt` en de verschuiving gaan per onderdeel
  (`regel-id:deel-id`). Het scherm wijzigt één onderdeel tegelijk in `concept`; `volledig_()` geeft de hele regel.
- **De lichtsterkte is een moment** (sinds 0.103.0, `automatisering/licht.py`). De eigenaar: "ik wil dat de klant ook lichtsterkte kan
  gebruiken als voorwaarde ipv zonsondergang", en "hij moet dan vragen waarvan je de lichtsterkte wilt pakken": `lichtsensor` op de
  kaart, gekozen door de beheerder. Het moment is het OVERSCHRIJDEN van de grens, niet het donker ZIJN: vijf minuten aan een stuk,
  hooguit één keer per dag. `was` en `gedaan` staan in de opslag (`licht`), zodat een overschrijding tijdens een herstart wordt
  ingehaald; het wachten van vijf minuten staat er met opzet niet in. Een nieuwe of gewijzigde regel kijkt eerst (`vergeet_licht`), en
  een regel die uit staat kijkt mee: anders gaan de lampen aan op het moment dat iemand hem aanzet.
- **Zonneschermen staan apart op de kaart, met een windgrens** (sinds 0.104.0, `automatisering/wind.py`). De eigenaar wilde ze kunnen
  kiezen; de windgrens kwam van de beheersessie. `zonneschermen` is voor de motor een rolluik (in `lampen` van de regel), met
  `wind_sensor` en `wind_max` (km/h, standaard 30) op de kaart. Niet uitrollen boven de grens of zonder bruikbare meting; intrekken
  één keer bij het overschrijden, en bij harde wind na een herstart. Het voorbeeld laat ze met rust. Zonder windsensor geen grens: dat
  is de keuze van de beheerder. Sinds 0.132.0 staat de windbeveiliging als blok OP de kaart (wind nu, grens, sensor, schermen, laatste
  ingreep uit de opslag, `wind` in de stand); de eigenaar zag zijn schermen bij een windstoot bewegen en wist niet waarom. Een scherm
  dat zelf meldt dat hij al in staat, krijgt geen opdracht. Een knikarmscherm dat Somfy als `blind` meldt rolt bij `close_cover` UIT:
  dat hoort in `omgekeerd`, en de editor waarschuwt erbij (`verdachteSchermen`). Sinds 0.133.0 is het blok de eerste RIJ onder Automatiseringen
  (de eigenaar: het is een automatisering die draait), en krijgt een scherm zonder bekende stand na een ingreep pas weer een
  intrekopdracht na een andere opdracht in Home Assistant of na `WIND_OPNIEUW_MIN` (30) minuten: anders bij elke vlaag
  opnieuw. Per scherm in de opslag (`wind_schermen`). Sinds 0.134.0 opent een tik op die rij een eigen dialoog
  (`automatisering-wind-scherm.js`): aan of uit, grens, sensor, en per zonnescherm meedoen en omgekeerd. Dat staat in de opslag
  (`wind_instelling`, voor het hele huis) en gaat voor de kaartconfig; zonder opslag geldt de kaart, dus de overgang gaat vanzelf.
  `zonder` is een UITSLUITlijst, zodat een nieuw scherm op een kaart meteen beschermd is. Alleen een beheerder mag opslaan
  (`require_admin`); uitzetten is een scherm in de storm.
- **Een favoriet kan stappen hebben** (sinds 0.122.0, `daarna` met `na` minuten na de tik). De eigenaar: "na zoveel tijd ook
  iets aan of uit". Bij de tik komt elke stap met zijn TIJDSTIP in de opslag (`gepland`), en pas dan een wekker; na een
  herstart zet de motor ze terug en doet wat gemist is met de grenzen van een regel (`doelen_van_stap`). Alleen een wekker
  zonder opslag overleeft een herstart niet. In het scherm zijn het onderdelen, met de tik als stap 1.
- **Het voorbeeld draait in de browser, niet in de motor** (sinds 0.95.0). Het zet de lampen zoals de
  regel straks doet, en zet ze terug bij stoppen, sluiten en opslaan. Gaat de pagina dicht, dan
  blijven ze staan; dat is bewust geen timer of servertaak.

### Het infoscherm bij een klant: wie opent wat

Een klant heeft twee dashboards: het scherm voor de iPad en het beheer voor de
receptie. De receptie is een GEWONE gebruiker; de grens ligt bij het
kioskaccount, niet bij de adminvlag van Home Assistant (zie `infoscherm/const.py`).
Gemeten tegen HA 2026.8 op 12 oktober 2026, met drie echte accounts
(`docs/receptie-zonder-admin/RAPPORT.md`):

- **Een dashboard met "Alleen beheerder" bestaat niet voor een gewone
  gebruiker.** Zijn link stuurt haar zonder melding door naar "Thuis", en een
  tabblad dat er al op stond gaat er meteen weg zodra de schakelaar omgaat.
- **"Aan zijbalk toevoegen" uit verbergt alleen het menu-item.** De link werkt
  gewoon, voor iedereen.
- **Het standaarddashboard volgt eerst het PROFIEL van de gebruiker** (Profiel
  → Dashboard), dan wat een beheerder voor iedereen instelde ("Als standaard
  instellen", `frontend/set_system_data` met sleutel `core`), dan de
  browser, dan "Thuis". Zet je het scherm voor iedereen als standaard, dan
  komt de receptie daar ook op uit; haar eigen profielkeuze gaat voor. Netter:
  het scherm alleen als standaard in het profiel van het iPad-account.
- **Een dashboard dat iemands standaard is, staat bovenaan in ZIJN zijbalk**,
  ook met "Aan zijbalk toevoegen" uit. De profielkeuzelijst toont ook de
  dashboards die niet in de zijbalk staan.
- **Een kioskaccount op de beheerlink** ziet "Dit account mag het infoscherm
  niet beheren." Beheren vanaf de iPad zelf kan dus niet; dat doet de receptie
  vanaf haar eigen pc of telefoon.

**En met de taal van Home Assistant, niet met die van de tablet** (sinds 0.147.0): op Automatisch volgt het scherm
`hass.config.language`, voor de hele pagina; de andere kaarten volgen de gebruiker. Zie `docs/taal.md`.

**Het scherm rekent met de klok van Home Assistant, niet met die van de tablet** (sinds 0.105.0, `src/wandklok.js`). Bij een
klant stond de tablet op een andere tijdzone en het scherm op 8:30 in plaats van 9:30; de eigenaar: "tijd van HA inderdaad".
Elk "nu" in `infoscherm-card.js` is `this.nu_()`. Een tijdstip met tijdzone gaat erin met `wand_`, en wat naar Home Assistant
gaat (een agenda, de recorder) eruit met `echt_`. Schrijf je er iets bij: nooit een kale `new Date()`.

**De aanwezigheid is ook een dienst** (sinds 0.135.0, `infoscherm/diensten.py`): `domotiapp_lovelace.infoscherm_aanwezigheid`
met `aanwezig` en optioneel `personen` (naam of id; leeg is iedereen). De eigenaar wilde iedereen afwezig als het alarm aangaat.
Het scherm zelf zet nog steeds niemand af (de middernachtklok bleef weg); wanneer de dienst draait, bepaalt de automatisering.
Twee keer is één keer, en een onbekende naam is een fout die niets verandert.

**Valt de weerentiteit weg, dan blijft het laatste weer staan** (sinds 0.105.0, `infoscherm/weer.py`), met "bijgewerkt ...".
Na tien minuten herlaadt de server de integratie achter die ene entiteit, hooguit eens per uur. Dit geldt niet voor andere
integraties.

### Iconen: `dai:` is van ons, `mdi:` is van Home Assistant

`resolve()` in `icons.js` kent drie vormen, en de VOLGORDE luistert nauw:

| Vorm | Wat je krijgt |
|---|---|
| `bulb` | onze tekening |
| `dai:bulb` | hetzelfde, maar expliciet |
| `mdi:fire` | die van HA, via `<ha-icon>` |

Een kale naam werkte altijd al. `dai:` is er sinds 0.44.0 bij omdat je op een
BADGE de naam met de hand in een sjabloon typt, en er dan geen kiezer is die
laat zien wat er bestaat -- de eigenaar concludeerde daaruit terecht dat onze
iconen daar niet konden. De kiezer zet die naam nu onder elk icoon, klaar om
over te typen.

De val: `dai:bulb` bevat een dubbele punt en belandt zonder de eigen tak bij
`<ha-icon icon="dai:bulb">`. Die tekent NIETS, zonder fout en zonder log.

**Een icoon toevoegen is vier plekken**, en de test valt als je er een vergeet:
de tekening in `icons.js`, de plek in `GROEPEN` en de zoekwoorden in `TERMEN`
(allebei in `editor/icoon-zoek.js`), en daarna `scripts/iconen-naar-paden.py` draaien.
Lijndikte 1.6, altijd.

**Onze iconen werken sinds 0.99.0 ook in `ha-icon`**, dus overal waar Home Assistant of een
kaart van een ander een icoon tekent: `dai:bed` in de kop van een Bubble Card-pop-up. De eigenaar op
31 oktober 2026: "mdi icons gebruiken we niet alleen onze icons", en daarna: "Ja, alles vervangen".
De set staat in de lader (`loader.py`, zie de kop daar waarom niet in de bundel). `ha-svg-icon` kent alleen
een gevulde vorm, dus `afbeeldingen/iconen.json` heeft van elke lijn de omtrek, gemaakt met dat script en
meegecommit. Het logo `domotitech` is een plaatje en zit er niet in.

### Het energiedashboard van Home Assistant uitlezen

Sinds 0.45.0 leest de energiepagina van het infoscherm het energiedashboard van
de klant. Drie dingen die gemeten zijn tegen HA 2026.8.1 en die je niet moet
raden:

1. **`flow_from` en `flow_to` bestaan NIET MEER.** Een grid-aansluiting is
   sinds 2026.8 een "unified connection" met `stat_energy_from` (import) en
   `stat_energy_to` (export) op het bronobject zelf, net als bij een batterij.
   Elk voorbeeld online gebruikt nog de oude vorm, en `energy/save_prefs`
   antwoordt daarop met een kaal `invalid_format` -- **zonder te zeggen welke
   sleutel niet deugt.** Dat staat pas in het HA-log. Het echte schema staat in
   `homeassistant/components/energy/data.py` in de container; lezen kost een
   minuut, raden kostte drie pogingen. `bronnenUit` in `energie-dashboard.js`
   leest beide vormen, want een opslag die niet is omgezet heeft de oude.

2. **Gebruik `change` en niet `sum`** uit `recorder/statistics_during_period`.
   `sum` is de meterstand sinds het begin der tijden; het verschil tussen twee
   sums geeft bij een teruggezette meter (een nieuwe omvormer, een sensor die
   opnieuw begint) duizenden negatieve kWh.

3. **Reken tijdvakken op de KALENDER en niet in milliseconden.** Een jaar gaf
   veertien staven omdat de stap uit het kleinste gat tussen twee rijen werd
   afgeleid, en februari de kortste maand is: 365 / 28 = 13,04. Een maand is
   geen vast aantal dagen en een dag geen vast aantal uren.

En een vormregel die eruit volgt: **vul het venster aan met lege tijdvakken.**
Zonder dat volgt de grafiek alleen de uren waarvan de recorder iets weet, en is
een dag om 01:00 twee staven van een half scherm breed.

### Jinja-sjablonen laat je door Home Assistant renderen

`states()`, `is_state()` en de filters zijn Python, dus dat rekenwerk hoort aan
de serverkant. Het WS-commando is `render_template`, en het is een abonnement:

```
{type: "render_template", template: "...", variables: {...}, report_errors: true}
  ->  {result: "Aan", listeners: {entities: ["light.x"], all: false, time: false}}
```

Drie dingen die gemeten zijn en die het bruikbaar maken:

1. **Home Assistant volgt zelf waar het sjabloon van afhangt** en stuurt vanzelf
   een nieuwe waarde. Niets pollen, niets abonneren op entiteiten. Een sjabloon
   met `{{ now() }}` tikt dus ook zonder eigen timer.
2. **`variables` werkt.** Daarmee is de YAML van een mushroom-template-badge
   letterlijk over te nemen: daar staat `{% set s = states(entity) %}`, met
   `entity` uit de config.
3. **`report_errors: true` laat een kapot sjabloon terugkomen als
   `{error, level}`** in plaats van het abonnement om te laten vallen. Dat is
   noodzaak en geen luxe: in een editor is elk sjabloon halverwege elke zin
   ongeldig.

De laag eromheen staat in `src/sjabloon.js`. Let op valkuil 23 -- een set
sjablonen moet zijn abonnementen VASTHOUDEN zolang sjabloon en variabelen niet
veranderen, anders zegt de editor bij elke toetsaanslag alles op en knippert de
badge leeg.

### Twee dingen die met opzet zijn weggehaald

- **De knopkaart bestaat niet meer.** `custom:domotiapp-button-card` is opgegaan
  in de entiteitenkaart, zonder schil voor het oude type — dat was zijn keuze.
  Een losse knop is een rij van één kolom. Een plek zónder entiteit is een
  navigatieknop, en daarom staat overal `gevuld()` waar eerst `item.entity`
  stond.
- **Het alarmpaneel is er helemaal uit** (0.6.0), inclusief `paneelcode.py`, de
  options-flow-stap Alarmcode en `codepad.js`. Zijn reden: **een alarm hoort
  niet via een dashboardkaart uitgeschakeld te worden.** Het staat in een eigen
  commit, dus terug te draaien — maar draai het niet terug zonder het te vragen.

**De wekkerkaart heette eerst "DomotiApp Alarm"** en dat las in de kaartkiezer
als een alarmsysteem. Sinds 0.6.0 heet hij **DomotiApp Wekker**; het `type` bleef
`domotiapp-alarm-card`.

---

## Meten in een echte browser

De werkafspraak hierboven zegt dát er met echte kliks gemeten wordt. Deze sectie
zegt **hoe**, want elk van deze valkuilen heeft hier een keer een uur gekost.

**De browsertool klikt in SCHERMAFDRUK-coördinaten, niet in CSS-pixels.** Een
`getBoundingClientRect()` uit de pagina moet je dus omrekenen voordat je hem aan
`computer` geeft, anders klik je honderden pixels mis en lijkt de knop kapot.
Gevonden op 21 augustus 2026, en op 26 augustus 2026 nog twee keer opnieuw
ingelopen.

**Reken de factor per keer uit; het is geen vast getal.** Hij is de breedte van
de schermafdruk gedeeld door `window.innerWidth` op dat moment. Op 26 augustus
2026 was dat 1568 op 1920 (0,817), maar de schermafdruk kwam die sessie in drie
verschillende hoogtes terug (744, 699, 698) omdat het venster meebewoog. Zet dat
getal dus niet vast: lees het af van een VERSE schermafdruk, of gebruik een
hit-test op het klikpunt (valkuil 6) en laat het rekenen erbuiten.

**En als er niets gebeurt, controleer eerst dát er geklikt is.** Hang een
capture-luisteraar op `window` en lees `event.composedPath()` (valkuil 14); dan
zie je het verschil tussen "hij landde ergens anders" en "er is helemaal niets
aangekomen". Dat laatste betekent meestal
`document.visibilityState === "hidden"` — zie hieronder. Zonder die toets
concludeer je dat een knop kapot is terwijl je zelf naast zat; dat is op
26 augustus 2026 twee keer gebeurd.

**Zijn Chrome staat op `prefers-reduced-motion: reduce`.** Elke animatie die je
bouwt is daar uitgeschakeld, dus met een schermafdruk bewijs je niets over
beweging. Meet `getComputedStyle(el, "::after").animationName` met de twee
reduced-motion-regels tijdelijk uit `adoptedStyleSheets[0]` gehaald — en zet ze
meteen terug. Er zijn er **twee**: een globale in `baseCss` van `theme.js` en die
van de kaart zelf.

**Het venster vooraan halen is niet genoeg: het TABBLAD moet het actieve zijn.**
Komt er geen enkele klik aan, controleer dan eerst
`document.visibilityState === "hidden"`. Het Chrome-venster naar voren halen kan
zelf — `Get-Process chrome | where MainWindowHandle -ne 0` plus
`SetForegroundWindow` via `Add-Type` — maar dat zet alleen het venster vooraan.
Zat de MCP-tab achter een ander tabblad in datzelfde venster, dan blijft het
`hidden`. Wat wél werkte: met `WScript.Shell.SendKeys` `^{TAB}` doorstappen tot
de venstertitel de paginatitel is. Daarna `visible` en `hasFocus() === true`.
Je mag het hem ook gewoon vragen; dat deed hij zonder morren.

**En de omweg om te vinden WELK venster het tabblad heeft**, als er drie
Chrome-vensters openstaan met elk tien tabbladen: zet de paginatitel vanuit het
tabblad zelf op een uniek woord (`document.title = "ZZMCPDOELZZ"`) en loop dan
met `EnumWindows` de vensters af tot de venstertitel daarmee begint. Zonder dat
zoek je op "Kaarttest", en dat staat op vier tabbladen tegelijk.

Maar let op: **dat vindt het venster, en dat is niet hetzelfde als het
tabblad naar voren halen.** Op 30 augustus 2026 wees de venstertitel het juiste
tabblad aan terwijl `visibilityState` gewoon `hidden` bleef -- het venster was
volledig bedekt door een ander, en Chrome zet een bedekt venster op `hidden`.
`SetForegroundWindow`, `BringWindowToTop`, `ShowWindow(SW_RESTORE)` en
`SW_SHOWMAXIMIZED` hielpen geen van alle. Twee dingen die daarbij misgingen en
niet nog een keer hoeven: een `SendKeys("%")` om de voorgrondwissel toe te staan
landt op het venster dat op DAT moment focus heeft, en `^{TAB}` blijft dus in
zijn vensters tabbladen omwisselen. Kost dat meer dan twee pogingen, vraag het
hem dan; dat is één zin en het werkt meteen.

**Een native kiezer van de browser is niet met de browsertool te bedienen** —
een klok, een kalender, een `<select>`-dropdown. Dat is een venster buiten de
pagina; een klik op die coördinaten gaat er dwars doorheen en landt op de kaart
eronder. Het OPENEN bewijs je met een schermafdruk, het INVULLEN met echte
toetsaanslagen.

**Zonder Docker geen Python-tests op Windows.** Draait Docker Desktop niet, start
hem dan met `Start-Process` op
`AppData\Local\Programs\DockerDesktop\Docker Desktop.exe` en wacht tot
`docker info` slaagt.

### De werkbank in `dev/`

`dev/preview.html` is de grote werkbank; `dev/alarmcode.html` en `dev/cijfers.html`
zijn gerichte proefopstellingen met een vaste hoogte. `dev/inlog_als.py` logt een
tabblad in als een ander account van de testinstance (zie *Testmateriaal*).

- **De werkbank schuift onder je klikken vandaan**: kaarten erboven veranderen
  van hoogte als abonnementen binnenkomen. Voor een gerichte meting hoort er een
  pagina met vaste hoogte te zijn.
- **Het logpaneel onderin ligt over de kaarten heen** (`position: fixed`, de
  onderste ~220px). Scroll je klikdoel daarboven.
- **De browser houdt ES-modules vast over een gewone reload heen.** Serveer op
  een NIEUWE poort na een bronwijziging.
- **`dev/ha-form-stub.js` moet bij ELKE toetsaanslag vuren**, net als HA's
  `ha-textfield`. Hij vuurde eerst alleen bij `change`, en daardoor kon de
  werkbank de bevroren-config-bug (valkuil 23) structureel niet laten zien —
  precies de bug die twee releases kostte. Test een editor door letter voor
  letter te typen en te tellen of er evenveel `config-changed` uitkomen als
  aanslagen.

### De testinstance opzetten

Zie **Omgeving** hierboven voor container, poort en testmateriaal. Twee dingen
die daar niet staan:

- **Controleer wélke map er gemount is** voordat je conclusies trekt:
  `docker inspect ha-lovelace --format '{{range .Mounts}}{{.Source}} {{end}}'`.
  De containernaam stond ooit in twee compose-bestanden, en dan draait er een
  container van een ánder project op onze poort, met een andere integratie erin.
- **Een config entry toevoegen gaat via de API**, niet door drie dialogen: haal
  het token uit `localStorage.hassTokens` in de paginacontext en POST naar
  `/api/config/config_entries/flow`. **Herladen** van die entry na elke
  `npm run build` is verplicht (valkuil 2), en dat is een REST-aanroep —
  `config_entries/reload` bestaat niet als WebSocket-commando:

  ```js
  const c = await window.hassConnection;
  await fetch(`/api/config/config_entries/entry/${entryId}/reload`,
    { method: "POST", headers: { Authorization: "Bearer " + c.auth.accessToken } });
  ```

---

## Valkuilen die ons al tijd hebben gekost

1. **Registreren van custom elements gaat altijd via `src/registreer.js`.**
   HA 2026.8 draait `@webcomponents/scoped-custom-element-registry`; de
   gepatchte `get` leest alleen de eigen Map, zonder fallback naar de native
   registry. Registreer je op modulescope, dan win je soms de race met HA's
   eigen `import()` en is je element daarna onzichtbaar — zonder fout, zonder
   log, met "Configuratiefout" op elke kaart en een kaartkiezer die eindeloos
   laadt. Bewaakt door `npm run check:registratie`. Zie SPEC 17.1.2 en
   `docs/fase-4a/RAPPORT-FIX.md`.

2. **De `?v=` op de frontend-URL is de hash van het bundelbestand**, niet het
   versienummer (SPEC 16.2). Die hash wordt berekend bij setup van de config
   entry. Dus: **na elke `npm run build` de config entry herladen**, daarna pas
   hard herladen in de browser (SPEC 16.3).

3. **Het `entity_id`-attribuut van een light group verdwijnt zodra de groep
   `unavailable` is** (`helpers/entity.py:1118-1124`). Een lege groep is altijd
   unavailable. De ledenlijst valt daarom server-side terug op
   `config_entry.options["entities"]` (SPEC 5.1).

4. **`docker exec` met `/`-paden vanuit Git Bash** vereist `MSYS_NO_PATHCONV=1`,
   anders mangelt Git Bash het pad naar `C:/Program Files/...`.

5. **De browsertool blokkeert uitvoer met query strings** ("Cookie/query string
   data"). Stel het vraagteken samen met `String.fromCharCode(63)` en vergelijk
   op gelijkheid in plaats van de string terug te geven.

6. **Wacht tot de MDI-iconen geladen zijn voordat je klikt.** `ha-icon` laadt
   asynchroon; een klik op een knop die nog geen oppervlak heeft, mist. Doe een
   hit-test met `elementFromPoint` op het klikpunt.

7. **Eén `subscribeEvents`-abonnement per meting.** Twee tegelijk levert elke
   service-aanroep dubbel op, wat makkelijk voor een gedragsverandering
   aangezien wordt.

8. **Kaarten komen op de rasterrijen uit via hun INHOUD, niet via `rows`.**
   Het sections-raster is 56px per rij met 8px ertussen. Geef je een getal aan
   `getGridOptions`, dan klemt `computeCardGridSize` het vak op `rows * 64 - 8`
   en steekt de kaart eruit zodra de inhoud groeit. Daarom staan de kaarten die
   kunnen groeien op `rows: "auto"` en duwt `src/rasterhoogte.js` hun inhoud op
   naar 56, 120, 184 of 248. Twee dingen die daarbij gemeten zijn op
   20 augustus 2026:
   - Home Assistant vraagt `getGridOptions()` **niet uit zichzelf opnieuw**
     als een kaart van hoogte verandert: alleen bij een nieuwe `hass`, en niet
     op `ll-rebuild`, `iron-resize` of een venster-resize. **Wél op een
     `card-updated` die vanaf de KAART zelf opborrelt** (`bubbles` en
     `composed`): elke sectie hangt daar een luisteraar voor aan zijn
     `hui-card`. Dat stond hier eerst ook als "werkt niet", en dat lag aan de
     meting. Sinds 0.48.1 doet `meetRaster` dat zelf, maar alleen als Home
     Assistant een ander aantal rijen hoorde dan er nu gemeten is
     (`opgegevenRijen`, `loopAchter` en `vraagOpnieuw` in `rasterhoogte.js`).
     Zonder dat liep een tv-kaart in een pop-up over de separator eronder: de
     kaart was gemeten terwijl hij dicht was, en er kwam na het openen geen
     `hass` meer. Zie `docs/kaart-over-de-separator/RAPPORT.md`.
   - Een `ResizeObserver` meldt **niets** als een kind op `display: none` gaat.
     De kleurstrips van een lamp die uitging verdwenen wel, maar de kaart bleef
     op 120px staan. Daarom roept elke kaart `meetRaster()` zelf aan in
     `paint()` (of `updated()`), en is de waarnemer alleen het vangnet voor wat
     er ná het tekenen binnenkomt.

9. **Een view heeft na een harde herlading TOT RUIM TIEN SECONDEN nodig om te
   bouwen**, en in bewerkmodus eerder meer dan minder. Meet je te vroeg, dan
   vind je nul kaarten en lijkt het of alles stuk is. Dat is inmiddels vier keer
   ten onrechte voor een regressie aangezien -- op 26 augustus 2026 nog twee
   keer op een rij, met acht seconden wachten. Wacht tot `hui-card`-elementen kinderen
   hebben, en trek pas een conclusie als de console een fout toont.

10. **`.chip` is een GEDEELDE klasse in `theme.js`** die een gevulde cirkel met
   een rand in de accentkleur tekent. Gebruik je die naam voor het omhulsel van
   een gewoon icoon, dan krijg je er ongevraagd een ring omheen — vier ringen
   naast elkaar in een navbalk leest als vier knoppen die aanstaan. Dat is op
   25 augustus 2026 op een schermafdruk gemeld. Kies een eigen naam
   (`.ico`, `.mi`) als je alleen het icoon wilt.

11. **`pointer-events: none` erft door naar afstammelingen, ook naar een kind dat
   ergens anders op het scherm staat.** De navbalk zet zijn eigen `hui-card` uit
   de rasterstroom; stond daar `pointer-events: none` bij, dan was de hele balk
   onklikbaar terwijl hij er perfect uitzag. Gevonden met een hit-test op het
   klikpunt (valkuil 6), die op `hui-sections-view` uitkwam in plaats van op de
   knop.

12. **`rows: "auto"` beschermt niet tegen het formaatgreepje.** Dat schrijft
   `grid_options: {rows: N}` in de config, en dat wint. Home Assistant klemt dat
   getal tussen `min_rows` en `max_rows` uit `getGridOptions()`; staat `min_rows`
   op een vast getal dat te laag is, dan schildert de kaart over zijn buurman.
   Elke groeikaart geeft daarom `gemetenRijen()` op als ondergrens. Zie
   `docs/kaart-over-de-buurman/RAPPORT.md`.

13. **Schrijf broncode met backslashes of dollartekens niet via een
   shell-heredoc.** Op deze machine at die route `\\d` op tot `d` en maakte van
   `this.$$(...)` een `this.$(...)` — met een lege view tot gevolg. En let op:
   `$$` in de vervanging van `String.replace` betekent één `$`, dus de reparatie
   lijkt te lukken en verandert niets. Gebruik een vervangfunctie, of schrijf
   het bestand rechtstreeks weg.

14. **Zoek kaartelementen niet met een eigen deep-query door shadow roots.** Dat
   heeft twee keer ten onrechte "0 kaarten" opgeleverd. Gebruik een
   capture-listener op `window` en lees `event.composedPath()` — robuuster, en
   dichter bij wat een echte klik doet.

15. **`fetch(url, {cache: "reload"})` is NIET genoeg om verse code te meten.**
   De service worker van Home Assistant zit ervoor en serveert zijn eigen kopie.
   Op 26 augustus 2026 leverde hij 393.653 bytes terwijl er 407.177 op schijf
   stonden — en de container gaf diezelfde 407.177 wél uit toen we hem van
   binnenuit opvroegen. Wis eerst de service worker én de caches:
   ```js
   for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
   for (const n of await caches.keys()) await caches.delete(n);
   ```
   Daarna pas meten, en de sha256 vergelijken met het bestand op schijf.

   **Maar een gelijke sha256 bewijst niet dat die code DRAAIT.** Op
   29 september 2026 was de sha256 van een verse fetch gelijk aan schijf, terwijl
   de pagina nog de vorige versie draaide: de server geeft bij ELKE `?v=` het
   bestand dat nu op schijf staat, dus een nieuwe fetch meet de server, niet de
   module die al geladen is. Het herladen van de config entry was stil mislukt
   (401, verlopen token in `c.auth.accessToken`). Controleer daarom ook de
   `?v=` in `performance.getEntriesByType("resource")` tegen de eerste twaalf
   tekens van de hash op schijf, of kijk of een nieuwe methode bestaat
   (`customElements.get(tag).prototype.nieuweMethode`). En herlaad de entry
   met `hass.callApi("POST", "config/config_entries/entry/<id>/reload")`: die
   haalt zelf een vers token.

16. **Geen backticks in een CSS-commentaar.** Sinds 28 augustus 2026 draait
   `check:css` bij ELKE `npm run build`, want die dag ging het opnieuw mis en de
   bewaker was simpelweg niet gedraaid -- bouwen en controleren waren twee
   opdrachten en alleen de eerste hoort bij het meten. Een `` `.groot` `` in een
   commentaar gaf `TypeError: "...".groot is not a function`, geen enkele
   geregistreerde kaart en een leeg dashboard. De bewaker had het gevangen.
   Een fout die een bewaker kan vangen hoort niet af te hangen van of iemand
   eraan denkt hem te draaien. Alle CSS staat in een
   sjabloonliteral, dus een backtick in een commentaar sluit die string af. Vaak
   is dat een bouwfout binnen een minuut — maar niet altijd: `` `.surface` ``
   werd `` ` + .surface + ` ``, en dat is geldige JavaScript. Het bouwde, het
   laadde, en toen viel de hele bundel om op `X(...).surface is not a function`,
   met geen enkele geregistreerde kaart en een leeg dashboard. Bewaakt door
   `npm run check:css`, die niet de backtick meet maar het gevolg: een sjabloon
   dat midden in een blokcommentaar ophoudt.

17. **`Array.map(functie)` geeft de INDEX als tweede argument mee.** Heeft die
   functie een tweede parameter met een standaardwaarde — `asItem(ruw, diep =
   true)` — dan krijgt element 0 daar `0` voor, en alleen element 0 gedraagt
   zich anders dan de rest. In de navbalk verloor daardoor uitsluitend de eerste
   knop zijn submenu. Schrijf `.map((x) => f(x))`.

18. **Een blijvende highlight heeft TWEE oorzaken, en ze zien er hetzelfde uit.**
   De eerste is de hover van valkuil 14. De tweede is `:focus-visible`: Home
   Assistant zet de focus op het element dat een dialoog opende en GEEFT DIE
   TERUG als de dialoog dichtgaat. Die teruggave is programmatisch, en dan matcht
   `:focus-visible` wél — ook na een tik met je vinger. Gemeten op de
   rookmelderkaart op 26 augustus 2026: `outline: 2px solid rgb(25,143,217)` die
   bleef staan tot je ergens anders tikte. Opgelost in `DacCard`
   (`bewaakFocusRing_`) voor alle kaarten tegelijk: focus die na een TIK alsnog
   `:focus-visible` matcht gaat eraf, focus na een TOETS blijft staan. Repareer
   je alleen de hover, dan blijft de helft van de klacht staan — dat is precies
   wat er gebeurde.

19. **Het bewerkgereedschap van Home Assistant is te leen, en dat scheelt een
   nabouw.** In de bewerkmodus zijn `hui-card-edit-mode` (de overlay met het
   potlood en het driepuntsmenu), `ha-sortable` (slepen) en `hui-section`
   allemaal gedefinieerd. Ze hebben genoeg aan een NEP-`lovelace`
   (`{editMode: true, saveConfig: async () => {}}`) en melden wat ze doen met
   gebeurtenissen die omhoog borrelen (`ll-edit-card`, `ll-duplicate-card`,
   `ll-delete-card`, `ll-copy-card`, `ll-change-grid-options`). En de
   kaartkiezer (`hui-dialog-create-card`) is niet aan te roepen maar wel uit te
   lokken: een verborgen `hui-section` met een nepdashboard, en dan
   `ll-create-card` afvuren vanuit zijn `_layoutElement`. Vondst van Bubble
   Card; zie `docs/kaarten-bewerken-als-in-ha/RAPPORT.md`.

20. **Maar die kiezer opent daarna HA's eigen `hui-dialog-edit-card`, en dat is
   DEZELFDE dialoog waar jouw editor in staat.** Home Assistant hergebruikt het
   element en zet er andere parameters in; jouw editor is dan weg, met de config
   die erin stond. Gemeten op 26 augustus 2026. Vang het `show-dialog`-signaal af
   (`stopImmediatePropagation`), haal `detail.dialogParams.cardConfig` eruit, en
   **sluit de kiezer zelf** — hij sluit normaal pas bij het doorgeven dat je net
   hebt tegengehouden.

21. **Na het wissen van de service worker (valkuil 15) stopt Home Assistant in
   dat tabblad met het opbouwen van views.** `hui-root` krijgt geen `_curView`
   meer, het scherm blijft leeg, en er staat geen fout in de console. Elke
   conclusie die je daarna uit een leeg scherm trekt is onzin -- op 26 augustus
   2026 zijn er zo twee onterechte "deze kaart sloopt de view" uit gerold.
   Herstellen: `docker restart ha-lovelace` EN een vers tabblad. En let op: in
   deze build geeft rechtstreeks naar `?edit=1` navigeren ook een lege view;
   de bewerkmodus zet je aan met het potlood rechtsboven.

   **Bijstelling van later diezelfde dag:** het is NIET onherstelbaar. Hetzelfde
   profiel dat 's middags geen enkele view meer bouwde -- ook niet zonder onze
   kaarten -- deed het 's avonds weer, zonder ingrijpen. Trek dus geen conclusie
   over onbruikbaarheid; probeer het later opnieuw.

   **Tweede bijstelling, 28 augustus 2026: het wissen van de service worker is
   ook de WEG ERUIT.** Toen dit opnieuw gebeurde -- `hui-root` zonder `hui-view`,
   `hui-sections-view` niet eens gedefinieerd, geen fout in de console -- hielp
   precies dat: de service worker en de caches wissen, tabblad sluiten, vers
   tabblad. Daarna bouwde alles weer.

   **Derde bijstelling, 29 september 2026: kijk eerst of het tabblad VERBORGEN
   is.** Na het wissen van de service worker bouwde geen enkele view meer, ook
   "Thuis" niet, ook niet in een vers tabblad en ook niet na
   `docker restart ha-lovelace`. `visibilityState` was `hidden`. Zodra het
   tabblad zichtbaar werd, stond de view er binnen een tel: 1 view, 3 secties,
   2 badges. Een eerste lading in een verborgen tabblad gaat soms wel goed, dus
   dat het eerder die dag wél bouwde zegt niets. Staat `visibilityState` op
   `hidden`, haal het tabblad dan eerst naar voren (of vraag het hem) voordat je
   iets anders probeert.

   **En hoe je in vijf minuten weet dat het niet aan je kaart ligt.** Deze fout
   is die dag drie keer verkeerd gediagnosticeerd (de nieuwe config, de
   sections-view, de kaart zelf). Twee toetsen die het meteen uitwijzen:

   - **Bouwt het automatisch gegenereerde dashboard "Thuis" nog wel?** Doet die
     het en de rest niet, dan ligt het aan de frontend van HA in dat tabblad.
   - **Hang je kaart met de hand in de pagina** en kijk of hij zich tekent:

     ```js
     const el = document.createElement("domotiapp-camera-card");
     el.setConfig(config);
     el.hass = document.querySelector("home-assistant").hass;
     document.body.appendChild(el);
     ```

     Dat is de echte kaart met de echte `hass` en de echte websocket -- alleen
     zonder de view-laag van Home Assistant eromheen. Tekent hij zich daar wél,
     dan zit het probleem in die laag en niet bij jou. Het is bovendien een
     bruikbare meetopstelling: er kan gewoon met een echte klik in geklikt
     worden.

22. **De slagschaduw op een kaart van één rasterrij is een vlek.** Een schaduw
   van 18px omlaag met 40px onscherpte valt weg onder een kaart van drie rijen,
   maar staat onder een kaart van 56px net zo hoog als de kaart zelf -- en drie
   van die kaarten onder elkaar geven donkere banden. `--dac-shadow` draagt
   daarom sinds 0.14.0 alleen nog de haarlijn bovenlangs. Zwevende dingen (de
   navbalk, zijn menu, het mediazoekscherm) houden hun schaduw wél: daar is hij
   de enige aanwijzing dat er iets boven iets anders hangt.

23. **`ha-form` schrijft zijn config bij ELKE toetsaanslag terug door
   `setConfig`, en een editor die zijn eigen echo niet herkent gooit je eruit.**
   De entiteiten-editor vergelijkt daarvoor `uitgekleed(naarRijen(config))` met
   wat hij zelf wegschreef. Voeg je een eigenschap toe aan de UITVOER
   (`uitgekleed`) maar niet aan het INLEZEN (`naarRijen`), dan verschilt die
   vergelijking altijd, herbouwt de editor per aanslag, en verdwijnt het veld
   onder je vingers. Dat kostte de kolomkoppen én het typen tegelijk. Het
   rekenwerk staat daarom sinds 26 augustus 2026 los in
   `src/editor/entities-rijen.js`, met een test die eist dat alles wat eruit
   gaat er ook weer in komt.

24. **Een kaart die kinderen cachet moet die cache legen in `setConfig`.**
   `DacCard.setConfig` gooit de hele shadow-DOM weg. Wat er in een `Map` staat
   hangt daarna nergens meer, maar de Map weet dat niet -- en een `if
   (cache.has(i)) return` slaat dan het opnieuw opbouwen over. De tabbladenkaart
   bleef zo LEEG na de eerste wijziging in de editor.

25. **`element.isConnected` is `false` tijdens de eerste opbouw in een
   kaarteditor.** Home Assistant maakt het voorbeeld en zet de config VOORDAT
   het element in het document hangt. Een herkansing die daarop afhaakt (`if
   (!el.isConnected) return`) stopt dus meteen en komt nooit terug. Zoek het
   element elke ronde opnieuw op in plaats van een verwijzing vast te houden.
   Idem voor de editor zelf: die komt later dan het voorbeeld -- wacht op de
   `hui-dialog-edit-card`-voorouder en zoek de editor pas op bij de KLIK.

26. **`dialog-box` van Home Assistant is er niet.** Op een vers geladen
   dashboard is `customElements.get("dialog-box")` gewoon `undefined`; hij wordt
   lui geladen. Een `show-dialog` met die tag doet dan niets, zonder fout. Voor
   "Weet je het zeker?" gebruiken we daarom `src/vraag.js` -- een eigen scherm
   dat er altijd is. Gemeten op 26 augustus 2026.

27. **Importeer geen custom element vanuit `ha.js`.** Dat bestand wordt in
   gewone Node-tests geladen, en een `class ... extends HTMLElement` op
   modulescope gooit daar de halve testsuite om. Laat het element zich AANMELDEN
   bij `ha.js` (`meldVraagAan`) en importeer het vanuit `index.js`.

28. **"Unknown command." betekent niet dat er iets stuk is, maar dat je te vroeg
   bent.** De WebSocket-commando's van deze integratie worden geregistreerd als
   de config entry wordt OPGEZET; tot dat moment kent Home Assistant ze niet en
   antwoordt hij `unknown_command`. Gemeten op 26 augustus 2026, meteen na een
   herstart:

   ```
   [  3.36s] websocket open
   [  3.36s] FOUT — unknown_command: Unknown command.
   [  3.87s] OK — scenes geladen
   ```

   Op een kale testinstance een halve seconde; op een installatie met veel
   integraties veel langer. Wie het eerst terug is na een herstart verliest --
   de companion-app op een telefoon verbindt onmiddellijk opnieuw en tekent het
   scherm dat openstond. Dat is precies hoe de eigenaar het meldde: op één
   telefoon deed hij het niet, op een andere telefoon en op Windows wel.

   **En het is NIET de gebruiker.** Zijn vermoeden was dat het aan het gewone
   (niet-beheerders)account lag; nagemeten met twee echte logins in één instance
   en het maakt geen verschil. Het commandoregister van `websocket_api` staat
   per HA-installatie, niet per verbinding en niet per gebruiker. Neem die
   diagnose dus niet over -- meet hem.

   Elke kaart die een eigen WS-commando aanroept hoort daarom `nogNietGereed`
   uit `src/herkansing.js` te gebruiken en het straks opnieuw te vragen.

29. **`box-sizing` staat NIET overal op `border-box`.** De bevestigingsvraag
   stond op `width: min(420px, 100%)` met 22px padding, en zonder border-box
   telt die padding er bovenop: op een scherm van 390 CSS-pixels werd dat vak
   396 breed in een laag die er 350 te geven had, en liep het dus over allebei
   de schermranden. Dat las als "past niet op mobiel", en de verleiding is dan
   om aan de MATEN te gaan draaien. Meet eerst de breedte van het vak tegen
   `window.innerWidth`: 466 in een venster van 500 is geen smaakkwestie.
   Componenten die het wél goed doen zetten `*, *::before, *::after {
   box-sizing: border-box; }` bovenaan hun eigen CSS.

30. **"De server is bij" zegt NIETS over wat een client draait.** Op 26 augustus
   2026 meldde de eigenaar een fout die in de uitgave van een uur eerder was
   opgelost. Gemeten op zijn installatie: de bundel die zijn Home Assistant
   uitserveerde was tot op de sha256 gelijk aan die op schijf. **Zijn telefoon
   draaide gewoon oude code**, en dat is bevestigd doordat het legen van de
   frontendcache het verhielp.

   De reden is de companion-app: die houdt zijn webview **dagen** in leven. Een
   herstart van Home Assistant herstelt de websocket en laat de JavaScript
   staan. `loader.py` zorgt dat elke PAGINALADING op de juiste bundel uitkomt --
   maar er komt geen paginalading.

   Sinds 0.18.0 lost `src/verouderd.js` dat op: de bundel vergelijkt zijn eigen
   hash (`import.meta.url`) met die van de lader en herlaadt eenmalig zodra de
   pagina zichtbaar wordt. **Trek dus nooit een conclusie over de code op een
   toestel uit wat de server serveert**, en vraag bij een melding die "al
   opgelost" zou moeten zijn éérst welke versie dat toestel draait.

31. **esbuild gooit commentaar weg, dus een commentaarwijziging geeft dezelfde
   bundelhash.** Bij het naspelen van een verouderde pagina is er eerst een
   regel commentaar aan een bronbestand toegevoegd en opnieuw gebouwd; de bundel
   was byte-identiek (`480465 bytes`, dezelfde sha256) en er viel dus niets te
   meten. Wil je een andere hash, wijzig dan iets dat de bundel HAALT -- een
   constante, een string. Handig om te weten voor het omgekeerde geval ook: een
   commit die alleen commentaar aanraakt hoeft de gecommitte bundel niet te
   veranderen, en `npm run verify` klaagt dan terecht niet.

32. **De recorder van Home Assistant schrijft met VERTRAGING weg.** Wie
   `history/history_during_period` aanroept vlak nadat er iets gebeurd is, krijgt
   dat laatste er niet bij. Gemeten op 28 augustus 2026 in de testinstance:

   ```
   melder gaat aan   10:55:41
   opgehaald         10:55:43  ->  de nieuwe regel ontbrak
   opgehaald         10:55:59  ->  hij stond er
   ```

   Twee seconden is dus te kort, vijf is genoeg gebleken. Het venijn zit in wat
   je ONDERTUSSEN wél ziet: een merkje dat uit `hass` komt verschijnt meteen, en
   dan lijkt de lijst eronder kapot in plaats van traag. Deze meting komt uit een
   tijdlijn die de geschiedenis las; die is er niet meer (de snapshots van de
   bewakingsmotor zijn de bron geworden), maar de marge geldt voor alles wat de
   recorder kort na een gebeurtenis uitleest.

33. **Een uitklapblok in `ha-form` met een `name` NESTELT zijn waarden.**
   `ha-form` geeft een blok met een naam `data[name]` mee in plaats van de hele
   config, dus `presets` belandt dan als `presets_blok: {presets: ...}` in de
   YAML en de kaart vindt zijn eigen instellingen niet meer terug. Precies
   hetzelfde als bij `row()`, waar de lege `name` ook geen versiering is. Zo
   stond `section()` in `src/editor/base.js` sinds het begin, en het is nooit
   opgevallen omdat geen enkele kaart hem gebruikte -- de eerste die hem gebruikt
   loopt er dus vol in. Sinds 28 augustus 2026 heeft hij een lege naam en een
   aparte `title`, en geeft `DacEditor.label()` voor een `expandable` die titel
   terug. Toets het na met `Object.keys(config).filter(k => typeof config[k] ===
   "object")`: daar hoort niets in te staan.

34. **In een pop-up is `position: fixed` niet vast aan het scherm.** Zodra een
   voorouder een `transform`, `filter` of `backdrop-filter` heeft, wordt DIE het
   referentievlak. De pop-ups van bubble-card -- waar de eigenaar het halve
   dashboard mee opbouwt -- schuiven open met een transform, en dus:

   - vulde het opslagscherm van de camerakaart de pop-up in plaats van het
     scherm, met zijn kop (en dus de terugknop) erbuiten;
   - landde een menu dat met vensterkoördinaten geplaatst werd buiten beeld. Je
     ziet dan alleen dat de knop oplicht en verder niets gebeuren. Gemeld op
     28 augustus 2026: *"als ik op vandaag klik wordt hij blauw en gebeurt er
     niets."*

   **Alles wat over het scherm hoort te liggen, hangt daarom aan
   `document.body`** -- de bevestigingsvraag (`vraag.js`), het mediazoekscherm en
   sinds 0.31.2 ook het opslagscherm van de camera (`cards/camera-archief.js`).
   Dat staat sinds 26 augustus in de kop van `vraag.js`, en het is op 28 augustus
   alsnog misgegaan in een ander bestand: **kennis in één bestand is geen
   bewaking.**

   En andersom: iets dat aan een KAART hoort (een uitklaplijstje bij een knop)
   houd je juist `absolute`. Fixed ontsnapt wel aan `overflow: hidden`, maar valt
   om in een pop-up. Zit de kaart in de weg met `overflow: hidden`, haal dat dan
   daar weg in plaats van naar `fixed` te grijpen.

35. **Niet elke melder wordt `on`.** Een `event`-entiteit draagt het TIJDSTIP van
   de laatste gebeurtenis als toestand -- er valt niets om te slaan -- en een
   `lock` gaat naar `unlocked`. Wie op `state == "on"` filtert, mist ze allebei
   zonder een spoor in het logboek. Gemeld op 28 augustus 2026: het ontgrendelen
   van zijn voordeur leverde geen snapshot op terwijl het in zijn Home Assistant
   keurig binnenkwam:

   ```
   12:26:03   event.voordeur_toegang   -> 2026-08-28T12:26:03.818+00:00
   12:26:20   lock.voordeur            -> unlocked
   ```

   **UniFi doet dit overal:** Access levert ontgrendelen en aanbellen als
   `event`, en Protect levert zijn slimme detecties óók als `event`
   (`event.fietsenhok_voertuig`) naast de `binary_sensor`. Zie `is_detectie()` in
   `bewaking/motor.py` voor de regel per domein.

   **En `device_class` is een feit waar een naam een gok is.** `doorbell` maakt
   van een entiteit een deurbel, hoe hij ook heet. Dat gaat vóór het raden op
   woorden -- zie `raadSoort` in `cards/camera-filters.js`.

36. **Twee integraties kunnen hetzelfde apparaat ANDERS noemen dan hetzelfde
   apparaat.** In zijn huis heten het UniFi Access-slot en de UniFi
   Protect-camera allebei "Voordeur", maar het zijn twee apparaten met twee
   ID's. `camera-logica.js` koppelt een melder aan een camera op het APPARAAT en
   met opzet niet op de naam (zie de kop daar). Bij UniFi valt die koppeling dus
   weg, en dan hoort de melder bij ALLE camera's van de kaart -- één
   ontgrendeling zou vijf snapshots opleveren. Daar is het veld *"↳ hoort bij
   welke camera"* voor, en bij UniFi is het invullen ervan geen luxe.

37. **Een `tag` op een melding VERVANGT de vorige met dezelfde tag.** Dat is
   precies wat je wilt bij twintig bewegingen op dezelfde oprit, en precies wat
   je NIET wilt als er twee verschillende dingen aan dezelfde camera hangen. Bij
   hem hingen `event.voordeur_deurbel_drukken` en `event.voordeur_toegang`
   allebei aan `camera.voordeur`, en dan duwde "Ontgrendelen" de melding
   "Aanbellen" van zijn scherm. Sinds 0.33.1 gaat de tag per camera ÉN melder;
   de `group` blijft gedeeld, zodat ze wel bij elkaar staan.

38. **Hij draait zijn EIGEN automatiseringen naast onze kaarten.** Op zijn
   installatie staan blueprint-automatiseringen die bij dezelfde gebeurtenis ook
   een snapshot maken en een melding sturen (`Bezoeker voordeur snapshot +
   notificatie`, `Ontgrendeling voordeur snapshot + notificatie`, en dezelfde
   voor de oprit en het fietsenhok). Krijgt hij twee meldingen of gedraagt er
   zich één anders dan de onze, kijk dan eerst of het er twee zijn:

   ```
   GET /api/states  ->  automation.*  met attributes.last_triggered
   GET /api/config/automation/config/<id>
   ```

   Vraag het hem daarna; het is zijn huis en zijn keuze welke van de twee blijft.
   Neem niet aan dat een melding die zich vreemd gedraagt van ons is.

39. **`ha-form` lijnt de cellen van een `row()` BOVENLANGS uit.** Twee
   schakelaars naast elkaar staan dus alleen recht als de hulpteksten eronder
   even hoog zijn. Op 30 augustus 2026 in de rolluik-editor gemeten: onder de
   ene stond een hulptekst van twee regels en onder de andere een van drie, en
   de twee schakelaars stonden **17,8px** uit elkaar (y=617,5 en y=635,3). Dat
   leest als slordigheid, en het is niet met een maat te repareren -- de ene
   hulptekst wordt bij een langere entiteitsnaam vanzelf weer een regel langer.
   Zet zulke velden dus onder elkaar; dat is bovendien de vorm die de eigenaar
   voor editors wil (zie *Vormregels*). Gebruik `row()` voor velden ZONDER
   hulptekst, of voor twee die er allebei een van dezelfde hoogte hebben.

40. **Verklein het browservenster NIET met `resize_window`, en reken op een
   verborgen tabblad niet met `setTimeout`.** Twee dingen die op 7 september
   2026 samen een uur kostten:

   - Na `resize_window` naar 430 breed bleef `innerWidth` gewoon 1920, maar
     gaf elke schermafdruk daarna `Page.captureScreenshot timed out`. Terug
     naar 1600 breed herstelde het één keer, en daarna niet meer. Een smalle
     vorm meet je door de kaart met de hand in de pagina te hangen in een
     `div` van 350px (valkuil 21), niet door het venster te verkleinen.
   - In een verborgen tabblad (`visibilityState === "hidden"`) vertraagt
     Chrome timers tot één per seconde: een lus van 40 × 250 ms duurde 39
     seconden. Kliks komen nog wél aan en `fetch` werkt, maar het lazy laden
     van `hui-dialog-edit-card` kwam niet meer door: de editor gaat dan niet
     open, ook niet via `ll-edit-card`. Voor de kaartproef is dat geen
     probleem; voor de editorproef moet het tabblad zichtbaar zijn, en dat is
     één zin aan de eigenaar.

   En de afvaldatum: **`new Date("Vandaag, 07-09-2026")` is 9 juli.** V8 slaat
   onbekende woorden vóór het eerste getal over en leest de rest Amerikaans.
   `parseDate` in `ha.js` zoekt de datum daarom ergens in de tekst en laat
   `new Date()` nooit meer een tekst met een streepjesdatum zien.

41. **Noem een parameter van een WS-commando nooit `id`.** Elk bericht van
   Home Assistant draagt zelf een `id` (het berichtnummer), en `msg["id"]` is
   dan dat getal en niet jouw waarde. `bestand/verwijder` gaf zo
   `KeyError: 'result'` in de test, zonder een woord over de oorzaak. Gevonden
   op 9 september 2026; de parameters heten nu `persoon` en `bestand`.

42. **`wire()` draait terwijl `isConnected` nog false is, dus zeg een
   abonnement daar niet op af.** Home Assistant zet `hass` vóórdat het element
   in de view hangt (valkuil 25), en `set hass` bouwt de kaart meteen. Een
   `if (!this.isConnected) opzeggen()` na het `await` van
   `subscribeMessage` zegt het abonnement dan meteen weer op, en de kaart
   krijgt daarna nooit meer een wijziging -- terwijl zijn eigen aanroepen
   gewoon werken, zodat het eruitziet alsof alles in orde is. Gemeten op
   9 september 2026 op het infoscherm: de tik op een naam werkte, een
   wijziging uit het beheer kwam nooit. Zet een `dood`-vlag via `teardown_`
   en toets die (zie `abonnement_` in `infoscherm-card.js`). De weerkaart
   heeft de oude toets nog.

43. **Een `<button>` is in Chrome geen echte flexcontainer.** Kinderen worden
   gecentreerd en krijgen geen hoogte; met `-webkit-line-clamp` erin schoof de
   samenvatting over de titel heen. Een tegel die klikbaar moet zijn is een
   `<div role="button" tabindex="0">`, met een eigen `:focus-visible`.

44. **`display: flex` op een klasse wint van `[hidden]`.** De browser zet
   `[hidden]` op `display: none` met een lage voorrang; een `.vak { display:
   flex }` erbovenop laat het vak gewoon staan. Elke kaart die `hidden` op een
   flex- of grid-element zet heeft `[hidden] { display: none !important; }`
   nodig in zijn eigen CSS.

45. **`StreamReader.read(n)` van aiohttp geeft wat er TOEVALLIG binnen is**,
   niet n bytes en niet de hele body. De NOS-feed kwam zo half aan, met
   "unclosed CDATA section" als fout. Lees in stukken (`iter_chunked`) tot het
   einde, met een teller voor de bovengrens.

46. **Een mediaquery ziet het venster, niet de kaart.** Een kaart in een kolom
   van 500 px in een venster van 1920 krijgt de brede opmaak. Gebruik
   `container-type: inline-size` op `:host` en `@container` in plaats van
   `@media` voor alles wat van de kaartbreedte afhangt.

47. **Een schermafdruk van de browsertool heeft niet altijd dezelfde schaal.**
   Op 10 september 2026 kwam dezelfde pagina in één sessie terug als 1568
   breed voor 1920 CSS-pixels (factor 0,817) én als een uitsnede op factor
   1,0 (de zijbalk van 256 px stond er 256 px breed op). Reken de factor dus
   niet uit de breedte van de afdruk, maar uit een element waarvan je de
   CSS-maat kent -- de zijbalk van Home Assistant is 256 px -- of gebruik een
   klikpunt dat je uit `getBoundingClientRect()` haalt en controleer met een
   capture-luisteraar waar de klik landde (valkuil 14).

   **Maak in een NIEUW tabblad eerst een schermafdruk voordat je klikt.**
   Zonder afdruk is er nog geen schaal, en dan leest de browsertool de
   coördinaten als CSS-pixels. Op 14 oktober 2026 werd een al omgerekend
   klikpunt zo nog een keer verkleind (847 werd 690). De klik landde op een
   andere knop van dezelfde kaart en zette een airco op Drogen. Na één
   schermafdruk klopte hetzelfde klikpunt wel.

48. **Een MCP-tabblad sluiten kan de hele tabgroep laten verdwijnen.** Na
   `tabs_close_mcp` op het oude tabblad meldde `tabs_context_mcp` "No tab
   group exists", ook al stond het nieuwe tabblad nog open; daarna waren alle
   tab-ID's ongeldig en moest de groep opnieuw aangemaakt worden (in een nieuw
   venster). Sluit een oud tabblad dus pas aan het EIND, en reken erop dat de
   ID's daarna niet meer kloppen.

49. **Een herstart van de container is nodig voor Python-wijzigingen; de
   config entry herladen is niet genoeg.** Home Assistant houdt de
   geïmporteerde modules vast; na een `reload` van de entry draait
   `store.py` van vóór de wijziging, terwijl de bundel (die van schijf wordt
   gelezen) wél nieuw is. Op 10 september 2026 gaf dat een stand zonder
   `indeling` bij een kaart die erom vroeg. Bundel gewijzigd: entry herladen.
   Python gewijzigd: `docker restart ha-lovelace`, en daarna een vers tabblad.

50. **`querySelector("span:last-child")` vindt het eerste element dat de
   laatste van ZIJN ouder is, niet de laatste span van het geheel.** In het
   beheer stond de tekst "Aanwezig" achter een schakelaar die zelf een
   `<span><input><span></span></span>` is; de zoekopdracht vond dat binnenste
   span en schreef de tekst dwars door het knopje heen ("ezig Afwezig" op de
   schermafdruk van 10 september 2026). Geef zo'n tekst een eigen klasse en
   zoek daarop; een structurele selector is geen naam.

51. **Pointer capture gaat verloren zodra het element uit de DOM gaat**, ook
   als het meteen weer wordt ingevoegd. Een rij die tijdens het slepen met
   `insertBefore` van plek wisselt, verliest daarmee zijn `pointermove` en
   `pointerup`: hij sprong één plek en bleef "hangen", zonder opslaan. Zet de
   luisteraars voor slepen op `window` (capture) en niet op het element met
   `setPointerCapture`. Het raster van de indeling heeft daar geen last van,
   want dat verplaatst niets in de DOM tijdens het slepen.

52. **Een `overflow`-container verliest zijn scrollpositie op `display:
   none`.** De mededelingenreeks staat op "3 van 3", een pagina gaat open
   (het raster gaat op `display: none`), en bij terugkomst staat hij op
   "1 van 3". Dat is Chrome, niet de kaart; hier is het ook wat je wilt. Maar
   meet nooit `scrollLeft` of `clientWidth` van iets dat op dat moment
   verborgen is: allebei zijn dan nul, en een teller die erop rekent zegt dan
   iets anders dan wat er straks in beeld staat.

53. **In de bewerkmodus van een panel-view ligt de knop "Bewerken" ONDER een
   beeldvullende kaart, en de view scrolt niet.** Home Assistant zet die
   knop in `hui-card-options` onder de kaart; een kaart van `100dvh - top`
   duwt hem uit beeld (gemeten op 10 september 2026: knop op y=874 in een
   venster van 855). Dat las bij de eigenaar als "ik kan geen verlichting
   toevoegen in de GUI-editor". Een beeldvullende kaart hoort in de
   bewerkmodus korter te zijn; `inBewerkmodus_()` in de infoschermkaart
   zoekt `hui-card-options` als voorouder -- als gewone ouder, niet als
   shadow host.

54. **Een raster met automatische rijen in een `flex: 1`-kind krimpt zijn
   rijen tot wat er past**, niet tot de inhoud: lampen van 17px met een chip
   van 31px erin (gemeten op 10 september 2026). Wil je de EIGEN maat van de
   rijen weten, zet de lijst dan even op `flex: 0 0 auto`, meet, en zet hem
   terug. Zie `pasBij_` in de infoschermkaart.

55. **Een keuze met waarde `""` in een `ha-form`-keuzelijst is niet te
   kiezen.** `DacEditor.patch_` haalt lege waarden uit de config (met opzet:
   een leeg veld hoort niet in de YAML), dus de keuze valt meteen terug op
   de standaard. Geef zo'n keuze een echte waarde (`geen`).

56. **Een vloeiende kromme door ongelijk verdeelde punten maakt lussen.**
   Catmull-Rom door vijf metingen binnen een minuut naast een gat van
   23 uur gaf een krul aan het eind van de energielijn (10 september 2026).
   Zet de punten eerst op een gelijk rooster (`verdunReeks`) en laat een
   stuurpunt nooit terug in de tijd gaan (`vloeiendPad`).

57. **`ShowWindow(h, SW_RESTORE)` haalt het Chrome-venster uit de maximale
   stand, en dan is je hele meting van daarvoor onbruikbaar.** Dat is de
   handeling uit valkuil 40 om een verborgen tabblad naar voren te halen, en hij
   werkt: `visibilityState` werd `visible` en `hasFocus()` werd `true`. Maar het
   venster ging van 1920 naar 958 CSS-pixels breed, de view werd één kolom, en
   elke `getBoundingClientRect()` van vóór dat moment wees naar een andere plek
   dan waar het element nu stond. Meet `innerWidth` en de rechthoeken dus
   OPNIEUW na het naar voren halen, en reken de schaalfactor van de schermafdruk
   daar ook opnieuw uit (valkuil 47). Op 17 september 2026 klopte de eerste
   klikcoördinaat daardoor 400px niet.

58. **Een badge is voor de EIGENAAR geen kaart, en dat kost een ronde.** De
   terugknop is in 0.44.0 als badge gebouwd op een vraag waarin
   `mushroom-chips-card` stond -- en dat is een kaart. Hij zocht hem twee keer
   in de kaartkiezer en vond hem niet. Het verschil is niet alleen waar hij in
   de kiezer staat: een badge kan **alleen in de kop van een view** staan, en
   een bubble-card-pop-up heeft geen kop. Bouw je iets dat in een pop-up hoort
   te kunnen staan, dan is het een kaart. Sinds 0.46.0 is de terugknop allebei,
   met gedeeld gedrag in `badges/badge-logica.js`.

   En als hij een kaart van ons niet kan vinden: **de kaartkiezer opent op het
   tabblad "Per entiteit"**, en een kaart zonder entiteit staat daar nooit bij.
   Hij staat op "Per kaart".

59. **Chrome naar voren halen steelt de toetsaanslagen van de eigenaar.** Het
   trucje uit valkuil 40 (`SetForegroundWindow` plus `^{TAB}`) werkt, maar het
   neemt de focus weg uit het venster waar hij op dat moment in typt. Op
   26 september 2026 zag de capture-luisteraar daarna `.`, spatie, `Z`, `I`, `e`
   op `body` binnenkomen voordat er door de meting iets getypt was, en de `e`
   opende de entiteitenzoeker van Home Assistant. Zet daarom een
   `keydown`-luisteraar op `window` VOORDAT je klikt, lees het logboek na
   afloop helemaal (niet alleen je eigen aanslagen), en meld het hem als er
   vreemde aanslagen tussen staan: wat hij typte is dan niet aangekomen waar hij
   dacht.

60. **Stuur NOOIT een toets voordat je gecontroleerd hebt dat Chrome vooraan
   staat, en controleer dat vóór ELKE toets.** Op 29 september 2026 ging het
   zo: `SetForegroundWindow` op het Chrome-venster lukte niet, want de eigenaar
   had **Fortnite** vooraan staan (een spel houdt de voorgrond vast). Het script
   keek alleen of het DOEL al vooraan stond, en stuurde anders `^{TAB}` -- dertig
   keer, allemaal naar het spel. Zijn Chrome bleef onaangeroerd; zijn spel kreeg
   dertig keer Ctrl+Tab.

   De regel is dus: na `SetForegroundWindow` de titel van
   `GetForegroundWindow()` lezen, en alleen als die op `- Google Chrome` eindigt
   een toets sturen; in de lus opnieuw, vóór elke aanslag. Staat er iets anders
   vooraan, dan STOPPEN en het hem vragen -- ook als hij eerder zei "haal jij het
   naar voren". Dat was toestemming voor Chrome, niet voor wat er toevallig
   vooraan staat.

   En kijk eerst WAT er vooraan staat voordat je iets naar voren haalt. Op
   30 september 2026 stond het Chrome-venster met het tabblad er al; lezen van
   `GetForegroundWindow()` (zonder één toets) was genoeg om dat te zien.

61. **De browsertool kapt lange uitvoer af, dus haal grote gegevens er via Home
   Assistant uit.** Een `javascript_tool`-antwoord houdt na een paar duizend
   tekens op (`[TRUNCATED]`), en alles wat op een token of een query string lijkt
   wordt geblokkeerd (valkuil 5). Wat wél werkt: in de pagina
   `hassConnection.conn.sendMessagePromise({type: "frontend/set_user_data", key,
   value})`, en daarna in Python over de websocket `frontend/get_user_data`
   lezen. Zo zijn op 29 september 2026 honderden CSS-variabelen, een opname van
   alle WS-verzoeken van de kaarten en de vertalingen van HA naar buiten
   gekomen, zonder ze in het gesprek te plakken.

   Een opname van wat kaarten aan de server vragen maak je door
   `conn.sendMessagePromise` en `conn.subscribeMessage` in de pagina te omwikkelen
   en daarna elke pop-up te openen: de kaarten in een Bubble-pop-up vragen pas
   iets als hij opengaat.

62. **Python op Windows schrijft Windows-regeleindes.** `open(p, "w")` maakt van
   elke `\n` een `\r\n`; wie zo een bronbestand bewerkt, verandert ongemerkt elke
   regel (Git waarschuwt met "CRLF will be replaced by LF"). Schrijf met
   `newline="\n"`, of lees en schrijf binair. En `re.sub` met een Windows-pad in
   de VERVANGING geeft `bad escape \d`: gebruik daar een vervangfunctie, of de
   Edit-tool (hetzelfde soort val als valkuil 13).

63. **`hass.themes.darkMode` zegt niet of het dashboard donker is.** Home
   Assistant zet hem op `false` voor ELK gekozen thema zonder `modes:`, ook als
   dat thema zwart is met witte letters. Gemeten op 30 september 2026 met het
   thema van de eigenaar in de testinstance:

   ```
   thema KOPO      darkMode false   heeft modes: nee   --primary-text-color #FFF
   ```

   Wie `darkMode` volgt zet op zijn donkere dashboard lichte kaarten neer. Lees
   de tekstkleur van het thema; en doe dat niet met `getPropertyValue` (daar
   kan `white`, een `var()` of een `color-mix()` in staan) maar door de
   variabele in een echte kleureigenschap te zetten en `getComputedStyle` te
   vragen: die geeft altijd `rgb()`. Zie `themaCss` in `theme.js`.

64. **Een dubbele backslash in een script dat je via de Bash-tool aan `node`
   voert, komt als GEEN backslash aan.** Valkuil 13, in een nieuwe vorm: een
   heredoc met een aangehaalde eindmarkering zou niets mogen opeten, en toch
   werd `\\s*` in een sjabloonliteral `s*`, en `\\b` een BACKSPACE-teken in
   het bestand. Het gevolg op 30 september 2026: een regex in `check-css.mjs`
   die niet compileerde, en een zoektekst met `\\n` die "niet gevonden" gaf
   in een bestand waar hij gewoon in stond. Een ENKELE backslash (voor een
   dollarteken of een backtick in een sjabloonliteral) komt wel goed door.
   Staat er een dubbele in wat je wilt schrijven, schrijf het script dan eerst
   met de Write-tool naar de kladmap en voer dat uit, of gebruik de Edit-tool.
   Hetzelfde geldt voor een script waarin zelf een heredoc-markering als tekst
   voorkomt: dat gaf `unexpected EOF`.

65. **`git checkout -- <bestand>` zet NIET terug naar hoe het net was, maar
   naar de laatste commit.** Bij het aantonen dat een bewaker vangt is een
   bronbestand even stukgemaakt en daarna met `git checkout --` "hersteld";
   dat gooide ook de vier wijzigingen van die ronde in dat bestand weg, omdat
   er nog niets gecommit was. Er stond toevallig een kopie. Maak voor zo'n
   proef een kopie en zet DIE terug, of doe de proef in een worktree.

66. **Een schermafdruk lukt ook in een verborgen tabblad, en een view bouwt
   daar ook, maar traag en niet altijd.** Op 30 september 2026 stond het
   testtabblad de hele ronde op `hidden` (de eigenaar werkte in een ander
   venster, en valkuil 60 zegt: afblijven). Wat werkte: schermafdrukken, echte
   kliks (`isTrusted: true`), de dialogen van de config flow en de options
   flow. Wat niet werkte: een view van 36 kaarten was na een harde herlading
   een halve minuut leeg en soms langer; het driepuntsmenu van een integratie
   ging niet open; en een `setTimeout`-lus van 45 tellen liet de browsertool op
   zijn tijdslimiet lopen. Wat hielp: naar een kleine view laden en dan op het
   tabblad van de grote klikken (navigeren binnen de pagina), en wachten met
   `computer wait` in plaats van met een lus in de pagina.

67. **Lees een sensor van DomotiApp Coach aan zijn ATTRIBUTEN, niet aan zijn
   toestand.** De toestand is tekst voor mensen, en die verandert op verzoek
   van de eigenaar: de startsensor van de vaatwasser was op 26 september 2026
   in coach v0.100.0 een tijdstip, en dezelfde avond in v0.100.1 "om 14:00",
   met het tijdstip in het attribuut `start`. De vaatwasserkaart was die avond
   gebouwd tegen een nagebootste sensor in de eerste vorm, en zag daarna geen
   enkel plan meer -- zonder fout, met "Klaar om te starten" op de kaart. Het
   kwam op 7 oktober 2026 boven, toen hij het veld zelf invulde. De coach is
   een ander project met een eigen sessie; lees bij elke koppeling de kop van
   zijn `sensor.py` op dat moment, en niet wat er in een notitie of een
   eerder rapport over de vorm staat.

   En sinds coach v0.140.0 (19 oktober 2026) kan die tekst ENGELS zijn: één
   taal per installatie. "om 14:00" wordt dan "at 14:00". De laatste plek
   die op de tekst leunde ("nu" op de startsensor) leest sinds 0.80.2
   `stand: "start_nu"`; zie `docs/coach-in-het-engels/RAPPORT.md`.

68. **`git worktree add ""` WIST DE HELE HUIDIGE MAP, `.git` incluis.** Op
   11 oktober 2026 om 23:03 is zo de hele projectmap leeggemaakt, met
   `git version 2.55.0.windows.3`. Git zegt alleen "fatal: The empty string is
   not a valid path", maar dan is de map al leeg. Nagespeeld in een
   wegwerprepo: na de fout stond er niets meer, ook geen `.git`.

   De lege string kwam uit een shellvariabele. Het commando was
   `iets && W="pad"; git worktree add --detach "$W" HEAD`. Het eerste stuk
   faalde, waardoor `W` nooit gezet werd, en de `;` liet de rest gewoon
   doorlopen. Wat er verloren ging: alles wat niet op GitHub stond. Dat was een
   kwartier werk, plus `.ha-dev-config`, de hele testinstance, die niet in git
   staat.

   De regels:
   - **Geef `git worktree` en `rm -rf` nooit een variabele.** Schrijf het pad
     letterlijk uit, of gebruik `${W:?}`: dan stopt de shell als hij leeg is.
   - **Gebruik voor "draai de test tegen de oude code" geen worktree** maar
     `git archive HEAD | tar -x -C <vaste map>`. Dat raakt de repo niet aan.
   - **Push wat af is meteen**, ook als de PR nog niet klaar is. Wat op GitHub
     staat was in tien minuten terug.

69. **Een `<img>` met `height: 100%` in een GRID-vak wordt zo hoog als zijn
   eigen verhouding wil, niet als het vak.** De rij van zo'n vak is `auto`, en
   tijdens het bepalen van die rij telt de 100% als `auto`. Het logo van het
   infoscherm stond zo: een vak van 502 bij 60, een rij van 221 hoog, en het
   `overflow: hidden` liet alleen de bovenste 27% zien. Bij een klant begon de
   tekening pas op 31%, en het logo was er niet -- terwijl het vak wél ruimte
   innam (de klok zakte 35 px). Gemeten op 12 oktober 2026. De beheersessie
   hield het eerst voor een contrastprobleem (zwarte letters op donker), en
   pas toen hij het scherm op licht zette en nog steeds niets zag, kwam de
   CSS boven. In een FLEXvak lost de 100% wel op tegen de vaste hoogte; zie
   `.logo` in `infoscherm-card.js`. Een avatar met hetzelfde patroon gaat net
   goed: een liggende foto wordt door de rij opgerekt, een staande loopt eruit
   en wordt bovenaan uitgesneden.

70. **Een abonnement van een kaart overleeft een herstart van Home Assistant
   niet vanzelf, en wie dat meet moet de kaart daarna OPNIEUW opzoeken.** Na
   een herstart kent Home Assistant onze commando's even niet (valkuil 28).
   Een `subscribeMessage` die op dat moment wordt aangevraagd mislukt stil,
   en tot 0.62.2 probeerde niemand het opnieuw. Gemeten op 12 oktober 2026:
   de server zei "3 van 8" aanwezig en het infoscherm bleef "2 van 8" tonen,
   zonder herladen ook na anderhalve minuut. Voor een iPad die 24/7 aan de
   muur hangt betekent dat: geen nieuws en geen mededelingen meer tot iemand
   herlaadt. Gebruik daarom `BlijvendAbonnement` uit `herkansing.js`
   (`resubscribe: false`, opnieuw proberen bij `nogNietGereed`, opnieuw
   starten vanuit de hass-setter bij een herverbinding).

   En bij het nameten: **Home Assistant bouwt de kaart na een herstart
   opnieuw op**, in dezelfde pagina, als een NIEUW element. Een verwijzing
   van vóór de herstart (`window.__kaart`) wijst daarna naar een losgekoppelde
   kaart, en die werkt per definitie niet meer bij. De eerste meting van deze
   fout keek precies daarnaar; pas met de kaart opnieuw opgezocht en de
   oude bundel teruggezet was het een bewijs.

71. **Een klantnaam hoort niet in deze repo, ook niet in een rapport.** Deze
   repo is publiek. De eis van de eigenaar (21 september 2026, in de
   coach-repo): *"alles moet universeel en niet te linken zijn aan mij of mijn
   klanten"*. Op 13 oktober 2026 stond in `docs/airco/RAPPORT.md` toch drie keer
   de naam van een klant, met een hoofdstuk stappen voor die klant onder zijn
   dashboardnaam. De naam kwam uit het gesprek en uit een bericht van de
   coach-sessie. De coach-sessie zag het na de uitgave. De huidige stand is
   gerepareerd in #105, maar de naam staat nog in de geschiedenis (tag 0.63.0).
   Daarom:
   - Draai vóór elke PR `git grep -n -i` op de klantnamen, PER WOORD en over
     de HELE repo, deze CLAUDE.md incluis. Een map `naam-plaats` in
     `C:\dev\notities\klanten\` geeft twee zoekwoorden, en een naam met een
     tussenvoegsel ook de vorm met spaties. `thuis` en `demohuis` zijn de
     eigenaar zelf en de demo; die geven alleen ruis. Noem in deze repo ook
     als VOORBEELD nooit een echte klantmap. Pas op met `ls`: in deze shell
     zet hij een `/` achter elke map, en een grep op "naam/" vindt niets. Zo
     vond de eerste controle op
     13 oktober 2026 niets, terwijl er in twee commentaren een persoonsnaam
     stond die bij een klantmap hoort. Die is in dezelfde PR vervangen door een
     verzonnen naam.
   - Testinvoer uit een klantinstallatie gaat geanonimiseerd: namen, id's,
     ruimtes.
   - Wat per klant te doen is, staat in de notities van die klant.

   **Dat geldt net zo goed voor de eigenaar zelf en zijn huisgenoten.** Zijn
   woorden op 13 oktober 2026: *"geen namen in een publieke repo"*. Tot 0.63.1
   stonden zijn voor- en achternaam, het adres van zijn Nabu Casa en de
   voornamen van zijn huisgenoten in tests, in de werkbank, in rapporten en in
   twee foutmeldingen van de kaart (dus ook in de bundel). Uit de huidige stand
   gehaald; de geschiedenis is op zijn keuze NIET herschreven.
   - **Testgegevens gebruiken verzonnen namen,** en altijd dezelfde:
     - Bram Visser (`person.bram`, initialen BV);
     - Anna, Tom, Sophie, Kees en Mien;
     - `voorbeeldhuis.ui.nabu.casa`.
   - **In proza heet hij "de eigenaar".**
   - **Zijn GitHub-naam blijft:** die staat in elke URL van de repo.
   - **Kijk elke schermafdruk na voordat hij in `docs/` komt.** De grep vóór een PR slaat `.png` over. De
     meldingenkaart in de testinstance toont een persoon met een echte voornaam (gezien op 12 december 2026); een
     afdruk van die kaart hoort er dus niet in.
   - **De echte namen staan in de privénotities van de eigenaar.** Neem ze mee
     in de grep van hierboven, en kijk na een vervanging of een test op
     VOLGORDE leunde: een lijst op naam sorteert anders als "Gast" ineens na
     "Bram" komt in plaats van vóór de echte naam.

72. **Home Assistant weigert een eigen integratie `dreame_vacuum` met een laag
   versienummer.** De nep voor de robotstofzuigerkaart heette eerst `0.0.1`, en
   dan zegt het log *"Version 0.0.1 of custom integration 'dreame_vacuum'
   crashes Home Assistant and was blocked from loading"*. Een config flow
   starten geeft daarna alleen `Invalid handler specified`. Home Assistant
   houdt een lijst bij van oude versies van echte HACS-integraties die hem
   lieten vallen, en die lijst kijkt alleen naar domein en versie. Een nep
   onder een echt domein krijgt daarom een hoog nummer (de Dreame-nep staat op
   `9.0.0`). Gemeten op 15 oktober 2026 tegen HA 2026.8.

73. **Een klik op een tijdveld (`<input type="time">`) landt op het uur- OF op
   het minutendeel, en dan gaan je cijfers naar het verkeerde deel.** Op
   16 oktober 2026 kwam "1500" in het veld Tot als `--:00` aan: de klik viel op
   de minuten, het uur bleef leeg, en een onvolledige tijd geeft geen
   `input`-gebeurtenis, dus de kaart wist van niets. Klik op de eerste tekens
   van het veld (de linkerrand plus een paar pixels) en kijk na het typen of
   `value` gevuld is. En zoek zo'n veld op met meer dan `data-veld`: het beheer
   heeft ook in Mededelingen een veld `tot`, en `querySelector` gaf dat
   verborgen veld (een rechthoek van nul) terug.

74. **`meetRaster` telt de kinderen van het vak ONDER elkaar op.** Een kaart die
   twee dingen NAAST elkaar zet (een QR-code en tekst) als kinderen van het vak,
   meet dan hun hoogtes bij elkaar op. De wifikaart was zo 148 + 102 + 16 = 298
   pixels volgens de meting, en vijf rijen hoog, terwijl er 182 nodig was.
   Gemeten op 16 oktober 2026. Zet wat naast elkaar staat in één rij, en maak
   die rij het enige kind van het vak.

75. **Het stijlblad van het infoscherm is één sjabloon van duizend regels, en
   een klassenaam kies je zonder de rest te kennen.** In 0.73.0 kreeg het
   boekscherm `.b-titel` (b van boeken), maar dat was al de titel van een
   nieuwsbericht (b van bericht). De nieuwe regel stond later en won: de
   nieuwskoppen werden 32 in plaats van 15 pixels, en een blok op vijf toonde
   er drie. Twee uitgaven lang, en de eigenaar zag het eerder dan wij. Geef een
   nieuw onderdeel een voorvoegsel dat nog nergens voorkomt (het boekscherm
   heet nu `rb-`), en grep eerst. `tests/js/infoscherm-css.test.mjs` faalt
   sindsdien op een losse klasse met twee eigen regels.

76. **Miele zegt "geen temperatuur" niet altijd met `null`.** De spookzones
   van een Miele-koelkast of -vriezer (`_zone_2`, `_zone_3`) hadden in de dump
   van 15 oktober 2026 `null` als temperatuur, en bij dezelfde installatie op
   18 oktober -328: -32768 honderdsten, Miele's "geen waarde". Een toets op
   `!= null` liet ze toen als echte zone door. Een temperatuur onder het
   absolute nulpunt is geen meting; zie `graden` in `vriezer-logica.js`. Wie
   een andere Miele-temperatuur leest (de wasmachine, een oven), loopt er
   net zo in.

77. **Een `ha-icon` meten zegt niets over waar de TEKENING staat.** In een
   `ha-icon` zit een `ha-svg-icon`. Die is standaard `inline-flex` met
   `vertical-align: middle`, en staat dus op een tekstregel met de
   `line-height` die hij erft (20px op een kaart). Is het icoon kleiner dan die
   regel, dan zakt de tekening, terwijl het vak van de `ha-icon` keurig in het
   midden staat. Gemeten op 19 oktober 2026: de kamers op de stofzuigerkaart
   hadden 3,2 px. Daarom zet `resolve()` er sinds 0.80.1
   `--ha-icon-display: block` op, zoals Home Assistant het zelf doet. De tweede
   val: **`width` en `height` maken alleen het VAK kleiner.** De tekening
   volgt `--mdc-icon-size`, standaard 24px. Zet die er dus altijd bij;
   `tests/js/icoon-maat.test.mjs` bewaakt het voor de chip en de stip. Meet
   een icoon dus op de `ha-svg-icon` in zijn shadow root, niet op de
   `ha-icon`. Daarvoor is de view `iconen` op `kaart-test`.

78. **Geef een tijdveld nooit `display: block`.** Safari op iOS centreert de
   tijd in een `input[type=time]` met de flexbox van het veld zelf
   (`inline-flex` met `align-items: center`, in `html.css` van WebKit). Een
   block zet de tijd bovenaan het vak. Op de laadpaalkaart stond hij zo van
   0.62.2 tot 0.80.3 ruim 6px te hoog naast de stapper. In Chrome staat hij
   ook met een block op het midden, dus in de werkbank zie je het niet. Heeft
   het veld een eigen `display` nodig, maak het dan `flex` met
   `align-items: center`. `tests/js/tijdveld-css.test.mjs` bewaakt het voor
   elke kaart. Zie ook de wekkereditor: iOS past daar `box-sizing` niet toe
   op een tijdveld.

79. **Safari op iOS rekent padding en rand van een datum- of tijdveld BIJ de 100% op**, ook met `box-sizing:
   border-box`. Eerst gemeten in de wekkereditor (zie de kop daar), en op 9 november 2026 opnieuw: in het agendascherm
   liepen Begin en Eind op de iPhone van de eigenaar over elkaar en over de rand van het formulier, terwijl ze in Chrome
   keurig naast elkaar stonden. Een veld met `width: 100%` heeft daarom zelf GEEN padding opzij en GEEN rand: de rand is
   een `box-shadow: inset 0 0 0 1px ...`, die telt niet mee. Ook `appearance: none`, anders houdt Safari zijn eigen
   minimale breedte aan. `tests/js/tijdveld-css.test.mjs` bewaakt het voor elke kaart. In Chrome is het na te bootsen
   door `box-sizing: content-box !important` op het veld te zetten en dan te meten.

80. **Een vraag die opent bij LOSLATEN krijgt de klik van diezelfde tik.** De schakelaar schakelt op `pointerup`
   (`toggle.js`), en de `click` van die tik komt daarna, op wat er dan ligt: het vraagscherm dat net openging. Op de
   laag sloot dat de vraag meteen, en op OK zou het "ja" zijn zonder dat iemand iets las. Gemeten op 16 december 2026
   met een echte tik op 390 breed: `pointerdown` op `.toggle`, `click` op `.laag`. Een actie op `click` (een tik op de
   regel) heeft er geen last van. Sinds 0.166.0 telt `vraag.js` geen klik in de eerste 400 ms na het openen. Opent er
   ergens anders iets op `pointerup`, denk hier dan aan.

   En bij het meten met Playwright: **Home Assistant herlaadt de pagina één keer** in een vers profiel, als de
   service worker voor het eerst actief wordt, zo'n tien seconden na het laden. Een meting die net dan tikt, verliest
   zijn luisteraars en zijn elementen. Zet `serviceWorkers: "block"` in de context; de fout `addEventListener` uit
   `app.js` die dat geeft is van Home Assistant.

81. **Een module die mislukte, haalt de browser in DEZELFDE pagina onder dezelfde URL nooit meer op.** Niet met een
   nieuwe `<script type="module">` en niet met `import()`: de modulekaart onthoudt de fout. Gemeten in Chromium op
   29 december 2026 (eerst 404, dan 200: één verzoek, twee keer "error"; met een andere query wél geladen). Home
   Assistant laadt de Lovelace-resources bovendien één keer per pagina. Een pagina die laadt terwijl Home Assistant
   opstart, voordat deze integratie haar paden heeft (in de testinstance 3,5 s, bij een klant met veel integraties
   langer), hield zo een rood dashboard. Een herkansing gaat dus altijd onder een ANDERE URL (`?poging=`,
   `&herkansing=`; zie `start.py` en `BUNDEL_JS` in `loader.py`). Nameten: `pm2 restart ha-lovelace` en in een VERS
   profiel herladen tot de pagina er is; met de bundel in de HTTP-cache gaat het ook zonder dit goed, en dan zie je niets.

---

## Projectstand

De fase-tabel van fase 0 tot en met 6 stond hier tot 25 augustus 2026 en is
vervangen: het pakket is al sinds 0.1.0 uitgebracht en de rondes gaan sindsdien
per onderwerp, niet per fase. Wat er per ronde gebeurd is staat in `docs/<naam>/RAPPORT.md`;
`git log --oneline` leest als de inhoudsopgave.

**Wat er draait:** één integratie die haar eigen bundel serveert en registreert,
met **vierendertig kaarttypes** en sinds 0.43.0 ook een **badge**:

| | |
|---|---|
| Kop en indeling | header, separator, **navbalk**, **tabbladen**, **terug** (een chip die naar een vast pad gaat of een stap terug; ook in een pop-up, waar een badge niet kan staan), **overzicht** (sinds 0.112.0: voor een tablet, links de favorietenkaart zelf en rechts begroeting, klok, weer met de dagen erna en wat er belangrijk is: alarm, open, agenda, batterij; een regel staat er alleen als er iets te melden is. Sinds 0.115.0 zoekt hij niets meer zelf: melders en batterijen staan er alleen als ze in de editor gekozen zijn ("ik wil dat je alles moet kiezen in de GUI editor"), en de agenda kijkt `agenda_dagen` vooruit, standaard een week. Afval, lampen en wie er thuis is staan er sinds 0.113.0 met opzet NIET op: die heeft hij al op een eigen kaart of badge. Zie de kop van `overzicht-logica.js`. Zonder favorieten staat er sinds 0.114.1 geen "Nog geen favorieten" maar alleen het overzicht, over de hele breedte. Sinds 0.117.0 staat bij een lege week de eerstvolgende afspraak erop (sinds 0.117.1 zonder grens: voorbij 60 dagen uit de toestand van de agenda, `volgendeUitToestand`), en staan onder de regels de knoppen Agenda's en + Afspraak van de agendakaart; `agenda_toevoegen` (standaard aan) laat de klant er ook een agenda toevoegen, en dat toetst de server. Sinds 0.118.0 staan de favorieten er standaard NIET op (`favorieten`); de eigenaar: "Die favorieten moeten gewoon links blijven staan op hun eigen kaart". Het overzicht vult dan zijn sectie, de favorietenkaart staat in de sectie ernaast. "en n meer" bij de agenda en de knop Kalender openen de kalender. Sinds 0.120.0 is elk deel aan of uit te zetten (`toon_<deel>`, `zichtbaar` in `overzicht-logica.js`); "Eigenlijk alle opties kunnen weergeven en verbergen") |
| Bediening | entiteiten (rij/tegel/compact, schuifschakelaar, tijdveld, keuzelijst; sinds 0.166.0 `bevestig_uit` per regel: een vraag alleen bij UITzetten, voor het schuifje en voor elke tik met de actie `toggle` op die entiteit, met `true` of een eigen `{title, text, confirmText, dismissText}`; zie de kop van `src/bevestig-uit.js`), verlichting, klimaat, **HVAC** (airco, warmtepomp, ventilatie, boiler op één kaart), rolluiken (ook poorten, motoren die omgekeerd hangen, en sinds 0.121.0 poorten op een pulsrelais: `puls`, één knop die altijd `open_cover` stuurt, want zo'n integratie belooft CLOSE maar kan het niet) |
| Media | media (rij en groot), scene, wekker |
| Meldingen | rookmelder, personen, afval, weersvoorspelling, **vaatwasser** (sinds 0.70.0 de kaart voor elk apparaat met een programma: ook wasmachine en droger, met merk, type en foto; bij Miele zoekt hij de rest van het apparaat zelf, zie `programma-logica.js`. Het `type` bleef `domotiapp-dishwasher-card`) |
| Herinneringen | **meldingen** (per persoon een potlood met een pop-up vol vinkjes, één per soort: afval (sinds 0.146.0 met een eigen tijd per persoon voor de avond ervoor en de ochtend zelf; de editor is de standaard, wat verstuurd is staat per persoon in `verstuurd_per`), sinds 0.85.0 de robotstofzuiger (klaar, storing, tanks, onderhoud; op de SENSOREN van het apparaat, zie de kop van `meldingen/stofzuiger.py`), en sinds 0.109.0 de camera: de meldingen van de camerakaart, per persoon per camera en waarover; wie nog niets koos krijgt wat de camerakaart hem gaf, zie de kop van `meldingen/camera.py`; sinds 0.139.0 de garagedeur: na `garage_minuten` open een melding, daarna elke `garage_herhaal`, met Deur sluiten (alleen als het contact open zegt, na 90 s nagekeken; sinds 0.140.1 geen tweede puls binnen die 90 s, want tijdens het sluiten zegt het contact nog open en een tweede puls zet een pulsdeur stil) en negeertijden voor het hele huis; om 22:00 hoe dan ook, met Tot morgen; dicht is alles weg; alles staat in de opslag, zodat een herstart verdergaat; negeren kan ook in de pop-up; sinds 0.145.0 kiest ieder in zijn pop-up na hoeveel minuten, hoe vaak daarna en de avondmelding (de editor is de standaard; negeren blijft van het huis); zie de kop van `meldingen/garage.py`; sinds 0.141.0 Autoberichten: een melding bij elk nieuw bericht van de auto, wat er al stond telt niet, wat wegging gaat ook van de telefoon, en wat al gemeld is staat in de opslag zodat een herstart niets dubbel stuurt; sinds 0.142.0 ook klaar met laden (15 min niet laden met de stekker erin, want de coach pauzeert ook tussendoor) en accu laag (5 min onder `auto_accu_grens`, standaard 20, zonder stekker; één keer per daling), van de sensoren op hetzelfde apparaat, ieder kiest waarover; zie de kop van `meldingen/auto.py`; het VERSTUREN doet de integratie) |
| Automatiseringen | **automatisering** (sinds 0.89.0: de klant maakt zelf regels voor de lampen die de beheerder op de kaart zet; het UITVOEREN doet de integratie, zie *De automatiseringskaart*; sinds 0.97.0 ook rolluiken, sinds 0.101.0 speakers van Music Assistant) en **favorieten** (sinds 0.97.0: de knoppen die de klant daar maakt, sinds 0.98.0 met vinkjes; twee naast elkaar, een oneven laatste over de volle breedte) |
| Buiten | **weerstation** (sinds 0.91.0: je kiest de temperatuursensor, de rest zoekt hij op het apparaat; temperatuur, wind met een kompas, regen, UV, licht en luchtdruk. Eerst de Shelly BLU Weather Station via BTHome, met merk, type en foto; die meldt zijn merk niet, dus daar kies je Shelly zelf; zie de kop van `weerstation-logica.js`. Sinds 0.168.0 is een neerslagTELLER (`device_class: precipitation`) een tegel met vandaag en 1 u, 3 u, 12 u, 24 u, 3 d en 7 d, zelf gerekend uit de geschiedenis: alleen stijgingen, een batterijwissel of hapering telt niet. De teller zelf staat er niet meer: die las als de regen van nu. Sinds 0.168.1 vult de laatste kleine tegel zijn rij (`laatsteSpan`; de eigenaar: Zonsondergang stond alleen links), en staan de kleine tegels bovenaan) |
| Apparatuur | **modem** (sinds 0.150.0, `domotiapp-modem-card`: of het internet werkt en hoe goed het signaal op de kabel is, eerst de integratie `ziggo_modem`. De rollen op de `unique_id` (`<entry>_<sleutel>`, uit `config/entity_registry/list`), want de integratie zet geen `translation_key` en noemt haar entiteiten in haar eigen taal. Kwaliteit, lijn en oorzaak rekent de kaart uit de attributen van de signaalkwaliteit met de regels van de integratie, nooit uit de tekst. Herstarten alleen met `herstart: true` en altijd met een vraag. Zie de kop van `modem-logica.js`. Sinds 0.151.0 met `router` een UniFi-gateway eronder (zonder modem, `modem: false`, de hele kaart): stand, vertraging, verkeer en snelheid van de WAN-poort naast het abonnement, CPU, geheugen, temperatuur, firmware; de WAN-poort per model (`WAN_POORT`, alleen de UDM Pro uit een dump) of `wan_poort`; wat uit staat noemt de kaart bij naam. Sinds 0.152.0 een foto van de UDM Pro (`ROUTERS`, alleen op UDM-PRO/UDMPRO; de foto van een UDM Pro Max van de eigenaar staat er bewust niet in tot er een code uit een dump is). Zie de kop van `router-logica.js`), **3D-printer** (sinds 0.149.0 met `auto_off`: een helper die een automatisering van Home Assistant leest; een knop naast de aan/uit-knop zet hem om, en uit is oranje met "blijft aan" achter de stand. De automatisering zelf maakt beheer, niet de kaart), **auto** (sinds 0.141.0 met de berichten van de fabrikant: een tegel met het aantal, een tik toont ze, met Alles wissen als het merk een wisknop heeft; het merk is het `platform` van de sensor, per merk een regel in `MERKEN` van `auto-berichten.js` en `meldingen/auto.py`, eerst FordPass), **camera**, **laadpaal** en **thuisbatterij** (met de coach; sinds 0.69.0 ook een batterij die de coach alleen uitleest, zoals een Growatt: zie de kop van `batterij-logica.js`), **airco** (sinds 0.63.0: elke climate-entiteit, de rest van het apparaat zoekt hij zelf; sinds 0.93.0 ook Fujitsu General, die Cozytouch als Atlantic meldt; zie `airco-logica.js`), **robotstofzuiger** (sinds 0.67.0: één vacuum-entiteit, de rest op `translation_key`; merk en type met productfoto, eerst Dreame; zie de kop van `stofzuiger-logica.js`. Sinds 0.138.0 ook **stofzuiger per kamer** (`domotiapp-stofzuiger-kamer-card`): één rij voor een kamer-pop-up, met starten, pauzeren en waar hij bezig is. De kamer gaat op NAAM binnen een gekozen KAART, nooit op een kaal nummer: de nummers lopen per kaart opnieuw. Starten vraagt altijd eerst, bij een beurt elders met "afbreken?", en kijkt na het ja opnieuw. Een beurt loopt ook als hij in het station de pads wast (`beurtLoopt`); zie de kop van `stofzuiger-kamer-logica.js`), **warmtepompboiler** (sinds 0.68.0: alleen tapwater, één water_heater; doel, vier standen en een grafiek van 24 uur; eerst de LG WH27S; zie `boiler-logica.js`), **vriezer** (sinds 0.70.0: één climate; temperatuur, instellen, deur, storing en melding, geen supervriezen of modus; eerst de Miele FNS 7710 E; sinds 0.80.0 ook de **koelkast**, die de kaart zelf herkent, eerst de Miele K 7747 C; het `type` bleef `domotiapp-vriezer-card`; zie `vriezer-logica.js`), **printer** (sinds 0.84.0: een printer voor papier via IPP; je kiest de statussensor, de patronen en tellers zoekt hij zelf; de kleur van een patroon op woorden, zie `kantoorprinter-logica.js`; type `domotiapp-kantoorprinter-card`). Merk, type en foto delen ze in `productfoto.js`, dat de code in `model` of in `model_id` zoekt |
| Nieuws | **nieuws** (sinds 0.114.0: bovenaan de bron (NOS, NU.nl, AD, RTL Nieuws, De Telegraaf, NRC, de Volkskrant), daaronder de rubrieken van die bron, en de berichten met foto; tik voor de samenvatting en een link. De ADRESSEN staan alleen op de server (`nieuws.py`), zodat geen gebruiker Home Assistant een adres naar keuze kan laten ophalen; de sleutels staan ook in `nieuws-logica.js`, en `tests/test_nieuws.py` eist dat die gelijk zijn. Een eigen icoon `nieuws` voor een knop in de navigatiebalk) |
| Brandstof | **brandstof** (sinds 0.143.0: de landelijke adviesprijs (GLA) per brandstof als prijsborden in tankstation-stijl, met cijfers van zeven segmenten (eigen SVG, geen webfont), de trend tegenover gisteren en een lijntje van een maand. De eigenaar: "nee ik wil de adviesprijzen", geen prijs per pomp. Het ophalen doet de SERVER (`brandstof.py`, UnitedConsumers, op de link per product en niet op de gehashte klassen), alleen als een kaart erom vraagt en hooguit eens per uur, de reeksen eens per dag; alles in de opslag, zodat een herstart de laatste prijzen meteen heeft. Sinds 0.144.0 eronder een kaart met alle tankstations van Nederland en een zoekbalk (`kaart`, standaard aan; `brandstof-kaart.js`): een eigen Leaflet in de bundel, want `ha-map` van nu geeft geen Leaflet meer prijs. De ondergrond via de tegelproxy van de core (`/api/map_tiles`, token van `map_tiles/access_token`), zonder proxy OpenStreetMap zelf. De stations zijn een momentopname uit OpenStreetMap (ODbL) in `gegevens/tankstations-nl.json`, ververst met `scripts/tankstations.py` door een ONTWIKKELAAR: een klant vraagt Overpass nooit zelf, de openbare server is niet voor automatisch gebruik. Licenties van Leaflet en lit in `frontend/LICENTIES.md`. Sinds 0.144.1 staat er "onbekend" als OpenStreetMap de openingstijden of brandstoffen niet weet, en de openingstijden in het Nederlands (`stationRegels`). Sinds 0.148.0 vult de SERVER een TinQ of Argos waarvan OpenStreetMap de openingstijden of brandstoffen niet weet, op een tik aan vanaf de site van het merk (`brandstof_merk.py`, `brandstof/station`): de kaart stuurt alleen het nummer van het station, de server leest alleen vaste hosts, een pagina telt alleen met de postcode van het station erop, een week in de opslag, hooguit 30 pagina's per uur. Niets van een merk in de openbare repo of het ODbL-bestand; de proefpagina's zijn nagebouwd. Esso weigert automatische verzoeken en doet niet mee) |
| Agenda | **agenda** (sinds 0.116.0: de afspraken van de komende dagen per dag, met een streep in de kleur van de agenda; de klant maakt, wijzigt en verwijdert zelf afspraken met de commando's van Home Assistant (`calendar/event/*`), voor zover de agenda dat kan, en voegt zelf een agenda toe: een nieuwe Lokale agenda, Google via het geheime iCal-adres (alleen lezen) of Apple iCloud via CalDAV. Dat toevoegen doet de SERVER namens hem (`agenda.py`), met vaste adressen; zie de kop daar. Wat de klant toevoegde, staat ook op de overzichtskaart, en een tik op een afspraak daar opent hetzelfde scherm (`agenda-scherm.js`); sinds 0.117.0 kan hij daar ook een afspraak maken en een agenda toevoegen. Sinds 0.118.0 een **kalender** per dag, per maand en per jaar (stand `kalender` van `agenda-scherm.js`, met een eigen abonnement op wat er in beeld is). Na maken, wijzigen of weghalen halen kaarten en kalender opnieuw op (`bijWijziging` in `agenda-client.js`): `calendar/event/subscribe` meldt pas iets als de agenda zijn toestand schrijft, en CalDAV (iCloud) doet dat alleen elke vijftien minuten. In iCloud kan Home Assistant alleen maken (`supported_features` 1). Wijzigen en verwijderen doet daar sinds 0.119.0 onze server (`agenda_caldav.py`), met het `caldav.Calendar`-object van de entiteit zelf (geen eigen inlog), behalve bij een herhalende afspraak: dan zegt het scherm waar het wel kan (`watKan`, `nietTeWijzigen`). caldav 2.1.0 hoogt SEQUENCE bij opslaan zelf op, ook met `increase_seqno=False`. **iCloud weigert zoeken op de uid** (412 bij `event_by_uid`); de server zoekt daarom in het tijdvak van de afspraak, dat de kaart meestuurt. Binnen een dag staat sinds 0.119.1 wat op een tijd staat vóór een hele dag: "ik vind afspraken op tijd belangrijker als afspraken voor een hele dag") |
| Klantvragen | **bot** (sinds 0.124.0, "Vraag het de DomotiTech Bot": één tegel, met een stip bij een antwoord dat je nog niet las. Een tik opent twee tabbladen: **Vragen**, één doorlopend gesprek van het huis zoals een chat (`id` 0), en **Tickets**, storingen en aanvragen met foto's. De eigenaar: "Gewoon een vraag stellen over de installatie en echt een ticket aan maken zijn aparte dingen." Alles is van DomotiApp Coach (`domotiapp_coach/tickets/*`, contract 1); de kaart maakt niets zelf. Foto's gaan verkleind over HTTP naar de coach en staan in de pagina met een ondertekend pad. Tekst is altijd tekst. Sinds 0.140.0 staan er onderaan drie bewegende puntjes zolang Coach Assist bezig is (`bezig` van coach v0.243.0, `bezigTot`); na `tot` gaan ze vanzelf weg. Zie de kop van `bot-logica.js`) |
| Bedienen | **alleen bedienen** (sinds 0.159.0, `src/bedienen.js`): het vinkje `alleen_bedienen` op de media-, scène-, agenda-, overzicht-, meldingen-, automatiserings- en brandstofkaart haalt weg wat typt, zoekt, hernoemt of bewerkt; zonder vinkje vanzelf op een Cast-scherm (typen kan daar niet), `false` zet dat uit. De eigenaar: "het is puur een bediendashboard en niet een bedien- en bewerkdashboard". De mediakaart opent dan Favorieten en Afspeellijsten zonder zoekveld. Een nieuwe kaart met een typveld of potlood krijgt het ook: `gedeeldeVelden() { return this.metBedienen_(); }` en een kenmerk `bedienen` uit `template()` |
| Cast | **Nest Hub bedienbaar** (sinds 0.154.0, `src/cast.js`, geen kaart): in een ontvanger van Home Assistant Cast (`CrKey/` in de user agent) zet de bundel elke `touch-controls` op `display: none`, ook in open shadow roots. Op de Nest Hub van de eigenaar landde met de tikproef elke tik op `div.touch-layer < touch-controls`; scrollen ging er wel door. En de bundel meldt daar `visibilitychange` en `pagehide` als event `domotiapp_cast` (`stand`: zichtbaar, verborgen, weg; commando `domotiapp_lovelace/cast` voor iedere gebruiker), zodat beheer het dashboard kan terugzetten. Op elk ander scherm doet het niets. Sinds 0.155.0 de dienst `domotiapp_lovelace.cast_herstel` (alleen voor een beheerder): na wegvegen bleef de controller van pychromecast op `connected` staan en faalde elke `cast.show_lovelace_view` met `UnsupportedNamespace`, tot een herstart. De dienst roept de opruimweg `unregister` van de Cast-integratie zelf aan, zodat de volgende show vers begint en de app start. Zie de kop van `cast_herstel.py`; een regressiewacht leest de bron van de Cast-integratie na. Sinds 0.156.0 stopt de bundel de app van Cast zelf (`CastReceiverContext.stop()`, `stand: gestopt`): na wegvegen leefde de app verborgen door, en een show kwam niet naar voren. Na 10 s verborgen (op de Hub gemeten, 12-12 00:22), en sinds 0.157.0 meteen bij `freeze` (een bevroren pagina laat zijn timer niet aflopen), alleen als de pagina eerst 5 s zichtbaar was. Een pagina die verborgen begint, stopt nooit (anders een lus). Elke start meldt `stand: start` met `zichtbaarheid` en `weggegooid`. Sinds 0.160.0 herlaadt de bundel zichzelf op een ontvanger van Cast nooit (`verouderd.js`): de herladen `receiver.html` heeft geen verbinding met de zender, en na elke uitgave kwam het dashboard niet terug. En `cast_herstel` start de app zelf opnieuw (`start_app(..., force_launch=True)`, een LAUNCH, met opzet geen STOP of `turn_off`) als A078F6B0 draait zonder `urn:x-cast:com.nabucasa.hast`: dan start `launch_app` hem niet ("already running"). De uitslag heeft `details` met de app en de namespaces vóór en na. En `scrollslot.js` bewaart sindsdien losse eigenschappen met `!important`: de ontvanger zet `overflow-y: auto !important` op de body tegen een stijlblad van Cast met `overflow: hidden`, en `overflow = ""` wiste die regel, waarna het dashboard na het zoekscherm niet meer scrolde. Die nieuwe start deed op de Hub niets (de Hub antwoordt met dezelfde sessie). Sinds 0.161.0 kan `cast_herstel` daarom rechtstreeks: `proef_kanaal: true` stuurt `get_status` op hast naar de transportId, buiten de controle van pychromecast om, met een tijdelijke luisteraar, en meldt in `details.<entiteit>.kanaal` of de pagina antwoordt; met `dashboard_path`/`view_path` volgt een `show_lovelace_view`, alleen als de pagina verbonden is, en zonder `hassUrl`, `hassUUID` of token. Op de Hub gaf dat "geen antwoord": de pagina leefde (de timer van 9 minuten van de ontvanger liep door) maar luisterde niet meer op hast, terwijl hij dat bij de start van dezelfde sessie wel deed. Sinds 0.162.0 kijkt `cast.js` daarom elke minuut in het framework van Cast (`cafStand`: namespaces, sessie, zenders, stand-by, zichtbaarheid) en meldt elke verandering, elk systeemevent van Cast en elke aanroep van `stop` of `removeCustomMessageListener` met de stapel, als `domotiapp_proef` (`soort: caf`, `caf_event`, `caf_aanroep`). **De oorzaak** (beheer, 12 december 09:35 tot 09:42): na een herstart van Home Assistant (pychromecast stuurt CLOSE) meldt de Hub het hast-kanaal voor DEZELFDE sessie niet meer, en alleen een verse start van de app helpt. Sinds 0.163.0 luistert elke Cast-pagina op `domotiapp_lovelace/cast_volg` (`tikproef.py`, opnieuw na elke herverbinding), en vraagt `cast_herstel` bij een app zonder hast de pagina van DIE sessie (`socket_client.session_id`, `moetStoppen`) te stoppen (`stand: gestopt`, `reden: herstel`); de LAUNCH van 0.160.0 is eruit. Met opzet niet bij elke herstart uit de pagina zelf: zonder automatisering die terugzet zou het dashboard dan na elke update van het scherm zijn. Daarna bleek (beheer, 10:46): ook in een VERSE sessie is hast binnen een minuut weg uit `getApplicationData().namespaces`, zonder systeemevent of aanroep. Vermoeden: de media-LOAD van `playDummyMedia`. Sinds 0.164.0 meldt `cast.js` elke `load` van de playerManager (`caf_aanroep` `load` met `hast_voor`), de mediaevents eromheen (`caf_media`), en kijkt hij de eerste twee minuten elke 2 s. Op de Hub ging die load langs een omhulsel op het object heen; sinds 0.165.0 zit het op het prototype. **Sinds 0.165.0 ook:** `stand: verbonden` als de pagina na een herverbinding terug is (opnieuw bij `unknown_command`): het dashboard staat er dan nog, en dan hoeft niemand te herstellen of te tonen. En `cast_herstel` start na "pagina gestopt" de app zelf (`start_app`) en wacht tot de Hub hast meldt: de show van Home Assistant via `launch_app` liep daarna vast op `_message_func` None in pychromecast. **Sinds 0.167.0** komt een `verbonden` uit de opstart (vóór `EVENT_HOMEASSISTANT_STARTED`) 10 s na de start nog een keer, met `nagezonden: true`: de pagina verbindt opnieuw zodra deze integratie geladen is, en automatiseringen luisteren pas na de start (bij de eigenaar thuis verliep zo de wait_for_trigger op verbonden). Zie `NAZEND_NA_START_S` in `tikproef.py`. Sinds 0.169.0 vervalt die nagezonden als dezelfde verbinding daarna `verborgen`, `gestopt` of `weg` meldde, als `verbonden` zelf `zichtbaarheid: hidden` zegt, of als de verbinding dicht is; `gestopt` zegt waarom (`verborgen`, `bevroren`, `herstel`); en een Cast-pagina toont de meldingen `connection-lost` en `server-startup` van de frontend niet (`STILLE_MELDINGEN`): tijdens een herstart veegde de eigenaar de pagina daarom weg. Sinds 0.170.0 de dienst `cast_stop` (beheerder): de pagina van die sessie stopt zichzelf (`gestopt`, `reden: nacht`), de controller wordt vergeten, en er start niets; de Hub valt terug op Google (de eigenaar: 's nachts met het licht uit, want met een Cast-app blijft de achtergrondverlichting aan). Terug met `cast_herstel` en een show |
| Scherm | **screensaver** (sinds 0.158.0, `domotiapp-screensaver-card`): na `wacht` seconden zonder aanraking een grote klok over het hele scherm (aan `document.body`), op de tijd van Home Assistant, met datum en `weer`; dimmer in een nachtvenster of als `nacht_entiteit` aan staat; elke minuut een paar pixels verschoven tegen inbranden; `alleen_cast` voor alleen een Cast-scherm. Op het dashboard onzichtbaar (uit het raster, zoals de navbalk, met `src/voorouders.js`); in de bewerkmodus een regel met Nu tonen. Eén tik sluit hem en wordt opgevangen (de laag blijft een halve seconde liggen voor de rest van de tik). Tekent meteen bij `visibilitychange` naar zichtbaar: de Hub bevriest een verborgen pagina. Sinds 0.169.0 pikzwart (`#000`) met dikke letters (500, "net als google"), 's nachts alleen een kleinere grijze klok zonder datum en weer (de eigenaar: "Bij google merk je niet dat het scherm aan is"), `nacht_als: uit` voor een lamp als `nacht_entiteit`, en helderheid vanaf 1%. Zie de kop van `screensaver-card.js` |
| Gereedschap | **tikproef** (sinds 0.153.0, `domotiapp-tikproef-card`, alleen in YAML en niet in de kaartkiezer: elke aanraking, beweging en elk zichtbaarheidsevent als event `domotiapp_proef` op de bus, met een nummer per gebaar. Sinds 0.153.1 via een eigen commando `domotiapp_lovelace/tikproef` dat iedere gebruiker mag (`tikproef.py`; de gebruiker van Home Assistant Cast is geen beheerder en kreeg op `fire_event` "Unauthorized"), met als terugval `fire_event` en `system_log.write`. Let op: `system_log/list` houdt per bron alleen de laatste 5 berichten; het hele spoor staat in het logbestand. Voor een scherm waar een tik niets doet, zoals een Nest Hub met Home Assistant Cast. `verberg_touch_controls: true` zet elk element `touch-controls` op `display: none`, ook in open shadow roots. Zie de kop van `tikproef-logica.js`) |
| Gasten | **wifi** (sinds 0.74.0: de QR-code van een wifi-netwerk, van UniFi Network; tik voor groot; zie de kop van `wifi-logica.js` voor wat UniFi geeft en wat niet) |
| Wachtkamer | **infoscherm** (beeldvullend, op een iPad in kioskmodus; één scherm met een sleepbare indeling; sinds 0.73.0 ook **ruimtes boeken**, met een agenda per ruimte, zie SPEC 20.7 en `ruimtes-logica.js`; sinds 0.40.0 heeft de kaart GEEN config: de INSTALLATIE -- weer, energie, lampen, agenda's, kioskaccounts -- staat in de kaarteditor van het beheer en al het andere in het beheer zelf) en **infoscherm-beheer** (voor de receptie, slaat vanzelf op) |
| Kop van de view (BADGES, geen kaarten) | **badge** (een pil met Jinja erin: icoon, een kop en een waarde, alle drie een sjabloon; sinds 0.51.0 met een **soort**: eigen tekst, lampenteller, energie of alarm, elk met een kleur per band of stand) en **terug** (een pijltje naar een vast pad, of een stap terug); bij allebei kunnen achtergrond en rand er helemaal af. Ze staan in de BADGEkiezer (het plusje boven in de view), niet in de kaartkiezer -- dat is twee keer voor verwarring gezorgd, en daarom is de terugknop er sinds 0.46.0 OOK als kaart |

De camerakaart is sinds 27 augustus 2026 de grootste van de familie: live beeld
met inzoomen, presets en een draaikruis, een timeline met snapshots die de
SERVERKANT maakt (`bewaking/`), filters op dag, soort en camera, een opslagscherm
met verwijderen, en meldingen naar de telefoon.

Serverkant: een eigen `Store` met validatie en foutgedrag, WebSocket-commando's
voor de scenes en voor Music Assistant, `labels.py`, `ma.py`, `migratie.py` en een
options flow. Sinds 0.36.0 (9 september 2026) ook `infoscherm/`: opslag,
commando's, upload en een feedlezer voor het wachtkamerscherm; zie SPEC 20 en
`docs/infoscherm/`.

**Laatste release: 0.17.0** (26 augustus 2026) — vier meldingen van de eigenaar:
de scenes die het op één telefoon niet deden (een wedloop met het opstarten, zie
valkuil 28, opgelost met `src/herkansing.js`), de bevestigingsvraag die niet op
een telefoon paste (valkuil 29), de kolomkoppen die bij de beeldvorm niet in het
midden stonden, en de kleurkiezer die overal weg moest. Daarbij: een kaart in een
tabblad heeft nu de drie tabbladen van Home Assistant zelf — Configuratie,
Zichtbaarheid, Indeling — en die dóen ook iets, want de kaarten in een tab gaan
sindsdien door `hui-card` en staan in een raster van twaalf kolommen. Zie
`docs/vier-meldingen-van-26-augustus/RAPPORT.md`.

**Daarvoor 0.16.1** (26 augustus 2026) — voorgedefinieerde subknoppen
(DomotiTech en "Herstart Home Assistant", met een eigen bevestigingsscherm), een
**algemene mediaspeler** met een speakerkiezer, de kleurkiezer teruggebracht tot
Automatisch en Accent, zeventien iconen erbij, en de fout die maakte dat je uit
het naamveld van de entiteiten-editor werd gegooid. In 0.16.1 kort daarna: de
speakerkiezer toont alleen nog de spelers van Music Assistant, groeperen op een
algemene kaart gaat over diezelfde speakers, en het volume van de hoofdspeaker
wordt alleen overgenomen als die er een heeft. Zie
`docs/voorgedefinieerde-knoppen-en-de-algemene-speler/RAPPORT.md`.

Deze ronde is **wél** in een echte browser geverifieerd: de testinstance is
vanzelf hersteld (zie de bijstelling bij valkuil 21).

De vijf rondes ervoor, dezelfde dag: **0.11.0** (`docs/feedback-26-augustus/`),
**0.12.0** (`docs/rookmelder-personen-en-meer-kaarten/`), **0.13.0**
(`docs/kaarten-bewerken-als-in-ha/`), **0.14.0**
(`docs/voorbeeld-bewerken-en-de-schaduw/`) en **0.15.0**
(`docs/kolomkoppen-beeld-en-tien-iconen/`). Die laatste is als enige zonder
browser uitgebracht, en is met deze ronde alsnog nagelopen.

**Tellingen op 30 september 2026 (0.54.0):** 1322 JS-tests en 737 Python-tests,
alle groen; bundel 893.983 bytes.

**De releaseverhalen hierboven lopen tot 0.17.0 en zijn niet bijgewerkt.** Dat
is met opzet: de lopende stand hoort in
`C:\dev\notities\domotiapp-lovelace\waar-gebleven.md` en de ronde zelf in
`docs/<naam>/RAPPORT.md`. Wat hier staat is het soort kennis dat blijft gelden,
niet wat er het laatst uitgebracht is.

**Wat er open staat.** De lopende lijst hoort in
`C:\dev\notities\domotiapp-lovelace\waar-gebleven.md` en niet hier; wat
hieronder staat is wat al langer meegaat.

- **Groeperen op één scherm.** Sinds 0.16.1 kun je op een algemene mediakaart
  groeperen, maar dat gaat via de zoekknop -- een scherm verder dan de
  speakerkiezer. Een echte Sonos-kaart doet kiezen én koppelen op één scherm.
  De eigenaar is hier niet naar gevraagd; als hij het wil, is het een volgende
  ronde.
- **De kleurkiezer op de afvalkaart.** Die is als enige blijven staan, met een
  reden (zie *Vormregels*). Zegt de eigenaar dat hij ook daar weg moet, dan is
  dat één regel.
- **Filteren binnen een dag.** De timeline filtert per dag; hij vroeg op
  28 augustus 2026 om "filters zoals tijd", en dat is nu de dag. Wil hij binnen
  een dag schuiven (ochtend/avond, of een uurbalk), dan is dat een volgende
  ronde.

Twee dingen die HIER STONDEN en niet meer open staan: het logo van DomotiTech is
op 26 augustus 2026 geleverd als `dev/domotitech.png` en zit als data-URI in de
icoonset; en de donkere vlek waar hij sinds 0.10.0 zijn thema van verdacht bleek
onze eigen slagschaduw (valkuil 22).
