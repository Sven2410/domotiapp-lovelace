"""Home Assistant Cast weer aan de praat na wegvegen (0.155.0): de dienst `domotiapp_lovelace.cast_herstel`.

DE FOUT, IN DE CAST-INTEGRATIE VAN HOME ASSISTANT ZELF

Gemeten door de beheersessie op een Nest Hub, 11 december 2026. Na wegvegen (of `media_player.turn_off`) staat de app
"Home Assistant Lovelace" er nog, of komt hij terug, maar zonder de namespace `urn:x-cast:com.nabucasa.hast`. Elke
`cast.show_lovelace_view` faalt daarna met `UnsupportedNamespace`, tot Home Assistant herstart. De oorzaak zit in pychromecast
(`controllers/homeassistant.py`):

- `HomeAssistantController.hass_connected` leest `status`, en die blijft op de oude stand `connected: true` staan. Dan stuurt
  `_send_connected_message` meteen met `send_message_nocheck`. Die kijkt niet of de namespace er is, en start de app dus nooit
  opnieuw.
- `channel_disconnected`, die de status zou wissen, komt niet als alleen de pagina wegvalt en de app blijft.
- Een `receiver_status` zonder verbinding (`{connected: false, showDemo: false}`) loopt vast op `data["hassUrl"]`. De oude
  status blijft dus staan.

WAT DEZE DIENST DOET

Hij laat de Cast-integratie haar controller vergeten, met haar EIGEN opruimweg: de functie `unregister` die
`media_player.py` aan de controller meegeeft. Die haalt de handler van de Chromecast af en zet `_hass_cast_controller` op
`None`; zo doet Home Assistant het zelf bij `ERR_WRONG_INSTANCE`. De volgende `cast.show_lovelace_view` maakt een verse
controller. Die is nog niet verbonden, stuurt `connect` via `send_message`, en `send_message` start de app als de namespace
ontbreekt. Aan de status of de verbinding zelf komt de dienst niet.

Het is een ingreep in een object van een andere integratie (`_hass_cast_controller` is privé). Daarom:

- **alleen op verzoek:** het is een dienst, en hij doet niets uit zichzelf;
- **alleen voor een beheerder**, en een automatisering;
- **alleen voor een entiteit van het platform `cast`;**
- **en als de vorm verandert,** omdat een nieuwere Home Assistant het attribuut niet meer heeft, dan een duidelijke fout en
  verder niets. `tests/test_cast_herstel.py` leest de bron van de Cast-integratie na en valt om als die vorm weg is.

EN ALS DE APP ZELF HET KANAAL MIST (sinds 0.160.0)

Na een herstart van Home Assistant (de uitrol, 12 december 2026) stond de app "Home Assistant Lovelace" (A078F6B0) op de Hub,
maar meldde de Hub alleen `debugoverlay`, `cac` en `media`, zonder `urn:x-cast:com.nabucasa.hast`. Dan helpt een verse
controller niet: `launch_app` start de app alleen als er een ANDERE draait (`_send_launch_message`: "Not launching app -
already running"), en daarna faalt `send_message_nocheck` net zo. Daarom start de dienst in dat geval de app zelf opnieuw:
`Chromecast.start_app(A078F6B0, force_launch=True)`. Dat deed op de Hub niets: hij antwoordt binnen 5 ms met dezelfde
sessie (12 december, 09:15). Sinds 0.163.0 is die LAUNCH eruit; zie hieronder. Met opzet nooit een STOP (`quit_app`, de weg
van `media_player.turn_off`): na een turn_off liep `show_lovelace_view` op de Hub vast tot een herstart van Home Assistant
(de beheersessie, 11 december 2026). In `details` staan de app en de namespaces vóór en na.

DE PAGINA LATEN STOPPEN (sinds 0.163.0)

De oorzaak, gemeten door de beheersessie op 12 december om 09:35 tot 09:42 met pychromecast op debug: een verse sessie
meldde `urn:x-cast:com.nabucasa.hast` gewoon. Daarna herstartte Home Assistant (pychromecast stuurt dan CLOSE), en na de
herstart meldde de Hub voor DEZELFDE sessie alleen nog `debugoverlay`, `cac` en `media`. De pagina leefde door. Een LAUNCH
(0.160.0) negeert de Hub zolang de app draait, en op hast antwoordt de pagina niet meer (0.161.0). Alleen een verse start
helpt, en die komt pas als de app stopt. Stoppen zonder `turn_off` (zie hierboven) kan alleen de pagina zelf.

Daarom vraagt de dienst in dat geval de pagina om te stoppen. Elke pagina in een ontvanger van Cast met deze bundel luistert
op `domotiapp_lovelace/cast_volg` (tikproef.py, cast.js). De dienst stuurt de sessie van de app mee, en alleen de pagina
van die sessie stopt (`CastReceiverContext.stop()`, en eerst `stand: gestopt`). Daarna wacht de dienst tot 10 seconden tot
de Hub een andere app of geen app meldt. Een `cast.show_lovelace_view` daarna start de app vers, met het kanaal.

Met opzet niet bij ELKE herstart van Home Assistant uit de pagina zelf (het voorstel van de beheersessie): zonder een
automatisering die het dashboard terugzet, staat het dan na elke update niet meer op het scherm. Zo gebeurt het alleen op
verzoek van wie daarna ook toont.

EN DAARNA ZELF STARTEN (sinds 0.165.0)

Na "pagina gestopt" liep de show van Home Assistant op de Hub vast (12 december, 10:59): de nieuwe controller van de
Cast-integratie start de app via `launch_app` met een callback naar `send_message_nocheck`, en toen het antwoord op de
LAUNCH binnenkwam was zijn `_message_func` al None (TypeError in de thread van pychromecast, daarna elke 30 s
"_connect_hass failed"). Daarom start de dienst de app na het stoppen zelf (`start_app`, zonder controller ertussen) en
wacht hij tot de Hub hast meldt. De show daarna vindt de app met het kanaal, en stuurt `connect` rechtstreeks, zonder
launch. In de uitslag: "app gestart" of "app gestart, zonder kanaal".

RECHTSTREEKS (sinds 0.161.0)

Die nieuwe start deed op de Hub niets: de Hub antwoordt binnen 5 ms met dezelfde sessie (de beheersessie, 12 december,
09:15). De ruwe RECEIVER_STATUS liet één app zien, A078F6B0, met `debugoverlay`, `cac` en `media` en zonder hast, terwijl
de pagina het dashboard gewoon toonde. pychromecast weigert dan elk bericht op hast (`send_app_message`). Of de PAGINA nog
luistert, weet niemand. Daarom kan de dienst het ook rechtstreeks proberen:

- `proef_kanaal: true` stuurt `get_status` op hast naar de transportId van de app, buiten de controle van pychromecast om,
  en zegt in `details.<entiteit>.kanaal` of de pagina antwoordt, en wat (verbonden, dashboard, view, fout);
- met `dashboard_path` (en `view_path`) stuurt hij daarna `show_lovelace_view`, alleen als de pagina zegt dat hij verbonden
  is. Zonder `hassUrl` en `hassUUID`: de ontvanger (`hc-main.ts`) toetst die alleen als ze er zijn. Er gaat dus nooit
  een token mee, en een pagina zonder verbinding krijgt geen `connect`.

Een tijdelijke luisteraar op hast vangt het antwoord op, en gaat er daarna weer af.

```yaml
- action: domotiapp_lovelace.cast_herstel
  target:
    entity_id: media_player.slaapkamer_hub
- action: cast.show_lovelace_view
  data:
    entity_id: media_player.slaapkamer_hub
    dashboard_path: dashboard-slaapkamer
    view_path: slaapkamer
```
"""

