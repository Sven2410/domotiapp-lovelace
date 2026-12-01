"""Een tankstation aanvullen vanaf de site van zijn merk, op een tik (sinds 0.148.0).

De eigenaar, 27 november 2026, bij een TinQ zonder openingstijden en brandstoffen op de kaart: *"waarom geen
openingstijden en welke brandstof?"* OpenStreetMap weet het bij een derde van de stations niet (openingstijden) en bij
twee derde niet (brandstoffen). Op de afvinklijst van 1 december 2026 zei hij ja op het voorstel: **op een tik, door de
Home Assistant van de klant, alleen die ene pomp.**

## Waarom zo, en niet als momentopname

Wat op de site van een merk staat, is van dat merk (databankrecht). Een momentopname zou in de openbare repo komen, en in
het bestand met de stations, dat onder de ODbL valt. Zo komt er niets van een merk in de repo of in dat bestand: de Home
Assistant van de klant leest de pagina van het station waar hij op tikt, zoals een browser dat doet. Wat hij las, bewaart
hij een week in zijn eigen opslag (`STORAGE_KEY`), zodat een tweede tik niets ophaalt.

## Welke merken

Gelezen op 1 december 2026, op zeven pagina's. De proefpagina's in `tests/test_brandstof_merk.py` zijn NAGEBOUWD naar
die vorm, met verzonnen adressen; er staat geen pagina van een merk in de repo.

| merk | pagina | wat erop staat | hoe het gelezen wordt |
|---|---|---|---|
| TinQ | `www.tinq.nl/tankstations/<plaats>-<straat>` | adres (`postal-code`), "Service & voorzieningen" met "24/7 tanken", en de brandstoffen met hun pompprijs | de items van `field--name-field-station-services` en de producten van `field--name-field-station-prices`. De filters bovenaan noemen ALLE brandstoffen, dus alleen dat blok |
| Argos | `www.argos.nl/tankstation/<slug>/` | schema.org `GasStation` met `openingHoursSpecification` en `postalCode`, en "Beschikbare producten" | de JSON-LD, en de links naar `/brandstoffen/<soort>/` met `product-title` |

- De pompprijs van TinQ wordt NIET gelezen: de eigenaar wil geen prijs per pomp (zie de kop van `brandstof.py`).
- **Esso doet niet mee.** Zijn site weigert elk automatisch verzoek, ook `robots.txt` (403 van Akamai). Shell heeft alleen
  een app. Een merk erbij is een regel in `MERKEN` en een lezer, en de vraag aan de eigenaar.
- robots.txt van TinQ en Argos staan de stationspagina's toe; TinQ heeft geen gebruiksvoorwaarden op de site.

## Welke pagina, en is het de goede

**Het adres komt nooit van de kaart.** De kaart stuurt alleen het nummer van het station in het bestand met de stations
(`gegevens/tankstations-nl.json`), en de server leest dat bestand zelf. De pagina is:

1. de link uit OpenStreetMap (veld `site`, alleen het pad, en alleen voor de hosts hieronder), of anders
2. een gok op het patroon van het merk: TinQ `<plaats>-<straat>`, Argos `argos-tankstation-<plaats>`.

Een pagina telt alleen als de **postcode** van het station erop staat. Zonder postcode in OpenStreetMap telt alleen een
link uit OpenStreetMap, geen gok. Een omleiding mag, maar alleen naar dezelfde host.

## Grenzen

Hooguit `MAX_PER_UUR` pagina's per uur voor de hele installatie, hooguit twee per station (de link en een gok), en per
station één tegelijk. Gevonden: een week bewaard; niet gevonden: twee dagen; een fout (geen verbinding) niet, wel vijf
minuten niets.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timedelta
import html as html_lib
import json
import logging
from pathlib import Path
import re
from typing import Any
import unicodedata

import aiohttp
import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN, GEGEVENS_MAP

_LOGGER = logging.getLogger(__name__)

DATA_MERK = "brandstof_merk"
DATA_WS = "brandstof_merk_ws_registered"
STORAGE_KEY = f"{DOMAIN}.brandstof_merk"
STATIONS_BESTAND = "tankstations-nl.json"

GEVONDEN_GELDIG = timedelta(days=7)
NIET_GEVONDEN_GELDIG = timedelta(days=2)
NA_FOUT = timedelta(minutes=5)
MAX_PER_UUR = 30
TIMEOUT = 15
MAX_BYTES = 2 * 1024 * 1024

# merk -> host en pad. Alleen deze hosts worden ooit gelezen.
MERKEN: dict[str, dict[str, str]] = {
    "tinq": {"naam": "TinQ", "host": "www.tinq.nl", "pad": "/tankstations/{slug}"},
    "argos": {"naam": "Argos", "host": "www.argos.nl", "pad": "/tankstation/{slug}/"},
}
_SLUG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
# Een link uit OpenStreetMap: het pad van een stationspagina (`/tankstations/x`, `/tankstation/x/`, met of zonder `#...`).
SITE_PAD = re.compile(r"^/tankstations?/([a-z0-9]+(?:-[a-z0-9]+)*)/?$")

# De letters van het bestand met de stations (zie scripts/tankstations.py).
_DAGEN = ("Mo", "Tu", "We", "Th", "Fr", "Sa", "Su")
_SCHEMA_DAG = {"monday": "Mo", "tuesday": "Tu", "wednesday": "We", "thursday": "Th", "friday": "Fr", "saturday": "Sa",
               "sunday": "Su"}


def merk_van(merk: str, naam: str = "") -> str | None:
    """`tinq` of `argos` als het station van een merk is dat meedoet, anders None."""
    for tekst in (merk, naam):
        woord = normaal(tekst).split("-")[0] if tekst else ""
        if woord in MERKEN:
            return woord
    return None


def normaal(tekst: str) -> str:
    """Kleine letters, zonder accenten, en streepjes tussen de woorden: "Hessenweg 12a" wordt "hessenweg-12a"."""
    zonder = unicodedata.normalize("NFD", str(tekst or "")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", zonder.lower()).strip("-")


def postcode_van(tekst: str) -> str:
    """"3911 AS" en "3911as" worden "3911AS"; iets wat geen Nederlandse postcode is, wordt leeg."""
    m = re.fullmatch(r"\s*(\d{4})\s*([a-zA-Z]{2})\s*", str(tekst or ""))
    return f"{m.group(1)}{m.group(2).upper()}" if m else ""


def kandidaten(merk: str, station: dict[str, str]) -> list[tuple[str, bool]]:
    """De pagina's om te proberen, als (slug, uit OpenStreetMap). Hooguit twee."""
    uit: list[tuple[str, bool]] = []
    if (m := SITE_PAD.match(station.get("site") or "")) and m.group(1):
        uit.append((m.group(1), True))
    if postcode_van(station.get("postcode", "")):
        plaats = normaal(station.get("plaats", ""))
        straat = normaal(re.sub(r"\s+\d.*$", "", station.get("adres", "")))
        gok = {"tinq": f"{plaats}-{straat}" if plaats and straat else "",
               "argos": f"argos-tankstation-{plaats}" if plaats else ""}.get(merk, "")
        if gok and _SLUG.match(gok) and gok not in (s for s, _ in uit):
            uit.append((gok, False))
    return uit[:2]


