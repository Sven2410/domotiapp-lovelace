"""Wat er in een afvalmelding staat. Pure functies, zonder `hass`.

## Geen vaste lijst met bakken

Zijn automatisering stuurde alleen iets als de sensor precies `papier`, `gft`,
`pmd` of `restafval` zei. Dat werkt zolang de gemeente niets anders ophaalt;
textiel, kerstbomen of "gft, papier" op dezelfde dag vielen stil weg. Hier is
het andersom: ALLES is afval, behalve wat duidelijk "niets" betekent. Een melding
over textiel die je niet verwachtte is beter dan een bak die blijft staan.

## De namen

`gft` op een telefoonscherm leest als een typefout. Bekende afkortingen worden
hoofdletters, de rest krijgt een hoofdletter vooraan; wat de sensor zelf al met
hoofdletters schrijft, blijft staan.

Dezelfde regels staan voor de kaart in `src/cards/meldingen-logica.js`, met
dezelfde tests ernaast.

## Een agenda als bron (0.136.0)

Een bedrijf krijgt van zijn verwerker vaak geen huishoudkalender, wel een pdf
met de ophaaldagen. Beheer zet die in een Lokale agenda: elke ophaling een
afspraak, met de soort als titel. Een `calendar.*` mag daarom overal staan waar
een afvalsensor staat; de soorten van een dag zijn dan de titels van de
afspraken op die dag (`uit_titels`), met dezelfde regels als een toestand.
"""

from __future__ import annotations

import re

from ..taal import NL, vertaal

# Wat een ophaalsensor zegt als er niets is. Kleine letters, zonder spaties.
GEEN = frozenset(
    {
        "",
        "geen",
        "none",
        "unknown",
        "unavailable",
        "-",
        "nee",
        "niets",
        "no",
        "false",
        "off",
        "0",
        "geen afval",
        "geen ophaling",
    }
)

# Afkortingen die hoofdletters horen te dragen, en een paar vaste schrijfwijzen.
NAMEN = {
    "gft": "GFT",
    "pmd": "PMD",
    "kca": "KCA",
    "pbd": "PBD",
    "papier": "Papier",
    "oud papier": "Oud papier",
    "restafval": "Restafval",
    "rest": "Restafval",
    "textiel": "Textiel",
    "kerstbomen": "Kerstbomen",
    "kerstboom": "Kerstboom",
    "glas": "Glas",
    "plastic": "Plastic",
    "grofvuil": "Grofvuil",
    "snoeiafval": "Snoeiafval",
}

# Een datum of een getal is geen soort afval. Sommige integraties zetten de
# ophaaldatum in de toestand; die wordt anders "Er wordt 2026-09-27 opgehaald".
_GEEN_SOORT = re.compile(r"^[\d\s:./-]+$")
_SCHEIDING = re.compile(r"\s*(?:,|;|/|&|\+|\ben\b|\band\b)\s*", re.IGNORECASE)


def soorten(toestand: str | None) -> list[str]:
    """De soorten afval in deze toestand, netjes geschreven. Leeg = niets."""
    tekst = str(toestand or "").strip()
    if tekst.lower() in GEEN or _GEEN_SOORT.match(tekst):
        return []
    uit: list[str] = []
    for stuk in _SCHEIDING.split(tekst):
        stuk = stuk.strip()
        if not stuk or stuk.lower() in GEEN or _GEEN_SOORT.match(stuk):
            continue
        naam = NAMEN.get(stuk.lower())
        if naam is None:
            # Wat de sensor zelf al met een hoofdletter schrijft, is zijn keuze.
            naam = stuk if stuk[:1].isupper() else stuk[:1].upper() + stuk[1:]
        if naam not in uit:
            uit.append(naam)
    return uit


def uit_titels(titels) -> list[str]:
    """De soorten in de titels van afspraken in een afvalagenda (0.136.0).

    Elke titel telt als de toestand van een sensor: "Papier" of "Papier,
    Restafval". Dezelfde soort twee keer telt één keer.
    """
    uit: list[str] = []
    gezien: set[str] = set()
    for titel in titels:
        for naam in soorten(titel):
            if naam.lower() not in gezien:
                gezien.add(naam.lower())
                uit.append(naam)
    return uit


def opsomming(namen: list[str], taal: str = NL) -> str:
    """"GFT", "GFT en Papier", "GFT, PMD en Papier" (in het Engels "and")."""
    if not namen:
        return ""
    if len(namen) == 1:
        return namen[0]
    return vertaal(taal, "{eerder} en {laatste}", eerder=", ".join(namen[:-1]), laatste=namen[-1])


def bericht(moment: str, namen: list[str], taal: str = NL) -> tuple[str, str]:
    """Titel en tekst van de melding, in de taal van de installatie.

    `moment` is "morgen" (de avond ervoor) of "vandaag" (de ochtend zelf). De
    titel noemt meteen de bak: op een vergrendeld scherm is dat vaak het enige
    wat je leest. De namen van de bakken blijven zoals de sensor ze geeft.
    """
    wat = opsomming(namen, taal)
    meer = len(namen) > 1
    if moment == "morgen":
        titel = vertaal(taal, "Morgen {wat}", wat=wat)
        if meer:
            return titel, vertaal(
                taal, "Morgen worden {wat} opgehaald. Zet de containers vanavond aan de straat.", wat=wat
            )
        return titel, vertaal(
            taal, "Morgen wordt {wat} opgehaald. Zet de container vanavond aan de straat.", wat=wat
        )
    titel = vertaal(taal, "Vandaag {wat}", wat=wat)
    if meer:
        return titel, vertaal(
            taal,
            "Vandaag worden {wat} opgehaald. Zet de containers aan de straat als dat nog niet gebeurd is.",
            wat=wat,
        )
    return titel, vertaal(
        taal,
        "Vandaag wordt {wat} opgehaald. Zet de container aan de straat als dat nog niet gebeurd is.",
        wat=wat,
    )


# Per persoon een eigen tijd (sinds 0.146.0), in `keuzes` als lijst van één waarde. De eigenaar, 27 november 2026: "ik wil
# dat elke melding zo ingesteld kan worden"; voor afval koos hij de tijden. Wat iemand niet koos, komt van de kaart.
KEUZE_TIJD = {"vandaag": "tijd_vandaag", "morgen": "tijd_morgen"}


def tijd_voor(standaard: str, keuze: dict[str, list[str]], moment: str) -> str:
    """De tijd waarop deze persoon de melding van dit moment krijgt: zijn keuze als die deugt, anders de kaart."""
    eigen = keuze.get(KEUZE_TIJD.get(moment, ""))
    return (tijd_geldig(eigen[0]) if isinstance(eigen, list) and eigen else None) or standaard


def tijd_geldig(tijd: str | None) -> str | None:
    """"7:30", "07:30" of "07:30:00" als "07:30", of None."""
    m = re.match(r"^\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*$", str(tijd or ""))
    if not m:
        return None
    uur, minuut = int(m.group(1)), int(m.group(2))
    if uur > 23 or minuut > 59:
        return None
    return f"{uur:02d}:{minuut:02d}"
