/**
 * DomotiApp Infoscherm -- het scherm in de wachtkamer.
 *
 * Een iPad van 11 inch in kioskmodus, en dat is een ander ding dan een
 * dashboard: niemand die ernaar kijkt kent Home Assistant, en niemand hoort
 * er iets van te zien. Geen merk, geen kop, geen zijbalk (die haalt de
 * kiosk-mode-integratie weg). Wat er WEL staat: het logo, de klok, het weer,
 * wie er vandaag is, de mededelingen, het nieuws, de verjaardagen en -- als
 * de receptie dat wil -- de verlichting.
 *
 * DEZE KAART HEEFT GEEN CONFIG; ALLES KOMT UIT DE OPSLAG
 *
 * "Het normale infoscherm is gewoon één keer de kaart toevoegen en klaar,
 * niks instellen" (10 september 2026). De INSTALLATIE -- weerentiteit,
 * energiesensor, lampen, agenda's, kioskaccounts -- kiest de installateur in
 * de kaarteditor van het BEHEER (`infoscherm-beheer-card.js`); die kaart
 * stuurt zijn config naar de opslag zodra een beheerder hem ziet. Al het
 * andere -- namen, mededelingen, openingstijden, de indeling, het logo -- doet
 * de receptie in datzelfde beheer, en dat is live. Deze kaart leest alleen.
 * (In ronde 3 stond de installatie een uitgave lang in de editor van deze
 * kaart; dat was andersom dan bedoeld.)
 *
 * ÉÉN SCHERM, GEEN TABBLADEN
 *
 * Het welkomscherm is een raster van zes bij zes waarin de receptie blokken
 * sleept (beheer, blok Indeling). Elk blok heeft een kop, en een kop waar een
 * pagina achter zit is een knop met een tekst als "Meer nieuws" erin (zie
 * MEER in de logica): tik erop en je staat op de volledige lijst, met een
 * terugknop. Na de terugvaltijd staat het scherm vanzelf weer op Welkom.
 *
 * DE EERSTE KAART BUITEN HET RASTER
 *
 * Elke andere kaart van de familie staat op rasterrijen van 56px omdat hij
 * náást een andere kaart staat. Deze staat nooit naast iets: hij vult zijn
 * `panel`-view. Zijn maat is het scherm, en alles erin schaalt mee met de
 * breedte (`--s`). SPEC 20.2.
 *
 * DE EERSTE KAART MET EEN EIGEN ACCENT
 *
 * Kleur is op deze kaarten identiteit, en hier is de identiteit die van de
 * KLANT: het accent komt uit het beheer. De toestandsregel blijft staan --
 * alleen de chip van een medewerker of een lamp draagt de toestand. SPEC 20.3.
 *
 * WAT ER ANDERS IS DAN OP EEN DASHBOARD
 *
 * - De verbinding kan wegvallen; het scherm blijft dan zijn laatste inhoud
 *   tonen met een klein merkje, en gaat niet op zwart.
 * - De commando's van de serverkant bestaan pas als de integratie is opgezet
 *   (valkuil 28). Een iPad die de hele nacht aanstaat is precies het toestel
 *   dat als eerste terug is na een herstart; vandaar `Herkansing`.
 */

import { DacCard, escapeHtml, registerCard } from "../base.js";
import { resolve } from "../icons.js";
import { attrsOf, fmtNumber, isOn, localizeState, shortDate, stateOf } from "../ha.js";
import { Herkansing, Verbindingswacht } from "../herkansing.js";
import {
  Abonnement,
  AgendaAbonnement,
  bestandUrl,
  boekRuimte,
  haalStand,
  haalWeerLaatst,
  nogNietGereed,
  zetAanwezig,
} from "../infoscherm-client.js";
import { WEER_NAAM, weerAnimatie, weerAnimatieCss } from "../weer-animatie.js";
import { naarWand, vanWand } from "../wandklok.js";
import { afvalKomend, afvalLijst, afvalWanneer } from "./infoscherm-afval.js";
import { eersteOphaaldag } from "./afval-logica.js";
import { KALENDER_VOORUIT_DAGEN, perMaand, staatVan, vouwUit } from "./afval-agenda.js";
import { AfvalAgendaBron } from "../afval-agenda-bron.js";
import { opsomming } from "./meldingen-logica.js";
import {
  ROLLEN,
  bronnenUit,
  heeftBronnen,
  kosten as energieKosten,
  samenvatting as energieSam,
  staafLabel,
  statistiekIds,
  staven,
  toonGeld,
  toonWaarde,
  vastePrijzen,
  venster as energieVenster,
  vensterNaam,
} from "./energie-dashboard.js";
import {
  BLOK_INFO,
  actieveMededelingen,
  aanwezigEerst,
  blokOntbreekt,
  blokSchaal,
  dagKort,
  dagNaam,
  datumLang,
  energiePunten,
  dagVenster,
  energieReeks,
  energieSamenvatting,
  formatEnergie,
  groepeerOpFunctie,
  kolomVolgorde,
  openingKop,
  openingsGroepen,
  isTellerstand,
  isoDatum,
  isoDatumTijd,
  klimaatBedienbaar,
  klok,
  meerTekst,
  komendeMededelingen,
  komendeVerjaardagen,
  lijnPad,
  mededelingPeriode,
  nieuwsLijst,
  openingsRegels,
  paginas,
  pasLijst,
  relatieveTijd,
  splitsAanwezig,
  standaardIndeling,
  tijdenOp,
  verdunReeks,
  vloeiendPad,
} from "./infoscherm-logica.js";
import {
  DAGEN_VOORUIT,
  afsprakenUit,
  balken as ruimteBalken,
  beginKeuzes,
  boekDagen,
  dagBegin,
  dagBezet,
  dagVenster as ruimteVenster,
  duurKeuzes,
  eersteKeuze,
  geboektTekst,
  keuzeOpDag,
  lokaal,
  nuPositie,
  openingVan,
  passendeDuur,
  plusDagen,
  plusMinuten,
  ruimteStatus,
  statusTekst as ruimteTekst,
  uurStrepen,
  vrijTeller,
} from "./ruimtes-logica.js";
import { geenQrReden, netwerkNaam, qrAdres } from "./wifi-logica.js";
import { locale, nt, t } from "../taal.js";
import { SCHERM } from "./infoscherm-logo.js";
import { helderheidProcent } from "./light-logica.js";
import {
  SOORT_ICOON,
  aanUitOproep,
  aircoCoach,
  aircoStand,
  aircoStanden,
  coachAircos,
  doelInstelling,
  doelOproepVoor,
  doelTekst,
  gekozenStand,
  graden,
  keuzeNu,
  keuzeOproep,
  keuzesVan,
  metCoachDoel,
  standKiezen,
  statusTekst,
  volgendeWaarde,
} from "./airco-logica.js";

const TAG = "domotiapp-infoscherm-card";