def url_van(merk: str, slug: str) -> str:
    m = MERKEN[merk]
    return f"https://{m['host']}{m['pad'].format(slug=slug)}"


def brandstof_letter(naam: str) -> str:
    """De letter van een brandstof op de site van een merk, of "" als hij niet op de kaart hoort (petroleum, HVO)."""
    n = normaal(naam)
    if "adblue" in n:
        return "a"
    if "lpg" in n or "autogas" in n:
        return "l"
    if "cng" in n or "aardgas" in n:
        return "c"
    if "diesel" in n and "hvo" not in n:
        return "d"
    if re.search(r"(^|-)98($|-)|superplus|super-plus", n):
        return "8"
    if re.search(r"(^|-)95($|-)|euro95|e10", n):
        return "9"
    return ""


def letters(namen: list[str]) -> str:
    """De letters in de volgorde van het bestand met de stations, elk één keer."""
    gezien = {brandstof_letter(n) for n in namen}
    return "".join(x for x in "d98lac" if x in gezien)


def _tekst(html: str) -> str:
    return re.sub(r"\s+", " ", html_lib.unescape(re.sub(r"<[^>]+>", " ", html))).strip()


def _blok(html: str, begin: str) -> str:
    """Het stuk HTML vanaf `begin`, tot het volgende veld van dezelfde soort (`field field--name-...`) op dat niveau."""
    i = html.find(begin)
    if i < 0:
        return ""
    volgende = re.search(r'<div\s+class="field field--name-(?!field-prices|taxonomy-term)', html[i + len(begin):])
    return html[i : i + len(begin) + (volgende.start() if volgende else 20000)]


