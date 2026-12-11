"""Home Assistant Cast weer aan de praat na wegvegen (0.155.0): de dienst `domotiapp_lovelace.cast_herstel`.

DE FOUT, IN DE CAST-INTEGRATIE VAN HOME ASSISTANT ZELF

Gemeten door de beheersessie op een Nest Hub, 11 december 2026. Na wegvegen (of `media_player.turn_off`) staat de app
"Home Assistant Lovelace" er nog, of komt hij terug, maar zonder de namespace `urn:x-cast:com.nabucasa.hast`. Elke
`cast.show_lovelace_view` faalt daarna met `UnsupportedNamespace`, tot Home Assistant herstart. De oorzaak zit in pychromecast
(`controllers/homeassistant.py`):

- `HomeAssistantController.hass_connected` leest `status`, en die blijft op de oude stand `connected: true` staan. Dan stuurt
  `_send_connected_message` meteen met `send_message_nocheck`. Die kijkt niet of de namespace er is, en start de app dus nooit
  opnieuw.
- `channel_disconnected`, die de status zou wissen, komt niet als alleen de pagina wegvalt en de app blijft.
- Een `receiver_status` zonder verbinding (`{connected: false, showDemo: false}`) loopt vast op `data["hassUrl"]`. De oude
  status blijft dus staan.

WAT DEZE DIENST DOET

Hij laat de Cast-integratie haar controller vergeten, met haar EIGEN opruimweg: de functie `unregister` die
`media_player.py` aan de controller meegeeft. Die haalt de handler van de Chromecast af en zet `_hass_cast_controller` op
`None`; zo doet Home Assistant het zelf bij `ERR_WRONG_INSTANCE`. De volgende `cast.show_lovelace_view` maakt een verse
controller. Die is nog niet verbonden, stuurt `connect` via `send_message`, en `send_message` start de app als de namespace
ontbreekt. Aan de status of de verbinding zelf komt de dienst niet.

Het is een ingreep in een object van een andere integratie (`_hass_cast_controller` is privé). Daarom:

- **alleen op verzoek:** het is een dienst, en hij doet niets uit zichzelf;
- **alleen voor een beheerder**, en een automatisering;
- **alleen voor een entiteit van het platform `cast`;**
- **en als de vorm verandert,** omdat een nieuwere Home Assistant het attribuut niet meer heeft, dan een duidelijke fout en
  verder niets. `tests/test_cast_herstel.py` leest de bron van de Cast-integratie na en valt om als die vorm weg is.

```yaml
- action: domotiapp_lovelace.cast_herstel
  target:
    entity_id: media_player.slaapkamer_hub
- action: cast.show_lovelace_view
  data:
    entity_id: media_player.slaapkamer_hub
    dashboard_path: dashboard-slaapkamer
    view_path: slaapkamer
```
"""

from __future__ import annotations

import logging

import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.service import async_register_admin_service

from .const import DOMAIN
from .taal import t

_LOGGER = logging.getLogger(__name__)

DIENST = "cast_herstel"
SCHEMA = vol.Schema({vol.Required("entity_id"): cv.entity_ids}, extra=vol.ALLOW_EXTRA)
_GEEN = object()
# De EntityComponent van media_player staat onder deze sleutel (DATA_COMPONENT is een HassKey("media_player")). Zonder
# import, zodat deze integratie niet van media_player afhangt.
COMPONENT = "media_player"


@callback
def async_registreer(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, DIENST):
        return

    async def herstel(call: ServiceCall) -> ServiceResponse:
        component = hass.data.get(COMPONENT)
        uitslag: dict[str, str] = {}
        for entity_id in call.data["entity_id"]:
            entiteit = component.get_entity(entity_id) if component else None
            if entiteit is None or getattr(getattr(entiteit, "platform", None), "platform_name", None) != "cast":
                raise ServiceValidationError(t(hass, "{entiteit} is geen Cast-apparaat", entiteit=entity_id))
            controller = getattr(entiteit, "_hass_cast_controller", _GEEN)
            if controller is _GEEN or (controller is not None and not callable(getattr(controller, "unregister", None))):
                raise ServiceValidationError(
                    t(hass, "Deze versie van de Cast-integratie kent dit niet; niets gedaan bij {entiteit}", entiteit=entity_id)
                )
            if controller is None:
                uitslag[entity_id] = "niets te doen"
                continue
            # De opruimweg van media_player.py zelf; die praat met de Chromecast, dus niet in de event loop.
            await hass.async_add_executor_job(controller.unregister)
            _LOGGER.info("Cast-controller van %s vergeten; de volgende show_lovelace_view begint vers", entity_id)
            uitslag[entity_id] = "hersteld"
        return {"uitslag": uitslag}

    async_register_admin_service(
        hass, DOMAIN, DIENST, herstel, schema=SCHEMA, supports_response=SupportsResponse.OPTIONAL
    )
