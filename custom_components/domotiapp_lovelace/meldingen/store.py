"""Wat de meldingen onthouden: wie er aan staat, en wat er al gebeurd is.

De INSTELLINGEN staan hier niet; die staan in de dashboards (zie `kaarten.py`).
Hier staat alleen wat de kaart niet kan bewaren:

| sleutel | wat |
|---|---|
| `aan` | per melding, per persoon: krijgt hij hem? Standaard ja |
| `buiten` | per melding: voor welke ophaaldag iemand "Staat buiten" tikte, en wie |
| `verstuurd` | per melding, per moment: op welke dag hij al is uitgegaan |
| `verstuurd_per` | per melding, per moment, per persoon: hetzelfde, sinds 0.146.0 ieder een eigen tijd kiest |
| `leidend` | per melding: van welk dashboard de instellingen gelden |
| `keuzes` | per melding, per persoon: wat hij ervan wil (sinds 0.86.0, de robotstofzuiger; sinds 0.87.0 ook afval; sinds 0.109.0 de camera; sinds 0.145.0 de tijden van de garagedeur) |
| `gezien` | per afvalmelding: elke bak die de sensor ooit noemde (sinds 0.87.0), om uit te kunnen kiezen |
| `garage` | per garagemelding (sinds 0.139.0): sinds wanneer de deur open staat, de laatste melding (sinds 0.145.0 ook per persoon, `per`), negeren tot wanneer en door wie, en een Sluiten die nog nagekeken wordt. Zie garage.py |
| `auto` | per berichtensensor (sinds 0.141.0): de berichten die al gemeld zijn of er al stonden toen hij voor het eerst gelezen werd. Zie auto.py |
| `auto_laden` | per berichtensensor (sinds 0.142.0): laadt hij, sinds wanneer gestopt, sinds wanneer de accu laag is, en of dat al gemeld is. Zie auto.py |

`keuzes` is er omdat de eigenaar op 25 oktober 2026 vroeg: *"ik wil dat de
gebruiker ook zelf kan kiezen welke meldingen hij van de stofzuiger wilt
ontvangen. (...) Het moet zo instelbaar mogelijk zijn voor de gebruiker."*
Per persoon een lijst `gebeurtenissen` en een lijst `robots`. Ontbreekt een
lijst, dan wil hij alles; een lege lijst is niets.

`verstuurd` is er zodat een herstart om 19:30:10 geen tweede melding oplevert.

`leidend` is er voor dezelfde kaart op twee dashboards met andere tijden: dan
gaat het dashboard voor waar hij het LAATST is aangepast. Dat moet een herstart
overleven, want de kaart zelf zegt niet wanneer hij is opgeslagen. Zie
`voeg_samen` in kaarten.py.
"""

from __future__ import annotations

import logging
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

from .const import STORAGE_KEY, STORAGE_VERSION

_LOGGER = logging.getLogger(__name__)

# Een toggle schrijft binnen een seconde weg: wie hem omzet en meteen de app
# sluit, hoort hem bij terugkomst nog zo te zien staan.
OPSLAAN_NA = 1


