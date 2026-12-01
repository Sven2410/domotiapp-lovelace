"""Een tankstation aanvullen vanaf de site van zijn merk (0.148.0). **NIEUW GEDRAG**: `brandstof_merk.py` bestond niet.

De pagina's hieronder zijn NAGEBOUWD naar de vorm van de echte pagina's van TinQ en Argos (gelezen op 1 december 2026),
met een verzonnen adres. Er staat geen pagina van een merk in de repo; zie de kop van `brandstof_merk.py`.
"""

from __future__ import annotations

from datetime import timedelta
import json
from pathlib import Path

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from custom_components.domotiapp_lovelace import brandstof_merk as m
from custom_components.domotiapp_lovelace.const import DOMAIN

from .conftest import zet_integratie_op

TINQ = """
<div class="filters"><div class="field__label">Type brandstof</div>
  <label>Diesel B7</label><label>Euro95 E5</label><label>LPG</label><label>Petroleum</label></div>
<div class="field field--name-field-station-address field--type-address field--label-hidden field__item">
  <p class="address"><span class="address-line1">Voorbeeldweg</span> <span class="address-line2">3</span><br>
  <span class="postal-code">1234 AB</span> <span class="locality">Voorbeeld</span></p></div>
<div class="field field--name-field-station-services field--type-entity-reference field--label-above">
  <div class="field__label">Service &amp; voorzieningen</div>
  <div class="field__items">
    <div class="field__item">24/7 tanken</div>
    <div class="field__item">Shop</div>
  </div>
</div>
<div class="field field--name-field-station-prices field--type-entity-reference field--label-above">
  <div class="field__label">Brandstofprijzen vandaag</div>
  <div class="field__items">
    <div class="field__item"><div class="node node--type-price">
      <div class="field field--name-field-prices-product field--type-entity-reference field--label-hidden field__item">
        <div class="taxonomy-term"><div class="field field--name-taxonomy-term-title field--type-ds field--label-hidden field__item"><p>
  Superplus 98 E5
</p>
</div></div></div>
      <div content="2.439" class="field field--name-field-prices-price-pump field--type-float">€ 2.43<sup>9</sup></div>
    </div></div>
    <div class="field__item"><div class="node node--type-price">
      <div class="field field--name-field-prices-product field--type-entity-reference field--label-hidden field__item">
        <div class="taxonomy-term"><div class="field field--name-taxonomy-term-title field--type-ds field--label-hidden field__item"><p>
  Diesel B7
</p>
</div></div></div>
    </div></div>
    <div class="field__item"><div class="node node--type-price">
      <div class="field field--name-field-prices-product field--type-entity-reference field--label-hidden field__item">
        <div class="taxonomy-term"><div class="field field--name-taxonomy-term-title field--type-ds field--label-hidden field__item"><p>
  Euro95 E10
</p>
</div></div></div>
    </div></div>
  </div>
</div>
<div class="field field--name-something-else">Aansprakelijkheid</div>
"""

