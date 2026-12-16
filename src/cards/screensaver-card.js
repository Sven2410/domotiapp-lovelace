/**
 * De screensaver (sinds 0.158.0): na een tijd zonder aanraking een grote klok over het hele scherm.
 *
 * Gevraagd door de eigenaar, 11 en 12 december 2026, via de beheersessie, voor de Nest Hub in de slaapkamer (1024 × 600, Home
 * Assistant Cast): "net zo als de wall tablet", "lovelace moet dan een grote klok tonen", "maak de screensaver met grote klok
 * nu ook". Het rekenwerk staat in `screensaver-logica.js`.
 *
 * ```yaml
 * type: custom:domotiapp-screensaver-card
 * wacht: 60                  # seconden zonder aanraking
 * weer: weather.thuis        # optioneel: klein onder de datum
 * nacht_van: "22:00"         # optioneel: een venster waarin hij dimmer is...
 * nacht_tot: "07:00"
 * nacht_entiteit: input_boolean.slaapstand   # ...of een entiteit (aan is nacht); die gaat voor
 * nacht_als: aan             # sinds 0.169.0: of `uit`, voor een lamp (de lamp uit is nacht)
 * helderheid: 80             # procent, overdag
 * nacht_helderheid: 35       # procent, 's nachts (sinds 0.169.0 vanaf 1)
 * alleen_cast: false         # true: alleen op een Cast-scherm (Nest Hub)
 * ```
 *
 * HOE HIJ OP HET DASHBOARD STAAT
 *
 * Onzichtbaar. Net als de navigatiebalk haalt de kaart zijn vak uit het raster (`voorouders.js`), en staat hij alleen in de
 * bewerkmodus en in de editor als een regel, met een knop Nu tonen. Daar slaat hij ook niet aan.
 *
 * DE LAAG
 *
 * Hangt aan `document.body` (valkuil 34), over alles heen, pikzwart (`#000`, sinds 0.169.0). 's Nachts alleen een kleinere,
 * grijze klok, zonder datum en weer (de eigenaar: "Bij google merk je niet dat het scherm aan is"). De klok staat op de tijd van Home Assistant (`wandklok.js`),
 * met de datum en eventueel het weer eronder. Elke minuut schuift alles een paar pixels, tegen inbranden.
 *
 * - **Eén tik sluit hem, en die tik gaat niet door naar de kaart eronder.** De laag vangt `pointerdown` en `touchstart`, en
 *   blijft daarna nog een halve seconde liggen (onzichtbaar) om de `touchend`, de `mouseup` en de `click` van diezelfde tik op
 *   te vangen.
 * - **Een verborgen pagina bevriest op de Hub** (zie `cast-logica.js`). De klok rekent daarom bij elk tekenen opnieuw, en
 *   tekent meteen als de pagina weer zichtbaar wordt; niet pas bij de volgende minuut.
 * - **Eén laag per pagina,** ook met de kaart op twee views: de laatste die aanhaakt is de baas.
 */

import { DacCard, registerCard, registerEditor } from "../base.js";
import { DacEditor, sel } from "../editor/base.js";
import { attrsOf, fmtNumber, isDead, localizeState, stateOf } from "../ha.js";
import { resolve, weatherIcon } from "../icons.js";
import { nt, t } from "../taal.js";
import { sheet, tokens } from "../theme.js";
import { isCastOntvanger } from "../cast-logica.js";
import { inBewerker, sectieVakVan, sectieVan, vakVan } from "../voorouders.js";
import { naarWand } from "../wandklok.js";
import { datumTekst, helderheid, isNacht, klokTekst, totVolgendeMinuut, verschuiving, wachtMs } from "./screensaver-logica.js";

const CARD_TYPE = "domotiapp-screensaver-card";
const EDITOR_TYPE = "domotiapp-screensaver-card-editor";

/** Wat telt als iemand die iets doet. Op `window`, in de capture-fase. */
const ACTIVITEIT = ["pointerdown", "pointermove", "touchstart", "touchmove", "wheel", "keydown", "scroll"];
/** Wat de laag opvangt van de tik die hem sluit. */
const OPVANGEN = ["touchend", "pointerup", "mouseup", "click", "contextmenu"];
const NA_SLUITEN_MS = 500;

