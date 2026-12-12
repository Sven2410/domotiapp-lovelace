/**
 * Eén mediaspeler: wat er speelt, de knoppen, en het volume.
 *
 * Gebouwd naar wat de Mushroom-mediakaart doet, in de vormtaal van deze familie
 * -- dezelfde chip, dezelfde rijhoogte, dezelfde schuif als de lampkaart. De
 * kaart is één rasterrij zolang er niets speelt en groeit met de volumeregel
 * mee zodra dat wel zo is, precies zoals de lampkaart zijn kleurstrips uitklapt.
 *
 * WAT ER GETOOND WORDT, BESLIST DE SPELER
 *
 * Welke knoppen erop staan komt uit `supported_features` van de entiteit, niet
 * uit een instelling. Een Chromecast die geen "vorige" kent krijgt hem niet, een
 * radiostream zonder pauze krijgt stop, en een tv die alleen via zijn eigen
 * afstandsbediening luider gaat krijgt geen volumeregel in plaats van een schuif
 * die nergens op aankomt. Dat is dezelfde afspraak als bij de rolluikkaart
 * (positie) en de lampkaart (dimbaar of niet): het apparaat vertelt het zelf.
 * De logica staat in `media-logica.js` en heeft daar zijn eigen tests.
 *
 * DE HOES
 *
 * Speelt er iets met een albumhoes, dan staat die in de chip in plaats van een
 * icoon -- dezelfde regel als de clublogo's en profielfoto's elders in de
 * familie: wat de entiteit zelf meebrengt is specifieker dan het domeinicoon.
 * Je eigen icoon wint nog steeds van allebei.
 *
 * Het icoon en de kaart zijn twee knoppen, zoals overal in de familie: op het
 * icoon tikken start of pauzeert, op de kaart tikken opent de speler.
 *
 * ## Twee vormen
 *
 * **Rij** is de standaard: één rasterrij hoog, bedoeld om er zes onder elkaar te
 * zetten. **Groot** is telefoonformaat -- grote hoes, grote knoppen -- en is er
 * voor waar de kaart alle ruimte krijgt: een bubble-pop-up, een kolom van één
 * kaart, een tablet aan de muur. Dezelfde kaart, dezelfde logica; alleen de
 * maten verschillen, en dat scheelt een tweede kaart die uit de pas gaat lopen.
 *
 * In de grote vorm is de hoes de knop die start en pauzeert. De chip is dan weg:
 * een icoon van 40 pixels naast een hoes van 260 is ruis.
 *
 * ## De derde regel
 *
 * Shuffle, herhalen, zoeken en speakers staan apart van vorige/afspelen/volgende.
 * Die drie raak je aan terwijl je luistert; deze vier stel je één keer in of
 * gebruik je om iets nieuws te kiezen. Alles bij elkaar op één regel maakt van
 * een kaart een afstandsbediening.
 *
 * Zoeken en groeperen verschijnen alleen bij een speler van Music Assistant --
 * daar komt de bibliotheek vandaan, en de speakerlijst komt uit het MA-label.
 * Het zoekscherm zelf staat in `src/media/zoekscherm.js` en vult het hele
 * scherm; deze kaart opent het alleen.
 */

import { DacCard, registerCard, registerEditor, toneValue, TONES, INCOMPLETE } from "../base.js";
import { DacEditor, sel } from "../editor/base.js";
import { resolve } from "../icons.js";
import { bindSlider, sliderCss, sliderHtml } from "../slider.js";
import {
  bindActions,
  defaultTapAction,
  isDead,
  localizeState,
  nameOf,
  pictureOf,
  runAction,
  stateOf,
} from "../ha.js";
import {
  bronVoor,
  extraVoor,
  geluidsSpeler,
  herhaalStand,
  isActief,
  isGedempt,
  heeftVolume,
  isSpelend,
  isUit,
  knoppenVoor,
  mediaIcoon,
  rijenVoor,
  shuffleAan,
  volgendeHerhaling,
  volumePct,
  volumeVoor,
  watSpeeltEr,
} from "./media-logica.js";
import { actieveSpeler, schrijfSpeler, spelersVan } from "./media-logica.js";
import { toonZoekscherm } from "../media/zoekscherm.js";
import { toonBronkiezer } from "../media/bronkiezer.js";
import { toonSpelerKiezer } from "../media/spelerkiezer.js";
import { toonSleepTimer } from "../media/sleeptimer.js";
import { BEDIENEN_HELPER, BEDIENEN_LABEL, BEDIENEN_VELD, alleenBedienen } from "../bedienen.js";
import { meetRaster, volgRaster } from "../rasterhoogte.js";
import { nt, t, tn } from "../taal.js";

/** Het icoon en het voorleeslabel per knop. */
const KNOPPEN = {
  power: { icon: "power", label: nt("Aan of uit") },
  prev: { icon: "prev", label: nt("Vorige") },
  play: { icon: "play", label: nt("Afspelen of pauzeren") },
  stop: { icon: "stop", label: nt("Stoppen") },
  next: { icon: "next", label: nt("Volgende") },
  shuffle: { icon: "shuffle", label: nt("Willekeurig afspelen") },
  repeat: { icon: "repeat", label: nt("Herhalen") },
  search: { icon: "search", label: nt("Zoeken in Music Assistant") },
  sleep: { icon: "sleep", label: nt("Sleeptimer") },
};

