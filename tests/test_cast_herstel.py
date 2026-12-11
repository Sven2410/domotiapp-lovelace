"""De dienst `cast_herstel`: Cast weer aan de praat na wegvegen, zonder herstart. **NIEUW GEDRAG** (0.155.0).

`cast_herstel.py` bestond niet vóór deze ronde; op de code van ervoor faalt dit bestand bij het importeren.

Drie lagen:
- de fout zelf en de uitweg, met de ECHTE `HomeAssistantController` van pychromecast en een nagemaakte verbinding;
- de dienst, met een nagemaakte Cast-entiteit;
- een REGRESSIEWACHT op de bron van de Cast-integratie: valt de opruimweg daar weg, dan valt deze test om.
"""

from __future__ import annotations

import inspect
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from pychromecast.controllers.homeassistant import APP_NAMESPACE, HomeAssistantController

from homeassistant.components.cast import media_player as cast_media_player
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError, Unauthorized

from custom_components.domotiapp_lovelace.cast_herstel import COMPONENT, DIENST
from custom_components.domotiapp_lovelace.const import DOMAIN

from .conftest import zet_integratie_op

URL = "https://voorbeeldhuis.ui.nabu.casa"
UUID = "abc123"


def _verbinding(namespaces: list[str]) -> MagicMock:
    """Een nagemaakte socket_client van pychromecast: welke namespaces de app op dit moment heeft."""
    sc = MagicMock()
    sc.app_namespaces = namespaces
    sc.receiver_controller.app_id = "A078F6B0"
    return sc


def _controller(unregister=lambda: None) -> HomeAssistantController:
    return HomeAssistantController(
        hass_url=URL, hass_uuid=UUID, client_id=None, refresh_token="x", unregister=unregister, hass_connect_timeout=0.01
    )


def test_de_fout_een_oude_status_stuurt_zonder_de_app_te_starten() -> None:
    """Zo liep het op de Hub vast: de status staat nog op verbonden, de namespace is weg, en er wordt niets gestart."""
    c = _controller()
    sc = _verbinding([])  # de app staat er, maar zonder urn:x-cast:com.nabucasa.hast
    c.registered(sc)
    c.status = {"connected": True, "hassUrl": URL, "hassUUID": UUID, "showDemo": False}
    c.show_lovelace_view("slaapkamer", "dashboard-slaapkamer")
    sc.receiver_controller.launch_app.assert_not_called()
    assert sc.send_app_message.called  # send_message_nocheck: dat geeft op de Hub UnsupportedNamespace


def test_de_status_zonder_verbinding_loopt_vast_en_de_oude_blijft_staan() -> None:
    c = _controller()
    c.registered(_verbinding([APP_NAMESPACE]))
    oud = {"connected": True, "hassUrl": URL, "hassUUID": UUID, "showDemo": False}
    c.status = oud
    with pytest.raises(KeyError):
        c.receive_message(None, {"type": "receiver_status", "connected": False, "showDemo": False})
    assert c.status is oud


def test_de_uitweg_een_verse_controller_start_de_app() -> None:
    """Na het vergeten maakt Home Assistant een verse controller; die is niet verbonden en start de app eerst."""
    c = _controller()
    sc = _verbinding([])
    c.registered(sc)
    with pytest.raises(Exception):  # noqa: B017 - de nep antwoordt nooit, dus het wachten op connect loopt af
        c.show_lovelace_view("slaapkamer", "dashboard-slaapkamer")
    sc.receiver_controller.launch_app.assert_called_once()
    assert sc.receiver_controller.launch_app.call_args.args[0] == "A078F6B0"


def test_regressiewacht_de_opruimweg_van_de_cast_integratie() -> None:
    """REGRESSIEWACHT: de dienst leunt op deze vorm in media_player.py van Home Assistant. Verandert die, dan hier rood."""
    bron = inspect.getsource(cast_media_player.CastMediaPlayerEntity._handle_signal_show_view)
    assert "if self._hass_cast_controller is None:" in bron
    assert "self._chromecast.unregister_handler(self._hass_cast_controller)" in bron
    assert "self._hass_cast_controller = None" in bron
    assert "HomeAssistantController(\n                **controller_data, unregister=unregister\n            )" in bron


class _Component:
    def __init__(self, entiteiten: dict) -> None:
        self._e = entiteiten

    def get_entity(self, entity_id: str):
        return self._e.get(entity_id)


def _entiteit(platform: str, controller) -> SimpleNamespace:
    e = SimpleNamespace(platform=SimpleNamespace(platform_name=platform))
    if controller is not ...:
        e._hass_cast_controller = controller  # noqa: SLF001
    return e


async def test_de_dienst_laat_de_controller_vergeten(hass: HomeAssistant) -> None:
    await zet_integratie_op(hass)
    vergeten = MagicMock()
    hass.data[COMPONENT] = _Component(
        {
            "media_player.hub": _entiteit("cast", SimpleNamespace(unregister=vergeten)),
            "media_player.leeg": _entiteit("cast", None),
        }
    )
    uit = await hass.services.async_call(
        DOMAIN, DIENST, {"entity_id": ["media_player.hub", "media_player.leeg"]}, blocking=True, return_response=True
    )
    vergeten.assert_called_once_with()
    assert uit == {"uitslag": {"media_player.hub": "hersteld", "media_player.leeg": "niets te doen"}}


async def test_geen_cast_of_een_andere_vorm_is_een_fout(hass: HomeAssistant) -> None:
    await zet_integratie_op(hass)
    hass.data[COMPONENT] = _Component(
        {"media_player.sonos": _entiteit("sonos", None), "media_player.nieuw": _entiteit("cast", ...)}
    )
    for eid in ("media_player.sonos", "media_player.nieuw", "media_player.bestaat_niet"):
        with pytest.raises(ServiceValidationError):
            await hass.services.async_call(DOMAIN, DIENST, {"entity_id": eid}, blocking=True)


async def test_alleen_een_beheerder(hass: HomeAssistant, hass_read_only_user) -> None:
    from homeassistant.core import Context

    await zet_integratie_op(hass)
    hass.data[COMPONENT] = _Component({"media_player.hub": _entiteit("cast", None)})
    with pytest.raises(Unauthorized):
        await hass.services.async_call(
            DOMAIN, DIENST, {"entity_id": "media_player.hub"}, blocking=True, context=Context(user_id=hass_read_only_user.id)
        )
