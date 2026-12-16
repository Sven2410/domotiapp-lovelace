/**
 * Home Assistant Cast op een scherm met aanraking (sinds 0.154.0): tikken weer mogelijk, en melden als het dashboard weggaat.
 *
 * Op een Nest Hub legt de ontvanger van Cast een eigen laag `touch-controls` over de pagina. Een tik landt daarop en komt nooit
 * bij een kaart; scrollen gaat er wel doorheen. Zie `cast-logica.js` voor de meting. De beheersessie vroeg het in de module
 * zelf te doen, niet in een kaart: dan is elk dashboard op een Hub bedienbaar zodra de bundel er is.
 *
 * Wat dit doet, en alleen in een ontvanger van Cast (`CrKey/` in de user agent):
 * - elke `touch-controls` gaat op `display: none` en `pointer-events: none`, ook in open shadow roots. Meteen, bij elke
 *   wijziging in de body, en elke 2 seconden, want de laag kan in een shadow root komen waar geen waarnemer bij kan;
 * - gaat de pagina weg of verborgen (`visibilitychange`, `pagehide`), of komt hij terug, dan gaat dat als event
 *   `domotiapp_cast` naar Home Assistant, via het commando `domotiapp_lovelace/cast` dat iedere gebruiker mag (de gebruiker
 *   van Cast is geen beheerder). Zo kan een automatisering het dashboard terugzetten;
 * - sinds 0.156.0 stopt de bundel na wegvegen de app van Cast zelf (eerst `stand: gestopt`): op de Hub leefde de app anders
 *   verborgen door, en kwam een nieuwe show niet naar voren. Na 10 s verborgen, en sinds 0.157.0 meteen bij `freeze` (dan
 *   loopt de timer nooit af), en alleen als de pagina eerst 5 s zichtbaar was. Zie `bijVerbergen` in cast-logica.js;
 * - sinds 0.158.0 meldt de pagina een tel nadat een scherm van ons dichtging (het zoekscherm van de mediakaart) hoe het
 *   scrollen erbij staat, als `domotiapp_proef` met `soort: na_sluiten`. Op de Hub kon de eigenaar daarna niet meer scrollen,
 *   en in de testinstance was dat niet na te spelen;
 * - sinds 0.157.0 meldt de pagina bij het laden `stand: start`, met of hij zichtbaar begint en of de Hub hem eerder
 *   weggooide (`document.wasDiscarded`).
 *
 * - sinds 0.162.0 kijkt de pagina elke minuut in het framework van Cast of het kanaal van Home Assistant er nog is, en
 *   meldt hij elke verandering, elk systeemevent van Cast en elke aanroep van `stop` of `removeCustomMessageListener`
 *   (met de stapel) als `domotiapp_proef` met `soort: caf`, `caf_event` of `caf_aanroep`. Zie `cafStand` in cast-logica.js.
 *
 * - sinds 0.163.0 luistert de pagina op `domotiapp_lovelace/cast_volg`. Na een herstart van Home Assistant meldt de Hub het
 *   kanaal van Home Assistant niet meer, en dan helpt alleen een verse start van de app. Vraagt `cast_herstel` deze sessie
 *   te stoppen, dan stopt de pagina (eerst `stand: gestopt` met `reden: herstel`). Zie de kop van cast_herstel.py.
 *
 * - sinds 0.165.0 meldt de pagina `stand: verbonden` als de verbinding na een herstart van Home Assistant terug is. Het
 *   dashboard staat er dan nog (de pagina herlaadt niet meer, sinds 0.160.0), en dan hoeft niemand het opnieuw te tonen.
 *
 * - sinds 0.169.0 toont de pagina de meldingen "Verbinding verbroken" en "Opstarten afronden" van Home Assistant niet
 *   (`STILLE_MELDINGEN`): tijdens een herstart veegde de eigenaar de pagina daarom weg. En `verbonden` zegt erbij of de
 *   pagina zichtbaar is, `gestopt` waarom (`verborgen`, `bevroren` of `herstel`).
 *
 * Op elk ander scherm doet dit bestand niets.
 */