class MediaCard extends DacCard {
  static css = /* css */ `
    :host { display: block; }

    /* Op een rasterrij van Home Assistant; --dac-raster wordt gemeten en
       gezet door volgRaster in rasterhoogte.js. Zonder dat is deze kaart 93px
       met een volumeregel en 130px met een derde regel erbij -- allebei ergens
       tussen twee rasterrijen in. */
    .card {
      min-height: var(--dac-raster, 56px); padding: 7px 12px;
      display: flex; flex-direction: column; justify-content: center; gap: 7px;
    }
    :host([bare]) .card { background: none; box-shadow: none; }

    /* ---- de speakerbalk ----
       Alleen als "algemene mediaspeler" aanstaat. Hij staat BOVEN de speler en
       niet ernaast: waar de muziek heen gaat is de eerste vraag, en pas daarna
       wat er speelt. Dat is ook de volgorde waarin een Sonos-kaart het zet. */
    .spelers {
      flex: 0 0 auto; display: flex; align-items: center; gap: 8px;
      width: 100%; padding: 7px 10px; cursor: pointer; font: inherit;
      border-radius: var(--dac-radius-pill);
      border: 1px solid var(--dac-border); background: var(--dac-surface);
      color: var(--dac-ink-2); text-align: left;
    }
    @media (hover: hover) { .spelers:hover { background: var(--dac-surface-hi); } }
    .spelers .icon { width: 16px; height: 16px; flex: 0 0 auto; }
    .spelers .waar {
      flex: 1 1 auto; min-width: 0; font-size: 12.5px; color: var(--dac-ink);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .spelers .pijl { flex: 0 0 auto; display: flex; color: var(--dac-ink-3); }
    .spelers .pijl .icon { width: 15px; height: 15px; }
    .spelers[hidden] { display: none; }

    .top { display: flex; align-items: center; gap: 11px; min-height: 40px; }

    .chip { width: 40px; height: 40px; cursor: pointer; }
    .chip .icon, .chip ha-icon { width: 20px; height: 20px; --mdc-icon-size: 20px; }
    /* Een speler die uit staat is stil, net als een lamp die uit is. */
    .top[data-on="false"] .chip {
      color: var(--dac-ink-3); background: rgba(var(--dac-tint), .05); border-color: var(--dac-border);
    }
    .top[data-on="true"] .chip {
      box-shadow: 0 0 14px -2px color-mix(in srgb, var(--tone) 55%, transparent);
    }

    .txt { min-width: 0; flex: 1 1 auto; display: flex; flex-direction: column; }
    .nm {
      font-size: 13.5px; font-weight: 500; line-height: 1.25;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .st {
      font-size: 11.5px; line-height: 1.25; color: var(--dac-ink-2);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }

    /* ---- de knoppen ---- */
    .ctl { flex: 0 0 auto; display: flex; align-items: center; gap: 6px; }
    .ctl:empty { display: none; }

    .k {
      width: 34px; height: 34px; flex: 0 0 auto; padding: 0; cursor: pointer;
      display: grid; place-items: center; border-radius: var(--dac-radius-pill);
      background: var(--dac-surface); border: 1px solid var(--dac-border);
      color: var(--dac-ink-2); font: inherit;
      transition: background 200ms ease, color 200ms ease, border-color 200ms ease,
                  transform 120ms ease;
    }
    @media (hover: hover) { .k:hover { background: var(--dac-surface-hi); color: var(--dac-ink); border-color: var(--dac-border-hi); } }
    .k:active { transform: scale(.94); }
    .k .icon { width: 17px; height: 17px; }

    /* Afspelen is de knop waar je naar zoekt, dus die draagt de kleur. De rest
       blijft stil -- vijf gekleurde knopjes naast elkaar is een speelgoedauto. */
    .k.hoofd {
      color: var(--tone);
      background: color-mix(in srgb, var(--tone) 14%, transparent);
      border-color: color-mix(in srgb, var(--tone) 32%, transparent);
    }
    @media (hover: hover) { .k.hoofd:hover { background: color-mix(in srgb, var(--tone) 22%, transparent); } }

    /* ---- volume ---- */
    ${sliderCss}
    .vol { display: flex; align-items: center; gap: 8px; }
    .vol[hidden] { display: none; }
    .vol .slider { height: 30px; }
    .vol .k { width: 30px; height: 30px; }
    .vol .k .icon { width: 16px; height: 16px; }
    .pct {
      flex: 0 0 auto; min-width: 36px; text-align: right;
      font-size: 11.5px; color: var(--dac-ink-2);
    }

    /* De bronknop staat rechts op de volumeregel en draagt de naam van de
       zender die nu aanstaat -- dat is de informatie waar je naar kijkt. De
       geluidsbalk krimpt ervoor; hij heeft aan de helft genoeg, de naam van een
       zender niet. Zonder max-width duwt "794 Voorst Veluwezoom" de schuif weg. */
    .bronknop {
      flex: 0 0 auto; max-width: 45%; height: 30px; padding: 0 12px; cursor: pointer;
      display: flex; align-items: center; gap: 7px;
      border-radius: var(--dac-radius-pill); font: inherit; font-size: 12px;
      color: var(--dac-ink-2); background: var(--dac-surface);
      border: 1px solid var(--dac-border);
      transition: background 200ms ease, color 200ms ease, border-color 200ms ease;
    }
    @media (hover: hover) { .bronknop:hover { background: var(--dac-surface-hi); color: var(--dac-ink); border-color: var(--dac-border-hi); } }
    .bronknop .icon { width: 15px; height: 15px; flex: 0 0 auto; }
    .bronknop b {
      min-width: 0; font-weight: 600;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    /* In telefoonformaat is er breedte zat en kijk je van verder weg. */
    :host([layout="groot"]) .bronknop { height: 44px; padding: 0 18px; font-size: 14px; }
    :host([layout="groot"]) .bronknop .icon { width: 18px; height: 18px; }

    /* ---- derde regel ---- */
    .extra { display: flex; align-items: center; gap: 6px; }
    .extra[hidden] { display: none; }
    .extra .k { width: 30px; height: 30px; }
    .extra .k .icon { width: 16px; height: 16px; }
    /* Aan is aan: een shuffle die aanstaat draagt de kleur van de kaart, net
       als een brandende chip. Anders moet je de stand uit het icoon raden. */
    .extra .k[aria-pressed="true"] {
      color: var(--tone);
      background: color-mix(in srgb, var(--tone) 16%, transparent);
      border-color: color-mix(in srgb, var(--tone) 36%, transparent);
    }
    .extra .rek { flex: 1 1 auto; }

    /* ================= groot: telefoonformaat ================= */
    :host([layout="groot"]) .card { padding: 16px; gap: 14px; justify-content: flex-start; }

    .hoesgroot {
      width: 100%; aspect-ratio: 1 / 1; max-height: min(46vh, 320px);
      border-radius: var(--dac-radius); overflow: hidden; cursor: pointer;
      display: grid; place-items: center;
      background: color-mix(in srgb, var(--tone) 12%, var(--dac-surface));
      border: 1px solid var(--dac-border);
      transition: transform 220ms ease, border-color 220ms ease;
    }
    .hoesgroot:active { transform: scale(.99); }
    .hoesgroot img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .hoesgroot .icon { width: 64px; height: 64px; --mdc-icon-size: 64px; color: var(--tone); opacity: .8; }
    :host(:not([layout="groot"])) .hoesgroot { display: none; }

    /* De naam en wat er speelt komen onder de hoes te staan, gecentreerd, en
       een maat groter -- dit is de kaart waar je vanaf twee meter naar kijkt. */
    :host([layout="groot"]) .top { flex-direction: column; gap: 2px; text-align: center; }
    :host([layout="groot"]) .chip { display: none; }
    :host([layout="groot"]) .txt { width: 100%; align-items: center; }
    :host([layout="groot"]) .nm { font-size: 18px; font-weight: 600; white-space: normal; }
    :host([layout="groot"]) .st { font-size: 13.5px; }

    :host([layout="groot"]) .ctl { width: 100%; justify-content: center; gap: 14px; }
    :host([layout="groot"]) .ctl .k { width: 54px; height: 54px; }
    :host([layout="groot"]) .ctl .k .icon { width: 24px; height: 24px; }
    /* Afspelen is de knop waar je met je duim naartoe gaat, dus die is groter. */
    :host([layout="groot"]) .ctl .k.hoofd { width: 72px; height: 72px; }
    :host([layout="groot"]) .ctl .k.hoofd .icon { width: 30px; height: 30px; }

    :host([layout="groot"]) .vol { gap: 12px; }
    :host([layout="groot"]) .vol .k { width: 44px; height: 44px; }
    :host([layout="groot"]) .vol .k .icon { width: 20px; height: 20px; }
    :host([layout="groot"]) .vol .slider { height: 44px; }
    :host([layout="groot"]) .vol .slider .track { border-radius: 12px; }
    :host([layout="groot"]) .pct { font-size: 13.5px; min-width: 46px; }

    :host([layout="groot"]) .extra { justify-content: center; gap: 14px; padding-top: 2px; }
    :host([layout="groot"]) .extra .k { width: 46px; height: 46px; }
    :host([layout="groot"]) .extra .k .icon { width: 20px; height: 20px; }
    :host([layout="groot"]) .extra .rek { display: none; }

    .top.unavailable, .vol.unavailable { opacity: .42; }
    .top.unavailable .k, .top.unavailable .chip,
    .vol.unavailable .slider, .vol.unavailable .k { pointer-events: none; }
  `;

