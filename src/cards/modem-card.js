/**
 * DomotiApp Modem: of het internet werkt, en hoe goed het signaal op de kabel is.
 *
 * Gevraagd op 6 december 2026 via de beheersessie: "een mooie kaart voor de belangrijke
 * entiteiten etc. Ook wil ik een afbeelding kunnen toevoegen van het modem." Eerst de
 * integratie `ziggo_modem`; hoe de kaart de entiteiten vindt en waarom ze niet op de
 * tekst van de toestand beslist, staat in de kop van `modem-logica.js`.
 *
 * Je kiest het modem (een apparaat), of niets: dan neemt de kaart het eerste. Bovenaan
 * staat of er internet is, met hoe lang het modem al aan staat. Daaronder de tegels:
 * signaal, lijn, het abonnement en de vier waarden van de kabel, elk met een stip in de
 * kleur van de grens die de integratie zelf gebruikt. Is het signaal niet goed, dan staat
 * er waarom. De foutentellers staan onder Diagnose, dicht tot je erop tikt.
 *
 * Herstarten haalt het internet in huis plat. Daarom staat die knop er alleen als de
 * beheerder hem aanzet (`herstart`), onder Diagnose, en altijd met een vraag ervoor.
 *
 * DE ROUTER (sinds 0.151.0)
 *
 * "de modem kaart uit te breiden ook voor unifi routers" (6 december 2026). Met `router` (een
 * apparaat van UniFi Network) staat de router eronder: verbonden of niet, sinds wanneer, de
 * vertraging naar internet, het verkeer en de snelheid van de WAN-poort (naast het abonnement van
 * het modem: een poort van 1000 bij een abonnement van 1070 is de grens), CPU, geheugen,
 * temperatuur en firmware. Zonder modem is de router de hele kaart. Wat uit staat in Home
 * Assistant noemt de kaart bij naam. Het rekenwerk staat in `router-logica.js`.
 */

import { DacCard, TONES, escapeHtml, registerCard, registerEditor } from "../base.js";
import { DacEditor, sel } from "../editor/base.js";
import { resolve } from "../icons.js";
import { moreInfo } from "../ha.js";
import { meetRaster, volgRaster } from "../rasterhoogte.js";
import { vraagBevestiging } from "../vraag.js";
import { MODEMS, MODEM_PLATFORM, aantal, modemAbonnement, modemAfbeelding, modemApparaten, modemRollen, modemStand } from "./modem-logica.js";
import { metType, merkKeuzes, typeKeuzes } from "./productfoto.js";
import { ROL_NAMEN, ROUTER_PLATFORM, routerAfbeelding, routerRollen, routerStand, standaardWanPoort } from "./router-logica.js";
import { locale, nt, t } from "../taal.js";

/**
 * Wat de kaart uit het register nodig heeft, per verbinding: voor het modem entity_id ->
 * unique_id, voor de router de regels van UniFi (ook wat uit staat). Eén keer ophalen voor alle
 * modemkaarten; opnieuw als er een entiteit bij komt die er nog niet in staat, hooguit eens per minuut.
 */
const REGISTER = new WeakMap();

async function haalRegister(hass, router) {
  const conn = hass?.connection;
  if (!conn) return null;
  let rij = REGISTER.get(conn);
  const ontbreekt = () =>
    Object.values(hass.entities ?? {}).some(
      (e) =>
        (e?.platform === MODEM_PLATFORM || (router && e?.platform === ROUTER_PLATFORM && e.device_id === router)) &&
        !rij?.register?.bekend.has(e.entity_id)
    );
  if (rij?.belofte) return rij.belofte;
  if (rij?.register && (!ontbreekt() || Date.now() - rij.tijd < 60000)) return rij.register;
  rij = { ...rij, tijd: Date.now() };
  rij.belofte = conn
    .sendMessagePromise({ type: "config/entity_registry/list" })
    .then((lijst) => {
      const kaart = new Map();
      const unifi = [];
      const bekend = new Set();
      for (const e of lijst ?? []) {
        if (e.platform === MODEM_PLATFORM && e.unique_id) kaart.set(e.entity_id, String(e.unique_id));
        if (e.platform === ROUTER_PLATFORM) {
          const { entity_id, unique_id, translation_key, disabled_by, device_id, original_name } = e;
          unifi.push({ entity_id, unique_id, translation_key, disabled_by, device_id, original_name });
        }
        if (e.platform === MODEM_PLATFORM || e.platform === ROUTER_PLATFORM) bekend.add(e.entity_id);
      }
      rij.register = { kaart, unifi, bekend };
      return rij.register;
    })
    .catch(() => rij.register ?? null)
    .finally(() => {
      rij.belofte = null;
    });
  REGISTER.set(conn, rij);
  return rij.belofte;
}