def lees_tinq(html: str) -> dict[str, Any]:
    """Postcodes, open en brandstoffen van een stationspagina van TinQ."""
    diensten = _blok(html, "field--name-field-station-services")
    items = [_tekst(x) for x in re.findall(r'<div class="field__item">([\s\S]*?)</div>', diensten)]
    prijzen = _blok(html, "field--name-field-station-prices")
    producten = [_tekst(x) for x in re.findall(r'field--name-taxonomy-term-title[^>]*>([\s\S]*?)</div>', prijzen)]
    postcodes = {postcode_van(_tekst(x)) for x in re.findall(r'<span class="postal-code">([^<]*)</span>', html)}
    dag_en_nacht = any(normaal(x) in ("24-7-tanken", "24-7") for x in items)
    return {"postcodes": postcodes - {""}, "open": "24/7" if dag_en_nacht else "", "brandstoffen": letters(producten)}


def openingstijden_uit_schema(specs: Any) -> str:
    """`openingHoursSpecification` van schema.org naar de vorm van OpenStreetMap ("Mo-Fr 06:00-22:00; Sa-Su 08:00-20:00")."""
    per_dag: dict[str, str] = {}
    for spec in specs if isinstance(specs, list) else [specs]:
        if not isinstance(spec, dict):
            continue
        open_, dicht = str(spec.get("opens") or ""), str(spec.get("closes") or "")
        if not re.fullmatch(r"\d{2}:\d{2}(:\d{2})?", open_) or not re.fullmatch(r"\d{2}:\d{2}(:\d{2})?", dicht):
            continue
        dagen = spec.get("dayOfWeek")
        for dag in dagen if isinstance(dagen, list) else [dagen]:
            kort = _SCHEMA_DAG.get(str(dag or "").rstrip("/").rsplit("/", 1)[-1].lower())
            if kort:
                tijd = "off" if open_[:5] == dicht[:5] == "00:00" else f"{open_[:5]}-{dicht[:5]}"
                per_dag[kort] = tijd
    if not per_dag:
        return ""
    if len(per_dag) == 7 and set(per_dag.values()) == {"00:00-24:00"}:
        return "24/7"
    delen: list[str] = []
    i = 0
    while i < 7:
        dag = _DAGEN[i]
        if dag not in per_dag:
            i += 1
            continue
        j = i
        while j + 1 < 7 and per_dag.get(_DAGEN[j + 1]) == per_dag[dag]:
            j += 1
        reeks = dag if i == j else f"{dag}-{_DAGEN[j]}"
        delen.append(f"{reeks} {per_dag[dag]}")
        i = j + 1
    return "; ".join(delen)


def _json_ld(html: str) -> list[Any]:
    uit: list[Any] = []
    for m in re.finditer(r'<script[^>]*type="application/ld\+json"[^>]*>([\s\S]*?)</script>', html):
        try:
            uit.append(json.loads(m.group(1)))
        except ValueError:
            continue
    return uit


