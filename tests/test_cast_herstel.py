"""De dienst `cast_herstel`: Cast weer aan de praat na wegvegen, zonder herstart. **NIEUW GEDRAG** (0.155.0).

`cast_herstel.py` bestond niet vóór deze ronde; op de code van ervoor faalt dit bestand bij het importeren.

Drie lagen:
- de fout zelf en de uitweg, met de ECHTE `HomeAssistantController` van pychromecast en een nagemaakte verbinding;
- de dienst, met een nagemaakte Cast-entiteit;
- een REGRESSIEWACHT op de bron van de Cast-integratie: valt de opruimweg daar weg, dan valt deze test om.
"""

from __future__ import annotations

import inspect
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from pychromecast.controllers.homeassistant import APP_NAMESPACE, HomeAssistantController

from homeassistant.components.cast import media_player as cast_media_player
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError, Unauthorized

from custom_components.domotiapp_lovelace.cast_herstel import APP_LOVELACE, COMPONENT, DIENST, HAST
from custom_components.domotiapp_lovelace.const import DOMAIN

from .conftest import zet_integratie_op

URL = "https://voorbeeldhuis.ui.nabu.casa"
UUID = "abc123"


def _verbinding(namespaces: list[str]) -> MagicMock:
    """Een nagemaakte socket_client van pychromecast: welke namespaces de app op dit moment heeft."""
    sc = MagicMock()
    sc.app_namespaces = namespaces
    sc.receiver_controller.app_id = "A078F6B0"
    return sc


def _controller(unregister=lambda: None) -> HomeAssistantController:
    return HomeAssistantController(
        hass_url=URL, hass_uuid=UUID, client_id=None, refresh_token="x", unregister=unregister, hass_connect_timeout=0.01
    )


def test_de_fout_een_oude_status_stuurt_zonder_de_app_te_starten() -> None:
    """Zo liep het op de Hub vast: de status staat nog op verbonden, de namespace is weg, en er wordt niets gestart."""
    c = _controller()
    sc = _verbinding([])  # de app staat er, maar zonder urn:x-cast:com.nabucasa.hast
    c.registered(sc)
    c.status = {"connected": True, "hassUrl": URL, "hassUUID": UUID, "showDemo": False}
    c.show_lovelace_view("slaapkamer", "dashboard-slaapkamer")
    sc.receiver_controller.launch_app.assert_not_called()
    assert sc.send_app_message.called  # send_message_nocheck: dat geeft op de Hub UnsupportedNamespace


def test_de_status_zonder_verbinding_loopt_vast_en_de_oude_blijft_staan() -> None:
    c = _controller()
    c.registered(_verbinding([APP_NAMESPACE]))
    oud = {"connected": True, "hassUrl": URL, "hassUUID": UUID, "showDemo": False}
    c.status = oud
    with pytest.raises(KeyError):
        c.receive_message(None, {"type": "receiver_status", "connected": False, "showDemo": False})
    assert c.status is oud


def test_de_uitweg_een_verse_controller_start_de_app() -> None:
    """Na het vergeten maakt Home Assistant een verse controller; die is niet verbonden en start de app eerst."""
    c = _controller()
    sc = _verbinding([])
    c.registered(sc)
    with pytest.raises(Exception):  # noqa: B017 - de nep antwoordt nooit, dus het wachten op connect loopt af
        c.show_lovelace_view("slaapkamer", "dashboard-slaapkamer")
    sc.receiver_controller.launch_app.assert_called_once()
    assert sc.receiver_controller.launch_app.call_args.args[0] == "A078F6B0"


def test_regressiewacht_de_opruimweg_van_de_cast_integratie() -> None:
    """REGRESSIEWACHT: de dienst leunt op deze vorm in media_player.py van Home Assistant. Verandert die, dan hier rood."""
    bron = inspect.getsource(cast_media_player.CastMediaPlayerEntity._handle_signal_show_view)
    assert "if self._hass_cast_controller is None:" in bron
    assert "self._chromecast.unregister_handler(self._hass_cast_controller)" in bron
    assert "self._hass_cast_controller = None" in bron
    assert "HomeAssistantController(\n                **controller_data, unregister=unregister\n            )" in bron


class _Component:
    def __init__(self, entiteiten: dict) -> None:
        self._e = entiteiten

    def get_entity(self, entity_id: str):
        return self._e.get(entity_id)


