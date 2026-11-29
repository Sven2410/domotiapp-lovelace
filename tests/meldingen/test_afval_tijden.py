"""Afval per persoon: een eigen tijd (0.146.0). **NIEUW GEDRAG**, behalve waar REGRESSIEWACHT staat.

De eigenaar, 27 november 2026: "ik wil dat elke melding zo ingesteld kan worden". Voor afval koos hij eigen tijden; de
kaart blijft de standaard, en "Staat buiten" blijft van het huis.
"""

from __future__ import annotations

from datetime import datetime

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from custom_components.domotiapp_lovelace.const import DOMAIN
from custom_components.domotiapp_lovelace.meldingen import afval
from custom_components.domotiapp_lovelace.meldingen.const import DATA_MOTOR, STORAGE_KEY
from custom_components.domotiapp_lovelace.meldingen.websocket import stand

from ..conftest import zet_integratie_op
from .conftest import ANNA, BRAM, KAART, zet_dashboard

AMS = dt_util.get_time_zone("Europe/Amsterdam")


def om(dag: int, uur: int, minuut: int) -> datetime:
    return datetime(2026, 9, dag, uur, minuut, tzinfo=AMS)


def wie(telefoons) -> list[str]:
    return [d for d, _ in telefoons]


def test_de_tijd_van_iemand() -> None:
    assert afval.tijd_voor("19:30", {}, "morgen") == "19:30"
    assert afval.tijd_voor("19:30", {"tijd_morgen": ["21:00"]}, "morgen") == "21:00"
    assert afval.tijd_voor("19:30", {"tijd_morgen": ["21:00:00"]}, "morgen") == "21:00"
    # De tijd van het andere moment telt niet, en wat niet deugt laat de kaart staan.
    assert afval.tijd_voor("07:30", {"tijd_morgen": ["21:00"]}, "vandaag") == "07:30"
    assert afval.tijd_voor("19:30", {"tijd_morgen": ["25:00"]}, "morgen") == "19:30"
    assert afval.tijd_voor("19:30", {"tijd_morgen": []}, "morgen") == "19:30"


async def test_ieder_op_zijn_eigen_tijd(hass: HomeAssistant, motor, telefoons) -> None:
    motor.opslag.zet_keuze("afval", ANNA, "tijd_morgen", ["21:00"])
    hass.states.async_set("sensor.afval_morgen", "gft")
    await motor._tik(om(26, 19, 30))
    assert wie(telefoons) == ["test_bram"]
    telefoons.clear()
    await motor._tik(om(26, 20, 0))
    assert telefoons == []
    await motor._tik(om(26, 21, 0))
    assert wie(telefoons) == ["test_anna"]
    # Dezelfde melding als die van Bram, met dezelfde tag: "Staat buiten" blijft één ding.
    assert telefoons[0][1]["title"] == "Morgen GFT"


async def test_een_eigen_ochtend(hass: HomeAssistant, motor, telefoons) -> None:
    motor.opslag.zet_keuze("afval", BRAM, "tijd_vandaag", ["06:30"])
    hass.states.async_set("sensor.afval_vandaag", "pmd")
    await motor._tik(om(27, 6, 30))
    assert wie(telefoons) == ["test_bram"]
    telefoons.clear()
    await motor._tik(om(27, 7, 30))
    assert wie(telefoons) == ["test_anna"]


async def test_staat_buiten_geldt_ook_voor_wie_later_is(hass: HomeAssistant, motor, telefoons) -> None:
    """REGRESSIEWACHT voor "Staat buiten" (dat bestond al), nu met een eigen ochtend."""
    motor.opslag.zet_keuze("afval", ANNA, "tijd_vandaag", ["08:00"])
    hass.states.async_set("sensor.afval_vandaag", "gft")
    await motor._tik(om(27, 7, 30))
    assert wie(telefoons) == ["test_bram"]
    motor.opslag.zet_buiten("afval", "2026-09-27", BRAM, om(27, 7, 35).isoformat())
    telefoons.clear()
    await motor._tik(om(27, 8, 0))
    assert telefoons == []


