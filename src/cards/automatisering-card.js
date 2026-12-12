/**
 * DomotiApp Automatiseringen: de klant maakt zelf eenvoudige automatiseringen.
 *
 * Gevraagd op 31 oktober 2026, via de beheersessie. De eigenaar zet in de editor
 * de lampen met de goede naam; daaruit kiest de klant. Met een plusje een nieuwe
 * regel: welke lampen, hoe fel, wanneer aan en wanneer uit (een tijd, of de zon
 * met een verschuiving), en op welke dagen. Elke regel kan uit en weg. Eerst
 * verlichting, sinds 0.97.0 rolluiken en sinds 0.101.0 speakers van Music Assistant.
 *
 * ## De vakantiemodus staat apart
 *
 * De eigenaar, nadrukkelijk: het plusje maakt een gewone automatisering, en er
 * staat niet bij elke regel iets over vakantie. Vakantie is een eigen blok met een
 * schakelaar en een eigen plusje. Staat hij aan, dan pauzeren de gewone regels, en
 * lopen de vakantieregels elke dag tot een kwartier vroeger of later. Sinds 0.110.0
 * staan de vakantieregels er pas als de schakelaar aan staat (`vakantieOpen`).
 *
 * ## De windbeveiliging staat op de kaart
 *
 * Sinds 0.132.0, als er zonneschermen op een kaart staan: de wind van nu, de grens, de schermen en de laatste keer dat de
 * wind ingreep. De eigenaar zag zijn schermen bij een windstoot omlaag gaan en wist niet waarom; het stond alleen in de
 * editor. Een tik opent de windsensor. Zie `windBlok` in de logica.
 *
 * Sinds 0.133.0 is het de eerste rij onder Automatiseringen, en dan staat daar geen "Nog geen automatiseringen". De
 * eigenaar: het is een automatisering die draait, dus hoort hij in die lijst. Het blok onder Favorieten van 0.132.0 is weg.
 *
 * Sinds 0.134.0 opent een tik het dialoog van de windbeveiliging (`automatisering-wind-scherm.js`), net als een regel; de
 * windsensor staat daar als knop in. Wijzigen kan alleen een beheerder.
 *
 * ## Wat de kaart doet en wat niet
 *
 * De kaart VOERT NIETS UIT. Dat doet de integratie (`automatisering/`), die ook
 * zelf toetst welke lampen er mogen; zie de kop van `const.py` daar.
 */

import { alleenBedienen } from "../bedienen.js";
import { DacCard, INCOMPLETE, TONES, escapeHtml, registerCard, registerEditor } from "../base.js";
import { DacEditor, sel } from "../editor/base.js";
import { resolve } from "../icons.js";
import { nameOf } from "../ha.js";
import { BlijvendAbonnement, Verbindingswacht } from "../herkansing.js";
import { meetRaster, volgRaster } from "../rasterhoogte.js";
import { bindToggle, setToggle, toggleCss, toggleHtml } from "../toggle.js";
import { vraagBevestiging } from "../vraag.js";
import {
  alleenRolluiken,
  alleenSpeakers,
  favorietOnder,
  favorietenVoor,
  lampenKort,
  lampenUit,
  nieuweFavoriet,
  nieuweRegel,
  regelKop,
  regelTekst,
  regelsVoor,
  vakantieOpen,
  verdachteSchermen,
  windBlok,
} from "./automatisering-logica.js";
import { automatiseringScherm, toonAutomatiseringScherm } from "./automatisering-scherm.js";
import { toonWindScherm, windScherm } from "./automatisering-wind-scherm.js";
import { nt, t } from "../taal.js";

const COMMANDO = "domotiapp_lovelace/automatisering";