def _entiteit(platform: str, controller) -> SimpleNamespace:
    e = SimpleNamespace(platform=SimpleNamespace(platform_name=platform))
    if controller is not ...:
        e._hass_cast_controller = controller  # noqa: SLF001
    return e


async def test_de_dienst_laat_de_controller_vergeten(hass: HomeAssistant) -> None:
    await zet_integratie_op(hass)
    vergeten = MagicMock()
    hass.data[COMPONENT] = _Component(
        {
            "media_player.hub": _entiteit("cast", SimpleNamespace(unregister=vergeten)),
            "media_player.leeg": _entiteit("cast", None),
        }
    )
    uit = await hass.services.async_call(
        DOMAIN, DIENST, {"entity_id": ["media_player.hub", "media_player.leeg"]}, blocking=True, return_response=True
    )
    vergeten.assert_called_once_with()
    assert uit["uitslag"] == {"media_player.hub": "hersteld", "media_player.leeg": "niets te doen"}


async def test_geen_cast_of_een_andere_vorm_is_een_fout(hass: HomeAssistant) -> None:
    await zet_integratie_op(hass)
    hass.data[COMPONENT] = _Component(
        {"media_player.sonos": _entiteit("sonos", None), "media_player.nieuw": _entiteit("cast", ...)}
    )
    for eid in ("media_player.sonos", "media_player.nieuw", "media_player.bestaat_niet"):
        with pytest.raises(ServiceValidationError):
            await hass.services.async_call(DOMAIN, DIENST, {"entity_id": eid}, blocking=True)


async def test_alleen_een_beheerder(hass: HomeAssistant, hass_read_only_user) -> None:
    from homeassistant.core import Context

    await zet_integratie_op(hass)
    hass.data[COMPONENT] = _Component({"media_player.hub": _entiteit("cast", None)})
    with pytest.raises(Unauthorized):
        await hass.services.async_call(
            DOMAIN, DIENST, {"entity_id": "media_player.hub"}, blocking=True, context=Context(user_id=hass_read_only_user.id)
        )


# --- Sinds 0.160.0: de app draait, maar zonder zijn kanaal. NIEUW GEDRAG. ---

ZONDER_HAST = ["urn:x-cast:com.google.cast.cac", "urn:x-cast:com.google.cast.debugoverlay", "urn:x-cast:com.google.cast.media"]


class _NepChromecast:
    """Wat de dienst van `Chromecast` gebruikt: app_id, socket_client.app_namespaces, start_app en (niet!) quit_app."""

    def __init__(self, app: str | None, namespaces: list[str], *, na_start: list[str] | None = None, fout=None) -> None:
        self.app_id = app
        self.socket_client = SimpleNamespace(app_namespaces=list(namespaces))
        self.gestart: list[tuple] = []
        self.quit_app = MagicMock()
        self._na_start = na_start
        self._fout = fout

    def start_app(self, app_id: str, force_launch: bool = False, timeout: float = 10) -> None:
        self.gestart.append((app_id, force_launch))
        if self._fout:
            raise self._fout
        self.app_id = app_id
        if self._na_start is not None:
            self.socket_client.app_namespaces = list(self._na_start)


def _hub(chromecast, controller) -> SimpleNamespace:
    e = _entiteit("cast", controller)
    e._chromecast = chromecast  # noqa: SLF001
    return e


async def _roep(hass: HomeAssistant, entiteiten: dict) -> dict:
    await zet_integratie_op(hass)
    hass.data[COMPONENT] = _Component(entiteiten)
    return await hass.services.async_call(
        DOMAIN, DIENST, {"entity_id": list(entiteiten)}, blocking=True, return_response=True
    )


def _stop_doet(cc, *, stopt: bool, aantal: int = 1):
    """Een nagemaakte vraag_stop: telt de vragen, en laat de app weggaan als de pagina stopt."""
    gevraagd: list = []

    def vraag(_hass, sessie):
        gevraagd.append(sessie)
        if stopt:
            cc.app_id = None
        return aantal

    return vraag, gevraagd


