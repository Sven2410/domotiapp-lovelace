r"""Het startbestand: de kaarten komen terug na een herstart (sinds 0.171.0).

## Wat er misging

De eigenaar, 29 december 2026: *"veel klanten hebben na dat HA gerestart wordt na update en vooral op een ipad aan de
muur die 24/7 aanstaat dat die kaarten dan allemaal rood zijn. Klanten moeten dan de HA app helemaal afsluiten en dan
opstarten en dan zie je alles weer"*.

Nagespeeld in de testinstance (`docs/kaarten-na-een-herstart/RAPPORT.md`). Home Assistant geeft tijdens zijn opstart
al pagina's uit voordat deze integratie opgezet is. In dat venster:

- staat de lader nog niet in `index.html` (`add_extra_js_url` draait pas in onze setup);
- geven de lader (`/api/domotiapp_lovelace/loader.js`) en de bundel (`/domotiapp_lovelace/...`) een 404;
- laadt de frontend de Lovelace-resources één keer per pagina (een vlag in `ha-panel-lovelace`), en niet opnieuw;
- onthoudt de browser een module die mislukte: dezelfde URL wordt in die pagina nooit meer opgehaald, ook niet met
  `import()` (gemeten in Chromium).

Een tablet die de bundel niet in zijn cache heeft en in dat venster laadt, houdt dus "Configuratiefout" op elke kaart
tot iemand de pagina herlaadt. Op een tablet in kioskmodus kan niemand dat.

## Wat dit doet

`/local/` (de map `www` van de installatie) zet de frontend zelf open, in zijn eigen setup, ruim vóór de onze. Daar
schrijft deze integratie een klein bestand met een VASTE inhoud, en dat bestand is een tweede Lovelace-resource naast
die van de bundel (SPEC 16.5 blijft zoals hij is). Het laadt de lader, en probeert dat opnieuw zolang die er nog niet
is, elke keer onder een andere URL (`?poging=`). Zodra de lader er is, laadt die de bundel; mislukt dat, dan probeert
de lader het opnieuw met `&herkansing=` (`loader.py`). Home Assistant tekent een kaart die hij niet kende opnieuw
zodra het element bestaat (`customElements.whenDefined` en dan `ll-rebuild`, in de frontend van 2026.8), dus de rode
kaarten worden vanzelf weer gewone kaarten.

Op een gewone pagina kost het één klein verzoek: de lader is dan al geladen door `index.html`, en `import()` van
dezelfde URL geeft dezelfde module terug, zonder hem nog eens uit te voeren.

## Drie dingen om te weten

1. **`/local/` bestaat alleen als de map `www` er was toen de frontend opstartte.** Is hij er niet, dan maakt deze
   integratie hem, maar de resource komt pas bij de volgende start (`local_actief`). Een resource die een 404 geeft
   zou anders op elke pagina een fout in de console zijn.
2. **De frontend zet `/local/` op een cache van een maand.** De inhoud staat daarom vast, met `START_VERSIE` in de
   URL. Verandert `START_JS`, dan gaat die versie omhoog; `tests/test_start.py` valt anders om.
3. **Het bestand is van de integratie.** Het wordt bij elke start teruggezet als het afwijkt, en bij het verwijderen
   van de integratie weggehaald, met de map als die leeg is.
"""

from __future__ import annotations

import hashlib
import logging
from pathlib import Path

from homeassistant.core import HomeAssistant

from .const import DOMAIN, LOADER_URL_PATH

_LOGGER = logging.getLogger(__name__)

START_VERSIE = 1
START_BESTAND = "start.js"
START_PAD = f"/local/{DOMAIN}/{START_BESTAND}"
START_URL = f"{START_PAD}?v={START_VERSIE}"

# Na een minuut elke halve minuut, en na een uur niet meer: dan is er iets anders aan de hand dan een opstart.
START_JS = f"""// DomotiApp Lovelace. De integratie schrijft dit bestand bij elke start; wijzigen heeft geen zin.
// Laadt de lader, en probeert dat opnieuw zolang Home Assistant nog opstart. Zie start.py in de integratie.
(() => {{
  const g = globalThis;
  if (g.__domotiappStart) return;
  g.__domotiappStart = 1;
  const lader = "{LOADER_URL_PATH}";
  let poging = 0;
  const probeer = () =>
    import(poging ? lader + "?poging=" + poging : lader).catch(() => {{
      poging += 1;
      if (poging <= 150) setTimeout(probeer, Math.min(30000, 1000 * poging));
    }});
  probeer();
}})();
"""

# De inhoud waar START_VERSIE bij hoort. Wie START_JS wijzigt, hoogt START_VERSIE op en zet hier de nieuwe hash.
START_HASH = "03fb793f06bd"


def start_hash() -> str:
    """De sha256 van de inhoud, de eerste twaalf tekens."""
    return hashlib.sha256(START_JS.encode()).hexdigest()[:12]


def www_map(hass: HomeAssistant) -> Path:
    """De map `www` van de installatie: wat de frontend als `/local/` uitgeeft."""
    return Path(hass.config.path("www"))


def _schrijf(www: Path) -> None:
    """Zet het bestand neer, alleen als het afwijkt. Blokkerend; in een executor."""
    doel = www / DOMAIN / START_BESTAND
    if doel.is_file() and doel.read_text(encoding="utf-8") == START_JS:
        return
    doel.parent.mkdir(parents=True, exist_ok=True)
    tijdelijk = doel.with_suffix(".js.nieuw")
    tijdelijk.write_text(START_JS, encoding="utf-8")
    tijdelijk.replace(doel)


def _verwijder(www: Path) -> None:
    """Haal het bestand weg, en de map als die daarna leeg is. Blokkerend."""
    doel = www / DOMAIN / START_BESTAND
    doel.unlink(missing_ok=True)
    try:
        doel.parent.rmdir()
    except OSError:
        pass


def local_actief(hass: HomeAssistant) -> bool:
    """Geeft Home Assistant `/local/` uit? Alleen dan kan het startbestand een resource zijn."""
    for bron in hass.http.app.router.resources():
        if getattr(bron, "canonical", None) == "/local":
            return True
    return False


async def async_zet_klaar(hass: HomeAssistant) -> bool:
    """Schrijf het startbestand. True als het er staat en `/local/` het uitgeeft. Gooit nooit."""
    try:
        await hass.async_add_executor_job(_schrijf, www_map(hass))
    except Exception:  # noqa: BLE001 - de kaarten laden ook zonder dit bestand
        _LOGGER.warning(
            "Kon %s niet schrijven; na een herstart kan een tablet zijn kaarten kwijt zijn tot hij herlaadt",
            www_map(hass) / DOMAIN / START_BESTAND,
            exc_info=True,
        )
        return False
    if not local_actief(hass):
        _LOGGER.info("De map www bestond niet bij het opstarten; het startbestand doet mee vanaf de volgende start")
        return False
    return True


async def async_ruim_op(hass: HomeAssistant) -> None:
    """Haal het startbestand weg (bij het verwijderen van de integratie). Gooit nooit."""
    try:
        await hass.async_add_executor_job(_verwijder, www_map(hass))
    except Exception:  # noqa: BLE001 - opruimen mag het verwijderen niet blokkeren
        _LOGGER.warning("Kon het startbestand niet weghalen", exc_info=True)
