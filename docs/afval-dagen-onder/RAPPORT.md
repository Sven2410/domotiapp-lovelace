# 0.149.1: "9 dagen" liep over de naam van de bak in het afvalvlak van het infoscherm

## De melding

Gezien op 2 december 2026 op een foto van het infoscherm bij een klant: een afvalblok van 2×1, donker, met een agenda als
bron. In het vlak van de eerstvolgende bak stond "Restafval" met "vr 11 dec" eronder. Rechts stond "9 dagen", en de 9 stond
bovenop de l van Restafval.

## De oorzaak

In `htmlAfvalEerst_` (`src/cards/infoscherm-card.js`) staan drie dingen naast elkaar: het icoon, de naam met de datum
eronder (`.af-t`), en rechts het getal met "dagen" (`.af-d`). `.af-t` mag krimpen (`min-width: 0`), `.af-d` niet. De naam
"Restafval" is één woord en kan niet afbreken. Is `.af-t` smaller dan dat woord, dan loopt het woord gewoon door, onder het
getal rechts. "9" en "dagen" stonden bovendien naast elkaar, en namen dus meer breedte dan nodig.

Dit is het derde ding in hetzelfde vlak. Op 27 november kwam de datum op een eigen regel (`docs/afval-datum/`). Daar is
`overflow-wrap: anywhere` op de naam geprobeerd en afgewezen, omdat "Restafval" dan midden in het woord brak.

## De reparatie

Drie dingen, alleen CSS en één span:

- **"dagen" staat onder het getal.** `.af-d` is een kolom. De naam krijgt daardoor de breedte van "9 " erbij.
- **Een smal vlak krijgt een kleiner icoon.** Onder 240 px (`@container` op `.af`) is het icoon 30 in plaats van 38. De
  ruimte tussen de delen is 8 in plaats van 12, en de rand opzij 10 in plaats van 14.
- **Een naam die dan nog niet past krijgt een beletselteken**, en loopt nergens meer overheen.

## Gemeten

In de testinstance (HA 2026.8.1), met Playwright headless op 1180 × 820, `isMobile` en `hasTouch`, donker.

- **Opstelling:** het vlak is door de kaart zelf getekend, met `htmlAfvalEerst_` en de bak "Restafval" over 9 dagen. Het
  staat in een `.blok` op schaal 1, met `.af` eromheen zoals in het blok, op tien breedtes. Het afvalblok staat niet in de
  indeling van het testscherm, daarom deze opstelling.
- **Verse code:** het script zet de bundel op schijf en herlaadt de entry. Daarna is de `?v=` in `performance` nagekeken
  tegen de sha256 op schijf: oud `1a7adffa952c` geladen `1a7adffa952c`, nieuw `84b6e4e86eac` geladen `84b6e4e86eac`.
- **Fouten op de pagina:** geen, bij oud en bij nieuw.

"Naam over getal" is de rechterkant van de tekst van de naam min de linkerkant van wat rechts staat. Een positief getal
betekent dat de naam eroverheen loopt.

| Breedte van het blok | Oud: naam over getal | Oud: naam | Nieuw: naam over getal | Nieuw: naam |
|---|---|---|---|---|
| 180 | **30 px** | loopt over | 0, beletselteken | afgekort |
| 190 | **20 px** | loopt over | 0 | heel |
| 200 | **10 px** | loopt over | 0 | heel |
| 210 | 0 (raakt) | heel | 0 | heel |
| 220 | 0 | heel | 0 | heel |
| 230 en breder | 0 | heel | 0 | heel |

Oud past "Restafval" pas vanaf 230 px in zijn vak (`scrollWidth` gelijk aan `clientWidth`). Nieuw past hij vanaf 190 px.

**Bij alle breedtes, oud en nieuw:**
- Het vlak steekt nergens uit (`scrollWidth` gelijk aan `clientWidth`, bijvoorbeeld 186/186).
- Het vlak blijft 73 px hoog, net als voorheen.

**De stand nieuw:** "9" staat boven (y 38), "dagen" eronder (y 61).

**Schermafdrukken** op 210 px breed, met 8 px rand, dus een vlak van 194 px. Dat lijkt het meest op de foto.
- `afval-oud.png` laat de fout van de foto zien: de 9 staat op de l.
- `afval-nieuw.png` toont "Restafval" heel, met "9" en "dagen" eronder ernaast.

### Proeven

| Wat | Uitslag |
|---|---|
| JS | 2631 groen |
| Python | 1286 groen |
| `verify`, `check:registratie`, `check:css`, `check:controls`, `check:taal` | OK |

De REGRESSIEWACHT `geen klasse heeft twee eigen regels` (`tests/js/infoscherm-css.test.mjs`) ving onderweg een tweede regel
`.af`. Die is samengevoegd met de bestaande.

Er is geen nieuwe proef bijgekomen. Het is CSS, en een jsdom-test zegt niets over hoe een browser afbreekt (zie CLAUDE.md).
Het bewijs is de meting hierboven, oud tegen nieuw.

## Samenvatting

In het afvalvlak van het infoscherm staat "dagen" nu onder het getal. In een smal vlak is het icoon kleiner en de ruimte
krapper. Daardoor past "Restafval" vanaf 190 px heel, waar dat eerst pas vanaf 230 px lukte. Daaronder krijgt de naam een
beletselteken en loopt hij nergens meer overheen. De hoogte van het vlak is gelijk gebleven.

## Wat niet lukte

- **Niet gezien bij de klant.** Dat gebeurt na de uitrol.
- **Niet in het echte blok van het testscherm gemeten.** Daar staat geen afvalblok. Het vlak is door de kaart zelf getekend,
  in een `.blok` met `.af`, zoals in `docs/afval-datum/`.
- **Geen meting in Safari.** Containerqueries kan Safari sinds iOS 16, en het infoscherm gebruikt ze al op vier andere
  plekken.

## Aannames

- **De breedte bij de klant:** ongeveer 200 px. Op de foto stak de 9 ongeveer zijn eigen breedte over de naam, en zo'n 10 px
  overlap meet oud op 200 px.
- **Het beletselteken:** komt alleen in een vlak smaller dan 190 px. Dat is beter dan een woord dat midden in breekt, en dat
  had de eigenaar eerder afgewezen.

## `git status --porcelain`

```
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M src/cards/infoscherm-card.js
?? docs/afval-dagen-onder/
```