async def test_zonder_kanaal_vraagt_de_dienst_de_pagina_te_stoppen(hass: HomeAssistant, monkeypatch) -> None:
    """NIEUW GEDRAG (0.163.0, 0.165.0). Zo stond de Hub na een herstart van Home Assistant: A078F6B0 zonder hast.
    De pagina stopt, en daarna start de dienst de app zelf en wacht op het kanaal (0.165.0)."""
    from custom_components.domotiapp_lovelace import tikproef

    vergeten = MagicMock()
    cc = _NepChromecast(APP_LOVELACE, ZONDER_HAST, na_start=[*ZONDER_HAST, HAST])
    cc.socket_client.session_id = "aff612a4"
    vraag, gevraagd = _stop_doet(cc, stopt=True)
    monkeypatch.setattr(tikproef, "vraag_stop", vraag)
    uit = await _roep(hass, {"media_player.hub": _hub(cc, SimpleNamespace(unregister=vergeten))})
    assert gevraagd == ["aff612a4"]
    assert cc.gestart == [(APP_LOVELACE, False)], "een gewone start, na het stoppen; geen force_launch"
    cc.quit_app.assert_not_called()  # geen STOP: na turn_off liep het op de Hub vast
    vergeten.assert_called_once_with()
    assert uit["uitslag"] == {"media_player.hub": "hersteld, pagina gestopt, app gestart"}
    assert uit["details"]["media_player.hub"]["voor"] == {"app": APP_LOVELACE, "namespaces": ZONDER_HAST}
    assert HAST in uit["details"]["media_player.hub"]["na"]["namespaces"]


async def test_na_het_stoppen_starten_zonder_kanaal_of_mislukt(hass: HomeAssistant, monkeypatch) -> None:
    """NIEUW GEDRAG (0.165.0): wat er na het zelf starten mis kan gaan, staat in de uitslag."""
    from pychromecast.error import RequestTimeout

    from custom_components.domotiapp_lovelace import cast_herstel, tikproef

    monkeypatch.setattr(cast_herstel, "WACHT_KANAAL", 0.5)
    cc = _NepChromecast(APP_LOVELACE, ZONDER_HAST)  # start, maar het kanaal komt niet
    cc.socket_client.session_id = "s1"
    monkeypatch.setattr(tikproef, "vraag_stop", _stop_doet(cc, stopt=True)[0])
    uit = await _roep(hass, {"media_player.hub": _hub(cc, None)})
    assert uit["uitslag"] == {"media_player.hub": "pagina gestopt, app gestart, zonder kanaal"}

    cc2 = _NepChromecast(APP_LOVELACE, ZONDER_HAST, fout=RequestTimeout("start app", 10))
    cc2.socket_client.session_id = "s2"
    monkeypatch.setattr(tikproef, "vraag_stop", _stop_doet(cc2, stopt=True)[0])
    uit = await _roep(hass, {"media_player.hub": _hub(cc2, None)})
    assert uit["uitslag"] == {"media_player.hub": "pagina gestopt, starten mislukt: RequestTimeout"}


async def test_verbonden_is_een_stand(hass: HomeAssistant, hass_ws_client) -> None:
    """NIEUW GEDRAG (0.165.0): de pagina meldt dat hij na een herstart weer verbonden is."""
    await zet_integratie_op(hass)
    gezien = []
    hass.bus.async_listen("domotiapp_cast", lambda e: gezien.append(e.data))
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 4, "type": f"{DOMAIN}/cast", "stand": "verbonden", "pad": "/receiver.html"})
    assert (await ws.receive_json())["success"] is True
    await hass.async_block_till_done()
    assert gezien == [{"stand": "verbonden", "pad": "/receiver.html"}]


async def test_geen_pagina_of_een_pagina_die_niet_stopt(hass: HomeAssistant, monkeypatch) -> None:
    from custom_components.domotiapp_lovelace import cast_herstel, tikproef

    monkeypatch.setattr(cast_herstel, "WACHT_STOP", 0.5)
    cc = _NepChromecast(APP_LOVELACE, ZONDER_HAST)
    cc.socket_client.session_id = "s1"
    vraag, _ = _stop_doet(cc, stopt=False, aantal=0)
    monkeypatch.setattr(tikproef, "vraag_stop", vraag)
    uit = await _roep(hass, {"media_player.hub": _hub(cc, None)})
    assert uit["uitslag"] == {"media_player.hub": "geen pagina om te stoppen"}

    cc2 = _NepChromecast(APP_LOVELACE, ZONDER_HAST)
    cc2.socket_client.session_id = "s2"
    vraag, _ = _stop_doet(cc2, stopt=False, aantal=1)
    monkeypatch.setattr(tikproef, "vraag_stop", vraag)
    uit = await _roep(hass, {"media_player.hub": _hub(cc2, None)})
    assert uit["uitslag"] == {"media_player.hub": "pagina stopte niet"}


