# 0.155.0: Cast weer aan de praat na wegvegen, zonder herstart

## De vraag

De beheersessie, 11 december 2026, na 0.154.0. Veegt de eigenaar het dashboard op zijn Nest Hub weg, of zet een
automatisering de Hub uit, dan komt het dashboard niet meer terug. Elke `cast.show_lovelace_view` faalt daarna met
`UnsupportedNamespace`, tot Home Assistant herstart. De automatisering die het dashboard terugzet (op het event
`domotiapp_cast` van 0.154.0) kan dus niets.

De beheersessie vond de oorzaak in pychromecast, in de Cast-integratie van Home Assistant zelf. Ze vroeg of onze integratie
er iets aan kan doen, en zei er zelf bij dat het een grijze ingreep in een object van de core is.

## De fout

In `pychromecast/controllers/homeassistant.py`:
- `hass_connected` leest `status`, en die blijft na het wegvegen op de oude stand `connected: true` staan. Dan stuurt
  `_send_connected_message` meteen met `send_message_nocheck`. Die kijkt niet of de namespace `urn:x-cast:com.nabucasa.hast`
  er is, en start de app dus niet opnieuw.
- `channel_disconnected`, die de status wist, komt niet als alleen de pagina wegvalt.
- Een `receiver_status` zonder verbinding (`{connected: false, showDemo: false}`) loopt vast op `data["hassUrl"]` (KeyError).
  De oude status blijft dus staan.

## Wat er gebouwd is

De dienst **`domotiapp_lovelace.cast_herstel`** (`cast_herstel.py`), met een Cast-mediaspeler als doel. Hij laat de
Cast-integratie haar controller vergeten, via haar **eigen opruimweg**. Dat is de functie `unregister` die `media_player.py`
aan elke controller meegeeft: die haalt de handler van de Chromecast af en zet `_hass_cast_controller` op `None`. Zo doet Home
Assistant het zelf als de app zegt dat hij bij een andere installatie hoort.

De volgende `cast.show_lovelace_view` maakt dan een verse controller. Die is niet verbonden en stuurt eerst `connect` via
`send_message`, en `send_message` start de app als de namespace ontbreekt. Aan de status of de verbinding zelf komt de dienst
niet.

```yaml
- action: domotiapp_lovelace.cast_herstel
  target:
    entity_id: media_player.<de hub>
- action: cast.show_lovelace_view
  data:
    entity_id: media_player.<de hub>
    dashboard_path: <dashboard>
    view_path: <view>
```

Omdat `_hass_cast_controller` privé is, zijn er grenzen:
- **Alleen op verzoek:** het is een dienst, en hij doet niets uit zichzelf.
- **Alleen voor een beheerder** (`async_register_admin_service`), en voor een automatisering.
- **Alleen een entiteit van het platform `cast`.** Iets anders geeft een fout.
- **Kent een nieuwere Home Assistant de vorm niet meer,** dan volgt een duidelijke fout en gebeurt er verder niets. De
  regressiewacht hieronder valt dan al eerder om in CI.
- **Geen afhankelijkheid van `media_player`** in de manifest: de dienst zoekt de entiteit op met de sleutel van de
  EntityComponent.

De dienst geeft als antwoord per entiteit `hersteld` of `niets te doen` (als er geen controller was).

## Bewijs

### Proeven

`tests/test_cast_herstel.py`, 7 proeven, **NIEUW GEDRAG**. Tegen `main` (`git archive main`) faalt het bestand:
`ModuleNotFoundError: No module named 'custom_components.domotiapp_lovelace.cast_herstel'`.

- **De fout, met de echte `HomeAssistantController`** van pychromecast (14.0.10 in de testomgeving) en een nagemaakte
  verbinding:
  - met de oude status op verbonden en zonder namespace wordt er wel verstuurd, maar de app niet gestart;
  - een status zonder verbinding geeft een KeyError, en de oude status blijft staan.
- **De uitweg:** een verse controller start de app (`launch_app("A078F6B0")`).
- **De dienst:**
  - een controller wordt vergeten met `unregister()`, en zonder controller is er niets te doen;
  - een andere integratie, een andere vorm of een onbekende entiteit geeft een fout;
  - een gebruiker die geen beheerder is krijgt `Unauthorized`.
- **REGRESSIEWACHT:** de proef leest `_handle_signal_show_view` uit de Cast-integratie van de geïnstalleerde Home Assistant en
  eist de opruimweg en het maken van de controller zoals de dienst ze verwacht.

| Wat | Uitslag |
|---|---|
| JS | 2679 groen |
| Python | 1301 groen |
| `verify`, `check:taal` | OK |

### In de testinstance

Na een herstart staat `cast_herstel` naast `infoscherm_aanwezigheid`, met als doel een `media_player` van de integratie
`cast`. Aangeroepen op `media_player.keuken` (de nagebootste Music Assistant) gaf hij
`service_validation_error: media_player.keuken is geen Cast-apparaat`.

## Samenvatting

0.155.0 brengt de dienst `domotiapp_lovelace.cast_herstel`. Die laat de Cast-integratie haar vastgelopen verbinding met de
app op een Nest Hub vergeten, met haar eigen opruimweg. Daarna begint `cast.show_lovelace_view` vers en start hij de app
opnieuw. Zo kan een automatisering het dashboard na wegvegen terugzetten zonder Home Assistant te herstarten.

## Wat niet lukte

- **Geen Cast-toestel in de testinstance.** De keten is getoetst met de echte code van pychromecast en een nagemaakte
  verbinding, en de dienst met een nagemaakte entiteit. Of het op de Hub het dashboard terugbrengt, meet de beheersessie na
  de installatie.
- **De testomgeving heeft pychromecast 14.0.10 en Home Assistant 2026.8.** De beheersessie las dezelfde fout in de versie
  van Home Assistant 2026.11. Verschilt de vorm daar, dan zegt de dienst dat en doet hij niets.
- **De fout zelf** zit in pychromecast. Een melding daar is beter dan deze omweg, maar dat is aan de eigenaar.

## Aannames

- De opruimweg `unregister` van de Cast-integratie is veilig om aan te roepen. Home Assistant doet hetzelfde bij
  `ERR_WRONG_INSTANCE`, vanuit de draad van pychromecast. Hier gebeurt het in een executor.

## `git status --porcelain`

```
 M CLAUDE.md
 M custom_components/domotiapp_lovelace/__init__.py
 M custom_components/domotiapp_lovelace/engels/gedeeld.json
 M custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js
 M custom_components/domotiapp_lovelace/manifest.json
 M custom_components/domotiapp_lovelace/services.yaml
 M custom_components/domotiapp_lovelace/strings.json
 M custom_components/domotiapp_lovelace/translations/en.json
 M custom_components/domotiapp_lovelace/translations/nl.json
 M requirements-test.txt
?? custom_components/domotiapp_lovelace/cast_herstel.py
?? docs/cast-herstel/
?? tests/test_cast_herstel.py
```
