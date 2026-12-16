/**
 * De editor van de entiteitenkaart: rijen die dichtklappen, en per entiteit
 * alles eronder.
 *
 * De vorige opzet zette eerst alle entiteiten onder elkaar en daarna alle
 * instellingen van die entiteiten er weer onder. Bij twee entiteiten viel dat
 * nog te volgen; bij zes stond je te tellen welk vierde blok bij welke vierde
 * regel hoorde. Wat je instelt hoort te staan waar het over gaat, dus zit nu
 * elke entiteit in een eigen uitklapblok met zijn eigen kiezer, naam, icoon,
 * kleur, status en tikgedrag erin.
 *
 * En een rij zelf klapt ook dicht. Dat is niet alleen netjes: het is het enige
 * dat een kaart van vier rijen met elf entiteiten nog te overzien houdt. Je
 * klapt de rij dicht waar je klaar mee bent en begint aan de volgende. Vandaar
 * ook dat een verse kaart met niets meer opent dan een knop: rij toevoegen.
 *
 * Het kolomaantal ís het aantal plekken. Twee kolommen is twee entiteiten, niet
 * twee entiteiten naast elkaar met een derde eronder -- dat laatste is wat een
 * tweede rij is. Daarom staat er geen "entiteit toevoegen" meer: de plekken
 * staan er al, en er is er nooit een meer dan er kolommen zijn. Wat er bij het
 * verlagen niet meer past wordt binnen deze sessie bewaard, zodat je van drie
 * naar twee en terug kunt zonder je werk kwijt te zijn.
 *
 * Sinds de knopkaart hierin is opgegaan (20 augustus 2026) staat er per rij ook
 * een VORM: rij, tegel of compact. Die keuze zit naast het kolomaantal en niet
 * bij de kaart, zodat een raster tegels boven een lijst regels op een kaart past
 * in plaats van op twee. En per entiteit kan het icoon of de naam uit -- dat is
 * wat de knopkaart kon en wat hier ontbrak.
 *
 * Een plek zonder entiteit is geen lege plek meer maar mag een navigatieknop
 * zijn: een naam, een icoon en een tikactie, en verder niets. Vandaar dat overal
 * `gevuld()` staat waar eerst `item.entity` stond.
 *
 * Dit is de enige editor in de familie die niet een enkele `ha-form` is, en dat
 * is geen luxe. De config is genest -- rijen met items met eigen instellingen --
 * en `ha-form` kent geen herhalende rij. De andere kaarten omzeilen dat met
 * platte sleutels (`naam:light.x`), maar dat werkt alleen zolang er een lijst
 * is. Bij twee rijen die dezelfde entiteit mogen bevatten loopt die truc vast.
 *
 * DE VAL DIE HIER STOND, EN WAAROM ALLES ERAAN HING
 *
 * Home Assistant BEVRIEST de config die je hem geeft. `hui-dialog-edit-card`
 * doet `deepFreeze(ev.detail.config)` op precies het object dat wij meesturen --
 * en daar zaten onze eigen item-objecten in, want `filter()` maakt wel een
 * nieuwe lijst maar geen nieuwe items. Vanaf de tweede wijziging was elke
 * `item.name = ...` dus een `TypeError: Cannot add property name, object is not
 * extensible`. De eerste wijziging kwam aan, de rest liep dood in een stille
 * fout: een letter in het naamveld, een icoon dat bleef hangen, een schakelaar
 * die terugsprong. Daarom geeft `emit_()` nu kopieën weg en houden we onze eigen
 * objecten voor onszelf.
 *
 * En Home Assistant duwt die config bij ELKE toetsaanslag terug via `setConfig`
 * (`hui-element-editor._handleUIConfigChanged` -> `value` -> `setConfig`). Zou
 * de editor daarop opnieuw opbouwen, dan verdwijnt het invoerveld onder je
 * vingers en komt alleen de eerste letter aan. Vandaar de echo-herkenning
 * hieronder: eerst op identiteit, want HA geeft letterlijk hetzelfde object
 * terug, en anders op inhoud.
 *
 * Wat NIET nodig is: de velden terugschrijven. `ha-form` houdt zijn eigen `data`
 * bij (`this.data = {...this.data, ...newValue}`) en onze twee kiezers doen dat
 * ook. Alleen de koppen -- de samenvatting van een dichtgeklapte rij -- moeten
 * bijgewerkt worden, en die schrijven in niets waar iemand in staat te typen.
 */

import "./icon-picker.js";
import { meldAan } from "../registratie.js";
import { nt, t, tn } from "../taal.js";
import { BEELD_MAX, BEELD_MIN, clampBeeld, gevuld } from "../cards/entities-logica.js";
import { naarRijen as toRows, schuifOpen, uitgekleed, vul } from "./entities-rijen.js";