def _tankstations_in(waarde: Any) -> list[dict[str, Any]]:
    """Elk `GasStation` in de JSON-LD, waar het ook staat (`location`, `@graph`)."""
    gevonden: list[dict[str, Any]] = []
    if isinstance(waarde, dict):
        if waarde.get("@type") == "GasStation":
            gevonden.append(waarde)
        for v in waarde.values():
            gevonden.extend(_tankstations_in(v))
    elif isinstance(waarde, list):
        for v in waarde:
            gevonden.extend(_tankstations_in(v))
    return gevonden


def lees_argos(html: str) -> dict[str, Any]:
    """Postcodes, open en brandstoffen van een stationspagina van Argos."""
    postcodes: set[str] = set()
    open_ = ""
    for station in (s for blok in _json_ld(html) for s in _tankstations_in(blok)):
        adres = station.get("address") if isinstance(station.get("address"), dict) else {}
        postcodes.add(postcode_van(adres.get("postalCode", "")))
        open_ = open_ or openingstijden_uit_schema(station.get("openingHoursSpecification"))
    producten = [_tekst(x) for x in re.findall(
        r'class="product-title"[^>]*>\s*<a[^>]*href="[^"]*/brandstoffen/[^"]*"[^>]*>([\s\S]*?)</a>', html)]
    return {"postcodes": postcodes - {""}, "open": open_, "brandstoffen": letters(producten)}


LEZERS = {"tinq": lees_tinq, "argos": lees_argos}


def stations_uit(data: dict[str, Any]) -> list[dict[str, str]]:
    """De rijen van het bestand met de stations, als woordenboeken op de namen in `velden`."""
    velden = list(data.get("velden") or [])
    return [{v: str(r[i]) if i < len(r) and r[i] is not None else "" for i, v in enumerate(velden)}
            for r in data.get("stations") or []]


class NietToegestaan(Exception):
    """Een omleiding naar een andere host: niet gelezen."""


