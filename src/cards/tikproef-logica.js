/**
 * De tikproef: wat een scherm met een aanraking doet, als events in Home Assistant.
 *
 * Gevraagd op 11 december 2026, via de beheersessie. Op een Nest Hub (2e generatie) met Home Assistant Cast werkt scrollen,
 * maar doet een tik niets, ook niet op een kaart van Home Assistant zelf. De eigenaar: "ik wil dat het werkt of een andere
 * oplossing". Niemand hoeft naar de Hub te kijken om te weten wat daar aankomt: de kaart stuurt elke gebeurtenis als event
 * `domotiapp_proef` naar Home Assistant, en de beheersessie leest dat uit.
 *
 * Wat de proef moet uitwijzen:
 *
 * - **Komen `touchend` of `pointerup` aan en `click` niet?** Dan kunnen de kaarten op de Hub op het loslaten reageren.
 * - **Ligt er een onzichtbare laag over het scherm?** De ontvanger van Cast zet volgens een gids op een Nest Hub een element
 *   `touch-controls` over de pagina. Met `verberg_touch_controls` zet de kaart elk zo'n element op `display: none`, ook in
 *   een shadow root. Zo is de volgorde van de events voor en na te vergelijken.
 * - **Merkt de pagina dat hij weggeveegd wordt?** `visibilitychange` en `pagehide`, zodat later een kaart kan melden dat
 *   het dashboard weg is.
 *
 * Geen DOM: dit hoort in een gewone Node-test.
 */

/** Het event op de bus van Home Assistant. */
export const EVENT_TYPE = "domotiapp_proef";

/** Waar de kaart naar luistert, op `window` in de capture-fase. */
export const AANRAKING = ["touchstart", "touchmove", "touchend", "touchcancel"];
export const AANWIJZER = ["pointerdown", "pointermove", "pointerup", "pointercancel"];
export const MUIS = ["mousedown", "mouseup", "click", "contextmenu"];
export const OVERIG = ["wheel", "keydown", "scroll"];
/** Op `document` of `window`, over de pagina zelf. */
export const PAGINA = ["visibilitychange", "pagehide", "pageshow", "focus", "blur", "freeze", "resume"];

/** Bewegingen komen tientallen keren per veeg: alleen de eerste per gebaar gaat mee, en het aantal staat bij het einde. */
const BEWEGING = new Set(["touchmove", "pointermove", "scroll", "wheel"]);
const BEGIN = new Set(["touchstart", "pointerdown", "mousedown"]);
const EINDE = new Set(["touchend", "touchcancel", "pointerup", "pointercancel", "click", "mouseup"]);

/** Na zoveel milliseconden stilte begint een nieuw gebaar, ook zonder einde (een veeg waarvan het einde nooit kwam). */
export const GEBAAR_STIL_MS = 1200;

/**
 * Houdt de gebaren bij: het nummer van de aanraking, en welke bewegingen al gemeld zijn.
 *
 * `zie(soort, tijd)` zegt of het event mee moet, met welk nummer, en hoeveel bewegingen er sinds de laatste melding
 * waren (`bewegingen`, alleen bij een einde).
 */
export class Gebaren {
  constructor() {
    this.nr = 0;
    this.laatst = -Infinity;
    this.gemeld = new Set();
    this.geteld = 0;
  }

  zie(soort, tijd) {
    const stil = tijd - this.laatst > GEBAAR_STIL_MS;
    // Een nieuw gebaar: bij het eerste begin na stilte, of bij een beweging na stilte (scrollen zonder touchstart).
    if (stil && (BEGIN.has(soort) || BEWEGING.has(soort) || EINDE.has(soort))) this.nieuw_();
    this.laatst = tijd;

    if (BEWEGING.has(soort)) {
      this.geteld += 1;
      if (this.gemeld.has(soort)) return { stuur: false, nr: this.nr };
      this.gemeld.add(soort);
      return { stuur: true, nr: this.nr };
    }
    if (EINDE.has(soort)) {
      const bewegingen = this.geteld;
      return { stuur: true, nr: this.nr, bewegingen };
    }
    return { stuur: true, nr: this.nr };
  }

  nieuw_() {
    this.nr += 1;
    this.gemeld.clear();
    this.geteld = 0;
  }
}

/** Een element kort beschreven: `ha-tile-card`, `div.card`, `button#knop`. */
export function beschrijf(el) {
  if (!el || typeof el !== "object") return "";
  if (el.nodeType === 9) return "document";
  // Een shadow root zegt niets; zijn host staat er vlak boven.
  if (el.nodeType === 11) return "";
  if (el === el.window) return "window";
  const tag = String(el.localName ?? el.tagName ?? el.nodeName ?? "").toLowerCase();
  if (!tag) return "";
  const id = el.id ? `#${el.id}` : "";
  const klas = typeof el.className === "string" && el.className.trim() ? `.${el.className.trim().split(/\s+/)[0]}` : "";
  return `${tag}${id}${klas}`;
}