class MeldingOpslag:
    """De staat van alle meldingen, in één bestand."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self._data: dict[str, Any] = {"aan": {}, "buiten": {}, "verstuurd": {}, "leidend": {}, "keuzes": {}, "gezien": {}, "garage": {}, "auto": {}, "auto_laden": {}, "verstuurd_per": {}}

    async def async_load(self) -> None:
        rauw = await self._store.async_load()
        if not isinstance(rauw, dict):
            return
        for sleutel in ("aan", "buiten", "verstuurd"):
            waarde = rauw.get(sleutel)
            if isinstance(waarde, dict):
                self._data[sleutel] = waarde
            else:
                _LOGGER.warning("Meldingenopslag: %r ontbreekt of is geen object; leeg begonnen", sleutel)
        # Sinds 0.55.0. Een opslag van daarvoor heeft hem niet, en dat is geen fout.
        if isinstance(rauw.get("leidend"), dict):
            self._data["leidend"] = rauw["leidend"]
        # Sinds 0.86.0, idem.
        if isinstance(rauw.get("keuzes"), dict):
            self._data["keuzes"] = rauw["keuzes"]
        if isinstance(rauw.get("gezien"), dict):
            self._data["gezien"] = rauw["gezien"]
        # Sinds 0.139.0, idem.
        if isinstance(rauw.get("garage"), dict):
            self._data["garage"] = rauw["garage"]
        # Sinds 0.141.0, idem.
        if isinstance(rauw.get("auto"), dict):
            self._data["auto"] = rauw["auto"]
        # Sinds 0.142.0, idem.
        if isinstance(rauw.get("auto_laden"), dict):
            self._data["auto_laden"] = rauw["auto_laden"]
        # Sinds 0.146.0, idem.
        if isinstance(rauw.get("verstuurd_per"), dict):
            self._data["verstuurd_per"] = rauw["verstuurd_per"]

    @callback
    def _bewaar(self) -> None:
        self._store.async_delay_save(lambda: self._data, OPSLAAN_NA)

    # ---------------------------------------------------------------- aan/uit

    @callback
    def aan(self, melding: str, persoon: str) -> bool:
        """Krijgt deze persoon deze melding? Wie nog nooit is omgezet: ja."""
        return bool(self._data["aan"].get(melding, {}).get(persoon, True))

    @callback
    def aan_gezet(self, melding: str, persoon: str) -> bool | None:
        """Wat deze persoon zelf koos, of None als hij nooit iets omzette.

        Voor de camera (sinds 0.109.0), waar de standaard niet "ja" is maar
        volgt uit de camerakaart; zie camera.py.
        """
        waarde = self._data["aan"].get(melding, {}).get(persoon)
        return None if waarde is None else bool(waarde)

    @callback
    def alle_aan(self, melding: str) -> dict[str, bool]:
        return dict(self._data["aan"].get(melding, {}))

    @callback
    def zet_aan(self, melding: str, persoon: str, aan: bool) -> None:
        self._data["aan"].setdefault(melding, {})[persoon] = bool(aan)
        self._bewaar()

    # ----------------------------------------------------------------- buiten

    @callback
    def buiten(self, melding: str) -> dict[str, Any] | None:
        waarde = self._data["buiten"].get(melding)
        return dict(waarde) if isinstance(waarde, dict) else None

    @callback
    def zet_buiten(self, melding: str, datum: str, door: str | None, om: str) -> None:
        self._data["buiten"][melding] = {"datum": datum, "door": door, "om": om}
        self._bewaar()

    # -------------------------------------------------------------- verstuurd

    @callback
    def verstuurd(self, melding: str, moment: str) -> str | None:
        return self._data["verstuurd"].get(melding, {}).get(moment)

    @callback
    def zet_verstuurd(self, melding: str, moment: str, datum: str) -> None:
        self._data["verstuurd"].setdefault(melding, {})[moment] = datum
        self._bewaar()

    @callback
    def verstuurd_voor(self, melding: str, moment: str, persoon: str) -> str | None:
        """Op welke dag deze persoon de melding van dit moment al kreeg (sinds 0.146.0).

        Staat er voor dit moment nog niets per persoon (een opslag van daarvoor), dan geldt wat het huis kreeg: zo levert
        de uitgave op de avond zelf geen tweede melding op voor wie daarna een latere tijd kiest.
        """
        per = self._data["verstuurd_per"].get(melding, {}).get(moment)
        if not isinstance(per, dict):
            return self.verstuurd(melding, moment)
        return per.get(persoon)

    @callback
    def alle_verstuurd_per(self, melding: str) -> dict[str, dict[str, str]]:
        return {m: dict(v) for m, v in self._data["verstuurd_per"].get(melding, {}).items() if isinstance(v, dict)}

    @callback
    def zet_verstuurd_voor(self, melding: str, moment: str, personen: list[str], datum: str) -> None:
        per = self._data["verstuurd_per"].setdefault(melding, {}).setdefault(moment, {})
        for persoon in personen:
            per[persoon] = datum
        self._bewaar()

    # ---------------------------------------------------------------- leidend

    @callback
    def alle_leidend(self) -> dict[str, str]:
        """Per melding het dashboard waarvan de instellingen gelden."""
        return dict(self._data["leidend"])

    @callback
    def zet_leidend(self, melding: str, dashboard: str) -> None:
        if self._data["leidend"].get(melding) == dashboard:
            return
        self._data["leidend"][melding] = dashboard
        self._bewaar()

    # ----------------------------------------------------------------- keuzes

    @callback
    def keuze(self, melding: str, persoon: str) -> dict[str, list[str]]:
        """Wat deze persoon van deze melding wil. Een ontbrekende lijst: alles."""
        waarde = self._data["keuzes"].get(melding, {}).get(persoon)
        if not isinstance(waarde, dict):
            return {}
        return {k: list(v) for k, v in waarde.items() if isinstance(v, list)}

    @callback
    def alle_keuzes(self, melding: str) -> dict[str, dict[str, list[str]]]:
        return {p: self.keuze(melding, p) for p in self._data["keuzes"].get(melding, {})}

    @callback
    def zet_keuze(self, melding: str, persoon: str, soort: str, waarden: list[str] | None) -> None:
        """Eén lijst (`gebeurtenissen` of `robots`); None haalt hem weg: dan alles."""
        per = self._data["keuzes"].setdefault(melding, {}).setdefault(persoon, {})
        if waarden is None:
            per.pop(soort, None)
        else:
            per[soort] = [str(w) for w in dict.fromkeys(waarden)]
        self._bewaar()

    # ----------------------------------------------------------------- gezien

    @callback
    def gezien(self, melding: str) -> list[str]:
        """Elke bak die de sensor van deze melding ooit noemde, in volgorde van eerst gezien."""
        waarde = self._data["gezien"].get(melding)
        return [str(x) for x in waarde] if isinstance(waarde, list) else []

    @callback
    def voeg_gezien(self, melding: str, namen: list[str]) -> bool:
        """Onthoud nieuwe bakken. True als er een bij kwam."""
        lijst = self._data["gezien"].setdefault(melding, [])
        nieuw = [n for n in namen if n not in lijst]
        if not nieuw:
            return False
        lijst.extend(nieuw)
        self._bewaar()
        return True

    # ----------------------------------------------------------------- garage

    @callback
    def garage(self, melding: str) -> dict[str, Any]:
        """De stand van deze garagemelding; leeg als de deur dicht is en er niets loopt."""
        waarde = self._data["garage"].get(melding)
        return dict(waarde) if isinstance(waarde, dict) else {}

    @callback
    def zet_garage(self, melding: str, **velden: Any) -> None:
        """Velden bijwerken; None haalt een veld weg. Meteen weggeschreven (binnen een seconde)."""
        stand = self._data["garage"].setdefault(melding, {})
        for k, v in velden.items():
            if v is None:
                stand.pop(k, None)
            else:
                stand[k] = v
        self._bewaar()

    # ------------------------------------------------------------------- auto

    @callback
    def auto_gezien(self, sensor: str) -> list[str] | None:
        """De berichten van deze sensor die al gemeld zijn (of er al stonden). None: nog nooit gelezen."""
        waarde = self._data["auto"].get(sensor)
        return list(waarde) if isinstance(waarde, list) else None

    @callback
    def zet_auto_gezien(self, sensor: str, sleutels: list[str], hoogstens: int) -> None:
        """Meteen weggeschreven (binnen een seconde): na een herstart hoort een bericht niet opnieuw te komen."""
        self._data["auto"][sensor] = list(dict.fromkeys(sleutels))[-hoogstens:]
        self._bewaar()

    @callback
    def auto_laden(self, sensor: str) -> dict[str, Any]:
        """De laad- en accustand van deze auto; leeg als er niets loopt."""
        waarde = self._data["auto_laden"].get(sensor)
        return dict(waarde) if isinstance(waarde, dict) else {}

    @callback
    def zet_auto_laden(self, sensor: str, **velden: Any) -> bool:
        """Velden bijwerken; None haalt een veld weg. Alleen wegschrijven als er iets verandert; zegt of dat zo was."""
        stand = self._data["auto_laden"].setdefault(sensor, {})
        oud = dict(stand)
        for k, v in velden.items():
            if v is None:
                stand.pop(k, None)
            else:
                stand[k] = v
        if stand == oud:
            return False
        self._bewaar()
        return True