class AutomatiseringCard extends DacCard {
  static css = /* css */ `
    /* Alleen bedienen (bedienen.js, sinds 0.159.0): +, verwijderen, en een regel openen om te bewerken. */
    :host([bedienen]) .plus, :host([bedienen]) .weg { display: none !important; }
    :host { display: block; }
    *, *::before, *::after { box-sizing: border-box; }
    [hidden] { display: none !important; }

    .card {
      min-height: var(--dac-raster, 56px);
      padding: 11px 12px;
      display: flex; flex-direction: column; justify-content: center; gap: 8px;
    }
    :host([bare]) .card { background: none; box-shadow: none; }

    .kop { display: flex; align-items: center; gap: 10px; min-height: 34px; }
    /* Elke titel is vet en heeft een icoon, allemaal gelijk. De eigenaar, 31 oktober 2026: "Alle
       titels moeten vet gedrukt zijn en een icon hebben." Het icoon is even breed als dat van een
       rij, zodat de tekst eronder op dezelfde lijn begint. */
    .titel { flex: 1 1 auto; min-width: 0; font-size: 14px; font-weight: 700; letter-spacing: -.01em; color: var(--dac-ink); }
    .kico { width: 36px; height: 34px; flex: 0 0 auto; display: grid; place-items: center; color: var(--dac-accent-hi); }
    .kico .icon { width: 19px; height: 19px; }

    .plus, .weg {
      width: 34px; height: 34px; flex: 0 0 auto; padding: 0; cursor: pointer;
      display: grid; place-items: center; border-radius: var(--dac-radius-pill);
      background: var(--dac-surface); border: 1px solid var(--dac-border);
      color: var(--dac-ink-2); font: inherit;
      transition: background 160ms ease, color 160ms ease;
    }
    @media (hover: hover) {
      .plus:hover, .weg:hover { background: var(--dac-surface-hi); color: var(--dac-ink); }
    }
    .plus .icon, .weg .icon { width: 16px; height: 16px; }

    .lijst { display: flex; flex-direction: column; }
    .lijst .rij { padding: 9px 0; }
    .lijst .rij:first-child { padding-top: 2px; }
    .lijst .rij:last-child { padding-bottom: 2px; }
    .lijst .rij + .rij { border-top: 1px solid var(--dac-border); }
    .leeg, .uitleg { font-size: 12px; line-height: 1.4; color: var(--dac-ink-2); }
    .pauze { font-size: 12px; line-height: 1.4; color: var(--dac-warn); }

    .rij {
      display: flex; align-items: center; gap: 10px; min-height: 40px;
      cursor: pointer; -webkit-tap-highlight-color: transparent;
    }
    .ico {
      width: 36px; height: 36px; flex: 0 0 auto; display: grid; place-items: center;
      border-radius: 50%; color: var(--dac-ink-3);
      background: var(--dac-surface); border: 1px solid var(--dac-border);
      transition: color 160ms ease, border-color 160ms ease;
    }
    .ico .icon { width: 18px; height: 18px; --mdc-icon-size: 18px; }
    /* Alleen het icoon draagt de toestand. */
    .rij[data-aan="true"] .ico {
      color: var(--dac-accent-hi);
      border-color: color-mix(in srgb, var(--dac-accent-hi) 45%, transparent);
    }
    .txt { min-width: 0; flex: 1 1 auto; display: flex; flex-direction: column; gap: 1px; }
    .nm { font-size: 13.5px; font-weight: 500; line-height: 1.25; }
    .st, .lp { font-size: 11.5px; line-height: 1.3; color: var(--dac-ink-2); }
    .nm, .lp { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .rij[data-aan="false"] .nm { color: var(--dac-ink-2); }

    .vakantie, .favorieten {
      display: flex; flex-direction: column; gap: 8px;
      padding-top: 10px; border-top: 1px solid var(--dac-border);
    }
    /* De windbeveiliging (0.132.0), sinds 0.133.0 de eerste rij onder Automatiseringen: geen schakelaar, alleen wat er
       is. De regels eronder lopen door op een telefoon. Staan er regels onder, dan een lijn ertussen, net als tussen rijen. */
    .wind { align-items: flex-start; padding: 2px 0 9px; }
    .wind:not([hidden]) + .lijst:not(:empty) { border-top: 1px solid var(--dac-border); }
    .wind:not([hidden]) + .lijst .rij:first-child { padding-top: 9px; }
    .wind .ico { color: var(--dac-accent-hi); border-color: color-mix(in srgb, var(--dac-accent-hi) 45%, transparent); }
    .wind[data-soort="te_hard"] .ico, .wind[data-soort="geen_meting"] .ico {
      color: var(--dac-warn); border-color: color-mix(in srgb, var(--dac-warn) 45%, transparent);
    }
    .wind[data-soort="geen_sensor"] .ico, .wind[data-soort="uit"] .ico { color: var(--dac-ink-3); border-color: var(--dac-border); }
    .wind .wk { font-size: 12px; line-height: 1.3; font-weight: 500; color: var(--dac-ink); }
    .wind[data-soort="te_hard"] .wk, .wind[data-soort="geen_meting"] .wk { color: var(--dac-warn); }
    .wind .wr { font-size: 11.5px; line-height: 1.3; color: var(--dac-ink-2); overflow-wrap: anywhere; }
    .wind .wr.ink3 { color: var(--dac-ink-3); }
    /* De vakantieregels klappen open als de vakantiemodus aan gaat (0.110.0, vakantieOpen). */
    .vakblok { display: flex; flex-direction: column; gap: 8px; }

    ${toggleCss}
    .toggle { width: 42px; height: 24px; flex: 0 0 auto; }
    .toggle .knob { width: 18px; height: 18px; }
    .toggle[aria-checked="true"] .knob { --knob: 20px; }

    :focus-visible { outline: 2px solid var(--dac-accent-hi); outline-offset: 2px; }
  `;