class ModemCard extends DacCard {
  static css = /* css */ `
    :host { display: block; container-type: inline-size; }
    *, *::before, *::after { box-sizing: border-box; }
    [hidden] { display: none !important; }

    .card {
      min-height: var(--dac-raster, 56px); padding: 12px;
      display: flex; flex-direction: column; justify-content: center; gap: 10px;
    }
    :host([bare]) .card { background: none; box-shadow: none; }

    .kop { display: flex; align-items: center; gap: 12px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
    .ico {
      width: 44px; height: 44px; flex: 0 0 auto; display: grid; place-items: center;
      border-radius: 50%; color: var(--kleur);
      background: var(--dac-surface);
      border: 1px solid color-mix(in srgb, var(--kleur) 45%, transparent);
    }
    .ico .icon { width: 22px; height: 22px; }
    /* De achtergrond volgt het thema: een wit modem op een lichte kaart heeft anders geen rand. */
    .foto {
      display: block; flex: 0 0 auto; width: 64px; height: 72px;
      padding: 6px; object-fit: contain; object-position: center;
      border-radius: var(--dac-radius-sm);
      background: radial-gradient(ellipse at 50% 45%, rgba(var(--dac-tint), .2), rgba(var(--dac-tint), .06) 75%);
      border: 1px solid var(--dac-border);
    }
    .txt { min-width: 0; flex: 1 1 auto; display: flex; flex-direction: column; }
    .nm { font-size: 13px; color: var(--dac-ink-2); line-height: 1.25; }
    .stand { font-size: 20px; font-weight: 500; line-height: 1.2; display: flex; align-items: center; gap: 8px; min-width: 0; }
    .stand > span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .onder, .leeg { font-size: 12px; line-height: 1.3; color: var(--dac-ink-2); }

    .tegels { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    @container (min-width: 620px) { .tegels { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    /* Een halve kaart op een telefoon: twee tegels naast elkaar passen dan niet. */
    @container (max-width: 280px) { .tegels { grid-template-columns: minmax(0, 1fr); } }

    .tegel {
      min-width: 0; min-height: 62px; padding: 9px 10px; cursor: pointer;
      display: flex; flex-direction: column; gap: 2px; justify-content: center;
      border-radius: 14px; background: var(--dac-surface); border: 1px solid var(--dac-border);
      -webkit-tap-highlight-color: transparent;
    }
    @media (hover: hover) { .tegel:hover { background: var(--dac-surface-hi); border-color: var(--dac-border-hi); } }
    .tegel .wat { font-size: 11.5px; line-height: 1.25; color: var(--dac-ink-2); }
    /* Het getal draagt nooit de kleur; de stip ervoor wel. */
    .tegel .waarde {
      font-size: 15px; font-weight: 500; line-height: 1.25; font-variant-numeric: tabular-nums;
      display: flex; align-items: center; gap: 6px; min-width: 0;
    }
    .tegel .waarde > span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tegel .extra { font-size: 11.5px; line-height: 1.25; color: var(--dac-ink-2); }
    .stip { width: 8px; height: 8px; flex: 0 0 auto; border-radius: 50%; background: var(--stip); }

    .melding {
      padding: 10px 12px; border-radius: 14px;
      background: color-mix(in srgb, var(--kleur) 10%, transparent);
      border: 1px solid color-mix(in srgb, var(--kleur) 40%, transparent);
      display: flex; flex-direction: column; gap: 3px;
    }
    .melding .titel { font-size: 13px; font-weight: 600; line-height: 1.3; display: flex; align-items: center; gap: 7px; }
    .melding .titel .icon { width: 16px; height: 16px; flex: 0 0 auto; color: var(--kleur); }
    .melding .regel { font-size: 12.5px; line-height: 1.4; color: var(--dac-ink-2); }

    .diag-kop {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      min-height: 36px; padding: 0 4px; cursor: pointer;
      font-size: 13px; color: var(--dac-ink-2); -webkit-tap-highlight-color: transparent;
      border-top: 1px solid var(--dac-border);
    }
    .diag-kop .icon { width: 16px; height: 16px; transition: transform 200ms ease; }
    .diag-kop[aria-expanded="true"] .icon { transform: rotate(90deg); }
    .diag { display: flex; flex-direction: column; gap: 8px; }
    .rijen { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 12px; padding: 0 4px; font-size: 12.5px; line-height: 1.35; }
    .rijen .l { color: var(--dac-ink-2); min-width: 0; }
    .rijen .r { text-align: right; font-variant-numeric: tabular-nums; }
    .herstart {
      align-self: flex-start; min-height: 36px; padding: 0 14px 0 11px; cursor: pointer;
      display: inline-flex; align-items: center; gap: 7px;
      font: inherit; font-size: 13px; font-weight: 500; color: var(--dac-ink);
      border-radius: var(--dac-radius-pill); background: transparent;
      border: 1px solid var(--dac-border-hi);
    }
    .herstart .icon { width: 16px; height: 16px; }
    .herstart:disabled { opacity: .5; cursor: default; }
    @media (hover: hover) { .herstart:not(:disabled):hover { border-color: var(--dac-accent-hi); } }

    :focus-visible { outline: 2px solid var(--dac-accent-hi); outline-offset: 2px; }
    /* De router onder het modem: een eigen kopregel, dezelfde tegels. */
    .router { display: flex; flex-direction: column; gap: 10px; }
    .router.onder-modem { border-top: 1px solid var(--dac-border); padding-top: 10px; }
    .rkop { display: flex; align-items: center; gap: 10px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
    .rico {
      width: 34px; height: 34px; flex: 0 0 auto; display: grid; place-items: center;
      border-radius: 50%; color: var(--kleur, var(--dac-accent-hi)); background: var(--dac-surface);
      border: 1px solid color-mix(in srgb, var(--kleur, var(--dac-accent-hi)) 45%, transparent);
    }
    .rico .icon { width: 18px; height: 18px; }
    /* Een router is breed en laag: een eigen vak, net als de foto van het modem op het thema. */
    .rfoto {
      display: block; flex: 0 0 auto; width: 64px; height: 42px; padding: 4px; object-fit: contain;
      border-radius: var(--dac-radius-sm); border: 1px solid var(--dac-border);
      background: radial-gradient(ellipse at 50% 45%, rgba(var(--dac-tint), .2), rgba(var(--dac-tint), .06) 75%);
    }
    .foto.liggend { width: 88px; height: 64px; }
    .rkop .rtxt { min-width: 0; display: flex; flex-direction: column; }
    .rkop .rnaam { font-size: 12.5px; color: var(--dac-ink-2); line-height: 1.25; }
    .rkop .rstand { font-size: 15px; font-weight: 500; line-height: 1.25; display: flex; align-items: center; gap: 7px; }
    .rkop .ronder { font-size: 12px; line-height: 1.3; color: var(--dac-ink-2); }
    .ruit { font-size: 12px; line-height: 1.4; color: var(--dac-warn); }

    /* Een smalle kaart krijgt een kleinere foto, anders blijft er naast de foto geen ruimte voor de stand.
       Achteraan, zodat hij voor .foto.liggend gaat. */
    @container (max-width: 280px) { .foto { width: 48px; height: 60px; padding: 4px; } .foto.liggend { width: 56px; height: 40px; } }
    @media (prefers-reduced-motion: reduce) { .diag-kop .icon { transition: none; } }
  `;

