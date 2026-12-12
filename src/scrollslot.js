/**
 * Het scrollen van de pagina vastzetten zolang er een scherm overheen ligt.
 *
 * ## Waarom `overscroll-behavior` op de lijsten niet genoeg was
 *
 * Het zoekscherm hangt in `document.body` en is `position: fixed`. Zijn LIJSTEN
 * scrollen en die hebben `overscroll-behavior: contain`, dus daar houdt het op.
 * Maar de laag eronder -- het volle scherm met de kop, de tabbladen en de lege
 * ruimte -- scrollt zelf niet. Scroll je dáár, dan is er niets om te scrollen en
 * gaat de beweging naar de eerstvolgende scrollbare voorouder. Dat is de pagina,
 * en dus zag je Home Assistant achter het scherm langsschuiven.
 *
 * Dat het de PAGINA is en niet een kader binnen Home Assistant, volgt uit waar
 * we hangen: onze voorouder is `body`, dus is het venster de enige die de
 * beweging kan overnemen.
 *
 * ## Waarom `position: fixed` en niet alleen `overflow: hidden`
 *
 * `overflow: hidden` op de body houdt Safari op iOS niet tegen; die scrollt de
 * pagina alsnog. `position: fixed` doet dat wel, maar haalt de pagina uit de
 * stroom en dus springt hij naar boven -- vandaar dat de scrollpositie bewaard
 * wordt en bij het loslaten teruggezet.
 *
 * ## Per eigenschap, met `!important` erbij (sinds 0.160.0)
 *
 * Op een Nest Hub (Home Assistant Cast) zet de ontvanger van Home Assistant
 * `overflow-y: auto !important` in de stijl van de body, tegen een stijlblad van
 * Cast zelf dat de body op `overflow: hidden` zet. Tot 0.160.0 bewaarde dit
 * `body.style.overflow`: de verkorte vorm, en die leest leeg als alleen
 * `overflow-y` er staat. Bij het loslaten werd `overflow = ""` gezet, en dat wist
 * ook `overflow-y`. Daarna won het stijlblad van Cast, en scrolde het dashboard
 * niet meer: de eigenaar, 11 december 2026, "als ik zoeken doe in de mediakaart
 * en dan kruisje klik kan ik niet meer scrollen". Daarom gaat alles hier per
 * losse eigenschap, met zijn prioriteit, en wat leeg was wordt weggehaald.
 *
 * ## Twee schermen tegelijk
 *
 * Ligt er al een slot op (een vlag op de body), dan doet dit niets en geeft het
 * een lege sleutel terug. Anders zou het tweede scherm `position: fixed` als
 * "oorspronkelijke waarde" bewaren en de pagina bij het sluiten vast laten
 * staan -- een dashboard dat niet meer scrollt, zonder foutmelding.
 */

const VLAG = "dacScrollSlot";

/** De stijlen die we overschrijven, en dus eerst moeten onthouden. Losse eigenschappen, nooit `overflow` zelf. */
const VELDEN = ["position", "top", "left", "right", "width", "overflow-x", "overflow-y"];

/** Wat er nu staat, met `!important` erbij. */
const lees = (stijl, veld) => [stijl.getPropertyValue(veld), stijl.getPropertyPriority(veld)];

/**
 * Zet het scrollen vast.
 *
 * @returns {() => void} de sleutel: aanroepen geeft het scrollen weer vrij, op
 *   de plek waar de bezoeker was. Twee keer aanroepen mag.
 */
export function zetScrollSlot(doc = globalThis.document, win = globalThis.window) {
  const body = doc?.body;
  const stijl = body?.style;
  if (!stijl?.setProperty || body.dataset?.[VLAG]) return () => {};

  const y = win?.scrollY ?? doc.documentElement?.scrollTop ?? 0;
  const bewaard = VELDEN.map((veld) => [veld, ...lees(stijl, veld)]);
  if (body.dataset) body.dataset[VLAG] = "1";

  stijl.setProperty("position", "fixed");
  stijl.setProperty("top", `-${y}px`);
  stijl.setProperty("left", "0");
  stijl.setProperty("right", "0");
  stijl.setProperty("width", "100%");
  stijl.setProperty("overflow-x", "hidden");
  stijl.setProperty("overflow-y", "hidden");

  let los = false;
  return () => {
    if (los) return;
    los = true;
    for (const [veld, waarde, prioriteit] of bewaard) {
      if (waarde) stijl.setProperty(veld, waarde, prioriteit);
      else stijl.removeProperty(veld);
    }
    if (body.dataset) delete body.dataset[VLAG];
    win?.scrollTo?.(0, y);
  };
}