from __future__ import annotations

import asyncio
import logging
import threading

import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.service import async_register_admin_service

from . import tikproef
from .const import DOMAIN
from .taal import t

_LOGGER = logging.getLogger(__name__)

DIENST = "cast_herstel"
# Sinds 0.170.0: de app van Home Assistant op een Cast-scherm stoppen en NIETS starten; het scherm valt terug op zijn eigen
# scherm (bij een Nest Hub de klok van Google). De eigenaar, 16 december 2026: 's nachts met het licht uit het scherm
# teruggeven aan Google, want met een Cast-app erop blijft de achtergrondverlichting aan, ook met een zwarte screensaver.
# Met opzet niet `media_player.turn_off`: dat liet Cast op 11 december vastlopen. De pagina stopt zichzelf, zoals bij
# herstel (`stand: gestopt`, `reden: nacht`), en de controller wordt vergeten, zodat een latere show vers begint.
DIENST_STOP = "cast_stop"
SCHEMA_STOP = vol.Schema({vol.Required("entity_id"): cv.entity_ids}, extra=vol.ALLOW_EXTRA)
SCHEMA = vol.Schema(
    {
        vol.Required("entity_id"): cv.entity_ids,
        vol.Optional("proef_kanaal", default=False): cv.boolean,
        vol.Optional("dashboard_path"): vol.All(cv.string, vol.Length(max=200)),
        vol.Optional("view_path"): vol.All(cv.string, vol.Length(max=200)),
    },
    extra=vol.ALLOW_EXTRA,
)
# Hoe lang we wachten tot de app weg is nadat we de pagina vroegen te stoppen.
WACHT_STOP = 10.0
# Hoe lang we na het zelf starten wachten tot de Hub het kanaal meldt.
WACHT_KANAAL = 15.0
# Hoe lang we op een antwoord van de pagina wachten. Een show laadt eerst het dashboard; dat duurt langer.
WACHT_STATUS = 3.0
WACHT_TONEN = 10.0
# Wat we uit een bericht van de pagina teruggeven. Met opzet niet hassUrl en hassUUID.
VELDEN = ("type", "connected", "showDemo", "urlPath", "lovelacePath", "error_code", "error_message")

