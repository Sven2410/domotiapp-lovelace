"""Het event van de tikproef voor iedere gebruiker. **NIEUW GEDRAG** (0.153.1).

`tikproef.py` bestond niet vóór deze ronde; op de code van ervoor faalt dit bestand bij het importeren. De gebruiker van
Home Assistant Cast is geen beheerder, en `fire_event` gaf op de Nest Hub "Unauthorized".
"""

from __future__ import annotations

from homeassistant.core import HomeAssistant

from custom_components.domotiapp_lovelace.const import DOMAIN
from custom_components.domotiapp_lovelace.tikproef import EVENT_CAST, EVENT_TYPE, MAX_PER_SEC, MAX_TEKST

from .conftest import zet_integratie_op


async def test_een_gewone_gebruiker_zet_het_event_op_de_bus(
    hass: HomeAssistant, hass_ws_client, hass_read_only_access_token: str, hass_read_only_user
) -> None:
    await zet_integratie_op(hass)
    gezien = []
    hass.bus.async_listen(EVENT_TYPE, gezien.append)
    client = await hass_ws_client(hass, hass_read_only_access_token)

    # Ter vergelijking: fire_event zelf mag deze gebruiker niet.
    await client.send_json_auto_id({"type": "fire_event", "event_type": EVENT_TYPE, "event_data": {"soort": "x"}})
    geweigerd = await client.receive_json()
    assert geweigerd["success"] is False
    assert geweigerd["error"]["code"] == "unauthorized"

    gegevens = {"soort": "touchend", "nr": 3, "echt": True, "x": 412, "doel": "span < div.vlak", "bewegingen": None}
    await client.send_json_auto_id({"type": f"{DOMAIN}/tikproef", "gegevens": gegevens})
    antwoord = await client.receive_json()
    await hass.async_block_till_done()
    assert antwoord["success"] is True
    assert antwoord["result"] == {"verstuurd": True}
    assert [e.data for e in gezien] == [gegevens]
    assert gezien[0].context.user_id == hass_read_only_user.id


async def test_alleen_platte_korte_gegevens(hass: HomeAssistant, hass_ws_client) -> None:
    await zet_integratie_op(hass)
    gezien = []
    hass.bus.async_listen(EVENT_TYPE, gezien.append)
    client = await hass_ws_client(hass)
    for gegevens in ({"a": {"genest": 1}}, {"a": [1, 2]}, {"a": "x" * (MAX_TEKST + 1)}, {f"k{i}": i for i in range(41)}):
        await client.send_json_auto_id({"type": f"{DOMAIN}/tikproef", "gegevens": gegevens})
        antwoord = await client.receive_json()
        assert antwoord["success"] is False, gegevens
        assert antwoord["error"]["code"] == "invalid_format"
    await hass.async_block_till_done()
    assert gezien == []


async def test_een_plafond_per_seconde(hass: HomeAssistant, hass_ws_client) -> None:
    await zet_integratie_op(hass)
    gezien = []
    hass.bus.async_listen(EVENT_TYPE, gezien.append)
    client = await hass_ws_client(hass)
    uitslagen = []
    for i in range(MAX_PER_SEC + 5):
        await client.send_json_auto_id({"type": f"{DOMAIN}/tikproef", "gegevens": {"nr": i}})
        uitslagen.append((await client.receive_json())["result"]["verstuurd"])
    await hass.async_block_till_done()
    assert uitslagen.count(True) == MAX_PER_SEC
    assert len(gezien) == MAX_PER_SEC


async def test_cast_meldt_verborgen_voor_een_gewone_gebruiker(
    hass: HomeAssistant, hass_ws_client, hass_read_only_access_token: str, hass_read_only_user
) -> None:
    """NIEUW GEDRAG (0.154.0): de pagina in een ontvanger van Cast meldt dat hij weg is, als event domotiapp_cast."""
    await zet_integratie_op(hass)
    gezien = []
    hass.bus.async_listen(EVENT_CAST, gezien.append)
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json_auto_id({"type": f"{DOMAIN}/cast", "stand": "verborgen", "pad": "/dashboard-slaapkamer/slaapkamer"})
    assert (await client.receive_json())["success"] is True
    await client.send_json_auto_id({"type": f"{DOMAIN}/cast", "stand": "gestopt", "pad": "/dashboard-slaapkamer/slaapkamer"})
    assert (await client.receive_json())["success"] is True  # sinds 0.156.0
    await client.send_json_auto_id(
        {"type": f"{DOMAIN}/cast", "stand": "start", "pad": "/receiver.html", "zichtbaarheid": "hidden", "weggegooid": False}
    )
    assert (await client.receive_json())["success"] is True  # sinds 0.157.0
    await client.send_json_auto_id({"type": f"{DOMAIN}/cast", "stand": "kapot"})
    assert (await client.receive_json())["error"]["code"] == "invalid_format"
    await hass.async_block_till_done()
    assert [e.data for e in gezien] == [
        {"stand": "verborgen", "pad": "/dashboard-slaapkamer/slaapkamer"},
        {"stand": "gestopt", "pad": "/dashboard-slaapkamer/slaapkamer"},
        {"stand": "start", "pad": "/receiver.html", "zichtbaarheid": "hidden", "weggegooid": False},
    ]
    assert gezien[0].context.user_id == hass_read_only_user.id