async def test_een_echte_pagina_hoort_de_vraag_via_cast_volg(hass: HomeAssistant, hass_ws_client) -> None:
    """NIEUW GEDRAG (0.163.0): het abonnement voor iedere gebruiker, en vraag_stop bereikt het met de sessie."""
    from custom_components.domotiapp_lovelace import tikproef

    await zet_integratie_op(hass)
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 7, "type": f"{DOMAIN}/cast_volg"})
    assert (await ws.receive_json())["success"] is True
    assert tikproef.vraag_stop(hass, "aff612a4") == 1
    bericht = await ws.receive_json()
    # Sinds 0.170.0 met de reden erbij: herstel of nacht (cast_stop).
    assert bericht["id"] == 7 and bericht["type"] == "event" and bericht["event"] == {"stop": "aff612a4", "reden": "herstel"}
    await ws.send_json({"id": 8, "type": "unsubscribe_events", "subscription": 7})
    await ws.receive_json()
    assert tikproef.vraag_stop(hass, "aff612a4") == 0


async def test_gestopt_met_reden_herstel(hass: HomeAssistant, hass_ws_client) -> None:
    await zet_integratie_op(hass)
    gezien = []
    hass.bus.async_listen("domotiapp_cast", lambda e: gezien.append(e.data))
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 3, "type": f"{DOMAIN}/cast", "stand": "gestopt", "reden": "herstel"})
    assert (await ws.receive_json())["success"] is True
    await hass.async_block_till_done()
    assert gezien == [{"stand": "gestopt", "pad": "", "reden": "herstel"}]


async def test_met_kanaal_of_een_andere_app_geen_nieuwe_start(hass: HomeAssistant) -> None:
    """REGRESSIEWACHT op 0.155.0: met het kanaal, of met een andere app (die start de show zelf), alleen vergeten."""
    met = _NepChromecast(APP_LOVELACE, [*ZONDER_HAST, HAST])
    ander = _NepChromecast("CC1AD845", ZONDER_HAST)
    niets = _NepChromecast(None, [])
    uit = await _roep(
        hass,
        {
            "media_player.met": _hub(met, SimpleNamespace(unregister=MagicMock())),
            "media_player.ander": _hub(ander, SimpleNamespace(unregister=MagicMock())),
            "media_player.niets": _hub(niets, None),
        },
    )
    assert met.gestart == ander.gestart == niets.gestart == []
    assert uit["uitslag"] == {"media_player.met": "hersteld", "media_player.ander": "hersteld", "media_player.niets": "niets te doen"}


def test_regressiewacht_de_constanten_zijn_die_van_pychromecast() -> None:
    from pychromecast.config import APP_HOMEASSISTANT_LOVELACE

    assert APP_LOVELACE == APP_HOMEASSISTANT_LOVELACE
    assert HAST == APP_NAMESPACE


def test_waarom_force_launch_nodig_is_een_draaiende_app_wordt_anders_niet_gestart() -> None:
    """De echte ReceiverController: zonder force_launch geen LAUNCH als A078F6B0 al draait, met force_launch wel."""
    from pychromecast.controllers.receiver import ReceiverController

    for force, verwacht in ((False, 0), (True, 1)):
        rc = ReceiverController()
        rc.status = SimpleNamespace(app_id=APP_LOVELACE)
        rc.send_message = MagicMock()
        rc.launch_app(APP_LOVELACE, force_launch=force)
        assert rc.send_message.call_count == verwacht, force
        if verwacht:
            assert rc.send_message.call_args.args[0] == {"type": "LAUNCH", "appId": APP_LOVELACE}


# --- Sinds 0.161.0: rechtstreeks op hast, buiten pychromecast om. NIEUW GEDRAG. ---


class _NepPagina:
    """Een socket_client met daarachter de ontvanger van Home Assistant (hc-main.ts), of een die niets zegt."""

    def __init__(self, *, leeft: bool = True, verbonden: bool = True, doel: str | None = "transport-1") -> None:
        self.destination_id = doel
        self.app_namespaces = list(ZONDER_HAST)
        self.leeft = leeft
        self.verbonden = verbonden
        self.verstuurd: list[tuple] = []
        self.handlers: list = []

    def send_message(self, doel, namespace, data, *, no_add_request_id=False, **_) -> None:
        self.verstuurd.append((doel, namespace, dict(data), no_add_request_id))
        if not self.leeft:
            return
        status = {"type": "receiver_status", "connected": self.verbonden, "showDemo": False}
        if self.verbonden:
            status |= {"hassUrl": URL, "hassUUID": UUID, "urlPath": "dashboard-slaapkamer", "lovelacePath": "slaapkamer"}
        if data["type"] == "show_lovelace_view":
            status |= {"urlPath": data["urlPath"], "lovelacePath": data["viewPath"]}
        for h in list(self.handlers):
            h.receive_message(None, status)


