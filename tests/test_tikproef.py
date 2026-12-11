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
