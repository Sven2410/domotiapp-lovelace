"""Het startbestand: de kaarten komen terug na een herstart (sinds 0.171.0).

NIEUW GEDRAG, behalve waar anders staat: `start.py` bestond niet, dus op de code van vóór 0.171.0 valt dit bestand om
bij het importeren. De aanleiding: een tablet die de pagina laadde terwijl Home Assistant nog opstartte, hield op elke
kaart "Configuratiefout" (zie de kop van `start.py` en `docs/kaarten-na-een-herstart/RAPPORT.md`).
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from homeassistant.components.http import StaticPathConfig
from homeassistant.components.lovelace.const import LOVELACE_DATA
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component

from custom_components.domotiapp_lovelace import start
from custom_components.domotiapp_lovelace.const import CARD_URL_PATH, DOMAIN, LOADER_URL_PATH
from custom_components.domotiapp_lovelace.start import START_JS, START_PAD, START_URL

from .conftest import zet_integratie_op
from .test_resource import verwachte_url


async def _resources(hass: HomeAssistant) -> list[dict[str, Any]]:
    collectie = hass.data[LOVELACE_DATA].resources
    await collectie.async_get_info()
    return list(collectie.async_items())


async def _met_local(hass: HomeAssistant, www: Path) -> None:
    """Zet `/local/` open zoals de frontend dat doet als de map `www` bij het opstarten bestond."""
    www.mkdir(parents=True, exist_ok=True)
    assert await async_setup_component(hass, "http", {})
    await hass.http.async_register_static_paths([StaticPathConfig("/local", str(www), False)])


def _start_resources(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [i for i in items if i["url"].partition("?")[0] == START_PAD]


async def test_opzetten_schrijft_het_startbestand(hass: HomeAssistant, www_in_tijdelijke_map: Path) -> None:
    """Het bestand staat er met de vaste inhoud, ook als de map `www` er nog niet was."""
    assert not www_in_tijdelijke_map.exists()
    await zet_integratie_op(hass)
    doel = www_in_tijdelijke_map / DOMAIN / "start.js"
    assert doel.read_text(encoding="utf-8") == START_JS


async def test_een_gewijzigd_startbestand_wordt_teruggezet(hass: HomeAssistant, www_in_tijdelijke_map: Path) -> None:
    doel = www_in_tijdelijke_map / DOMAIN / "start.js"
    doel.parent.mkdir(parents=True)
    doel.write_text("// iets anders", encoding="utf-8")
    await zet_integratie_op(hass)
    assert doel.read_text(encoding="utf-8") == START_JS


async def test_met_local_komt_er_een_eigen_resource_naast_de_bundel(
    hass: HomeAssistant, www_in_tijdelijke_map: Path
) -> None:
    """Een EIGEN resource; die van de bundel blijft precies zoals SPEC 16.5 hem wil."""
    await _met_local(hass, www_in_tijdelijke_map)
    await zet_integratie_op(hass)
    items = await _resources(hass)
    assert [i["url"] for i in _start_resources(items)] == [START_URL]
    assert _start_resources(items)[0]["type"] == "module"
    bundel = [i for i in items if i["url"].partition("?")[0] == CARD_URL_PATH]
    assert [i["url"] for i in bundel] == [verwachte_url()]


async def test_zonder_local_geen_resource_naar_een_404(hass: HomeAssistant, www_in_tijdelijke_map: Path) -> None:
    """Bestond `www` niet bij het opstarten, dan geeft `/local/` een 404 tot de volgende start: dan nog geen resource."""
    await zet_integratie_op(hass)
    assert not start.local_actief(hass)
    assert _start_resources(await _resources(hass)) == []
    assert (www_in_tijdelijke_map / DOMAIN / "start.js").is_file(), "wel het bestand, voor de volgende start"


async def test_een_oude_versie_wordt_bijgewerkt_en_niet_verdubbeld(
    hass: HomeAssistant, www_in_tijdelijke_map: Path
) -> None:
    await _met_local(hass, www_in_tijdelijke_map)
    assert await async_setup_component(hass, "lovelace", {})
    collectie = hass.data[LOVELACE_DATA].resources
    await collectie.async_get_info()
    await collectie.async_create_item({"res_type": "module", "url": f"{START_PAD}?v=0"})
    entry = await zet_integratie_op(hass)
    assert [i["url"] for i in _start_resources(await _resources(hass))] == [START_URL]
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert [i["url"] for i in _start_resources(await _resources(hass))] == [START_URL]


async def test_verwijderen_haalt_resource_en_bestand_weg(hass: HomeAssistant, www_in_tijdelijke_map: Path) -> None:
    await _met_local(hass, www_in_tijdelijke_map)
    entry = await zet_integratie_op(hass)
    assert _start_resources(await _resources(hass))
    assert await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert _start_resources(await _resources(hass)) == []
    assert not (www_in_tijdelijke_map / DOMAIN).exists()
    assert www_in_tijdelijke_map.exists(), "de map www van de klant blijft"


async def test_niet_kunnen_schrijven_laat_de_setup_niet_falen(
    hass: HomeAssistant, www_in_tijdelijke_map: Path
) -> None:
    """Staat er een BESTAND waar de map hoort, dan lukt schrijven niet; de kaarten laden dan zoals vroeger."""
    await _met_local(hass, www_in_tijdelijke_map)
    (www_in_tijdelijke_map / DOMAIN).write_text("geen map", encoding="utf-8")
    entry = await zet_integratie_op(hass)
    assert entry.state.name == "LOADED"
    assert _start_resources(await _resources(hass)) == []


def test_de_versie_hoort_bij_de_inhoud() -> None:
    """BEWAKER. `/local/` heeft een cache van een maand: wie START_JS wijzigt, hoogt START_VERSIE op en zet de hash."""
    assert start.start_hash() == start.START_HASH, (
        f"START_JS veranderde: zet START_VERSIE op {start.START_VERSIE + 1} en START_HASH op {start.start_hash()}"
    )


def test_het_startbestand_laadt_de_lader_en_probeert_het_opnieuw() -> None:
    """Onder een andere URL per poging: een mislukte module haalt de browser onder dezelfde URL niet opnieuw op."""
    assert f'const lader = "{LOADER_URL_PATH}";' in START_JS
    assert '"?poging=" + poging' in START_JS
    assert "__domotiappStart" in START_JS


async def test_de_lader_probeert_de_bundel_opnieuw_onder_een_andere_url(
    hass: HomeAssistant, hass_client_no_auth
) -> None:
    """De resource van de bundel kan in deze pagina al mislukt zijn; dan helpt alleen een andere URL."""
    await zet_integratie_op(hass)
    client = await hass_client_no_auth()
    tekst = await (await client.get(LOADER_URL_PATH)).text()
    assert f'const u="{verwachte_url()}";' in tekst
    assert 'u+"&herkansing="+n' in tekst
    assert "globalThis.__domotiappBundel??=" in tekst
    # Niet als er al een bundel draait: na een update kan de oude uit de cache komen (via de resource met de oude hash).
    assert '.some(k=>k&&k.type==="domotiapp-entities-card")' in tekst
    # REGRESSIEWACHT: de bundel leest de hash met /[?&]v=/ uit dit antwoord (src/verouderd.js); er hoort er één te staan.
    assert len(re.findall(r"[?&]v=", tekst)) == 1