  /**
   * De gekozen speaker wordt de `entity` van deze kaart.
   *
   * DAT IS DE HELE TRUC, en hij is met opzet zo klein. De kaart bedient overal
   * `this.config.entity` -- knoppen, volume, bron, Music Assistant, groeperen.
   * Zetten we de keuze dáár neer, dan werkt alles ongewijzigd mee en hoeft er
   * nergens anders iets van te weten. "De inhoud moet hetzelfde blijven", en
   * dat is precies wat dit waarmaakt.
   *
   * `ruw_` is wat er in de YAML staat; die blijft ongemoeid, zodat een volgende
   * keuze weer vanaf het origineel rekent.
   */
  setConfig(config) {
    this.ruw_ = config;
    super.setConfig(this.metSpeler_(config));
  }

  /** Dezelfde config, maar met de gekozen speaker erin. */
  metSpeler_(config) {
    if (!config?.speaker_select) return config;
    const lijst = spelersVan(config, this.hass);
    const id = actieveSpeler(config, lijst, this.opslag_());
    return id && id !== config.entity ? { ...config, entity: id } : config;
  }

  /**
   * Komt `hass` pas ná `setConfig`, dan was er nog geen lijst om uit te kiezen.
   *
   * Home Assistant zet die twee in willekeurige volgorde; zonder deze inhaalslag
   * blijft een kaart zonder vaste speler op "Kies een mediaspeler" staan terwijl
   * er tien speakers in huis zijn.
   */
  set hass(hass) {
    const eerste = !this.hass_;
    super.hass = hass;
    if (!eerste || !this.ruw_?.speaker_select) return;
    const nu = this.metSpeler_(this.ruw_);
    if (nu.entity && nu.entity !== this.config?.entity) super.setConfig(nu);
  }

