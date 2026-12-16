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
from homeassistant.core import CoreState, HomeAssistant, callback
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.start import async_at_started

from .const import DOMAIN

EVENT_TYPE = "domotiapp_proef"
EVENT_CAST = "domotiapp_cast"
# `verbonden` (sinds 0.165.0): de pagina is na een herverbinding (een herstart van Home Assistant) weer verbonden, en het
# dashboard staat er nog. Dan hoeft niemand het opnieuw te tonen.
CAST_STANDEN = ("zichtbaar", "verborgen", "weg", "gestopt", "start", "verbonden")
# Sinds 0.167.0: een `verbonden` die binnenkomt terwijl Home Assistant nog opstart, komt NA de start nog een keer, met
# `nagezonden: true`. De pagina verbindt opnieuw zodra deze integratie geladen is, en dat is vóór
# EVENT_HOMEASSISTANT_STARTED; automatiseringen luisteren pas vanaf dan. Bij de eigenaar thuis (beheer, 16 december
# 2026): verbonden 21:11:47, de trigger `homeassistant: start` 21:12:03, en de wait_for_trigger op verbonden verliep.
# De wachttijd na de start is er omdat de actie van een automatisering met de trigger start een eigen taak is: wie in
# dezelfde tel vuurt, is er vóór de wait_for_trigger.
NAZEND_NA_START_S = 10
MAX_NAZENDEN = 10
# Sinds 0.169.0: meldt dezelfde pagina (dezelfde verbinding) daarna dat hij verborgen, gestopt of weg is, dan gaat de
# nagezonden niet meer. Bij de eigenaar thuis (16 december 2026, 22:22) kwam hij 14 s nadat de pagina zichzelf gestopt
# had, en dan had een automatisering gedacht dat het dashboard er nog stond. Een pagina die bij `verbonden` zelf al
# zegt dat hij verborgen is, krijgt er ook geen.
NAZEND_VERVALT_BIJ = ("verborgen", "gestopt", "weg")
DATA_NAZENDEN = "cast_nazenden"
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
        # Sinds 0.169.0 ook `verborgen` (10 s verborgen) en `bevroren` (freeze): de pagina stopte zichzelf.
        # Sinds 0.170.0 ook `nacht`: op verzoek van cast_stop.
        vol.Optional("reden"): vol.In(("herstel", "verborgen", "bevroren", "nacht")),
    }
)
@callback
def ws_cast(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Iedere ingelogde gebruiker: de pagina in een ontvanger van Cast is verborgen, weg of weer zichtbaar."""
    data = {"stand": msg["stand"], "pad": msg["pad"]}
    for sleutel in ("zichtbaarheid", "weggegooid", "reden"):
        if sleutel in msg:
            data[sleutel] = msg[sleutel]
    if msg["stand"] in NAZEND_VERVALT_BIJ:
        _vervalNazenden(hass, connection)
    if (
        _vuur(hass, connection, msg, EVENT_CAST, data)
        and msg["stand"] == "verbonden"
        and msg.get("zichtbaarheid", "visible") == "visible"
        and hass.state is not CoreState.running
    ):
        _naZenden(hass, data, connection, connection.context(msg))


def _dicht(connection: websocket_api.ActiveConnection) -> bool:
    """Is de verbinding al gesloten? Een pagina die wegging zonder iets te zeggen, krijgt dan ook geen nagezonden.

    `async_handle_close` van Home Assistant zet `send_message` dan op `_connect_closed_error`; er is geen openbare vlag.
    `test_tikproef.py` toetst het tegen de echte websocket.
    """
    dicht = getattr(connection, "_connect_closed_error", None)
    return dicht is not None and connection.send_message == dicht


@callback
def _vervalNazenden(hass: HomeAssistant, connection: websocket_api.ActiveConnection) -> None:
    wachtrij = hass.data.get(DOMAIN, {}).get(DATA_NAZENDEN)
    if wachtrij:
        wachtrij[:] = [x for x in wachtrij if x[2] is not connection]


@callback
def _naZenden(hass: HomeAssistant, data: dict, connection: websocket_api.ActiveConnection, context) -> None:
    """Een `verbonden` uit de opstart nog een keer, NAZEND_NA_START_S na de start (zie CAST_STANDEN)."""
    wachtrij = hass.data[DOMAIN].setdefault(DATA_NAZENDEN, [])
    if len(wachtrij) >= MAX_NAZENDEN:
        return
    wachtrij.append(({**data, "nagezonden": True}, context, connection))
    if len(wachtrij) > 1:
        return

    @callback
    def zend(_nu=None) -> None:
        for gegevens, ctx, verbinding in hass.data[DOMAIN].pop(DATA_NAZENDEN, []):
            if not _dicht(verbinding):
                hass.bus.async_fire(EVENT_CAST, gegevens, context=ctx)

    @callback
    def gestart(_hass: HomeAssistant) -> None:
        async_call_later(hass, NAZEND_NA_START_S, zend)

    async_at_started(hass, gestart)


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
def vraag_stop(hass: HomeAssistant, sessie: str, reden: str = "herstel") -> int:
    """Vraag elke pagina die meeluistert om te stoppen als hij sessie `sessie` is. Geeft het aantal pagina's terug.

    `reden` (sinds 0.170.0) komt terug in `stand: gestopt`: `herstel` voor cast_herstel, `nacht` voor cast_stop.
    """
    volgers = hass.data.get(DOMAIN, {}).get(DATA_VOLGERS, {})
    for connection, msg_id in list(volgers.values()):
        connection.send_message(websocket_api.event_message(msg_id, {"stop": sessie, "reden": reden}))
    return len(volgers)


@callback
def _vuur(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any], soort: str, data: dict) -> bool:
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
        return False
    hass.bus.async_fire(soort, data, context=connection.context(msg))
    connection.send_result(msg["id"], {"verstuurd": True})
    return True