  validate(config) {
    return { ...config };
  }

  /** Het gekozen modem, of het eerste van de integratie. */
  apparaat_() {
    if (this.config.modem === false) return null;
    const lijst = modemApparaten(this.hass?.entities);
    return this.config.device && lijst.includes(this.config.device) ? this.config.device : this.config.device ? null : lijst[0] ?? null;
  }

  rollen_() {
    const apparaat = this.apparaat_();
    if (this.rolSleutel_ !== this.hass?.entities || this.rolApparaat_ !== apparaat || this.rolUniek_ !== this.uniek_) {
      this.rolSleutel_ = this.hass?.entities;
      this.rolApparaat_ = apparaat;
      this.rolUniek_ = this.uniek_;
      this.rollen__ = apparaat ? modemRollen(this.hass?.entities, apparaat, this.uniek_) : {};
    }
    return this.rollen__;
  }

  /** De gekozen router (een apparaat van UniFi Network), of null. */
  routerApparaat_() {
    const id = this.config.router;
    return id && this.hass?.devices?.[id] ? id : null;
  }

  /** De rollen van de router, met wat er uit staat. Uit het register, anders uit `hass.entities`. */
  routerRollen_() {
    const id = this.routerApparaat_();
    if (!id) return { rollen: { wan: [], wan2: [] }, uit: [], wanPoort: null };
    const wanPoort = Number(this.config.wan_poort) || standaardWanPoort(this.hass?.devices?.[id]);
    const sleutel = [this.hass?.entities, this.register_, id, wanPoort];
    if (!this.routerSleutel_ || sleutel.some((x, i) => x !== this.routerSleutel_[i])) {
      this.routerSleutel_ = sleutel;
      const regels = this.register_?.unifi
        ? this.register_.unifi.filter((e) => e.device_id === id)
        : Object.values(this.hass?.entities ?? {}).filter((e) => e?.platform === ROUTER_PLATFORM && e.device_id === id);
      this.routerRollen__ = { ...routerRollen(regels, wanPoort), wanPoort };
    }
    return this.routerRollen__;
  }