  get hass() {
    return super.hass;
  }

  /** `localStorage`, of niets als de browser hem dichthoudt. */
  opslag_() {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }

  /** De speakers waaruit je op deze kaart mag kiezen. */
  spelers_() {
    return spelersVan(this.ruw_ ?? this.config, this.hass);
  }

  /**
   * De speakers die in het zoekscherm samen te laten spelen zijn.
   *
   * Een eigen lijst in de config wint. Anders, op een ALGEMENE mediaspeler:
   * dezelfde lijst als de speakerkiezer aanbiedt. Dat zijn precies de speakers
   * waar je muziek naartoe stuurt, dus zijn het ook precies de speakers die je
   * wilt kunnen koppelen.
   *
   * Zonder dit viel het zoekscherm terug op het label "Music Assistant Media"
   * in Home Assistant, en op een algemene kaart is dat label meestal nergens
   * geplakt: dan stond er een lege voet met een uitlegzin in plaats van je
   * speakers, en viel er niets te groeperen. Gemeld op 26 augustus 2026.
   */
  groepsSpelers_() {
    const eigen = this.config.speakers;
    if (Array.isArray(eigen) && eigen.length) return eigen;
    if (!this.config.speaker_select) return eigen;
    return this.spelers_();
  }

  /** Een andere speaker: onthouden, en de kaart erop omzetten. */
  kiesSpeler_(id) {
    if (!id || id === this.config.entity) return;
    schrijfSpeler(this.opslag_(), this.spelers_(), id);
    super.setConfig({ ...this.ruw_, entity: id });
  }

  validate(config) {
    if (!config.entity) {
      return {
        ...config,
        [INCOMPLETE]: config.speaker_select
          ? t("Zet er een mediaspeler in, of wacht tot Home Assistant er een meldt.")
          : t("Kies een mediaspeler."),
      };
    }
    return {
      layout: "row",
      show_artwork: true,
      show_volume: true,
      show_source: true,
      show_controls: true,
      show_search: true,
      ...config,
    };
  }

  watched() {
    // De geluidsentiteit hoort erbij: verandert daar het volume, dan moet de
    // schuif meebewegen ook al doet de speler zelf niets.
    return [this.config.entity, this.config.volume_entity].filter(Boolean);
  }

  tone_() {
    return this.config.tone ? toneValue(this.config.tone) : TONES.accent;
  }

  groot_() {
    return this.config.layout === "groot";
  }

  template() {
    if (this.config.bare) this.setAttribute("bare", "");
    this.setAttribute("layout", this.groot_() ? "groot" : "row");
    return `
      <div class="card surface" style="--tone:${this.tone_()}">
        ${
          this.config.speaker_select
            ? `<button type="button" class="spelers" data-k="speler">
                 ${resolve("speakers")}
                 <span class="waar"></span>
                 <span class="pijl">${resolve("chevronDown")}</span>
               </button>`
            : ""
        }
        ${this.groot_() ? `<div class="hoesgroot" role="button" tabindex="0"></div>` : ""}
        <div class="top" data-on="false">
          <span class="chip" role="button" tabindex="0"></span>
          <span class="txt"><span class="nm"></span><span class="st"></span></span>
          <span class="ctl"></span>
        </div>
        <div class="vol" hidden></div>
        <div class="extra" hidden></div>
      </div>`;
  }

  wire() {
    const c = this.config;
    const fire = (which, fallback) => runAction(this, this.hass, c, c[which] ?? fallback);

    this.teardown_.push(volgRaster(this.$(".card")));

    this.teardown_.push(
      bindActions(this.$(".top"), {
        onTap: () => fire("tap_action", { action: "more-info" }),
        onHold: () => fire("hold_action", { action: "more-info" }),
      })
    );

    const chip = this.$(".chip");
    this.teardown_.push(
      bindActions(chip, {
        onTap: () => fire("icon_tap_action", defaultTapAction(c.entity)),
        onHold: () => fire("icon_hold_action", { action: "more-info" }),
      })
    );
    this.on(chip, "click", (e) => e.stopPropagation());
    this.on(chip, "pointerdown", (e) => e.stopPropagation());

    // In de grote vorm is de hoes de knop: tikken start of pauzeert, net als de
    // chip in de rijvorm. Dat is dezelfde afspraak, alleen groter.
    const hoes = this.$(".hoesgroot");
    if (hoes) {
      this.teardown_.push(
        bindActions(hoes, {
          onTap: () => fire("icon_tap_action", defaultTapAction(c.entity)),
          onHold: () => fire("icon_hold_action", { action: "more-info" }),
        })
      );
      this.on(hoes, "click", (e) => e.stopPropagation());
      this.on(hoes, "pointerdown", (e) => e.stopPropagation());
    }

    // Eén luisteraar voor alle knoppen samen, want wélke knoppen er staan
    // verandert met de toestand van de speler. Ze per stuk aanhangen zou bij
    // elke hertekening opnieuw moeten -- en zo krijg je drie keer dezelfde
    // luisteraar op één knop (zie de kop van base.js).
    const klik = (e) => {
      const knop = e.target.closest?.("[data-k]");
      if (!knop) return;
      e.stopPropagation();
      this.doe_(knop.dataset.k);
    };
    const spelerknop = this.$(".spelers");
    if (spelerknop) {
      this.on(spelerknop, "click", klik);
      this.on(spelerknop, "pointerdown", (e) => e.stopPropagation());
    }
    this.on(this.$(".ctl"), "click", klik);
    this.on(this.$(".vol"), "click", klik);
    this.on(this.$(".extra"), "click", klik);
    // Anders leest een tik op een knop ook als een tik op de kaart.
    this.on(this.$(".ctl"), "pointerdown", (e) => e.stopPropagation());
    this.on(this.$(".vol"), "pointerdown", (e) => e.stopPropagation());
    this.on(this.$(".extra"), "pointerdown", (e) => e.stopPropagation());

    this.sliders_ = new Map();
  }