/** Wat een rij is en wat een plek is: één keer opgeschreven, in `entities-logica.js`. */
const VORMEN = [
  { waarde: "row", label: nt("Rij") },
  { waarde: "tile", label: nt("Tegel") },
  { waarde: "compact", label: nt("Compact") },
  { waarde: "beeld", label: nt("Beeld") },
];

const UITLIJNING = [
  { waarde: "links", label: nt("Links") },
  { waarde: "midden", label: nt("Midden") },
];
const vormLabel = (v) => t(VORMEN.find((x) => x.waarde === v)?.label ?? "Rij");

const CSS = `
  .dac-ed { display: flex; flex-direction: column; gap: 12px; }

  .dac-ed .beeldvak, .dac-ed .kolomvak { display: block; }

  /* ---------------------------------------------------------------- rij */
  .dac-ed .rij {
    border: 1px solid var(--divider-color); border-radius: 12px;
    background: var(--card-background-color); overflow: hidden;
  }
  .dac-ed .rij[open] { border-color: var(--primary-color); }

  .dac-ed .rij > summary {
    display: flex; align-items: center; gap: 10px;
    padding: 10px 10px 10px 12px; cursor: pointer; list-style: none;
  }
  .dac-ed .rij > summary::-webkit-details-marker { display: none; }
  .dac-ed .rij[open] > summary { border-bottom: 1px solid var(--divider-color); }
  .dac-ed .rij > summary:hover { background: rgba(127,127,127,.06); }

  .dac-ed .pijl {
    flex: 0 0 auto; color: var(--secondary-text-color); font-size: 15px; line-height: 1;
    transition: transform 180ms ease;
  }
  .dac-ed details[open] > summary .pijl { transform: rotate(90deg); }

  .dac-ed .titel { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; }
  .dac-ed .titel b {
    font-size: 13px; font-weight: 600;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .dac-ed .titel small {
    font-size: 11.5px; color: var(--secondary-text-color);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }

  .dac-ed .segment {
    flex: 0 0 auto; display: inline-flex; gap: 2px; padding: 3px;
    background: rgba(127,127,127,.12); border-radius: 999px;
  }
  .dac-ed .segment button {
    min-width: 28px; height: 24px; padding: 0 7px; cursor: pointer;
    border: 0; background: transparent; border-radius: 999px;
    font: inherit; font-size: 12px; color: var(--secondary-text-color);
  }
  .dac-ed .segment button[aria-pressed="true"] {
    background: var(--primary-color); color: var(--text-primary-color, #fff); font-weight: 600;
  }

  /* De vorm van de rij. Staat in de rij zelf en niet in de kop: de kop is met
     het kolomaantal en de prullenbak al vol, en op een telefoon breekt hij dan. */
  .dac-ed .vormrij {
    display: flex; align-items: center; gap: 10px; padding: 2px 2px 4px 2px;
  }
  .dac-ed .vormrij > b {
    flex: 1 1 auto; min-width: 0; font-size: 12.5px; font-weight: 500;
    color: var(--secondary-text-color);
  }
  .dac-ed .vormrij .segment button { min-width: 0; padding: 0 10px; }

  .dac-ed .weg {
    flex: 0 0 auto; width: 28px; height: 28px; display: grid; place-items: center;
    cursor: pointer; border: 0; background: transparent; border-radius: 999px;
    color: var(--secondary-text-color); font-size: 16px; line-height: 1;
  }
  .dac-ed .weg:hover { background: rgba(127,127,127,.16); color: var(--error-color, #d03b3b); }
  .dac-ed .weg[hidden] { display: none; }
  /* Dupliceren is geen weggooien, dus geen rood. */
  .dac-ed .weg.dupliceer:hover { color: var(--primary-color, #198fd9); }
  .dac-ed .weg.dupliceer svg { width: 15px; height: 15px; }

  .dac-ed .rijbody { padding: 10px; display: flex; flex-direction: column; gap: 8px; }

  /* --------------------------------------------------------------- item */
  .dac-ed .item {
    border: 1px solid var(--divider-color); border-radius: 10px;
    background: rgba(127,127,127,.04);
  }
  .dac-ed .item > summary {
    display: flex; align-items: center; gap: 9px;
    padding: 8px 8px 8px 10px; cursor: pointer; list-style: none;
  }
  .dac-ed .item > summary::-webkit-details-marker { display: none; }
  .dac-ed .item[open] > summary { border-bottom: 1px solid var(--divider-color); }

  /* Het kolomnummer, zodat je ziet welke plek in de rij dit blok is. */
  .dac-ed .nr {
    flex: 0 0 auto; width: 20px; height: 20px; display: grid; place-items: center;
    border-radius: 6px; font-size: 11px; font-weight: 600;
    background: rgba(127,127,127,.16); color: var(--secondary-text-color);
  }
  .dac-ed .item[data-leeg="true"] .nr { opacity: .5; }
  .dac-ed .item[data-leeg="true"] .titel b {
    font-weight: 500; font-style: italic; color: var(--secondary-text-color);
  }

  .dac-ed .itembody { padding: 10px; display: flex; flex-direction: column; gap: 10px; }

  /* ------------------------------------------------------------- knoppen */
  .dac-ed .rijtoevoegen {
    padding: 13px; cursor: pointer; font: inherit; font-size: 14px; font-weight: 500;
    border: 1px dashed var(--divider-color); border-radius: 12px;
    background: transparent; color: var(--primary-color); text-align: center;
  }
  .dac-ed .rijtoevoegen:hover { background: rgba(127,127,127,.08); }

  .dac-ed .uitleg {
    margin: 0; font-size: 12px; line-height: 1.45; color: var(--secondary-text-color);
  }
`;

