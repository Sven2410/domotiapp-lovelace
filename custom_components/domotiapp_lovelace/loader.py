r"""De laadroute die een verouderde `index.html` niet kan bederven (fase 11).

## Het probleem, gemeten en niet aangenomen

Home Assistant rendert een extra module als een **inline** import in de HTML:

```html
<script>import("/domotiapp_lovelace/domotiapp-lovelace.js?v=1724b468f3e9");</script>
```

De hash staat dus **in het document**. En dat document wordt door HA's service
worker gecachet. Uit `sw-modern.js` van 2026.8, de laatste route:

```js
oe(/\/.*/, new he({cacheName: "file-cache", plugins: [new W({maxAgeSeconds: 86400})]}))
```

`he` is StaleWhileRevalidate: hij geeft eerst de gecachte kopie terug en haalt
pas daarna een verse op. Gevolg na een update: het document dat de browser
krijgt is dat van de vórige versie, met de vórige hash erin, en die bundel
staat nog in de HTTP-cache (`Cache-Control: public, max-age=2678400`). De klant
draait dan de oude kaart terwijl de server de nieuwe heeft.

**Dat is in fase 11 op een verse instance gereproduceerd.** 1.0.2 geïnstalleerd,
kaart geladen, bijgewerkt naar 1.0.4, gewoon herladen — de browser draaide
1.0.2 (55.503 bytes) terwijl de server 1.0.4 (62.903 bytes) serveerde, en de
nieuwe URL werd niet één keer opgevraagd.

**Wat NIET het probleem is:** de `?v=` zelf. Valkuil 62 schreef die af als
cache-buster, en dat was te streng. De file-cache-route hierboven zet géén
`matchOptions: {ignoreSearch: true}` — alleen de wortelroute doet dat. Een
nieuwe `?v=` is dus wel degelijk een andere cachesleutel. Wat fase 7 mat was een
`cache.match(..., {ignoreSearch: true})` van onszelf, en die vlag was van de
lezer en niet van de service worker.

## De oplossing

In diezelfde service worker staat één route die **nooit** cachet:

```js
oe(/\/(api|auth)\/.*/, new ue)      // ue = NetworkOnly: alleen r.fetch(), geen cachePut
```

Alles onder `/api/` gaat gegarandeerd naar de server. Daarom staat de
importregel in `index.html` sinds fase 11 niet meer op de bundel zelf maar op
een **stabiele lader** onder `/api/`, die bij elke paginalading vers wordt
opgehaald en de dan geldende hash teruggeeft:

```js
import("/domotiapp_lovelace/domotiapp-lovelace.js?v=<hash van dit moment>");
```

Drie eigenschappen die daarbij horen, en ze zijn alle drie nodig:

1. **De URL van de lader verandert nooit.** Een verouderd document verwijst dus
   naar precies dezelfde lader, en die lader is vers.
2. **De lader wordt nooit gecachet.** `/api/` is NetworkOnly in de service
   worker, en `Cache-Control: no-store` sluit de HTTP-cache uit.
3. **De lader wijst naar dezelfde gehashte URL als de Lovelace-resource.** Beide
   routes komen dus op één modulespecifier uit; de browser haalt de bundel één
   keer op en evalueert hem één keer. Zonder dat gelijkloop zouden er twee
   modules zijn en zou de registratierace uit valkuil 1 weer kunnen ontstaan.

`requires_auth = False`, net als het statische pad waar de bundel zelf op staat:
een `<script>`-tag stuurt geen bearer-token mee, en de bundel is toch al
openbaar. Er staat geen enkel gegeven van de gebruiker in dit antwoord — alleen
een hash die uit een bestand in de installatie komt, en sinds 0.54.0 de keuze
licht, donker of automatisch.

## Onze iconen in `ha-icon` (0.99.0)

Home Assistant tekent `dai:bed` als er een set `dai` in `window.customIcons` staat, ook in een kaart van een ander,
zoals de kop van een Bubble Card-pop-up. Die set staat HIER en niet in de bundel: `ha-icon` kijkt één keer, zet bij een
onbekende naam `_legacy` en probeert het daarna niet meer (gelezen in de frontend van 2026.8). De bundel is 1,4 MB en
komt dus misschien te laat; de lader draait eerst. De tekeningen zelf staan in `afbeeldingen/iconen.json` (260 kB) en komen
pas als er een icoon gevraagd wordt. Dat bestand maakt `scripts/iconen-naar-paden.py`.

## Het thema reist mee (0.54.0)

De keuze voor een licht of donker thema staat bij de integratie, en de kaarten
moeten hem kennen VOORDAT ze zich tekenen: een donkere kaart die een tel later
licht wordt is een flits op elk dashboard, bij elke paginalading. Een
WebSocket-commando is daarvoor te laat (dat bestaat pas als de config entry is
opgezet), en de lader is er precies op tijd: hij draait vóór de bundel. Dus zet
hij de keuze in een globale en importeert daarna pas.

De bundel haalt dit antwoord ook zelf op (`src/thema.js`), om een gewijzigde
keuze op te pikken zonder dat de pagina herladen hoeft te worden.
"""