  watched() {
    const r = this.routerRollen_().rollen;
    return [...Object.values(this.rollen_()), ...Object.values(r).flat()];
  }

  template() {
    this.toggleAttribute("bare", Boolean(this.config.bare));
    return `
      <div class="card surface">
        <div class="kop" role="button" tabindex="0">
          <img class="foto" alt="" hidden />
          <span class="ico">${resolve(this.config.icon || "modem")}</span>
          <span class="txt">
            <span class="nm"></span>
            <span class="stand"><span class="stip"></span><span class="woord"></span></span>
            <span class="onder" hidden></span>
          </span>
        </div>
        <div class="leeg" hidden></div>
        <div class="tegels"></div>
        <div class="melding" hidden></div>
        <div class="diag-kop" role="button" tabindex="0" aria-expanded="false" hidden>
          <span>${escapeHtml(t("Diagnose"))}</span>${resolve("chevronRight")}
        </div>
        <div class="diag" hidden>
          <div class="rijen"></div>
          <button class="herstart" type="button" hidden>${resolve("power")}<span>${escapeHtml(t("Modem herstarten"))}</span></button>
        </div>
        <div class="router" hidden>
          <div class="rkop" role="button" tabindex="0">
            <img class="rfoto" alt="" hidden />
            <span class="rico">${resolve("wifi")}</span>
            <span class="rtxt">
              <span class="rnaam"></span>
              <span class="rstand"><span class="stip"></span><span class="rwoord"></span></span>
              <span class="ronder" hidden></span>
            </span>
          </div>
          <div class="tegels rtegels"></div>
          <div class="ruit" hidden></div>
        </div>
      </div>`;
  }