  /** Eén knop, één service-aanroep. */
  doe_(soort) {
    const id = this.config.entity;
    const st = stateOf(this.hass, id);
    const roep = (service, data = {}) =>
      this.hass.callService("media_player", service, { entity_id: id, ...data });

    switch (soort) {
      case "power":
        return roep(isUit(st) ? "turn_on" : "turn_off");
      case "bron":
        // Het bronscherm hangt aan document.body, net als het zoekscherm --
        // zie de kop van bronkiezer.js voor waarom dat moet.
        return toonBronkiezer(this.hass, id, nameOf(this.hass, id, this.config.name), { alleenBedienen: alleenBedienen(this.config) });
      case "prev":
        return roep("media_previous_track");
      case "next":
        return roep("media_next_track");
      case "play":
        return roep(isSpelend(st) ? "media_pause" : "media_play");
      case "stop":
        return roep("media_stop");
      case "mute": {
        const geluid = geluidsSpeler(this.config);
        return this.hass.callService(
          "media_player",
          "volume_mute",
          { is_volume_muted: !isGedempt(stateOf(this.hass, geluid)) },
          { entity_id: geluid }
        );
      }
      case "vol-":
      case "vol+":
        return this.hass.callService(
          "media_player",
          soort === "vol+" ? "volume_up" : "volume_down",
          {},
          { entity_id: geluidsSpeler(this.config) }
        );
      case "shuffle":
        return this.hass.callService(
          "media_player",
          "shuffle_set",
          { shuffle: !shuffleAan(st) },
          { entity_id: id }
        );
      case "repeat":
        return this.hass.callService(
          "media_player",
          "repeat_set",
          { repeat: volgendeHerhaling(herhaalStand(st)) },
          { entity_id: id }
        );
      case "speler": {
        const lijst = this.spelers_();
        return toonSpelerKiezer(this.hass, lijst, id, (keuze) => this.kiesSpeler_(keuze), { alleenBedienen: alleenBedienen(this.config) });
      }
      case "sleep":
        // De timer loopt op de speler die je HOORT. Bij een groep is dat de
        // hoofdspeler, en dat is dezelfde entiteit waar de rest van deze kaart
        // ook op werkt.
        return toonSleepTimer(this.hass, id, nameOf(this.hass, id, this.config.name), { alleenBedienen: alleenBedienen(this.config) });
      case "search":
        // Eén knop, één scherm: zoeken bovenaan, de speakers onderin.
        return toonZoekscherm(this.hass, id, nameOf(this.hass, id, this.config.name), {
          radioModus: this.config.radio_mode === true,
          speakers: this.groepsSpelers_(),
          alleenBedienen: alleenBedienen(this.config),
        });
      default:
        return undefined;
    }
  }

  paint() {
    const c = this.config;
    const st = stateOf(this.hass, c.entity);
    const dood = !st || st.state === "unavailable";
    const aan = isActief(st);

    const top = this.$(".top");
    top.dataset.on = String(aan);
    top.classList.toggle("unavailable", dood);
    this.$(".card").style.setProperty("--tone", this.tone_());

    // De hoes wint van het domeinicoon, jouw icoon wint van allebei.
    const chip = this.$(".chip");
    const pic = c.show_artwork === false ? null : pictureOf(this.hass, c.entity, c.icon);
    const wens = pic ? `pic:${pic}` : c.icon || mediaIcoon(st);
    if (chip.dataset.icon !== wens) {
      chip.dataset.icon = wens;
      chip.classList.toggle("pic", Boolean(pic));
      chip.innerHTML = pic ? `<img src="${pic}" alt="" loading="lazy" />` : resolve(wens, "speaker");
    }
    chip.style.setProperty("--tone", aan && !pic ? this.tone_() : "var(--dac-ink-3)");

    // De grote hoes: de albumhoes als die er is, anders het icoon op formaat.
    const hoes = this.$(".hoesgroot");
    if (hoes && hoes.dataset.icon !== wens) {
      hoes.dataset.icon = wens;
      hoes.innerHTML = pic
        ? `<img src="${pic}" alt="" loading="lazy" />`
        : resolve(c.icon || mediaIcoon(st), "speaker");
    }

    const naam = nameOf(this.hass, c.entity, c.name);
    const speelt = watSpeeltEr(st, (s) => localizeState(this.hass, s));

    // De speakerbalk toont de naam van de SPELER zelf, ook als de kaart een
    // eigen naam draagt: waar het heen gaat is een apparaat, geen bijschrift.
    const balk = this.$(".spelers");
    if (balk) {
      const waar = nameOf(this.hass, c.entity);
      this.text(".spelers .waar", waar);
      balk.setAttribute("aria-label", t("Speaker kiezen. Nu: {naam}", { naam: waar }));
    }
    this.text(".nm", naam);
    this.text(".st", speelt);
    chip.setAttribute("aria-label", t("{naam} afspelen of pauzeren", { naam }));
    this.$(".hoesgroot")?.setAttribute("aria-label", t("{naam} afspelen of pauzeren", { naam }));
    top.setAttribute("aria-label", `${naam}, ${speelt}`);

    this.paintKnoppen_(st, dood);
    this.paintVolume_(st, dood);
    this.paintExtra_(st, dood);

    // De kaart zegt zelf wanneer zijn inhoud van maat verandert. De waarnemer
    // in volgRaster vangt alleen wat er daarna nog binnenkomt; een kind dat op
    // display:none gaat meldt zich daar niet af.
    meetRaster(this.$(".card"));
  }