/* ------------------------------------------------------------------ de laag */

const laagCss = /* css */ `
  :host {
    ${tokens}
    position: fixed; inset: 0; z-index: 2147483000;
    /* Pikzwart, ook overdag (sinds 0.169.0): een LCD laat dan het minst licht door. Met --dac-bg was in een donkere kamer
       de hele rechthoek van de Hub te zien. */
    display: block; background: #000;
    font-family: var(--dac-font);
    color: var(--dac-ink);
    -webkit-font-smoothing: antialiased;
    cursor: none; user-select: none; -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
    touch-action: none;
    opacity: 0; transition: opacity 600ms ease;
  }
  :host([zichtbaar]) { opacity: 1; }
  :host([sluit]) { opacity: 0; transition-duration: 150ms; }
  .vak {
    position: absolute; inset: 0;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: min(2vh, 14px);
    opacity: var(--helder, .8);
    transform: translate(var(--x, 0px), var(--y, 0px));
    transition: transform 2s ease, opacity 2s ease;
  }
  .klok {
    /* Dik, zoals Google (sinds 0.169.0; was 200). De eigenaar: "En ik wil de letters dik hebben net als google". */
    font-size: min(30vw, 46vh); font-weight: 500; line-height: 1; letter-spacing: -.02em;
    font-variant-numeric: tabular-nums;
  }
  .datum { font-size: min(4.2vw, 6.5vh); font-weight: 400; color: var(--dac-ink-2); }
  .weer {
    display: flex; align-items: center; gap: .4em;
    font-size: min(3.6vw, 5.6vh); font-weight: 400; color: var(--dac-ink-2);
  }
  .weer[hidden] { display: none; }
  .weer .icon, .weer ha-icon { width: 1.2em; height: 1.2em; --mdc-icon-size: 1.2em; }
  /* De nachtvorm (sinds 0.169.0), zoals Google het 's nachts doet. De eigenaar: "Bij google merk je niet dat het scherm aan
     is". Alleen een kleinere, grijze klok; geen datum en geen weer, want alles wat licht geeft telt. */
  :host([nacht]) .klok { font-size: min(17vw, 26vh); color: rgba(var(--dac-tint), .6); }
  :host([nacht]) .datum, :host([nacht]) .weer { display: none; }
  @media (prefers-reduced-motion: reduce) {
    :host, .vak { transition: none; }
  }
`;

class Laag {
  constructor() {
    this.el = document.createElement("domotiapp-screensaver");
    const root = this.el.attachShadow({ mode: "open" });
    root.adoptedStyleSheets = [sheet(laagCss)];
    root.innerHTML = `<div class="vak"><div class="klok"></div><div class="datum"></div><div class="weer" hidden><span class="ico"></span><span class="tekst"></span></div></div>`;
    this.$ = (s) => root.querySelector(s);
    this.minuut = 0;
    this.open = false;
    const sluit = (e) => {
      e.preventDefault?.();
      e.stopPropagation();
      this.sluit_();
    };
    for (const soort of ["pointerdown", "touchstart", "mousedown", "keydown", "wheel"]) {
      this.el.addEventListener(soort, sluit, { passive: false });
    }
    // De rest van dezelfde tik: tegenhouden, zodat hij niet doorgaat naar de kaart eronder.
    for (const soort of OPVANGEN) {
      this.el.addEventListener(soort, (e) => { e.preventDefault?.(); e.stopPropagation(); }, { passive: false });
    }
    this.zichtbaarheid_ = () => {
      if (document.visibilityState === "visible" && this.open) this.teken_();
    };
  }

  toon(kaart) {
    this.kaart = kaart;
    clearTimeout(this.weg_);
    this.el.removeAttribute("sluit");
    if (!this.el.isConnected) document.body.appendChild(this.el);
    this.open = true;
    this.teken_();
    requestAnimationFrame(() => this.el.setAttribute("zichtbaar", ""));
    document.addEventListener("visibilitychange", this.zichtbaarheid_, true);
  }