class _NepCastMetPagina(_NepChromecast):
    def __init__(self, pagina: _NepPagina) -> None:
        super().__init__(APP_LOVELACE, ZONDER_HAST)
        self.socket_client = pagina

    def register_handler(self, h) -> None:
        self.socket_client.handlers.append(h)

    def unregister_handler(self, h) -> None:
        self.socket_client.handlers.remove(h)


async def _roep_met(hass: HomeAssistant, cc, **extra) -> dict:
    await zet_integratie_op(hass)
    hass.data[COMPONENT] = _Component({"media_player.hub": _hub(cc, None)})
    return await hass.services.async_call(
        DOMAIN, DIENST, {"entity_id": "media_player.hub", **extra}, blocking=True, return_response=True
    )


async def test_proef_kanaal_vraagt_de_pagina_rechtstreeks(hass: HomeAssistant) -> None:
    pagina = _NepPagina()
    cc = _NepCastMetPagina(pagina)
    uit = await _roep_met(hass, cc, proef_kanaal=True)
    kanaal = uit["details"]["media_player.hub"]["kanaal"]
    assert kanaal["kanaal"] == "antwoordt"
    assert kanaal["pagina"]["connected"] is True and kanaal["pagina"]["urlPath"] == "dashboard-slaapkamer"
    assert "hassUrl" not in kanaal["pagina"] and "hassUUID" not in kanaal["pagina"]
    assert pagina.verstuurd == [("transport-1", HAST, {"type": "get_status"}, True)]
    assert pagina.handlers == [], "de tijdelijke luisteraar gaat er weer af"


async def test_met_dashboard_toont_hij_rechtstreeks_zonder_token(hass: HomeAssistant) -> None:
    pagina = _NepPagina()
    uit = await _roep_met(hass, _NepCastMetPagina(pagina), dashboard_path="dashboard-slaapkamer", view_path="bed")
    getoond = pagina.verstuurd[1]
    assert getoond[:2] == ("transport-1", HAST)
    assert getoond[2] == {"type": "show_lovelace_view", "urlPath": "dashboard-slaapkamer", "viewPath": "bed"}
    assert all("refreshToken" not in v[2] and v[2]["type"] != "connect" for v in pagina.verstuurd)
    kanaal = uit["details"]["media_player.hub"]["kanaal"]
    assert kanaal["tonen"] == "verstuurd" and kanaal["daarna"][0]["lovelacePath"] == "bed"
    assert "rechtstreeks getoond" in uit["uitslag"]["media_player.hub"]


async def test_een_pagina_zonder_verbinding_krijgt_geen_show(hass: HomeAssistant) -> None:
    pagina = _NepPagina(verbonden=False)
    uit = await _roep_met(hass, _NepCastMetPagina(pagina), dashboard_path="dashboard-slaapkamer")
    assert [v[2]["type"] for v in pagina.verstuurd] == ["get_status"]
    assert uit["details"]["media_player.hub"]["kanaal"]["tonen"].startswith("niet gedaan")


async def test_een_pagina_die_zwijgt_of_geen_app(hass: HomeAssistant, monkeypatch) -> None:
    from custom_components.domotiapp_lovelace import cast_herstel

    monkeypatch.setattr(cast_herstel, "WACHT_STATUS", 0.05)
    pagina = _NepPagina(leeft=False)
    uit = await _roep_met(hass, _NepCastMetPagina(pagina), dashboard_path="dashboard-slaapkamer")
    assert uit["details"]["media_player.hub"]["kanaal"] == {"kanaal": "geen antwoord"}
    assert len(pagina.verstuurd) == 1 and pagina.handlers == []
    leeg = _NepPagina(doel=None)
    uit = await _roep_met(hass, _NepCastMetPagina(leeg), proef_kanaal=True)
    assert uit["details"]["media_player.hub"]["kanaal"] == {"kanaal": "geen app"} and leeg.verstuurd == []


async def test_zonder_proef_niets_rechtstreeks(hass: HomeAssistant) -> None:
    """REGRESSIEWACHT: zonder proef_kanaal of dashboard_path gaat er niets op hast."""
    pagina = _NepPagina()
    uit = await _roep_met(hass, _NepCastMetPagina(pagina))
    assert pagina.verstuurd == [] and "kanaal" not in uit["details"]["media_player.hub"]