/** De eerste paar elementen van `composedPath()`, van binnen naar buiten, met de tags die iets zeggen. */
export function pad(pad, max = 4) {
  return (pad ?? [])
    .map(beschrijf)
    .filter((s) => s && s !== "window" && s !== "document" && s !== "html" && s !== "body" && s !== "slot")
    .slice(0, max)
    .join(" < ");
}

/**
 * De gegevens van één event voor de bus. Alleen wat telt, en klein: de bus van Home Assistant is geen logboek.
 *
 * @param {object} e het event (of iets wat erop lijkt)
 * @param {{nr: number, bewegingen?: number}} gebaar uit `Gebaren.zie`
 * @param {{tijd: string, zichtbaar: string, verborgen: number}} stand
 */
export function gegevens(e, gebaar, stand) {
  const d = { soort: e.type, tijd: stand.tijd, nr: gebaar.nr, echt: e.isTrusted === true, zichtbaar: stand.zichtbaar };
  if (e.pointerType) d.aanwijzer = e.pointerType;
  const t = e.changedTouches?.[0] ?? e.touches?.[0];
  const x = t?.clientX ?? e.clientX;
  const y = t?.clientY ?? e.clientY;
  if (Number.isFinite(x) && Number.isFinite(y)) {
    d.x = Math.round(x);
    d.y = Math.round(y);
  }
  if (e.touches) d.vingers = e.touches.length;
  if (gebaar.bewegingen != null) d.bewegingen = gebaar.bewegingen;
  if (e.cancelable === false) d.annuleerbaar = false;
  if (e.defaultPrevented) d.tegengehouden = true;
  const p = pad(typeof e.composedPath === "function" ? e.composedPath() : e.target ? [e.target] : []);
  if (p) d.doel = p;
  if (e.key) d.toets = e.key;
  if (stand.verborgen) d.touch_controls_verborgen = stand.verborgen;
  return d;
}

/** Een regel voor het logboek op de kaart zelf: "3 touchend 412,180 (12 bewegingen)". */
export function regel(d) {
  const xy = d.x != null ? ` ${d.x},${d.y}` : "";
  const extra = d.bewegingen ? ` (${d.bewegingen}×)` : "";
  return `${d.nr} ${d.soort}${d.aanwijzer ? `/${d.aanwijzer}` : ""}${xy}${extra}`;
}

/**
 * Elk element met tag `tag` in `wortel`, ook in open shadow roots, met een plafond.
 * Dichte shadow roots zijn niet te bereiken; dat zegt de kaart dan ook niet te kunnen.
 */
export function zoekDiep(wortel, tag, plafond = 20000) {
  const gevonden = [];
  const stapel = [wortel];
  let bekeken = 0;
  while (stapel.length && bekeken < plafond) {
    const knoop = stapel.pop();
    bekeken += 1;
    if (!knoop) continue;
    if (String(knoop.localName ?? "").toLowerCase() === tag) gevonden.push(knoop);
    if (knoop.shadowRoot) stapel.push(knoop.shadowRoot);
    const kinderen = knoop.children ?? [];
    for (let i = kinderen.length - 1; i >= 0; i -= 1) stapel.push(kinderen[i]);
  }
  return gevonden;
}

/**
 * De kanalen naar Home Assistant, op volgorde (sinds 0.153.1).
 *
 * - `eigen`: het commando van deze integratie, dat iedere ingelogde gebruiker mag (`tikproef.py`). Op de Nest Hub is de
 *   gebruiker van Cast geen beheerder, en daar gaf `fire_event` "Unauthorized".
 * - `fire_event`: voor een integratie van vóór 0.153.1 (`unknown_command`); alleen voor een beheerder.
 * - `system_log`: de dienst `system_log.write`, die ook een gewone gebruiker mag. Dan staat het als waarschuwing van
 *   `domotiapp.tikproef` in het systeemlog, met de gegevens als JSON achter de naam van het event.
 */
export const KANALEN = ["eigen", "fire_event", "system_log"];

/** Het bericht voor de websocket over `kanaal`. */
export function bericht(kanaal, d) {
  if (kanaal === "eigen") {
    const plat = {};
    for (const [k, v] of Object.entries(d)) plat[k] = typeof v === "string" ? v.slice(0, 600) : v;
    return { type: "domotiapp_lovelace/tikproef", gegevens: plat };
  }
  if (kanaal === "fire_event") return { type: "fire_event", event_type: EVENT_TYPE, event_data: d };
  return {
    type: "call_service",
    domain: "system_log",
    service: "write",
    service_data: { message: `${EVENT_TYPE} ${JSON.stringify(d)}`, logger: "domotiapp.tikproef", level: "warning" },
  };
}

/** Het kanaal na `kanaal`, of null als er geen meer is. */
export const volgendKanaal = (kanaal) => KANALEN[KANALEN.indexOf(kanaal) + 1] ?? null;

/** Waar de kaart begint: `kanaal` uit de config als hij bestaat, anders het eerste. */
export const beginKanaal = (kanaal) => (KANALEN.includes(kanaal) ? kanaal : KANALEN[0]);
