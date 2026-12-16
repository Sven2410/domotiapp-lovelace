/**
 * Home Assistant Cast op een scherm met aanraking, zoals een Nest Hub: de rekenkant (sinds 0.154.0). Zie `cast.js`.
 *
 * Gemeten op de Nest Hub (2e generatie) van de eigenaar met de tikproef (0.153.1), 11 december 2026:
 * - het start-event zei: `touch_controls: 1`, 1024 × 600, dpr 1, `cast: true`, en een user agent met `CrKey/1.56`;
 * - bij elke tik kwam de hele reeks binnen (pointerdown tot click), allemaal `echt`, maar allemaal met als doel
 *   `div.touch-layer < touch-controls`. De ontvanger van Cast legt die laag over de pagina, en een tik komt dus nooit bij
 *   een kaart, ook niet bij een kaart van Home Assistant zelf;
 * - een veeg gaat wel door: scrollen werkte al;
 * - bij het sluiten van de sessie kwamen `blur`, `visibilitychange` (hidden) en `pagehide`, allemaal echt.
 *
 * Geen DOM: dit hoort in een gewone Node-test.
 */

/** Draait deze pagina in een ontvanger van Cast? Alle Cast-toestellen zetten `CrKey/` in hun user agent. */
export const isCastOntvanger = (ua) => /\bCrKey\//.test(String(ua ?? ""));

/** De laag van de ontvanger die de tikken opvangt. */
export const LAAG = "touch-controls";

/** Wat de pagina doet, als `stand` in het event `domotiapp_cast`. */
export const STANDEN = ["zichtbaar", "verborgen", "weg", "gestopt", "start", "verbonden"];

/**
 * Na hoeveel milliseconden aan een stuk verborgen de bundel de app van Cast zelf stopt (sinds 0.156.0).
 *
 * Op de Nest Hub leeft de app na wegvegen anders verborgen door, en een `cast.show_lovelace_view` toont het dashboard dan in
 * die verborgen pagina. Gemeten op 12 december 2026, 00:22 en 00:25: verborgen, tien seconden later `gestopt`, en de
 * automatisering zette het dashboard zichtbaar terug. Tien seconden laat een korte onderbreking ("Hey Google") met rust.
 */
export const STOP_NA_MS = 10000;

/**
 * Hoe lang de pagina zichtbaar moet zijn geweest voordat verbergen tot stoppen leidt (sinds 0.157.0).
 *
 * Een pagina die verborgen begint of net zichtbaar werd, stopt niet: anders zet een automatisering hem terug, begint hij
 * verborgen, en stopt hij weer, zonder eind.
 */
export const ZICHTBAAR_MIN_MS = 5000;

/** Mag verbergen nu tot stoppen leiden? Alleen als de pagina daarvoor minstens `ZICHTBAAR_MIN_MS` zichtbaar was. */
export const magStoppen = ({ zichtbaarSinds, nu }) => zichtbaarSinds != null && nu - zichtbaarSinds >= ZICHTBAAR_MIN_MS;

/**
 * Wat te doen bij verbergen en bevriezen (sinds 0.157.0).
 *
 * - `timer`: na `STOP_NA_MS` stoppen als de pagina dan nog verborgen is (zoals 0.156.0);
 * - `meteen`: bij `freeze`, als verbergen mocht stoppen. Bevriest de Hub de pagina voordat de timer afloopt, dan loopt hij
 *   nooit af. Gezien op 12 december om 00:15, bij een pagina die vlak na een herstart van Home Assistant begon: na 80
 *   seconden nog geen `gestopt`. `freeze` komt nog vóór het bevriezen, en dan draait de code nog;
 * - `niets`.
 */
export function bijVerbergen({ soort, mag }) {
  if (!mag) return "niets";
  if (soort === "freeze") return "meteen";
  if (soort === "visibilitychange") return "timer";
  return "niets";
}

/** De stand bij een event van de pagina, of null als het er niet een is. */
/**
 * Meldingen van Home Assistant die een Cast-scherm niet toont (sinds 0.169.0). Tijdens een herstart stond onderin de Hub
 * "Verbinding verbroken", en de eigenaar veegde daarom de pagina weg (16 december 2026, 22:22). De pagina verbindt sinds
 * 0.165.0 zelf opnieuw, en aanraken kan hij op dat moment niet. Het zijn de id's van de frontend zelf
 * (`showToast(this, {id: "connection-lost"})` en `"server-startup"`); een gewone melding, zoals een actie die mislukt,
 * blijft staan.
 */
export const STILLE_MELDINGEN = ["connection-lost", "server-startup"];
export const stilHouden = (detail) => STILLE_MELDINGEN.includes(detail?.id);