  wire() {
    this.open_ = false;
    const kwaliteit = () => {
      const r = this.rollen_();
      const id = r.signal_quality ?? r.internet_access ?? r.status ?? this.routerRollen_().rollen.stand;
      if (id) moreInfo(this, id);
    };
    this.on(this.$(".kop"), "click", kwaliteit);
    this.on(this.$(".rkop"), "click", () => {
      const id = this.routerRollen_().rollen.stand;
      if (id) moreInfo(this, id);
    });
    for (const vak of this.$$(".tegels")) {
      this.on(vak, "click", (e) => {
        const id = e.target.closest("[data-id]")?.dataset.id;
        if (id) moreInfo(this, id);
      });
    }
    this.on(this.$(".rijen"), "click", (e) => {
      const id = e.target.closest("[data-id]")?.dataset.id;
      if (id) moreInfo(this, id);
    });
    const klap = () => {
      this.open_ = !this.open_;
      this.paint();
    };
    this.on(this.$(".diag-kop"), "click", klap);
    this.on(this.$(".diag-kop"), "keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        klap();
      }
    });
    this.on(this.$(".herstart"), "click", () => this.herstart_());
    this.teardown_.push(volgRaster(this.$(".card")));

    let dood = false;
    this.teardown_.push(() => {
      dood = true;
    });
    haalRegister(this.hass, this.config.router).then((register) => {
      if (dood || !register) return;
      this.register_ = register;
      this.uniek_ = register.kaart;
      if (this.wired_) this.paint();
    });
  }

  /** Altijd met een vraag: herstarten haalt het internet in huis een paar minuten plat. */
  async herstart_() {
    const id = this.rollen_().reboot;
    if (!id || !this.config.herstart) return;
    const ja = await vraagBevestiging({
      title: t("Modem herstarten?"),
      text: t("Het internet in huis valt een paar minuten weg, ook voor deze pagina. Daarna komt het vanzelf terug."),
      confirmText: t("Herstarten"),
      dismissText: t("Annuleren"),
    });
    if (!ja) return;
    this.hass.callService("button", "press", { entity_id: id });
  }

  tegelsHtml_(s, r) {
    const stip = (tone) => (tone ? `<span class="stip" style="--stip:${TONES[tone]}"></span>` : "");
    const tegel = (id, wat, waarde, tone, extra = "") =>
      waarde == null
        ? ""
        : `<div class="tegel" role="button" tabindex="0" data-id="${escapeHtml(id ?? "")}">
            <span class="wat">${escapeHtml(wat)}</span>
            <span class="waarde">${stip(tone)}<span>${escapeHtml(waarde)}</span></span>
            ${extra ? `<span class="extra">${escapeHtml(extra)}</span>` : ""}
          </div>`;
    return [
      tegel(r.signal_quality, t("Signaal"), s.kwaliteit?.woord, s.kwaliteit?.tone, s.score == null ? "" : t("{n} van 100", { n: s.score })),
      tegel(r.signal_quality, t("Lijn"), s.lijn?.woord, s.lijn?.tone),
      tegel(r.ds_rate, t("Download"), s.download, null, t("abonnement")),
      tegel(r.us_rate, t("Upload"), s.upload, null, t("abonnement")),
      tegel(r.ds_snr, t("Signaal-ruis"), s.snr?.waarde, s.snr?.tone, t("downstream")),
      tegel(r.ds_power, t("Vermogen ontvangen"), s.dsPower?.waarde, s.dsPower?.tone, t("downstream")),
      tegel(r.us_power, t("Vermogen zenden"), s.usPower?.waarde, s.usPower?.tone, t("upstream")),
      tegel(
        r.ds_locked ?? r.ds_channels,
        t("Kanalen"),
        s.kanalen?.waarde,
        s.kanalen?.tone,
        s.kanalen?.up == null ? t("downstream vergrendeld") : t("{n} upstream", { n: s.kanalen.up })
      ),
    ].join("");
  }

  routerTegelsHtml_(rs, r) {
    const stip = (tone) => (tone ? `<span class="stip" style="--stip:${TONES[tone]}"></span>` : "");
    const tegel = (id, wat, waarde, tone, extra = "") =>
      waarde == null
        ? ""
        : `<div class="tegel" role="button" tabindex="0" data-id="${escapeHtml(id ?? "")}">
            <span class="wat">${escapeHtml(wat)}</span>
            <span class="waarde">${stip(tone)}<span>${escapeHtml(waarde)}</span></span>
            ${extra ? `<span class="extra">${escapeHtml(extra)}</span>` : ""}
          </div>`;
    const upd = rs.update;
    return [
      tegel(r.wan[0], t("Vertraging"), rs.wan?.waarde, rs.wan?.tone, t("naar internet")),
      tegel(r.wan2[0], t("Vertraging WAN 2"), rs.wan2?.waarde, rs.wan2?.tone, t("naar internet")),
      tegel(r.rx ?? r.tx, t("Verkeer nu"), rs.verkeer, null, t("Mbit/s op de WAN-poort")),
      tegel(
        r.link,
        t("Poortsnelheid"),
        rs.link?.waarde,
        rs.link?.tone,
        rs.link?.trager ? t("lager dan het abonnement ({abo})", { abo: rs.abonnement }) : t("WAN-poort")
      ),
      tegel(r.cpu, t("Processor"), rs.cpu?.waarde, rs.cpu?.tone),
      tegel(r.geheugen, t("Geheugen"), rs.geheugen?.waarde, rs.geheugen?.tone),
      tegel(r.temperatuur, t("Temperatuur"), rs.temperatuur?.waarde, rs.temperatuur?.tone),
      upd
        ? tegel(r.update, t("Firmware"), upd.beschikbaar ? t("Update beschikbaar") : upd.versie ?? t("Bijgewerkt"), upd.beschikbaar ? "warn" : null, upd.beschikbaar ? upd.versie ?? "" : t("bijgewerkt"))
        : "",
    ].join("");
  }

  meldingHtml_(s) {
    if (!s.bereikbaar) return { html: "", tone: null };
    const regels = [];
    let titel = null;
    let tone = "warn";
    if (s.storing) {
      titel = t("Het modem mag niet op het net");
      regels.push(t("Dat ligt meestal bij de provider, niet in huis."));
      tone = "bad";
    } else if (s.kabelprobleem || (s.kwaliteit && s.kwaliteit.soort !== "goed")) {
      titel = s.oorzaakTekst ?? (s.kabelprobleem ? t("Kabelprobleem") : t("Het signaal is {woord}", { woord: s.kwaliteit.woord.toLowerCase() }));
      if (s.kwaliteit?.tone === "bad") tone = "bad";
      if (s.reden) regels.push(s.reden);
      else regels.push(...s.kabelRedenen);
      if (s.advies) regels.push(s.advies);
    }
    if (!titel) return { html: "", tone: null };
    return {
      tone,
      html: `<span class="titel">${resolve("warning")}<span>${escapeHtml(titel)}</span></span>${regels
        .map((x) => `<span class="regel">${escapeHtml(x)}</span>`)
        .join("")}`,
    };
  }

  diagHtml_(s, r) {
    const tijd = (iso) => {
      const d = iso ? new Date(iso) : null;
      if (!d || Number.isNaN(d.getTime())) return null;
      return d.toLocaleString(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: this.hass?.config?.time_zone });
    };
    const perUur = (f) =>
      f.totaal == null ? null : f.perUur == null ? aantal(f.totaal) : t("{totaal} ({n} per uur)", { totaal: aantal(f.totaal), n: aantal(f.perUur) });
    const rij = (id, l, w) =>
      w == null
        ? ""
        : `<span class="l"${id ? ` data-id="${escapeHtml(id)}" role="button" tabindex="0"` : ""}>${escapeHtml(l)}</span><span class="r">${escapeHtml(w)}</span>`;
    return [
      rij(r.ds_uncorrected_ofdm, t("Fouten OFDM"), perUur(s.fouten.ofdm)),
      rij(r.ds_uncorrected_scqam, t("Fouten SC-QAM"), perUur(s.fouten.scqam)),
      rij(r.us_t3, t("T3-timeouts"), perUur(s.fouten.t3)),
      rij(r.connection_interruptions, t("Onderbrekingen"), aantal(s.fouten.onderbrekingen)),
      rij(r.last_modem_restart, t("Laatst herstart"), tijd(s.laatsteHerstart)),
      rij(r.status, t("DOCSIS"), s.docsis),
      rij(r.failed_updates, t("Mislukte metingen"), aantal(s.fouten.mislukt)),
      rij(r.last_successful_update, t("Laatst gemeten"), tijd(s.laatsteUpdate)),
    ].join("");
  }

  /**
   * De foto: een eigen afbeelding, de foto bij het type, of het icoon. Is de router de hele
   * kaart, dan de eigen afbeelding of de foto van de router.
   */
  paintFoto_(apparaat, alleenRouter, routerId) {
    const bron = alleenRouter
      ? this.config.image || routerAfbeelding(this.hass?.devices?.[routerId] ?? null)
      : modemAfbeelding(this.config, apparaat ? this.hass?.devices?.[apparaat] ?? null : null);
    this.zetFoto_(this.$(".foto"), this.$(".ico"), bron);
    this.$(".foto").classList.toggle("liggend", alleenRouter);
  }

  /** Een foto in een img, en het icoon ernaast als hij er niet is of niet laadt. */
  zetFoto_(img, ico, bron) {
    if (img.dataset.bron !== bron) {
      img.dataset.bron = bron;
      img.dataset.kapot = "";
      if (bron) {
        img.onerror = () => {
          img.dataset.kapot = "1";
          if (this.hass && this.wired_) this.paint();
        };
        img.src = bron;
      } else {
        img.removeAttribute("src");
      }
    }
    const toon = Boolean(bron) && img.dataset.kapot !== "1";
    img.hidden = !toon;
    ico.hidden = toon;
  }

  paint() {
    const c = this.config;
    const apparaat = this.apparaat_();
    const r = this.rollen_();
    const routerId = this.routerApparaat_();
    const router = this.routerRollen_();
    const alleenRouter = !apparaat && Boolean(routerId);
    this.paintFoto_(apparaat, alleenRouter, routerId);

    // Het icoon: het modem, of de router als die de hele kaart is.
    const icoon = c.icon || (alleenRouter ? "wifi" : "modem");
    const ico = this.$(".ico");
    if (ico.dataset.icoon !== icoon) {
      ico.dataset.icoon = icoon;
      ico.innerHTML = resolve(icoon);
    }

    const geen = !apparaat && !routerId;
    const leeg = this.$(".leeg");
    const routerWeg = Boolean(c.router) && !routerId;
    leeg.hidden = !geen && !routerWeg;
    if (routerWeg) leeg.textContent = t("Deze router staat niet meer in Home Assistant. Kies een andere in de editor.");
    else if (geen) {
      leeg.textContent = c.device
        ? t("Dit modem staat niet meer in Home Assistant. Kies een ander in de editor.")
        : t("Geen modem gevonden. Voeg de integratie Ziggo Modem toe, dan staat hij hier vanzelf.");
    }

    const s = modemStand(this.hass?.states, r);
    const rs = routerId ? routerStand(this.hass?.states, router.rollen, { abonnement: apparaat ? modemAbonnement(this.hass?.states, r) : null }) : null;
    const routerNaam = routerId ? this.hass?.devices?.[routerId]?.name_by_user || this.hass?.devices?.[routerId]?.name || t("Router") : "";

    let naam;
    let woord;
    let tone;
    let onder;
    if (alleenRouter) {
      naam = c.name || routerNaam;
      woord = rs.internet ? t("Internet werkt") : rs.stand?.woord ?? t("Niet bereikbaar");
      tone = rs.internet ? "good" : rs.stand?.tone ?? "neutral";
      onder = rs.online ? t("Online sinds {duur}", { duur: rs.online }) : "";
    } else {
      naam = c.name || this.hass?.devices?.[apparaat]?.name_by_user || this.hass?.devices?.[apparaat]?.name || t("Modem");
      woord = geen ? t("Niet gevonden") : s.kop;
      tone = geen ? "neutral" : s.kopTone;
      onder = geen
        ? ""
        : [s.online ? t("Online sinds {duur}", { duur: s.online }) : "", s.docsis ? `DOCSIS ${s.docsis}` : ""].filter(Boolean).join(" · ");
    }
    this.text(".nm", naam);
    this.text(".woord", woord);
    const kleur = TONES[tone] ?? TONES.neutral;
    this.$(".stand .stip").style.setProperty("--stip", kleur);
    ico.style.setProperty("--kleur", tone === "good" || geen ? TONES.accent : kleur);
    this.text(".onder", onder);
    this.$(".kop .onder").hidden = !onder;

    const metModem = Boolean(apparaat);
    const tegels = this.$(".tegels");
    const html = !metModem || !s.bereikbaar ? "" : this.tegelsHtml_(s, r);
    if (tegels.dataset.html !== html) {
      tegels.dataset.html = html;
      tegels.innerHTML = html;
    }
    tegels.hidden = !html;

    const m = !metModem ? { html: "" } : this.meldingHtml_(s);
    const melding = this.$(".melding");
    if (melding.dataset.html !== m.html) {
      melding.dataset.html = m.html;
      melding.innerHTML = m.html;
    }
    melding.hidden = !m.html;
    if (m.tone) melding.style.setProperty("--kleur", TONES[m.tone]);

    this.paintRouter_(routerId, router, rs, routerNaam, alleenRouter);

    const diagHtml = !metModem || c.diagnose === false ? "" : this.diagHtml_(s, r);
    const metKnop = Boolean(metModem && c.herstart && r.reboot);
    const kop = this.$(".diag-kop");
    kop.hidden = !diagHtml && !metKnop;
    kop.setAttribute("aria-expanded", String(this.open_));
    const rijen = this.$(".rijen");
    if (rijen.dataset.html !== diagHtml) {
      rijen.dataset.html = diagHtml;
      rijen.innerHTML = diagHtml;
    }
    rijen.hidden = !diagHtml;
    const knop = this.$(".herstart");
    knop.hidden = !metKnop;
    // Een knop in Home Assistant staat gewoon op "unknown" tot hij een keer is ingedrukt.
    knop.disabled = !s.bereikbaar || this.hass?.states?.[r.reboot]?.state === "unavailable";
    this.$(".diag").hidden = kop.hidden || !this.open_;

    meetRaster(this.$(".card"));
  }

  /** Het routerdeel: een eigen kopregel onder het modem, de tegels, en wat er uit staat. */
  paintRouter_(routerId, router, rs, routerNaam, alleenRouter) {
    const vak = this.$(".router");
    vak.hidden = !routerId;
    if (!routerId) return;
    vak.classList.toggle("onder-modem", !alleenRouter);
    this.$(".rkop").hidden = alleenRouter;
    if (!alleenRouter) {
      this.zetFoto_(this.$(".rfoto"), this.$(".rico"), routerAfbeelding(this.hass?.devices?.[routerId] ?? null));
      this.text(".rnaam", routerNaam);
      this.text(".rwoord", rs.stand?.woord ?? t("Niet bereikbaar"));
      const onder = rs.online ? t("Online sinds {duur}", { duur: rs.online }) : "";
      this.text(".ronder", onder);
      this.$(".ronder").hidden = !onder;
      const kleur = TONES[rs.stand?.tone ?? "neutral"];
      this.$(".rstand .stip").style.setProperty("--stip", kleur);
      this.$(".rico").style.setProperty("--kleur", rs.stand?.tone === "good" ? TONES.accent : kleur);
    }
    const tegels = this.$(".rtegels");
    const html = this.routerTegelsHtml_(rs, router.rollen);
    if (tegels.dataset.html !== html) {
      tegels.dataset.html = html;
      tegels.innerHTML = html;
    }
    tegels.hidden = !html;

    const regels = [];
    if (router.uit.length) {
      regels.push(
        t("Staat uit in Home Assistant: {lijst}. Zet ze aan bij het apparaat {naam}.", {
          lijst: router.uit.map((u) => t(ROL_NAMEN[u.rol === "wan2" ? "wan" : u.rol])).filter((x, i, a) => a.indexOf(x) === i).join(", "),
          naam: routerNaam,
        })
      );
    }
    if (router.wanPoort == null) regels.push(t("Kies de WAN-poort in de editor, dan staan verkeer en poortsnelheid erbij."));
    const uit = this.$(".ruit");
    uit.textContent = regels.join(" ");
    uit.hidden = !regels.length;
  }

  getCardSize() {
    return 4;
  }

  getGridOptions() {
    return { columns: 12, rows: "auto", min_columns: 6, min_rows: this.minRijen_(".card", 3) };
  }

  static getConfigElement() {
    return document.createElement("domotiapp-modem-card-editor");
  }

  static getStubConfig() {
    return {};
  }
}