from __future__ import annotations

from aiohttp import web

from homeassistant.components.http import HomeAssistantView
from homeassistant.core import HomeAssistant

from .const import (
    CARD_URL_PATH,
    DATA_LOADER_REGISTERED,
    DATA_TAAL,
    DATA_THEMA,
    DOMAIN,
    LOADER_URL_PATH,
    TAAL_AUTO,
    TAAL_GLOBALE,
    TALEN,
    THEMA_AUTO,
    THEMA_GLOBALE,
    THEMAS,
)


# Met de hash van de bundel erachter: de service worker geeft anders een dag lang zijn eigen kopie. Niet als `?v=`:
# een oudere bundel leest dat veld uit dit antwoord (`src/verouderd.js`), en er hoort er één te staan.
ICONENSET_JS = """(()=>{
const url="/domotiapp_lovelace/afbeeldingen/iconen.json?h=@HASH@";
let lijst;
const laad=()=>lijst??=fetch(url).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).catch(f=>{lijst=undefined;throw f});
(globalThis.customIcons??={}).dai={
getIcon:n=>laad().then(l=>({path:l[n]?.d??"",viewBox:"0 0 24 24"})).catch(()=>({path:""})),
getIconList:()=>laad().then(l=>Object.entries(l).map(([name,i])=>({name,keywords:i.w}))).catch(()=>[]),
};
})();
"""


# De bundel, en bij een mislukking nog vier keer onder een andere URL (sinds 0.171.0). Een module die mislukte, haalt
# de browser in dezelfde pagina onder dezelfde URL nooit meer op: dat gebeurt als een tablet de pagina laadt terwijl
# Home Assistant nog opstart (de resource van de bundel geeft dan een 404). Zie start.py. Eén evaluatie per pagina: wie
# de lader een tweede keer uitvoert (het startbestand, onder `?poging=`), vindt de belofte al. `&herkansing=` en niet
# een tweede `?v=`: de bundel leest de hash uit zijn eigen URL en uit dit antwoord (`src/verouderd.js`).
# Draait er al een bundel (elke versie zet `domotiapp-entities-card` in `customCards`), dan niet: na een update kan de
# resource met de OUDE hash de oude bundel uit de cache hebben gehaald, en twee bundels in één pagina is twee keer elke
# luisteraar. Die pagina ververst `verouderd.js` zoals altijd.
BUNDEL_JS = """globalThis.__domotiappBundel??=(globalThis.customCards||[]).some(k=>k&&k.type==="domotiapp-entities-card")
?Promise.resolve():(function laad(n){const u="@URL@";
return import(n?u+"&herkansing="+n:u).catch(f=>{if(n>=4)throw f;return new Promise(r=>setTimeout(r,2000*(n+1))).then(()=>laad(n+1))})})(0)
.catch(f=>console.error("domotiapp-lovelace: de kaarten konden niet laden",f));
"""