ARGOS_LD = {
    "@context": "http://schema.org",
    "@type": "Organization",
    "name": "Argos Tankstations",
    "location": {
        "@type": "GasStation",
        "name": "Argos Voorbeeld",
        "address": {"@type": "PostalAddress", "streetAddress": "Voorbeeldlaan 2", "postalCode": "5678 CD"},
        "openingHoursSpecification": [
            *({"@type": "OpeningHoursSpecification", "dayOfWeek": f"https://schema.org/{d}", "opens": "07:00", "closes": "20:00"}
              for d in ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday")),
            {"@type": "OpeningHoursSpecification", "dayOfWeek": "https://schema.org/Saturday", "opens": "08:00", "closes": "20:00"},
            {"@type": "OpeningHoursSpecification", "dayOfWeek": "https://schema.org/Sunday", "opens": "09:00", "closes": "20:00"},
        ],
    },
}
ARGOS = f"""
<script type="application/ld+json">{json.dumps(ARGOS_LD)}</script>
<section class="tank-product"><h2 class="title">Beschikbare producten</h2><ul class="product-grid">
  <li class="product-item"><p class="product-title"><a href="https://www.argos.nl/brandstoffen/diesel/">Diesel</a></p></li>
  <li class="product-item"><p class="product-title"><a href="https://www.argos.nl/brandstoffen/euro-95/">EURO 95</a></p></li>
  <li class="product-item"><p class="product-title"><a href="https://www.argos.nl/brandstoffen/adblue/">AdBlue</a></p></li>
</ul></section>
"""

VELDEN = ["breedte", "lengte", "naam", "merk", "adres", "postcode", "plaats", "open", "brandstoffen", "site"]
STATIONS = [
    # 0: TinQ met een link uit OpenStreetMap
    [52.1, 5.1, "TinQ Voorbeeld", "TinQ", "Voorbeeldweg 3", "1234 AB", "Voorbeeld", "", "", "/tankstations/voorbeeld-voorbeeldweg"],
    # 1: Argos zonder link, wel een postcode: een gok op argos-tankstation-<plaats>
    [52.2, 5.2, "Argos", "Argos", "Voorbeeldlaan 2", "5678 CD", "Voorbeeld", "", "", ""],
    # 2: een merk dat niet meedoet
    [52.3, 5.3, "Shell Voorbeeld", "Shell", "Laan 1", "1111 AA", "Voorbeeld", "", "", ""],
    # 3: TinQ zonder link en zonder postcode: geen gok
    [52.4, 5.4, "TinQ", "TinQ", "Weg 9", "", "Voorbeeld", "", "", ""],
]
TINQ_URL = "https://www.tinq.nl/tankstations/voorbeeld-voorbeeldweg"
ARGOS_URL = "https://www.argos.nl/tankstation/argos-tankstation-voorbeeld/"


# ------------------------------------------------------------ lezen


def test_tinq_lezen_alleen_het_blok_van_het_station() -> None:
    """De filters bovenaan noemen LPG; dit station heeft dat niet."""
    assert m.lees_tinq(TINQ) == {"postcodes": {"1234AB"}, "open": "24/7", "brandstoffen": "d98"}
    zonder = TINQ.replace("<div class=\"field__item\">24/7 tanken</div>", "")
    assert m.lees_tinq(zonder)["open"] == ""


def test_argos_lezen() -> None:
    assert m.lees_argos(ARGOS) == {
        "postcodes": {"5678CD"},
        "open": "Mo-Fr 07:00-20:00; Sa 08:00-20:00; Su 09:00-20:00",
        "brandstoffen": "d9a",
    }


def test_openingstijden_uit_schema() -> None:
    dag = lambda d, o, c: {"dayOfWeek": f"https://schema.org/{d}", "opens": o, "closes": c}  # noqa: E731
    week = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
    assert m.openingstijden_uit_schema([dag(d, "00:00", "24:00") for d in week]) == "24/7"
    assert m.openingstijden_uit_schema([dag(d, "06:00", "22:00") for d in week]) == "Mo-Su 06:00-22:00"
    assert m.openingstijden_uit_schema([dag("Monday", "06:00", "22:00"), dag("Wednesday", "06:00", "22:00")]) == (
        "Mo 06:00-22:00; We 06:00-22:00"
    )
    assert m.openingstijden_uit_schema([dag("Sunday", "00:00", "00:00")]) == "Su off"
    assert m.openingstijden_uit_schema([{"dayOfWeek": "Monday", "opens": "<script>", "closes": "x"}]) == ""
    assert m.openingstijden_uit_schema(None) == ""


def test_brandstoffen_op_naam() -> None:
    assert m.letters(["Diesel B7", "Euro95 E10", "Superplus 98 E5", "LPG", "AdBlue", "Petroleum", "HVO100 diesel"]) == "d98la"
    assert m.letters(["EURO 95", "Super Plus 98"]) == "98"


def test_welke_pagina() -> None:
    station = dict(zip(VELDEN, map(str, STATIONS[0]), strict=True))
    assert m.kandidaten("tinq", station) == [("voorbeeld-voorbeeldweg", True)]
    argos = dict(zip(VELDEN, map(str, STATIONS[1]), strict=True))
    assert m.kandidaten("argos", argos) == [("argos-tankstation-voorbeeld", False)]
    # Zonder postcode geen gok, en een link naar iets anders dan een stationspagina telt niet.
    zonder = dict(zip(VELDEN, map(str, STATIONS[3]), strict=True))
    assert m.kandidaten("tinq", zonder) == []
    assert m.kandidaten("tinq", {**zonder, "site": "/../admin"}) == []
    assert m.merk_van("TinQ") == "tinq" and m.merk_van("Argos") == "argos" and m.merk_van("", "Argos Limmen") == "argos"
    assert m.merk_van("Shell") is None and m.merk_van("Esso") is None


# ------------------------------------------------------------ over de websocket


async def zet_op(hass: HomeAssistant, tmp_path: Path) -> m.MerkSites:
    await zet_integratie_op(hass)
    bestand = tmp_path / "tankstations-nl.json"
    bestand.write_text(json.dumps({"velden": VELDEN, "stations": STATIONS}), encoding="utf-8")
    sites = m.MerkSites(hass, bestand)
    hass.data[DOMAIN][m.DATA_MERK] = sites
    return sites


async def vraag(ws, nummer: int, **extra) -> dict:
    vraag.n = getattr(vraag, "n", 0) + 1
    await ws.send_json({"id": vraag.n, "type": f"{DOMAIN}/brandstof/station", "station": nummer, **extra})
    return await ws.receive_json()


async def test_een_tik_leest_de_pagina_een_keer(hass: HomeAssistant, tmp_path, aioclient_mock, hass_ws_client) -> None:
    await zet_op(hass, tmp_path)
    aioclient_mock.get(TINQ_URL, text=TINQ)
    ws = await hass_ws_client(hass)
    antwoord = await vraag(ws, 0)
    assert antwoord["success"], antwoord
    uit = antwoord["result"]
    assert (uit["gevonden"], uit["bron"], uit["url"], uit["open"], uit["brandstoffen"]) == (True, "TinQ", TINQ_URL, "24/7", "d98")
    assert (await vraag(ws, 0))["result"]["brandstoffen"] == "d98"
    assert aioclient_mock.call_count == 1


async def test_een_gok_telt_alleen_met_de_goede_postcode(hass: HomeAssistant, tmp_path, aioclient_mock, hass_ws_client) -> None:
    await zet_op(hass, tmp_path)
    aioclient_mock.get(ARGOS_URL, text=ARGOS)
    ws = await hass_ws_client(hass)
    uit = (await vraag(ws, 1))["result"]
    assert (uit["gevonden"], uit["open"], uit["brandstoffen"]) == (True, "Mo-Fr 07:00-20:00; Sa 08:00-20:00; Su 09:00-20:00", "d9a")
    # Een andere Argos in dezelfde plaats: de pagina is er, maar de postcode niet.
    aioclient_mock.clear_requests()
    aioclient_mock.get(ARGOS_URL, text=ARGOS.replace("5678 CD", "9999 ZZ"))
    sites = hass.data[DOMAIN][m.DATA_MERK]
    sites._data["stations"].clear()
    uit = (await vraag(ws, 1))["result"]
    assert uit["gevonden"] is False and uit["reden"] == "niet gevonden"


async def test_niets_van_een_merk_dat_niet_meedoet_en_geen_adres_van_de_kaart(
    hass: HomeAssistant, tmp_path, aioclient_mock, hass_ws_client
) -> None:
    await zet_op(hass, tmp_path)
    ws = await hass_ws_client(hass)
    assert (await vraag(ws, 2))["result"] == {"gevonden": False, "reden": "merk"}
    assert (await vraag(ws, 3))["result"]["gevonden"] is False
    assert (await vraag(ws, 99))["result"] == {"gevonden": False, "reden": "onbekend"}
    # Een adres meesturen kan niet: het commando kent alleen het nummer.
    antwoord = await vraag(ws, 0, url="https://example.com/")
    assert not antwoord["success"]
    assert aioclient_mock.call_count == 0


async def test_een_fout_wacht_vijf_minuten_en_blijft_niet_bewaard(
    hass: HomeAssistant, tmp_path, freezer, aioclient_mock, hass_ws_client
) -> None:
    sites = await zet_op(hass, tmp_path)
    aioclient_mock.get(TINQ_URL, status=503)
    ws = await hass_ws_client(hass)
    assert (await vraag(ws, 0))["result"] == {"gevonden": False, "reden": "fout"}
    assert (await vraag(ws, 0))["result"] == {"gevonden": False, "reden": "fout"}
    assert aioclient_mock.call_count == 1
    assert sites._data["stations"] == {}
    freezer.tick(timedelta(minutes=6))
    aioclient_mock.clear_requests()
    aioclient_mock.get(TINQ_URL, text=TINQ)
    assert (await vraag(ws, 0))["result"]["gevonden"] is True


async def test_hooguit_dertig_paginas_per_uur(hass: HomeAssistant, tmp_path, aioclient_mock, hass_ws_client) -> None:
    sites = await zet_op(hass, tmp_path)
    sites._gehaald = [dt_util.now()] * m.MAX_PER_UUR
    ws = await hass_ws_client(hass)
    assert (await vraag(ws, 0))["result"] == {"gevonden": False, "reden": "later"}
    assert aioclient_mock.call_count == 0


async def test_wat_gelezen_is_overleeft_een_herstart(hass: HomeAssistant, tmp_path, aioclient_mock, hass_ws_client, hass_storage) -> None:
    await zet_op(hass, tmp_path)
    aioclient_mock.get(TINQ_URL, text=TINQ)
    ws = await hass_ws_client(hass)
    await vraag(ws, 0)
    await hass.async_block_till_done()
    bewaard = hass_storage[m.STORAGE_KEY]["data"]["stations"]
    assert bewaard["52.1,5.1"]["brandstoffen"] == "d98"
    # Een nieuwe MerkSites (zoals na een herstart) leest de opslag en haalt niets op.
    nieuw = m.MerkSites(hass, tmp_path / "tankstations-nl.json")
    aioclient_mock.clear_requests()
    assert (await nieuw.async_station(0))["open"] == "24/7"
    assert aioclient_mock.call_count == 0


def test_het_bestand_van_de_integratie_heeft_het_veld_site() -> None:
    bestand = Path(m.__file__).parent / "gegevens" / m.STATIONS_BESTAND
    data = json.loads(bestand.read_text(encoding="utf-8"))
    assert data["velden"][-1] == "site"
    sites = [r[9] for r in data["stations"] if r[9]]
    assert sites and all(m.SITE_PAD.match(s) for s in sites)