class ModemEditor extends DacEditor {
  defaults() {
    return { modem: true, merk: "auto", diagnose: true, herstart: false };
  }

  /**
   * De eigen afbeelding bij Automatisch (die gaat dan voor de foto bij het type) en bij een
   * ander merk; het icoon alleen als er geen foto komt.
   */
  pickers() {
    const merk = this.config_?.merk || "auto";
    return [
      ...(merk === "auto" || merk === "eigen" ? [{ key: "image", kind: "foto", label: t("Eigen afbeelding van het modem"), fallback: "modem" }] : []),
      { key: "icon", kind: "icon", label: t("Icoon (zonder afbeelding)"), fallback: "modem" },
    ];
  }

  /** Het apparaat in de editor: het gekozen, of het eerste van de integratie. */
  apparaat_(config) {
    const lijst = modemApparaten(this.hass_?.entities);
    const id = config?.device && lijst.includes(config.device) ? config.device : lijst[0];
    return id ? this.hass_?.devices?.[id] ?? null : null;
  }

  serialize(config) {
    return metType({ ...config }, this.apparaat_(config), MODEMS);
  }

  schema() {
    const types = typeKeuzes(this.config_?.merk, MODEMS);
    return [
      { name: "modem", selector: sel.bool() },
      ...(this.config_?.modem === false ? [] : [{ name: "device", selector: { device: { integration: MODEM_PLATFORM } } }]),
      { name: "name", selector: sel.text() },
      { name: "merk", selector: sel.select(merkKeuzes(MODEMS)) },
      ...(types.length ? [{ name: "model", selector: sel.select(types) }] : []),
      { name: "diagnose", selector: sel.bool() },
      { name: "herstart", selector: sel.bool() },
      { name: "router", selector: { device: { integration: ROUTER_PLATFORM } } },
      ...(this.config_?.router ? [{ name: "wan_poort", selector: sel.number(1, 64) }] : []),
    ];
  }

