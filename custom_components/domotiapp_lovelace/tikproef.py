"""De tikproef (0.153.1): het event `domotiapp_proef` op de bus, voor iedere ingelogde gebruiker.

De kaart stuurde het event eerst zelf met `fire_event`. Dat mag alleen een beheerder, en de gebruiker van Home Assistant Cast
is dat niet: op de Nest Hub van de eigenaar gaf dat "Unauthorized", en er kwam niets binnen. Dit commando zet hetzelfde event
op de bus namens wie het vraagt (de context draagt zijn `user_id`), zodat het uitlezen hetzelfde blijft.

Grenzen, omdat iedereen het mag: alleen een plat woordenboek met korte waarden, en hooguit `MAX_PER_SEC` per
seconde per gebruiker. Wat erboven komt, valt stil weg; het is een proef, geen logboek.

Sinds 0.154.0 staat hier ook `domotiapp_lovelace/cast`: de bundel meldt in een ontvanger van Cast (een Nest Hub) dat de pagina
verborgen raakt, weggaat of terugkomt, als event `domotiapp_cast` (`src/cast.js`). Zo kan een automatisering het dashboard
terugzetten als iemand het wegveegt. Zelfde regel: iedere gebruiker, vaste waarden, hetzelfde plafond.
"""

from __future__ import annotations

import time
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN

EVENT_TYPE = "domotiapp_proef"
EVENT_CAST = "domotiapp_cast"
CAST_STANDEN = ("zichtbaar", "verborgen", "weg", "gestopt", "start")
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
    websocket_api.async_register_command(hass, ws_cast)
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
    _vuur(hass, connection, msg, EVENT_TYPE, dict(msg["gegevens"]))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cast",
        vol.Required("stand"): vol.In(CAST_STANDEN),
        vol.Optional("pad", default=""): vol.All(str, vol.Length(max=200)),
        # Sinds 0.157.0, bij `start`: hoe de pagina begint, en of de Hub hem eerder weggooide.
        vol.Optional("zichtbaarheid"): vol.In(("visible", "hidden", "prerender")),
        vol.Optional("weggegooid"): bool,
    }
)
@callback
def ws_cast(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Iedere ingelogde gebruiker: de pagina in een ontvanger van Cast is verborgen, weg of weer zichtbaar."""
    data = {"stand": msg["stand"], "pad": msg["pad"]}
    for sleutel in ("zichtbaarheid", "weggegooid"):
        if sleutel in msg:
            data[sleutel] = msg[sleutel]
    _vuur(hass, connection, msg, EVENT_CAST, data)


@callback
def _vuur(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any], soort: str, data: dict) -> None:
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
    hass.bus.async_fire(soort, data, context=connection.context(msg))
    connection.send_result(msg["id"], {"verstuurd": True})
