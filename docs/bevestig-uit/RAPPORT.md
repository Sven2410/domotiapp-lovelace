# Entiteitenkaart: een vraag alleen bij uitzetten (`bevestig_uit`, 0.166.0)

## De vraag

De eigenaar vroeg op 16 december 2026, via de beheersessie, om een bevestiging bij het uitzetten van een schakelaar: *"net als een garagedeur ofzo van lovelace van weet je zeker dat je meldingen wilt uitschakelen?"*. Het ging om een regel die de pushmeldingen van de camera's aan en uit zet. Huisgenoten zetten die in twee dagen twee keer per ongeluk uit: een keer met het schuifje, een keer met een tik op de regel.

Wat er in 0.165.0 ontbrak:

- **Het schuifje** (`toggle: true`) riep `homeassistant.turn_on`/`turn_off` rechtstreeks aan. Het keek nooit naar `confirmation`, want die zit op een actie en het schuifje heeft er geen.
- **`confirmation`** op een actie vraagt bij aan EN bij uit. De eigenaar wil de vraag alleen bij uit.

## Wat erbij is

**`bevestig_uit` op een regel** van `custom:domotiapp-entities-card`:

```yaml
- entity: input_boolean.oprit_meldingen
  toggle: true
  bevestig_uit: true            # "<naam> uitzetten?" / "Weet je zeker dat je <naam> wilt uitzetten?"
# of met een eigen tekst; wat leeg blijft krijgt de standaard:
  bevestig_uit:
    title: Meldingen uitzetten?
    text: Dan krijgt niemand nog een melding van de camera's.
    confirmText: Uitzetten
    dismissText: Laat aan
```

De vraag komt bij:
- het schuifje, als het naar uit gaat;
- elke tik met de actie `toggle` op de entiteit van die regel: de regel, het icoon, vasthouden of dubbeltikken. Het icoon doet standaard `toggle` bij een schakelaar.

Alleen als de entiteit op dat moment AAN staat. Aanzetten gaat meteen. Staat er op een actie al een eigen `confirmation`, dan gaat die voor. Bij Annuleren springt het schuifje terug naar de stand die Home Assistant kent.

**In de editor** staat het vinkje "Vragen bij uitzetten" onder "Schakelaar tonen", met uitleg. Een eigen vraag (een object uit de YAML) blijft staan zolang het vinkje aan is.

De logica staat los in `src/bevestig-uit.js` (`uitVraag`, `metUitVraag`). `ha.js` kreeg `bevestig(vraag)`, dat de vraag van `vraag.js` stelt.

## Gevonden bij het meten: de klik van dezelfde tik

De eerste meting liet zien dat de vraag op een telefoon meteen weer dicht ging:

```
schuifje uit (aan)   pointerdown:true:toggle  click:true:laag   -> vraag al weg, schuifje terug op aan
```

De schakelaar schakelt bij loslaten (`toggle.js`). De `click` van diezelfde tik kwam daarna op het vraagscherm terecht, dat er toen al lag, en een klik op de laag naast het vak betekent annuleren. Lag de knop Uitzetten op die plek, dan was het "ja" geweest zonder dat iemand iets had gelezen. Sinds 0.166.0 telt `vraag.js` geen klik in de eerste 400 ms na het openen. Een tik op de regel had er geen last van, want die actie draait al op `click`. Zie valkuil 80.

## Gemeten

Gemeten met Playwright als telefoon: 390 × 844, `isMobile`, `hasTouch` en echte tikken (`touchscreen.tap`). Ingelogd als dev, op view `kaart-test/bevestig` met drie regels:
- "Oprit meldingen": schuifje, `bevestig_uit: true`;
- "Tik schakelt": `tap_action: toggle`, eigen titel en "Laat aan";
- "Zonder vraag": schuifje.

De bundel `?v=ccd843634e55` was gelijk aan de hash op schijf. Het script is `meetbevestig.cjs`.

| stap | server | schuifje | vraag |
|---|---|---|---|
| schuifje uit (aan) | on | false | "Oprit meldingen uitzetten?", Annuleren/Uitzetten |
| Annuleren | on | true | - |
| schuifje uit, nog eens | on | false | dezelfde |
| Uitzetten | **off** | false | - |
| schuifje aan (uit) | on | true | **geen** |
| icoon (aan) | on | true | "Oprit meldingen uitzetten?" |
| Annuleren | on | true | - |
| tik regel (aan) | on | - | "Meldingen uit?", Laat aan/Uitzetten |
| Laat aan | on | - | - |
| tik regel, nog eens | on | - | dezelfde |
| Uitzetten | **off** | - | - |
| tik regel (uit) | on | - | **geen** |
| zonder vraag, schuifje uit | off | false | geen |
| zonder vraag, schuifje aan | on | true | geen |

Elke tik had `isTrusted: true`. De vraag stond binnen het scherm: het vak liep van x=25 tot x=365. `scrollWidth` en `clientWidth` van de pagina waren allebei 390.

**De editor** (`meeteditor-bevestig.cjs`). De editor hing met de hand in de pagina, met de echte hass, op 390 breed. Na een tik op de kop van de regel en een tik op het vinkje gaf `config-changed` `"bevestig_uit": true`. Na nog een tik was de sleutel weg. Ook hier bleef de pagina 390 breed.

![De vraag op 390 breed](vraag.png)

![Het vinkje in de editor](editor.png)

Er kwam één paginafout: `Cannot read properties of undefined (reading 'addEventListener')`, uit `app.js` van Home Assistant. Die komt door `serviceWorkers: "block"` in de meting. Zonder dat herlaadt Home Assistant de pagina in een vers profiel één keer, midden in de meting (valkuil 80).

## Proeven

`tests/js/bevestig-uit.test.mjs` heeft acht proeven.

**NIEUW GEDRAG**, zeven proeven. Op main vallen ze om met `ERR_MODULE_NOT_FOUND`, want `src/bevestig-uit.js` bestaat daar niet. Ze dekken:
- zonder sleutel geen vraag;
- `true` en een eigen tekst;
- alleen bij uitzetten;
- alleen een `toggle` op de eigen entiteit;
- een eigen `confirmation` gaat voor.

**REGRESSIEWACHT**, één proef: de editor houdt `bevestig_uit` vast (valkuil 23).

JS 2717 groen, Python 1316 groen. Verder groen:
- `check:taal`, `check:css`, `check:controls` en `check:registratie`;
- `verify`.

## Samenvatting

Een regel van de entiteitenkaart kan nu `bevestig_uit` krijgen: uitzetten met het schuifje of met een tik vraagt eerst "Weet je het zeker?", en aanzetten gaat meteen. Het vraagscherm telt de klik van de tik die het opende niet meer als antwoord. Versie 0.166.0.

## Wat niet lukte

- Niet op een echte iPhone of in de companion-app gemeten, alleen in Chromium als telefoon.
- Niet bij de eigenaar thuis beproefd. Dat doet de beheersessie na de uitrol: de regel krijgt dan weer het schuifje, met `bevestig_uit: true`.

## Aannames

- 400 ms is lang genoeg voor de `click` na een `pointerup`, en kort genoeg dat niemand het merkt. In de meting kwam de klik binnen dezelfde tik.

## git status --porcelain

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M src/cards/entities-card.js
 M src/editor/entities-editor.js
 M src/ha.js
 M src/i18n/en/entiteiten.js
 M src/vraag.js
?? docs/bevestig-uit/
?? src/bevestig-uit.js
?? tests/js/bevestig-uit.test.mjs
```