class EntitiesEditor extends HTMLElement {
  constructor() {
    super();
    this.rows_ = [];
    this.rest_ = {};
    // Welke blokken openstaan, op sleutel `r2` en `r2i0`. Een herbouw mag niet
    // dichtslaan wat je net had opengeklapt.
    this.open_ = new Set();
    // Per blok een functie die zijn kop bijwerkt. Alleen de koppen: de velden
    // houden zichzelf bij, en erin schrijven terwijl iemand typt is vragen om
    // een cursor die wegspringt. Zie de kop van dit bestand.
    this.koppen_ = [];
  }

  setConfig(config) {
    this.rest_ = { ...config };
    delete this.rest_.rows;
    delete this.rest_.items;
    delete this.rest_.entities;
    delete this.rest_.columns;
    // Kwam er een oude platte config binnen, dan is `layout` daarvan al in de
    // rij beland. Hem hier laten staan zou hem als kaartbrede sleutel
    // terugschrijven, waar hij niets meer betekent.
    delete this.rest_.layout;
    // Idem voor de rest van wat bij een RIJ hoort. Bij de platte configvorm
    // staan ze op de kaart zelf; laten we ze daar staan, dan schrijft de editor
    // ze terug als kaartbrede sleutel naast een `rows` die ze al draagt.
    delete this.rest_.align;
    delete this.rest_.image_size;
    delete this.rest_.column_names;

    // Onze eigen wijziging die via Home Assistant terugkomt, bij ELKE
    // toetsaanslag. Zou die een herbouw uitlokken, dan verdwijnt het veld waar
    // je in typt onder je vingers en komt alleen de eerste letter aan.
    //
    // Eerst op identiteit: Home Assistant geeft letterlijk hetzelfde object
    // terug dat wij meestuurden (alleen bevroren). Dat is de betrouwbaarste
    // toets die er is. De inhoudsvergelijking eronder vangt de gevallen waarin
    // er onderweg toch een kopie van gemaakt is.
    if (this.gebouwd_ && config === this.uitObject_) return;

    const binnen = toRows(config);
    if (this.gebouwd_ && JSON.stringify(uitgekleed(binnen)) === this.uit_) return;

    this.rows_ = binnen;
    if (!this.eersteKeer_) {
      this.eersteKeer_ = true;
      // Een enkele rij staat open, want dan is er niets te overzien. Bij meer
      // rijen begint alles dicht: dat is precies waar het dichtklappen voor is.
      if (this.rows_.length === 1) this.open_.add("r0");
    }
    this.build_();
  }

  set hass(hass) {
    this.hass_ = hass;
    // Alleen doorgeven, niet herbouwen: HA duwt hier een nieuw hass-object
    // doorheen bij elke toestandswijziging in huis.
    for (const el of this.querySelectorAll("ha-form, dac-icon-picker")) {
      el.hass = hass;
    }
    if (!this.gebouwd_) this.build_();
  }

  get hass() {
    return this.hass_;
  }

  connectedCallback() {
    if (!this.gebouwd_) this.build_();
  }

  /* ------------------------------------------------- onthouden open-stand */

  /** Onthoud of een blok openstaat, zodat een herbouw het niet dichtslaat. */
  onthoud_(det, sleutel) {
    det.open = this.open_.has(sleutel);
    det.addEventListener("toggle", () => {
      if (det.open) this.open_.add(sleutel);
      else this.open_.delete(sleutel);
    });
  }

  /**
   * Schuif de onthouden open-stand mee als er een rij tussenuit valt.
   *
   * De sleutels zijn nummers, dus zonder dit erft rij 3 na het verwijderen van
   * rij 2 de open-stand van zijn buurman, en klapt er willekeurig iets open.
   */
  rijWeg_(r) {
    this.open_ = schuifOpen(this.open_, r, "weg");
  }

  /**
   * En de andere kant op: er komt een rij BIJ, vlak achter `r`.
   *
   * Zonder dit erft de nieuwe rij de open-stand van de rij die nu op zijn plek
   * stond, en klapt er bij het dupliceren willekeurig iets open of dicht.
   */
  rijErbij_(r) {
    this.open_ = schuifOpen(this.open_, r, "erbij");
  }