  label(s) {
    return (
      {
        modem: t("Modem tonen"),
        device: t("Modem"),
        name: t("Naam"),
        merk: t("Merk"),
        model: t("Type"),
        diagnose: t("Diagnose tonen"),
        herstart: t("Knop Modem herstarten"),
        router: t("Router"),
        wan_poort: t("WAN-poort"),
      }[s.name] ?? super.label(s)
    );
  }

  helper(s) {
    return {
      modem: t("Uit: alleen de router, bijvoorbeeld voor een tweede kaart."),
      device: t("Leeg laten: het eerste modem van de integratie Ziggo Modem."),
      name: t("Leeg laten: de naam van het apparaat."),
      merk: t("Automatisch: je eigen afbeelding als je die kiest, anders de foto bij het modem."),
      diagnose: t("De foutentellers onder de tegels, dicht tot je erop tikt."),
      herstart: t("Onder Diagnose, altijd met een vraag ervoor. Herstarten haalt het internet in huis een paar minuten plat."),
      router: t("Een UniFi-gateway (Dream Machine en zo), van de integratie UniFi Network. Staat onder het modem; zonder modem is hij de hele kaart."),
      wan_poort: t("Het nummer van de poort waar internet op binnenkomt. Leeg: de standaard voor het model (Dream Machine Pro: 9)."),
    }[s.name];
  }
}

registerEditor("domotiapp-modem-card-editor", ModemEditor);
registerCard("domotiapp-modem-card", ModemCard, {
  name: nt("DomotiApp Modem"),
  description: nt("Of het internet werkt en hoe goed het signaal op de kabel is, met een afbeelding van het modem, en de UniFi-router erbij."),
});

export { ModemCard };
