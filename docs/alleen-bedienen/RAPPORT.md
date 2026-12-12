# 0.159.0: Alleen bedienen, voor een scherm zonder toetsenbord

## De vraag

De eigenaar, 12 december 2026, via de beheersessie, na een avond met de Nest Hub in de slaapkamer:

- *"Lovelace moet voor elke kaart een vinkje in de gui maken van dit is een nest dashboard of zo iets"*;
- *"op de mediaplayer kaart moeten alle typvelden eruit"*;
- *"scene kaart potloodje moet weg"*;
- *"het is puur een bediendashboard en niet een bedien- en bewerkdashboard"*.

Op de Hub komt het toetsenbord van Google wel op, maar typen kan niet. Voor de mediakaart zonder zoeken stelde de beheersessie
voor: playlists en radio kiezen met knoppen of uit een lijst (de favorieten van Music Assistant).

Daarnaast zat scrollen na Zoeken en het kruisje op de Hub nog steeds vast (0.158.0). De meting `na_sluiten` zei twee keer:
- de slot was los;
- `body_stijl` bevatte alleen een variabele van bubble-card;
- toch was de berekende `overflow` van body `hidden`;
- `scroll_y` stond op 203 van 864.

## Wat er gebouwd is

### Het vinkje

`src/bedienen.js`, met `alleenBedienen(config)`:
- **`alleen_bedienen: true`** (het vinkje "Alleen bedienen (scherm zonder toetsenbord, zoals een Nest Hub)"): altijd.
- **Zonder vinkje:** vanzelf op een Cast-scherm (`CrKey/`), want typen kan daar toch niet.
- **`alleen_bedienen: false`** in de YAML: nooit, ook niet op Cast.

Wat blijft: tikken, schuiven en kiezen uit een lijst. Wat weggaat: elk tekstveld, elk zoekveld, en wat alleen bewerkt.

| Kaart | Wat er weggaat |
|---|---|
| media | de zoekknop wordt **Favorieten en afspeellijsten** (ster) en opent het zoekscherm op Favorieten, zonder tabblad Zoeken, zoekveld, "+ Nieuwe afspeellijst", "Aan afspeellijst toevoegen" en verwijderen. Kiezen en afspelen blijft. De speakerkiezer en de bronkiezer hebben geen zoekveld, en de sleeptimer heeft alleen de snelknoppen. Nergens gaat de focus in een veld |
| scene | het potlood (en de scheidingslijn ervoor) |
| agenda en overzicht | de knoppen Agenda's en + Afspraak; in het agendascherm Wijzigen, Verwijderen, Agenda toevoegen en Weghalen. Kalender en bladeren blijven |
| meldingen | het potlood per persoon, en de rij opent geen pop-up meer (die is instellen) |
| automatisering | +, verwijderen, een regel openen om te bewerken, en het instelscherm van de windbeveiliging |
| brandstof | de zoekbalk op de kaart met tankstations |

Het vinkje staat in de editor van deze zeven kaarten. In `DacEditor` krijgt een kaart het met `gedeeldeVelden() { return
this.metBedienen_(); }`, met het label en de uitleg erbij. De favorietenkaart krijgt het niet: die heeft niets te typen of te
bewerken, en een schakelaar die niets doet is erger dan geen schakelaar. De scènekaart (een lit-kaart met een eigen editor)
heeft het vinkje in haar eigen formulier.

### Scrollen na Zoeken

- Met Alleen bedienen, en dus vanzelf op de Hub, komt het zoekscherm anders tevoorschijn: op Favorieten, zonder zoekveld en
  zonder focus.
- De meting `na_sluiten` heeft er velden bij om te zien waar de `overflow: hidden` op body vandaan komt:
  - `html_stijl`, `body_klassen` en `html_klassen`;
  - `overflow_regels`: elke CSS-regel die nu op body of html van toepassing is en overflow zet, met de bron;
  - `open_dialogen`.
- De oorzaak zelf is nog niet gevonden. Zie "Wat niet lukte".

## Bewijs

### Proeven

`tests/js/bedienen.test.mjs`, 4 proeven, **NIEUW GEDRAG**: het vinkje, vanzelf op Cast en niet op een telefoon, `false` gaat
voor Cast, en het veld. Tegen `main` faalt het bestand: `ERR_MODULE_NOT_FOUND`.

| Wat | Uitslag |
|---|---|
| JS | 2698 groen |
| Python | 1301 groen |
| `verify`, `check:css`, `check:taal`, `check:controls`, `check:registratie` | OK |

**Een fout die alleen de browser ving.** De eerste bouw zette de nieuwe knop van de mediakaart in de verkeerde functie
(`knopVan is not defined`). Daardoor bouwde de hele view niet, en alle unittests waren groen. De meting in de browser vond
het; dat is gerepareerd voordat er iets uitging.

### In de testinstance

