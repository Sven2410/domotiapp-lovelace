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
# `verbonden` (sinds 0.165.0): de pagina is na een herverbinding (een herstart van Home Assistant) weer verbonden, en het
# dashboard staat er nog. Dan hoeft niemand het opnieuw te tonen.
CAST_STANDEN = ("zichtbaar", "verborgen", "weg", "gestopt", "start", "verbonden")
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
    websocket_api.async_register_command(hass, ws_cast_volg)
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
        # Sinds 0.163.0, bij `gestopt`: waarom. `herstel` is op verzoek van cast_herstel.
        vol.Optional("reden"): vol.In(("herstel",)),
    }
)
@callback
def ws_cast(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Iedere ingelogde gebruiker: de pagina in een ontvanger van Cast is verborgen, weg of weer zichtbaar."""
    data = {"stand": msg["stand"], "pad": msg["pad"]}
    for sleutel in ("zichtbaarheid", "weggegooid", "reden"):
        if sleutel in msg:
            data[sleutel] = msg[sleutel]
    _vuur(hass, connection, msg, EVENT_CAST, data)


DATA_VOLGERS = "cast_volgers"


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/cast_volg"})
@callback
def ws_cast_volg(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Iedere ingelogde gebruiker (sinds 0.163.0): een pagina in een ontvanger van Cast hoort hier of hij moet stoppen.

    Na een herstart van Home Assistant meldt de Nest Hub het kanaal van Home Assistant niet meer, en alleen een verse start
    van de app helpt; een LAUNCH negeert hij zolang de app draait (de beheersessie, 12 december 2026). Stoppen kan alleen
    de pagina zelf. `cast_herstel` vraagt dat via `vraag_stop`, met de sessie van de app, en alleen de pagina van die
    sessie stopt. Zie de kop van cast_herstel.py.
    """
    volgers = hass.data[DOMAIN].setdefault(DATA_VOLGERS, {})
    sleutel = (id(connection), msg["id"])
    volgers[sleutel] = (connection, msg["id"])

    @callback
    def weg() -> None:
        volgers.pop(sleutel, None)

    connection.subscriptions[msg["id"]] = weg
    connection.send_result(msg["id"])


@callback
def vraag_stop(hass: HomeAssistant, sessie: str) -> int:
    """Vraag elke pagina die meeluistert om te stoppen als hij sessie `sessie` is. Geeft het aantal pagina's terug."""
    volgers = hass.data.get(DOMAIN, {}).get(DATA_VOLGERS, {})
    for connection, msg_id in list(volgers.values()):
        connection.send_message(websocket_api.event_message(msg_id, {"stop": sessie}))
    return len(volgers)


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