class MerkSites:
    """Wat er van de sites van merken gelezen is, in de opslag, en de grenzen."""

    def __init__(self, hass: HomeAssistant, bestand: Path) -> None:
        self._hass = hass
        self._bestand = bestand
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self._data: dict[str, Any] | None = None
        self._stations: list[dict[str, str]] | None = None
        self._sloten: dict[str, asyncio.Lock] = {}
        self._gehaald: list[datetime] = []
        self._niet_voor: dict[str, datetime] = {}

    async def _laad(self) -> None:
        if self._data is None:
            rauw = await self._store.async_load()
            self._data = rauw if isinstance(rauw, dict) else {}
            self._data.setdefault("stations", {})
        if self._stations is None:
            tekst = await self._hass.async_add_executor_job(self._bestand.read_text, "utf-8")
            self._stations = stations_uit(json.loads(tekst))

    async def async_station(self, nummer: int) -> dict[str, Any]:
        await self._laad()
        if not 0 <= nummer < len(self._stations):
            return {"gevonden": False, "reden": "onbekend"}
        station = self._stations[nummer]
        merk = merk_van(station.get("merk", ""), station.get("naam", ""))
        if merk is None:
            return {"gevonden": False, "reden": "merk"}
        sleutel = f"{station.get('breedte')},{station.get('lengte')}"
        slot = self._sloten.setdefault(sleutel, asyncio.Lock())
        async with slot:
            nu = dt_util.now()
            bewaard = self._data["stations"].get(sleutel)
            if isinstance(bewaard, dict) and (tijd := _tijd(bewaard.get("tijd"))):
                geldig = GEVONDEN_GELDIG if bewaard.get("gevonden") else NIET_GEVONDEN_GELDIG
                if nu - tijd < geldig:
                    return bewaard
            if (wacht := self._niet_voor.get(sleutel)) and nu < wacht:
                return {"gevonden": False, "reden": "fout"}
            self._gehaald = [t for t in self._gehaald if nu - t < timedelta(hours=1)]
            if len(self._gehaald) >= MAX_PER_UUR:
                return {"gevonden": False, "reden": "later"}
            try:
                uit = await self._zoek(merk, station, nu)
            except Exception as fout:  # noqa: BLE001 - geen verbinding of een kapotte pagina: de kaart zegt "onbekend"
                _LOGGER.info("Tankstation niet aangevuld van %s: %s", MERKEN[merk]["naam"], fout)
                self._niet_voor[sleutel] = nu + NA_FOUT
                return {"gevonden": False, "reden": "fout"}
            self._data["stations"][sleutel] = uit
            await self._store.async_save(self._data)
            return uit

    async def _zoek(self, merk: str, station: dict[str, str], nu: datetime) -> dict[str, Any]:
        postcode = postcode_van(station.get("postcode", ""))
        for slug, uit_osm in kandidaten(merk, station):
            if len(self._gehaald) >= MAX_PER_UUR:
                break
            self._gehaald.append(nu)
            url = url_van(merk, slug)
            html = await self._lees(url, MERKEN[merk]["host"])
            if html is None:
                continue
            gelezen = LEZERS[merk](html)
            # De goede pagina: de postcode van het station staat erop. Zonder postcode alleen een link uit OpenStreetMap.
            if postcode and postcode not in gelezen["postcodes"]:
                continue
            if not postcode and not uit_osm:
                continue
            if not gelezen["open"] and not gelezen["brandstoffen"]:
                continue
            return {"gevonden": True, "tijd": nu.isoformat(), "bron": MERKEN[merk]["naam"], "url": url,
                    "open": gelezen["open"], "brandstoffen": gelezen["brandstoffen"]}
        return {"gevonden": False, "tijd": nu.isoformat(), "reden": "niet gevonden"}

    async def _lees(self, url: str, host: str) -> str | None:
        """De pagina, of None bij een 404. Alleen `host`, ook na een omleiding."""
        sessie = async_get_clientsession(self._hass)
        async with sessie.get(url, timeout=aiohttp.ClientTimeout(total=TIMEOUT),
                              headers={"User-Agent": "DomotiApp Lovelace (Home Assistant)"}) as antwoord:
            if antwoord.url.host != host:
                raise NietToegestaan(f"omgeleid naar {antwoord.url.host}")
            if antwoord.status == 404:
                return None
            if antwoord.status != 200:
                raise ValueError(f"HTTP {antwoord.status}")
            delen: list[bytes] = []
            totaal = 0
            async for stuk in antwoord.content.iter_chunked(64 * 1024):
                totaal += len(stuk)
                if totaal > MAX_BYTES:
                    raise ValueError("de pagina is groter dan 2 MB")
                delen.append(stuk)
        return b"".join(delen).decode("utf-8", errors="replace")


def _tijd(waarde: Any) -> datetime | None:
    try:
        return datetime.fromisoformat(str(waarde)) if waarde else None
    except ValueError:
        return None


@callback
def async_zet_op(hass: HomeAssistant, map_integratie: Path) -> None:
    data = hass.data.setdefault(DOMAIN, {})
    data.setdefault(DATA_MERK, MerkSites(hass, map_integratie / GEGEVENS_MAP / STATIONS_BESTAND))
    if data.get(DATA_WS):
        return
    websocket_api.async_register_command(hass, ws_station)
    data[DATA_WS] = True


# Geen `id` op het bericht zelf (valkuil 41): het station heet `station`, het nummer in het bestand met de stations.
@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/brandstof/station", vol.Required("station"): vol.All(int, vol.Range(min=0))}
)
@websocket_api.async_response
async def ws_station(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Iedere ingelogde gebruiker: openbare gegevens van één station, van een vaste host."""
    merk: MerkSites = hass.data[DOMAIN][DATA_MERK]
    connection.send_result(msg["id"], await merk.async_station(msg["station"]))