  constructor() {
    super();
    this.verbinding_ = new Verbindingswacht();
    this.stand_ = null;
  }

  validate(config) {
    const c = { ...config };
    if (!lampenUit(c).length) c[INCOMPLETE] = t("Kies minstens één lamp, rolluik, zonnescherm of speaker.");
    return c;
  }

  lampen_() {
    return lampenUit(this.config);
  }

  naamVanLamp_(id) {
    return this.lampen_().find((l) => l.entity === id)?.naam || nameOf(this.hass, id);
  }

  /** De lichtsensor die de beheerder koos, voor "als het donker wordt"; zie `automatisering/licht.py`. */
  lichtsensor_() {
    const id = this.config.lichtsensor;
    return typeof id === "string" && id.startsWith("sensor.") ? id : null;
  }

  metVakantie_() {
    return this.config.vakantie !== false;
  }

  metFavorieten_() {
    return this.config.favorieten !== false;
  }

  watched() {
    const sensor = this.stand_?.wind?.sensor;
    return [...this.lampen_().map((l) => l.entity), ...(sensor ? [sensor] : [])];
  }

  template() {
    this.toggleAttribute("bedienen", alleenBedienen(this.config));
    this.toggleAttribute("bare", Boolean(this.config.bare));
    const plus = (groep, label) =>
      `<button class="plus" type="button" data-groep="${groep}" aria-label="${escapeHtml(label)}">${resolve("plus")}</button>`;
    const titel = (icoon, tekst) => `<span class="kico">${resolve(icoon)}</span><span class="titel">${escapeHtml(tekst)}</span>`;
    return `
      <div class="card surface" style="--tone:${TONES.accent}">
        <div class="kop">
          ${titel("clock", this.config.name || t("Automatiseringen"))}
          ${plus("gewoon", t("Nieuwe automatisering"))}
        </div>
        <div class="pauze" hidden>${escapeHtml(t("Gepauzeerd: de vakantiemodus staat aan."))}</div>
        <div class="leeg" data-groep="gewoon" hidden>${escapeHtml(t("Nog geen automatiseringen. Maak er een met het plusje."))}</div>
        <div class="rij wind" role="button" tabindex="0" data-aan="true" hidden>
          <span class="ico">${resolve("awning")}</span>
          <span class="txt"></span>
        </div>
        <div class="lijst" data-groep="gewoon"></div>
        ${
          this.metFavorieten_()
            ? `<div class="favorieten">
                <div class="kop">
                  ${titel("star", t("Favorieten"))}
                  ${plus("favoriet", t("Nieuwe favoriet"))}
                </div>
                <div class="leeg" data-groep="favoriet" hidden>${escapeHtml(t("Knoppen voor de favorietenkaart: één tik zet alles zoals je het hier kiest."))}</div>
                <div class="lijst" data-groep="favoriet"></div>
              </div>`
            : ""
        }
        ${
          this.metVakantie_()
            ? `<div class="vakantie">
                <div class="kop vrij" data-aan="false">
                  ${titel("beach", t("Vakantiemodus"))}
                  ${toggleHtml({ label: t("Vakantiemodus") })}
                </div>
                <div class="vakblok" hidden>
                  <div class="kop">
                    ${titel("calendar", t("Vakantieregels"))}
                    ${plus("vakantie", t("Nieuwe vakantieregel"))}
                  </div>
                  <div class="lijst" data-groep="vakantie"></div>
                  <div class="uitleg">${escapeHtml(t("Elke dag tot 15 minuten vroeger of later, zodat het huis bewoond lijkt."))}</div>
                </div>
              </div>`
            : ""
        }
      </div>`;
  }