import {
  CAF_EVENTS,
  CAF_KIJK_MS,
  CAF_SNEL_DUUR_MS,
  CAF_SNEL_MS,
  MEDIA_EVENTS,
  LAAG,
  STOP_NA_MS,
  bijVerbergen,
  cafAnders,
  cafStand,
  isCastOntvanger,
  magStoppen,
  moetStoppen,
  standBij,
  stilHouden,
  stopReden,
} from "./cast-logica.js";
import { BlijvendAbonnement, nogNietGereed } from "./herkansing.js";
import { bericht, zoekDiep } from "./cards/tikproef-logica.js";

const ZOEK_MS = 2000;

/** Wat er verborgen is, voor de tikproef. */
export const castStand = { actief: false, verborgen: 0, gestopt: false, stil: 0 };

function verberg() {
  for (const laag of zoekDiep(document.documentElement, LAAG)) {
    if (laag.dataset?.domotiappVerborgen) continue;
    laag.style.setProperty("display", "none", "important");
    laag.style.setProperty("pointer-events", "none", "important");
    if (laag.dataset) laag.dataset.domotiappVerborgen = "1";
    castStand.verborgen += 1;
  }
}

/** De `hass` van de ontvanger (`hc-main`), of die van de gewone frontend. */
const hassNu = () => document.querySelector("hc-main")?.hass ?? document.querySelector("home-assistant")?.hass;

function stuur(stand, extra = {}, poging = 0) {
  return (
    hassNu()
      ?.connection?.sendMessagePromise({ type: "domotiapp_lovelace/cast", stand, pad: String(location.pathname).slice(0, 200), ...extra })
      .catch((fout) => {
        // Vlak na een herstart kent Home Assistant het commando nog niet (valkuil 28): dan nog even opnieuw (sinds
        // 0.169.0; een `verborgen` uit die tijd kwam anders nooit aan). Verder: een oudere integratie, of de verbinding is
        // al weg, en dan is er niets aan te doen.
        if (nogNietGereed(fout) && poging < 24) setTimeout(() => stuur(stand, extra, poging + 1), 5000);
      }) ?? Promise.resolve()
  );
}

let zichtbaarSinds = null;
let mag = false;
let stopTimer = null;
let gestopt = false;

/** De app van Cast stoppen: de ontvanger van Home Assistant draait op het framework van Cast; anders het venster dicht. */
function stopApp() {
  const ctx = window.cast?.framework?.CastReceiverContext?.getInstance?.();
  if (typeof ctx?.stop === "function") ctx.stop();
  else window.close();
}

function stop(reden = "verborgen") {
  if (gestopt || document.visibilityState === "visible") return;
  gestopt = true;
  castStand.gestopt = true;
  // Eerst het bericht op de websocket (dat staat in de wachtrij zodra send terugkomt), dan stoppen. Met de reden erbij
  // (sinds 0.169.0): zonder was niet te zien of het na verbergen of na bevriezen was.
  stuur("gestopt", { reden });
  stopApp();
}

function meld(e) {
  if (e.type === "visibilitychange") {
    if (document.visibilityState === "visible") {
      zichtbaarSinds ??= Date.now();
      mag = false;
      clearTimeout(stopTimer);
    } else {
      mag = magStoppen({ zichtbaarSinds, nu: Date.now() });
      zichtbaarSinds = null;
    }
  }
  const doe = document.visibilityState === "visible" ? "niets" : bijVerbergen({ soort: e.type, mag });
  if (doe === "timer") {
    clearTimeout(stopTimer);
    stopTimer = setTimeout(stop, STOP_NA_MS);
  } else if (doe === "meteen") {
    clearTimeout(stopTimer);
    stop("bevroren");
  }
  const stand = standBij(e.type, document.visibilityState);
  if (stand) stuur(stand);
}

