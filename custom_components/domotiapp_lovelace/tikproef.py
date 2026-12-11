"""De tikproef (0.153.1): het event `domotiapp_proef` op de bus, voor iedere ingelogde gebruiker.

De kaart stuurde het event eerst zelf met `fire_event`. Dat mag alleen een beheerder, en de gebruiker van Home Assistant Cast
is dat niet: op de Nest Hub van de eigenaar gaf dat "Unauthorized", en er kwam niets binnen. Dit commando zet hetzelfde event
op de bus namens wie het vraagt (de context draagt zijn `user_id`), zodat het uitlezen hetzelfde blijft.

Grenzen, omdat iedereen het mag: alleen een plat woordenboek met korte waarden, en hooguit `MAX_PER_SEC` per
seconde per gebruiker. Wat erboven komt, valt stil weg; het is een proef, geen logboek.
"""

from __future__ import annotations

import time
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN

EVENT_TYPE = "domotiapp_proef"
DATA_WS = "tikproef_ws"
DATA_TEL = "tikproef_tel"
MAX_SLEUTELS = 40
MAX_TEKST = 600
MAX_PER_SEC = 25

_waarde = vol.Any(None, bool, int, float, vol.All(str, vol.Length(max=MAX_TEKST)))
_gegevens = vol.All(
    vol.Schema({vol.All(str, vol.Length(min=1, max=40)): _waarde}),
    vol.Length(max=MAX_SLEUTELS),
)


@callback
def async_zet_op(hass: HomeAssistant) -> None:
    data = hass.data.setdefault(DOMAIN, {})
    if data.get(DATA_WS):
        return
    websocket_api.async_register_command(hass, ws_tikproef)
    data[DATA_WS] = True


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/tikproef",
        vol.Required("gegevens"): _gegevens,
    }
)
@callback
def ws_tikproef(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Iedere ingelogde gebruiker: een event met een vaste naam en kleine, platte gegevens."""
    # Per gebruiker, niet per verbinding: een verbinding heeft __slots__, en het aantal gebruikers is klein.
    tel = hass.data[DOMAIN].setdefault(DATA_TEL, {})
    nu = time.monotonic()
    wie = connection.user.id if connection.user else ""
    venster = tel.get(wie)
    if venster is None or nu - venster[0] >= 1:
        venster = tel[wie] = [nu, 0]
    venster[1] += 1
    if venster[1] > MAX_PER_SEC:
        connection.send_result(msg["id"], {"verstuurd": False})
        return
    hass.bus.async_fire(EVENT_TYPE, dict(msg["gegevens"]), context=connection.context(msg))
    connection.send_result(msg["id"], {"verstuurd": True})