  wire() {
    for (const plus of this.$$(".plus")) {
      this.on(plus, "click", () =>
        toonAutomatiseringScherm(
          this,
          plus.dataset.groep === "favoriet" ? nieuweFavoriet(this.lampen_()) : nieuweRegel(this.lampen_(), plus.dataset.groep === "vakantie")
        )
      );
    }
    for (const lijst of this.$$(".lijst")) this.on(lijst, "click", (e) => this.tikOpLijst_(e));
    const windRij = this.$(".wind");
    const openWind = () => {
      if (alleenBedienen(this.config)) return;
      if (this.stand_?.wind) toonWindScherm(this, this.stand_.wind);
    };
    this.on(windRij, "click", openWind);
    this.on(windRij, "keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openWind();
      }
    });
    const schakelaar = this.$(".vrij .toggle");
    if (schakelaar) {
      bindToggle(schakelaar, {
        value: () => this.stand_?.vakantie === true,
        set: (aan) => this.zetVakantie_(aan),
        disabled: () => !this.stand_,
      });
    }

    this.abonnement_ = new BlijvendAbonnement({ type: `${COMMANDO}/subscribe` }, (stand) => {
      this.stand_ = stand;
      if (this.hass) this.paint();
    });
    this.abonnement_.start(this.hass);
    this.teardown_.push(() => this.abonnement_.stop());
    this.teardown_.push(volgRaster(this.$(".card")));
    this.teardown_.push(() => {
      this.stand_ = null;
      // Een wijziging in de editor bouwt de kaart opnieuw; dan klopt het scherm niet meer.
      const scherm = automatiseringScherm();
      if (scherm?.isVan(this)) scherm.sluit();
      const wind = windScherm();
      if (wind?.isVan(this)) wind.sluit();
    });
  }

  set hass(hass) {
    const terug = this.verbinding_.herverbonden(hass);
    super.hass = hass;
    if (terug && this.wired_) this.abonnement_?.start(hass);
  }

  get hass() {
    return super.hass;
  }

  regel_(id) {
    return this.stand_?.regels?.find((r) => r.id === id);
  }

  tikOpLijst_(e) {
    // Alleen bedienen: een regel openen is bewerken.
    if (alleenBedienen(this.config)) return;
    const rij = e.target.closest(".rij");
    if (!rij) return;
    if (rij.dataset.favoriet) {
      const favoriet = this.stand_?.favorieten?.find((f) => f.id === rij.dataset.favoriet);
      if (!favoriet) return;
      if (e.target.closest(".weg")) this.verwijderFavoriet_(favoriet);
      else toonAutomatiseringScherm(this, { ...favoriet, favoriet: true });
      return;
    }
    const regel = this.regel_(rij.dataset.id);
    if (!regel) return;
    if (e.target.closest(".weg")) this.verwijder_(regel);
    else toonAutomatiseringScherm(this, regel);
  }

  /** Een commando, met de melding in het log als het misgaat. Het abonnement zet de stand weer goed. */
  stuur_(bericht) {
    return this.hass.connection.sendMessagePromise(bericht);
  }

  /** Het scherm roept dit aan, en toont zelf de fout. */
  opslaan(regel) {
    return this.stuur_({ type: `${COMMANDO}/opslaan`, regel });
  }

  /** Het winddialoog roept dit aan, en toont zelf de fout. Alleen een beheerder; dat toetst de server. */
  opslaanWind(instelling) {
    return this.stuur_({ type: `${COMMANDO}/wind_opslaan`, ...instelling });
  }

  /** Het scherm roept dit aan, en toont zelf de fout. */
  opslaanFavoriet(favoriet) {
    return this.stuur_({ type: `${COMMANDO}/favoriet_opslaan`, favoriet });
  }

  async verwijderFavoriet_(favoriet) {
    const ja = await vraagBevestiging({
      title: t("Favoriet verwijderen?"),
      text: favoriet.naam,
      confirmText: t("Verwijderen"),
    });
    if (ja) this.stuur_({ type: `${COMMANDO}/favoriet_verwijder`, favoriet: favoriet.id }).catch((f) => this.mislukt_(f));
  }

  async verwijder_(regel) {
    const ja = await vraagBevestiging({
      title: t("Automatisering verwijderen?"),
      text: regelKop(regel, this.lampen_(), (id) => nameOf(this.hass, id)),
      confirmText: t("Verwijderen"),
    });
    if (ja) this.stuur_({ type: `${COMMANDO}/verwijder`, regel: regel.id }).catch((f) => this.mislukt_(f));
  }

  mislukt_(fout) {
    console.warn("DomotiApp Automatiseringen:", fout);
    if (this.hass) this.paint();
  }

  zetVakantie_(aan) {
    this.stuur_({ type: `${COMMANDO}/vakantie`, aan }).catch((f) => this.mislukt_(f));
  }

  rijenHtml_(regels) {
    const naamVan = (id) => nameOf(this.hass, id);
    return regels
      .map(
        (r) => `
        <div class="rij" data-id="${escapeHtml(r.id)}" data-aan="${r.actief !== false}">
          <span class="ico">${resolve(alleenSpeakers(r.lampen) ? "music" : alleenRolluiken(r.lampen) ? "shutter" : "bulb")}</span>
          <span class="txt">
            <span class="nm">${escapeHtml(regelKop(r, this.lampen_(), naamVan))}</span>
            <span class="st">${escapeHtml(regelTekst(r))}</span>
            ${r.naam ? `<span class="lp">${escapeHtml(lampenKort(r, this.lampen_(), naamVan))}</span>` : ""}
          </span>
          <button class="weg" type="button" aria-label="${escapeHtml(t("Verwijderen"))}">${resolve("bin")}</button>
          ${toggleHtml({ label: t("Aan of uit") })}
        </div>`
      )
      .join("");
  }

  /** De favorieten: geen schakelaar, want ze gaan op een tik op de favorietenkaart. */
  tekenFavorieten_(lijst, favorieten) {
    const sig = JSON.stringify(favorieten) + this.lampen_().map((l) => l.naam).join();
    if (lijst.dataset.sig === sig) return;
    lijst.dataset.sig = sig;
    const naamVan = (id) => nameOf(this.hass, id);
    lijst.innerHTML = favorieten
      .map(
        (f) => `
        <div class="rij" data-favoriet="${escapeHtml(f.id)}" data-aan="true">
          <span class="ico">${resolve(f.icoon, "star")}</span>
          <span class="txt">
            <span class="nm">${escapeHtml(f.naam)}</span>
            <span class="lp">${escapeHtml(favorietOnder(f, this.lampen_(), naamVan))}</span>
          </span>
          <button class="weg" type="button" aria-label="${escapeHtml(t("Verwijderen"))}">${resolve("bin")}</button>
        </div>`
      )
      .join("");
  }

  /** Teken een lijst opnieuw als er iets aan veranderde, en koppel de schakelaars. */
  tekenLijst_(lijst, regels) {
    const sig = JSON.stringify(regels) + this.lampen_().map((l) => l.naam).join();
    if (lijst.dataset.sig === sig) return;
    lijst.dataset.sig = sig;
    lijst.innerHTML = this.rijenHtml_(regels);
    for (const rij of lijst.querySelectorAll(".rij")) {
      const schakelaar = rij.querySelector(".toggle");
      const id = rij.dataset.id;
      setToggle(schakelaar, rij.dataset.aan === "true");
      bindToggle(schakelaar, {
        value: () => this.regel_(id)?.actief !== false,
        set: (actief) => this.stuur_({ type: `${COMMANDO}/actief`, regel: id, actief }).catch((f) => this.mislukt_(f)),
      });
    }
  }

  paint() {
    const stand = this.stand_;
    if (stand) {
      const lampen = this.lampen_();
      const gewoon = regelsVoor(stand.regels, lampen, false);
      this.tekenLijst_(this.$('.lijst[data-groep="gewoon"]'), gewoon);
      // De windbeveiliging is ook een automatisering: staat hij er, dan is de lijst niet leeg.
      const metWind = this.tekenWind_(stand.wind);
      this.$('.leeg[data-groep="gewoon"]').hidden = gewoon.length > 0 || metWind;
      const fav = this.$('.lijst[data-groep="favoriet"]');
      if (fav) {
        const favorieten = favorietenVoor(stand.favorieten, lampen);
        this.tekenFavorieten_(fav, favorieten);
        this.$('.leeg[data-groep="favoriet"]').hidden = favorieten.length > 0;
      }
      const vak = this.$('.lijst[data-groep="vakantie"]');
      if (vak) {
        this.tekenLijst_(vak, regelsVoor(stand.regels, lampen, true));
        const schakelaar = this.$(".vrij .toggle");
        setToggle(schakelaar, stand.vakantie === true);
        this.$(".vrij").dataset.aan = String(stand.vakantie === true);
        this.$(".vakblok").hidden = !vakantieOpen(stand);
      }
      this.$(".pauze").hidden = !(stand.vakantie === true && gewoon.length);
    }
    meetRaster(this.$(".card"));
  }

  /** De rij Windbeveiliging; geeft terug of hij er staat. */
  tekenWind_(wind) {
    const vak = this.$(".wind");
    const blok = windBlok(wind, this.hass?.states, (id) => this.naamVanLamp_(id));
    vak.hidden = !blok;
    if (!blok) return false;
    const html = `
      <span class="nm">${escapeHtml(t("Windbeveiliging"))}</span>
      <span class="wk">${escapeHtml(blok.kop)}</span>
      <span class="st">${escapeHtml(blok.uitleg)}</span>
      ${blok.regels.map((r, i) => `<span class="wr${i === blok.regels.length - 1 ? " ink3" : ""}">${escapeHtml(r)}</span>`).join("")}`;
    const txt = vak.querySelector(".txt");
    if (txt.dataset.html !== html) {
      txt.innerHTML = html;
      txt.dataset.html = html;
    }
    vak.dataset.soort = blok.soort;
    const scherm = windScherm();
    if (scherm?.isVan(this)) scherm.ververs(wind);
    return true;
  }

  getCardSize() {
    return 3;
  }

  getGridOptions() {
    return { columns: 12, rows: "auto", min_columns: 6, min_rows: this.minRijen_(".card", 2) };
  }

  static getConfigElement() {
    return document.createElement("domotiapp-automatisering-card-editor");
  }

  static getStubConfig(hass, entities) {
    return { lampen: (entities ?? []).filter((e) => e.startsWith("light.")).slice(0, 3) };
  }
}