Twee views op `kaart-test`:
- `bedienen`: de mediakaart, de scènekaart, de agenda-, overzicht-, meldingen-, automatiserings- en brandstofkaart, allemaal met
  `alleen_bedienen: true`;
- `bedienen-auto`: dezelfde kaarten zonder.

Met echte tikken. **Verse code:** de pagina laadde `?v=81af62948326`, gelijk aan de bundel op schijf.

| | Vinkje, telefoon 390 | Zonder vinkje, user agent van de Hub, 1024 × 600 | Zonder vinkje, telefoon 390 |
|---|---|---|---|
| zoekknop media | Favorieten en afspeellijsten | Favorieten en afspeellijsten | Zoeken in Music Assistant |
| zoekscherm na een tik | tab favorieten; geen tabblad Zoeken, geen zoekveld; focus op het scherm | idem | tab zoeken; focus in het zoekveld |
| tabblad Afspeellijsten | geen "+ Nieuwe" | idem | "+ Nieuwe" |
| sleeptimer | velden `none`, 5 snelknoppen, geen focus in een veld | idem | velden zichtbaar, focus in het veld |
| scène: potlood | er niet | er niet | ja |
| agenda: Agenda's / + Afspraak / Kalender | nee / nee / ja | nee / nee / ja | ja / ja / ja |
| overzicht: Agenda's / + Afspraak | nee / nee | nee / nee | ja / ja |
| meldingen: potlood, tik op een rij | nee, geen pop-up | nee, geen pop-up | ja, de pop-up |
| automatisering: + | nee | nee | ja |
| brandstof: zoekbalk | nee | nee | ja |
| pagina | 390/390 | 1024/1024 | 390/390 |

Er waren geen paginafouten.

**`na_sluiten` op de Hub** komt binnen met de nieuwe velden. In de testinstance waren ze allemaal leeg:
- `body_overflow: visible`;
- `overflow_regels: ""`;
- `open_dialogen: 0`.

Scrollen ging gewoon (347 → 748 → 0).

**Geen schermafdrukken bij dit rapport.** De meldingenkaart in de testinstance toont een echte voornaam van een persoon, en die
hoort niet in deze publieke repo (valkuil 71). De metingen staan hierboven als getallen.

## Samenvatting

0.159.0 brengt het vinkje Alleen bedienen op de zeven kaarten die iets te typen of te bewerken hebben. Daarmee gaat alles
weg wat typt, zoekt, hernoemt of bewerkt, en blijft wat bedient. Op een Cast-scherm staat het vanzelf aan. De mediakaart
houdt playlists en radio via Favorieten en Afspeellijsten, zonder zoekveld.

## Wat niet lukte

- **De oorzaak van het vastzittende scrollen** op de Hub is niet gevonden. In de testinstance is het niet na te spelen. Op de
  Hub komt de berekende `hidden` niet uit onze inline stijl, en de slot is los. Bij de volgende keer zegt `overflow_regels` welke
  regel het is. Met Alleen bedienen opent het zoekscherm op de Hub nu ook anders; of het daar dan nog vastloopt, zegt de Hub.
- **Niet met een tik nagelopen:** een regel van de automatiseringskaart (de testkaart had geen regels) en een afspraak in het
  agendascherm. De knoppen in het scherm hangen aan hetzelfde kenmerk `bedienen`; de regel van de kaart is wel getoetst, met de
  + en het tikgedrag in de code.
- **De speakerkiezer** toont pas een zoekveld vanaf 8 speakers, en de testinstance heeft er minder. Dat Alleen bedienen het
  zoekveld daar weghoudt, staat in de code (`alleenBedienen ||`), maar is niet met 8 speakers gemeten.
- **De editors** zijn niet in de dialoog van Home Assistant geopend.

## Aannames

- **Wat een gebruiker op een kaart maakt, hernoemt of verwijdert,** telt als bewerken. Een regel aan- of uitzetten en een
  favoriet afspelen tellen als bedienen.
- **Vanzelf op Cast:** de beheersessie liet de keuze aan ons, met als eis dat de eigenaar het vinkje in de editor heeft. Typen kan op
  de Hub niet. `alleen_bedienen: false` zet het daar weer uit.

## `git status --porcelain`

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M src/cards/agenda-card.js
 M src/cards/agenda-scherm.js
 M src/cards/automatisering-card.js
 M src/cards/brandstof-card.js
 M src/cards/media-card.js
 M src/cards/meldingen-card.js
 M src/cards/overzicht-card.js
 M src/cast.js
 M src/editor/base.js
 M src/i18n/en/screensaver.js
 M src/media/bronkiezer.js
 M src/media/sleeptimer.js
 M src/media/spelerkiezer.js
 M src/media/zoekscherm.js
 M src/scene/editor.js
 M src/scene/scene-card.js
?? docs/alleen-bedienen/
?? src/bedienen.js
?? tests/js/bedienen.test.mjs
```