async def test_verbonden_in_de_opstart_komt_na_de_start_nog_een_keer(
    hass: HomeAssistant, hass_ws_client, hass_read_only_access_token: str, hass_read_only_user
) -> None:
    """NIEUW GEDRAG (0.167.0): een `verbonden` van vóór EVENT_HOMEASSISTANT_STARTED komt erna nog een keer.

    Bij de eigenaar thuis kwam hij binnen voordat automatiseringen luisteren (de trigger `homeassistant: start`), en de
    wait_for_trigger op verbonden verliep. Op de code van vóór 0.167.0 komt er geen tweede event.
    """
    from datetime import timedelta

    from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
    from homeassistant.core import CoreState
    from homeassistant.util import dt as dt_util
    from pytest_homeassistant_custom_component.common import async_fire_time_changed

    from custom_components.domotiapp_lovelace.tikproef import NAZEND_NA_START_S

    await zet_integratie_op(hass)
    gezien = []
    hass.bus.async_listen(EVENT_CAST, gezien.append)
    client = await hass_ws_client(hass, hass_read_only_access_token)
    hass.set_state(CoreState.starting)
    for stand in ("verbonden", "zichtbaar"):
        await client.send_json_auto_id({"type": f"{DOMAIN}/cast", "stand": stand, "pad": "/lovelace/0"})
        assert (await client.receive_json())["success"] is True
    await hass.async_block_till_done()
    assert [e.data["stand"] for e in gezien] == ["verbonden", "zichtbaar"]

    hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await hass.async_block_till_done()
    assert len(gezien) == 2, "niet in dezelfde tel als de start: dan is de wait_for_trigger er nog niet"
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=NAZEND_NA_START_S + 1))
    await hass.async_block_till_done()
    assert [e.data for e in gezien[2:]] == [{"stand": "verbonden", "pad": "/lovelace/0", "nagezonden": True}]
    assert gezien[2].context.user_id == hass_read_only_user.id

    # Na de start gaat een verbonden gewoon één keer.
    await client.send_json_auto_id({"type": f"{DOMAIN}/cast", "stand": "verbonden", "pad": "/lovelace/0"})
    assert (await client.receive_json())["success"] is True
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=3 * NAZEND_NA_START_S))
    await hass.async_block_till_done()
    assert [e.data.get("nagezonden", False) for e in gezien[3:]] == [False]


async def test_geen_nagezonden_als_de_pagina_daarna_stopte_of_verborgen_was(
    hass: HomeAssistant, hass_ws_client, hass_read_only_access_token: str
) -> None:
    """NIEUW GEDRAG (0.169.0): de nagezonden `verbonden` vervalt als dezelfde pagina daarna verborgen, gestopt of weg is.

    Bij de eigenaar thuis kwam hij om 22:23:01, terwijl de pagina om 22:22:47 al gestopt en weg was. Ook geen nagezonden
    voor een pagina die bij `verbonden` zelf al zegt dat hij verborgen is, of waarvan de verbinding gesloten is.
    """
    from datetime import timedelta

    from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
    from homeassistant.core import CoreState
    from homeassistant.util import dt as dt_util
    from pytest_homeassistant_custom_component.common import async_fire_time_changed

    from custom_components.domotiapp_lovelace.tikproef import NAZEND_NA_START_S

    await zet_integratie_op(hass)
    gezien = []
    hass.bus.async_listen(EVENT_CAST, gezien.append)
    gestopt = await hass_ws_client(hass, hass_read_only_access_token)
    verborgen = await hass_ws_client(hass, hass_read_only_access_token)
    weg = await hass_ws_client(hass, hass_read_only_access_token)
    blijft = await hass_ws_client(hass, hass_read_only_access_token)
    hass.set_state(CoreState.starting)

    async def stuur(client, stand, **extra) -> None:
        await client.send_json_auto_id({"type": f"{DOMAIN}/cast", "stand": stand, "pad": "/p", **extra})
        assert (await client.receive_json())["success"] is True

    await stuur(gestopt, "verbonden")
    await stuur(gestopt, "gestopt")
    await stuur(verborgen, "verbonden", zichtbaarheid="hidden")
    await stuur(weg, "verbonden")
    await weg.close()
    await stuur(blijft, "verbonden")
    await hass.async_block_till_done()

    hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await hass.async_block_till_done()
    voor = len(gezien)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=NAZEND_NA_START_S + 1))
    await hass.async_block_till_done()
    na = [e.data for e in gezien[voor:]]
    assert na == [{"stand": "verbonden", "pad": "/p", "nagezonden": True}], na


async def test_gestopt_zegt_waarom(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token: str) -> None:
    """NIEUW GEDRAG (0.169.0): `gestopt` met `reden: verborgen` of `bevroren` als de pagina zichzelf stopte."""
    await zet_integratie_op(hass)
    gezien = []
    hass.bus.async_listen(EVENT_CAST, gezien.append)
    client = await hass_ws_client(hass, hass_read_only_access_token)
    for reden in ("verborgen", "bevroren", "herstel"):
        await client.send_json_auto_id({"type": f"{DOMAIN}/cast", "stand": "gestopt", "pad": "/p", "reden": reden})
        assert (await client.receive_json())["success"] is True
    await hass.async_block_till_done()
    assert [e.data["reden"] for e in gezien] == ["verborgen", "bevroren", "herstel"]