def test_regressiewacht_de_ontvanger_toetst_hassurl_alleen_als_hij_er_is() -> None:
    """De show zonder hassUrl en hassUUID leunt op hc-main.ts van de frontend. Dat staat niet in de venv; de vorm staat in
    het rapport (docs/cast-rechtstreeks/RAPPORT.md). Hier: pychromecast stuurt buiten send_app_message om zonder te toetsen."""
    src = inspect.getsource(__import__("pychromecast.socket_client", fromlist=["SocketClient"]).SocketClient.send_message)
    assert "app_namespaces" not in src


# --- Sinds 0.170.0: cast_stop. NIEUW GEDRAG; de dienst bestond niet. ---


async def test_cast_stop_laat_de_pagina_stoppen_en_start_niets(hass: HomeAssistant, monkeypatch) -> None:
    """De eigenaar wil 's nachts het scherm terug aan Google. De pagina stopt (reden nacht), de controller wordt vergeten
    zodat een latere show vers begint, en er wordt niets gestart: geen start_app en geen quit_app (turn_off liep vast)."""
    from custom_components.domotiapp_lovelace import tikproef
    from custom_components.domotiapp_lovelace.cast_herstel import DIENST_STOP

    await zet_integratie_op(hass)
    vergeten = MagicMock()
    cc = _NepChromecast(APP_LOVELACE, [*ZONDER_HAST, HAST])
    cc.socket_client.session_id = "aff612a4"
    gevraagd = []

    def vraag(_hass, sessie, reden="herstel"):
        gevraagd.append((sessie, reden))
        cc.app_id = None
        return 1

    monkeypatch.setattr(tikproef, "vraag_stop", vraag)
    andere = _NepChromecast("CC1AD845", ZONDER_HAST)  # de mediaspeler van Google: niets te doen
    andere.socket_client.session_id = "x"
    hass.data[COMPONENT] = _Component(
        {"media_player.hub": _hub(cc, SimpleNamespace(unregister=vergeten)), "media_player.ander": _hub(andere, None)}
    )
    uit = await hass.services.async_call(
        DOMAIN, DIENST_STOP, {"entity_id": ["media_player.hub", "media_player.ander"]}, blocking=True, return_response=True
    )
    assert gevraagd == [("aff612a4", "nacht")]
    assert cc.gestart == [] and andere.gestart == []
    cc.quit_app.assert_not_called()
    vergeten.assert_called_once_with()
    assert uit["uitslag"] == {
        "media_player.hub": "pagina gestopt, controller vergeten",
        "media_player.ander": "niets te doen: de app van Home Assistant draait niet",
    }


async def test_cast_stop_geen_cast_of_geen_beheerder(hass: HomeAssistant, hass_read_only_user) -> None:
    from homeassistant.core import Context

    from custom_components.domotiapp_lovelace.cast_herstel import DIENST_STOP

    await zet_integratie_op(hass)
    hass.data[COMPONENT] = _Component({"media_player.sonos": _entiteit("sonos", None), "media_player.hub": _entiteit("cast", None)})
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, DIENST_STOP, {"entity_id": "media_player.sonos"}, blocking=True)
    with pytest.raises(Unauthorized):
        await hass.services.async_call(
            DOMAIN, DIENST_STOP, {"entity_id": "media_player.hub"}, blocking=True, context=Context(user_id=hass_read_only_user.id)
        )


async def test_gestopt_met_reden_nacht(hass: HomeAssistant, hass_ws_client) -> None:
    from custom_components.domotiapp_lovelace import tikproef

    await zet_integratie_op(hass)
    gezien = []
    hass.bus.async_listen("domotiapp_cast", lambda e: gezien.append(e.data))
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 3, "type": f"{DOMAIN}/cast", "stand": "gestopt", "reden": "nacht"})
    assert (await ws.receive_json())["success"] is True
    await hass.async_block_till_done()
    assert gezien == [{"stand": "gestopt", "pad": "", "reden": "nacht"}]
    await ws.send_json({"id": 9, "type": f"{DOMAIN}/cast_volg"})
    assert (await ws.receive_json())["success"] is True
    assert tikproef.vraag_stop(hass, "s1", "nacht") == 1
    assert (await ws.receive_json())["event"] == {"stop": "s1", "reden": "nacht"}
