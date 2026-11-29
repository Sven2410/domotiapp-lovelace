"""De commando's van de meldingenkaart.

| Commando | Wie |
|---|---|
| `meldingen/subscribe` | iedere ingelogde gebruiker |
| `meldingen/aan` | iedere ingelogde gebruiker |
| `meldingen/keuze` | iedere ingelogde gebruiker (sinds 0.86.0; sinds 0.109.0 ook de camera, sinds 0.145.0 de tijden van de garagedeur, sinds 0.146.0 die van afval) |
| `meldingen/proef` | alleen beheerders; met `persoon` alleen naar die persoon |
| `meldingen/garage` | iedere ingelogde gebruiker: de garagemelding negeren of weer laten komen (sinds 0.139.0) |

Omzetten mag iedereen: de kaart hangt op een tablet met een kioskaccount, en
daar hoort Anna haar eigen meldingen uit te kunnen zetten. Een proefmelding
naar het hele huishouden sturen is iets anders, en dat is voorbehouden aan wie
het dashboard ook mag bewerken.
"""

from __future__ import annotations

import logging
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv

from ..taal import t
from ..bewaking import meldingen as telefoons
from ..const import DOMAIN
from . import afval, camera, garage
from .const import DATA_ABONNEES, DATA_MOTOR, DATA_OPSLAG, DATA_WS_REGISTERED, MOMENTEN, SOORT_CAMERA, SOORT_GARAGE

_LOGGER = logging.getLogger(__name__)


@callback
def async_register(hass: HomeAssistant) -> None:
    """Registreer de commando's, hooguit één keer per HA-run."""
    data = hass.data.setdefault(DOMAIN, {})
    if data.get(DATA_WS_REGISTERED):
        return
    websocket_api.async_register_command(hass, ws_subscribe)
    websocket_api.async_register_command(hass, ws_aan)
    websocket_api.async_register_command(hass, ws_keuze)
    websocket_api.async_register_command(hass, ws_proef)
    websocket_api.async_register_command(hass, ws_garage)
    data[DATA_WS_REGISTERED] = True


@callback
def stand(hass: HomeAssistant, ident: str) -> dict[str, Any]:
    """Alles wat een kaart over deze melding moet weten.

    `telefoons` staat er voor ÁLLE personen in, niet alleen voor die van de
    opgeslagen melding: in de editor voegt iemand een persoon toe die de server
    nog niet kent, en het voorbeeld hoort dan meteen te zeggen of er een
    telefoon bij gevonden is.

    `tijden` zijn de tijden die de server ECHT gebruikt. Staat dezelfde kaart
    op twee dashboards met andere tijden, dan zegt de kaart met de verliezende
    tijd anders iets wat niet gebeurt (zie de kop van kaarten.py).
    """
    data = hass.data.get(DOMAIN, {})
    opslag = data.get(DATA_OPSLAG)
    motor = data.get(DATA_MOTOR)
    melding = motor.meldingen.get(ident) if motor else None
    buiten = opslag.buiten(ident) if opslag else None
    uit = {
        "id": ident,
        "bekend": melding is not None,
        "aan": opslag.alle_aan(ident) if opslag else {},
        "keuzes": opslag.alle_keuzes(ident) if opslag else {},
        # De bakken om uit te kiezen: eerst wat in de editor staat, dan wat de
        # sensor ooit noemde.
        "bakken": list(dict.fromkeys([*(melding.bakken if melding else []), *(opslag.gezien(ident) if opslag else [])])),
        "buiten": buiten,
        "verstuurd": {m: opslag.verstuurd(ident, m) for m in MOMENTEN} if opslag else {},
        # Per moment, per persoon (sinds 0.146.0): ieder kan een eigen tijd hebben.
        "verstuurd_per": opslag.alle_verstuurd_per(ident) if opslag else {},
        "tijden": dict(melding.tijden) if melding else None,
        "telefoons": {
            p["entity_id"]: (melding.diensten.get(p["entity_id"]) if melding else None) or p["dienst"]
            for p in telefoons.overzicht(hass)
        },
    }
    if ident == SOORT_GARAGE and motor is not None:
        uit["garage"] = motor.garage_stand()
    if ident == SOORT_CAMERA and motor is not None:
        # Wat er te kiezen is komt van de camerakaarten, niet van deze kaart. En
        # `aan` en `keuzes` zijn hier wat iemand KRIJGT, ook als hij nooit iets
        # koos: de standaard volgt de camerakaart (zie camera.py), en de kaart
        # kan die niet zelf uitrekenen.
        regels = motor.camera_regels()
        uit["cameras"] = camera.cameras(regels)
        uit["soorten"] = camera.soorten(regels)
        personen = melding.personen if melding else []
        keuzes = {p: motor.camera_keuze(p) for p in personen}
        uit["aan"] = {p: k["aan"] for p, k in keuzes.items()}
        uit["keuzes"] = {p: {"cameras": k["cameras"], "soorten": k["soorten"]} for p, k in keuzes.items()}
    return uit