async def test_dezelfde_minuut_twee_keer_is_een_melding(hass: HomeAssistant, motor, telefoons) -> None:
    """Een herstart om 21:00:10 tikt 21:00 nog een keer: Anna krijgt niets dubbel, ook al ging Bram om 19:30."""
    motor.opslag.zet_keuze("afval", ANNA, "tijd_morgen", ["21:00"])
    hass.states.async_set("sensor.afval_morgen", "gft")
    await motor._tik(om(26, 19, 30))
    await motor._tik(om(26, 21, 0))
    telefoons.clear()
    await motor._tik(om(26, 21, 0))
    await motor._tik(om(26, 19, 30))
    assert telefoons == []
    assert stand(hass, "afval")["verstuurd_per"] == {"morgen": {BRAM: "2026-09-26", ANNA: "2026-09-26"}}


async def test_een_latere_tijd_na_de_eigen_melding_is_niets(hass: HomeAssistant, motor, telefoons) -> None:
    """REGRESSIEWACHT, nu per persoon: wie om 19:30 zijn melding kreeg en daarna 21:00 kiest, krijgt er geen tweede."""
    hass.states.async_set("sensor.afval_morgen", "gft")
    await motor._tik(om(26, 19, 30))
    motor.opslag.zet_keuze("afval", ANNA, "tijd_morgen", ["21:00"])
    telefoons.clear()
    await motor._tik(om(26, 21, 0))
    assert telefoons == []


async def test_een_opslag_van_voor_0_146_op_de_avond_zelf(hass: HomeAssistant, freezer, telefoons, hass_storage) -> None:
    """Het huis kreeg zijn melding om 19:30, de uitgave kwam erna, en Anna kiest 21:00: geen tweede."""
    hass_storage[STORAGE_KEY] = {"version": 1, "data": {
        "aan": {}, "buiten": {}, "verstuurd": {"afval": {"morgen": "2026-09-26"}},
        "keuzes": {"afval": {ANNA: {"tijd_morgen": ["21:00"]}}},
    }}
    freezer.move_to(om(26, 20, 0))
    await hass.config.async_set_time_zone("Europe/Amsterdam")
    hass.states.async_set(BRAM, "home", {"friendly_name": "Bram"})
    hass.states.async_set(ANNA, "home", {"friendly_name": "Anna"})
    await zet_integratie_op(hass)
    await zet_dashboard(hass, [KAART])
    motor = hass.data[DOMAIN][DATA_MOTOR]
    hass.states.async_set("sensor.afval_morgen", "gft")
    await motor._tik(om(26, 21, 0))
    assert telefoons == []
    # De volgende dag gewoon ieder op zijn eigen tijd.
    await motor._tik(om(27, 19, 30))
    assert wie(telefoons) == ["test_bram"]
    await motor._tik(om(27, 21, 0))
    assert wie(telefoons) == ["test_bram", "test_anna"]


async def test_de_keuze_en_wat_verstuurd_is_overleven_een_herstart(hass: HomeAssistant, freezer, telefoons, hass_storage) -> None:
    hass_storage[STORAGE_KEY] = {"version": 1, "data": {
        "aan": {}, "buiten": {}, "verstuurd": {"afval": {"morgen": "2026-09-26"}},
        "verstuurd_per": {"afval": {"morgen": {BRAM: "2026-09-26"}}},
        "keuzes": {"afval": {ANNA: {"tijd_morgen": ["21:00"]}}},
    }}
    freezer.move_to(om(26, 20, 0))
    await hass.config.async_set_time_zone("Europe/Amsterdam")
    hass.states.async_set(BRAM, "home", {"friendly_name": "Bram"})
    hass.states.async_set(ANNA, "home", {"friendly_name": "Anna"})
    await zet_integratie_op(hass)
    await zet_dashboard(hass, [KAART])
    motor = hass.data[DOMAIN][DATA_MOTOR]
    hass.states.async_set("sensor.afval_morgen", "gft")
    await motor._tik(om(26, 21, 0))
    assert wie(telefoons) == ["test_anna"]


async def test_kiezen_over_de_websocket(hass: HomeAssistant, motor, hass_ws_client) -> None:
    ws = await hass_ws_client(hass)
    await ws.send_json({
        "id": 1, "type": "domotiapp_lovelace/meldingen/keuze", "melding": "afval",
        "persoon": BRAM, "soort": "tijd_vandaag", "waarden": ["06:30"],
    })
    antwoord = await ws.receive_json()
    assert antwoord["success"], antwoord
    assert motor.opslag.keuze("afval", BRAM) == {"tijd_vandaag": ["06:30"]}
    assert stand(hass, "afval")["tijden"] == {"vandaag": "07:30", "morgen": "19:30"}