/**
 * De editor: de lampen die de klant kan kiezen, met per lamp een eigen naam.
 *
 * `ha-form` werkt plat, net als bij de personenkaart: `naam:light.x` is steiger,
 * en die komt nooit in de YAML terecht. In de YAML staat `lampen: [{entity, name}]`.
 */
class AutomatiseringEditor extends DacEditor {
  gedeeldeVelden() {
    return this.metBedienen_();
  }

  defaults() {
    return { vakantie: true, favorieten: true };
  }

  setConfig(config) {
    const flat = { ...config };
    const lijst = lampenUit(config);
    flat.lampen = lijst.filter((l) => !l.rolluik && !l.speaker).map((l) => l.entity);
    const rolluiken = lijst.filter((l) => l.rolluik && !l.zonnescherm).map((l) => l.entity);
    if (rolluiken.length) flat.rolluiken = rolluiken;
    else delete flat.rolluiken;
    const zonneschermen = lijst.filter((l) => l.zonnescherm).map((l) => l.entity);
    if (zonneschermen.length) flat.zonneschermen = zonneschermen;
    else delete flat.zonneschermen;
    const speakers = lijst.filter((l) => l.speaker).map((l) => l.entity);
    if (speakers.length) flat.speakers = speakers;
    else delete flat.speakers;
    for (const l of lijst) if (l.naam) flat[`naam:${l.entity}`] = l.naam;
    super.setConfig(flat);
  }