  /** Hetzelfde, voor een plek die leeggemaakt wordt en waar de rest opschuift. */
  itemWeg_(r, i) {
    const nieuw = new Set();
    for (const k of this.open_) {
      const m = /^r(\d+)i(\d+)$/.exec(k);
      if (!m || Number(m[1]) !== r) {
        nieuw.add(k);
        continue;
      }
      const n = Number(m[2]);
      if (n === i) continue;
      nieuw.add(n > i ? `r${r}i${n - 1}` : k);
    }
    this.open_ = nieuw;
  }

  /** Zet de lege plekken van een rij open: daar moet je nog wat mee. */
  legePlekkenOpen_(row, r) {
    row.items.forEach((it, i) => {
      if (!gevuld(it)) this.open_.add(`r${r}i${i}`);
    });
  }

  /* ------------------------------------------------------------ opbouw */

  async build_() {
    if (!this.hass_ || !this.rows_) return;
    await customElements.whenDefined("ha-form");
    this.gebouwd_ = true;
    this.replaceChildren();
    this.koppen_ = [];

    const style = document.createElement("style");
    style.textContent = CSS;
    const wrap = document.createElement("div");
    wrap.className = "dac-ed";
    this.append(style, wrap);

    wrap.appendChild(this.kaartBlok_());

    this.rows_.forEach((row, r) => wrap.appendChild(this.rijBlok_(row, r)));

    if (!this.rows_.length) {
      const uitleg = document.createElement("p");
      uitleg.className = "uitleg";
      uitleg.textContent = t(
        "Een rij is een regel op de kaart, met een, twee of drie entiteiten naast elkaar. Elke rij heeft zijn eigen indeling en zijn eigen vorm. Een rij van een kolom is een losse knop."
      );
      wrap.appendChild(uitleg);
    }

    const knop = document.createElement("button");
    knop.type = "button";
    knop.className = "rijtoevoegen";
    knop.textContent = `＋  ${t("Rij toevoegen")}`;
    knop.addEventListener("click", () => {
      const row = vul({ columns: 2, layout: "row", items: [] });
      this.rows_.push(row);
      const r = this.rows_.length - 1;
      this.open_.add(`r${r}`);
      this.legePlekkenOpen_(row, r);
      this.emit_();
      this.build_();
    });
    wrap.appendChild(knop);
  }