export function standBij(soort, zichtbaarheid) {
  if (soort === "pagehide") return "weg";
  if (soort === "visibilitychange") return zichtbaarheid === "hidden" ? "verborgen" : "zichtbaar";
  return null;
}

/**
 * Het kanaal van Home Assistant in het framework van Cast (sinds 0.162.0).
 *
 * Op de Nest Hub van de eigenaar (12 december 2026) ging het mis tijdens één en dezelfde sessie (`3f90580d`). Om 08:37
 * kwamen `connect` en de show nog binnen op `urn:x-cast:com.nabucasa.hast`. Daarna meldde de Hub dat kanaal niet meer, en
 * antwoordde de pagina er ook niet meer op (de proef van `cast_herstel` om 09:31). Intussen draaide hij gewoon door: de
 * timer van 9 minuten van de ontvanger liep ononderbroken. Daarom kijkt de pagina nu zelf, en meldt hij elke verandering:
 * welke namespaces het framework zegt te hebben, de sessie, de zenders, stand-by en zichtbaarheid volgens Cast. Plus elk
 * systeemevent van Cast, en elke aanroep van `stop` of `removeCustomMessageListener`, met de stapel erbij.
 */
export const HAST = "urn:x-cast:com.nabucasa.hast";
export const CAF_KIJK_MS = 60000;
/** De systeemevents van Cast die we doorgeven (`cast.framework.system.EventType`). */
export const CAF_EVENTS = [
  "ready",
  "shutdown",
  "senderconnected",
  "senderdisconnected",
  "error",
  "visibilitychanged",
  "standbychanged",
  "feedbackstarted",
];

const veilig = (f) => {
  try {
    return f();
  } catch {
    return null;
  }
};

/** Een platte stand van het framework, of null zonder framework. Alles wat gooit wordt null. */
export function cafStand(ctx) {
  if (!ctx) return null;
  const app = veilig(() => ctx.getApplicationData?.());
  const ns = Array.isArray(app?.namespaces) ? app.namespaces : null;
  const zenders = veilig(() => ctx.getSenders?.());
  return {
    soort: "caf",
    namespaces: ns ? ns.join(" ") : null,
    hast: ns ? ns.includes(HAST) : null,
    sessie: app?.sessionId ?? null,
    zenders: Array.isArray(zenders) ? zenders.length : null,
    klaar: veilig(() => ctx.isSystemReady?.()) ?? null,
    standby: veilig(() => ctx.getStandbyState?.()) ?? null,
    cast_zicht: veilig(() => ctx.getVisibilityState?.()) ?? null,
  };
}

/** Is deze stand anders dan de vorige? De eerste is altijd nieuws. */
export function cafAnders(vorige, nu) {
  if (!nu) return false;
  if (!vorige) return true;
  return Object.keys(nu).some((k) => nu[k] !== vorige[k]);
}

/**
 * Moet deze pagina stoppen op dit bericht van `domotiapp_lovelace/cast_volg` (sinds 0.163.0)? Alleen als de sessie
 * gelijk is aan de eigen sessie van het framework van Cast. Zonder eigen sessie nooit: dan weten we niet of het ons
 * bedoelt, en stoppen zonder dat het gevraagd is haalt het dashboard van het scherm.
 */
/** De reden van een stop op verzoek (sinds 0.170.0): `nacht` van cast_stop, anders `herstel` (ook van een oudere server). */
export const stopReden = (reden) => (reden === "nacht" ? "nacht" : "herstel");

export const moetStoppen = (bericht, eigenSessie) =>
  typeof bericht?.stop === "string" && bericht.stop !== "" && typeof eigenSessie === "string" && bericht.stop === eigenSessie;

/**
 * Sinds 0.164.0: in een verse sessie op de Hub verdween hast binnen een minuut uit `getApplicationData().namespaces`, zonder
 * systeemevent en zonder `removeCustomMessageListener` (12 december, 10:46:32 met, 10:47:32 zonder). Het vermoeden: de
 * media-LOAD van `playDummyMedia` in de ontvanger van Home Assistant, die direct na het tonen van het dashboard komt en
 * daarna elke 9 minuten. Daarom de eerste twee minuten elke 2 seconden kijken, elke `load` van de playerManager melden met
 * de stand ervoor, en de mediaevents rond het laden.
 */
export const CAF_SNEL_MS = 2000;
export const CAF_SNEL_DUUR_MS = 120000;
/** Mediaevents van Cast (`cast.framework.events.EventType`), op de sleutel; de waarde komt uit het framework zelf. */
export const MEDIA_EVENTS = ["REQUEST_LOAD", "LOAD_START", "PLAYER_LOAD_COMPLETE", "REQUEST_STOP", "MEDIA_FINISHED", "ERROR"];