  serialize(config) {
    const uit = { ...config };
    const metNaam = (id) => {
      const name = uit[`naam:${id}`];
      return name ? { entity: id, name } : id;
    };
    uit.lampen = (uit.lampen ?? []).map(metNaam);
    const rolluiken = (uit.rolluiken ?? []).map(metNaam);
    if (rolluiken.length) uit.rolluiken = rolluiken;
    else delete uit.rolluiken;
    const zonneschermen = (uit.zonneschermen ?? []).map(metNaam);
    if (zonneschermen.length) uit.zonneschermen = zonneschermen;
    else delete uit.zonneschermen;
    // De windgrens hoort bij de zonneschermen; zonder schermen is hij er niet.
    if (!zonneschermen.length) {
      delete uit.wind_sensor;
      delete uit.wind_max;
    }
    const speakers = (uit.speakers ?? []).map(metNaam);
    if (speakers.length) uit.speakers = speakers;
    else delete uit.speakers;
    const omgekeerd = (uit.omgekeerd ?? []).filter((id) => [...(config.rolluiken ?? []), ...(config.zonneschermen ?? [])].includes(id));
    if (omgekeerd.length) uit.omgekeerd = omgekeerd;
    else delete uit.omgekeerd;
    for (const k of Object.keys(uit)) if (k.startsWith("naam:")) delete uit[k];
    // Alleen wat nog op de kaart staat; leeg hoort niet in de YAML.
    const aanUit = (uit.alleen_aan_uit ?? []).filter((id) => (config.lampen ?? []).includes(id));
    if (aanUit.length) uit.alleen_aan_uit = aanUit;
    else delete uit.alleen_aan_uit;
    if (uit.favorieten !== false) delete uit.favorieten;
    if (uit.vakantie !== false) delete uit.vakantie;
    if (uit.vakantie === false) delete uit.vakantie_entiteit;
    return uit;
  }