  paintKnoppen_(st, dood) {
    const ctl = this.$(".ctl");
    const soorten = this.config.show_controls === false || dood ? [] : knoppenVoor(st);
    const sig = soorten.join(",");
    if (ctl.dataset.sig !== sig) {
      ctl.dataset.sig = sig;
      ctl.innerHTML = soorten
        .map(
          (s) =>
            `<button class="k ${s === "play" || s === "stop" ? "hoofd" : ""}" type="button"` +
            ` data-k="${s}" aria-label="${t(KNOPPEN[s].label)}">${resolve(KNOPPEN[s].icon)}</button>`
        )
        .join("");
    }

    // Alleen het afspeelicoon wisselt met de toestand; de rest staat vast.
    const play = ctl.querySelector('[data-k="play"]');
    if (play) {
      const wens = isSpelend(st) ? "pause" : "play";
      if (play.dataset.icon !== wens) {
        play.dataset.icon = wens;
        play.innerHTML = resolve(wens);
      }
    }
  }

  paintVolume_(st, dood) {
    const box = this.$(".vol");
    // Het volume kan bij een ándere entiteit horen dan de speler: een tv met een
    // soundbar eronder. Dan bepaalt die soundbar wat er te regelen valt.
    const geluid = geluidsSpeler(this.config);
    const gst = geluid === this.config.entity ? st : stateOf(this.hass, geluid);
    const delen = this.config.show_volume === false || dood ? [] : volumeVoor(gst);

    // De bron hoort bij de SPELER, niet bij de geluidsentiteit: het volume mag
    // van de soundbar komen, de zender komt altijd van het kastje zelf.
    const bron = dood ? null : bronVoor(st, { tonen: this.config.show_source !== false });

    // De regel blijft staan zolang er iets op staat. Een tv-ontvanger zonder
    // geluidsentiteit heeft geen volume maar wél zenders, en dan draagt deze
    // regel alleen de bronknop.
    box.hidden = !delen.length && !bron;
    if (box.hidden) {
      box.dataset.sig = "";
      this.sliders_?.delete("volume");
      return;
    }

    const toonPct = heeftVolume(gst) && (delen.includes("slider") || delen.includes("steps"));
    const sig = [...delen, bron ? "bron" : "", toonPct ? "pct" : ""].join(",");
    if (box.dataset.sig !== sig) {
      box.dataset.sig = sig;
      box.innerHTML =
        (delen.includes("mute")
          ? `<button class="k" type="button" data-k="mute" aria-label="${t("Dempen")}">${resolve("volume")}</button>`
          : "") +
        (delen.includes("slider") ? sliderHtml("volume") : "") +
        (delen.includes("steps")
          ? `<button class="k" type="button" data-k="vol-" aria-label="${t("Zachter")}">${resolve("minus")}</button>` +
            `<button class="k" type="button" data-k="vol+" aria-label="${t("Harder")}">${resolve("plus")}</button>`
          : "") +
        // Het percentage alleen als de speler zijn volume ook echt kent. Een
        // tv-ontvanger zonder eigen geluid meldde anders "0%" terwijl de
        // televisie gewoon geluid gaf. Zie `heeftVolume` in media-logica.js.
        (toonPct ? `<span class="pct tnum"></span>` : "") +
        (bron
          ? `<button class="bronknop" type="button" data-k="bron">${resolve("tv")}<b></b></button>`
          : "");
      this.sliders_?.delete("volume");
      box.querySelector(".slider")?.setAttribute("aria-label", t("Volume"));
    }

    const bronknop = box.querySelector(".bronknop");
    if (bronknop) {
      const naam = bron.nu || t("Bron");
      this.text(bronknop.querySelector("b"), naam);
      bronknop.setAttribute("aria-label", t("Bron kiezen, nu {naam}", { naam }));
      bronknop.title = tn(bron.aantal, "Kies uit {n} bron", "Kies uit {n} bronnen");
    }

    const gedempt = isGedempt(gst);
    const pct = volumePct(gst);

    const mute = box.querySelector('[data-k="mute"]');
    if (mute) {
      const wens = gedempt ? "volumeMute" : "volume";
      if (mute.dataset.icon !== wens) {
        mute.dataset.icon = wens;
        mute.innerHTML = resolve(wens);
      }
      mute.setAttribute("aria-pressed", String(gedempt));
    }

    const el = box.querySelector(".slider");
    if (el) {
      this.attach_(el, "volume", {
        value: () => volumePct(stateOf(this.hass, geluidsSpeler(this.config))),
        onInput: (v) => this.setSlider_(el, v),
        onCommit: (v) =>
          this.hass.callService(
            "media_player",
            "volume_set",
            { volume_level: v / 100 },
            { entity_id: geluidsSpeler(this.config) }
          ),
        disabled: () => isDead(stateOf(this.hass, geluidsSpeler(this.config))),
      });
      // Tijdens het slepen niet overschrijven: dan trilt de schuif tussen waar
      // je vinger is en wat de speler net terugmeldde.
      if (!el.classList.contains("dragging")) this.setSlider_(el, pct);
    }
    // Gedempt is geen volume van 0: de schuif blijft staan waar hij stond, en
    // de tekst zegt wat er aan de hand is.
    if (toonPct) this.text(".pct", gedempt ? t("Gedempt") : `${pct}%`);
  }

