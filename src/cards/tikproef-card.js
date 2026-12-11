/**
 * De tikproef (sinds 0.153.0): een kaart die meldt wat een aanraking op dit scherm doet.
 *
 * Voor een scherm waar een tik niets doet, zoals een Nest Hub met Home Assistant Cast. Zie de kop van `tikproef-logica.js`
 * voor waarom en wat hij meet. Alleen in YAML, met opzet niet in de kaartkiezer: het is gereedschap voor wie uitzoekt, geen
 * kaart voor een klant.
 *
 * ```yaml
 * type: custom:domotiapp-tikproef-card
 * verberg_touch_controls: false   # true: zet elk element <touch-controls> op display: none
 * kanaal: eigen                   # of fire_event, of system_log: waar hij begint (zie KANALEN in tikproef-logica.js)
 * ```
 *
 * Elke gebeurtenis gaat als event `domotiapp_proef` naar Home Assistant, sinds 0.153.1 via een eigen commando dat iedere
 * gebruiker mag (de gebruiker van Cast is geen beheerder). Weigert een kanaal, dan probeert hij het volgende; weigeren ze
 * allemaal, dan staat dat op de kaart. Het kanaal dat werkt staat bovenaan, de laatste regels eronder.
 */

import { DacCard } from "../base.js";
import { castStand } from "../cast.js";
import { meldAan } from "../registratie.js";
import { t } from "../taal.js";
import { AANRAKING, AANWIJZER, Gebaren, MUIS, OVERIG, PAGINA, beginKanaal, bericht, gegevens, regel, volgendKanaal, zoekDiep } from "./tikproef-logica.js";

const CARD_TYPE = "domotiapp-tikproef-card";
const REGELS = 6;
const ZOEK_MS = 2000;

class DomotiappTikproefCard extends DacCard {
  static css = /* css */ `
    :host { display: block; height: 100%; }
    .card {
      height: 248px; padding: 12px 14px; overflow: hidden;
      display: flex; flex-direction: column; gap: 8px;
    }
    .kop { display: flex; align-items: baseline; gap: 8px; }
    .nm { font-size: 14px; font-weight: 600; }
    .stand { font-size: 11.5px; color: var(--dac-ink-2); margin-left: auto; text-align: right; }
    .vlak {
      flex: 0 0 72px; display: flex; align-items: center; justify-content: center; gap: 10px;
      border-radius: var(--dac-radius-sm); border: 1px dashed var(--dac-border-hi);
      background: rgba(var(--dac-tint), .03);
      font-size: 14px; color: var(--dac-ink-2);
      user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent;
    }
    .vlak b { color: var(--dac-ink); font-weight: 600; font-variant-numeric: tabular-nums; }
    .log {
      flex: 1 1 auto; min-height: 0; margin: 0; overflow: hidden;
      font: 11.5px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      color: var(--dac-ink-2); white-space: pre;
    }
    .fout { color: var(--dac-bad); font-size: 11.5px; }
    .fout:empty { display: none; }
  `;

  validate(config) {
    return { verberg_touch_controls: false, ...config };
  }

  watched() {
    return [];
  }

  template() {
    return `
      <div class="card surface">
        <div class="kop">
          <span class="nm">${t("Tikproef")}</span>
          <span class="stand"></span>
        </div>
        <div class="vlak"><span>${t("Tik of veeg hier")}</span><span>${t("klikken")}: <b class="klikken">0</b></span></div>
        <div class="fout"></div>
        <pre class="log"></pre>
      </div>`;
  }

  wire() {
    this.gebaren_ ??= new Gebaren();
    this.verstuurd_ ??= 0;
    this.klikken_ ??= 0;
    this.regels_ ??= [];
    this.verborgen_ ??= new WeakSet();
    this.aantalVerborgen_ ??= 0;

    const opties = { capture: true, passive: true };
    const luister = (doel, soorten) => {
      for (const soort of soorten) {
        const f = (e) => this.zie_(e);
        doel.addEventListener(soort, f, opties);
        this.teardown_.push(() => doel.removeEventListener(soort, f, opties));
      }
    };
    luister(window, [...AANRAKING, ...AANWIJZER, ...MUIS, ...OVERIG]);
    luister(window, PAGINA.filter((s) => s !== "visibilitychange" && s !== "freeze" && s !== "resume"));
    luister(document, ["visibilitychange", "freeze", "resume"]);

    const vlak = this.$(".vlak");
    const klik = () => {
      this.klikken_ += 1;
      this.text(".klikken", this.klikken_);
    };
    vlak.addEventListener("click", klik);
    this.teardown_.push(() => vlak.removeEventListener("click", klik));

    // De laag van Cast zoeken, en met de instelling verbergen.
    this.zoek_();
    const timer = setInterval(() => this.zoek_(), ZOEK_MS);
    this.teardown_.push(() => clearInterval(timer));
    if (this.config.verberg_touch_controls && document.body) {
      const waarnemer = new MutationObserver(() => this.zoek_());
      waarnemer.observe(document.body, { childList: true, subtree: true });
      this.teardown_.push(() => waarnemer.disconnect());
    }

    if (!this.gestart_) {
      this.gestart_ = true;
      this.stuur_({
        soort: "start",
        tijd: new Date().toISOString(),
        nr: 0,
        zichtbaar: document.visibilityState,
        breedte: window.innerWidth,
        hoogte: window.innerHeight,
        dpr: window.devicePixelRatio,
        vingers_max: navigator.maxTouchPoints ?? 0,
        cast: typeof window.cast === "object" && window.cast !== null,
        touch_controls: this.gezien_ ?? 0,
        verberg_touch_controls: this.config.verberg_touch_controls === true,
        // Sinds 0.154.0 verbergt de bundel zelf de laag in een ontvanger van Cast (cast.js).
        bundel_verbergt: castStand.actief,
        bundel_verborgen: castStand.verborgen,
        ua: navigator.userAgent,
      });
    }
  }