  schema() {
    const ids = (this.config_?.lampen ?? []).filter((x) => typeof x === "string");
    const rolluiken = [...(this.config_?.rolluiken ?? []), ...(this.config_?.zonneschermen ?? [])].filter((x) => typeof x === "string");
    const schermen = (this.config_?.zonneschermen ?? []).filter((x) => typeof x === "string");
    const speakers = (this.config_?.speakers ?? []).filter((x) => typeof x === "string");
    return [
      { name: "name", selector: sel.text() },
      { name: "lampen", selector: { entity: { domain: "light", multiple: true } } },
      { name: "rolluiken", selector: { entity: { domain: "cover", multiple: true } } },
      { name: "zonneschermen", selector: { entity: { domain: "cover", multiple: true } } },
      ...(schermen.length
        ? [
            {
              name: "wind_sensor",
              selector: { entity: { filter: [{ domain: "sensor", device_class: "wind_speed" }, { domain: "sensor", device_class: "speed" }] } },
            },
            { name: "wind_max", selector: { number: { min: 5, max: 100, step: 1, mode: "box", unit_of_measurement: "km/h" } } },
          ]
        : []),
      // Alleen spelers van Music Assistant: daar komt het zoeken vandaan, net als op de mediakaart.
      { name: "speakers", selector: { entity: { domain: "media_player", integration: "music_assistant", multiple: true } } },
      ...[...ids, ...rolluiken, ...speakers].map((id) => ({ name: `naam:${id}`, selector: sel.text() })),
      ...(ids.length ? [{ name: "alleen_aan_uit", selector: { entity: { include_entities: ids, multiple: true } } }] : []),
      ...(rolluiken.length ? [{ name: "omgekeerd", selector: { entity: { include_entities: rolluiken, multiple: true } } }] : []),
      { name: "lichtsensor", selector: { entity: { domain: "sensor", device_class: "illuminance" } } },
      { name: "favorieten", selector: sel.bool() },
      { name: "vakantie", selector: sel.bool() },
      ...(this.config_?.vakantie !== false
        ? [{ name: "vakantie_entiteit", selector: sel.entity(["input_boolean", "switch"]) }]
        : []),
    ];
  }