  paintExtra_(st, dood) {
    const box = this.$(".extra");
    const soorten =
      dood || this.config.show_controls === false
        ? []
        : extraVoor(st, {
            zoeken: this.config.show_search !== false,
            sleep: this.config.sleep_timer === true,
          });
    box.hidden = !soorten.length;
    // Alleen bedienen (bedienen.js): de zoekknop opent de favorieten en de afspeellijsten, zonder zoekveld.
    const bedienen = alleenBedienen(this.config);
    const knopVan = (soort) =>
      soort === "search" && bedienen ? { icon: "star", label: nt("Favorieten en afspeellijsten") } : KNOPPEN[soort];
    const sig = soorten.join(",") + (bedienen ? "|bedienen" : "");
    if (box.dataset.sig !== sig) {
      box.dataset.sig = sig;
      box.innerHTML = soorten
        .map((soort, i) =>
          // De rek duwt zoeken en speakers naar rechts, weg van shuffle en
          // herhalen: instellen links, iets nieuws kiezen rechts.
          `${soort === "search" && i > 0 ? `<span class="rek"></span>` : ""}` +
          `<button class="k" type="button" data-k="${soort}"` +
          ` aria-label="${t(knopVan(soort).label)}">${resolve(knopVan(soort).icon)}</button>`
        )
        .join("");
    }
    if (!soorten.length) return;

    const shuffleKnop = box.querySelector('[data-k="shuffle"]');
    if (shuffleKnop) shuffleKnop.setAttribute("aria-pressed", String(shuffleAan(st)));

    const herhaalKnop = box.querySelector('[data-k="repeat"]');
    if (herhaalKnop) {
      const stand = herhaalStand(st);
      const wens = stand === "one" ? "repeatOne" : "repeat";
      if (herhaalKnop.dataset.icon !== wens) {
        herhaalKnop.dataset.icon = wens;
        herhaalKnop.innerHTML = resolve(wens);
      }
      herhaalKnop.setAttribute("aria-pressed", String(stand !== "off"));
      herhaalKnop.setAttribute(
        "aria-label",
        { off: t("Herhalen: uit"), all: t("Herhalen: alles"), one: t("Herhalen: dit nummer") }[stand]
      );
    }

    // Staat het zoekscherm open op déze speler, dan houdt het zijn hass bij --
    // anders weet het niet wie er meespeelt in de groep.
    const scherm = document.querySelector("domotiapp-media-browser");
    if (scherm?.hasAttribute("open")) scherm.hass = this.hass;

    // En de speakerkiezer, om dezelfde reden: daar kan sinds 0.21.0 ook
    // gekoppeld worden, en `group_members` verandert pas als de speakers het
    // bevestigd hebben.
    const kiezer = document.querySelector("domotiapp-speler-kiezer");
    if (kiezer?.hasAttribute("open")) kiezer.hass = this.hass;
  }

  /** Hang een schuif aan zodra hij bestaat, en niet twee keer. */
  attach_(el, soort, opts) {
    if (!el || this.sliders_.has(soort)) return;
    const off = bindSlider(el, opts);
    this.sliders_.set(soort, off);
    this.teardown_.push(off);
  }

  setSlider_(el, v) {
    if (!el) return;
    el.style.setProperty("--v", `${v}%`);
    el.setAttribute("aria-valuenow", String(v));
    this.text(".pct", `${v}%`);
  }

  getCardSize() {
    if (this.config?.layout === "groot") return 8;
    const st = stateOf(this.hass, this.config?.entity);
    return rijenVoor(this.config, st, stateOf(this.hass, geluidsSpeler(this.config)));
  }

  getGridOptions() {
    // "auto": de kaart is zo hoog als zijn inhoud. Dat geldt voor allebei de
    // vormen -- de rijvorm groeit met de volumeregel mee, en de grote vorm met
    // de hoes. Een vast aantal rasterrijen zou bij de een een strook leeg laten
    // en bij de ander de hoes afkappen.
    //
    // `min_rows` is de GEMETEN hoogte en geen vast getal. Stond hier 1 (en 6
    // voor de grote vorm), en dan mag het formaatgreepje in de kaarteditor het
    // vak kleiner maken dan de inhoud -- waarna de kaart over zijn buurman heen
    // schildert. Zie gemetenRijen in rasterhoogte.js.
    const groot = this.config?.layout === "groot";
    const rijen = this.minRijen_(".card", groot ? 6 : this.getCardSize());
    if (groot) {
      return { columns: 12, rows: "auto", min_columns: 6, min_rows: rijen };
    }
    return { columns: 12, rows: "auto", min_columns: 4, min_rows: rijen };
  }

  static getConfigElement() {
    return document.createElement("domotiapp-media-card-editor");
  }

  static getStubConfig(hass, entities) {
    const speler = entities?.find((e) => e.startsWith("media_player."));
    return speler ? { entity: speler } : {};
  }
}

class MediaEditor extends DacEditor {
  defaults() {
    return {
      layout: "row",
      show_artwork: true,
      show_volume: true,
      show_source: true,
      show_controls: true,
      show_search: true,
      icon_tap_action: { action: "toggle" },
      tap_action: { action: "more-info" },
    };
  }

  pickers() {
    return [
      { key: "icon", kind: "icon", label: t("Icoon"), fallback: "speaker" },
    ];
  }