_GEEN = object()
# De EntityComponent van media_player staat onder deze sleutel (DATA_COMPONENT is een HassKey("media_player")). Zonder
# import, zodat deze integratie niet van media_player afhangt.
COMPONENT = "media_player"
# Uit pychromecast (`config.APP_HOMEASSISTANT_LOVELACE`, `controllers/homeassistant.APP_NAMESPACE`). Hier overgeschreven,
# zodat deze integratie pychromecast niet hoeft te importeren; tests/test_cast_herstel.py vergelijkt ze.
APP_LOVELACE = "A078F6B0"
HAST = "urn:x-cast:com.nabucasa.hast"


def _kort(data: dict) -> dict:
    return {k: data[k] for k in VELDEN if k in data}


def _rechtstreeks(chromecast, dashboard: str | None, view: str | None, wacht: float, wacht_tonen: float) -> dict:
    """Op hast naar de app, buiten pychromecast om. Draait in de executor: het wacht op de thread van de socket."""
    from pychromecast.controllers import BaseController  # noqa: PLC0415 - alleen als Cast er is

    socket = getattr(chromecast, "socket_client", None)
    doel = getattr(socket, "destination_id", None)
    if socket is None or not doel:
        return {"kanaal": "geen app"}

    berichten: list[dict] = []
    binnen = threading.Event()

    class Luisteraar(BaseController):
        def __init__(self) -> None:
            super().__init__(HAST)

        def receive_message(self, _message, data: dict) -> bool:
            berichten.append(data)
            binnen.set()
            return True

    luisteraar = Luisteraar()
    chromecast.register_handler(luisteraar)
    try:
        socket.send_message(doel, HAST, {"type": "get_status"}, no_add_request_id=True)
        if not binnen.wait(wacht):
            return {"kanaal": "geen antwoord"}
        status = next((b for b in berichten if b.get("type") == "receiver_status"), berichten[0])
        uit: dict = {"kanaal": "antwoordt", "pagina": _kort(status)}
        if not dashboard:
            return uit
        if not status.get("connected"):
            uit["tonen"] = "niet gedaan: de pagina is niet verbonden"
            return uit
        berichten.clear()
        binnen.clear()
        bericht = {"type": "show_lovelace_view", "urlPath": dashboard, "viewPath": view}
        socket.send_message(doel, HAST, bericht, no_add_request_id=True)
        binnen.wait(wacht_tonen)
        uit["tonen"] = "verstuurd"
        uit["daarna"] = [_kort(b) for b in berichten[:4]]
        return uit
    finally:
        chromecast.unregister_handler(luisteraar)


async def _start_vers(hass: HomeAssistant, chromecast, entity_id: str) -> str:
    """Start de app van Home Assistant zelf en wacht tot de Hub het kanaal meldt. Zie de kop, sinds 0.165.0."""
    try:
        await hass.async_add_executor_job(chromecast.start_app, APP_LOVELACE)
    except Exception as fout:  # noqa: BLE001 - een Hub die niet antwoordt is een uitslag, geen crash
        _LOGGER.warning("Cast-app op %s starten mislukt: %s", entity_id, fout)
        return f"starten mislukt: {fout.__class__.__name__}"
    stap = 0.25
    for _ in range(int(WACHT_KANAAL / stap)):
        socket = getattr(chromecast, "socket_client", None)
        if getattr(chromecast, "app_id", None) == APP_LOVELACE and HAST in (getattr(socket, "app_namespaces", None) or []):
            return "app gestart"
        await asyncio.sleep(stap)
    return "app gestart, zonder kanaal"


async def _wacht_tot_weg(chromecast, sessie: str) -> bool:
    """Wacht tot de Hub een andere sessie of geen app meldt, hooguit WACHT_STOP seconden."""
    stap = 0.25
    for _ in range(int(WACHT_STOP / stap)):
        if getattr(chromecast, "app_id", None) != APP_LOVELACE or getattr(getattr(chromecast, "socket_client", None), "session_id", None) != sessie:
            return True
        await asyncio.sleep(stap)
    return False


def _stand(chromecast) -> dict:
    """De app die draait en de namespaces die de Hub voor die app meldt, zoals pychromecast ze kent."""
    socket = getattr(chromecast, "socket_client", None)
    return {
        "app": getattr(chromecast, "app_id", None),
        "namespaces": sorted(getattr(socket, "app_namespaces", None) or []),
    }