/** Bij het laden: hoe de pagina begint. De verbinding is er dan nog niet altijd; even opnieuw proberen. */
function meldStart(poging = 0) {
  if (!hassNu()?.connection) {
    if (poging < 30) setTimeout(() => meldStart(poging + 1), 1000);
    return;
  }
  stuur("start", { zichtbaarheid: document.visibilityState, weggegooid: document.wasDiscarded === true });
  // Eenmalig (sinds 0.169.0): kan de pagina het licht in de kamer meten? De eigenaar wil de screensaver laten dimmen zoals
  // Google het zelf doet, met de lichtsensor van de Hub. Pas bouwen als dit op de Hub ja zegt.
  proef({
    soort: "sensoren",
    ambient: typeof window.AmbientLightSensor === "function",
    devicelight: "ondevicelight" in window,
    tijd: new Date().toISOString(),
  });
}

/** Hoe het scrollen erbij staat: de stijl van de body, de slot, waar de pagina staat en de focus. Klein en plat. */
function scrollStand(scherm) {
  const se = document.scrollingElement ?? document.documentElement;
  const vv = window.visualViewport;
  let focus = document.activeElement;
  const pad = [];
  while (focus && pad.length < 5) {
    pad.push(focus.localName);
    focus = focus.shadowRoot?.activeElement ?? null;
  }
  return {
    soort: "na_sluiten",
    scherm,
    tijd: new Date().toISOString(),
    zichtbaar: document.visibilityState,
    body_stijl: (document.body?.getAttribute("style") ?? "").slice(0, 200),
    slot: Boolean(document.body?.dataset?.dacScrollSlot),
    scroll_y: Math.round(window.scrollY),
    scroll_hoogte: se?.scrollHeight ?? null,
    venster_hoogte: window.innerHeight,
    vv_hoogte: vv ? Math.round(vv.height) : null,
    vv_boven: vv ? Math.round(vv.offsetTop) : null,
    focus: pad.join(" > "),
    body_overflow: getComputedStyle(document.body).overflowY,
    html_overflow: getComputedStyle(document.documentElement).overflowY,
    // Sinds 0.159.0: wie zet die overflow? Op de Hub was body hidden zonder dat het inline stond (12-12 01:00).
    html_stijl: (document.documentElement.getAttribute("style") ?? "").slice(0, 200),
    body_klassen: String(document.body?.className ?? "").slice(0, 120),
    html_klassen: String(document.documentElement.className ?? "").slice(0, 120),
    overflow_regels: overflowRegels().slice(0, 500),
    open_dialogen: document.querySelectorAll("ha-dialog[open], wa-dialog[open], dialog[open], ha-more-info-dialog").length,
  };
}

/** De CSS-regels die nu op body of html van toepassing zijn en overflow zetten: "selector{overflow:hidden}". */
function overflowRegels() {
  const uit = [];
  const bladen = [...document.styleSheets, ...(document.adoptedStyleSheets ?? [])];
  const kijk = (regels, bron) => {
    for (const r of regels ?? []) {
      if (r.cssRules && !r.selectorText) {
        kijk(r.cssRules, bron);
        continue;
      }
      const o = r.style?.overflow || r.style?.overflowY;
      if (!o || !r.selectorText) continue;
      let raakt = false;
      try {
        raakt = document.body.matches(r.selectorText) || document.documentElement.matches(r.selectorText);
      } catch {
        // een selector die matches niet kent
      }
      if (raakt) uit.push(`${r.selectorText}{${o}}@${bron}`);
    }
  };
  for (const blad of bladen) {
    let regels = null;
    try {
      regels = blad.cssRules;
    } catch {
      continue; // een blad van een ander domein
    }
    const bron = (blad.href ?? blad.ownerNode?.id ?? blad.ownerNode?.localName ?? "adopted").split("/").pop();
    kijk(regels, bron);
  }
  return uit.join(" | ");
}

function meldNaSluiten(e) {
  const scherm = String(e.detail?.scherm ?? "");
  setTimeout(() => {
    hassNu()?.connection?.sendMessagePromise(bericht("eigen", scrollStand(scherm))).catch(() => {});
  }, 1000);
}