  schema() {
    return [
      { name: "entity", selector: sel.entity("media_player") },
      { name: "name", selector: sel.text() },
      { name: "speaker_select", selector: sel.bool() },
      {
        name: "players",
        selector: { entity: { domain: "media_player", multiple: true } },
      },
      {
        name: "layout",
        selector: sel.select([
          { value: "row", label: t("Rij (één rasterrij hoog)") },
          { value: "groot", label: t("Groot (telefoonformaat, grote knoppen)") },
        ]),
      },
      { name: "volume_entity", selector: sel.entity("media_player") },
      { name: "show_artwork", selector: sel.bool() },
      { name: "show_controls", selector: sel.bool() },
      { name: "show_volume", selector: sel.bool() },
      { name: "show_source", selector: sel.bool() },
      { name: "radio_mode", selector: sel.bool() },
      {
        name: "speakers",
        selector: {
          entity: { domain: "media_player", integration: "music_assistant", multiple: true },
        },
      },
      { name: "show_search", selector: sel.bool() },
      { name: "sleep_timer", selector: sel.bool() },
      BEDIENEN_VELD,
      { name: "icon_tap_action", selector: sel.action("toggle") },
      { name: "icon_hold_action", selector: sel.action("more-info") },
      { name: "tap_action", selector: sel.action("more-info") },
      { name: "hold_action", selector: sel.action("more-info") },
    ];
  }

  label(s) {
    return (
      {
        entity: t("Mediaspeler"),
        name: t("Naam (overschrijft die van de speler)"),
        speaker_select: t("Algemene mediaspeler"),
        players: t("Welke speakers je mag kiezen"),
        layout: t("Vorm"),
        volume_entity: t("Geluid van (optioneel)"),
        show_artwork: t("Albumhoes tonen"),
        show_controls: t("Knoppen tonen"),
        show_volume: t("Volume tonen"),
        show_source: t("Bronknop tonen"),
        radio_mode: t("Doorspelen na een nummer"),
        speakers: t("Speakers om mee te groeperen"),
        show_search: t("Zoeken en groeperen tonen"),
        sleep_timer: t("Sleeptimer tonen"),
        alleen_bedienen: t(BEDIENEN_LABEL),
        icon_tap_action: t("Tikken op het icoon"),
        icon_hold_action: t("Vasthouden op het icoon"),
        tap_action: t("Tikken op de kaart"),
        hold_action: t("Vasthouden op de kaart"),
      }[s.name] ?? super.label(s)
    );
  }

  helper(s) {
    if (s.name === "entity")
      return t("Welke knoppen er verschijnen leest de kaart uit de speler zelf: wat hij niet kan, komt er niet op.");
    if (s.name === "speaker_select")
      return t("De kaart krijgt er een balk bij waarmee je kiest waar de muziek heen gaat. De speler hierboven is de standaard; de keuze wordt per apparaat onthouden, dus je telefoon en de tablet in de gang kunnen op iets anders staan.");
    if (s.name === "players")
      return t("Laat je dit leeg, dan staan de speakers van Music Assistant in de lijst -- geen televisies of streamers, want daar stuur je geen muziek naartoe. Vul je er zelf een paar in, dan is dat de lijst, wat er ook in staat.");
    if (s.name === "layout")
      return t("Groot is bedoeld voor een pop-up of een kolom waar de kaart alle ruimte krijgt: grote hoes, grote knoppen.");
    if (s.name === "volume_entity")
      return t("Zit het geluid ergens anders dan het beeld — een tv met een soundbar eronder — kies dan hier de speler die het volume regelt. Leeg laten betekent: de speler zelf.");
    if (s.name === "show_artwork")
      return t("Speelt er iets met een hoes, dan vult die de chip. Een eigen icoon gaat voor.");
    if (s.name === "show_volume")
      return t("De volumeregel verschijnt zodra er iets speelt en verdwijnt als de speler uit gaat.");
    if (s.name === "sleep_timer")
      return t("Zet er een knop bij waarmee je instelt hoe lang de muziek nog mag doorspelen. De laatste seconden zakt het volume weg, daarna pauzeert de speler en gaat het volume terug naar waar het stond. De timer loopt in Home Assistant zelf, dus hij telt gewoon door als je je telefoon weglegt.");
    if (s.name === "speakers")
      return t("De speakers die onderin het zoekscherm staan om samen te laten spelen. Laat je dit leeg op een algemene mediaspeler, dan zijn dat dezelfde speakers als in de keuzelijst; op een gewone kaart valt hij terug op het label \"Music Assistant Media\" in Home Assistant.");
    if (s.name === "radio_mode")
      return t("Zoals Spotify: is het gekozen nummer klaar, dan zoekt Music Assistant er zelf muziek bij in plaats van te stoppen. Staat dit uit, dan kan het nog steeds per keer via het menu bij een treffer.");
    if (s.name === "show_source")
      return t("Voor een tv-ontvanger of een versterker met ingangen: een knop met de zender die nu aanstaat, die een zoekbaar overzicht opent. Kan de speler geen bron kiezen, dan verschijnt hij niet.");
    if (s.name === "alleen_bedienen")
      return t("{algemeen} Hier: de zoekknop opent de favorieten en de afspeellijsten, de kiezers hebben geen zoekveld, en de sleeptimer alleen de snelknoppen.", { algemeen: t(BEDIENEN_HELPER) });
    if (s.name === "show_search")
      return t("De zoekknop opent Music Assistant over het hele scherm. Alleen bij een speler van Music Assistant; groeperen komt erbij als de speler dat aankan.");
    return undefined;
  }
}

registerEditor("domotiapp-media-card-editor", MediaEditor);
registerCard("domotiapp-media-card", MediaCard, {
  name: nt("DomotiApp Mediaspeler"),
  description: nt("Wat er speelt, de knoppen die de speler aankan, en het volume."),
});