  /**
   * Een knop in een `summary` mag het blok niet openklappen.
   *
   * Zonder dit klapt de rij dicht zodra je op "2 kolommen" tikt, want de browser
   * ziet elke klik in een samenvatting als een klik op de samenvatting.
   */
  binnenKop_(el, onClick) {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick(e);
    });
    return el;
  }

  /**
   * Een rijtje knoppen waarvan er precies een aanstaat.
   *
   * Zowel het kolomaantal als de vorm zijn zo'n keuze, en ze horen er hetzelfde
   * uit te zien -- twee verschillende bedieningen voor twee keuzes van dezelfde
   * soort is precies hoe een editor rommelig wordt.
   */
  segment_(opties, huidig, kies, { inKop = false } = {}) {
    const wrap = document.createElement("span");
    wrap.className = "segment";
    const knoppen = opties.map((o) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = o.label;
      if (o.titel) b.title = o.titel;
      const klik = () => {
        if (huidig() === o.waarde) return;
        kies(o.waarde);
      };
      if (inKop) this.binnenKop_(b, klik);
      else b.addEventListener("click", klik);
      wrap.appendChild(b);
      return [b, o.waarde];
    });
    const vernieuw = () =>
      knoppen.forEach(([b, w]) => b.setAttribute("aria-pressed", String(huidig() === w)));
    vernieuw();
    return { wrap, vernieuw };
  }

  /* ------------------------------------------------- kaartbrede instelling */

  /**
   * Wat voor de hele kaart geldt, en dus niet per rij of per entiteit.
   *
   * Twee dingen maar: waar de status staat, en waar het kaartvlak zit. Alles wat
   * over een entiteit gaat hoort bij die entiteit, en alles wat over een rij
   * gaat bij die rij -- dat is de hele reden dat deze editor uit blokken bestaat
   * in plaats van uit twee lange lijsten.
   */
  kaartBlok_() {
    const form = document.createElement("ha-form");
    form.hass = this.hass_;
    form.schema = [
      { name: "name", selector: { text: {} } },
      {
        name: "surface",
        selector: {
          select: {
            mode: "dropdown",
            options: [
              { value: "card", label: t("Om de hele kaart") },
              { value: "open", label: t("Alleen een rand, geen vulling") },
              { value: "none", label: t("Geen vlak") },
            ],
          },
        },
      },
      {
        name: "state_position",
        selector: {
          select: {
            mode: "dropdown",
            options: [
              { value: "below", label: t("Onder de naam") },
              { value: "right", label: t("Rechts op de regel") },
            ],
          },
        },
      },
    ];
    form.computeLabel = (s) =>
      ({
        name: t("Naam van de kaart (optioneel)"),
        surface: t("Waar het kaartvlak zit"),
        state_position: t("Waar de status staat"),
      })[s.name] ?? s.name;
    form.computeHelper = (s) => {
      if (s.name === "name")
        return t("Een kop boven de entiteiten. Laat leeg voor geen kop -- de kaart is dan een rasterrij lager.");
      if (s.name === "surface")
        return t("Alleen een rand geeft een doorzichtige kaart die nog wel een vorm heeft; geen vlak laat de plekken los op het dashboard staan.");
      if (s.name === "state_position")
        return t("Rechts is de vorm van de entiteitenkaart van Home Assistant: de waarden komen onder elkaar uit. Regels met een schakelaar of een tijdveld tonen geen tekst, en op een tegel staat de status altijd onder de naam.");
      return undefined;
    };
    // `bare: true` was de oude spelling van "geen vlak" en wordt hier gewoon
    // getoond als wat het is.
    form.data = {
      name: this.rest_.name ?? "",
      surface: this.rest_.surface ?? (this.rest_.bare ? "none" : "card"),
      state_position: this.rest_.state_position ?? "below",
    };
    form.addEventListener("value-changed", (e) => {
      e.stopPropagation();
      const v = e.detail.value ?? {};
      // De standaard hoort niet in de YAML: wat er staat is wat afwijkt.
      if (typeof v.name === "string" && v.name.trim()) this.rest_.name = v.name;
      else delete this.rest_.name;
      // `items` staat niet meer in de keuzelijst (de eigenaar gebruikt "alleen
      // een rand" in plaats daarvan), maar wordt hier wél nog geaccepteerd: een
      // dashboard dat er al op staat mag niet stil van vorm veranderen.
      if (v.surface === "items" || v.surface === "none" || v.surface === "open")
        this.rest_.surface = v.surface;
      else delete this.rest_.surface;
      delete this.rest_.bare;
      if (v.state_position === "right") this.rest_.state_position = "right";
      else delete this.rest_.state_position;
      this.emit_();
    });
    return form;
  }

  /* --------------------------------------------------------------- rij */

  rijBlok_(row, r) {
    const det = document.createElement("details");
    det.className = "rij";
    this.onthoud_(det, `r${r}`);

    // ---- kop: nummer, samenvatting, kolommen, verwijderen ----
    const sum = document.createElement("summary");

    const pijl = document.createElement("span");
    pijl.className = "pijl";
    pijl.textContent = "›";

    const titel = document.createElement("span");
    titel.className = "titel";
    const naam = document.createElement("b");
    naam.textContent = t("Rij {n}", { n: r + 1 });
    const sub = document.createElement("small");
    titel.append(naam, sub);

    const kolommen = this.segment_(
      [1, 2, 3].map((n) => ({
        waarde: n,
        label: String(n),
        titel: tn(n, "{n} entiteit in deze rij", "{n} entiteiten in deze rij"),
      })),
      () => row.columns,
      (n) => {
        row.columns = n;
        vul(row);
        this.open_.add(`r${r}`);
        this.legePlekkenOpen_(row, r);
        this.emit_();
        this.build_();
      },
      { inKop: true }
    );

    // Gevraagd op 27 augustus 2026. Een rij van drie tegels met iconen, kleuren
    // en tikacties opnieuw invullen voor de kamer ernaast is puur overtypen --
    // en overtypen is waar de fouten in sluipen.
    const kopie = document.createElement("button");
    kopie.type = "button";
    kopie.className = "weg dupliceer";
    kopie.title = t("Rij dupliceren");
    // Getekend en niet als teken: het glyph voor "dupliceren" ontbreekt op
    // genoeg systemen om er een leeg vakje van te maken.
    kopie.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="9" y="9" width="11" height="11" rx="2"/>' +
      '<path d="M6.5 15H5.6A1.6 1.6 0 0 1 4 13.4V5.6A1.6 1.6 0 0 1 5.6 4h7.8A1.6 1.6 0 0 1 15 5.6v.9"/>' +
      "</svg>";
    this.binnenKop_(kopie, () => {
      // Diep kopiëren: de plekken in een rij zijn eigen objecten, en een ondiepe
      // kopie zou twee rijen op dezelfde items laten wijzen. Dan verandert de
      // ene mee met de andere en lijkt de editor betoverd.
      this.rows_.splice(r + 1, 0, structuredClone(this.rows_[r]));
      this.rijErbij_(r);
      // De kopie meteen open, want daar ga je iets aan veranderen.
      this.open_.add(`r${r + 1}`);
      this.emit_();
      this.build_();
    });

    const weg = document.createElement("button");
    weg.type = "button";
    weg.className = "weg";
    weg.title = t("Rij verwijderen");
    weg.textContent = "✕";
    this.binnenKop_(weg, () => {
      this.rows_.splice(r, 1);
      this.rijWeg_(r);
      this.emit_();
      this.build_();
    });

    sum.append(pijl, titel, kolommen.wrap, kopie, weg);

    // ---- body: de vorm van deze rij, en daaronder de plekken erin ----
    const body = document.createElement("div");
    body.className = "rijbody";

    const vormen = this.segment_(
      VORMEN.map((v) => ({ waarde: v.waarde, label: t(v.label) })),
      () => row.layout,
      (v) => {
        row.layout = v;
        // Geen herbouw: er verandert niets aan wélke velden er staan, alleen aan
        // wat de kaart ernaast tekent. Wel meteen laten zien welke instellingen
        // bij deze vorm horen -- zie toonVormvelden verderop.
        toonVormvelden();
        this.emit_();
      }
    );
    const vormrij = document.createElement("div");
    vormrij.className = "vormrij";
    const vormNaam = document.createElement("b");
    vormNaam.textContent = t("Vorm van deze rij");
    vormrij.append(vormNaam, vormen.wrap);
    body.appendChild(vormrij);

    // ---- uitlijning ----
    const uitlijning = this.segment_(
      UITLIJNING.map((u) => ({ waarde: u.waarde, label: t(u.label) })),
      () => row.align ?? "links",
      (u) => {
        row.align = u;
        this.emit_();
      },
    );
    const uitrij = document.createElement("div");
    uitrij.className = "vormrij";
    const uitNaam = document.createElement("b");
    uitNaam.textContent = t("Uitlijning");
    uitrij.append(uitNaam, uitlijning.wrap);
    body.appendChild(uitrij);

    // ---- de maat van de afbeelding, alleen bij de beeldvorm ----
    //
    // Verstopt bij de andere vormen: daar doet hij niets, en een schuif die
    // niets doet is een schuif waar je aan blijft draaien.
    const beeldVak = document.createElement("div");
    beeldVak.className = "beeldvak";
    const beeldForm = document.createElement("ha-form");
    beeldForm.hass = this.hass_;
    beeldForm.schema = [
      {
        name: "image_size",
        selector: { number: { min: BEELD_MIN, max: BEELD_MAX, step: 4, mode: "slider" } },
      },
    ];
    beeldForm.computeLabel = () => t("Grootte van de afbeelding");
    beeldForm.computeHelper = () =>
      t("In pixels. Groot genoeg om een QR-code te scannen begint rond de 160.");
    beeldForm.data = { image_size: clampBeeld(row.image_size) };
    beeldForm.addEventListener("value-changed", (e) => {
      e.stopPropagation();
      row.image_size = clampBeeld(e.detail.value?.image_size);
      this.emit_();
    });
    beeldVak.appendChild(beeldForm);
    body.appendChild(beeldVak);

    // Wat er bij welke vorm hoort. Verstopt bij de vormen waar het niets doet:
    // een schuif die niets doet is een schuif waar je aan blijft draaien.
    //
    // De uitlijning hoort daarbij. Bij de BEELDVORM staat de afbeelding altijd
    // in het midden van zijn vak -- dat is wat die vorm ís -- en dan liegt een
    // knop die "Links" zegt over wat je ziet.
    const toonVormvelden = () => {
      const beeld = row.layout === "beeld";
      beeldVak.style.display = beeld ? "" : "none";
      uitrij.style.display = beeld ? "none" : "";
    };
    toonVormvelden();

    // ---- namen boven de kolommen ----
    const kolomVak = document.createElement("div");
    kolomVak.className = "kolomvak";
    const kolomForm = document.createElement("ha-form");
    kolomForm.hass = this.hass_;
    const kolomSchema = () =>
      Array.from({ length: row.columns }, (_, i) => ({ name: `k${i}`, selector: { text: {} } }));
    kolomForm.schema = kolomSchema();
    kolomForm.computeLabel = (schema) => t("Kop boven kolom {n}", { n: Number(schema.name.slice(1)) + 1 });
    kolomForm.computeHelper = (schema) =>
      schema.name === "k0"
        ? t("Laat leeg voor geen koppen. Handig als er twee dingen naast elkaar staan die allebei een naam verdienen.")
        : undefined;
    const kolomData = () =>
      Object.fromEntries(
        Array.from({ length: row.columns }, (_, i) => [`k${i}`, row.column_names?.[i] ?? ""]),
      );
    kolomForm.data = kolomData();
    kolomForm.addEventListener("value-changed", (e) => {
      e.stopPropagation();
      const waarde = e.detail.value ?? {};
      row.column_names = Array.from({ length: row.columns }, (_, i) => waarde[`k${i}`] ?? "");
      this.emit_();
    });
    kolomVak.appendChild(kolomForm);
    body.appendChild(kolomVak);

    // De samenvatting is wat een dichtgeklapte rij nog bruikbaar maakt: je moet
    // hem kunnen herkennen zonder hem open te doen.
    const vernieuwKop = () => {
      const ingevuld = row.items.filter(gevuld);
      const delen = [tn(row.columns, "{n} kolom", "{n} kolommen")];
      if (row.layout !== "row") delen.push(vormLabel(row.layout));
      delen.push(ingevuld.length ? ingevuld.map((i) => this.itemNaam_(i)).join(", ") : t("nog leeg"));
      if (row.column_names?.some?.(Boolean)) delen.push(t("met kolomkoppen"));
      sub.textContent = delen.join(" · ");
      kolommen.vernieuw();
      vormen.vernieuw();
      uitlijning.vernieuw();
      toonVormvelden();
      // Het aantal kolommen kan veranderd zijn, en dan hoort er een veld bij of
      // af te gaan. `ha-form` bouwt zichzelf opnieuw op een nieuw schema.
      if (kolomForm.schema.length !== row.columns) kolomForm.schema = kolomSchema();
      kolomForm.data = kolomData();
    };
    this.koppen_.push(vernieuwKop);

    row.items.forEach((item, i) => body.appendChild(this.itemBlok_(row, item, r, i)));

    det.append(sum, body);
    vernieuwKop();
    return det;
  }

  /* -------------------------------------------------------------- item */

  itemNaam_(item) {
    return (
      item.name ||
      this.hass_?.states?.[item.entity]?.attributes?.friendly_name ||
      item.entity ||
      t("Knop")
    );
  }

  itemBlok_(row, item, r, i) {
    const det = document.createElement("details");
    det.className = "item";
    this.onthoud_(det, `r${r}i${i}`);

    const sum = document.createElement("summary");

    const pijl = document.createElement("span");
    pijl.className = "pijl";
    pijl.textContent = "›";

    const nr = document.createElement("span");
    nr.className = "nr";
    nr.textContent = String(i + 1);
    nr.title = t("Plek {n} in de rij", { n: i + 1 });

    const titel = document.createElement("span");
    titel.className = "titel";
    const naam = document.createElement("b");
    const sub = document.createElement("small");
    titel.append(naam, sub);

    const weg = document.createElement("button");
    weg.type = "button";
    weg.className = "weg";
    weg.title = t("Deze plek leegmaken");
    weg.textContent = "✕";
    this.binnenKop_(weg, () => {
      // Leeghalen laat de rest opschuiven, want zo tekent de kaart het ook:
      // een gat in kolom 1 bestaat daar niet.
      row.items.splice(i, 1);
      this.itemWeg_(r, i);
      vul(row);
      this.emit_();
      this.build_();
    });

    sum.append(pijl, nr, titel, weg);

    // ---- alles van déze entiteit, onder déze entiteit ----
    const body = document.createElement("div");
    body.className = "itembody";

    const kiezer = document.createElement("ha-form");
    kiezer.hass = this.hass_;
    kiezer.schema = [{ name: "entity", selector: { entity: {} } }];
    kiezer.computeLabel = () => t("Entiteit");
    kiezer.computeHelper = () =>
      t("Mag leeg blijven: zonder entiteit wordt dit een navigatieknop. Geef hem dan een naam, een icoon en een tikactie.");
    kiezer.addEventListener("value-changed", (e) => {
      e.stopPropagation();
      item.entity = e.detail.value.entity ?? "";
      // Geen herbouw: de kiezer die dit afvuurt zou onder je handen verdwijnen.
      this.emit_();
    });

    const icoon = document.createElement("dac-icon-picker");
    icoon.label = t("Icoon");
    icoon.hass = this.hass_;
    icoon.addEventListener("value-changed", (e) => {
      e.stopPropagation();
      if (e.detail.value) item.icon = e.detail.value;
      else delete item.icon;
      this.emit_();
    });

    const rest = document.createElement("ha-form");
    rest.hass = this.hass_;
    rest.schema = [
      { name: "name", selector: { text: {} } },
      { name: "toggle", selector: { boolean: {} } },
      { name: "bevestig_uit", selector: { boolean: {} } },
      { name: "show_icon", selector: { boolean: {} } },
      { name: "show_name", selector: { boolean: {} } },
      { name: "show_state", selector: { boolean: {} } },
      { name: "icon_tap_action", selector: { ui_action: { default_action: "toggle" } } },
      { name: "icon_hold_action", selector: { ui_action: { default_action: "more-info" } } },
      { name: "tap_action", selector: { ui_action: { default_action: "more-info" } } },
      { name: "hold_action", selector: { ui_action: { default_action: "more-info" } } },
      { name: "double_tap_action", selector: { ui_action: { default_action: "none" } } },
    ];
    rest.computeLabel = (s) =>
      ({
        name: t("Naam (overschrijft die van de entiteit)"),
        toggle: t("Schakelaar tonen"),
        bevestig_uit: t("Vragen bij uitzetten"),
        show_icon: t("Icoon tonen"),
        show_name: t("Naam tonen"),
        show_state: t("Status tonen"),
        icon_tap_action: t("Tikken op het icoon"),
        icon_hold_action: t("Vasthouden op het icoon"),
        tap_action: t("Tikken op de regel"),
        hold_action: t("Vasthouden op de regel"),
        double_tap_action: t("Dubbeltikken op de regel"),
      })[s.name] ?? s.name;
    rest.computeHelper = (s) => {
      if (s.name === "icon_tap_action")
        return t("Het icoon en de regel zijn twee knoppen: het icoon schakelt, de regel opent of navigeert.");
      if (s.name === "toggle")
        return t("Een schuifschakelaar in plaats van de statustekst. Alleen voor wat twee standen heeft: een lamp, een stopcontact, een schakelaar.");
      if (s.name === "bevestig_uit")
        return t("Voor iets dat niet per ongeluk uit mag, zoals meldingen: uitzetten met de schakelaar of een tik vraagt eerst of het zeker is. Aanzetten gaat meteen.");
      if (s.name === "show_state")
        return t("Een tijd of datum -- een input_datetime, of een klok van een apparaat -- verschijnt hier als een veld dat je meteen kunt zetten. Uit haalt met de tekst ook dat veld weg.");
      if (s.name === "double_tap_action")
        return t("Laat dit op geen actie staan als je het niet gebruikt: een regel die op dubbeltikken wacht, reageert trager op een gewone tik.");
      return undefined;
    };
    rest.addEventListener("value-changed", (e) => {
      e.stopPropagation();
      const v = e.detail.value;
      if (v.name) item.name = v.name;
      else delete item.name;
      // `true` is hier de uitzondering, dus alleen die blijft staan.
      if (v.toggle === true) item.toggle = true;
      else delete item.toggle;
      // Een eigen vraag (een object uit de YAML) blijft staan zolang het vinkje aan is.
      if (v.bevestig_uit !== true) delete item.bevestig_uit;
      else if (!item.bevestig_uit) item.bevestig_uit = true;
      // `false` moet blijven staan, alleen de standaard mag weg.
      for (const k of ["show_icon", "show_name", "show_state"]) {
        if (v[k] === false) item[k] = false;
        else delete item[k];
      }
      for (const k of ["icon_tap_action", "icon_hold_action", "tap_action", "hold_action"]) {
        if (v[k]) item[k] = v[k];
        else delete item[k];
      }
      // "Geen actie" is hier de standaard, en wegschrijven zou de kaart op elke
      // tik 260ms laten wachten om te zien of er een tweede komt.
      if (v.double_tap_action && v.double_tap_action.action !== "none") {
        item.double_tap_action = v.double_tap_action;
      } else {
        delete item.double_tap_action;
      }
      this.emit_();
    });

    // De kop: die mag bij elke wijziging opnieuw, want er staat niemand in te
    // typen. Naam en entiteit erin veranderen terwijl je ze invult.
    const vernieuwKop = () => {
      naam.textContent = gevuld(item) ? this.itemNaam_(item) : t("Kies een entiteit");
      sub.textContent = item.entity || (gevuld(item) ? t("Zonder entiteit: een navigatieknop") : "");
      det.dataset.leeg = String(!gevuld(item));
      weg.hidden = !gevuld(item);
    };
    this.koppen_.push(vernieuwKop);

    // De velden: een keer vullen, bij het opbouwen. Daarna houden ze zichzelf
    // bij -- `ha-form` en allebei de kiezers doen dat -- en erin schrijven
    // terwijl iemand typt zou de cursor laten wegspringen.
    kiezer.data = { entity: item.entity || undefined };
    icoon.value = item.icon ?? "";
    rest.data = {
      name: item.name ?? "",
      toggle: item.toggle ?? false,
      bevestig_uit: Boolean(item.bevestig_uit),
      show_icon: item.show_icon ?? true,
      show_name: item.show_name ?? true,
      show_state: item.show_state ?? true,
      icon_tap_action: item.icon_tap_action,
      icon_hold_action: item.icon_hold_action,
      tap_action: item.tap_action,
      hold_action: item.hold_action,
      double_tap_action: item.double_tap_action,
    };

    body.append(kiezer, icoon, rest);
    det.append(sum, body);
    vernieuwKop();
    return det;
  }

  /* ------------------------------------------------------------ uitvoer */

  emit_() {
    const rows = uitgekleed(this.rows_);
    const config = { ...this.rest_, rows };

    // Onthouden wat we wegschreven, zodat we onze eigen echo herkennen.
    this.uit_ = JSON.stringify(rows);
    this.uitObject_ = config;

    for (const kop of this.koppen_) kop();

    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config },
        bubbles: true,
        composed: true,
      })
    );
  }
}

meldAan("domotiapp-entities-card-editor", EntitiesEditor);