/** Naar Home Assistant als `domotiapp_proef`; zonder verbinding gaat het verloren, en dat is dan zo. */
const proef = (d) => hassNu()?.connection?.sendMessagePromise(bericht("eigen", d)).catch(() => {});

const cafCtx = () => {
  try {
    return window.cast?.framework?.CastReceiverContext?.getInstance?.() ?? null;
  } catch {
    return null;
  }
};

let cafVorige = null;

function kijkCaf(aanleiding) {
  const nu = cafStand(cafCtx());
  if (!cafAnders(cafVorige, nu) || !hassNu()?.connection) return;
  cafVorige = nu;
  proef({ ...nu, aanleiding, zichtbaar: document.visibilityState, tijd: new Date().toISOString() });
}

const stapel = () => String(new Error().stack ?? "").split("\n").slice(2, 9).join(" | ");

/** De playerManager: elke `load` met de stand ervoor, en de mediaevents rond het laden (sinds 0.164.0). */
function bewaakSpeler(ctx) {
  let pm = null;
  try {
    pm = ctx.getPlayerManager?.() ?? null;
  } catch {
    pm = null;
  }
  if (!pm) return;
  // Op het prototype: de ontvanger van Home Assistant laadde op de Hub langs een omhulsel op het object heen (0.164.0,
  // 11:04:14), want getPlayerManager() geeft daar niet steeds hetzelfde object, of de ontvanger had het eerder.
  const doel = Object.getPrototypeOf(pm) && typeof Object.getPrototypeOf(pm).load === "function" ? Object.getPrototypeOf(pm) : pm;
  const echt = doel.load;
  if (typeof echt === "function" && !echt.domotiappBewaakt) {
    const omhulsel = function (...args) {
      const voor = cafStand(cafCtx());
      proef({
        soort: "caf_aanroep",
        naam: "load",
        eerste: String(args[0]?.media?.contentId ?? "").slice(0, 120),
        titel: String(args[0]?.media?.metadata?.title ?? "").slice(0, 80),
        hast_voor: voor?.hast ?? null,
        op: doel === pm ? "object" : "prototype",
        tijd: new Date().toISOString(),
      });
      for (const ms of [300, 1500, 5000]) setTimeout(() => kijkCaf(`na load ${ms}`), ms);
      return echt.apply(this, args);
    };
    omhulsel.domotiappBewaakt = true;
    doel.load = omhulsel;
  }
  const soorten = window.cast?.framework?.events?.EventType ?? {};
  for (const sleutel of MEDIA_EVENTS) {
    try {
      pm.addEventListener?.(soorten[sleutel] ?? sleutel, () => {
        proef({ soort: "caf_media", type: sleutel, hast: cafStand(cafCtx())?.hast ?? null, tijd: new Date().toISOString() });
        setTimeout(() => kijkCaf(`na ${sleutel}`), 500);
      });
    } catch {
      // een type dat deze versie van Cast niet kent
    }
  }
}

function bewaakCaf() {
  const ctx = cafCtx();
  if (!ctx) return;
  for (const naam of ["stop", "removeCustomMessageListener"]) {
    const echt = ctx[naam];
    if (typeof echt !== "function" || echt.domotiappBewaakt) continue;
    const omhulsel = function (...args) {
      proef({ soort: "caf_aanroep", naam, eerste: String(args[0] ?? "").slice(0, 120), stapel: stapel(), tijd: new Date().toISOString() });
      return echt.apply(this, args);
    };
    omhulsel.domotiappBewaakt = true;
    ctx[naam] = omhulsel;
  }
  for (const type of CAF_EVENTS) {
    try {
      ctx.addEventListener?.(type, (e) => {
        proef({ soort: "caf_event", type, reden: String(e?.reason ?? e?.isStandby ?? e?.isVisible ?? e?.senderId ?? "").slice(0, 120), tijd: new Date().toISOString() });
        setTimeout(() => kijkCaf(type), 500);
      });
    } catch {
      // een type dat deze versie van Cast niet kent
    }
  }
  bewaakSpeler(ctx);
  setInterval(() => kijkCaf("minuut"), CAF_KIJK_MS);
  // De eerste twee minuten vaker: daar verdween hast op de Hub (sinds 0.164.0).
  const snel = setInterval(() => kijkCaf("snel"), CAF_SNEL_MS);
  setTimeout(() => clearInterval(snel), CAF_SNEL_DUUR_MS);
  // Eerst als de verbinding met Home Assistant er is; meldStart wacht daar ook op.
  const eerste = (poging = 0) => (hassNu()?.connection ? kijkCaf("start") : poging < 60 && setTimeout(() => eerste(poging + 1), 1000));
  eerste();
}