@callback
def async_meld_aan_abonnees(hass: HomeAssistant, ident: str | None) -> None:
    """Stuur de nieuwe stand naar elke open kaart van deze melding (None = alle)."""
    for connection, msg_id, sub_id in list(hass.data.get(DOMAIN, {}).get(DATA_ABONNEES, [])):
        if ident is not None and sub_id != ident:
            continue
        try:
            connection.send_message(websocket_api.event_message(msg_id, stand(hass, sub_id)))
        except Exception:  # noqa: BLE001 - een verbinding die net wegviel
            _LOGGER.debug("Meldingenstand niet af te leveren aan %s", msg_id)


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/meldingen/subscribe", vol.Required("melding"): cv.string}
)
@callback
def ws_subscribe(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    data = hass.data.setdefault(DOMAIN, {})
    if DATA_OPSLAG not in data:
        connection.send_error(msg["id"], "not_allowed", t(hass, "De meldingen zijn nog niet geladen"))
        return
    abonnees = data.setdefault(DATA_ABONNEES, [])
    inschrijving = (connection, msg["id"], msg["melding"])
    abonnees.append(inschrijving)

    @callback
    def opzeggen() -> None:
        try:
            abonnees.remove(inschrijving)
        except ValueError:
            pass

    connection.subscriptions[msg["id"]] = opzeggen
    connection.send_result(msg["id"])
    connection.send_message(websocket_api.event_message(msg["id"], stand(hass, msg["melding"])))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/meldingen/aan",
        vol.Required("melding"): cv.string,
        vol.Required("persoon"): vol.All(cv.string, vol.Match(r"^person\.")),
        vol.Required("aan"): bool,
    }
)
@callback
def ws_aan(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    opslag = hass.data.get(DOMAIN, {}).get(DATA_OPSLAG)
    if opslag is None:
        connection.send_error(msg["id"], "not_allowed", t(hass, "De meldingen zijn nog niet geladen"))
        return
    opslag.zet_aan(msg["melding"], msg["persoon"], msg["aan"])
    async_meld_aan_abonnees(hass, msg["melding"])
    connection.send_result(msg["id"], {"aan": msg["aan"]})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/meldingen/keuze",
        vol.Required("melding"): cv.string,
        vol.Required("persoon"): vol.All(cv.string, vol.Match(r"^person\.")),
        # gebeurtenissen/robots: de stofzuiger; momenten/bakken_niet: afval (0.87.0);
        # cameras/soorten: de camera (0.109.0); de tijden van de garagedeur (0.145.0, garage.KEUZES); de tijden van afval
        # (0.146.0, afval.KEUZE_TIJD).
        vol.Required("soort"): vol.In(
            ("gebeurtenissen", "robots", "momenten", "bakken_niet", "cameras", "soorten", *garage.KEUZES, *afval.KEUZE_TIJD.values())
        ),
        # None: alles (weer de standaard).
        vol.Required("waarden"): vol.Any(None, [cv.string]),
    }
)
@callback
def ws_keuze(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Wat iemand van een melding wil. Net als `aan` mag iedereen dit."""
    opslag = hass.data.get(DOMAIN, {}).get(DATA_OPSLAG)
    if opslag is None:
        connection.send_error(msg["id"], "not_allowed", t(hass, "De meldingen zijn nog niet geladen"))
        return
    opslag.zet_keuze(msg["melding"], msg["persoon"], msg["soort"], msg["waarden"])
    async_meld_aan_abonnees(hass, msg["melding"])
    connection.send_result(msg["id"], {"keuze": opslag.keuze(msg["melding"], msg["persoon"])})


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/meldingen/proef",
        vol.Required("melding"): cv.string,
        # Alleen voor afval; de stofzuiger heeft geen moment (sinds 0.85.0).
        vol.Optional("moment", default="morgen"): vol.In(MOMENTEN),
        # Niet `id` noemen: dat is het berichtnummer (valkuil 41).
        vol.Optional("persoon"): vol.All(cv.string, vol.Match(r"^person\.")),
    }
)
@websocket_api.async_response
async def ws_proef(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    motor = hass.data.get(DOMAIN, {}).get(DATA_MOTOR)
    if motor is None:
        connection.send_error(msg["id"], "not_allowed", t(hass, "De meldingen zijn nog niet geladen"))
        return
    # Vers lezen: de proef hoort bij de kaart zoals hij NU is opgeslagen.
    await motor.async_herlees()
    uitkomst = await motor.async_verstuur(
        msg["melding"], msg["moment"], proef=True, alleen=msg.get("persoon")
    )
    connection.send_result(msg["id"], uitkomst)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/meldingen/garage",
        vol.Required("melding"): cv.string,
        vol.Required("actie"): vol.In(("negeer", "hervat")),
        vol.Optional("minuten"): vol.All(int, vol.Range(min=1, max=7 * 24 * 60)),
    }
)
@websocket_api.async_response
async def ws_garage(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Negeren vanaf de kaart, zonder op een melding te wachten. Net als `aan` mag iedereen dit.

    Sluiten staat hier met opzet niet: dat is een knop op het dashboard zelf.
    """
    motor = hass.data.get(DOMAIN, {}).get(DATA_MOTOR)
    if motor is None:
        connection.send_error(msg["id"], "not_allowed", t(hass, "De meldingen zijn nog niet geladen"))
        return
    if msg["actie"] == "negeer" and "minuten" not in msg:
        connection.send_error(msg["id"], "invalid_format", t(hass, "Hoe lang negeren?"))
        return
    uitkomst = await motor.async_garage_knop(
        msg["melding"], msg["actie"], str(msg.get("minuten", "")), connection.user.id if connection.user else None
    )
    connection.send_result(msg["id"], uitkomst)