@callback
def async_registreer(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, DIENST):
        return

    def cast_van(entity_id: str):
        component = hass.data.get(COMPONENT)
        entiteit = component.get_entity(entity_id) if component else None
        if entiteit is None or getattr(getattr(entiteit, "platform", None), "platform_name", None) != "cast":
            raise ServiceValidationError(t(hass, "{entiteit} is geen Cast-apparaat", entiteit=entity_id))
        controller = getattr(entiteit, "_hass_cast_controller", _GEEN)
        if controller is _GEEN or (controller is not None and not callable(getattr(controller, "unregister", None))):
            raise ServiceValidationError(
                t(hass, "Deze versie van de Cast-integratie kent dit niet; niets gedaan bij {entiteit}", entiteit=entity_id)
            )
        return controller, getattr(entiteit, "_chromecast", None)

    async def stop(call: ServiceCall) -> ServiceResponse:
        uitslag: dict[str, str] = {}
        for entity_id in call.data["entity_id"]:
            controller, chromecast = cast_van(entity_id)
            sessie = getattr(getattr(chromecast, "socket_client", None), "session_id", None)
            if chromecast is None or getattr(chromecast, "app_id", None) != APP_LOVELACE or not sessie:
                uitslag[entity_id] = "niets te doen: de app van Home Assistant draait niet"
                continue
            gedaan = []
            if not tikproef.vraag_stop(hass, sessie, "nacht"):
                gedaan.append("geen pagina om te stoppen")
            elif await _wacht_tot_weg(chromecast, sessie):
                _LOGGER.info("Cast op %s: de pagina van sessie %s stopte op verzoek (nacht)", entity_id, sessie)
                gedaan.append("pagina gestopt")
            else:
                gedaan.append("pagina stopte niet")
            if controller is not None:
                await hass.async_add_executor_job(controller.unregister)
                gedaan.append("controller vergeten")
            uitslag[entity_id] = ", ".join(gedaan)
        return {"uitslag": uitslag}

    async def herstel(call: ServiceCall) -> ServiceResponse:
        uitslag: dict[str, str] = {}
        details: dict[str, dict] = {}
        for entity_id in call.data["entity_id"]:
            controller, chromecast = cast_van(entity_id)
            voor = _stand(chromecast)
            # De app van Home Assistant draait, maar zonder zijn kanaal: dan moet hij opnieuw starten. Zie de kop.
            opnieuw = chromecast is not None and voor["app"] == APP_LOVELACE and HAST not in voor["namespaces"]

            gedaan = []
            if controller is not None:
                # De opruimweg van media_player.py zelf; die praat met de Chromecast, dus niet in de event loop.
                await hass.async_add_executor_job(controller.unregister)
                _LOGGER.info("Cast-controller van %s vergeten; de volgende show_lovelace_view begint vers", entity_id)
                gedaan.append("hersteld")
            if opnieuw:
                sessie = getattr(getattr(chromecast, "socket_client", None), "session_id", None)
                gevraagd = tikproef.vraag_stop(hass, sessie) if sessie else 0
                if not gevraagd:
                    gedaan.append("geen pagina om te stoppen")
                elif await _wacht_tot_weg(chromecast, sessie):
                    _LOGGER.info("Cast op %s: de pagina van sessie %s stopte; de app gaat vers starten", entity_id, sessie)
                    gedaan.append("pagina gestopt")
                    gedaan.append(await _start_vers(hass, chromecast, entity_id))
                else:
                    gedaan.append("pagina stopte niet")
            details[entity_id] = {"voor": voor, "na": _stand(chromecast)}
            if chromecast is not None and (call.data.get("proef_kanaal") or call.data.get("dashboard_path")):
                try:
                    kanaal = await hass.async_add_executor_job(
                        _rechtstreeks,
                        chromecast,
                        call.data.get("dashboard_path"),
                        call.data.get("view_path"),
                        WACHT_STATUS,
                        WACHT_TONEN,
                    )
                except Exception as fout:  # noqa: BLE001
                    _LOGGER.warning("Cast rechtstreeks op %s mislukt: %s", entity_id, fout)
                    kanaal = {"kanaal": f"mislukt: {fout.__class__.__name__}"}
                _LOGGER.info("Cast rechtstreeks op %s: %s", entity_id, kanaal)
                details[entity_id]["kanaal"] = kanaal
                if kanaal.get("tonen") == "verstuurd":
                    gedaan.append("rechtstreeks getoond")
            uitslag[entity_id] = ", ".join(gedaan) or "niets te doen"
        return {"uitslag": uitslag, "details": details}

    async_register_admin_service(
        hass, DOMAIN, DIENST, herstel, schema=SCHEMA, supports_response=SupportsResponse.OPTIONAL
    )
    async_register_admin_service(
        hass, DOMAIN, DIENST_STOP, stop, schema=SCHEMA_STOP, supports_response=SupportsResponse.OPTIONAL
    )