/**
 * Stoppen op verzoek van `cast_herstel` of (sinds 0.170.0) `cast_stop`: ook als de pagina zichtbaar is, want daar is het
 * verzoek voor. De reden komt uit het verzoek (`herstel` of `nacht`).
 */
function stopOpVerzoek(reden) {
  if (gestopt) return;
  gestopt = true;
  castStand.gestopt = true;
  stuur("gestopt", { reden: stopReden(reden) });
  stopApp();
}

/**
 * Na een herverbinding: `stand: verbonden`. Vlak na een herstart kent Home Assistant onze commando's nog niet
 * (valkuil 28); dan elke 5 s opnieuw, twee minuten lang.
 */
function meldVerbonden(hass, poging = 0) {
  hass?.connection
    ?.sendMessagePromise({
      type: "domotiapp_lovelace/cast",
      stand: "verbonden",
      pad: String(location.pathname).slice(0, 200),
      // Sinds 0.169.0: een verborgen pagina krijgt geen nagezonden verbonden (tikproef.py).
      zichtbaarheid: document.visibilityState,
    })
    .catch((fout) => {
      if (nogNietGereed(fout) && poging < 24) setTimeout(() => meldVerbonden(hassNu() ?? hass, poging + 1), 5000);
    });
}

function volgHerstel() {
  const abo = new BlijvendAbonnement({ type: "domotiapp_lovelace/cast_volg" }, (bericht) => {
    const eigen = cafStand(cafCtx())?.sessie ?? null;
    proef({ soort: "caf_verzoek", gevraagd: String(bericht?.stop ?? "").slice(0, 80), eigen, tijd: new Date().toISOString() });
    if (moetStoppen(bericht, eigen)) stopOpVerzoek(bericht?.reden);
  });
  const begin = (poging = 0) => {
    const hass = hassNu();
    if (!hass?.connection) {
      if (poging < 60) setTimeout(() => begin(poging + 1), 1000);
      return;
    }
    abo.start(hass);
    // Na een herstart van Home Assistant komt de verbinding terug, maar het abonnement niet (valkuil 70).
    hass.connection.addEventListener?.("ready", () => {
      abo.start(hassNu() ?? hass);
      meldVerbonden(hassNu() ?? hass);
    });
  };
  begin();
}

function start() {
  castStand.actief = true;
  if (document.visibilityState === "visible") zichtbaarSinds = Date.now();
  verberg();
  const kijk = () => {
    if (!document.body) return;
    new MutationObserver(verberg).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) kijk();
  else document.addEventListener("DOMContentLoaded", kijk, { once: true });
  setInterval(verberg, ZOEK_MS);
  document.addEventListener("visibilitychange", meld, true);
  window.addEventListener("pagehide", meld, true);
  document.addEventListener("freeze", meld, true);
  // Vóór de frontend zelf (capture op window): "Verbinding verbroken" en "Opstarten afronden" niet op dit scherm.
  window.addEventListener(
    "hass-notification",
    (e) => {
      if (!stilHouden(e.detail)) return;
      e.stopImmediatePropagation();
      castStand.stil += 1;
    },
    true
  );
  window.addEventListener("domotiapp-scherm-dicht", meldNaSluiten);
  meldStart();
  bewaakCaf();
  volgHerstel();
}

if (typeof navigator !== "undefined" && typeof document !== "undefined" && isCastOntvanger(navigator.userAgent)) start();