class KaartLaderView(HomeAssistantView):
    """Geeft een importregel terug met de hash van dit moment."""

    url = LOADER_URL_PATH
    name = f"api:{DOMAIN}:loader"
    requires_auth = False

    def __init__(self, hass: HomeAssistant) -> None:
        self._hass = hass

    async def get(self, request: web.Request) -> web.Response:
        """De hash komt uit hass.data en niet uit het bestand.

        Bewust: het bestand lezen zou blokkerende I/O op elke paginalading zijn.
        De waarde wordt bij setup berekend en bij elke reload bijgewerkt, en dat
        is precies het moment waarop hij kan veranderen.
        """
        # Hier stond een tak voor "geen hash bekend", die een lege module
        # teruggaf. De mutatieproef ving hem niet, en narekenen wees uit dat hij
        # onbereikbaar is: `async_registreer` zet de hash in `hass.data` VOORDAT
        # het de view registreert, en niets haalt de sleutel ooit weer weg —
        # `async_unload_entry` popt DATA_JS_URL en DATA_STORE, `async_remove_entry`
        # popt DATA_RESOURCE_ID, en geen van beide raakt DATA_LOADER_REGISTERED.
        # Bestaat deze route, dan bestaat de hash. Weggehaald in plaats van er een
        # test bij te verzinnen (valkuil 34, derde rij).
        hash_nu = self._hass.data[DOMAIN][DATA_LOADER_REGISTERED]
        thema = self._hass.data[DOMAIN].get(DATA_THEMA, THEMA_AUTO)
        taal = self._hass.data[DOMAIN].get(DATA_TAAL, TAAL_AUTO)

        return web.Response(
            # De globale EERST: de import hieronder start de bundel, en die
            # leest hem bij het laden.
            text=(
                f'globalThis.{THEMA_GLOBALE}="{thema}";\n'
                f'globalThis.{TAAL_GLOBALE}="{taal}";\n'
                + ICONENSET_JS.replace("@HASH@", hash_nu)
                + BUNDEL_JS.replace("@URL@", f"{CARD_URL_PATH}?v={hash_nu}")
            ),
            content_type="text/javascript",
            headers={
                # De service worker cachet /api/ al niet; dit sluit de
                # HTTP-cache van de browser uit. Beide zijn nodig: de eerste
                # dekt een geïnstalleerde PWA, de tweede een gewone browser.
                "Cache-Control": "no-store, must-revalidate",
            },
        )


def zet_thema(hass: HomeAssistant, thema: str | None) -> str:
    """Leg vast welk thema de lader doorgeeft. Geeft terug wat het werd.

    Alles wat geen bekende keuze is wordt `auto`. De waarde gaat letterlijk een
    stuk JavaScript in, dus hier komt niets doorheen dat niet in `THEMAS` staat.
    """
    keuze = thema if thema in THEMAS else THEMA_AUTO
    hass.data.setdefault(DOMAIN, {})[DATA_THEMA] = keuze
    return keuze


def zet_taal(hass: HomeAssistant, taal: str | None) -> str:
    """Leg vast welke taal de lader doorgeeft. Geeft terug wat het werd.

    Net als bij het thema: alleen een bekende keuze gaat het JavaScript in.
    """
    keuze = taal if taal in TALEN else TAAL_AUTO
    hass.data.setdefault(DOMAIN, {})[DATA_TAAL] = keuze
    return keuze


def async_registreer(hass: HomeAssistant, bundel_hash: str) -> None:
    """Zet de lader klaar en werk de hash bij.

    Idempotent. De view zelf wordt één keer geregistreerd — HA kent geen
    manier om een view te verwijderen — maar de hash wordt bij elke setup
    opnieuw gezet, want die is wat er na een update verandert.
    """
    data = hass.data.setdefault(DOMAIN, {})
    # Deze guard wordt door geen enkele test gevangen, en dat is nagerekend en
    # geen gat: aiohttp accepteert een tweede route op hetzelfde pad en laat de
    # eerste winnen, dus door de publieke API is er niets van te zien. Hij blijft
    # staan omdat een reload anders bij elke keer een route aan de tabel plakt —
    # meetbaar in geheugen, niet in gedrag (valkuil 34, vierde uitkomst).
    al_geregistreerd = DATA_LOADER_REGISTERED in data
    data[DATA_LOADER_REGISTERED] = bundel_hash
    if not al_geregistreerd:
        hass.http.register_view(KaartLaderView(hass))