  /** Sluiten: meteen onzichtbaar, maar nog even liggen om de rest van de tik op te vangen. */
  sluit_() {
    if (!this.open) return;
    this.open = false;
    clearTimeout(this.tik_);
    this.el.setAttribute("sluit", "");
    this.el.removeAttribute("zichtbaar");
    document.removeEventListener("visibilitychange", this.zichtbaarheid_, true);
    this.weg_ = setTimeout(() => this.el.remove(), NA_SLUITEN_MS);
    this.kaart?.gesloten_();
  }

  /** Weg zonder op te vangen: de kaart is van de pagina af, of de bewerkmodus ging aan. */
  weg() {
    this.open = false;
    clearTimeout(this.tik_);
    clearTimeout(this.weg_);
    document.removeEventListener("visibilitychange", this.zichtbaarheid_, true);
    this.el.remove();
  }

  /** Alles opnieuw uitrekenen en tekenen, en de volgende minuut plannen. */
  teken_() {
    clearTimeout(this.tik_);
    const kaart = this.kaart;
    if (!this.open || !kaart) return;
    const c = kaart.config;
    const hass = kaart.hass;
    const wand = naarWand(new Date(), hass?.config?.time_zone);
    const nacht = isNacht(c, wand, c.nacht_entiteit ? stateOf(hass, c.nacht_entiteit)?.state : undefined);
    this.el.toggleAttribute("nacht", nacht);
    this.$(".klok").textContent = klokTekst(wand);
    this.$(".datum").textContent = datumTekst(wand);
    this.tekenWeer_(c, hass);
    const vak = this.$(".vak");
    vak.style.setProperty("--helder", String(helderheid(c, nacht)));
    const { x, y } = verschuiving(this.minuut++);
    vak.style.setProperty("--x", `${x}px`);
    vak.style.setProperty("--y", `${y}px`);
    this.tik_ = setTimeout(() => this.teken_(), totVolgendeMinuut(Date.now()));
  }

  tekenWeer_(c, hass) {
    const vak = this.$(".weer");
    const st = c.weer ? stateOf(hass, c.weer) : null;
    if (!st || isDead(st)) {
      vak.hidden = true;
      return;
    }
    const a = attrsOf(hass, c.weer);
    const eenheid = a.temperature_unit ?? hass?.config?.unit_system?.temperature ?? "°C";
    const icoon = weatherIcon(st.state);
    const ico = this.$(".weer .ico");
    if (ico.dataset.icon !== icoon) {
      ico.dataset.icon = icoon;
      ico.innerHTML = resolve(icoon, "cloud");
    }
    const graden = a.temperature == null ? "" : `${fmtNumber(hass, a.temperature, 0)}${eenheid}`;
    this.$(".weer .tekst").textContent = [graden, localizeState(hass, st)].filter(Boolean).join(" · ");
    vak.hidden = false;
  }

  /** Een nieuwe `hass`: het weer of de nacht kan anders zijn. */
  bijwerken() {
    if (this.open) {
      const c = this.kaart.config;
      this.tekenWeer_(c, this.kaart.hass);
      const wand = naarWand(new Date(), this.kaart.hass?.config?.time_zone);
      const nacht = isNacht(c, wand, c.nacht_entiteit ? stateOf(this.kaart.hass, c.nacht_entiteit)?.state : undefined);
      this.el.toggleAttribute("nacht", nacht);
      this.$(".vak").style.setProperty("--helder", String(helderheid(c, nacht)));
    }
  }
}

let laag = null;
const deLaag = () => (laag ??= new Laag());

/* ---------------------------------------------------------------- de kaart */

class DomotiappScreensaverCard extends DacCard {
  static css = /* css */ `
    :host { display: block; }
    :host(:not([in-editor])) .card { display: none; }
    .card { min-height: 56px; padding: 7px 12px; display: flex; align-items: center; gap: 11px; }
    .chip { width: 40px; height: 40px; }
    .chip .icon { width: 22px; height: 22px; --mdc-icon-size: 22px; }
    .txt { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; }
    .nm { font-size: 13.5px; font-weight: 500; line-height: 1.25; }
    .st { font-size: 11.5px; line-height: 1.25; color: var(--dac-ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .toon {
      flex: 0 0 auto; height: 36px; padding: 0 14px; border-radius: var(--dac-radius-pill);
      background: var(--dac-surface); border: 1px solid var(--dac-border); color: var(--dac-ink);
      font: inherit; font-size: 13px; font-weight: 600; cursor: pointer;
    }
    @media (hover: hover) {
      .toon:hover { background: var(--dac-surface-hi); border-color: var(--dac-border-hi); }
    }
    .toon:focus-visible { outline: 2px solid var(--dac-accent-hi); outline-offset: 2px; }
  `;