  set hass(hass) {
    super.hass = hass;
    if (hass?.connection && this.wacht_?.length) {
      const wacht = this.wacht_;
      this.wacht_ = [];
      for (const d of wacht) this.stuur_(d);
    }
  }

  get hass() {
    return super.hass;
  }

  paint() {
    this.paintStand_();
  }

  zie_(e) {
    // Een muis die zonder knop over het scherm gaat, is geen aanraking.
    if (e.type === "pointermove" && e.pointerType === "mouse" && !e.buttons) return;
    const gebaar = this.gebaren_.zie(e.type, e.timeStamp || performance.now());
    if (!gebaar.stuur) return;
    const d = gegevens(e, gebaar, {
      tijd: new Date().toISOString(),
      zichtbaar: document.visibilityState,
      verborgen: this.aantalVerborgen_,
    });
    this.stuur_(d);
  }

  stuur_(d) {
    this.regels_.push(regel(d));
    if (this.regels_.length > REGELS) this.regels_.splice(0, this.regels_.length - REGELS);
    const log = this.$(".log");
    if (log) log.textContent = this.regels_.join("\n");

    const verbinding = this.hass?.connection;
    if (!verbinding) {
      // Nog geen verbinding: bewaren tot `hass` er is.
      (this.wacht_ ??= []).push(d);
      return;
    }
    this.verstuur_(verbinding, d, this.kanaal_ ?? beginKanaal(this.config.kanaal));
  }

  /** Over `kanaal`; weigert dat, dan over het volgende, met hetzelfde event. */
  verstuur_(verbinding, d, kanaal) {
    verbinding
      .sendMessagePromise(bericht(kanaal, d))
      .then(() => {
        this.kanaal_ = kanaal;
        this.verstuurd_ += 1;
        this.text(".fout", "");
        this.paintStand_();
      })
      .catch((fout) => {
        const code = fout?.code ?? fout?.message ?? String(fout);
        (this.fouten_ ??= {})[kanaal] = code;
        const volgende = volgendKanaal(kanaal);
        if (volgende) {
          // Alleen verder schuiven als dit nog het kanaal van nu was: er kunnen er een paar tegelijk onderweg zijn.
          if ((this.kanaal_ ?? beginKanaal(this.config.kanaal)) === kanaal) this.kanaal_ = volgende;
          this.verstuur_(verbinding, d, volgende);
          return;
        }
        const alles = Object.entries(this.fouten_).map(([k, v]) => `${k}: ${v}`).join(", ");
        this.text(".fout", t("Home Assistant weigert het event: {fout}", { fout: alles }));
      });
  }

  /** Elk element `touch-controls`, ook in open shadow roots. Met de instelling gaat het op display: none. */
  zoek_() {
    const lagen = zoekDiep(document.documentElement, "touch-controls");
    const eerder = this.gezien_;
    this.gezien_ = lagen.length;
    if (this.config.verberg_touch_controls) {
      for (const laag of lagen) {
        if (this.verborgen_.has(laag)) continue;
        laag.style.setProperty("display", "none", "important");
        laag.style.setProperty("pointer-events", "none", "important");
        this.verborgen_.add(laag);
        this.aantalVerborgen_ += 1;
        this.stuur_({ soort: "touch_controls_verborgen", tijd: new Date().toISOString(), nr: this.gebaren_.nr, aantal: this.aantalVerborgen_ });
      }
    }
    if (eerder != null && eerder !== this.gezien_) {
      this.stuur_({ soort: "touch_controls_gezien", tijd: new Date().toISOString(), nr: this.gebaren_.nr, aantal: this.gezien_ });
    }
    this.paintStand_();
  }

  paintStand_() {
    const delen = [t("{n} verstuurd", { n: this.verstuurd_ ?? 0 }), `touch-controls: ${this.gezien_ ?? 0}`];
    if (this.kanaal_ && this.verstuurd_) delen.unshift(`via ${this.kanaal_}`);
    if (this.config?.verberg_touch_controls) delen.push(t("{n} verborgen", { n: this.aantalVerborgen_ ?? 0 }));
    this.text(".stand", delen.join(" · "));
  }

  getCardSize() {
    return 4;
  }

  getGridOptions() {
    return { columns: 12, rows: 4, min_rows: 4, max_rows: 4 };
  }
}

// Alleen aanmelden, niet in de kaartkiezer: zie de kop.
meldAan(CARD_TYPE, DomotiappTikproefCard);

export { DomotiappTikproefCard };
