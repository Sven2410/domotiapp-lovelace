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

EN ALS DE APP ZELF HET KANAAL MIST (sinds 0.160.0)

Na een herstart van Home Assistant (de uitrol, 12 december 2026) stond de app "Home Assistant Lovelace" (A078F6B0) op de Hub,
maar meldde de Hub alleen `debugoverlay`, `cac` en `media`, zonder `urn:x-cast:com.nabucasa.hast`. Dan helpt een verse
controller niet: `launch_app` start de app alleen als er een ANDERE draait (`_send_launch_message`: "Not launching app -
already running"), en daarna faalt `send_message_nocheck` net zo. Daarom start de dienst in dat geval de app zelf opnieuw:
`Chromecast.start_app(A078F6B0, force_launch=True)`, een LAUNCH die ook gaat als hij al draait. Met opzet geen STOP
(`quit_app`, de weg van `media_player.turn_off`): na een turn_off liep `show_lovelace_view` op de Hub vast tot een herstart
van Home Assistant (de beheersessie, 11 december 2026). In de uitslag staat per entiteit wat er gedaan is, en in `details`
de app en de namespaces vóór en na, zodat te zien is of de Hub het kanaal na de nieuwe start wel meldt.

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
from functools import partial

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
# Uit pychromecast (`config.APP_HOMEASSISTANT_LOVELACE`, `controllers/homeassistant.APP_NAMESPACE`). Hier overgeschreven,
# zodat deze integratie pychromecast niet hoeft te importeren; tests/test_cast_herstel.py vergelijkt ze.
APP_LOVELACE = "A078F6B0"
HAST = "urn:x-cast:com.nabucasa.hast"


def _stand(chromecast) -> dict:
    """De app die draait en de namespaces die de Hub voor die app meldt, zoals pychromecast ze kent."""
    socket = getattr(chromecast, "socket_client", None)
    return {
        "app": getattr(chromecast, "app_id", None),
        "namespaces": sorted(getattr(socket, "app_namespaces", None) or []),
    }


@callback
def async_registreer(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, DIENST):
        return

    async def herstel(call: ServiceCall) -> ServiceResponse:
        component = hass.data.get(COMPONENT)
        uitslag: dict[str, str] = {}
        details: dict[str, dict] = {}
        for entity_id in call.data["entity_id"]:
            entiteit = component.get_entity(entity_id) if component else None
            if entiteit is None or getattr(getattr(entiteit, "platform", None), "platform_name", None) != "cast":
                raise ServiceValidationError(t(hass, "{entiteit} is geen Cast-apparaat", entiteit=entity_id))
            controller = getattr(entiteit, "_hass_cast_controller", _GEEN)
            if controller is _GEEN or (controller is not None and not callable(getattr(controller, "unregister", None))):
                raise ServiceValidationError(
                    t(hass, "Deze versie van de Cast-integratie kent dit niet; niets gedaan bij {entiteit}", entiteit=entity_id)
                )
            chromecast = getattr(entiteit, "_chromecast", None)
            voor = _stand(chromecast)
            # De app van Home Assistant draait, maar zonder zijn kanaal: dan moet hij opnieuw starten. Zie de kop.
            opnieuw = chromecast is not None and voor["app"] == APP_LOVELACE and HAST not in voor["namespaces"]

            gedaan = []
            if controller is not None:
                # De opruimweg van media_player.py zelf; die praat met de Chromecast, dus niet in de event loop.
                await hass.async_add_executor_job(controller.unregister)
                _LOGGER.info("Cast-controller van %s vergeten; de volgende show_lovelace_view begint vers", entity_id)
                gedaan.append("hersteld")
            if opnieuw:
                try:
                    await hass.async_add_executor_job(partial(chromecast.start_app, APP_LOVELACE, force_launch=True))
                except Exception as fout:  # noqa: BLE001 - een Hub die niet antwoordt is een uitslag, geen crash
                    _LOGGER.warning("Cast-app op %s opnieuw starten mislukt: %s", entity_id, fout)
                    gedaan.append(f"opnieuw starten mislukt: {fout.__class__.__name__}")
                else:
                    _LOGGER.info("Cast-app op %s opnieuw gestart: het kanaal %s ontbrak", entity_id, HAST)
                    gedaan.append("app opnieuw gestart")
            uitslag[entity_id] = ", ".join(gedaan) or "niets te doen"
            details[entity_id] = {"voor": voor, "na": _stand(chromecast)}
        return {"uitslag": uitslag, "details": details}

    async_register_admin_service(
        hass, DOMAIN, DIENST, herstel, schema=SCHEMA, supports_response=SupportsResponse.OPTIONAL
    )