  validate(config) {
    return { wacht: 60, ...config };
  }

  watched() {
    return [this.config.weer, this.config.nacht_entiteit].filter(Boolean);
  }

  template() {
    return `
      <div class="card surface">
        <span class="chip">${resolve("clock", "clock")}</span>
        <span class="txt"><span class="nm">${t("Screensaver")}</span><span class="st"></span></span>
        <button class="toon" type="button">${t("Nu tonen")}</button>
      </div>`;
  }

  wire() {
    const knop = this.$(".toon");
    const toon = () => deLaag().toon(this);
    knop.addEventListener("click", toon);
    this.teardown_.push(() => knop.removeEventListener("click", toon));
    // Ná de opbouw: `inBewerker` leest voorouders, en die zijn er in dezelfde tik soms nog niet allemaal (zie navbar-card.js).
    requestAnimationFrame(() => this.plaats_());
    this.teardown_.push(() => this.ontkoppel_());
  }

  paint() {
    this.text(".st", t("Na {n} seconden zonder aanraking", { n: Math.round(wachtMs(this.config) / 1000) }));
    if (laag?.kaart === this) laag.bijwerken();
  }

  plaats_() {
    if (!this.isConnected || !this.config) return;
    if (inBewerker(this) || this.inBewerkmodus_()) {
      this.setAttribute("in-editor", "");
      this.ontkoppel_();
      return;
    }
    this.removeAttribute("in-editor");
    const vak = vakVan(this);
    this.klapIn_(vak);
    const wikkel = vak?.parentElement;
    if (wikkel?.classList?.contains?.("card")) this.klapIn_(wikkel);
    const sectie = sectieVan(this);
    if (sectie?.config?.cards?.length === 1) this.klapIn_(sectieVakVan(sectie));
    if (this.config.alleen_cast && !isCastOntvanger(navigator.userAgent)) return;
    this.koppel_();
  }

  /** In de bewerkmodus van een masonry-view hangt de kaart in `hui-card-options` (zie infoscherm-card.js). */
  inBewerkmodus_() {
    let node = this.parentNode;
    while (node) {
      if (node.tagName?.toLowerCase() === "hui-card-options") return true;
      node = node.parentNode ?? node.host ?? null;
    }
    return false;
  }

  /** Haal een element uit de rasterstroom, en onthoud hoe het stond (zoals de navigatiebalk). */
  klapIn_(el) {
    if (!el) return;
    this.ingeklapt_ ??= new Map();
    if (this.ingeklapt_.has(el)) return;
    this.ingeklapt_.set(el, el.getAttribute("style"));
    el.style.position = "absolute";
    el.style.width = "0";
    el.style.height = "0";
    el.style.minHeight = "0";
    el.style.margin = "0";
    el.style.padding = "0";
    el.style.overflow = "hidden";
  }

  /* ------------------------------------------------ wachten op stilte */

  koppel_() {
    if (this.actief_) return;
    this.actief_ = true;
    this.laatst_ = Date.now();
    this.iets_ = () => {
      this.laatst_ = Date.now();
    };
    for (const soort of ACTIVITEIT) window.addEventListener(soort, this.iets_, { capture: true, passive: true });
    // Weer zichtbaar (de Hub bevriest een verborgen pagina): dat telt als net begonnen.
    this.zicht_ = () => {
      if (document.visibilityState === "visible") this.laatst_ = Date.now();
    };
    document.addEventListener("visibilitychange", this.zicht_, true);
    this.plan_();
  }

  ontkoppel_() {
    clearTimeout(this.wachter_);
    if (this.actief_) {
      for (const soort of ACTIVITEIT) window.removeEventListener(soort, this.iets_, { capture: true });
      document.removeEventListener("visibilitychange", this.zicht_, true);
      this.actief_ = false;
    }
    if (laag?.kaart === this) laag.weg();
    for (const [el, stijl] of this.ingeklapt_ ?? []) {
      if (stijl) el.setAttribute("style", stijl);
      else el.removeAttribute("style");
    }
    this.ingeklapt_ = null;
  }