/* Drie iconen die de familie nog niet had. Zelfde tekenstijl als icons.js. */
const teken = (body) =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" ` +
  `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
const ICOON = {
  news: teken(`<rect x="3.4" y="4.6" width="17.2" height="14.8" rx="2"/><path d="M7.2 9.2h9.6M7.2 12.6h9.6M7.2 16h5.6"/>`),
  cake: teken(
    `<path d="M4.4 19.4h15.2v-6.2a2 2 0 0 0-2-2H6.4a2 2 0 0 0-2 2z"/><path d="M4.4 15.6c1.3 0 1.3 1.2 2.5 1.2s1.3-1.2 2.5-1.2 1.3 1.2 2.6 1.2 1.3-1.2 2.5-1.2 1.3 1.2 2.5 1.2 1.3-1.2 2.6-1.2"/><path d="M12 11.2V8.4M9 11.2V8.8M15 11.2V8.8"/><path d="M12 8.4a1.3 1.3 0 0 0 1-2.2L12 4.6l-1 1.6a1.3 1.3 0 0 0 1 2.2z"/>`
  ),
  offline: teken(`<path d="M3.4 6.8a13.6 13.6 0 0 1 17.2 0M6.6 10.4a9 9 0 0 1 10.8 0M9.8 14a4.4 4.4 0 0 1 4.4 0"/><circle cx="12" cy="18" r="1"/><path d="M4 4l16 16"/>`),
  back: teken(`<path d="m14.6 6.2-5.6 5.8 5.6 5.8"/>`),
};
const icoon = (naam) => ICOON[naam] ?? resolve(naam);

const PAGINA_KOP = {
  aanwezig: { eyebrow: nt("Wie is er vandaag"), titel: nt("Aanwezig"), onder: nt("Tik op uw naam om u aan of af te melden.") },
  nieuws: { eyebrow: nt("Nieuws"), titel: nt("Wat er speelt"), onder: "" },
  weer: { eyebrow: nt("Weer"), titel: nt("Vandaag en de komende dagen"), onder: "" },
  verlichting: { eyebrow: nt("Verlichting"), titel: nt("Lampen"), onder: nt("Tik op een lamp om hem aan of uit te zetten.") },
  klimaat: { eyebrow: nt("Klimaat"), titel: nt("Airco's"), onder: nt("Kies een stand, of tik op – en + voor de temperatuur.") },
  ruimtes: { eyebrow: nt("Ruimtes"), titel: nt("Vandaag"), onder: "" },
  wifi: { eyebrow: nt("Wifi"), titel: nt("Wifi voor gasten"), onder: "" },
  agenda: { eyebrow: nt("Agenda"), titel: nt("Vandaag"), onder: "" },
  verjaardagen: { eyebrow: nt("Verjaardagen"), titel: nt("Wie is er binnenkort jarig"), onder: "" },
  energie: { eyebrow: nt("Energie"), titel: nt("Verbruik"), onder: "" },
  mededelingen: { eyebrow: nt("Mededelingen"), titel: nt("Wat er speelt"), onder: "" },
  afval: { eyebrow: nt("Afval"), titel: nt("Wanneer moet wat aan straat"), onder: "" },
};

/* Waarom een bak niet in de lijst staat. De sleutel komt uit afvalLijst
   (infoscherm-afval.js); hier staat wat het scherm zegt. */
const AFVAL_REDEN = {
  "bestaat niet": nt("bestaat niet"),
  "geen datum": nt("geen datum"),
  voorbij: nt("voorbij"),
};

/* Zoveel uur aan metingen houdt de kaart vast: vandaag, plus de meting van
   vóór middernacht die de lijn links compleet maakt. De grafiek zelf toont
   sinds 0.53.0 VANDAAG, van middernacht tot middernacht (dagVenster). */
const ENERGIE_VENSTER = 24;

const css = /* css */ `
  :host { display: block; height: 100%; }

  /* --ss is de schaal van het SCHERM (de breedte gedeeld door die van een
     iPad van 11 inch). --s is wat alles gebruikt; buiten de blokken is dat
     hetzelfde getal, en in een blok komt daar de maat van het blok bij
     (zie .blok hieronder). */
  .scherm {
    --tone: var(--dac-accent-hi);
    --ss: 1;
    --s: var(--ss);
    position: relative; width: 100%; height: var(--hoogte, 100dvh);
    overflow: hidden; background: var(--dac-bg); color: var(--dac-ink);
    display: flex; flex-direction: column;
    padding: calc(22px * var(--s)) calc(36px * var(--s)) calc(22px * var(--s));
    gap: calc(18px * var(--s));
    user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
  }
  /* Een wachtkamer is overdag licht; dan een lichte uitvoering. Alleen de
     ladders veranderen, de vorm niet. */
  .scherm.licht {
    --dac-bg: ${SCHERM.licht.achtergrond}; --dac-bg-raise: #ffffff;
    --dac-surface: ${SCHERM.licht.vlak}; --dac-surface-hi: rgba(20, 20, 10, 0.08);
    --dac-border: rgba(20, 20, 10, 0.10); --dac-border-hi: rgba(20, 20, 10, 0.2);
    --dac-ink: #1a1a17; --dac-ink-2: rgba(26, 26, 23, 0.66); --dac-ink-3: rgba(26, 26, 23, 0.42);
    --dac-shadow: none;
    --dac-tint: 20, 20, 10;
  }

  .icon { width: 1em; height: 1em; display: block; }
  /* De vakken staan op display: flex, en dat wint van het [hidden] van de
     browser. Zonder deze regel staat een verborgen vak gewoon in beeld. */
  [hidden] { display: none !important; }

  /* ------------------------------------------------------------ kop */
  /* Er is geen kop meer boven het raster (ronde 4): logo, klok en datum
     staan in het welkomblok. Zie .blok.welkom hieronder. */
  /* Het logo volgt zijn eigen verhouding: een lang logo wordt lang, een breed
     logo breed. Alleen zonder beeld (de eerste letter van de naam) is het een
     vierkant. Gemeld op 10 september 2026: "nu is het een vast vierkantje". */
  /* FLEX en geen grid. In een grid is de rij auto, en dan telt de 100% van
     de img tijdens het bepalen van die rij als auto: de img kreeg de hoogte
     die bij de VOLLE breedte van het vak hoort. Gemeten op 12 oktober 2026
     met een liggend logo van 1410 bij 620: een vak van 502 bij 60, een rij
     van 221, en alleen de bovenste 27% in beeld -- en daar stond bij die klant
     nog niets, want de tekening begon op 31%. In een flexvak lost de 100% op
     tegen de vaste hoogte van het vak. */
  .logo {
    height: calc(64px * var(--s)); max-width: calc(260px * var(--s)); flex: 0 0 auto;
    display: flex; align-items: center; justify-content: center; overflow: hidden;
    color: var(--tone); font-weight: 700; font-size: calc(22px * var(--s));
  }
  .logo:not(.beeld) {
    width: calc(64px * var(--s)); border-radius: var(--dac-radius-sm);
    background: color-mix(in srgb, var(--tone) 14%, transparent);
    border: 1px solid color-mix(in srgb, var(--tone) 32%, transparent);
  }
  .logo:empty { display: none; }
  .logo img { height: 100%; width: auto; max-width: 100%; min-width: 0; object-fit: contain; display: block; }
  .w-klok { display: flex; flex-direction: column; flex: 0 0 auto; min-width: 0; }
  .klok { font-size: calc(48px * var(--s)); font-weight: 300; line-height: 1; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
  .datum { font-size: calc(15px * var(--s)); color: var(--dac-ink-2); margin-top: calc(3px * var(--s)); white-space: nowrap; }

  /* ------------------------------------------------------------ pagina's */
  .pagina { display: none; flex: 1 1 auto; min-height: 0; flex-direction: column; gap: calc(16px * var(--s)); }
  .pagina.actief { display: flex; }

  .eyebrow { font-size: calc(12px * var(--s)); font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: var(--dac-ink-3); }
  .titel { font-size: calc(34px * var(--s)); font-weight: 600; letter-spacing: -0.01em; line-height: 1.15; }
  .onder { font-size: calc(17px * var(--s)); color: var(--dac-ink-2); }
  .paginakop { display: flex; align-items: center; gap: calc(20px * var(--s)); flex: 0 0 auto; }
  .paginakop .pk-tekst { display: flex; flex-direction: column; gap: calc(3px * var(--s)); min-width: 0; flex: 1 1 auto; }
  .terug {
    display: flex; align-items: center; gap: calc(6px * var(--s)); height: calc(48px * var(--s)); padding: 0 calc(18px * var(--s)) 0 calc(12px * var(--s));
    border-radius: var(--dac-radius-pill); font: inherit; font-size: calc(16px * var(--s)); font-weight: 600; cursor: pointer;
    color: var(--dac-ink); background: var(--dac-surface); border: 1px solid var(--dac-border-hi); flex: 0 0 auto;
  }
  .terug .icon { font-size: calc(22px * var(--s)); }
  .terug:active { background: var(--dac-surface-hi); }
  .p-inhoud { flex: 1 1 auto; min-height: 0; overflow-y: auto; }

  /* ------------------------------------------------------------ het raster */
  .raster {
    display: grid; flex: 1 1 auto; min-height: 0;
    grid-template-columns: repeat(6, minmax(0, 1fr)); grid-template-rows: repeat(6, minmax(0, 1fr));
    gap: calc(14px * var(--s));
  }
  /* ALLES IN EEN BLOK SCHAALT MET HET BLOK. Elke maat in een blok is
     calc(px * var(--s)), en --s is hier de schermschaal maal de maat van het
     blok (--b, uit blokSchaal: 2×2 is 1) maal de pasfactor (--pas, uit
     pasLijst: een tikje kleiner als er dan net een rij bij past). Gevraagd
     op 10 september 2026: "alles van alle kaarten moet meegeschaald worden
     als je ze kleiner en groter maakt." De kop van een blok doet daar niet
     aan mee: die is op elk blok even groot, anders leest het raster als
     zeven verschillende kaarten. */
  .blok {
    --s: calc(var(--ss) * var(--b, 1) * var(--pas, 1));
    display: flex; flex-direction: column; min-height: 0; min-width: 0; overflow: hidden;
    background: var(--dac-surface); border: 1px solid var(--dac-border);
    border-radius: var(--dac-radius); box-shadow: var(--dac-shadow);
    container-type: inline-size;
  }
  .blok > .bk { --s: var(--ss); }
  /* Het welkomblok meet ook zijn hoogte (container-type: size), zodat een
     laag blok logo, klok en tekst naast elkaar zet en een hoog blok onder
     elkaar. Een rasterblok heeft zijn maat van het raster, dus dat mag.
     Sinds 0.61.1 met hetzelfde vlak en dezelfde rand als de andere blokken:
     zonder zweefde het los tussen de kaarten. Zijn woorden op 12 oktober
     2026: "wel wil ik zo'n omtrek om de welkom kaart want nu past het niet
     tussen de kaarten", en op de vraag of dat overal moest: "ja alles met
     kader". */
  .blok.welkom { justify-content: center; container-type: size; }
  .bk {
    display: flex; align-items: center; gap: calc(10px * var(--s)); flex: 0 0 auto; width: 100%;
    padding: calc(11px * var(--s)) calc(16px * var(--s)); text-align: left; font: inherit; color: inherit;
    background: none; border: none; border-bottom: 1px solid var(--dac-border);
  }
  .bk .bk-ico { font-size: calc(20px * var(--s)); color: var(--dac-ink-3); flex: 0 0 auto; display: flex; }
  .bk .bk-titel { font-size: calc(16px * var(--s)); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bk .bk-sub { font-size: calc(13px * var(--s)); color: var(--dac-ink-3); white-space: nowrap; }
  /* Een kop met een pagina erachter is een knop, en dat moet je zien: de
     titel in het accent en rechts een pil met een pijl ("Meer nieuws", "Bedienen"; zie meerTekst). */
  .bk[data-pagina] { cursor: pointer; }
  .bk[data-pagina] .bk-ico, .bk[data-pagina] .bk-titel { color: var(--tone); }
  .bk-meer {
    margin-left: auto; flex: 0 0 auto; display: flex; align-items: center; gap: calc(3px * var(--s));
    font-size: calc(12px * var(--s)); font-weight: 600; color: var(--tone);
    padding: calc(4px * var(--s)) calc(6px * var(--s)) calc(4px * var(--s)) calc(10px * var(--s)); border-radius: var(--dac-radius-pill);
    background: color-mix(in srgb, var(--tone) 14%, transparent); border: 1px solid color-mix(in srgb, var(--tone) 34%, transparent);
  }
  .bk-meer .icon { font-size: calc(16px * var(--s)); }
  .bk[data-pagina]:active { background: color-mix(in srgb, var(--tone) 12%, transparent); }
  .bk[data-pagina]:active .bk-meer { background: var(--tone); color: #fff; }
  @container (max-width: 250px) { .bk-meer .txt { display: none; } .bk-meer { padding-left: calc(6px * var(--s)); } }
  .bi { flex: 1 1 auto; min-height: 0; overflow: hidden; padding: calc(12px * var(--s)) calc(16px * var(--s)); display: flex; flex-direction: column; gap: calc(10px * var(--s)); }
  /* Een blok van één rasterrij is 98px hoog en heeft een kop: alles erin
     wordt compact, anders staat er een halve tegel. Een blok dat "dicht"
     is, is een blok waar de gewone tegels niet in passen: dezelfde compacte
     tegels, zodat er vier medewerkers in een blok van twee bij twee gaan.
     Gemeld op 10 september 2026: "passen er niet 4 personen op en geen
     4 verlichtingen zoals je ziet." */
  .blok.klein .bk { padding: calc(6px * var(--s)) calc(14px * var(--s)); }
  .blok.klein .bi { padding: calc(6px * var(--s)) calc(12px * var(--s)); gap: calc(6px * var(--s)); }
  /* "Halfdicht" zit ertussen (sinds 0.62.0): dezelfde compacte tegels, maar
     alleen de functie gaat eraf en Aanwezig/Afwezig blijft staan. Met twintig
     medewerkers in een blok van 2×6 sprong het blok meteen naar dicht, en
     stond er bij niemand meer of hij er was -- terwijl de tegels daarna over
     de hoogte werden uitgesmeerd en er ruim plek was. Gemeld op 12 oktober
     2026: "waarom wordt er niet aanwezig of afwezig laten zien?" */
  .blok.dicht .bi, .blok.halfdicht .bi { gap: calc(6px * var(--s)); }
  .blok.dicht .tegels, .blok.dicht .lampen, .blok.halfdicht .tegels, .blok.halfdicht .lampen { gap: calc(6px * var(--s)); }
  .blok.klein .persoon, .blok.klein .lamp, .blok.dicht .persoon, .blok.dicht .lamp,
  .blok.halfdicht .persoon, .blok.halfdicht .lamp { min-height: 0; padding: calc(5px * var(--s)) calc(10px * var(--s)); gap: calc(10px * var(--s)); }
  .blok.klein .avatar, .blok.klein .lamp .chip, .blok.dicht .avatar, .blok.dicht .lamp .chip,
  .blok.halfdicht .avatar, .blok.halfdicht .lamp .chip { width: calc(32px * var(--s)); height: calc(32px * var(--s)); font-size: calc(13px * var(--s)); }
  /* Eén rij hoog: vier lampen (of personen) in twee rijen van twee, dus
     een smalle regel per tegel. Gemeld op 10 september 2026 met een blok
     van 2×1 en "toon 4": "nu passen er maar 2 op." */
  .blok.klein .lampen, .blok.klein .tegels { gap: calc(4px * var(--s)); }
  .blok.klein .lampen .lamp, .blok.klein .tegels .persoon { padding: calc(3px * var(--s)) calc(8px * var(--s)); gap: calc(8px * var(--s)); border-radius: var(--dac-radius-sm); }
  .blok.klein .lampen .lamp .chip, .blok.klein .tegels .avatar { width: calc(22px * var(--s)); height: calc(22px * var(--s)); font-size: calc(14px * var(--s)); border-radius: calc(6px * var(--s)); }
  .blok.klein .tegels .avatar { font-size: calc(10px * var(--s)); }
  .blok.klein .lampen .l-naam, .blok.klein .tegels .p-naam { font-size: calc(13px * var(--s)); }
  .blok.klein .lamp .chip, .blok.dicht .lamp .chip, .blok.halfdicht .lamp .chip { font-size: calc(18px * var(--s)); }
  .blok.klein .p-functie, .blok.klein .p-status, .blok.klein .l-status,
  .blok.dicht .p-functie, .blok.dicht .p-status, .blok.dicht .l-status,
  .blok.halfdicht .p-functie { display: none; }
  .blok.klein .chip { width: calc(34px * var(--s)); height: calc(34px * var(--s)); font-size: calc(18px * var(--s)); }
  .blok.klein.mededeling .m-tekst { font-size: calc(16px * var(--s)); }
  .blok.klein .afspraak, .blok.klein .vj { padding: calc(6px * var(--s)) calc(12px * var(--s)); }
  .blok.klein .bericht { padding: calc(6px * var(--s)) calc(10px * var(--s)); }
  .blok.klein .bericht .foto { display: none; }
  /* Alles links uitgelijnd: het logo hoort linksboven, ook in een hoog blok
     (het stond in het midden omdat het vak de hele breedte kreeg). */
  .blok.welkom .bi { padding: calc(12px * var(--s)) calc(16px * var(--s)); justify-content: center; align-items: flex-start; gap: calc(8px * var(--s)); }
  .leeg { color: var(--dac-ink-3); font-size: calc(16px * var(--s)); padding: calc(10px * var(--s)) 0; }

  /* welkom */
  .welkomtekst { font-size: calc(30px * var(--s)); font-weight: 600; letter-spacing: -0.01em; line-height: 1.15; }
  .blok.welkom .logo { height: calc(52px * var(--s)); max-width: 100%; }
  .blok.welkom .logo:not(.beeld) { width: calc(52px * var(--s)); }
  .blok.welkom .w-tekstvak { display: flex; flex-direction: column; gap: calc(3px * var(--s)); min-width: 0; }
  /* Breed of laag: logo, klok en tekst naast elkaar, met de tekst rechts. */
  @container (min-width: 560px), (max-height: 150px) {
    .blok.welkom .bi { flex-direction: row; align-items: center; gap: calc(28px * var(--s)); }
    .blok.welkom .w-tekstvak { flex: 1 1 auto; }
    .blok.welkom .logo { height: calc(64px * var(--s)); max-width: calc(260px * var(--s)); }
    .blok.welkom .logo:not(.beeld) { width: calc(64px * var(--s)); }
  }

  /* weer */
  .w-nu { display: flex; align-items: center; gap: calc(16px * var(--s)); }
  .w-icoon { font-size: calc(72px * var(--s)); flex: 0 0 auto; color: var(--dac-ink-2); }
  .temp { font-size: calc(42px * var(--s)); font-weight: 300; line-height: 1; font-variant-numeric: tabular-nums; }
  .w-tekst { font-size: calc(15px * var(--s)); color: var(--dac-ink-2); margin-top: calc(4px * var(--s)); line-height: 1.3; }
  /* Een weerblok van één kolom is zo'n 180px breed: icoon en getal passen
     dan niet naast elkaar. Gemeld op 10 september 2026 met een schermafdruk
     waarop de 13° half onder de rand stond: "het weer moet zichtbaar zijn op
     1 kolom." Onder elkaar dus, kleiner, en de uren weg. */
  @container (max-width: 240px) {
    .blok.weer .w-nu { gap: calc(8px * var(--s)); }
    .blok.weer .w-icoon { font-size: calc(44px * var(--s)); }
    .blok.weer .temp { font-size: calc(30px * var(--s)); }
    .blok.weer .w-tekst { font-size: calc(12px * var(--s)); margin-top: calc(2px * var(--s)); }
    .blok.weer .uren { display: none; }
  }
  /* Eén rij hoog: icoon en getal kleiner, en de tekst op één regel erbij.
     Die tekst stond eerst uit; gemeld op 10 september 2026: "nu wordt het
     weer wel laten zien maar de tekst niet." */
  .blok.klein .w-icoon { font-size: calc(38px * var(--s)); }
  .blok.klein .temp { font-size: calc(26px * var(--s)); }
  .blok.klein .w-tekst { font-size: calc(13px * var(--s)); margin-top: calc(1px * var(--s)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .blok.klein .w-nu { gap: calc(12px * var(--s)); }
  .blok.klein .w-nu > div:last-child { min-width: 0; }
  .uren { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: calc(8px * var(--s)); }
  .uur, .dag { display: flex; flex-direction: column; align-items: center; gap: calc(4px * var(--s)); padding: calc(8px * var(--s)) 0; border-radius: var(--dac-radius-sm); background: var(--dac-surface); }
  .uur .u, .dag .u { font-size: calc(13px * var(--s)); color: var(--dac-ink-3); }
  .uur .icon, .dag .icon { font-size: calc(30px * var(--s)); color: var(--dac-ink-2); }
  .uur .t, .dag .t { font-size: calc(16px * var(--s)); font-variant-numeric: tabular-nums; }
  .dag .t2 { font-size: calc(13px * var(--s)); color: var(--dac-ink-3); font-variant-numeric: tabular-nums; }
  .weerpagina { display: flex; flex-direction: column; gap: calc(20px * var(--s)); }
  .weerpagina .w-nu { padding: calc(8px * var(--s)) 0; }
  .weerpagina .w-icoon { font-size: calc(120px * var(--s)); }
  .weerpagina .temp { font-size: calc(64px * var(--s)); }
  .weerpagina .w-tekst { font-size: calc(19px * var(--s)); }
  .weerpagina .uren { grid-template-columns: repeat(8, minmax(0, 1fr)); }
  /* De dagen even breed als de uren erboven, en gecentreerd: zes dagen
     onder acht uren stonden links uitgelijnd met een gat rechts (gemeld op
     10 september 2026 met een schermafdruk). */
  .dagen { display: flex; justify-content: center; gap: calc(8px * var(--s)); }
  .dagen .dag { flex: 0 0 calc((100% - 7 * 8px * var(--s)) / 8); box-sizing: border-box; }

  /* De chip van een lamp. */
  .chip {
    width: calc(46px * var(--s)); height: calc(46px * var(--s)); flex: 0 0 auto; font-size: calc(24px * var(--s));
    border-radius: var(--dac-radius-sm); display: grid; place-items: center; color: var(--tone);
    background: color-mix(in srgb, var(--tone) 14%, transparent);
    border: 1px solid color-mix(in srgb, var(--tone) 32%, transparent);
  }

  /* mededelingen: een baan die per mededeling een scherm breed is, met
     scroll-snap zodat een veeg op de iPad op de volgende landt. Geen accent
     op het vlak en geen icoon: "gewoon de kleuren van de andere kaarten",
     10 september 2026. */
  .blok.mededeling .bi { padding: 0; gap: 0; }
  .blok.mededeling .leeg { padding: calc(12px * var(--s)) calc(16px * var(--s)); }
  .m-baan {
    display: flex; flex: 1 1 auto; min-height: 0; overflow-x: auto; overflow-y: hidden;
    scroll-snap-type: x mandatory; scrollbar-width: none; -webkit-overflow-scrolling: touch;
    overscroll-behavior-x: contain; touch-action: pan-x;
  }
  .m-baan::-webkit-scrollbar { display: none; }
  /* Met een muis kun je een scrollvak niet vegen; op de pc sleept een
     pointer de baan zelf (zie sleepMededeling_), zonder snap tijdens het
     slepen, anders springt hij terug. Gemeld op 10 september 2026: "ik kan
     niet swipen op mededelingen." */
  .m-baan.sleept { scroll-snap-type: none; cursor: grabbing; scroll-behavior: auto; }
  @media (hover: hover) { .m-baan { cursor: grab; } }
  .m-slide {
    flex: 0 0 100%; width: 100%; scroll-snap-align: start; scroll-snap-stop: always;
    display: flex; align-items: center; min-width: 0; box-sizing: border-box;
    padding: calc(12px * var(--s)) calc(18px * var(--s));
  }
  .m-tekst { font-size: calc(18px * var(--s)); line-height: 1.35; white-space: pre-wrap; overflow: hidden; overflow-wrap: anywhere; max-height: 100%; }
  .m-stippen { display: flex; gap: calc(2px * var(--s)); justify-content: center; padding: 0 0 calc(4px * var(--s)); flex: 0 0 auto; }
  /* Elke stip is ook een knop: tikken springt naar die mededeling. Het
     raakvlak is groter dan de stip zelf. */
  .m-stippen span { width: calc(6px * var(--s)); height: calc(6px * var(--s)); border-radius: 50%; background: var(--dac-border-hi); background-clip: content-box; padding: calc(4px * var(--s)); box-sizing: content-box; cursor: pointer; }
  .m-stippen span.nu { background-color: var(--tone); }
  .blok.klein .m-stippen { display: none; }
  .blok.klein .m-slide { padding: calc(6px * var(--s)) calc(14px * var(--s)); }

  /* de pagina Mededelingen */
  .m-pagina { display: flex; flex-direction: column; gap: calc(14px * var(--s)); }
  .m-lijst { display: grid; grid-template-columns: repeat(auto-fill, minmax(calc(340px * var(--s)), 1fr)); gap: calc(12px * var(--s)); align-content: start; }
  .m-item { padding: calc(16px * var(--s)) calc(20px * var(--s)); background: var(--dac-surface); border: 1px solid var(--dac-border); border-radius: var(--dac-radius); display: flex; flex-direction: column; gap: calc(6px * var(--s)); min-width: 0; }
  .m-item .m-p { font-size: calc(12px * var(--s)); font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--tone); }
  .m-item .m-t { font-size: calc(19px * var(--s)); line-height: 1.4; white-space: pre-wrap; overflow-wrap: anywhere; }
  .m-kop { padding-top: calc(6px * var(--s)); }

  /* openingstijden */
  .ot { display: grid; grid-template-columns: minmax(0, 1fr); gap: calc(5px * var(--s)) calc(24px * var(--s)); font-size: calc(15px * var(--s)); }
  .ot.twee { grid-template-columns: repeat(2, minmax(0, 1fr)); font-size: calc(13px * var(--s)); column-gap: calc(16px * var(--s)); }
  /* NIET "laag" noemen: dat is de klasse van de lagen (detail, nacht) en die
     staan op display: none. Gemeten op 10 september 2026: een leeg blok. */
  .ot.compact { font-size: calc(13px * var(--s)); row-gap: calc(3px * var(--s)); }
  .ot div { display: flex; justify-content: space-between; gap: calc(12px * var(--s)); }
  .ot span:first-child { color: var(--dac-ink-2); }
  .ot .vandaag span:first-child { color: var(--tone); font-weight: 600; }
  .ot .vandaag span:last-child { font-weight: 600; }
  .ot .dicht span:last-child { color: var(--dac-ink-3); }
  .ot .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .ot-nu { font-size: calc(15px * var(--s)); color: var(--dac-ink-2); }

  /* DE LIJSTEN IN EEN BLOK VULLEN HET BLOK. Elke lijst is een raster; pasBij_
     zet er inline grid-template-rows op (repeat(n, 1fr)) zodat de rijen die
     erin passen even hoog worden en samen precies de hoogte vullen. Zonder
     die inline regel (op een pagina, of vóór het meten) staan de rijen op
     hun eigen maat, bovenaan. Gemeld op 10 september 2026: "maak dan alles
     dezelfde grootte en passend." */
  .bi > .tegels, .bi > .n-lijst, .bi > .lampen, .bi > .afspraken, .bi > .vj-lijst { flex: 1 1 auto; min-height: 0; }

  /* aanwezig */
  .tegels { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(10px * var(--s)); align-content: start; }
  .tegels.kol-1 { grid-template-columns: minmax(0, 1fr); }
  .tegels.kol-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .persoon {
    display: flex; align-items: center; gap: calc(12px * var(--s));
    padding: calc(10px * var(--s)) calc(12px * var(--s)); cursor: pointer;
    background: var(--dac-surface); border: 1px solid var(--dac-border);
    border-radius: var(--dac-radius); box-shadow: var(--dac-shadow); min-height: calc(64px * var(--s));
    text-align: left; font: inherit; color: inherit; min-width: 0;
  }
  .p-inhoud .persoon { padding: calc(14px * var(--s)) calc(16px * var(--s)); min-height: calc(84px * var(--s)); gap: calc(16px * var(--s)); }
  .persoon:active { background: var(--dac-surface-hi); }
  .avatar {
    width: calc(46px * var(--s)); height: calc(46px * var(--s)); flex: 0 0 auto; overflow: hidden;
    border-radius: var(--dac-radius-sm); display: grid; place-items: center;
    font-size: calc(16px * var(--s)); font-weight: 700;
    color: var(--dac-ink-3); background: var(--dac-surface); border: 1px solid var(--dac-border);
  }
  .p-inhoud .avatar { width: calc(60px * var(--s)); height: calc(60px * var(--s)); font-size: calc(20px * var(--s)); }
  .rond .avatar { border-radius: 50%; }
  .avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .persoon.aan .avatar { color: var(--tone); background: color-mix(in srgb, var(--tone) 14%, transparent); border-color: color-mix(in srgb, var(--tone) 40%, transparent); }
  .persoon:not(.aan) .avatar img { opacity: 0.45; filter: grayscale(1); }
  .p-tekst { min-width: 0; display: flex; flex-direction: column; gap: calc(1px * var(--s)); }
  .p-naam { font-size: calc(16px * var(--s)); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .p-inhoud .p-naam { font-size: calc(19px * var(--s)); }
  .p-functie { font-size: calc(13px * var(--s)); color: var(--dac-ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .p-status { font-size: calc(12px * var(--s)); font-weight: 600; color: var(--dac-ink-3); }
  .persoon.aan .p-status { color: var(--tone); }
  .kolommen { display: flex; gap: calc(20px * var(--s)); align-items: flex-start; }
  .kolom { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: calc(10px * var(--s)); }
  .kolom .eyebrow { padding: 0 calc(4px * var(--s)); }
  /* Twee groepen naast elkaar: binnen elke groep twee tegels naast elkaar,
     anders is een tegel van 780px breed voor één naam. Drie of meer groepen:
     één tegel per rij. */
  .kolom .tegels { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .kolommen.drie .kolom .tegels { grid-template-columns: minmax(0, 1fr); }

  /* De tegels zijn een <div role="button"> en geen <button>: Chrome maakt van
     een <button> geen echte flexcontainer (de inhoud wordt gecentreerd en
     krijgt geen hoogte), en dan schoof de samenvatting over de titel heen.
     Gemeten op 9 september 2026 met de NOS-feed. */
  .persoon, .bericht, .lamp { -webkit-appearance: none; appearance: none; }
  .persoon:focus-visible, .bericht:focus-visible, .lamp:focus-visible, .bk:focus-visible, .terug:focus-visible { outline: 2px solid var(--tone); outline-offset: 2px; }

  /* nieuws */
  .n-lijst { display: grid; grid-template-columns: minmax(0, 1fr); gap: calc(8px * var(--s)); align-content: start; }
  .nieuws-raster { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(14px * var(--s)); align-content: start; }
  .bericht {
    display: flex; align-items: stretch; gap: calc(12px * var(--s)); padding: calc(10px * var(--s)) calc(12px * var(--s)); cursor: pointer;
    background: var(--dac-surface); border: 1px solid var(--dac-border); border-radius: var(--dac-radius);
    box-shadow: var(--dac-shadow); text-align: left; font: inherit; color: inherit; min-width: 0; box-sizing: border-box;
  }
  .nieuws-raster .bericht { padding: calc(16px * var(--s)) calc(18px * var(--s)); gap: calc(16px * var(--s)); min-height: calc(110px * var(--s)); }
  .bericht:active { background: var(--dac-surface-hi); }
  .bericht.eigen { border-color: color-mix(in srgb, var(--tone) 40%, transparent); }
  /* De foto groeit mee met de rij: in een blok dat de rijen uitsmeert wordt
     hij hoger, en de tekst blijft in het midden staan. */
  .bericht .foto { width: calc(84px * var(--s)); min-height: calc(60px * var(--s)); flex: 0 0 auto; border-radius: var(--dac-radius-sm); overflow: hidden; background: var(--dac-surface); }
  .nieuws-raster .bericht .foto { width: calc(120px * var(--s)); min-height: calc(84px * var(--s)); }
  .bericht .foto:empty { display: none; }
  .bericht .foto img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .b-tekst { min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: calc(3px * var(--s)); flex: 1 1 auto; }
  .b-bron { font-size: calc(11px * var(--s)); font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dac-ink-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bericht.eigen .b-bron { color: var(--tone); }
  /* De titel mag drie regels: twee sneden een NOS-kop halverwege af
     (gemeld op 10 september 2026 met een schermafdruk). */
  .b-titel { font-size: calc(15px * var(--s)); font-weight: 600; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
  .nieuws-raster .b-titel { font-size: calc(18px * var(--s)); }
  .b-samenvatting { font-size: calc(14px * var(--s)); color: var(--dac-ink-2); line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

  /* verlichting en agenda */
  .lampen { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(10px * var(--s)); align-content: start; }
  .lampen.kol-1 { grid-template-columns: minmax(0, 1fr); }
  .lampen.kol-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .lamp {
    display: flex; align-items: center; gap: calc(12px * var(--s)); padding: calc(10px * var(--s)) calc(12px * var(--s)); cursor: pointer;
    background: var(--dac-surface); border: 1px solid var(--dac-border); border-radius: var(--dac-radius);
    box-shadow: var(--dac-shadow); text-align: left; font: inherit; color: inherit; min-height: calc(64px * var(--s)); min-width: 0;
  }
  .p-inhoud .lamp { padding: calc(16px * var(--s)) calc(18px * var(--s)); min-height: calc(92px * var(--s)); gap: calc(16px * var(--s)); }
  .lamp:active { background: var(--dac-surface-hi); }
  .lamp .chip { --tone: var(--dac-ink-3); width: calc(46px * var(--s)); height: calc(46px * var(--s)); font-size: calc(24px * var(--s)); background: var(--dac-surface); border-color: var(--dac-border); color: var(--dac-ink-3); }
  .p-inhoud .lamp .chip { width: calc(60px * var(--s)); height: calc(60px * var(--s)); font-size: calc(30px * var(--s)); }
  .lamp.aan .chip { --tone: var(--lampkleur, var(--dac-lit)); color: var(--tone); background: color-mix(in srgb, var(--tone) 14%, transparent); border-color: color-mix(in srgb, var(--tone) 32%, transparent); }
  .lamp.dood { opacity: 0.5; }
  .l-tekst { min-width: 0; }
  .l-naam { font-size: calc(16px * var(--s)); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .p-inhoud .l-naam { font-size: calc(19px * var(--s)); }
  .l-status { font-size: calc(13px * var(--s)); color: var(--dac-ink-2); margin-top: calc(2px * var(--s)); }

  /* klimaat (13 oktober 2026). Alleen het icoon draagt wat de airco doet:
     verwarmen in de kleur van de zon, koelen, drogen en ventileren blauw,
     auto in het accent van de klant. Het getal blijft neutrale inkt. */
  .airco, .k-paneel { --k: var(--dac-ink-3); }
  [data-soort="warm"] { --k: var(--dac-solar); }
  [data-soort="koud"], [data-soort="droog"], [data-soort="lucht"] { --k: var(--dac-grid-in); }
  [data-soort="auto"] { --k: var(--tone); }
  .aircos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(10px * var(--s)); align-content: start; }
  .aircos.kol-1 { grid-template-columns: minmax(0, 1fr); }
  .aircos.kol-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .airco {
    display: flex; align-items: center; gap: calc(12px * var(--s)); padding: calc(10px * var(--s)) calc(14px * var(--s)) calc(10px * var(--s)) calc(12px * var(--s));
    cursor: pointer; background: var(--dac-surface); border: 1px solid var(--dac-border); border-radius: var(--dac-radius);
    box-shadow: var(--dac-shadow); min-height: calc(64px * var(--s)); min-width: 0; -webkit-appearance: none; appearance: none;
  }
  .airco:active { background: var(--dac-surface-hi); }
  .airco:focus-visible, .k-paneel button:focus-visible { outline: 2px solid var(--tone); outline-offset: 2px; }
  .airco .chip, .k-paneel .chip {
    --tone: var(--k); width: calc(46px * var(--s)); height: calc(46px * var(--s)); font-size: calc(24px * var(--s));
  }
  .airco[data-soort="uit"] .chip, .airco[data-soort="dood"] .chip, .airco[data-soort="stil"] .chip,
  .k-paneel[data-soort="uit"] .chip, .k-paneel[data-soort="dood"] .chip, .k-paneel[data-soort="stil"] .chip {
    background: var(--dac-surface); border-color: var(--dac-border); color: var(--dac-ink-3);
  }
  .airco[data-soort="dood"], .k-paneel[data-soort="dood"] { opacity: 0.5; }
  .k-tekst { min-width: 0; flex: 1 1 auto; }
  .k-naam { font-size: calc(16px * var(--s)); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .k-status { font-size: calc(13px * var(--s)); color: var(--dac-ink-2); margin-top: calc(2px * var(--s)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .airco .k-nu { flex: 0 0 auto; font-size: calc(26px * var(--s)); font-weight: 300; line-height: 1; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
  .bi > .aircos, .bi > .rlijst { flex: 1 1 auto; min-height: 0; }
  .blok.dicht .aircos, .blok.halfdicht .aircos, .blok.klein .aircos { gap: calc(6px * var(--s)); }
  .blok.klein .airco, .blok.dicht .airco, .blok.halfdicht .airco { min-height: 0; padding: calc(5px * var(--s)) calc(12px * var(--s)) calc(5px * var(--s)) calc(10px * var(--s)); gap: calc(10px * var(--s)); }
  .blok.klein .airco .chip, .blok.dicht .airco .chip, .blok.halfdicht .airco .chip { width: calc(32px * var(--s)); height: calc(32px * var(--s)); font-size: calc(18px * var(--s)); }
  .blok.klein .airco .k-nu, .blok.dicht .airco .k-nu { font-size: calc(20px * var(--s)); }
  .blok.klein .k-status, .blok.dicht .k-status { display: none; }

  /* de pagina Klimaat: per airco een paneel */
  .k-raster { display: grid; grid-template-columns: repeat(auto-fill, minmax(calc(440px * var(--s)), 1fr)); gap: calc(14px * var(--s)); align-content: start; }
  .k-paneel {
    display: flex; flex-direction: column; gap: calc(16px * var(--s)); padding: calc(18px * var(--s)) calc(20px * var(--s));
    background: var(--dac-surface); border: 1px solid var(--dac-border); border-radius: var(--dac-radius); box-shadow: var(--dac-shadow); min-width: 0;
  }
  .k-kop { display: flex; align-items: center; gap: calc(14px * var(--s)); min-width: 0; }
  .k-paneel .chip { width: calc(56px * var(--s)); height: calc(56px * var(--s)); font-size: calc(28px * var(--s)); }
  .k-paneel .k-naam { font-size: calc(20px * var(--s)); }
  .k-paneel .k-status { font-size: calc(15px * var(--s)); }
  .k-paneel button {
    font: inherit; color: inherit; cursor: pointer; -webkit-appearance: none; appearance: none;
    background: var(--dac-surface); border: 1px solid var(--dac-border-hi);
  }
  .k-paneel button:active { background: var(--dac-surface-hi); }
  .k-paneel button:disabled { opacity: 0.35; cursor: default; }
  .k-aan {
    flex: 0 0 auto; display: flex; align-items: center; gap: calc(8px * var(--s)); height: calc(48px * var(--s));
    padding: 0 calc(18px * var(--s)) 0 calc(14px * var(--s)); border-radius: var(--dac-radius-pill);
    font-size: calc(16px * var(--s)) !important; font-weight: 600 !important;
  }
  .k-aan .icon { font-size: calc(20px * var(--s)); }
  .k-paneel .k-aan[aria-pressed="true"] {
    color: var(--tone); background: color-mix(in srgb, var(--tone) 14%, transparent); border-color: color-mix(in srgb, var(--tone) 40%, transparent);
  }
  .k-midden { display: flex; align-items: stretch; gap: calc(12px * var(--s)); }
  .k-meting { display: flex; flex-direction: column; justify-content: center; gap: calc(4px * var(--s)); flex: 0 0 auto; min-width: calc(110px * var(--s)); }
  .k-getal { font-size: calc(44px * var(--s)); font-weight: 300; line-height: 1; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
  .k-lbl { font-size: calc(13px * var(--s)); color: var(--dac-ink-3); }
  .k-stellen { display: flex; gap: calc(10px * var(--s)); flex: 1 1 auto; min-width: 0; }
  .k-stel {
    display: flex; align-items: center; justify-content: space-between; gap: calc(6px * var(--s)); flex: 1 1 0; min-width: 0;
    padding: calc(6px * var(--s)); border-radius: var(--dac-radius); background: rgba(var(--dac-tint), 0.05); border: 1px solid var(--dac-border);
  }
  .k-stel button { width: calc(56px * var(--s)); height: calc(56px * var(--s)); flex: 0 0 auto; border-radius: 50%; display: grid; place-items: center; }
  .k-stel button .icon { font-size: calc(24px * var(--s)); }
  .k-doel { display: flex; flex-direction: column; align-items: center; gap: calc(4px * var(--s)); min-width: 0; flex: 1 1 auto; }
  .k-doel .k-getal { font-size: calc(34px * var(--s)); font-weight: 400; }
  .k-stel.rust .k-doel { opacity: 0.45; }
  .k-doel.wacht .k-getal { color: var(--tone); }
  .k-standen { display: flex; flex-wrap: wrap; gap: calc(8px * var(--s)); }
  .k-seg {
    flex: 1 1 auto; display: flex; align-items: center; justify-content: center; gap: calc(7px * var(--s));
    min-height: calc(48px * var(--s)); padding: 0 calc(14px * var(--s)); border-radius: var(--dac-radius-pill);
    font-size: calc(15px * var(--s)) !important; font-weight: 500; color: var(--dac-ink-2) !important; white-space: nowrap;
  }
  .k-seg .icon { font-size: calc(19px * var(--s)); }
  .k-paneel .k-seg[aria-pressed="true"] {
    color: var(--k) !important; background: color-mix(in srgb, var(--k) 14%, transparent); border-color: color-mix(in srgb, var(--k) 42%, transparent);
  }
  /* De standen in één rij van gelijke vakken, het icoon boven het woord. Als
     pillen naast elkaar liep de vijfde (Ventileren) op een eigen regel over
     de hele breedte (gemeten op 13 oktober 2026). */
  .k-standen.modi { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: calc(8px * var(--s)); }
  .k-standen.modi .k-seg {
    flex-direction: column; gap: calc(4px * var(--s)); min-height: calc(64px * var(--s)); padding: calc(6px * var(--s)) calc(4px * var(--s));
    border-radius: var(--dac-radius-sm); font-size: calc(13px * var(--s)) !important; min-width: 0;
  }
  .k-standen.modi .k-seg span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
  .k-standen.modi .k-seg .icon { font-size: calc(22px * var(--s)); }
  /* Twee stelknoppen (een bereik, Van en Tot) naast elkaar: kleiner, anders
     liep het getal onder de knoppen door. */
  .k-stellen.twee .k-stel { padding: calc(4px * var(--s)); gap: calc(2px * var(--s)); }
  .k-stellen.twee .k-stel button { width: calc(42px * var(--s)); height: calc(42px * var(--s)); }
  .k-stellen.twee .k-stel button .icon { font-size: calc(20px * var(--s)); }
  .k-stellen.twee .k-doel .k-getal { font-size: calc(26px * var(--s)); }
  .k-rij { display: flex; align-items: center; gap: calc(12px * var(--s)); }
  .k-rij .k-lbl { flex: 0 0 auto; min-width: calc(80px * var(--s)); font-size: calc(14px * var(--s)); }
  .k-rij .k-standen { flex: 1 1 auto; }
  .k-rij .k-seg { min-height: calc(42px * var(--s)); padding: 0 calc(10px * var(--s)); }
  .k-feit { font-size: calc(15px * var(--s)); color: var(--dac-ink-2); }

  .afspraken { display: grid; grid-template-columns: minmax(0, 1fr); gap: calc(8px * var(--s)); align-content: start; }
  .afspraak { display: flex; box-sizing: border-box; align-items: center; gap: calc(14px * var(--s)); padding: calc(10px * var(--s)) calc(14px * var(--s)); background: var(--dac-surface); border: 1px solid var(--dac-border); border-radius: var(--dac-radius); min-width: 0; }
  .p-inhoud .afspraak { padding: calc(14px * var(--s)) calc(20px * var(--s)); }
  .a-tijd { font-size: calc(16px * var(--s)); font-variant-numeric: tabular-nums; color: var(--tone); font-weight: 600; flex: 0 0 auto; }
  .p-inhoud .a-tijd { font-size: calc(20px * var(--s)); min-width: calc(120px * var(--s)); }
  .a-tekst { font-size: calc(16px * var(--s)); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .p-inhoud .a-tekst { font-size: calc(19px * var(--s)); white-space: normal; }
  .a-kalender { font-size: calc(13px * var(--s)); color: var(--dac-ink-3); margin-left: auto; flex: 0 0 auto; }

  /* verjaardagen */
  .vj-lijst { display: grid; grid-template-columns: minmax(0, 1fr); gap: calc(8px * var(--s)); align-content: start; }
  .vj-raster { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: calc(12px * var(--s)); align-content: start; }
  .vj { display: flex; align-items: center; gap: calc(14px * var(--s)); padding: calc(10px * var(--s)) calc(14px * var(--s)); background: var(--dac-surface); border: 1px solid var(--dac-border); border-radius: var(--dac-radius); min-width: 0; }
  .vj-raster .vj { padding: calc(14px * var(--s)) calc(18px * var(--s)); }
  .vj-ico { width: calc(40px * var(--s)); height: calc(40px * var(--s)); flex: 0 0 auto; border-radius: var(--dac-radius-sm); display: grid; place-items: center; font-size: calc(22px * var(--s)); color: var(--dac-ink-3); background: var(--dac-surface); border: 1px solid var(--dac-border); }
  .vj.vandaag .vj-ico { color: var(--tone); background: color-mix(in srgb, var(--tone) 14%, transparent); border-color: color-mix(in srgb, var(--tone) 40%, transparent); }
  .vj-tekst { min-width: 0; display: flex; flex-direction: column; gap: calc(1px * var(--s)); flex: 1 1 auto; }
  .vj-naam { font-size: calc(16px * var(--s)); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .vj-sub { font-size: calc(13px * var(--s)); color: var(--dac-ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .vj.vandaag .vj-sub { color: var(--tone); font-weight: 600; }
  .vj-wanneer { font-size: calc(14px * var(--s)); color: var(--dac-ink-3); flex: 0 0 auto; font-variant-numeric: tabular-nums; }
  .vj.vandaag .vj-wanneer { color: var(--tone); font-weight: 600; }
  .blok.klein .vj-ico { width: calc(30px * var(--s)); height: calc(30px * var(--s)); font-size: calc(17px * var(--s)); }
  .blok.klein .vj-sub { display: none; }
  /* Eén kolom breed: geen plek voor icoon, naam én datum naast elkaar; de
     naam bleef leeg (gemeten op 10 september 2026 in een blok van 141 px).
     Dan de datum onder de naam en het icoon weg. */
  @container (max-width: 240px) {
    .blok.verjaardagen .vj { flex-direction: column; align-items: flex-start; gap: calc(2px * var(--s)); }
    .blok.verjaardagen .vj-ico { display: none; }
    .blok.verjaardagen .vj-tekst { width: 100%; }
    .blok.verjaardagen .vj-wanneer { font-size: calc(12px * var(--s)); }
  }

  /* energie: het getal in neutrale inkt, de lijn in het accent. De grafiek
     is een SVG die met het vak meerekt (preserveAspectRatio none); de lijn
     houdt zijn dikte door vector-effect. De opschriften staan in HTML naast
     en onder het vak, zodat ze niet mee vervormen. */
  .blok.energie .bi { gap: calc(8px * var(--s)); }
  /* Alleen het getal, in het midden; "nu · afgelopen 24 uur" is weg
     (10 september 2026). */
  .e-nu { display: flex; align-items: center; justify-content: center; flex: 0 0 auto; min-width: 0; }
  .e-waarde { font-size: calc(36px * var(--s)); font-weight: 300; line-height: 1; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .e-sub { font-size: calc(13px * var(--s)); color: var(--dac-ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .e-grafiek { position: relative; flex: 1 1 auto; min-height: calc(36px * var(--s)); }
  .e-grafiek svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; overflow: visible; }
  .e-grafiek .e-vlak { fill: var(--tone); fill-opacity: 0.16; stroke: none; }
  .e-grafiek .e-lijn { fill: none; stroke: var(--tone); stroke-width: 2px; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; }
  .e-grafiek .e-nul { stroke: var(--dac-border-hi); stroke-width: 1px; vector-effect: non-scaling-stroke; }
  .e-grafiek .e-piek { position: absolute; left: 0; top: 0; font-size: calc(11px * var(--s)); color: var(--dac-ink-3); font-variant-numeric: tabular-nums; pointer-events: none; }
  .e-grafiek .e-stip { position: absolute; left: 100%; width: calc(8px * var(--s)); height: calc(8px * var(--s)); border-radius: 50%; background: var(--tone); border: 2px solid var(--dac-bg-raise); transform: translate(-50%, -50%); box-sizing: content-box; }
  .e-as { display: flex; justify-content: space-between; flex: 0 0 auto; font-size: calc(11px * var(--s)); color: var(--dac-ink-3); font-variant-numeric: tabular-nums; }
  .e-leeg { font-size: calc(14px * var(--s)); color: var(--dac-ink-3); }
  /* Eén rij hoog: getal links, grafiek rechts. */
  .blok.klein.energie .bi { flex-direction: row; align-items: stretch; gap: calc(14px * var(--s)); }
  .blok.klein .e-nu { flex: 0 0 auto; padding: 0 calc(6px * var(--s)); }
  .blok.klein .e-waarde { font-size: calc(26px * var(--s)); }
  .blok.klein .e-as, .blok.klein .e-piek { display: none; }
  .blok.klein .e-grafiek { min-height: 0; }
  @container (max-width: 240px) { .blok.energie .e-as span:nth-child(2) { display: none; } }
  /* De pagina: de samenvatting als tegels, daaronder de grote grafiek. */
  .e-pagina { display: flex; flex-direction: column; gap: calc(20px * var(--s)); height: 100%; min-height: 0; }
  .e-tegels { display: grid; grid-template-columns: repeat(auto-fit, minmax(calc(150px * var(--s)), 1fr)); gap: calc(12px * var(--s)); flex: 0 0 auto; }
  .e-tegel { padding: calc(14px * var(--s)) calc(18px * var(--s)); background: var(--dac-surface); border: 1px solid var(--dac-border); border-radius: var(--dac-radius); display: flex; flex-direction: column; gap: calc(4px * var(--s)); min-width: 0; }
  .e-tegel .e-l { font-size: calc(12px * var(--s)); font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--dac-ink-3); }
  .e-tegel .e-w { font-size: calc(30px * var(--s)); font-weight: 300; line-height: 1.1; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .e-pagina .e-vak { flex: 1 1 auto; min-height: calc(200px * var(--s)); display: flex; flex-direction: column; gap: calc(8px * var(--s)); padding: calc(18px * var(--s)); background: var(--dac-surface); border: 1px solid var(--dac-border); border-radius: var(--dac-radius); }
  .e-pagina .e-grafiek { min-height: calc(160px * var(--s)); }
  /* ---- de afvalkalender ----
     De KLEUR is hier de bak, en dat is de enige plek op dit scherm waar kleur
     iets anders doet dan het accent dragen -- precies zoals op de afvalkaart:
     grijs naast groen naast oranje is de enige manier om te zien welke er
     woensdag aan straat moet. */
  .af { display: flex; flex-direction: column; gap: calc(8px * var(--s)); height: 100%; min-height: 0; container-type: inline-size; }
  .af-eerst {
    display: flex; align-items: center; gap: calc(12px * var(--s)); flex: 0 0 auto;
    padding: calc(10px * var(--s)) calc(14px * var(--s));
    border-radius: var(--dac-radius);
    background: color-mix(in srgb, var(--bak) 12%, transparent);
    border: 1px solid color-mix(in srgb, var(--bak) 34%, transparent);
  }
  .af-eerst .af-icos { display: flex; gap: calc(6px * var(--s)); flex: 0 0 auto; }
  .af-eerst .af-ico {
    width: calc(38px * var(--s)); height: calc(38px * var(--s)); flex: 0 0 auto;
    display: grid; place-items: center; border-radius: var(--dac-radius-sm);
    color: var(--bak); background: color-mix(in srgb, var(--bak) 18%, transparent);
  }
  .af-eerst .af-ico svg { width: calc(21px * var(--s)); height: calc(21px * var(--s)); }
  /* Naam boven, datum eronder, elk op een eigen regel. Als losse woorden op één regel brak een smal blok
     midden in de datum af: "Restafval 27" met "nov" eronder (gemeld op 27 november 2026). */
  .af-eerst .af-t { min-width: 0; flex: 1 1 auto; display: flex; flex-direction: column; }
  /* Een naam van één woord ("Restafval") kan niet afbreken. Past hij niet, dan liep hij onder het getal rechts door
     (gemeld op 2 december 2026: de 9 van "9 dagen" stond op de l). Nu krijgt hij een beletselteken, en niet midden in
     het woord een regel erbij: dat is op 27 november al geprobeerd en afgewezen. */
  .af-eerst .af-n { font-size: calc(19px * var(--s)); font-weight: 600; letter-spacing: -.02em; overflow: hidden; text-overflow: ellipsis; }
  .af-eerst .af-t .af-w { font-size: calc(13px * var(--s)); color: var(--dac-ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .af-eerst .af-d .af-w { font-size: calc(13px * var(--s)); font-weight: 400; color: var(--dac-ink-2); }
  /* Het getal met "dagen" eronder, zodat de naam ernaast de breedte van "dagen" erbij krijgt. */
  .af-eerst .af-d {
    font-size: calc(19px * var(--s)); font-weight: 600; font-variant-numeric: tabular-nums; flex: 0 0 auto;
    display: flex; flex-direction: column; align-items: center; line-height: 1.15;
  }
  /* Een smal vlak (een blok van 2x1 op een iPad): een kleiner icoon en minder ruimte, zodat "Restafval" heel blijft. */
  @container (max-width: 239px) {
    .af-eerst { gap: calc(8px * var(--s)); padding-left: calc(10px * var(--s)); padding-right: calc(10px * var(--s)); }
    .af-eerst .af-ico { width: calc(30px * var(--s)); height: calc(30px * var(--s)); }
    .af-eerst .af-ico svg { width: calc(18px * var(--s)); height: calc(18px * var(--s)); }
  }

  .af-lijst { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; }
  .af-rij {
    display: grid; grid-template-columns: calc(11px * var(--s)) 1fr auto;
    gap: calc(12px * var(--s)); align-items: center;
    padding: calc(6px * var(--s)) calc(2px * var(--s)); font-size: calc(15px * var(--s));
  }
  .af-rij + .af-rij { border-top: 1px solid var(--dac-border); }
  .af-rij i { width: calc(11px * var(--s)); height: calc(11px * var(--s)); border-radius: calc(3px * var(--s)); background: var(--bak); }
  .af-rij .af-n { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .af-rij .af-w { color: var(--dac-ink-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .af-rij[data-stil="true"] { opacity: .45; }

  /* De pagina: dezelfde rijen, groter, met de datum voluit. */
  .af-pagina { display: flex; flex-direction: column; gap: calc(14px * var(--s)); }
  .af-pagina .af-rij { font-size: calc(19px * var(--s)); padding: calc(11px * var(--s)) calc(2px * var(--s)); }
  .af-pagina .af-eerst { padding: calc(16px * var(--s)) calc(18px * var(--s)); }
  .af-pagina .af-eerst .af-n { font-size: calc(26px * var(--s)); }
  .af-pagina .af-uitleg { font-size: calc(13px * var(--s)); color: var(--dac-ink-3); }

  /* De hele kalender (0.137.0): per maand een vak, zoveel naast elkaar als er passen. */
  .af-kal-kop { font-size: calc(12px * var(--s)); font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--dac-ink-3); margin-top: calc(6px * var(--s)); }
  .af-kal { display: grid; grid-template-columns: repeat(auto-fill, minmax(calc(230px * var(--s)), 1fr)); gap: calc(12px * var(--s)); align-items: start; }
  .af-maand {
    display: flex; flex-direction: column; min-width: 0;
    padding: calc(12px * var(--s)) calc(16px * var(--s));
    background: var(--dac-surface); border: 1px solid var(--dac-border); border-radius: var(--dac-radius);
  }
  .af-maand-n { font-size: calc(16px * var(--s)); font-weight: 600; padding-bottom: calc(6px * var(--s)); }
  .af-kd {
    display: grid; grid-template-columns: calc(56px * var(--s)) minmax(0, 1fr);
    gap: calc(10px * var(--s)); align-items: baseline;
    padding: calc(6px * var(--s)) 0; font-size: calc(15px * var(--s));
  }
  .af-kd + .af-kd { border-top: 1px solid var(--dac-border); }
  .af-kd-d { color: var(--dac-ink-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .af-kd[data-eerst="true"] .af-kd-d { color: var(--tone); font-weight: 600; }
  .af-kd-s { display: flex; flex-wrap: wrap; gap: calc(4px * var(--s)) calc(12px * var(--s)); min-width: 0; }
  .af-kd-b { display: inline-flex; align-items: center; gap: calc(6px * var(--s)); min-width: 0; }
  .af-kd-b i { width: calc(10px * var(--s)); height: calc(10px * var(--s)); border-radius: calc(3px * var(--s)); background: var(--bak); flex: 0 0 auto; }

  /* ---- de energiepagina uit het energiedashboard van Home Assistant ----
     Gevraagd op 17 september 2026: een heel overzicht van de historie, uit de
     ingestelde waarden van het energiedashboard. Wat hieronder staat is dus
     niet de vorm van een sensor maar die van een dashboard: een periodekiezer,
     staven per tijdvak, en de bronnen met hun totaal. */
  .ed { display: flex; flex-direction: column; gap: calc(16px * var(--s)); height: 100%; min-height: 0; }
  .ed-balk { display: flex; align-items: center; gap: calc(10px * var(--s)); flex: 0 0 auto; flex-wrap: wrap; }
  .ed-per { display: flex; gap: calc(4px * var(--s)); padding: calc(4px * var(--s)); background: rgba(var(--dac-tint), .05); border: 1px solid var(--dac-border); border-radius: var(--dac-radius-pill); }
  .ed-per button {
    padding: calc(7px * var(--s)) calc(16px * var(--s)); cursor: pointer; border: 0; background: none;
    border-radius: var(--dac-radius-pill); font: inherit; font-size: calc(14px * var(--s));
    font-weight: 500; color: var(--dac-ink-3); white-space: nowrap;
  }
  .ed-per button[aria-pressed="true"] { color: var(--tone); background: color-mix(in srgb, var(--tone) 16%, transparent); }
  .ed-stap { display: flex; align-items: center; gap: calc(6px * var(--s)); margin-left: auto; }
  .ed-stap button {
    width: calc(36px * var(--s)); height: calc(36px * var(--s)); display: grid; place-items: center;
    cursor: pointer; padding: 0; color: var(--dac-ink-2); background: var(--dac-surface);
    border: 1px solid var(--dac-border); border-radius: var(--dac-radius-sm);
  }
  .ed-stap button[disabled] { opacity: .35; cursor: default; }
  .ed-stap button svg { width: calc(17px * var(--s)); height: calc(17px * var(--s)); }
  .ed-stap .ed-wanneer { font-size: calc(16px * var(--s)); font-weight: 600; min-width: calc(150px * var(--s)); text-align: center; }

  .ed-tegels { display: grid; gap: calc(10px * var(--s)); grid-template-columns: repeat(auto-fit, minmax(calc(150px * var(--s)), 1fr)); flex: 0 0 auto; }
  .ed-tegel {
    display: flex; flex-direction: column; gap: calc(2px * var(--s)); padding: calc(14px * var(--s));
    background: var(--dac-surface); border: 1px solid var(--dac-border); border-radius: var(--dac-radius);
    border-left: calc(4px * var(--s)) solid var(--rol, var(--dac-ink-3));
  }
  .ed-tegel .ed-l { font-size: calc(13px * var(--s)); color: var(--dac-ink-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ed-tegel .ed-w { font-size: calc(26px * var(--s)); font-weight: 600; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
  .ed-tegel .ed-b { font-size: calc(12px * var(--s)); color: var(--dac-ink-3); }

  .ed-vak {
    flex: 1 1 auto; min-height: calc(200px * var(--s)); display: flex; flex-direction: column;
    gap: calc(10px * var(--s)); padding: calc(18px * var(--s));
    background: var(--dac-surface); border: 1px solid var(--dac-border); border-radius: var(--dac-radius);
  }
  .ed-kop { display: flex; align-items: baseline; gap: calc(14px * var(--s)); flex: 0 0 auto; flex-wrap: wrap; }
  .ed-kop .ed-titel { font-size: calc(14px * var(--s)); color: var(--dac-ink-2); }
  .ed-legenda { display: flex; gap: calc(14px * var(--s)); flex-wrap: wrap; margin-left: auto; }
  .ed-legenda span { display: inline-flex; align-items: center; gap: calc(6px * var(--s)); font-size: calc(12.5px * var(--s)); color: var(--dac-ink-2); }
  .ed-legenda i { width: calc(10px * var(--s)); height: calc(10px * var(--s)); border-radius: calc(3px * var(--s)); background: var(--rol); }

  /* De staven. Geen SVG maar echte elementen: ze moeten meeschalen met --s,
     en een titel dragen die je op een tablet kunt aantikken. */
  .ed-staven { flex: 1 1 auto; min-height: calc(120px * var(--s)); display: flex; align-items: flex-end; gap: calc(2px * var(--s)); }
  .ed-staaf { flex: 1 1 0; min-width: 0; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; gap: calc(1px * var(--s)); }
  .ed-staaf i { display: block; width: 100%; background: var(--rol); border-radius: calc(2px * var(--s)) calc(2px * var(--s)) 0 0; min-height: 0; }
  .ed-staaf i + i { border-radius: 0; }
  .ed-as { display: flex; gap: calc(2px * var(--s)); flex: 0 0 auto; }
  .ed-as span {
    flex: 1 1 0; min-width: 0; text-align: center; font-size: calc(11px * var(--s));
    color: var(--dac-ink-3); font-variant-numeric: tabular-nums;
    white-space: nowrap; overflow: hidden;
  }
  .ed-leeg { flex: 1 1 auto; display: grid; place-items: center; font-size: calc(15px * var(--s)); color: var(--dac-ink-3); text-align: center; }

  .ed-bronnen { display: flex; flex-direction: column; gap: calc(6px * var(--s)); flex: 0 0 auto; }
  .ed-bron { display: grid; grid-template-columns: calc(10px * var(--s)) 1fr auto; gap: calc(12px * var(--s)); align-items: center; font-size: calc(15px * var(--s)); padding: calc(4px * var(--s)) 0; }
  .ed-bron + .ed-bron { border-top: 1px solid var(--dac-border); }
  .ed-bron i { width: calc(10px * var(--s)); height: calc(10px * var(--s)); border-radius: calc(3px * var(--s)); background: var(--rol); }
  .ed-bron .ed-n { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dac-ink-2); }
  .ed-bron .ed-v { font-weight: 600; font-variant-numeric: tabular-nums; }
  .ed-voet { font-size: calc(12px * var(--s)); color: var(--dac-ink-3); flex: 0 0 auto; }

  .e-pagina .e-titel { font-size: calc(14px * var(--s)); color: var(--dac-ink-2); flex: 0 0 auto; }

  /* ruimtes (16 oktober 2026). Alleen het icoon draagt of een ruimte vrij of
     bezet is, in de statuskleuren; de tekst blijft neutrale inkt. Geen naam
     of onderwerp van een boeking: er kijken bezoekers mee. */
  .ruimte, .r-paneel { --r: var(--dac-ink-3); }
  [data-toestand="vrij"] { --r: var(--dac-good); }
  [data-toestand="bezet"] { --r: var(--dac-bad); }
  .rlijst { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(10px * var(--s)); align-content: start; }
  .rlijst.kol-1 { grid-template-columns: minmax(0, 1fr); }
  .rlijst.kol-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ruimte {
    display: flex; align-items: center; gap: calc(12px * var(--s)); padding: calc(10px * var(--s)) calc(14px * var(--s)) calc(10px * var(--s)) calc(12px * var(--s));
    cursor: pointer; background: var(--dac-surface); border: 1px solid var(--dac-border); border-radius: var(--dac-radius);
    box-shadow: var(--dac-shadow); min-height: calc(64px * var(--s)); min-width: 0;
  }
  .ruimte:active { background: var(--dac-surface-hi); }
  .ruimte:focus-visible, .r-paneel button:focus-visible, .boek button:focus-visible { outline: 2px solid var(--tone); outline-offset: 2px; }
  .ruimte .chip, .r-paneel .chip { --tone: var(--r); width: calc(46px * var(--s)); height: calc(46px * var(--s)); font-size: calc(24px * var(--s)); }
  .ruimte[data-toestand="onbekend"] .chip, .r-paneel[data-toestand="onbekend"] .chip,
  .ruimte[data-toestand="dood"] .chip, .r-paneel[data-toestand="dood"] .chip {
    background: var(--dac-surface); border-color: var(--dac-border); color: var(--dac-ink-3);
  }
  .ruimte[data-toestand="dood"], .r-paneel[data-toestand="dood"] { opacity: 0.5; }
  .r-tekst { min-width: 0; flex: 1 1 auto; }
  .r-naam { font-size: calc(16px * var(--s)); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .r-status { font-size: calc(13px * var(--s)); color: var(--dac-ink-2); margin-top: calc(2px * var(--s)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .blok.dicht .rlijst, .blok.halfdicht .rlijst, .blok.klein .rlijst { gap: calc(6px * var(--s)); }
  .blok.klein .ruimte, .blok.dicht .ruimte, .blok.halfdicht .ruimte { min-height: 0; padding: calc(5px * var(--s)) calc(12px * var(--s)) calc(5px * var(--s)) calc(10px * var(--s)); gap: calc(10px * var(--s)); }
  .blok.klein .ruimte .chip, .blok.dicht .ruimte .chip, .blok.halfdicht .ruimte .chip { width: calc(32px * var(--s)); height: calc(32px * var(--s)); font-size: calc(18px * var(--s)); }

  /* de pagina Ruimtes: per ruimte een paneel met de dag als tijdlijn */
  .r-raster { display: grid; grid-template-columns: minmax(0, 1fr); gap: calc(14px * var(--s)); align-content: start; }
  .r-paneel {
    display: flex; flex-direction: column; gap: calc(14px * var(--s)); padding: calc(16px * var(--s)) calc(20px * var(--s));
    background: var(--dac-surface); border: 1px solid var(--dac-border); border-radius: var(--dac-radius); box-shadow: var(--dac-shadow); min-width: 0;
  }
  .r-kop { display: flex; align-items: center; gap: calc(14px * var(--s)); min-width: 0; }
  .r-paneel .chip { width: calc(52px * var(--s)); height: calc(52px * var(--s)); font-size: calc(26px * var(--s)); }
  .r-paneel .r-naam { font-size: calc(20px * var(--s)); }
  .r-paneel .r-status { font-size: calc(15px * var(--s)); }
  .r-boek {
    flex: 0 0 auto; display: flex; align-items: center; gap: calc(8px * var(--s)); height: calc(52px * var(--s));
    padding: 0 calc(22px * var(--s)) 0 calc(16px * var(--s)); border-radius: var(--dac-radius-pill); cursor: pointer;
    font: inherit; font-size: calc(17px * var(--s)); font-weight: 600; color: var(--tone);
    background: color-mix(in srgb, var(--tone) 14%, transparent); border: 1px solid color-mix(in srgb, var(--tone) 40%, transparent);
  }
  .r-boek .icon { font-size: calc(22px * var(--s)); }
  .r-boek:active { background: color-mix(in srgb, var(--tone) 24%, transparent); }
  .r-lijn { display: flex; flex-direction: column; gap: calc(6px * var(--s)); }
  .r-baan {
    position: relative; height: calc(44px * var(--s)); border-radius: var(--dac-radius-sm); overflow: hidden;
    background: rgba(var(--dac-tint), 0.05); border: 1px solid var(--dac-border);
  }
  .r-balk {
    position: absolute; top: 0; bottom: 0; box-sizing: border-box;
    background: color-mix(in srgb, var(--tone) 22%, transparent); border-left: 2px solid var(--tone);
  }
  .r-balk.voorbij { opacity: 0.4; }
  .r-nu { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--dac-ink); }
  .r-uren { position: relative; height: calc(16px * var(--s)); }
  .r-uren span { position: absolute; transform: translateX(-50%); font-size: calc(12px * var(--s)); color: var(--dac-ink-3); font-variant-numeric: tabular-nums; }
  .r-uren span:first-child { transform: none; }
  .r-uren span:last-child { transform: translateX(-100%); }
  .r-tijden { display: flex; flex-wrap: wrap; gap: calc(4px * var(--s)) calc(18px * var(--s)); margin-top: calc(4px * var(--s)); font-size: calc(15px * var(--s)); font-variant-numeric: tabular-nums; color: var(--dac-ink-2); }
  .r-tijden .voorbij { color: var(--dac-ink-3); }

  /* wifi (16 oktober 2026). De QR-code is een PNG van UniFi met zijn eigen
     witte rand; scherp opschalen met pixelated. Naast de code de netwerknaam
     en (als de receptie het invulde) het wachtwoord. */
  .bi > .wf { flex: 1 1 auto; min-height: 0; }
  .wf { display: flex; align-items: center; gap: calc(16px * var(--s)); min-width: 0; }
  .wf-qr { height: 100%; max-width: 55%; aspect-ratio: 1; flex: 0 0 auto; object-fit: contain; border-radius: var(--dac-radius-sm); image-rendering: pixelated; }
  .wf-qr.leeg {
    display: grid; place-items: center; box-sizing: border-box; padding: calc(8px * var(--s));
    font-size: calc(12px * var(--s)); line-height: 1.35; text-align: center; color: var(--dac-ink-3);
    background: rgba(var(--dac-tint), 0.05); border: 1px dashed var(--dac-border-hi);
  }
  .wf-tekst { min-width: 0; display: flex; flex-direction: column; gap: calc(4px * var(--s)); }
  .wf-naam { font-size: calc(20px * var(--s)); font-weight: 600; overflow-wrap: anywhere; }
  .wf-ww { font-size: calc(15px * var(--s)); color: var(--dac-ink-2); overflow-wrap: anywhere; }
  .wf-ww b { color: var(--dac-ink); font-weight: 600; font-variant-numeric: tabular-nums; }
  .wf-hint { font-size: calc(13px * var(--s)); color: var(--dac-ink-3); line-height: 1.35; }
  .blok.klein .wf-hint { display: none; }
  /* de pagina: de code groot, met de uitleg ernaast */
  .wf.groot { justify-content: center; gap: calc(48px * var(--s)); min-height: 100%; }
  .wf.groot .wf-qr { height: auto; width: min(calc(440px * var(--s)), 45vw); max-width: none; }
  .wf.groot .wf-naam { font-size: calc(34px * var(--s)); }
  .wf.groot .wf-ww { font-size: calc(22px * var(--s)); }
  .wf.groot .wf-hint { font-size: calc(17px * var(--s)); max-width: calc(380px * var(--s)); }

  /* ------------------------------------------------------------ lagen */
  .laag { position: absolute; inset: 0; display: none; background: var(--dac-bg); color: var(--dac-ink); }
  .laag.open { display: flex; }

  /* Het geopende bericht ligt op een DICHTE achtergrond. Hij was 96%
     doorschijnend, en dat las als "geblurd"; gemeld op 10 september 2026. */
  .detail { padding: calc(32px * var(--s)) calc(36px * var(--s)); flex-direction: column; gap: calc(16px * var(--s)); background: var(--dac-bg); }
  .laag .sluit { align-self: flex-start; display: flex; align-items: center; gap: calc(6px * var(--s)); font: inherit; font-size: calc(16px * var(--s)); font-weight: 600; color: var(--dac-ink); background: var(--dac-surface); border: 1px solid var(--dac-border-hi); border-radius: var(--dac-radius-pill); height: calc(48px * var(--s)); padding: 0 calc(18px * var(--s)) 0 calc(12px * var(--s)); cursor: pointer; }
  .laag .sluit .icon { font-size: calc(22px * var(--s)); }
  .detail .d-bron { font-size: calc(13px * var(--s)); font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--tone); }
  .detail .d-titel { font-size: calc(32px * var(--s)); font-weight: 600; line-height: 1.15; }
  .detail .d-inhoud { display: flex; gap: calc(28px * var(--s)); min-height: 0; flex: 1 1 auto; }
  .detail .d-foto { flex: 0 0 40%; border-radius: var(--dac-radius); overflow: hidden; max-height: 100%; }
  .detail .d-foto img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .detail .d-foto:empty { display: none; }
  .detail .d-tekst { font-size: calc(20px * var(--s)); line-height: 1.5; color: var(--dac-ink-2); white-space: pre-wrap; overflow-y: auto; }
  .detail .d-datum { font-size: calc(14px * var(--s)); color: var(--dac-ink-3); }

  /* Een ruimte boeken: links wanneer en hoe lang, rechts de code. Een eigen
     cijferblok en geen invoerveld, want een invoerveld haalt op een iPad het
     toetsenbord tevoorschijn, over de helft van het scherm.

     Alles hier heet rb- (ruimte boeken). Tot 0.75.0 was dat b-, en .b-titel is
     ook de titel van een nieuwsbericht: deze regel stond later en won, en de
     nieuwskoppen werden 32 in plaats van 15 pixels. Gemeld op 16 oktober
     2026 met een schermafdruk: drie berichten in een blok dat op vijf stond.
     tests/js/infoscherm-css.test.mjs bewaakt het nu. */
  .boek { padding: calc(28px * var(--s)) calc(36px * var(--s)); flex-direction: column; gap: calc(18px * var(--s)); }
  .rb-inhoud { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: calc(40px * var(--s)); flex: 1 1 auto; min-height: 0; }
  .rb-links, .rb-rechts { display: flex; flex-direction: column; gap: calc(12px * var(--s)); min-width: 0; }
  .rb-titel { font-size: calc(32px * var(--s)); font-weight: 600; line-height: 1.15; }
  .rb-status { font-size: calc(16px * var(--s)); color: var(--dac-ink-2); margin-bottom: calc(8px * var(--s)); }
  .boek .eyebrow { margin-top: calc(8px * var(--s)); }
  .boek button {
    font: inherit; color: var(--dac-ink); cursor: pointer; -webkit-appearance: none; appearance: none;
    background: var(--dac-surface); border: 1px solid var(--dac-border-hi);
  }
  .boek button:active { background: var(--dac-surface-hi); }
  .boek button:disabled { opacity: 0.35; cursor: default; }
  .rb-stel { display: flex; align-items: center; gap: calc(14px * var(--s)); }
  .rb-stel button { width: calc(64px * var(--s)); height: calc(64px * var(--s)); border-radius: 50%; display: grid; place-items: center; flex: 0 0 auto; }
  .rb-stel button .icon { font-size: calc(28px * var(--s)); }
  /* Even breed voor elke dag en elke tijd: dan staan de knoppen van Dag en
     Vanaf onder elkaar, en schuift de knop rechts niet bij elke dag op. */
  .rb-waarde { font-size: calc(40px * var(--s)); font-weight: 300; font-variant-numeric: tabular-nums; width: calc(220px * var(--s)); flex: 0 0 auto; text-align: center; }
  /* De dag ("woensdag 28 okt") is langer dan een tijd, dus kleiner. */
  .rb-dag { font-size: calc(26px * var(--s)); font-weight: 400; }
  .rb-duren { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: calc(10px * var(--s)); }
  .rb-duren button { min-height: calc(58px * var(--s)); border-radius: var(--dac-radius-pill); font-size: calc(17px * var(--s)); font-weight: 500; }
  .boek .rb-duren button[aria-pressed="true"] {
    color: var(--tone); background: color-mix(in srgb, var(--tone) 14%, transparent); border-color: color-mix(in srgb, var(--tone) 42%, transparent);
  }
  .rb-samen { font-size: calc(18px * var(--s)); color: var(--dac-ink-2); min-height: 1.4em; }
  .rb-stippen { display: flex; gap: calc(12px * var(--s)); min-height: calc(20px * var(--s)); align-items: center; }
  .rb-stippen span { width: calc(18px * var(--s)); height: calc(18px * var(--s)); border-radius: 50%; border: 2px solid var(--dac-border-hi); box-sizing: border-box; }
  .rb-stippen span.vol { background: var(--dac-ink); border-color: var(--dac-ink); }
  .rb-toetsen { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: calc(10px * var(--s)); }
  .rb-toetsen button { height: calc(64px * var(--s)); border-radius: var(--dac-radius-sm); font-size: calc(26px * var(--s)); font-variant-numeric: tabular-nums; }
  .rb-toetsen button .icon { font-size: calc(26px * var(--s)); margin: auto; }
  .boek .rb-bevestig {
    height: calc(64px * var(--s)); border-radius: var(--dac-radius-pill); font-size: calc(19px * var(--s)); font-weight: 600;
    color: var(--dac-on-accent); background: var(--tone); border-color: var(--tone);
  }
  .rb-fout { font-size: calc(16px * var(--s)); color: var(--dac-bad); min-height: 1.4em; }
  .rb-klaar { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(16px * var(--s)); flex: 1 1 auto; text-align: center; }
  .rb-klaar .chip { --tone: var(--dac-good); width: calc(84px * var(--s)); height: calc(84px * var(--s)); font-size: calc(44px * var(--s)); }
  .rb-klaar .rb-titel { max-width: 80%; }

  .merkje {
    position: absolute; top: calc(10px * var(--s)); right: calc(14px * var(--s)); display: none; align-items: center; gap: calc(6px * var(--s));
    font-size: calc(12px * var(--s)); color: var(--dac-ink-3); background: var(--dac-surface); border: 1px solid var(--dac-border);
    border-radius: var(--dac-radius-pill); padding: calc(4px * var(--s)) calc(10px * var(--s));
  }
  .merkje.open { display: flex; }
  .merkje .icon { font-size: calc(14px * var(--s)); }

  /* hover bestaat niet op een wachtkamerscherm; alleen echte muizen. */
  @media (hover: hover) {
    .persoon:hover, .lamp:hover, .bericht:hover, .terug:hover, .ruimte:hover { background: var(--dac-surface-hi); }
    .bk[data-pagina]:hover .bk-meer { background: color-mix(in srgb, var(--tone) 26%, transparent); }
  }

  ${weerAnimatieCss}
`;

export class InfoschermCard extends DacCard {
  static css = css;

  /* Dit scherm heeft zijn eigen keuze Uiterlijk (in het beheer) en volgt het
     thema van de integratie dus niet: het hangt aan een muur, niet op een
     dashboard. Zie `volgtThema` in base.js. */
  static volgtThema = false;
  /* Op Automatisch de taal van Home Assistant zelf, niet die van de browser van de tablet (sinds 0.147.0, zie
     `volgInstallatie` in taal.js). */
  static taalVanInstallatie = true;

  constructor() {
    super();
    this.stand_ = null;
    this.feeds_ = [];
    this.pagina_ = "welkom";
    this.uren_ = [];
    this.dagen_ = [];
    // Het weer dat de server het laatst zag, als de weerentiteit wegvalt; en wanneer we het vroegen.
    this.weerLaatst_ = null;
    this.weerLaatstGevraagd_ = 0;
    this.afspraken_ = [];
    this.herkansing_ = new Herkansing(() => this.haal_());
    // Een eigen herkansing voor het energiedashboard: `energy/get_prefs` en de
    // recorder zijn na een herstart even niet bereikbaar (valkuil 28), en dat
    // mag het ophalen van de rest niet ophouden.
    this.dashHerkansing_ = new Herkansing(() => this.dashProbeer_(true));
    this.verbinding_ = new Verbindingswacht();
    // Stand en feeds van de server; overleeft een herstart (zie Abonnement).
    this.abo_ = new Abonnement((bericht) => {
      if (bericht?.soort === "stand") this.nieuweStand_(bericht.stand);
      else if (bericht?.soort === "feeds") {
        this.feeds_ = bericht.feeds ?? [];
        this.paint();
      }
    });
    this.fout_ = null;
    /* De laatst gewenste HTML per vak, zodat een herschildering niets
       aanraakt dat niet veranderd is -- ook niet als er intussen een foto
       in het vak is gezet. Zonder dit knipperden de foto's bij elke tik. */
    this.html_ = new Map();
    /* Wat er op de klimaatpagina getikt is en nog niet terug is van de airco,
       per entiteit. Een airco in de cloud (MELCloud) meldt zich hooguit eens
       per minuut; zonder dit sprong een getikte 22° na een tel terug naar 24°
       en een minuut later weer naar 22°. Zie wachtVan_. */
    this.kWacht_ = new Map();
    this.kTimers_ = new Map();
    this.weerEntiteit_ = null;
    this.weerOpzeggen_ = [];
    this.agendaSleutel_ = "";
    /* De ruimtes: per agenda een abonnement op de afspraken van vandaag, en
       wat daar het laatst van binnenkwam (zie abonneerRuimtes_). */
    this.ruimteAbos_ = new Map();
    this.ruimteAfspraken_ = new Map();
    this.ruimteDag_ = "";
    /* Het boekscherm: welke ruimte, wanneer, hoe lang, en de code tot nu toe. */
    this.boek_ = null;
    /* Tot wanneer een scrollbeweging van de mededelingen van onszelf is en
       niet van een vinger; daarna zet een scroll de klok opnieuw. */
    this.mAuto_ = 0;
    /* De energiesensor: de punten van de afgelopen dag uit de recorder, met
       de live waarden erachteraan. */
    this.energie_ = { entiteit: null, punten: [], geladen: 0 };
    // Het energiedashboard van Home Assistant. `prefs` komt er eenmaal in;
    // `stats` hoort bij precies een venster, en `sleutel` zegt welk -- zonder
    // dat zou een antwoord dat te laat binnenkomt de grafiek van een ANDERE
    // periode overschrijven, en dat zie je niet: het zijn allebei staven.
    this.dash_ = {
      prefs: null, bronnen: [], prijzen: {},
      stats: {}, sleutel: "", bezig: false, gehaald: 0, fout: null,
      periode: "dag", offset: 0,
    };
  }

  /**
   * Er valt niets in te stellen. Wat er wel in de config staat (een oude
   * `weather` of `lights` uit ronde 3) wordt genegeerd en nooit een fout:
   * een kaart mag niet gooien in setConfig (CLAUDE.md).
   */
  validate(config) {
    return { ...config };
  }

  /** De installatie uit de opslag: weer, energie, agenda's, lampen met naam. */
  installatie_() {
    const i = this.stand_?.installatie ?? {};
    return {
      weer: i.weer ?? null,
      energie: i.energie ?? null,
      agendas: Array.isArray(i.agendas) ? i.agendas : [],
      afval: Array.isArray(i.afval) ? i.afval : [],
      verlichting: Array.isArray(i.verlichting) ? i.verlichting : [],
      klimaat: Array.isArray(i.klimaat) ? i.klimaat : [],
      ruimtes: Array.isArray(i.ruimtes) ? i.ruimtes : [],
      wifi: typeof i.wifi === "string" && i.wifi ? i.wifi : null,
    };
  }

  /** De stand zoals de logica hem wil, met een installatie die er altijd is. */
  standNu_() {
    return this.stand_ ? { ...this.stand_, installatie: this.installatie_() } : null;
  }

  watched() {
    const i = this.installatie_();
    // De afvalsensoren horen erbij: zonder hen kwam een nieuwe ophaaldatum pas
    // in beeld als er toevallig iets anders veranderde. Gevonden op 6 oktober
    // 2026 bij het nameten van twee bakken op één dag.
    return [
      i.weer,
      i.energie,
      "sun.sun",
      ...i.verlichting.map((l) => l.entity),
      ...(i.afval ?? []),
      // De QR-code van de wifi: het token in zijn adres wisselt elke vijf
      // minuten, en dat komt als nieuwe toestand binnen.
      i.wifi,
      // Met de coach ook zijn doel, en de sensor van elke airco van de coach:
      // welke bij welke airco hoort staat in zijn toestand (`klimaat`).
      ...i.klimaat.flatMap((a) => [a.entity, this.aircoCoach_(a.entity)?.rollen.doeltemperatuur]),
      ...(this.coachMemo_?.aircos ?? []).map((a) => a.rollen.coach),
    ].filter(Boolean);
  }

  getCardSize() {
    return 12;
  }

  /* ------------------------------------------------------------ template */

  template() {
    const pagina = (p) => `
      <section class="pagina" data-p="${p}">
        <div class="paginakop">
          <button class="terug" type="button">${ICOON.back}<span>${t("Terug")}</span></button>
          <div class="pk-tekst"><div class="eyebrow">${t(PAGINA_KOP[p].eyebrow)}</div><div class="titel pk-titel">${t(PAGINA_KOP[p].titel)}</div></div>
          <div class="onder">${PAGINA_KOP[p].onder ? t(PAGINA_KOP[p].onder) : ""}</div>
        </div>
        <div class="p-inhoud" data-p="${p}"></div>
      </section>`;
    return `
      <div class="scherm">
        <section class="pagina actief" data-p="welkom"><div class="raster"></div></section>
        ${Object.keys(PAGINA_KOP).map(pagina).join("")}

        <div class="laag detail">
          <button class="sluit" type="button">${ICOON.back}<span>${t("Terug")}</span></button>
          <div class="d-bron"></div>
          <div class="d-titel"></div>
          <div class="d-datum"></div>
          <div class="d-inhoud"><div class="d-foto"></div><div class="d-tekst"></div></div>
        </div>

        <div class="laag boek"></div>

        <div class="merkje">${ICOON.offline}<span>${t("Geen verbinding")}</span></div>
      </div>`;
  }

  /* ------------------------------------------------------------ wire */

  wire() {
    const scherm = this.$(".scherm");

    // Een agenda als afvalbron (0.136.0): de afspraken komen los binnen, dan het afvalblok opnieuw.
    // De hele kalender, want de pagina Afval toont alle ophalingen (0.137.0); de bakken blijven binnen
    // de gewone 62 dagen (zie bakkenUit).
    this.afvalBron_ = new AfvalAgendaBron(
      () => {
        this.paintRaster_();
        this.paintPagina_("afval");
      },
      { dagen: KALENDER_VOORUIT_DAGEN }
    );

    // Elke aanraking is een teken van leven voor de terugvaltimer.
    this.on(scherm, "pointerdown", () => this.leeft_(), { capture: true, passive: true });

    // Een veeg door de mededelingen: de teller mee, en de klok opnieuw zodat
    // hij niet meteen weer doorschuift onder iemands vinger.
    this.on(
      scherm,
      "scroll",
      (e) => {
        const baan = e.target;
        if (!baan?.classList?.contains("m-baan")) return;
        this.mededelingTeller_(baan);
        if (Date.now() > this.mAuto_) this.mededelingStart_();
      },
      { capture: true, passive: true }
    );

    // Eén luisteraar voor alles wat klikbaar is; de vakken worden vaak
    // opnieuw getekend, en een luisteraar per tegel zou dan telkens weg zijn.
    // Met een muis (of pen) is de baan van de mededelingen te slepen.
    this.on(scherm, "pointerdown", (e) => {
      const baan = e.target?.closest?.(".m-baan");
      if (baan && e.pointerType !== "touch") this.sleepMededeling_(e, baan);
    });

    this.on(scherm, "click", (e) => {
      const doel = e.target;
      const b = doel.closest(".boek [data-b]");
      if (b) return b.disabled ? undefined : this.boekActie_(b);
      const stip = doel.closest(".m-stippen span");
      if (stip) return this.mededelingNaar_(stip.closest(".blok")?.querySelector(".m-baan"), [...stip.parentElement.children].indexOf(stip));
      const kop = doel.closest(".bk[data-pagina]");
      if (kop) return this.gaNaar_(kop.dataset.pagina);
      const per = doel.closest(".ed-per button[data-per]");
      if (per) return this.dashNaar_({ periode: per.dataset.per });
      const stap = doel.closest(".ed-stap button[data-stap]");
      if (stap && !stap.disabled) return this.dashNaar_({ stap: Number(stap.dataset.stap) });
      if (doel.closest(".terug")) return this.gaNaar_("welkom");
      if (doel.closest(".detail .sluit")) return this.sluitBericht_();
      const persoon = doel.closest(".persoon[data-id]");
      if (persoon) return this.tikPersoon_(persoon.dataset.id);
      const lamp = doel.closest(".lamp[data-id]");
      if (lamp) return this.tikLamp_(lamp.dataset.id);
      const kKnop = doel.closest(".k-paneel button[data-actie]");
      if (kKnop) return kKnop.disabled ? undefined : this.tikAirco_(kKnop.closest(".k-paneel").dataset.airco, kKnop);
      if (doel.closest(".airco[data-airco]")) return this.gaNaar_("klimaat");
      const boek = doel.closest(".r-boek[data-ruimte]");
      if (boek) return this.openBoek_(boek.dataset.ruimte);
      if (doel.closest(".ruimte[data-ruimte]")) return this.gaNaar_("ruimtes");
      const bericht = doel.closest(".bericht[data-id]");
      if (bericht) return this.openBericht_(bericht.dataset.id);
      return undefined;
    });

    // De hoogte is het scherm minus wat er boven de kaart staat: met
    // kiosk-mode is dat niets, zonder is het de kop van Home Assistant. In de
    // bewerkdialoog een vaste maat, anders is het voorbeeld schermvullend.
    // Gemeten in de ResizeObserver en niet alleen bij het bouwen: op dat
    // moment hangt de kaart nog niet in de view en is zijn bovenkant 0
    // (valkuil 25), dus het eerste antwoord is altijd 100dvh.
    //
    // In de BEWERKMODUS van het dashboard zet Home Assistant onder de kaart
    // een balk met "Bewerken"; een beeldvullende kaart duwt die balk onder
    // de rand van het venster, en een panel-view scrolt niet. Gemeten op
    // 10 september 2026: de knop stond op y=874 in een venster van 855 hoog.
    // Dat is waarom de installateur "geen verlichting kon toevoegen": de
    // editor was vanaf het dashboard niet te openen. Dus: in de bewerkmodus
    // 72px korter, zodat de balk in beeld staat.
    const hoogte = () => {
      if (this.inDialoog_()) return scherm.style.setProperty("--hoogte", "600px");
      const top = Math.max(0, Math.round(this.getBoundingClientRect().top));
      const marge = top + (this.inBewerkmodus_() ? 72 : 0);
      const wens = marge ? `calc(100dvh - ${marge}px)` : "100dvh";
      if (scherm.style.getPropertyValue("--hoogte") !== wens) scherm.style.setProperty("--hoogte", wens);
      return undefined;
    };

    // De maat: alles schaalt met de breedte, met de hoogte als plafond.
    const meet = () => {
      hoogte();
      const r = scherm.getBoundingClientRect();
      if (!r.width) return;
      const schaal = Number(this.stand_?.scherm?.schaal) || 1;
      const s = Math.min(r.width / 1194, r.height ? r.height / 834 : 9) * schaal;
      scherm.style.setProperty("--ss", Math.max(0.35, s).toFixed(3));
      requestAnimationFrame(() => this.pasAlleBij_());
    };
    this.meet_ = meet;
    const ro = new ResizeObserver(meet);
    ro.observe(scherm);
    this.teardown_.push(() => ro.disconnect());
    this.on(window, "resize", hoogte);
    meet();

    // De klok tikt op de minuut; het raster kijkt mee, want een mededeling
    // met een tijdstip komt of gaat op de minuut.
    const naarDeMinuut = () => {
      this.paintKlok_();
      // Na middernacht een nieuwe dag voor de ruimtes en de afvalagenda's; anders niets.
      this.abonneerRuimtes_();
      this.afvalBron_.volg(this.hass, this.installatie_().afval);
      this.paintRaster_();
      this.paintPagina_("ruimtes");
      if (this.boek_ && !this.boek_.bezig && !this.boek_.klaar) this.paintBoek_();
      this.klokTimer_ = setTimeout(naarDeMinuut, 60000 - (Date.now() % 60000) + 20);
    };
    naarDeMinuut();
    this.teardown_.push(() => clearTimeout(this.klokTimer_));

    // De mededelingen schuiven vanzelf door.
    this.mededelingStart_();
    this.teardown_.push(() => clearInterval(this.mTimer_));

    // Terugvaltimer.
    this.leeft_();
    this.teardown_.push(() => clearTimeout(this.terugTimer_));

    // Agenda om de tien minuten; de energiegeschiedenis om het kwartier
    // (tussendoor komen de live waarden via hass binnen).
    const agenda = setInterval(() => this.haalAgenda_(), 10 * 60000);
    this.teardown_.push(() => clearInterval(agenda));
    const energie = setInterval(() => this.laadEnergie_(true), 15 * 60000);
    this.teardown_.push(() => clearInterval(energie));

    this.teardown_.push(() => this.herkansing_.stop());
    this.teardown_.push(() => this.dashHerkansing_.stop());
    this.teardown_.push(() => this.zegWeerOp_());
    this.teardown_.push(() => this.abo_.stop());
    this.teardown_.push(() => this.zegRuimtesOp_());
    this.teardown_.push(() => this.afvalBron_.stop());
    this.teardown_.push(() => clearTimeout(this.boekTimer_));
    this.teardown_.push(() => {
      for (const timer of this.kTimers_.values()) clearTimeout(timer);
      this.kTimers_.clear();
    });

    this.haal_();
    this.abo_.start(this.hass);
  }

  /**
   * Staat het dashboard in de bewerkmodus? Dan hangt de kaart in
   * `hui-card-options`, de schil met de knop Bewerken eronder.
   */
  inBewerkmodus_() {
    // Omhoog door de boom, ook door shadow roots heen: `hui-card-options`
    // is een gewone voorouder van `hui-card` (geen shadow host), dus alleen
    // naar hosts kijken vindt hem niet -- gemeten op 10 september 2026.
    let node = this.parentNode;
    while (node) {
      if (node.tagName?.toLowerCase() === "hui-card-options") return true;
      node = node.parentNode ?? node.host ?? null;
    }
    return false;
  }

  /** Zit deze kaart in HA's bewerkdialoog? Dan geen schermvullende hoogte. */
  inDialoog_() {
    let node = this;
    while (node) {
      const wortel = node.getRootNode?.();
      const host = wortel?.host;
      if (!host) return false;
      const tag = host.tagName?.toLowerCase() ?? "";
      if (tag === "hui-dialog-edit-card" || tag === "hui-card-preview" || tag.startsWith("hui-dialog")) return true;
      node = host;
    }
    return false;
  }

  /* ------------------------------------------------------------ data */

  async haal_() {
    if (!this.hass?.connection) return;
    try {
      const r = await haalStand(this.hass);
      this.feeds_ = r.feeds ?? [];
      this.fout_ = null;
      this.herkansing_.herstel();
      this.nieuweStand_(r.stand);
      // Of er een energiedashboard is bepaalt of het energieblok mag bestaan
      // (zie blokOntbreekt). Dat moet dus bekend zijn vóór het eerste raster,
      // en niet pas als iemand op de pagina tikt.
      this.dashProbeer_();
    } catch (fout) {
      if (nogNietGereed(fout)) {
        this.herkansing_.plan();
        return;
      }
      this.fout_ = fout?.message ?? t("Het infoscherm kon niet laden.");
      this.paint();
    }
  }

  /** Een verse stand: alles tekenen, en de abonnementen die van de entiteiten afhangen bijstellen. */
  nieuweStand_(stand) {
    this.stand_ = stand;
    this.meet_?.();
    this.abonneerWeer_();
    this.laadEnergie_();
    this.haalAgenda_();
    this.abonneerRuimtes_();
    this.afvalBron_?.volg(this.hass, this.installatie_().afval);
    this.mededelingStart_();
    this.paint();
  }

  set hass(hass) {
    const terug = this.verbinding_.herverbonden(hass);
    super.hass = hass;
    if (terug && this.built_) {
      this.haal_();
      this.abo_.start(hass);
      for (const abo of this.ruimteAbos_.values()) abo.start(hass);
      this.afvalBron_?.volg(hass, this.installatie_().afval, true);
    }
    this.paintMerkje_();
  }

  get hass() {
    return super.hass;
  }

  zegWeerOp_() {
    for (const fn of this.weerOpzeggen_) {
      try { fn(); } catch { /* verbinding al weg */ }
    }
    this.weerOpzeggen_ = [];
    this.weerEntiteit_ = null;
  }

  /** Uur- en dagvoorspelling van de weerentiteit uit de installatie. */
  async abonneerWeer_() {
    const entiteit = this.installatie_().weer;
    if (entiteit === this.weerEntiteit_) return;
    this.zegWeerOp_();
    this.weerEntiteit_ = entiteit;
    this.uren_ = [];
    this.dagen_ = [];
    if (!entiteit || !this.hass?.connection?.subscribeMessage) return;
    for (const [soort, doel] of [["hourly", "uren_"], ["daily", "dagen_"]]) {
      try {
        const opzeggen = await this.hass.connection.subscribeMessage(
          (bericht) => {
            if (this.weerEntiteit_ !== entiteit) return;
            this[doel] = bericht?.forecast ?? [];
            this.paintRaster_();
            this.paintPagina_("weer");
          },
          { type: "weather/subscribe_forecast", forecast_type: soort, entity_id: entiteit }
        );
        if (this.weerEntiteit_ !== entiteit) opzeggen();
        else this.weerOpzeggen_.push(opzeggen);
      } catch {
        // Een weerbron zonder deze voorspelling: dan blijft dat vak leeg.
      }
    }
  }

  /**
   * Per ruimte een abonnement op de afspraken van vandaag en de dagen erna
   * (`calendar/event/subscribe`). Een boeking, ook een uit de agenda van Home
   * Assistant zelf, staat er daarmee binnen een tel. Na middernacht opnieuw,
   * met de nieuwe dag; een ruimte die uit de installatie gaat, zegt op.
   *
   * Tot 0.77.0 alleen vandaag, want het scherm toont vandaag. Maar op een
   * andere dag boeken moet weten wat er die dag al staat; alles wat vandaag
   * toont (de status, de tijdlijn) knipt zelf de dag eruit.
   */
  abonneerRuimtes_() {
    const ruimtes = this.installatie_().ruimtes.map((r) => r.entity);
    const nu = this.nu_();
    const dag = isoDatum(nu);
    const nieuweDag = dag !== this.ruimteDag_;
    this.ruimteDag_ = dag;
    for (const [entity, abo] of [...this.ruimteAbos_]) {
      if (nieuweDag || !ruimtes.includes(entity)) {
        abo.stop();
        this.ruimteAbos_.delete(entity);
        if (!ruimtes.includes(entity)) this.ruimteAfspraken_.delete(entity);
      }
    }
    if (!this.hass?.connection) return;
    const van = dagBegin(nu);
    const tot = plusDagen(van, DAGEN_VOORUIT);
    for (const entity of ruimtes) {
      if (this.ruimteAbos_.has(entity)) continue;
      const abo = new AgendaAbonnement(entity, this.echt_(van), this.echt_(tot), (events) => {
        if (this.ruimteAbos_.get(entity) !== abo) return;
        // Kon de agenda niet gelezen worden, dan houden we wat er stond.
        if (events) this.ruimteAfspraken_.set(entity, afsprakenUit(events, this.hass?.config?.time_zone));
        this.paintRaster_();
        this.paintPagina_("ruimtes");
        if (this.boek_?.ruimte === entity && !this.boek_.bezig && !this.boek_.klaar) this.paintBoek_();
      });
      this.ruimteAbos_.set(entity, abo);
      abo.start(this.hass);
    }
  }

  zegRuimtesOp_() {
    for (const abo of this.ruimteAbos_.values()) abo.stop();
    this.ruimteAbos_.clear();
  }

  async haalAgenda_() {
    const agendas = this.installatie_().agendas;
    if (!agendas.length || !this.hass?.connection) {
      this.afspraken_ = [];
      this.agendaSleutel_ = "";
      return;
    }
    this.agendaSleutel_ = agendas.join(",");
    const nu = this.nu_();
    const start = new Date(nu.getFullYear(), nu.getMonth(), nu.getDate());
    const eind = new Date(nu.getFullYear(), nu.getMonth(), nu.getDate() + 1);
    try {
      const r = await this.hass.connection.sendMessagePromise({
        type: "call_service",
        domain: "calendar",
        service: "get_events",
        service_data: { entity_id: agendas, start_date_time: this.echt_(start).toISOString(), end_date_time: this.echt_(eind).toISOString() },
        return_response: true,
      });
      const antwoord = r?.response ?? {};
      const lijst = [];
      for (const [kalender, waarde] of Object.entries(antwoord)) {
        for (const ev of waarde?.events ?? []) lijst.push({ kalender, ...ev });
      }
      lijst.sort((a, b) => String(a.start).localeCompare(String(b.start)));
      this.afspraken_ = lijst;
    } catch {
      this.afspraken_ = [];
    }
    this.paintRaster_();
    this.paintPagina_("agenda");
  }

  /* ------------------------------------------------------------ energie */

  /**
   * De afgelopen dag van de energiesensor uit de recorder. Opnieuw als de
   * sensor verandert, of (met `vernieuw`) om het kwartier; tussendoor
   * plakt `energieLive_` de verse waarden erachteraan.
   */
  async laadEnergie_(vernieuw = false) {
    const entiteit = this.installatie_().energie;
    if (entiteit === this.energie_.entiteit && this.energie_.geladen && !vernieuw) return;
    if (entiteit !== this.energie_.entiteit) this.energie_ = { entiteit, punten: [], geladen: 0 };
    if (!entiteit || !this.hass?.connection?.sendMessagePromise) return;
    const eind = new Date();
    // Vanaf een uur vóór middernacht: de laatste meting van gisteren is de
    // waarde waarmee de lijn om 00:00 begint.
    const start = new Date(this.dagVenster_().van - 3600000);
    try {
      const r = await this.hass.connection.sendMessagePromise({
        type: "history/history_during_period",
        start_time: start.toISOString(),
        end_time: eind.toISOString(),
        entity_ids: [entiteit],
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      });
      if (this.energie_.entiteit !== entiteit) return;
      this.energie_.punten = energiePunten(r?.[entiteit]);
      this.energie_.geladen = Date.now();
    } catch {
      // Geen recorder, of nog niet klaar: dan alleen de live waarden.
      this.energie_.geladen = Date.now();
    }
    this.energieLive_();
    this.paintRaster_();
    this.paintPagina_("energie");
  }

  /* --------------------------------------- het energiedashboard van HA */

  /**
   * Het energiedashboard ophalen: eerst de voorkeuren, dan de cijfers.
   *
   * Eén ingang, want de twee horen bij elkaar en de herkansing moet ze allebei
   * opnieuw doen. `nogNietGereed` wordt hier afgevangen en niet doorgegeven:
   * na een herstart van Home Assistant bestaan `energy/get_prefs` en de
   * recorder even nog niet (valkuil 28), en dat hoort een nieuwe poging op te
   * leveren en geen fout op het scherm.
   */
  async dashProbeer_(forceer = false) {
    if (!this.hass?.connection?.sendMessagePromise) return;
    const had = this.heeftDashboard_();
    try {
      await this.laadDashPrefs_();
      if (this.heeftDashboard_() !== had) this.paintRaster_();
      // De cijfers alleen als iemand ernaar kijkt, of als het blok ze nodig
      // heeft omdat er geen losse sensor is.
      if (this.pagina_ === "energie" || !this.installatie_().energie) {
        await this.laadDashStats_(forceer);
        this.paintRaster_();
      }
      this.dashHerkansing_.herstel();
    } catch (e) {
      if (nogNietGereed(e)) {
        this.dashHerkansing_.plan();
        return;
      }
      this.dash_.fout = t("Het energiedashboard is niet te lezen.");
      this.paintPagina_("energie");
    }
  }

  /** Is er een energiedashboard ingesteld waar we iets mee kunnen? */
  heeftDashboard_() {
    return heeftBronnen(this.dash_.bronnen);
  }

  /**
   * De voorkeuren van het energiedashboard, eenmalig.
   *
   * `not_found` betekent: de klant heeft geen energiedashboard ingesteld. Dat
   * is geen fout maar een antwoord, en de pagina valt dan terug op de sensor
   * uit de kaartconfig.
   */
  async laadDashPrefs_() {
    if (this.dash_.prefs || !this.hass?.connection?.sendMessagePromise) return;
    try {
      const prefs = await this.hass.connection.sendMessagePromise({ type: "energy/get_prefs" });
      this.dash_.prefs = prefs ?? {};
      this.dash_.bronnen = bronnenUit(prefs);
      this.dash_.prijzen = vastePrijzen(prefs);
    } catch (e) {
      // Na een herstart bestaat het commando even nog niet (valkuil 28); dan
      // komt de herkansing er later op terug.
      if (nogNietGereed(e)) throw e;
      this.dash_.prefs = {};
      this.dash_.bronnen = [];
      this.dash_.fout = e?.code === "not_found" ? null : t("Het energiedashboard is niet te lezen.");
    }
  }

  /**
   * De statistieken voor het venster dat nu open staat.
   *
   * De sleutel is periode + offset + de bronnen: verandert er niets, dan wordt
   * er niets opgehaald. Dat is niet alleen zuinig -- de pagina wordt elke keer
   * opnieuw getekend als er in huis iets verandert, en zonder deze toets zou
   * dat elke keer een vraag aan de recorder zijn.
   */
  async laadDashStats_(forceer = false) {
    await this.laadDashPrefs_();
    if (!this.heeftDashboard_() || !this.hass?.connection?.sendMessagePromise) return;

    const d = this.dash_;
    const ids = statistiekIds(d.bronnen);
    const v = energieVenster(d.periode, d.offset, this.nu_());
    const sleutel = `${d.periode}|${d.offset}|${ids.join(",")}`;
    if (!forceer && sleutel === d.sleutel && d.gehaald) return;
    if (d.bezig) return;

    d.bezig = true;
    try {
      const r = await this.hass.connection.sendMessagePromise({
        type: "recorder/statistics_during_period",
        start_time: this.echt_(v.van).toISOString(),
        end_time: this.echt_(v.tot).toISOString(),
        statistic_ids: ids,
        period: v.periode,
        types: ["change"],
      });
      // Tussen vragen en antwoorden kan er op een andere knop getikt zijn.
      const nogSteeds = `${this.dash_.periode}|${this.dash_.offset}|${statistiekIds(this.dash_.bronnen).join(",")}`;
      if (nogSteeds !== sleutel) return;
      d.stats = Object.fromEntries(
        Object.entries(r ?? {}).map(([id, rijen]) => [id, (rijen ?? []).map((rij) => ({ ...rij, start: this.wand_(rij.start).getTime() }))])
      );
      d.sleutel = sleutel;
      d.gehaald = Date.now();
      d.fout = null;
    } catch (e) {
      if (nogNietGereed(e)) throw e;
      d.fout = t("De geschiedenis is niet op te halen.");
    } finally {
      d.bezig = false;
    }
    this.paintPagina_("energie");
  }

  /** Een andere periode of een stap terug in de tijd. */
  dashNaar_({ periode, stap }) {
    const d = this.dash_;
    if (periode && periode !== d.periode) {
      d.periode = periode;
      d.offset = 0;
    }
    if (stap) d.offset = Math.min(0, d.offset + stap);
    d.gehaald = 0;
    this.paintPagina_("energie");
    this.leeft_();
    this.dashProbeer_(true);
  }

  /**
   * De pagina: het energiedashboard van de klant over het gekozen venster.
   *
   * Vier periodes, de bronnen als tegels, een staafgrafiek per tijdvak en de
   * bronnen uitgeschreven. Alles komt uit `energy/get_prefs` -- er valt hier
   * niets te kiezen en niets in te stellen, want de klant heeft dat al gedaan.
   */
  htmlDashboard_() {
    const d = this.dash_;
    const v = energieVenster(d.periode, d.offset, this.nu_());
    const sam = energieSam(d.bronnen, d.stats);
    const rijen = staven(d.bronnen, d.stats, v);
    const geld = energieKosten(d.bronnen, d.stats, d.prijzen);

    const knop = (sleutel, naam) =>
      `<button type="button" data-per="${sleutel}" aria-pressed="${d.periode === sleutel}">${naam}</button>`;

    // Welke rollen staan er in deze grafiek? Alleen wat er echt is, anders
    // staat er een legenda met vier kleuren waarvan er twee nergens voorkomen.
    const rollenInBeeld = [];
    for (const rol of ["zon", "accu_uit", "verbruik", "teruglevering", "accu_in"]) {
      if (rijen.some((r) => (r.rollen[rol] ?? 0) > 0)) rollenInBeeld.push(rol);
    }
    // Gestapeld: wat er BINNENKOMT staat op elkaar. Teruglevering en laden
    // gaan eruit en horen daar niet bij opgeteld te worden -- dat zou een dag
    // met veel zon als een dag met veel verbruik laten lezen.
    const inRollen = rollenInBeeld.filter((r) => ROLLEN[r]?.teken === 1);
    const hoogste = Math.max(
      0.001,
      ...rijen.map((r) => inRollen.reduce((som, rol) => som + (r.rollen[rol] ?? 0), 0)),
    );

    const grafiek = rijen.length
      ? `<div class="ed-staven">
          ${rijen.map((r) => {
            const stukken = inRollen
              .map((rol) => {
                const w = r.rollen[rol] ?? 0;
                if (w <= 0) return "";
                return `<i style="--rol:${ROLLEN[rol].tone};height:${((w / hoogste) * 100).toFixed(2)}%"></i>`;
              })
              .reverse()
              .join("");
            const titel = inRollen
              .filter((rol) => (r.rollen[rol] ?? 0) > 0)
              .map((rol) => `${ROLLEN[rol].naam}: ${toonWaarde(r.rollen[rol])}`)
              .join(" · ");
            return `<span class="ed-staaf" title="${escapeHtml(titel)}">${stukken}</span>`;
          }).join("")}
        </div>
        <div class="ed-as">${rijen.map((r) => `<span>${escapeHtml(staafLabel(r.start, d.periode))}</span>`).join("")}</div>`
      : `<div class="ed-leeg">${escapeHtml(d.fout ?? (d.bezig ? t("Bezig met ophalen…") : t("Geen gegevens in deze periode.")))}</div>`;

    const tegel = (label, waarde, rol, bij) =>
      `<div class="ed-tegel" style="--rol:${ROLLEN[rol]?.tone ?? "var(--dac-ink-3)"}">
        <span class="ed-l">${escapeHtml(label)}</span>
        <span class="ed-w">${escapeHtml(waarde)}</span>
        ${bij ? `<span class="ed-b">${escapeHtml(bij)}</span>` : ""}
      </div>`;

    const tegels = [
      tegel(t("Van het net"), toonWaarde(sam.netIn), "verbruik",
        sam.zelfvoorzienend !== null ? t("{pct}% van het verbruik", { pct: 100 - sam.zelfvoorzienend }) : ""),
      sam.zon > 0 ? tegel(t("Opgewekt"), toonWaarde(sam.zon), "zon",
        sam.eigen > 0 ? t("{waarde} zelf gebruikt", { waarde: toonWaarde(sam.eigen) }) : "") : "",
      sam.netUit > 0 ? tegel(t("Teruggeleverd"), toonWaarde(sam.netUit), "teruglevering", "") : "",
      sam.accuUit > 0 || sam.accuIn > 0
        ? tegel(t("Uit de accu"), toonWaarde(sam.accuUit), "accu_uit", t("{waarde} geladen", { waarde: toonWaarde(sam.accuIn) })) : "",
      sam.gas > 0 ? tegel(t("Gas"), toonWaarde(sam.gas, "m³"), "gas", "") : "",
      sam.water > 0 ? tegel(t("Water"), toonWaarde(sam.water, "m³"), "water", "") : "",
      geld.bedrag > 0
        ? tegel(t("Kosten"), toonGeld(geld.bedrag), "apparaat", geld.compleet ? t("bij de ingestelde prijs") : t("schatting, niet alles heeft een prijs"))
        : "",
    ].filter(Boolean).join("");

    // De bronnen uitgeschreven, met de apparaten erbij. Dat is het stuk waar
    // "waar gaat het heen" staat, en dat is waar iemand voor doorklikt.
    const perBron = d.bronnen
      .map((b) => {
        const rijenVoorBron = d.stats?.[b.statistiek] ?? [];
        let som = 0;
        for (const r of rijenVoorBron) som += Number(r?.change) || 0;
        return { ...b, waarde: Math.max(0, Math.round(som * 1000) / 1000) };
      })
      .filter((b) => b.waarde > 0)
      .sort((a, b) => b.waarde - a.waarde);

    const eenheidVan = (rol) => (rol === "gas" || rol === "water" ? "m³" : "kWh");

    return `<div class="ed">
      <div class="ed-balk">
        <div class="ed-per">
          ${knop("dag", t("Dag"))}${knop("week", t("Week"))}${knop("maand", t("Maand"))}${knop("jaar", t("Jaar"))}
        </div>
        <div class="ed-stap">
          <button type="button" data-stap="-1" aria-label="${t("Vorige periode")}">${resolve("chevronLeft")}</button>
          <span class="ed-wanneer">${escapeHtml(vensterNaam(d.periode, d.offset, this.nu_()))}</span>
          <button type="button" data-stap="1" aria-label="${t("Volgende periode")}"${d.offset >= 0 ? " disabled" : ""}>${resolve("chevronRight")}</button>
        </div>
      </div>

      <div class="ed-tegels">${tegels}</div>

      <div class="ed-vak">
        <div class="ed-kop">
          <span class="ed-titel">${{ dag: t("Verbruik per uur"), week: t("Verbruik per dag"), maand: t("Verbruik per dag"), jaar: t("Verbruik per maand") }[d.periode]}</span>
          <span class="ed-legenda">
            ${rollenInBeeld.map((rol) => `<span><i style="--rol:${ROLLEN[rol].tone}"></i>${escapeHtml(ROLLEN[rol].naam)}</span>`).join("")}
          </span>
        </div>
        ${grafiek}
      </div>

      ${perBron.length ? `<div class="ed-bronnen">
        ${perBron.map((b) => `<div class="ed-bron" style="--rol:${ROLLEN[b.rol]?.tone ?? "var(--dac-ink-3)"}">
          <i></i><span class="ed-n">${escapeHtml(b.naam)}</span>
          <span class="ed-v">${escapeHtml(toonWaarde(b.waarde, eenheidVan(b.rol)))}</span>
        </div>`).join("")}
      </div>` : ""}

      <div class="ed-voet">${t("Uit het energiedashboard van Home Assistant.")}</div>
    </div>`;
  }

  /**
   * Het energieblok zonder losse sensor: het verbruik van vandaag.
   *
   * Zo klein mogelijk gehouden. Het blok is een aanwijzing dat er iets te zien
   * is; de pagina erachter is het overzicht.
   */
  htmlEnergieBlokDash_() {
    const d = this.dash_;
    // Het blok toont de DAG, ook als de pagina op een andere periode staat.
    const vandaag = d.periode === "dag" && d.offset === 0;
    const sam = vandaag ? energieSam(d.bronnen, d.stats) : null;
    if (!sam || (!d.gehaald && !sam.verbruikt)) {
      return `<div class="e-nu"><span class="e-waarde">--</span></div>`;
    }
    const regel = (label, waarde, rol) =>
      `<div class="ed-bron" style="--rol:${ROLLEN[rol].tone}"><i></i>` +
      `<span class="ed-n">${escapeHtml(label)}</span>` +
      `<span class="ed-v">${escapeHtml(waarde)}</span></div>`;
    return `<div class="e-nu"><span class="e-waarde">${escapeHtml(toonWaarde(sam.verbruikt))}</span></div>
      <div class="ed-bronnen">
        ${regel(t("Van het net"), toonWaarde(sam.netIn), "verbruik")}
        ${sam.zon > 0 ? regel(t("Opgewekt"), toonWaarde(sam.zon), "zon") : ""}
        ${sam.gas > 0 ? regel(t("Gas"), toonWaarde(sam.gas, "m³"), "gas") : ""}
      </div>`;
  }

  /** De huidige waarde van de sensor achter de reeks, als hij nieuwer is. */
  energieLive_() {
    const e = this.energie_;
    if (!e.entiteit) return;
    const st = stateOf(this.hass, e.entiteit);
    const v = Number(st?.state);
    if (!st || !Number.isFinite(v)) return;
    const ms = Date.parse(st.last_updated) || Date.now();
    const laatste = e.punten[e.punten.length - 1];
    if (laatste && laatste.t >= ms) return;
    e.punten.push({ t: ms, v });
    const grens = Date.now() - (ENERGIE_VENSTER + 2) * 3600000;
    if (e.punten.length > 2000 || (e.punten[0] && e.punten[0].t < grens)) {
      e.punten = e.punten.filter((p) => p.t >= grens);
    }
  }

  /**
   * Het energieblok (of, met `groot`, de pagina). Een vermogenssensor geeft
   * de lijn van vandaag en het getal van nu; een tellerstand (kWh) het
   * verbruik per uur, met het totaal van vandaag. De as loopt van middernacht
   * tot middernacht, de lijn tot nu -- gevraagd op 29 september 2026.
   */
  htmlEnergie_(groot = false, klein = false) {
    const entiteit = this.installatie_().energie;
    // Geen losse sensor maar wel een energiedashboard: dan toont het blok het
    // verbruik van vandaag. De grafiek is er niet -- daarvoor is de pagina --
    // maar een blok dat je kunt aantikken hoort iets te zeggen.
    if (!entiteit) return this.heeftDashboard_() ? this.htmlEnergieBlokDash_() : "";
    this.energieLive_();
    const a = attrsOf(this.hass, entiteit);
    const eenheid = a.unit_of_measurement ?? "W";
    const teller = isTellerstand(a);
    const nu = Date.now();
    const dag = this.dagVenster_();
    const reeks = energieReeks(this.energie_.punten, { nu, tellerstand: teller, van: dag.van, tot: dag.tot });
    const sam = energieSamenvatting(reeks);
    // De pagina tekent elke meting; het blok een vloeiende lijn door het
    // gemiddelde per halfuur, anders is het een kras (10 september 2026).
    const pad = groot ? lijnPad(reeks) : vloeiendPad(verdunReeks(reeks, 48));
    const st = stateOf(this.hass, entiteit);
    const dood = !st || st.state === "unavailable" || st.state === "unknown";
    const huidig = teller ? sam.nu : Number(st?.state);
    const fmt = (v) => formatEnergie(v, eenheid);
    const laatste = reeks.punten[reeks.punten.length - 1];
    const stipTop = laatste && pad.max > pad.min ? (1 - (laatste.v - pad.min) / (pad.max - pad.min)) * 100 : null;
    // Het stipje staat op NU, en dat is sinds de as tot middernacht loopt niet
    // meer de rechterrand.
    const stipLinks = laatste ? ((laatste.t - reeks.van) / (reeks.tot - reeks.van)) * 100 : 100;
    const ticks = (n) => {
      const uit = [];
      for (let i = 0; i < n; i += 1) uit.push(klok(this.wand_(reeks.van + ((reeks.tot - reeks.van) * i) / (n - 1))));
      // Het eind van de as is de volgende middernacht, en die heet op een
      // klok 00:00. Onder een grafiek van één dag leest 24:00 als het eind.
      uit[n - 1] = "24:00";
      return uit;
    };
    const grafiek = pad.lijn
      ? `<div class="e-grafiek">
          <svg viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">
            <line class="e-nul" x1="0" y1="400" x2="1000" y2="400"/>
            <path class="e-vlak" d="${pad.vlak}"/>
            <path class="e-lijn" d="${pad.lijn}"/>
          </svg>
          <span class="e-piek">${escapeHtml(fmt(sam.piek))}</span>
          ${stipTop !== null ? `<span class="e-stip" style="top:${stipTop.toFixed(1)}%;left:${stipLinks.toFixed(2)}%"></span>` : ""}
        </div>`
      : `<div class="e-grafiek"><div class="e-leeg">${dood ? t("Sensor niet bereikbaar.") : t("Nog geen geschiedenis.")}</div></div>`;
    if (groot) {
      const tegel = (l, w) => `<div class="e-tegel"><span class="e-l">${l}</span><span class="e-w">${escapeHtml(w)}</span></div>`;
      return `<div class="e-pagina">
        <div class="e-tegels">
          ${tegel(teller ? t("Afgelopen uur") : t("Nu"), dood ? "--" : fmt(huidig))}
          ${tegel(t("Gemiddeld"), fmt(sam.gemiddeld))}
          ${tegel(t("Piek"), fmt(sam.piek))}
          ${teller ? tegel(t("Vandaag"), fmt(sam.totaal)) : ""}
        </div>
        <div class="e-vak">
          <div class="e-titel">${teller ? t("Verbruik per uur, vandaag") : t("Vermogen vandaag")} · ${escapeHtml(a.friendly_name ?? entiteit)}</div>
          ${grafiek}
          <div class="e-as">${ticks(5).map((tik) => `<span>${tik}</span>`).join("")}</div>
        </div>
      </div>`;
    }
    return `<div class="e-nu"><span class="e-waarde">${dood ? "--" : escapeHtml(fmt(huidig))}</span></div>
      ${grafiek}
      ${klein ? "" : `<div class="e-as">${ticks(3).map((tik) => `<span>${tik}</span>`).join("")}</div>`}`;
  }

  /* ------------------------------------------------------------ gedrag */

  terugNa_() {
    const na = Number(this.stand_?.scherm?.terug_na);
    return Number.isFinite(na) ? na : 60;
  }

  leeft_() {
    clearTimeout(this.terugTimer_);
    const na = this.terugNa_();
    if (na > 0) {
      this.terugTimer_ = setTimeout(() => {
        this.sluitBericht_();
        this.sluitBoek_();
        this.gaNaar_("welkom");
      }, na * 1000);
    }
  }

  gaNaar_(pagina) {
    const beschikbaar = paginas(this.standNu_(), this.feeds_, isoDatumTijd(this.nu_()));
    this.pagina_ = beschikbaar.includes(pagina) ? pagina : "welkom";
    this.paintPaginas_();
    this.paintPagina_(this.pagina_);
    this.$(`.p-inhoud[data-p="${this.pagina_}"]`)?.scrollTo?.(0, 0);
    // De geschiedenis wordt pas opgehaald als je hem opvraagt: het is een
    // vraag aan de recorder over maanden aan statistieken, en die hoort niet
    // te draaien voor een scherm dat op Welkom staat.
    if (this.pagina_ === "energie") this.dashProbeer_();
    // Terug op Welkom: de blokken opnieuw passend maken. Terwijl een pagina
    // openstond was het raster `display: none`, en een meting daar zet ALLES
    // op verborgen (elke tegel staat dan "onder de rand" van een vak van nul
    // hoog). Gemeld op 10 september 2026: "dan is al mijn content een keer
    // weg en even later komt het weer terug."
    if (this.pagina_ === "welkom") this.pasAlleBij_();
  }

  /* ------------------------------------------------------------ mededelingen */

  /** De klok van de mededelingen (opnieuw) starten met de tijd uit het beheer. */
  mededelingStart_() {
    clearInterval(this.mTimer_);
    const s = Number(this.stand_?.scherm?.mededeling_interval);
    const seconden = Number.isFinite(s) && s >= 3 ? s : 10;
    this.mTimer_ = setInterval(() => this.mededelingVolgende_(), seconden * 1000);
  }

  mIndex_(baan) {
    return baan.clientWidth ? Math.round(baan.scrollLeft / baan.clientWidth) : 0;
  }

  /** Naar de volgende mededeling schuiven; na de laatste weer de eerste. */
  mededelingVolgende_() {
    const baan = this.$(".raster .m-baan");
    if (!baan || baan.children.length < 2) return;
    const n = baan.children.length;
    const i = (this.mIndex_(baan) + 1) % n;
    // Dit schuiven is van ons; een scroll-event in de komende seconde is dus
    // geen veeg en zet de klok niet opnieuw.
    this.mAuto_ = Date.now() + 1200;
    baan.scrollTo({ left: i * baan.clientWidth, behavior: "smooth" });
  }

  /** Naar mededeling `i` schuiven, met de klok opnieuw. */
  mededelingNaar_(baan, i) {
    if (!baan || !baan.clientWidth) return;
    const n = baan.children.length;
    const doel = Math.max(0, Math.min(n - 1, i));
    this.mAuto_ = Date.now() + 1200;
    baan.scrollTo({ left: doel * baan.clientWidth, behavior: "smooth" });
    this.mededelingStart_();
  }

  /**
   * De baan met een muis of pen slepen. Een vinger hoeft dit niet: daar
   * scrolt het vak zelf, met snap. Tijdens het slepen staat de snap uit
   * (anders springt de baan telkens terug); bij het loslaten landt hij op
   * de dichtstbijzijnde mededeling, of één verder als er genoeg is gesleept.
   */
  sleepMededeling_(e, baan) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const startX = e.clientX;
    const startLeft = baan.scrollLeft;
    const startIndex = this.mIndex_(baan);
    let bewogen = false;
    const beweeg = (ev) => {
      const dx = ev.clientX - startX;
      if (!bewogen && Math.abs(dx) < 4) return;
      if (!bewogen) {
        bewogen = true;
        baan.classList.add("sleept");
      }
      baan.scrollLeft = startLeft - dx;
      ev.preventDefault();
    };
    const klaar = (ev) => {
      window.removeEventListener("pointermove", beweeg, true);
      window.removeEventListener("pointerup", klaar, true);
      window.removeEventListener("pointercancel", klaar, true);
      if (!bewogen) return;
      const dx = ev.clientX - startX;
      const breedte = baan.clientWidth || 1;
      // Meer dan een vijfde van de breedte is een veeg naar de buur; minder
      // valt terug op waar je was.
      const doel = Math.abs(dx) > breedte / 5 ? startIndex - Math.sign(dx) : startIndex;
      baan.classList.remove("sleept");
      this.mededelingNaar_(baan, doel);
      // De klik die op het loslaten volgt mag niets openen.
      const stopKlik = (k) => {
        k.stopPropagation();
        k.preventDefault();
      };
      baan.addEventListener("click", stopKlik, { capture: true, once: true });
      setTimeout(() => baan.removeEventListener("click", stopKlik, { capture: true }), 300);
    };
    window.addEventListener("pointermove", beweeg, true);
    window.addEventListener("pointerup", klaar, true);
    window.addEventListener("pointercancel", klaar, true);
    this.teardown_.push(() => {
      window.removeEventListener("pointermove", beweeg, true);
      window.removeEventListener("pointerup", klaar, true);
      window.removeEventListener("pointercancel", klaar, true);
    });
  }

  /** "2 van 3" in de kop, en de stip eronder. */
  mededelingTeller_(baan) {
    const blok = baan.closest(".blok");
    const n = baan.children.length;
    const i = Math.min(n - 1, this.mIndex_(baan));
    const sub = blok?.querySelector(".bk-sub");
    if (sub) this.text(sub, n > 1 ? t("{n} van {totaal}", { n: i + 1, totaal: n }) : "");
    blok?.querySelectorAll(".m-stippen span").forEach((el, k) => el.classList.toggle("nu", k === i));
  }

  async tikPersoon_(id) {
    const p = this.stand_?.personen?.find((x) => x.id === id);
    if (!p || !this.hass) return;
    const nieuw = !p.aanwezig;
    p.aanwezig = nieuw; // meteen tonen; de server bevestigt via het abonnement
    this.paintRaster_();
    this.paintPagina_("aanwezig");
    try {
      await zetAanwezig(this.hass, id, nieuw);
    } catch {
      p.aanwezig = !nieuw;
      this.paintRaster_();
      this.paintPagina_("aanwezig");
    }
  }

  tikLamp_(id) {
    if (!this.hass) return;
    this.hass.callService("homeassistant", "toggle", { entity_id: id });
  }

  /* ------------------------------------------------------------ klimaat */

  /**
   * Een knop op de klimaatpagina. Alleen als de receptie bedienen niet heeft
   * uitgezet; de knoppen staan er dan ook niet, maar een pagina die nog open
   * stond toen ze het uitzette mag niet stiekem blijven werken.
   */
  tikAirco_(id, knop) {
    if (!this.hass || !klimaatBedienbaar(this.stand_)) return;
    const st = this.aircoSt_(id);
    if (!st) return;
    const roep = (oproep, wacht) => {
      if (!oproep) return;
      this.hass.callService(oproep[0], oproep[1], oproep[2]);
      if (wacht) this.wacht_(id, wacht);
    };
    switch (knop.dataset.actie) {
      case "aanuit": {
        const aan = !(this.wachtVan_(id, st).aan ?? aircoStand(st).aan);
        return roep(aanUitOproep(st, aan), { aan, stand: undefined });
      }
      case "stand":
        return roep(standKiezen(st, knop.dataset.waarde), { stand: knop.dataset.waarde, aan: undefined });
      case "ventilator":
        return roep(keuzeOproep(st, "ventilator", knop.dataset.waarde), { ventilator: knop.dataset.waarde });
      case "min":
      case "plus":
        return this.stelAirco_(id, knop.closest(".k-stel")?.dataset.welk ?? "doel", knop.dataset.actie === "plus" ? 1 : -1);
      default:
        return undefined;
    }
  }

  /**
   * Het doel verzetten. De tikken lopen voor op de airco, en pas als je
   * klaar bent gaat er één aanroep uit: zes tikken op + zijn drie graden, en
   * één opdracht naar de cloud in plaats van zes.
   */
  stelAirco_(id, welk, richting) {
    const st = this.aircoSt_(id);
    const inst = doelInstelling(st, this.eenheid_());
    if (!inst) return;
    const nu = { ...inst, ...this.doelWacht_(id, st) };
    const waarde = volgendeWaarde(nu, welk, nu[welk], richting);
    if (waarde == null) return;
    this.wacht_(id, { [welk]: waarde }, false);
    clearTimeout(this.kTimers_.get(id));
    this.kTimers_.set(
      id,
      setTimeout(() => {
        this.kTimers_.delete(id);
        const st2 = this.aircoSt_(id);
        const inst2 = doelInstelling(st2, this.eenheid_());
        if (!inst2) return;
        const w = { ...inst2, ...this.doelWacht_(id, st2) };
        // Met een coach naar zijn number, niet naar de airco: anders zet de
        // coach bij het aanzetten het oude doel terug.
        const doel = stateOf(this.hass, this.aircoCoach_(id)?.rollen.doeltemperatuur);
        const oproep = doelOproepVoor(st2, doel, inst2.soort === "bereik" ? { laag: w.laag, hoog: w.hoog } : { doel: w.doel });
        if (oproep) this.hass.callService(oproep[0], oproep[1], oproep[2]);
        this.wacht_(id, {});
      }, 450)
    );
  }

  /**
   * Het coach-apparaat dat deze airco stuurt, of null (zie het coachdeel
   * van airco-logica.js). De airco's van de coach worden vastgehouden zolang
   * het register gelijk blijft.
   */
  aircoCoach_(id) {
    const hass = this.hass;
    if (!hass || !id) return null;
    const m = this.coachMemo_;
    if (!m || m.entities !== hass.entities || m.devices !== hass.devices) {
      this.coachMemo_ = { entities: hass.entities, devices: hass.devices, aircos: coachAircos(hass) };
    }
    return aircoCoach(hass, id, this.coachMemo_.aircos);
  }

  /**
   * De airco zoals het scherm hem tekent: met het doel van de coach erin als
   * die hem stuurt. Dat doel is wat de bewoner wil, ook als de airco uit
   * staat; de coach zet het erop zodra hij hem aanzet.
   */
  aircoSt_(id) {
    const st = stateOf(this.hass, id);
    const doel = this.aircoCoach_(id)?.rollen.doeltemperatuur;
    return doel ? metCoachDoel(st, stateOf(this.hass, doel)) : st;
  }

  /** De eenheid van temperatuur in deze Home Assistant. */
  eenheid_() {
    return this.hass?.config?.unit_system?.temperature ?? "°C";
  }

  /**
   * Onthoud wat er getikt is. `uitlopen` zet de klok op anderhalve minuut:
   * zo lang mag een airco in de cloud erover doen om het te melden. Daarna
   * geldt weer wat hij zelf zegt, ook als dat iets anders is.
   */
  wacht_(id, waarden, uitlopen = true) {
    const oud = this.kWacht_.get(id) ?? {};
    const nieuw = { ...oud, ...waarden };
    for (const [k, v] of Object.entries(nieuw)) if (v === undefined) delete nieuw[k];
    if (uitlopen) nieuw.tot = Date.now() + 90_000;
    else nieuw.tot ??= Date.now() + 90_000;
    this.kWacht_.set(id, nieuw);
    if (uitlopen) setTimeout(() => this.paintPagina_("klimaat"), 90_500);
    this.paintPagina_("klimaat");
  }

  /**
   * Wat er voor deze airco nog onderweg is. Wat de airco intussen zelf
   * meldt valt eraf; is de tijd om, dan alles.
   */
  wachtVan_(id, st) {
    const w = this.kWacht_.get(id);
    if (!w) return {};
    if (!st || Date.now() > w.tot) {
      this.kWacht_.delete(id);
      return {};
    }
    const a = st.attributes ?? {};
    const zelfde = (x, y) => Number.isFinite(Number(x)) && Math.abs(Number(x) - Number(y)) < 0.01;
    // Een doel dat nog getikt wordt (de timer loopt) blijft altijd staan.
    const tikt = this.kTimers_.has(id);
    if (!tikt && "doel" in w && zelfde(a.temperature, w.doel)) delete w.doel;
    if (!tikt && "laag" in w && zelfde(a.target_temp_low, w.laag)) delete w.laag;
    if (!tikt && "hoog" in w && zelfde(a.target_temp_high, w.hoog)) delete w.hoog;
    if ("stand" in w && st.state === w.stand) delete w.stand;
    if ("aan" in w && (st.state !== "off") === w.aan) delete w.aan;
    if ("ventilator" in w && a.fan_mode === w.ventilator) delete w.ventilator;
    if (Object.keys(w).length <= 1) {
      this.kWacht_.delete(id);
      return {};
    }
    return w;
  }

  /** Alleen de doelen uit wat er onderweg is. */
  doelWacht_(id, st) {
    const w = this.wachtVan_(id, st);
    const uit = {};
    for (const k of ["doel", "laag", "hoog"]) if (k in w) uit[k] = w[k];
    return uit;
  }

  /**
   * De airco zoals hij straks is: wat hij meldt, met daaroverheen wat er
   * getikt is en nog onderweg is. Alles op de pagina tekent hiervan, zodat
   * een getikte stand meteen oplicht.
   */
  aircoStraks_(id, st) {
    const w = this.wachtVan_(id, st);
    if (!st || !Object.keys(w).length) return { st, w };
    const a = { ...st.attributes };
    if ("doel" in w) a.temperature = w.doel;
    if ("laag" in w) a.target_temp_low = w.laag;
    if ("hoog" in w) a.target_temp_high = w.hoog;
    if ("ventilator" in w) a.fan_mode = w.ventilator;
    let state = st.state;
    if ("stand" in w) state = w.stand;
    else if (w.aan === false) state = "off";
    return { st: { ...st, state, attributes: a }, w };
  }

  openBericht_(id) {
    const item = this.nieuws_().find((n) => n.id === id);
    if (!item) return;
    const laag = this.$(".detail");
    this.text(".d-bron", item.bron ?? "");
    this.text(".d-titel", item.titel);
    this.text(".d-datum", relatieveTijd(item.datum && this.wand_(item.datum), this.nu_()));
    this.text(".d-tekst", item.tekst || "");
    const foto = this.$(".d-foto");
    foto.replaceChildren();
    this.plaatje_(foto, item);
    laag.classList.add("open");
  }

  sluitBericht_() {
    this.$(".detail")?.classList.remove("open");
  }

  /** De afbeelding bij een bericht van buiten, via zijn URL. Altijd; de schakelaar is weg. */
  plaatje_(vak, item) {
    if (item.afbeelding && /^https?:/.test(item.afbeelding)) {
      vak.innerHTML = `<img alt="" src="${escapeHtml(item.afbeelding)}" loading="lazy">`;
    }
  }

  nieuws_() {
    return nieuwsLijst(this.feeds_);
  }

  /**
   * Schrijf HTML in een vak, maar alleen als het anders is dan wat er de
   * vorige keer gewenst was. Daarna de foto's erin zetten.
   */
  vul_(vak, html, naFoto = true) {
    if (!vak) return false;
    const sleutel = vak;
    if (this.html_.get(sleutel) === html) return false;
    this.html_.set(sleutel, html);
    vak.innerHTML = html;
    if (naFoto) this.fotos_(vak);
    return true;
  }

  /** Foto's van medewerkers en plaatjes bij het nieuws in een zojuist getekend vak. */
  fotos_(wortel) {
    for (const el of wortel.querySelectorAll(".avatar[data-foto]:not([data-foto=''])")) this.avatar_(el);
    const lijst = this.nieuws_();
    for (const el of wortel.querySelectorAll(".bericht[data-id]")) {
      const item = lijst.find((n) => n.id === el.dataset.id);
      const foto = el.querySelector(".foto");
      if (item && foto && item.afbeelding) this.plaatje_(foto, item);
    }
  }

  /**
   * Eén foto in een avatar. Lukt het niet, dan krijgt hij `data-opnieuw` en
   * probeert `paint` het later nog eens, net als bij het logo (paintLogo_).
   */
  avatar_(el) {
    delete el.dataset.opnieuw;
    bestandUrl(this.hass, el.dataset.foto).then((url) => {
      if (!el.isConnected) return;
      if (url) el.innerHTML = `<img alt="" src="${url}">`;
      else el.dataset.opnieuw = "";
    });
  }

  /* ------------------------------------------------------------ paint */

  paint() {
    if (!this.$(".scherm")) return;
    this.paintUiterlijk_();
    this.paintRaster_();
    this.paintPaginas_();
    this.paintPagina_(this.pagina_);
    this.paintMerkje_();
    for (const el of this.$$(".avatar[data-opnieuw]")) this.avatar_(el);
  }

  paintUiterlijk_() {
    const s = this.stand_?.scherm ?? {};
    const scherm = this.$(".scherm");
    scherm.style.setProperty("--tone", s.accent || "var(--dac-accent-hi)");
    scherm.classList.toggle("licht", s.uiterlijk === "licht");
    scherm.classList.toggle("rond", (s.foto_vorm ?? "rond") === "rond");
    scherm.classList.toggle("stil", s.weer_animatie === false);
  }

  /**
   * Het logo in een vak; zonder logo blijft het vak leeg en dus onzichtbaar.
   *
   * Lukte het ophalen niet, dan gaat de wens eraf, zodat een volgende `paint`
   * het opnieuw probeert. Tot 0.61.0 bleef hij staan, en dan kwam het logo pas
   * terug als de pagina herlaadde: op een iPad in kioskmodus nooit.
   */
  paintLogo_(logo, logoId) {
    if (!logo || logo.dataset.wens === logoId) return;
    logo.dataset.wens = logoId;
    logo.classList.remove("beeld");
    logo.textContent = "";
    if (logoId) {
      bestandUrl(this.hass, logoId).then((url) => {
        if (logo.dataset.wens !== logoId) return;
        if (!url) {
          delete logo.dataset.wens;
          return;
        }
        logo.innerHTML = `<img alt="" src="${url}">`;
        logo.classList.add("beeld");
      });
    }
  }

  paintKlok_() {
    const nu = this.nu_();
    for (const el of this.$$(".klok")) this.text(el, klok(nu));
    for (const el of this.$$(".datum")) this.text(el, datumLang(nu));
  }

  /** Alle blokken van het welkomscherm, op hun plek in het raster. */
  paintRaster_() {
    const raster = this.$(".raster");
    if (!raster || !this.stand_) return;
    const indeling = this.stand_.indeling?.blokken?.length ? this.stand_.indeling : standaardIndeling();
    const nu = isoDatumTijd(this.nu_());
    const stand = this.standNu_();
    const wens = new Map();
    for (const blok of indeling.blokken) {
      if (!BLOK_INFO[blok.soort]) continue;
      if (blokOntbreekt(blok.soort, stand, this.feeds_, nu, { energieDashboard: this.heeftDashboard_() })) continue;
      wens.set(blok.id, blok);
    }
    // Blokken die weg zijn: weg. Blokken die er nog niet zijn: erbij.
    for (const el of [...raster.children]) {
      if (!wens.has(el.dataset.id)) {
        this.html_.delete(el.querySelector(".bi"));
        el.remove();
      }
    }
    for (const blok of wens.values()) {
      let el = raster.querySelector(`.blok[data-id="${CSS.escape(blok.id)}"]`);
      if (!el) {
        el = document.createElement("div");
        el.className = `blok ${blok.soort}`;
        el.dataset.id = blok.id;
        el.dataset.soort = blok.soort;
        el.innerHTML = `${this.htmlKop_(blok.soort)}<div class="bi"></div>`;
        raster.appendChild(el);
      }
      const area = `${blok.y + 1} / ${blok.x + 1} / span ${blok.h} / span ${blok.w}`;
      if (el.style.gridArea !== area) el.style.gridArea = area;
      el.classList.toggle("klein", blok.h === 1);
      // De maat van het blok bepaalt hoe groot alles erin is (zie de CSS
      // bij .blok).
      const b = String(blokSchaal(blok.soort, blok.w, blok.h));
      if (el.style.getPropertyValue("--b") !== b) el.style.setProperty("--b", b);
      this.paintBlok_(el, blok);
    }
    this.pasAlleBij_();
  }

  /**
   * Wat niet in een blok past, gaat eruit -- en de kop zegt hoeveel er meer
   * is. Een tegel die half onder de rand verdwijnt leest als kapot; gemeten
   * op 10 september 2026 met vijf tegels in een blok van drie rijen, waarvan
   * de vijfde op de helft was afgesneden.
   */
  pasAlleBij_() {
    // Niet meten terwijl een pagina openstaat: het raster is dan `display:
    // none`, elke maat is nul, en alles zou verborgen worden (zie `gaNaar_`).
    const raster = this.$(".raster");
    if (!raster || !raster.getBoundingClientRect().height) return;
    for (const el of raster.querySelectorAll(".blok")) this.pasBij_(el);
  }

  pasBij_(el) {
    const bi = el.querySelector(".bi");
    if (!bi) return;
    // Eerst alles terug op de eigen maat, anders meet je de vorige keer.
    el.style.removeProperty("--pas");
    const onder = () => bi.getBoundingClientRect().bottom - parseFloat(getComputedStyle(bi).paddingBottom);
    // De uurvoorspelling in het weerblok: past hij net niet, dan alles in
    // het blok iets kleiner (tot 72%) zodat hij erbij past; pas daarna weg.
    // In een blok van 2×2 viel hij er altijd net af en bleef de onderste
    // helft leeg; gemeld op 10 september 2026: "bij weer mag er ook wel de
    // uurverwachting onder, nu is de kaart zo leeg."
    const uren = bi.querySelector(".uren");
    if (uren) {
      uren.hidden = false;
      const boven = bi.getBoundingClientRect().top + parseFloat(getComputedStyle(bi).paddingTop);
      const nodig = uren.getBoundingClientRect().bottom - boven;
      const ruimte = onder() - boven;
      if (nodig > ruimte + 1 && ruimte / nodig >= 0.72) el.style.setProperty("--pas", (ruimte / nodig).toFixed(3));
      uren.hidden = uren.getBoundingClientRect().bottom > onder() + 1;
    }
    const lijst = bi.querySelector(".tegels, .n-lijst, .lampen, .aircos, .rlijst, .afspraken, .ot, .vj-lijst, .af-lijst");
    if (!lijst) return;
    const kinderen = [...lijst.children];
    for (const kind of kinderen) kind.hidden = false;
    let verborgen = 0;
    if (lijst.matches(".af-lijst")) {
      // De afvalkalender: het vlak met de eerstvolgende blijft altijd, de rijen
      // eronder alleen zolang ze heel passen. In een blok van één rij hoog stond
      // de tweede bak half onder de rand (gemeld op 23 november 2026).
      lijst.hidden = false;
      for (const kind of kinderen) {
        if (kind.getBoundingClientRect().bottom > onder() + 1) {
          kind.hidden = true;
          verborgen += 1;
        }
      }
      lijst.hidden = verborgen === kinderen.length;
    } else if (lijst.matches(".ot")) {
      // Eerst de week dag voor dag. Valt daar iets van weg, dan de dagen met
      // dezelfde tijden samen (".ot.kort", als die er is), en pas als ook dat
      // niet past valt er onderaan iets weg.
      const kort = bi.querySelector(".ot.kort");
      lijst.hidden = false;
      if (kort) kort.hidden = true;
      verborgen = this.pasOt_(el, lijst, onder);
      if (verborgen && kort) {
        el.style.removeProperty("--pas");
        for (const kind of kinderen) kind.hidden = false;
        lijst.hidden = true;
        kort.hidden = false;
        verborgen = this.pasOt_(el, kort, onder);
      }
    } else {
      // Een lijst van tegels: tellen hoeveel rijen er passen, een tikje
      // kleiner als er dan net een rij bij kan, en de rijen die er staan
      // over de hoogte uitsmeren (zie pasLijst en de CSS bij .bi > .tegels).
      //
      // Meten op de EIGEN maat: zolang de lijst flex: 1 is, met een vaste
      // hoogte uit het blok, maakt Chrome zijn automatische rijen zo hoog
      // als er past en niet zo hoog als de inhoud (gemeten op 10 september
      // 2026: lampen van 17px met een chip van 31px erin). Dus even
      // flex: none, meten, en daarna terug.
      lijst.style.gridTemplateRows = "";
      lijst.style.flex = "0 0 auto";
      const meet = () => {
        const stijl = getComputedStyle(lijst);
        const gap = parseFloat(stijl.rowGap) || 0;
        const kolommen = stijl.gridTemplateColumns.split(" ").filter(Boolean).length || 1;
        const hoogte = Math.max(0, ...kinderen.map((k) => k.getBoundingClientRect().height));
        const beschikbaar = onder() - lijst.getBoundingClientRect().top;
        return pasLijst({ beschikbaar, hoogte, gap, aantal: kinderen.length, kolommen });
      };
      el.classList.remove("dicht", "halfdicht");
      let uit = meet();
      // Passen de gewone tegels niet allemaal, dan eerst halfdicht (de status
      // blijft) en pas daarna dicht -- en alleen als er dan ook echt meer in
      // gaan.
      if (!el.classList.contains("klein") && lijst.matches(".tegels, .lampen, .aircos, .rlijst") && uit.tonen < kinderen.length) {
        let vorm = "";
        for (const probeer of ["halfdicht", "dicht"]) {
          if (uit.tonen >= kinderen.length) break;
          el.classList.remove("dicht", "halfdicht");
          el.classList.add(probeer);
          const m = meet();
          if (m.tonen > uit.tonen) {
            uit = m;
            vorm = probeer;
          }
        }
        el.classList.remove("dicht", "halfdicht");
        if (vorm) el.classList.add(vorm);
      }
      lijst.style.flex = "";
      if (uit.pas < 1) el.style.setProperty("--pas", String(uit.pas));
      kinderen.forEach((kind, i) => {
        kind.hidden = i >= uit.tonen;
      });
      verborgen = kinderen.length - uit.tonen;
      if (uit.rijen > 0) lijst.style.gridTemplateRows = `repeat(${uit.rijen}, minmax(0, 1fr))`;
    }
    const meer = Number(el.dataset.meer ?? 0) + verborgen;
    const sub = el.querySelector(".bk-sub");
    if (!sub) return;
    const basis = sub.dataset.basis ?? "";
    this.text(sub, meer > 0 ? `${basis ? `${basis} · ` : ""}${t("nog {n}", { n: meer })}` : basis);
  }

  /**
   * De openingstijden zijn geen lijst van tegels. Passen de regels net niet,
   * dan alles iets kleiner (tot 72%); pas daarna valt er onderaan iets weg.
   * Geeft terug hoeveel regels er weg zijn gevallen.
   */
  pasOt_(el, ot, onder) {
    const kinderen = [...ot.children];
    for (const kind of kinderen) kind.hidden = false;
    const laatste = kinderen[kinderen.length - 1];
    const nodig = laatste ? laatste.getBoundingClientRect().bottom - ot.getBoundingClientRect().top : 0;
    const ruimte = onder() - ot.getBoundingClientRect().top;
    if (nodig > ruimte && ruimte / nodig >= 0.72) el.style.setProperty("--pas", (ruimte / nodig).toFixed(3));
    let weg = 0;
    for (const kind of kinderen) {
      if (kind.getBoundingClientRect().bottom > onder() + 1) {
        kind.hidden = true;
        weg += 1;
      }
    }
    return weg;
  }

  htmlKop_(soort) {
    const info = BLOK_INFO[soort];
    if (soort === "welkom") return "";
    if (info.pagina) {
      return `<button class="bk" type="button" data-pagina="${info.pagina}">
        <span class="bk-ico">${icoon(info.icoon)}</span><span class="bk-titel">${info.naam}</span><span class="bk-sub"></span>
        <span class="bk-meer"><span class="txt">${escapeHtml(meerTekst(soort, this.stand_))}</span>${resolve("chevronRight")}</span>
      </button>`;
    }
    return `<div class="bk"><span class="bk-ico">${icoon(info.icoon)}</span><span class="bk-titel">${info.naam}</span><span class="bk-sub"></span></div>`;
  }

  paintBlok_(el, blok) {
    const bi = el.querySelector(".bi");
    const sub = el.querySelector(".bk-sub");
    // De kop wordt één keer gebouwd; de tekst van de knop kan met de stand
    // veranderen (zie meerTekst).
    const meer = el.querySelector(".bk-meer .txt");
    if (meer) this.text(meer, meerTekst(blok.soort, this.stand_));
    const zet = (html, tekst = "") => {
      this.vul_(bi, html);
      if (sub) {
        sub.dataset.basis = tekst;
        this.text(sub, tekst);
      }
    };
    const aantal = Number(blok.aantal) || 0;
    const kolommen = (w) => (w >= 4 ? "kol-3" : w >= 2 ? "" : "kol-1");
    switch (blok.soort) {
      case "welkom": {
        // Het welkomblok draagt sinds ronde 4 ook de klok en de datum; er is
        // geen kop meer boven het raster. Wat er verder in staat kiest de
        // receptie: het logo en een tekst. De regel met de openingstijd van
        // vandaag is er sinds 0.62.1 uit, op zijn woord van 12 oktober 2026:
        // "in het welkoms blok niet de openeingstijd laten zien dat moet puur
        // in openingstijden blok".
        const s = this.stand_?.scherm ?? {};
        const tekst = s.welkom_tekst ?? t("Welkom");
        const logo = s.logo_verbergen !== true && s.logo ? `<div class="logo" data-logo="${escapeHtml(s.logo)}"></div>` : "";
        const regels = tekst ? `<div class="welkomtekst">${escapeHtml(tekst)}</div>` : "";
        // De tijd zelf staat NIET in deze html: die schrijft paintKlok_ elke
        // minuut in de bestaande elementen, zodat het blok (en het logo erin)
        // niet elke minuut opnieuw getekend wordt.
        const klokHtml = `<div class="w-klok"><div class="klok">--:--</div><div class="datum"></div></div>`;
        // Ook als de html gelijk bleef: een logo dat de vorige keer niet
        // opgehaald kon worden krijgt zo een nieuwe kans (zie paintLogo_).
        this.vul_(bi, `${logo}${klokHtml}${regels ? `<div class="w-tekstvak">${regels}</div>` : ""}`, false);
        const vak = bi.querySelector(".logo[data-logo]");
        if (vak) this.paintLogo_(vak, vak.dataset.logo);
        this.paintKlok_();
        break;
      }
      case "weer": {
        zet(this.htmlWeerNu_() + (blok.h >= 2 ? this.htmlUren_(blok.w >= 3 ? 6 : 4) : ""));
        break;
      }
      case "energie": {
        zet(this.htmlEnergie_(false, blok.h === 1), "");
        break;
      }
      case "mededeling": {
        const lijst = actieveMededelingen(this.stand_?.mededelingen, isoDatumTijd(this.nu_()));
        if (!lijst.length) {
          clearInterval(this.mTimer_);
          zet(`<div class="leeg">${t("Er zijn op dit moment geen mededelingen.")}</div>`, "");
          break;
        }
        const slides = lijst.map((m) => `<div class="m-slide"><div class="m-tekst">${escapeHtml(m.tekst)}</div></div>`).join("");
        const stippen = lijst.length > 1 ? `<div class="m-stippen">${lijst.map((_, k) => `<span class="${k === 0 ? "nu" : ""}"></span>`).join("")}</div>` : "";
        if (this.vul_(bi, `<div class="m-baan">${slides}</div>${stippen}`, false)) {
          // Nieuwe inhoud: vooraan beginnen, en de klok opnieuw.
          const baan = bi.querySelector(".m-baan");
          if (baan) {
            baan.scrollLeft = 0;
            this.mededelingTeller_(baan);
          }
          this.mededelingStart_();
        } else if (sub) {
          const baan = bi.querySelector(".m-baan");
          if (baan) this.mededelingTeller_(baan);
        }
        break;
      }
      case "openingstijden": {
        const p = this.stand_?.praktijk ?? {};
        const nu = this.nu_();
        const regels = openingsRegels(p, nu);
        // Twee kolommen als het blok breed is en laag: maandag t/m donderdag
        // links, de rest rechts. Het raster vult van links naar rechts, dus
        // herordenen.
        // Twee kolommen alleen als het blok er breed genoeg voor is; in een
        // laag blok van twee kolommen breed liepen de tijden over elkaar
        // (gemeten op 10 september 2026 op 1194 px). Laag en smal: één kolom,
        // kleiner, en wat niet past valt onderaan weg.
        const twee = blok.w >= 3;
        // In twee kolommen is er geen plek voor spaties rond de streepjes.
        const compact = (tekst) => (twee ? tekst.replace(/ – /g, "–").replace(/, /g, " · ") : tekst);
        const regel = (r, naam) =>
          `<div class="${r.vandaag ? "vandaag" : ""} ${r.tekst === t("gesloten") ? "dicht" : ""}"><span>${escapeHtml(naam)}${
            r.reden ? ` · ${escapeHtml(r.reden)}` : ""
          }</span><span class="num">${escapeHtml(compact(r.tekst))}</span></div>`;
        const lijst = (rijen, naam, klasse) =>
          `<div class="ot ${klasse} ${twee ? "twee" : ""} ${blok.h <= 2 ? "compact" : ""}">${(twee ? kolomVolgorde(rijen) : rijen)
            .map((r) => regel(r, naam(r)))
            .join("")}</div>`;
        // De week dag voor dag, en daarnaast dezelfde week met de dagen die
        // gelijk zijn samen. pasBij_ kiest: de dagen als ze passen, anders de
        // groepen. Zo staat elke dag erop, ook in een blok van één rij.
        const groepen = openingsGroepen(regels);
        const kort = groepen.length < regels.length ? lijst(groepen, (g) => (twee ? g.kort : g.naam), "kort") : "";
        zet(lijst(regels, (r) => (twee ? dagNaam(r.dag, "short") : r.naam), "lang") + kort, openingKop(p, nu));
        break;
      }
      case "verjaardagen": {
        const lijst = komendeVerjaardagen(this.stand_?.verjaardagen, this.nu_());
        const tonen = aantal > 0 ? lijst.slice(0, aantal) : lijst;
        el.dataset.meer = String(lijst.length - tonen.length);
        const jarig = lijst.filter((v) => v.dagen === 0).length;
        zet(
          tonen.length ? `<div class="vj-lijst">${tonen.map((v) => this.htmlVerjaardag_(v)).join("")}</div>` : `<div class="leeg">${t("Geen verjaardagen.")}</div>`,
          jarig ? t("{n} vandaag jarig", { n: jarig }) : ""
        );
        break;
      }
      case "aanwezig": {
        const personen = this.stand_?.personen ?? [];
        const gesorteerd = aanwezigEerst(personen);
        const tonen = aantal > 0 ? gesorteerd.slice(0, aantal) : gesorteerd;
        const rest = gesorteerd.length - tonen.length;
        const html = `<div class="tegels ${kolommen(blok.w)}">${tonen.map((p) => this.htmlPersoon_(p)).join("")}</div>`;
        const teller =
          this.stand_?.scherm?.aanwezig_teller !== false
            ? t("{n} van {totaal}", { n: personen.filter((p) => p.aanwezig).length, totaal: personen.length })
            : "";
        el.dataset.meer = String(rest);
        zet(html, teller);
        break;
      }
      case "nieuws": {
        const lijst = this.nieuws_();
        const tonen = aantal > 0 ? lijst.slice(0, aantal) : lijst;
        const html = tonen.length
          ? `<div class="n-lijst">${tonen.map((n) => this.htmlBericht_(n)).join("")}</div>`
          : `<div class="leeg">${t("Er is op dit moment geen nieuws.")}</div>`;
        el.dataset.meer = String(lijst.length - tonen.length);
        zet(html, "");
        break;
      }
      case "verlichting": {
        const lampen = this.installatie_().verlichting;
        const tonen = aantal > 0 ? lampen.slice(0, aantal) : lampen;
        el.dataset.meer = String(lampen.length - tonen.length);
        zet(`<div class="lampen ${kolommen(blok.w)}">${tonen.map((l) => this.htmlLamp_(l)).join("")}</div>`, "");
        break;
      }
      case "klimaat": {
        // Een airco-tegel heeft een getal rechts, en dat past niet twee keer
        // naast elkaar in een blok van twee breed. Dus pas vanaf drie breed
        // twee kolommen, en vanaf vijf drie.
        const aircos = this.installatie_().klimaat;
        const tonen = aantal > 0 ? aircos.slice(0, aantal) : aircos;
        el.dataset.meer = String(aircos.length - tonen.length);
        const kol = blok.w >= 5 ? "kol-3" : blok.w >= 3 ? "" : "kol-1";
        zet(`<div class="aircos ${kol}">${tonen.map((a) => this.htmlAirco_(a)).join("")}</div>`, "");
        break;
      }
      case "ruimtes": {
        // Zelfde maat als de airco's: pas vanaf drie breed twee kolommen.
        const ruimtes = this.installatie_().ruimtes;
        const tonen = aantal > 0 ? ruimtes.slice(0, aantal) : ruimtes;
        el.dataset.meer = String(ruimtes.length - tonen.length);
        const nu = this.nu_();
        const statussen = ruimtes
          .filter((r) => this.ruimteAfspraken_.has(r.entity))
          .map((r) => ruimteStatus(this.ruimteAfspraken_.get(r.entity), nu));
        const kol = blok.w >= 5 ? "kol-3" : blok.w >= 3 ? "" : "kol-1";
        zet(`<div class="rlijst ${kol}">${tonen.map((r) => this.htmlRuimte_(r, nu)).join("")}</div>`, vrijTeller(statussen));
        break;
      }
      case "wifi":
        zet(this.htmlWifi_(false), "");
        break;
      case "agenda": {
        const lijst = this.afspraken_;
        const tonen = aantal > 0 ? lijst.slice(0, aantal) : lijst;
        el.dataset.meer = String(lijst.length - tonen.length);
        zet(
          tonen.length ? `<div class="afspraken">${tonen.map((ev) => this.htmlAfspraak_(ev)).join("")}</div>` : `<div class="leeg">${t("Geen afspraken vandaag.")}</div>`,
          lijst.length ? t("{n} vandaag", { n: lijst.length }) : ""
        );
        break;
      }
      case "afval": {
        const lijst = this.afvalLijst_();
        const komend = afvalKomend(lijst);
        if (!komend.length) {
          zet(`<div class="leeg">${t("Geen ophaaldata gevonden.")}</div>`, "");
          break;
        }
        // De eerstvolgende krijgt het vlak; de rest is een rij. Dat is dezelfde
        // vorm als op de afvalkaart, en om dezelfde reden: je wilt in één
        // oogopslag zien wat er MORGEN uit moet, niet vier gelijke vakjes.
        // Komen er twee op die dag, dan staan ze samen in het vlak.
        const eerst = eersteOphaaldag(komend, (r) => r.dagen);
        const rest = komend.filter((r) => !eerst.includes(r));
        zet(
          `<div class="af">
            ${this.htmlAfvalEerst_(eerst)}
            ${rest.length ? `<div class="af-lijst">${rest.map((r) => this.htmlAfvalRij_(r)).join("")}</div>` : ""}
          </div>`,
          "",
        );
        break;
      }
      default:
        zet("");
    }
  }

  /* ------------------------------------------------------------ afval */

  /**
   * De bakken, uit de sensoren die de installateur koos.
   *
   * De naam komt uit Home Assistant en wordt samen met de andere ingekort: wat
   * elke bak in zijn naam deelt ("Afval ", "Mijn gemeente ") is geen
   * informatie. Zie afval-namen.js -- dezelfde behandeling als op de kaart.
   */
  afvalLijst_() {
    const gekozen = this.installatie_().afval ?? [];
    if (!gekozen.length) return [];
    // Een agenda wordt per soort een bak, met een nagebootste toestand (zie afval-agenda.js).
    const bakken = this.afvalBron_?.bakken(this.nu_());
    const staten = new Map([...(bakken?.values() ?? [])].flat().map((b) => [b.id, staatVan(b)]));
    return afvalLijst(
      vouwUit(gekozen, bakken),
      (id) => staten.get(id) ?? stateOf(this.hass, id),
      (id) => staten.get(id)?.attributes.friendly_name ?? attrsOf(this.hass, id).friendly_name ?? id,
      this.nu_()
    );
  }

  /**
   * De kleur van een bak.
   *
   * Hier draagt de kleur de IDENTITEIT van de fractie en niet het accent van
   * het scherm. Dat is de uitzondering die op de afvalkaart ook geldt: grijs
   * naast groen naast oranje is het enige waaraan je ziet welke bak er
   * woensdag uit moet. Op naam, want de sensor zegt het niet.
   */
  afvalKleur_(naam) {
    const n = String(naam ?? "").toLowerCase();
    if (/gft|groen|tuin|organisch/.test(n)) return "#3e8a3e";
    if (/pmd|plastic|verpakking|blik|drank/.test(n)) return "#d99a1e";
    if (/papier|karton|oud ?papier/.test(n)) return "#2f6fc4";
    if (/textiel|kleding/.test(n)) return "#9b59b6";
    if (/kerst|boom/.test(n)) return "#2e7d4f";
    if (/glas/.test(n)) return "#2aa198";
    return "#7b7b74";
  }

  /**
   * De bakken van de eerstvolgende ophaaldag, met het vlak eromheen.
   *
   * Eén bak: het vlak in zijn kleur. Twee of meer: elk icoon in zijn eigen
   * kleur en het vlak neutraal, want de kleur van de eerste zou de tweede
   * wegdrukken. Zie afval-logica.js.
   */
  htmlAfvalEerst_(rijen) {
    const rij = rijen?.[0];
    if (!rij) return "";
    const dagen = rij.dagen ?? 0;
    const groot = dagen === 0 ? t("vandaag") : dagen === 1 ? t("morgen") : String(dagen);
    const onder = dagen > 1 ? t("dagen") : "";
    // Rechts staat "morgen"; links hoort dan de DATUM te staan en niet nog een
    // keer hetzelfde woord. Bij een bak die verder weg is zegt relativeDay al
    // een dag met een datum, en dan is dat precies goed.
    const regel = dagen <= 1 && rij.datum ? shortDate(rij.datum) : afvalWanneer(rij, this.nu_());
    const vlak = rijen.length > 1 ? "var(--dac-ink-3)" : this.afvalKleur_(rij.naam);
    const iconen = rijen
      .map((r) => `<span class="af-ico" style="--bak:${this.afvalKleur_(r.naam)}">${resolve("bin")}</span>`)
      .join("");
    return `<div class="af-eerst" style="--bak:${vlak}">
      <span class="af-icos">${iconen}</span>
      <span class="af-t">
        <span class="af-n">${escapeHtml(opsomming(rijen.map((r) => r.naam)))}</span>
        <span class="af-w">${escapeHtml(regel)}</span>
      </span>
      <span class="af-d"><span>${escapeHtml(groot)}</span>${onder ? `<span class="af-w">${onder}</span>` : ""}</span>
    </div>`;
  }

  /**
   * Alle ophalingen per maand, op de pagina (0.137.0). Gevraagd op 23 november 2026: "als ik op de
   * kalender klik dat ik heel de afvalkalender kan zien". Alleen met een agenda als bron; een
   * afvalsensor kent alleen de volgende datum, en die staat er al boven.
   */
  htmlAfvalKalender_(kalender) {
    const taal = locale();
    const hoofd = (s) => s.charAt(0).toLocaleUpperCase(taal) + s.slice(1);
    let eerste = true;
    const maanden = perMaand(kalender).map((m) => {
      const dagen = m.dagen.map((d) => {
        const html = `<div class="af-kd" data-eerst="${eerste}">
          <span class="af-kd-d">${escapeHtml(d.dag.toLocaleDateString(taal, { weekday: "short", day: "numeric" }))}</span>
          <span class="af-kd-s">${d.soorten.map((s) => `<span class="af-kd-b" style="--bak:${this.afvalKleur_(s)}"><i></i>${escapeHtml(s)}</span>`).join("")}</span>
        </div>`;
        eerste = false;
        return html;
      });
      return `<section class="af-maand">
        <div class="af-maand-n">${escapeHtml(hoofd(m.maand.toLocaleDateString(taal, { month: "long", year: "numeric" })))}</div>
        ${dagen.join("")}
      </section>`;
    });
    return `<div class="af-kal-kop">${t("Alle ophalingen")}</div><div class="af-kal">${maanden.join("")}</div>`;
  }

  /** Een gewone regel in de lijst. */
  htmlAfvalRij_(rij, voluit = false) {
    const ver = (rij.dagen ?? 0) > 21;
    return `<div class="af-rij" data-stil="${ver}" style="--bak:${this.afvalKleur_(rij.naam)}">
      <i></i>
      <span class="af-n">${escapeHtml(rij.naam)}</span>
      <span class="af-w">${escapeHtml(afvalWanneer(rij, this.nu_()))}${voluit && rij.dagen > 1 ? ` · ${t("over {n} dagen", { n: rij.dagen })}` : ""}</span>
    </div>`;
  }

  /* ------------------------------------------------------------ stukjes html */

  /*
   * De klok van Home Assistant, niet die van het toestel (sinds 0.105.0; zie src/wandklok.js). Elk "nu" in deze kaart is een
   * wandtijd. Een tijdstip met tijdzone gaat erin met wand_, en wat naar Home Assistant gaat eruit met echt_.
   */
  nu_() {
    return naarWand(new Date(), this.hass?.config?.time_zone);
  }

  wand_(tijdstip) {
    return naarWand(new Date(tijdstip), this.hass?.config?.time_zone);
  }

  echt_(wand) {
    return vanWand(wand, this.hass?.config?.time_zone);
  }

  /** Vandaag van middernacht tot middernacht in de tijd van Home Assistant, als echte tijdstippen (ms). */
  dagVenster_() {
    const w = dagVenster(this.nu_().getTime());
    return { van: this.echt_(new Date(w.van)).getTime(), tot: this.echt_(new Date(w.tot)).getTime() };
  }

  nacht_() {
    return stateOf(this.hass, "sun.sun")?.state === "below_horizon";
  }

  htmlVerjaardag_(v) {
    const sub =
      v.dagen === 0
        ? v.leeftijd
          ? t("Vandaag jarig · wordt {n}", { n: v.leeftijd })
          : t("Vandaag jarig")
        : v.leeftijd
          ? t("wordt {n}", { n: v.leeftijd })
          : "";
    return `<div class="vj ${v.dagen === 0 ? "vandaag" : ""}">
      <div class="vj-ico">${ICOON.cake}</div>
      <div class="vj-tekst"><div class="vj-naam">${escapeHtml(v.naam)}</div>${sub ? `<div class="vj-sub">${escapeHtml(sub)}</div>` : ""}</div>
      <div class="vj-wanneer">${escapeHtml(v.wanneer)}</div>
    </div>`;
  }

  /**
   * Het laatst bekende weer als de weerentiteit nu niets zegt, of null. Ontbreekt het nog, dan vragen we het de server,
   * hooguit eens per halve minuut: deze functie draait bij elke keer tekenen.
   */
  weerTerugval_() {
    const entiteit = this.installatie_().weer;
    const st = stateOf(this.hass, entiteit);
    if (st && st.state !== "unavailable" && st.state !== "unknown") {
      this.weerLaatst_ = null;
      return null;
    }
    if (this.weerLaatst_?.entiteit === entiteit) return this.weerLaatst_;
    if (entiteit && this.hass?.connection && Date.now() - this.weerLaatstGevraagd_ > 30000) {
      this.weerLaatstGevraagd_ = Date.now();
      haalWeerLaatst(this.hass)
        .then((r) => {
          this.weerLaatst_ = r?.laatst ?? null;
          if (this.weerLaatst_) {
            this.paintRaster_();
            this.paintPagina_("weer");
          }
        })
        .catch(() => {
          // Na een herstart kent Home Assistant het commando even niet; de volgende keer tekenen vraagt het opnieuw.
        });
    }
    return null;
  }

  htmlWeerNu_() {
    const entiteit = this.installatie_().weer;
    const laatst = this.weerTerugval_();
    // Valt de weerentiteit weg, dan het weer dat de server het laatst zag, met wanneer dat was.
    const st = laatst ? { entity_id: entiteit, state: laatst.nu.state, attributes: laatst.nu } : stateOf(this.hass, entiteit);
    const a = laatst ? laatst.nu : attrsOf(this.hass, entiteit);
    const temp = a.temperature;
    const delen = [];
    if (st) delen.push(WEER_NAAM[st.state] ? t(WEER_NAAM[st.state]) : localizeState(this.hass, st));
    if (typeof a.humidity === "number") delen.push(t("{pct}% vochtig", { pct: Math.round(a.humidity) }));
    if (typeof a.wind_speed === "number") delen.push(`${t("wind")} ${fmtNumber(this.hass, a.wind_speed, 0)} ${a.wind_speed_unit ?? "km/h"}`);
    if (laatst) delen.push(t("bijgewerkt {wanneer}", { wanneer: relatieveTijd(this.wand_(laatst.tijd), this.nu_()) }));
    return `<div class="w-nu"><div class="w-icoon">${weerAnimatie(st?.state, this.nacht_())}</div><div><div class="temp">${
      typeof temp === "number" ? `${fmtNumber(this.hass, temp, 0)}°` : "--°"
    }</div><div class="w-tekst">${escapeHtml(delen.join(" · "))}</div></div></div>`;
  }

  htmlUren_(n) {
    const nu = Date.now();
    const uren = this.uren_.length ? this.uren_ : (this.weerTerugval_()?.uren ?? []);
    const komende = uren.filter((f) => new Date(f.datetime).getTime() > nu - 30 * 60000).slice(0, n);
    if (!komende.length) return "";
    return `<div class="uren" style="grid-template-columns: repeat(${komende.length}, minmax(0, 1fr))">${komende
      .map((f) => {
        const tijd = this.wand_(f.datetime);
        return `<div class="uur"><span class="u">${klok(tijd)}</span>${weerAnimatie(f.condition, tijd.getHours() < 7 || tijd.getHours() >= 21)}<span class="t">${
          typeof f.temperature === "number" ? `${Math.round(f.temperature)}°` : "--"
        }</span></div>`;
      })
      .join("")}</div>`;
  }

  htmlDagen_() {
    const nu = this.nu_();
    const dagen = (this.dagen_.length ? this.dagen_ : (this.weerTerugval_()?.dagen ?? [])).slice(0, 7);
    if (!dagen.length) return "";
    return `<div class="dagen">${dagen
      .map((f) => {
        const d = this.wand_(f.datetime);
        return `<div class="dag"><span class="u">${escapeHtml(dagKort(d, nu))}</span>${weerAnimatie(f.condition)}<span class="t">${
          typeof f.temperature === "number" ? `${Math.round(f.temperature)}°` : "--"
        }</span>${typeof f.templow === "number" ? `<span class="t2">${Math.round(f.templow)}°</span>` : ""}</div>`;
      })
      .join("")}</div>`;
  }

  htmlPersoon_(p) {
    return `<div class="persoon ${p.aanwezig ? "aan" : ""}" role="button" tabindex="0" data-id="${escapeHtml(p.id)}">
      <div class="avatar" data-foto="${escapeHtml(p.foto ?? "")}">${escapeHtml(p.initialen || "?")}</div>
      <div class="p-tekst">
        <div class="p-naam">${escapeHtml(p.naam)}</div>
        ${p.functie ? `<div class="p-functie">${escapeHtml(p.functie)}</div>` : ""}
        <div class="p-status">${p.aanwezig ? t("Aanwezig") : t("Afwezig")}</div>
      </div>
    </div>`;
  }

  htmlBericht_(n, groot = false) {
    const bron = n.bron ?? "";
    return `<div class="bericht" role="button" tabindex="0" data-id="${escapeHtml(n.id)}">
      <div class="foto"></div>
      <div class="b-tekst">
        <div class="b-bron">${escapeHtml(bron)}${n.datum ? ` · ${escapeHtml(relatieveTijd(this.wand_(n.datum), this.nu_()))}` : ""}</div>
        <div class="b-titel">${escapeHtml(n.titel)}</div>
        ${groot && n.tekst ? `<div class="b-samenvatting">${escapeHtml(n.tekst)}</div>` : ""}
      </div>
    </div>`;
  }

  htmlLamp_(lamp) {
    const id = lamp.entity;
    const st = stateOf(this.hass, id);
    const a = st?.attributes ?? {};
    const aan = isOn(st);
    const dood = !st || st.state === "unavailable";
    const rgb = a.rgb_color;
    const kleur = aan && Array.isArray(rgb) && !(rgb[0] > 240 && rgb[1] > 240 && rgb[2] > 240) ? `rgb(${rgb.join(",")})` : "";
    const status = dood
      ? t("Niet bereikbaar")
      : aan
        ? helderheidProcent(a.brightness) != null
          ? t("Aan · {pct}%", { pct: helderheidProcent(a.brightness) })
          : t("Aan")
        : t("Uit");
    // De naam uit het beheer gaat voor; de receptie mag hem daar wijzigen.
    const naam = lamp.naam || a.friendly_name || id;
    return `<div class="lamp ${aan ? "aan" : ""} ${dood ? "dood" : ""}" role="button" tabindex="0" data-id="${escapeHtml(id)}" style="${kleur ? `--lampkleur:${kleur}` : ""}">
      <div class="chip">${resolve("bulb")}</div>
      <div class="l-tekst"><div class="l-naam">${escapeHtml(naam)}</div><div class="l-status">${status}</div></div>
    </div>`;
  }

  /**
   * Eén airco op het welkomscherm: de naam, wat er ingesteld is, en rechts
   * groot de temperatuur in de ruimte. Gevraagd op 13 oktober 2026: "op de
   * ipad moet gewoon de room temp en de ingestelde temp laten zien".
   */
  htmlAirco_(item) {
    const id = item.entity;
    const st = this.aircoSt_(id);
    const s = aircoStand(st);
    const doel = doelTekst(s, (n) => graden(n));
    const status = !s.beschikbaar ? t("Niet bereikbaar") : !s.aan ? t("Uit") : doel ? t("Ingesteld {doel}", { doel }) : statusTekst(s);
    const naam = item.naam || st?.attributes?.friendly_name || id;
    const nu = s.huidig == null ? "" : `${fmtNumber(this.hass, s.huidig, 1)}°`;
    return `<div class="airco" data-soort="${s.soort}" role="button" tabindex="0" data-airco="${escapeHtml(id)}" aria-label="${escapeHtml(`${naam}: ${nu || t("geen meting")}, ${status}`)}">
      <div class="chip">${resolve(SOORT_ICOON[s.soort] ?? "airco")}</div>
      <div class="k-tekst"><div class="k-naam">${escapeHtml(naam)}</div><div class="k-status">${escapeHtml(status)}</div></div>
      <div class="k-nu">${nu}</div>
    </div>`;
  }

  /**
   * Eén airco op de klimaatpagina, om te bedienen. Zonder `bedienen` staan
   * er geen knoppen: dan is het een paneel om te kijken.
   */
  htmlAircoPaneel_(item, bedienen) {
    const id = item.entity;
    const echt = this.aircoSt_(id);
    const { st, w } = this.aircoStraks_(id, echt);
    const s = aircoStand(st);
    const fmt = (n) => graden(n);
    const naam = item.naam || st?.attributes?.friendly_name || id;
    const dood = !s.beschikbaar;
    const onderweg = Object.keys(w).some((k) => k !== "tot");

    let status = statusTekst(s);
    if (w.aan === true && !("stand" in w) && echt?.state === "off") status = t("Wordt aangezet…");
    else if (w.aan === false) status = t("Wordt uitgezet…");

    const aanKnop =
      bedienen && !dood
        ? `<button type="button" class="k-aan" data-actie="aanuit" aria-pressed="${s.aan || w.aan === true}">${resolve("power")}<span>${
            s.aan || w.aan === true ? t("Aan") : t("Uit")
          }</span></button>`
        : "";

    const inst = doelInstelling(st, this.eenheid_());
    // Met een coach is het doel wat de bewoner wil, en dat telt juist als de
    // airco uit staat: niet gedimd.
    const metCoach = Boolean(this.aircoCoach_(id));
    const stel = (welk, label) => {
      const waarde = inst[welk];
      const knop = (actie, icoon, grens) =>
        bedienen ? `<button type="button" data-actie="${actie}" aria-label="${actie === "plus" ? t("Warmer") : t("Kouder")}"${grens ? " disabled" : ""}>${resolve(icoon)}</button>` : "";
      return `<div class="k-stel ${s.aan || metCoach ? "" : "rust"}" data-welk="${welk}">
        ${knop("min", "minus", dood || waarde <= inst.min)}
        <div class="k-doel ${welk in w ? "wacht" : ""}"><span class="k-getal">${fmt(waarde)}°</span><span class="k-lbl">${label}</span></div>
        ${knop("plus", "plus", dood || waarde >= inst.max)}
      </div>`;
    };
    const stellen = !inst
      ? ""
      : inst.soort === "bereik"
        ? stel("laag", t("Van")) + stel("hoog", t("Tot"))
        : stel("doel", t("Ingesteld"));
    const twee = inst?.soort === "bereik" ? " twee" : "";

    const ICOON_STAND = { heat: "flame", cool: "snowflake", auto: "airco", heat_cool: "airco", dry: "drop", fan_only: "fan" };
    const gekozen = s.aan ? gekozenStand(st) : "";
    // Eén stand is geen keuze (een warmtepomp die alleen verwarmt): dan is
    // de aan-knop genoeg.
    const opties = aircoStanden(st);
    const knopStand = (o) =>
      `<button type="button" class="k-seg" data-actie="stand" data-waarde="${escapeHtml(o.waarde)}" aria-pressed="${o.waarde === gekozen}"${dood ? " disabled" : ""}>${
        ICOON_STAND[o.waarde] ? resolve(ICOON_STAND[o.waarde]) : ""
      }<span>${escapeHtml(o.label)}</span></button>`;
    const standen =
      bedienen && opties.length > 1
        ? `<div class="k-standen modi" style="--n:${opties.length}">${opties.map(knopStand).join("")}</div>`
        : "";

    // De ventilator als knoppen, alleen als de airco aan staat: een
    // ventilatorstand van een airco die uit staat doet niets.
    const vent = keuzesVan(st, "ventilator");
    const ventNu = keuzeNu(st, "ventilator");
    const ventilator =
      bedienen && s.aan && vent.length > 1
        ? `<div class="k-rij"><span class="k-lbl">${t("Ventilator")}</span><div class="k-standen">${vent
            .map(
              (o) =>
                `<button type="button" class="k-seg" data-actie="ventilator" data-waarde="${escapeHtml(o.waarde)}" aria-pressed="${o.waarde === ventNu}">${escapeHtml(o.label)}</button>`
            )
            .join("")}</div></div>`
        : "";
    // Zonder bediening wel zeggen hoe de ventilator staat.
    const feit =
      !bedienen && s.aan && ventNu
        ? `<div class="k-feit">${escapeHtml(t("Ventilator {stand}", { stand: vent.find((o) => o.waarde === ventNu)?.label ?? ventNu }))}</div>`
        : "";

    return `<div class="k-paneel" data-soort="${s.soort}" data-airco="${escapeHtml(id)}"${onderweg ? " data-onderweg" : ""}>
      <div class="k-kop">
        <div class="chip">${resolve(SOORT_ICOON[s.soort] ?? "airco")}</div>
        <div class="k-tekst"><div class="k-naam">${escapeHtml(naam)}</div><div class="k-status">${escapeHtml(status)}</div></div>
        ${aanKnop}
      </div>
      <div class="k-midden">
        <div class="k-meting"><span class="k-getal">${s.huidig == null ? "–" : `${fmtNumber(this.hass, s.huidig, 1)}°`}</span><span class="k-lbl">${t("Nu in de ruimte")}</span></div>
        <div class="k-stellen${twee}">${stellen}</div>
      </div>
      ${standen}${ventilator}${feit}
    </div>`;
  }

  htmlAfspraak_(ev) {
    const heleDag = !String(ev.start).includes("T");
    const tijd = heleDag ? t("hele dag") : `${klok(this.wand_(ev.start))}${ev.end ? ` – ${klok(this.wand_(ev.end))}` : ""}`;
    const naam = attrsOf(this.hass, ev.kalender).friendly_name ?? ev.kalender;
    const meerdere = this.installatie_().agendas.length > 1;
    return `<div class="afspraak"><span class="a-tijd">${escapeHtml(tijd)}</span><span class="a-tekst">${escapeHtml(ev.summary ?? "")}</span>${
      meerdere ? `<span class="a-kalender">${escapeHtml(naam)}</span>` : ""
    }</div>`;
  }

  /**
   * De wifi: de QR-code van UniFi, de netwerknaam (die van de receptie, of uit
   * UniFi) en het wachtwoord als de receptie het invulde. `groot` is de pagina.
   * Het adres van de code komt steeds vers uit hass: het token erin wisselt.
   */
  htmlWifi_(groot) {
    const id = this.installatie_().wifi;
    const s = this.stand_?.scherm ?? {};
    const adres = qrAdres(this.hass, id);
    const naam = netwerkNaam(this.hass, id, s.wifi_naam);
    const ww = s.wifi_wachtwoord ?? "";
    const qr = adres
      ? `<img class="wf-qr" alt="${t("QR-code van de wifi")}" src="${escapeHtml(adres)}">`
      : `<div class="wf-qr leeg">${escapeHtml(geenQrReden(this.hass, id) ?? "")}</div>`;
    const hint = groot
      ? t("Open de camera van uw telefoon en richt hem op de code. Tik dan op de melding die verschijnt, en u bent verbonden.")
      : t("Scan de code met de camera van uw telefoon.");
    return `<div class="wf${groot ? " groot" : ""}">
      ${qr}
      <div class="wf-tekst">
        <div class="wf-naam">${escapeHtml(naam)}</div>
        ${ww ? `<div class="wf-ww">${t("Wachtwoord")} <b>${escapeHtml(ww)}</b></div>` : ""}
        <div class="wf-hint">${escapeHtml(hint)}</div>
      </div>
    </div>`;
  }

  /** Naam, toestand en tekst van een ruimte op dit moment. */
  ruimteNu_(r, nu) {
    const naam = r.naam || attrsOf(this.hass, r.entity).friendly_name || r.entity;
    if (stateOf(this.hass, r.entity) === "unavailable") return { naam, toestand: "dood", tekst: t("Niet bereikbaar"), status: null };
    const afspraken = this.ruimteAfspraken_.get(r.entity);
    if (!afspraken) return { naam, toestand: "onbekend", tekst: t("Laden…"), status: null };
    const status = ruimteStatus(afspraken, nu);
    return { naam, toestand: status.bezet ? "bezet" : "vrij", tekst: ruimteTekst(status), status };
  }

  /** Een ruimte op het welkomscherm: alleen vrij of bezet, en tot wanneer. */
  htmlRuimte_(r, nu) {
    const { naam, toestand, tekst } = this.ruimteNu_(r, nu);
    return `<div class="ruimte" data-toestand="${toestand}" role="button" tabindex="0" data-ruimte="${escapeHtml(r.entity)}" aria-label="${escapeHtml(`${naam}: ${tekst}`)}">
      <div class="chip">${resolve("door")}</div>
      <div class="r-tekst"><div class="r-naam">${escapeHtml(naam)}</div><div class="r-status">${escapeHtml(tekst)}</div></div>
    </div>`;
  }

  /**
   * Een ruimte op de pagina: de dag als tijdlijn met de boekingen erop, en
   * (als er een code is) een knop Boeken. Alle ruimtes delen hetzelfde
   * venster, zodat tien uur bij elke ruimte op dezelfde plek staat.
   */
  htmlRuimtePaneel_(r, nu, venster, boeken) {
    const { naam, toestand, tekst } = this.ruimteNu_(r, nu);
    const afspraken = this.ruimteAfspraken_.get(r.entity) ?? [];
    const nuPos = nuPositie(nu, nu, venster);
    // Geen tekst IN de balk: een uur op een dag van zeventien is 75 pixels, en
    // dan stond er "14:00 – 15:..." met de nu-lijn er dwars doorheen (gemeten
    // op 16 oktober 2026). De tijden staan als regel onder de lijn.
    const balken = ruimteBalken(afspraken, nu, venster)
      .map(
        (b) =>
          `<div class="r-balk${b.afspraak.eind <= nu ? " voorbij" : ""}" style="left:${b.links.toFixed(2)}%;width:${b.breedte.toFixed(2)}%" title="${escapeHtml(b.tekst)}"></div>`
      )
      .join("");
    const vandaag = afspraken.filter((a) => a.eind > dagBegin(nu) && a.start < plusDagen(dagBegin(nu), 1));
    const tijden = vandaag.length
      ? vandaag
          .map((a) => `<span class="${a.eind <= nu ? "voorbij" : ""}">${escapeHtml(a.heleDag ? t("de hele dag") : `${klok(a.start)} – ${klok(a.eind)}`)}</span>`)
          .join("")
      : `<span class="voorbij">${t("Vandaag nog niets geboekt.")}</span>`;
    const uren = uurStrepen(venster)
      .map((u) => `<span style="left:${u.links.toFixed(2)}%">${u.uur}</span>`)
      .join("");
    const knop =
      boeken && toestand !== "dood"
        ? `<button type="button" class="r-boek" data-ruimte="${escapeHtml(r.entity)}">${resolve("plus")}<span>${t("Boeken")}</span></button>`
        : "";
    return `<div class="r-paneel" data-toestand="${toestand}" data-ruimte="${escapeHtml(r.entity)}">
      <div class="r-kop">
        <div class="chip">${resolve("door")}</div>
        <div class="r-tekst"><div class="r-naam">${escapeHtml(naam)}</div><div class="r-status">${escapeHtml(tekst)}</div></div>
        ${knop}
      </div>
      <div class="r-lijn">
        <div class="r-baan">${balken}${nuPos == null ? "" : `<div class="r-nu" style="left:${nuPos.toFixed(2)}%"></div>`}</div>
        <div class="r-uren">${uren}</div>
        <div class="r-tijden">${tijden}</div>
      </div>
    </div>`;
  }

  /* ------------------------------------------------------------ een ruimte boeken */

  /**
   * Het boekscherm openen. Het begint vandaag op de eerste tijd waarop er iets
   * kan (nu, als de ruimte vrij is), met een uur als dat past.
   */
  openBoek_(entity) {
    if (!this.stand_?.boeken_op_scherm) return;
    clearTimeout(this.boekTimer_);
    const nu = this.nu_();
    const afspraken = this.ruimteAfspraken_.get(entity) ?? [];
    const eerste = eersteKeuze(afspraken, beginKeuzes(nu));
    this.boek_ = {
      ruimte: entity,
      dag: isoDatum(nu),
      begin: eerste?.begin ?? "nu",
      minuten: eerste?.minuten ?? null,
      code: "",
      fout: "",
      bezig: false,
      klaar: "",
    };
    this.paintBoek_();
    this.$(".boek")?.classList.add("open");
  }

  sluitBoek_() {
    clearTimeout(this.boekTimer_);
    this.boek_ = null;
    this.$(".boek")?.classList.remove("open");
  }

  /**
   * De dagen en de begintijden van het boekscherm, voor de dag die gekozen is.
   * Is die dag voorbij (het scherm stond over middernacht open), dan vandaag.
   */
  boekKeuzes_(nu = this.nu_()) {
    const b = this.boek_;
    const dagen = boekDagen(nu);
    let d = dagen.findIndex((x) => x.waarde === b.dag);
    if (d < 0) {
      d = 0;
      b.dag = dagen[0].waarde;
    }
    const dag = dagen[d].dag;
    const keuzes = beginKeuzes(nu, dag);
    return { dagen, d, dag, keuzes, vanaf: openingVan(dag, tijdenOp(this.stand_?.praktijk, dag).tijden) };
  }

  /** De begintijd die nu gekozen is, als Date; "nu" is deze minuut. */
  boekBegin_() {
    const { keuzes } = this.boekKeuzes_();
    return (keuzes.find((k) => k.waarde === this.boek_.begin) ?? keuzes[0]).tijd;
  }

  boekActie_(knop) {
    const b = this.boek_;
    if (!b) return;
    const actie = knop.dataset.b;
    if (actie === "sluit") return this.sluitBoek_();
    if (b.bezig || b.klaar) return;
    b.fout = "";
    const afspraken = this.ruimteAfspraken_.get(b.ruimte) ?? [];
    if (actie === "dag-eerder" || actie === "dag-later") {
      const nu = this.nu_();
      const { dagen, d } = this.boekKeuzes_(nu);
      const j = Math.min(dagen.length - 1, Math.max(0, d + (actie === "dag-later" ? 1 : -1)));
      if (j !== d) {
        const vorige = b.begin === "nu" ? null : this.boekBegin_();
        b.dag = dagen[j].waarde;
        const { keuzes, vanaf } = this.boekKeuzes_(nu);
        const k = keuzeOpDag(afspraken, keuzes, { vorige, minuten: b.minuten, vanaf });
        b.begin = k?.begin ?? keuzes[0].waarde;
        b.minuten = k?.minuten ?? null;
      }
    } else if (actie === "eerder" || actie === "later") {
      const { keuzes } = this.boekKeuzes_();
      const i = Math.max(0, keuzes.findIndex((k) => k.waarde === b.begin));
      const j = Math.min(keuzes.length - 1, Math.max(0, i + (actie === "later" ? 1 : -1)));
      b.begin = keuzes[j].waarde;
      // Past de gekozen duur daar niet meer, dan de langste die wel past.
      b.minuten = passendeDuur(afspraken, keuzes[j].tijd, b.minuten);
    } else if (actie === "duur") {
      b.minuten = Number(knop.dataset.min);
    } else if (actie === "cijfer") {
      if (b.code.length < 8) b.code += knop.dataset.cijfer;
    } else if (actie === "wis") {
      b.code = b.code.slice(0, -1);
    } else if (actie === "boek") {
      this.bevestigBoek_();
      return;
    }
    this.paintBoek_();
  }

  async bevestigBoek_() {
    const b = this.boek_;
    if (!b || b.bezig || !b.minuten || b.code.length < 4) return;
    const begin = this.boekBegin_();
    const eind = plusMinuten(begin, b.minuten);
    b.bezig = true;
    this.paintBoek_();
    try {
      await boekRuimte(this.hass, { ruimte: b.ruimte, start: lokaal(begin), eind: lokaal(eind), code: b.code });
      if (this.boek_ !== b) return;
      b.bezig = false;
      b.klaar = geboektTekst(begin, eind, this.nu_());
      this.paintBoek_();
      this.boekTimer_ = setTimeout(() => this.sluitBoek_(), 4000);
    } catch (fout) {
      if (this.boek_ !== b) return;
      b.bezig = false;
      b.fout = fout?.message ?? t("Boeken lukte niet.");
      // Een verkeerde code gaat weg; bij elke andere fout blijft hij staan.
      if (fout?.code === "verkeerde_code" || fout?.code === "te_vaak") b.code = "";
      this.paintBoek_();
    }
  }

  paintBoek_() {
    const laag = this.$(".boek");
    const b = this.boek_;
    if (!laag || !b) return;
    const r = this.installatie_().ruimtes.find((x) => x.entity === b.ruimte) ?? { entity: b.ruimte, naam: "" };
    const nu = this.nu_();
    const { naam, tekst } = this.ruimteNu_(r, nu);
    const sluit = `<button class="sluit" type="button" data-b="sluit">${ICOON.back}<span>${b.klaar ? t("Klaar") : t("Annuleren")}</span></button>`;
    if (b.klaar) {
      laag.innerHTML = `${sluit}<div class="rb-klaar">
        <div class="chip">${resolve("check")}</div>
        <div class="rb-titel">${escapeHtml(t("{naam} is geboekt", { naam }))}</div>
        <div class="rb-status">${escapeHtml(b.klaar)}</div>
      </div>`;
      return;
    }
    const afspraken = this.ruimteAfspraken_.get(b.ruimte) ?? [];
    const { dagen, d, dag, keuzes } = this.boekKeuzes_(nu);
    // Vandaag de toestand van nu; op een andere dag wat er dan al staat.
    const status = d === 0 ? tekst : dagBezet(afspraken, dag, nu);
    const i = Math.max(0, keuzes.findIndex((k) => k.waarde === b.begin));
    const begin = keuzes[i].tijd;
    const duren = duurKeuzes(afspraken, begin);
    const gekozen = duren.find((d) => d.minuten === b.minuten && d.kan);
    const samen = gekozen
      ? t("Van {van} tot {tot}", { van: klok(begin), tot: klok(gekozen.eind) })
      : duren.some((d) => d.kan)
        ? t("Kies hoe lang.")
        : t("Op deze tijd is de ruimte bezet. Kies een andere tijd of een andere dag.");
    const stippen = Array.from({ length: Math.max(4, b.code.length) }, (_, k) => `<span class="${k < b.code.length ? "vol" : ""}"></span>`).join("");
    const toets = (c) => `<button type="button" data-b="cijfer" data-cijfer="${c}" aria-label="${c}">${c}</button>`;
    const kan = Boolean(gekozen) && b.code.length >= 4 && !b.bezig;
    laag.innerHTML = `${sluit}
      <div class="rb-inhoud">
        <div class="rb-links">
          <div class="eyebrow">${t("Ruimte boeken")}</div>
          <div class="rb-titel">${escapeHtml(naam)}</div>
          <div class="rb-status">${escapeHtml(status)}</div>
          <div class="eyebrow">${t("Dag")}</div>
          <div class="rb-stel">
            <button type="button" data-b="dag-eerder" aria-label="${t("Dag eerder")}"${d === 0 ? " disabled" : ""}>${resolve("chevronLeft")}</button>
            <div class="rb-waarde rb-dag">${escapeHtml(dagen[d].label)}</div>
            <button type="button" data-b="dag-later" aria-label="${t("Dag later")}"${d >= dagen.length - 1 ? " disabled" : ""}>${resolve("chevronRight")}</button>
          </div>
          <div class="eyebrow">${t("Vanaf")}</div>
          <div class="rb-stel">
            <button type="button" data-b="eerder" aria-label="${t("Eerder")}"${i === 0 ? " disabled" : ""}>${resolve("minus")}</button>
            <div class="rb-waarde">${escapeHtml(keuzes[i].label)}</div>
            <button type="button" data-b="later" aria-label="${t("Later")}"${i >= keuzes.length - 1 ? " disabled" : ""}>${resolve("plus")}</button>
          </div>
          <div class="eyebrow">${t("Hoe lang")}</div>
          <div class="rb-duren">${duren
            .map(
              (d) =>
                `<button type="button" data-b="duur" data-min="${d.minuten}" aria-pressed="${d.minuten === b.minuten && d.kan}"${d.kan ? "" : " disabled"}>${escapeHtml(d.label)}</button>`
            )
            .join("")}</div>
          <div class="rb-samen">${escapeHtml(samen)}</div>
        </div>
        <div class="rb-rechts">
          <div class="eyebrow">${t("Code")}</div>
          <div class="rb-stippen" aria-label="${t("{n} cijfers", { n: b.code.length })}">${stippen}</div>
          <div class="rb-toetsen">
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(toets).join("")}
            <button type="button" data-b="wis" aria-label="${t("Wissen")}"${b.code ? "" : " disabled"}>${ICOON.back}</button>
            ${toets(0)}
            <span></span>
          </div>
          <button type="button" class="rb-bevestig" data-b="boek"${kan ? "" : " disabled"}>${b.bezig ? t("Bezig…") : t("Boeken")}</button>
          <div class="rb-fout" role="alert">${escapeHtml(b.fout)}</div>
        </div>
      </div>`;
  }

  /* ------------------------------------------------------------ de pagina's */

  paintPaginas_() {
    const lijst = paginas(this.standNu_(), this.feeds_, isoDatumTijd(this.nu_()));
    if (!lijst.includes(this.pagina_)) this.pagina_ = "welkom";
    for (const sec of this.$$(".pagina")) sec.classList.toggle("actief", sec.dataset.p === this.pagina_);
  }

  /** De inhoud van één pagina. Alleen de zichtbare wordt getekend; de rest bij het openen. */
  paintPagina_(pagina) {
    if (pagina !== this.pagina_ || pagina === "welkom") return;
    const vak = this.$(`.p-inhoud[data-p="${pagina}"]`);
    if (!vak) return;
    const s = this.stand_?.scherm ?? {};
    switch (pagina) {
      case "aanwezig": {
        const personen = this.stand_?.personen ?? [];
        const tegels = (lijst) => `<div class="tegels">${lijst.map((p) => this.htmlPersoon_(p)).join("")}</div>`;
        const weergave = s.aanwezig_weergave ?? "gescheiden";
        let html;
        if (weergave === "functie") {
          const groepen = groepeerOpFunctie(personen);
          html = `<div class="kolommen ${groepen.length >= 3 ? "drie" : "twee"}">${groepen
            .map((g) => `<div class="kolom"><div class="eyebrow">${escapeHtml(g.functie || t("Overig"))} · ${g.personen.length}</div>${tegels(g.personen)}</div>`)
            .join("")}</div>`;
        } else if (weergave === "lijst") {
          html = `<div class="tegels kol-3">${personen.map((p) => this.htmlPersoon_(p)).join("")}</div>`;
        } else {
          const { aanwezig, afwezig } = splitsAanwezig(personen);
          html = `<div class="kolommen twee">
            <div class="kolom"><div class="eyebrow">${t("Aanwezig")} · ${aanwezig.length}</div>${aanwezig.length ? tegels(aanwezig) : `<div class="leeg">${t("Niemand aangemeld.")}</div>`}</div>
            <div class="kolom"><div class="eyebrow">${t("Afwezig")} · ${afwezig.length}</div>${afwezig.length ? tegels(afwezig) : `<div class="leeg">${t("Iedereen is er.")}</div>`}</div>
          </div>`;
        }
        this.vul_(vak, html);
        const aantal = personen.filter((p) => p.aanwezig).length;
        this.text(".pagina[data-p='aanwezig'] .pk-titel", s.aanwezig_teller !== false && personen.length ? t("{n} van {totaal} aanwezig", { n: aantal, totaal: personen.length }) : t("Aanwezig"));
        break;
      }
      case "nieuws": {
        const lijst = this.nieuws_();
        this.vul_(vak, lijst.length ? `<div class="nieuws-raster">${lijst.map((n) => this.htmlBericht_(n, true)).join("")}</div>` : `<div class="leeg">${t("Er is op dit moment geen nieuws.")}</div>`);
        break;
      }
      case "weer": {
        this.vul_(vak, `<div class="weerpagina">${this.htmlWeerNu_()}${this.htmlUren_(8)}${this.htmlDagen_()}</div>`, false);
        break;
      }
      case "energie": {
        // Het energiedashboard van de klant wint van de losse sensor: het weet
        // wat een aansluiting is, wat zon is en wat er is teruggeleverd, en de
        // klant heeft dat zelf ingesteld. Is er geen dashboard, dan blijft het
        // de sensor uit de kaartconfig.
        this.vul_(vak, this.heeftDashboard_() ? this.htmlDashboard_() : this.htmlEnergie_(true), false);
        break;
      }
      case "verlichting": {
        const lampen = this.installatie_().verlichting;
        this.vul_(vak, `<div class="lampen kol-3">${lampen.map((l) => this.htmlLamp_(l)).join("")}</div>`, false);
        break;
      }
      case "klimaat": {
        const aircos = this.installatie_().klimaat;
        const bedienen = klimaatBedienbaar(this.stand_);
        this.text(".pagina[data-p='klimaat'] .onder", bedienen ? t(PAGINA_KOP.klimaat.onder) : "");
        this.vul_(vak, `<div class="k-raster">${aircos.map((a) => this.htmlAircoPaneel_(a, bedienen)).join("")}</div>`, false);
        break;
      }
      case "verjaardagen": {
        const lijst = komendeVerjaardagen(this.stand_?.verjaardagen, this.nu_());
        this.vul_(vak, lijst.length ? `<div class="vj-raster">${lijst.map((v) => this.htmlVerjaardag_(v)).join("")}</div>` : `<div class="leeg">${t("Geen verjaardagen.")}</div>`, false);
        break;
      }
      case "mededelingen": {
        // Alle mededelingen die nu gelden, onder elkaar en helemaal
        // uitgeschreven; daaronder wat er klaarstaat. Gevraagd op
        // 10 september 2026: "een ander tabblad waar alle meldingen op staan,
        // overzichtelijk."
        const nu = isoDatumTijd(this.nu_());
        const actief = actieveMededelingen(this.stand_?.mededelingen, nu);
        const komend = komendeMededelingen(this.stand_?.mededelingen, nu);
        const item = (m) => `<div class="m-item">${
          mededelingPeriode(m) ? `<div class="m-p">${escapeHtml(mededelingPeriode(m))}</div>` : ""
        }<div class="m-t">${escapeHtml(m.tekst)}</div></div>`;
        this.vul_(
          vak,
          `<div class="m-pagina">
            <div class="m-lijst">${actief.length ? actief.map(item).join("") : `<div class="leeg">${t("Geen mededelingen.")}</div>`}</div>
            ${komend.length ? `<div class="eyebrow m-kop">${t("Binnenkort")}</div><div class="m-lijst">${komend.map(item).join("")}</div>` : ""}
          </div>`,
          false
        );
        break;
      }
      case "wifi":
        this.vul_(vak, this.htmlWifi_(true), false);
        break;
      case "ruimtes": {
        const nu = this.nu_();
        const boeken = Boolean(this.stand_?.boeken_op_scherm);
        this.text(
          ".pagina[data-p='ruimtes'] .onder",
          boeken ? t("Tik op Boeken om een ruimte vast te leggen. Daarvoor is de code van de receptie nodig.") : ""
        );
        const ruimtes = this.installatie_().ruimtes;
        const alle = ruimtes.flatMap((r) => this.ruimteAfspraken_.get(r.entity) ?? []);
        const venster = ruimteVenster(alle, nu, tijdenOp(this.stand_?.praktijk, nu).tijden);
        this.vul_(vak, `<div class="r-raster">${ruimtes.map((r) => this.htmlRuimtePaneel_(r, nu, venster, boeken)).join("")}</div>`, false);
        break;
      }
      case "agenda": {
        const lijst = this.afspraken_;
        this.vul_(vak, lijst.length ? `<div class="afspraken">${lijst.map((ev) => this.htmlAfspraak_(ev)).join("")}</div>` : `<div class="leeg">${t("Geen afspraken vandaag.")}</div>`, false);
        break;
      }
      case "afval": {
        const lijst = this.afvalLijst_();
        const komend = afvalKomend(lijst);
        const rest = lijst.filter((r) => r.reden);
        const eerst = eersteOphaaldag(komend, (r) => r.dagen);
        const later = komend.filter((r) => !eerst.includes(r));
        // Met een agenda als bron is de hele kalender bekend, niet alleen de volgende per bak.
        const kalender = this.afvalBron_?.kalender(this.nu_()) ?? [];
        const html = komend.length || kalender.length
          ? `<div class="af-pagina">
              ${komend.length ? this.htmlAfvalEerst_(eerst) : ""}
              ${later.length ? `<div class="af-lijst">${later.map((r) => this.htmlAfvalRij_(r, true)).join("")}</div>` : ""}
              ${rest.length ? `<div class="af-uitleg">${rest.map((r) => `${escapeHtml(r.naam)}: ${escapeHtml(AFVAL_REDEN[r.reden] ? t(AFVAL_REDEN[r.reden]) : r.reden)}`).join(" · ")}</div>` : ""}
              ${kalender.length ? this.htmlAfvalKalender_(kalender) : ""}
            </div>`
          : `<div class="leeg">${t("Geen ophaaldata gevonden. Controleer of de gekozen sensoren een datum als toestand hebben.")}</div>`;
        this.vul_(vak, html, false);
        break;
      }
      default:
    }
  }

  paintMerkje_() {
    const merkje = this.$(".merkje");
    if (!merkje) return;
    const weg = this.hass?.connected === false;
    merkje.classList.toggle("open", weg || Boolean(this.fout_));
    this.text(".merkje span", weg ? t("Geen verbinding") : this.fout_ ?? "");
  }
}

/* Geen editor: er valt niets in te stellen. De installatie staat in de
   kaarteditor van DomotiApp Infoscherm Beheer. */

registerCard(TAG, InfoschermCard, {
  name: nt("DomotiApp Infoscherm"),
  description: nt(
    "Beeldvullend scherm voor een wachtkamer: logo, klok, weer, energie, wie er is, mededelingen, nieuws, verjaardagen en verlichting. Toevoegen en klaar; alles komt uit DomotiApp Infoscherm Beheer."
  ),
  preview: false,
});
InfoschermCard.getStubConfig = () => ({});