  label(s) {
    if (s.name.startsWith("naam:")) {
      const id = s.name.slice(5);
      return t("Naam voor {naam}", { naam: this.hass?.states?.[id]?.attributes?.friendly_name ?? id });
    }
    return (
      {
        name: t("Titel"),
        lampen: t("Lampen die de klant kan kiezen"),
        rolluiken: t("Rolluiken die de klant kan kiezen"),
        zonneschermen: t("Zonneschermen die de klant kan kiezen"),
        wind_sensor: t("Windsensor"),
        wind_max: t("Windgrens"),
        speakers: t("Speakers die de klant kan kiezen"),
        alleen_aan_uit: t("Alleen aan en uit"),
        omgekeerd: t("Motor omgekeerd"),
        lichtsensor: t("Lichtsensor"),
        favorieten: t("Favorieten op deze kaart"),
        vakantie: t("Vakantiemodus op deze kaart"),
        vakantie_entiteit: t("Bestaande vakantiestand"),
      }[s.name] ?? super.label(s)
    );
  }

  /** Met een waarschuwing bij een zonnescherm dat zich als rolluik meldt; zie `verdachteSchermen`. */
  omgekeerdUitleg_() {
    const basis = t("Rolluiken en zonneschermen waarvan de motor andersom is aangesloten, net als het vinkje op de rolluikkaart.");
    const verdacht = verdachteSchermen(this.config_?.zonneschermen, this.config_?.omgekeerd, this.hass?.states);
    if (!verdacht.length) return basis;
    const namen = verdacht.map((id) => this.hass.states[id].attributes?.friendly_name ?? id).join(", ");
    return `${basis} ${t("Let op: {namen} melden zich niet als zonnescherm. Rolt zo'n scherm uit als Home Assistant hem dicht doet, zet hem dan hier. Anders rolt de wind hem juist uit.", { namen })}`;
  }

  helper(s) {
    return {
      name: t("Leeg laten: Automatiseringen."),
      lampen: t("Alleen deze lampen zijn te kiezen, ook als iemand anders dan de kaart het vraagt. Per lamp kun je hieronder een eigen naam zetten."),
      rolluiken: t("Aan is open op de gekozen stand, uit is dicht. Een rolluik dat zijn stand niet kent, gaat alleen open en dicht."),
      zonneschermen: t("Net als een rolluik: aan is uitrollen, uit is inrollen. Met een windsensor eronder rollen ze niet uit bij harde wind."),
      wind_sensor: t("Bij voorkeur de windstoten. Zegt hij niets bruikbaars, dan rollen de zonneschermen niet uit. Leeg laten: geen windgrens. Wijzigt een beheerder de windbeveiliging op de kaart zelf, dan geldt dat, voor het hele huis."),
      wind_max: t("Boven deze wind rollen de zonneschermen niet uit, en gaan ze in als ze uit stonden. Leeg laten: 30 km/h."),
      speakers: t("Spelers van Music Assistant. De klant kiest wat er speelt en hoe hard; uit is stoppen."),
      lichtsensor: t("Waar de lichtsterkte vandaan komt, bijvoorbeeld het weerstation. Dan kan de klant ook kiezen voor: als het donker wordt, of als het licht wordt."),
      omgekeerd: this.omgekeerdUitleg_(),
      favorieten: t("Hier maakt de klant de knoppen voor de favorietenkaart."),
      alleen_aan_uit: t("Lampen die kunnen dimmen volgens Home Assistant, maar het niet doen, zoals een dimblokje met vaste spots. Die krijgen geen schuif."),
      vakantie_entiteit: t("Leeg laten: de schakelaar die de integratie zelf heeft. Kies hier een stand die er al was, dan volgt de kaart die."),
    }[s.name];
  }
}

registerEditor("domotiapp-automatisering-card-editor", AutomatiseringEditor);
registerCard("domotiapp-automatisering-card", AutomatiseringCard, {
  name: nt("DomotiApp Automatiseringen"),
  description: nt("De klant maakt zelf eenvoudige automatiseringen voor de lampen die jij kiest, met een vakantiemodus."),
});

export { AutomatiseringCard };