  /** Kijk als de wachttijd om is; was er tussendoor iets, dan opnieuw wachten op wat er over is. */
  plan_() {
    clearTimeout(this.wachter_);
    if (!this.actief_) return;
    const over = this.laatst_ + wachtMs(this.config) - Date.now();
    if (over > 0) {
      this.wachter_ = setTimeout(() => this.plan_(), Math.min(over + 50, 60000));
      return;
    }
    if (document.visibilityState !== "visible") {
      this.wachter_ = setTimeout(() => this.plan_(), 5000);
      return;
    }
    deLaag().toon(this);
  }

  /** De laag ging dicht met een tik: opnieuw wachten. */
  gesloten_() {
    this.laatst_ = Date.now();
    this.plan_();
  }

  getCardSize() {
    return 1;
  }

  getGridOptions() {
    return { columns: "full", rows: 1, min_rows: 1, max_rows: 1 };
  }

  static getConfigElement() {
    return document.createElement(EDITOR_TYPE);
  }

  static getStubConfig() {
    return { wacht: 60 };
  }
}

/* ================================== editor ================================ */

class DomotiappScreensaverCardEditor extends DacEditor {
  defaults() {
    return { wacht: 60 };
  }

  schema() {
    return [
      { name: "wacht", selector: sel.number(10, 3600, 5) },
      { name: "weer", selector: sel.entity("weather") },
      { name: "helderheid", selector: sel.number(1, 100, 1) },
      { name: "nacht_van", selector: { time: {} } },
      { name: "nacht_tot", selector: { time: {} } },
      { name: "nacht_entiteit", selector: sel.entity(["input_boolean", "binary_sensor", "switch", "light"]) },
      {
        name: "nacht_als",
        selector: sel.select([
          { value: "aan", label: t("Aan") },
          { value: "uit", label: t("Uit") },
        ]),
      },
      { name: "nacht_helderheid", selector: sel.number(1, 100, 1) },
      { name: "alleen_cast", selector: sel.bool() },
    ];
  }

  /** Geen "Achtergrond weglaten": de kaart staat op het dashboard niet in beeld. */
  gedeeldeVelden() {
    return [];
  }

  label(s) {
    return (
      {
        wacht: t("Na hoeveel seconden zonder aanraking"),
        weer: t("Weer (optioneel)"),
        helderheid: t("Helderheid overdag (%)"),
        nacht_van: t("Nacht van"),
        nacht_tot: t("Nacht tot"),
        nacht_entiteit: t("Entiteit voor de nacht"),
        nacht_als: t("Nacht als die entiteit"),
        nacht_helderheid: t("Helderheid 's nachts (%)"),
        alleen_cast: t("Alleen op een Cast-scherm"),
      }[s.name] ?? super.label(s)
    );
  }

  helper(s) {
    return {
      wacht: t("Daarna ligt er een grote klok over het hele scherm. Eén tik en het dashboard staat er weer."),
      weer: t("Klein onder de datum: het icoon, de temperatuur en het weer."),
      nacht_van: t("In dit venster is de klok dimmer, ook over middernacht heen."),
      nacht_entiteit: t("Gaat voor het venster. Een lamp kan ook: kies dan hieronder Uit."),
      nacht_als: t("Uit is voor een lamp in de kamer: uit is donker, en dan is de klok dimmer."),
      alleen_cast: t("Aan: alleen op een scherm met Home Assistant Cast, zoals een Nest Hub. Uit: op elk scherm met dit dashboard."),
    }[s.name];
  }
}

registerEditor(EDITOR_TYPE, DomotiappScreensaverCardEditor);
registerCard(CARD_TYPE, DomotiappScreensaverCard, {
  name: nt("DomotiApp Screensaver"),
  description: nt("Na een tijd zonder aanraking een grote klok over het hele scherm, met de datum en het weer. Eén tik en het dashboard staat er weer."),
  preview: false,
});

export { DomotiappScreensaverCard };
