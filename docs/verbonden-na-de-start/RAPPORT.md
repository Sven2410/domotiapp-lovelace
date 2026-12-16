# Cast: `verbonden` uit de opstart komt na de start nog een keer (0.167.0)

## De melding

De beheersessie keek op 16 december 2026 de herstarts van die dag bij de eigenaar thuis na. Sinds 0.165.0 meldt de pagina op de Nest Hub `stand: verbonden` als hij na een herstart weer verbonden is. De automatisering van beheer wacht daar na de start op (`wait_for_trigger`, 2,5 minuut), en herstelt alleen als hij niet komt.

| tijd | wat |
|---|---|
| 21:11:47 | `domotiapp_cast`, `stand: verbonden` |
| 21:12:03 | de trigger `homeassistant: start` (`EVENT_HOMEASSISTANT_STARTED`) |
| 21:14:33 | de wait_for_trigger verloopt; `cast_herstel` stopt de pagina en start hem opnieuw, met een piep |

Bij de herstart van 19:59 was het net zo (verbonden 19:59:08, start 19:59:24); toen deed de automatisering om een andere reden niets. De pagina verbindt opnieuw zodra deze integratie geladen is, en dat is altijd vóór de start. Automatiseringen worden pas bij de start aangezet, en hun trigger `homeassistant: start` vuurt daar ook. Een automatisering kan dit event dus nooit zien.

## Wat erbij is

`ws_cast` in `tikproef.py`: komt er een `verbonden` binnen terwijl Home Assistant nog niet `running` is, dan gaat het event meteen de bus op, zoals altijd. Daarnaast komt het **10 seconden na de start** nog een keer, met `nagezonden: true` en de context van de pagina erbij.

- Waarom niet in dezelfde tel als de start: de actie van een automatisering met de trigger start draait als eigen taak. Wie meteen vuurt, is er vóór de wait_for_trigger.
- Hooguit 10 per opstart (`MAX_NAZENDEN`). Na de start gaat een `verbonden` gewoon één keer.
- Een `verbonden` die het plafond per seconde raakt, wordt ook niet nagezonden.

Van de drie voorstellen van beheer is dit (a). (c), eerst `get_status` op hast, werkt niet: na een herstart meldt de Hub het hast-kanaal voor dezelfde sessie niet meer (0.163.0), terwijl de pagina wel verbonden is en het dashboard er nog staat. (b), een entiteit met de stand, is meer werk voor hetzelfde resultaat, en het is lastig te koppelen: de pagina weet niet welke `media_player` hij is.

## Proeven

`tests/test_tikproef.py`, **NIEUW GEDRAG**: `test_verbonden_in_de_opstart_komt_na_de_start_nog_een_keer`.
- In `starting` komen `verbonden` en `zichtbaar` één keer.
- Bij de start zelf komt er nog niets.
- 11 s later komt `{"stand": "verbonden", "pad": "/lovelace/0", "nagezonden": true}`, met de gebruiker van de pagina in de context.
- Na de start komt een `verbonden` één keer.

Tegen de code van main (`git archive main`, met de constante als getal in de proef):

```
E       AssertionError: assert [] == [{'nagezonden... 'verbonden'}]
E         Right contains one more item: {'nagezonden': True, 'pad': '/lovelace/0', 'stand': 'verbonden'}
1 failed, 4 passed in 0.74s
```

Python 1317 groen en JS 2717 groen. Verder groen:
- `verify`;
- `check:taal`, `check:css`, `check:controls` en `check:registratie`.

De bundel verschilt alleen in het versienummer.

## Samenvatting

Een `verbonden` van de Nest Hub die tijdens de opstart binnenkomt, komt 10 s na de start nog een keer, met `nagezonden: true`. Daardoor ziet de automatisering van beheer hem, en blijft het dashboard na een herstart staan zonder herstel en zonder piep.

## Wat niet lukte

- Niet in het echt gezien. Dat kan pas bij de volgende herstart bij de eigenaar thuis, na de uitrol. Beheer kijkt het dan na.

## Aannames

- 10 s is lang genoeg voor de automatisering om bij de wait_for_trigger te komen. De automatisering van beheer wacht direct na de start; met een `delay` vooraf van meer dan 10 s zou hij hem alsnog missen.

## git status --porcelain

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M custom_components/domotiapp_lovelace/tikproef.py
 M tests/test_tikproef.py
?? docs/verbonden-na-de-start/
```
