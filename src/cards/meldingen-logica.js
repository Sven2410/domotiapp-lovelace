/**
 * Wat de meldingenkaart zegt, los van hoe hij eruitziet.
 *
 * Het versturen gebeurt aan de serverkant (`custom_components/.../meldingen/`),
 * want om 07:30 heeft niemand een dashboard open. De kaart laat zien wie er aan
 * staat en wat er komt. Voor dat laatste leest hij dezelfde afvalsensoren, met
 * DEZELFDE regels als `meldingen/afval.py`: wat de kaart "Morgen GFT" noemt,
 * hoort de telefoon ook zo te zeggen.
 *
 * Geen DOM en geen `hass`, zodat het in een gewone Node-test past.
 */

import { nt, t } from "../taal.js";
import { ALLE_SOORTEN } from "./camera-filters.js";

/** Wat een ophaalsensor zegt als er niets is. Zie `GEEN` in afval.py. */
const GEEN = new Set([
  "", "geen", "none", "unknown", "unavailable", "-", "nee", "niets", "no",
  "false", "off", "0", "geen afval", "geen ophaling",
]);

const NAMEN = {
  gft: "GFT", pmd: "PMD", kca: "KCA", pbd: "PBD",
  papier: "Papier", "oud papier": "Oud papier", restafval: "Restafval", rest: "Restafval",
  textiel: "Textiel", kerstbomen: "Kerstbomen", kerstboom: "Kerstboom", glas: "Glas",
  plastic: "Plastic", grofvuil: "Grofvuil", snoeiafval: "Snoeiafval",
};

const GEEN_SOORT = /^[\d\s:./-]+$/;
const SCHEIDING = /\s*(?:,|;|\/|&|\+|\ben\b|\band\b)\s*/i;

/** De soorten afval in deze toestand, netjes geschreven. Leeg = niets. */
export function afvalSoorten(toestand) {
  const tekst = String(toestand ?? "").trim();
  if (GEEN.has(tekst.toLowerCase()) || GEEN_SOORT.test(tekst)) return [];
  const uit = [];
  for (const ruw of tekst.split(SCHEIDING)) {
    const stuk = ruw.trim();
    if (!stuk || GEEN.has(stuk.toLowerCase()) || GEEN_SOORT.test(stuk)) continue;
    let naam = NAMEN[stuk.toLowerCase()];
    if (!naam) naam = stuk[0] === stuk[0].toUpperCase() ? stuk : stuk[0].toUpperCase() + stuk.slice(1);
    if (!uit.includes(naam)) uit.push(naam);
  }
  return uit;
}

/** "GFT", "GFT en Papier", "GFT, PMD en Papier". */
export function opsomming(namen) {
  if (!namen?.length) return "";
  if (namen.length === 1) return namen[0];
  return `${namen.slice(0, -1).join(", ")} ${t("en")} ${namen[namen.length - 1]}`;
}

/** "19:30:00" of "7:30" als "19:30" / "07:30", of "". */
export function tijdKort(tijd) {
  const m = String(tijd ?? "").match(/^\s*(\d{1,2}):(\d{2})/);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return "";
  return `${m[1].padStart(2, "0")}:${m[2]}`;
}

/** Een datum als "2026-09-27", in lokale tijd -- zo schrijft de server hem ook. */
export const isoDag = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * De regel onder de titel: wat er komt, en of het al buiten staat.
 *
 * Leeg als er vandaag en morgen niets opgehaald wordt. Een zin die zegt dat er
 * niets is, maakt de kaart alleen hoger (zie CLAUDE.md, *Vormregels*).
 *
 * @param {object} p
 * @param {string} [p.vandaag]  de toestand van de sensor voor vandaag
 * @param {string} [p.morgen]   idem voor morgen
 * @param {string} [p.tijdMorgen] wanneer de avondmelding komt
 * @param {{datum: string}|null} [p.buiten] van de server: wie tikte "Staat buiten"
 * @param {string} [p.door]     de naam van wie dat deed
 * @param {boolean} [p.verstuurd] is de avondmelding van vandaag al uitgegaan?
 * @param {Date} [p.nu]
 */
export function kopRegel({ vandaag, morgen, tijdMorgen, buiten, door, verstuurd = false, nu = new Date() } = {}) {
  const v = afvalSoorten(vandaag);
  const m = afvalSoorten(morgen);
  const morgenDag = new Date(nu.getFullYear(), nu.getMonth(), nu.getDate() + 1);
  const staatBuiten = (dag) =>
    buiten?.datum === isoDag(dag) ? ` · ${door ? t("staat buiten ({door})", { door }) : t("staat buiten")}` : "";

  if (v.length) return `${t("Vandaag {wat}", { wat: opsomming(v) })}${staatBuiten(nu)}`;
  if (m.length) {
    const gezet = staatBuiten(morgenDag);
    const morgenWat = t("Morgen {wat}", { wat: opsomming(m) });
    if (gezet) return `${morgenWat}${gezet}`;
    // Al verstuurd: dan is "melding om 22:00" niet waar, want er komt vanavond
    // geen tweede (zie de kop van meldingen/motor.py). Gemeld op 6 oktober
    // 2026: hij zette de tijd op 22:00 en wachtte op een melding die niet kon
    // komen, terwijl hier "melding om 22:00" stond.
    if (verstuurd) return `${morgenWat} · ${t("melding verstuurd")}`;
    const tijd = tijdKort(tijdMorgen);
    return `${morgenWat}${tijd ? ` · ${t("melding om {tijd}", { tijd })}` : ""}`;
  }
  return "";
}

/**
 * Staat deze persoon aan? Wie de server nog niet kent: ja.
 *
 * Zo staat hij ook aan de serverkant (`MeldingOpslag.aan`). Een nieuwe persoon
 * die je toevoegt, wil je een melding laten krijgen -- anders had je hem niet
 * toegevoegd.
 */
export const staatAan = (stand, persoon) => stand?.aan?.[persoon] ?? true;

/** De personen uit de config: alleen `person.*`, zonder dubbelen. */
export function personenUit(config) {
  const lijst = Array.isArray(config?.personen)
    ? config.personen
    : typeof config?.personen === "string"
      ? [config.personen]
      : [];
  return [...new Set(lijst.filter((p) => typeof p === "string" && p.startsWith("person.")))];
}

/**
 * De soorten meldingen, in de volgorde waarin ze in de pop-up staan.
 *
 * Afval, sinds 0.85.0 de robotstofzuiger en sinds 0.109.0 de camera. De kaart is sinds 0.50.0 ALGEMEEN: hij toont de personen, en
 * wat iemand kan krijgen staat in de pop-up achter het potlood. Gevraagd op
 * 26 september 2026: *"Nu staat daar alleen afval meldingen dan maar in de
 * toekomst moeten er meerdere dingen bij komen."* Een nieuwe soort is een regel
 * hier, een schakelaar in de editor, en de serverkant die hem verstuurt.
 */
export const SOORTEN = [
  { id: "afval", naam: nt("Afvalmeldingen"), icoon: "bin" },
  // Sinds 0.85.0. Wat er gemeld wordt staat in meldingen/stofzuiger.py.
  { id: "stofzuiger", naam: nt("Robotstofzuiger"), icoon: "stofzuiger" },
  // Sinds 0.109.0: de meldingen van de camerakaart. Wie wat krijgt staat in meldingen/camera.py.
  { id: "camera", naam: nt("Camerameldingen"), icoon: "cctv" },
  // Sinds 0.139.0: een garagedeur die openstaat. Wanneer en hoe staat in meldingen/garage.py.
  { id: "garage", naam: nt("Garagedeur"), icoon: "garageOpen" },
  // Sinds 0.141.0: de berichten van de auto. Welk merk en hoe staat in meldingen/auto.py.
  { id: "auto", naam: nt("Autoberichten"), icoon: "car" },
];

/**
 * Staan de keuzes onder een soort in de pop-up open? (sinds 0.111.0)
 *
 * De eigenaar, 6 november 2026: "ik wil de meldingen kunnen dichtklappen dadelijk staat alles heel veel onder elkaar
 * en wordt het onoverzichtelijk". Dicht tot je op het pijltje tikt: de regel onder de soort zegt al wat je krijgt. Een
 * soort die uit staat of niets te kiezen heeft, heeft geen keuzes en geen pijltje.
 *
 * @param {{aan: boolean, laden?: boolean, keuzes?: Array}} soort zoals `inhoud()` hem geeft
 * @param {boolean} open heeft hij op het pijltje getikt
 * @returns {{pijl: boolean, keuzes: boolean}} staat het pijltje er, en staan de keuzes open
 */
export function klapStand(soort, open) {
  const pijl = Boolean(soort?.aan && !soort.laden && soort.keuzes?.length);
  return { pijl, keuzes: pijl && Boolean(open) };
}

/* ------------------------------------------------------ de camera (0.109.0) */

/**
 * Wat deze persoon van de camera krijgt: welke camera's en waarover.
 *
 * De server rekent het uit en stuurt het mee (`stand.keuzes`), ook voor wie nog
 * niets koos. De standaard volgt daar de camerakaart: wie daar ontvanger was,
 * krijgt die camera's (zie de kop van meldingen/camera.py). De kaart kent die
 * regels niet, en rekent het dus niet zelf na.
 *
 * @returns {{cameras: string[], soorten: string[]}}
 */
export function cameraKeuze(stand, persoon) {
  const k = stand?.keuzes?.[persoon] ?? {};
  const cameras = stand?.cameras ?? [];
  const soorten = stand?.soorten ?? [];
  return {
    cameras: Array.isArray(k.cameras) ? cameras.filter((c) => k.cameras.includes(c)) : [],
    soorten: Array.isArray(k.soorten) ? soorten.filter((s) => k.soorten.includes(s)) : soorten,
  };
}

/**
 * De nieuwe lijst na een tik op een camera of een soort.
 *
 * Camera's altijd als hele lijst: "alles" (`null`) valt op de server terug op
 * de standaard, en die is niet altijd alles. Soorten mogen wel `null` zijn:
 * daar is de standaard alles, en een soort die later bij een camera komt, krijgt
 * wie alles had er dan vanzelf bij.
 *
 * @param {"cameras"|"soorten"} groep
 */
export function nieuweCameraKeuze(stand, persoon, groep, waarde, aan) {
  const alle = (groep === "cameras" ? stand?.cameras : stand?.soorten) ?? [];
  const nu = cameraKeuze(stand, persoon)[groep];
  const nieuw = alle.filter((x) => (x === waarde ? aan : nu.includes(x)));
  return groep === "soorten" && nieuw.length === alle.length ? null : nieuw;
}

/** De naam van een soort melder, zoals op de filterknoppen van de camerakaart. */
export const cameraSoortNaam = (sleutel) => t(ALLE_SOORTEN.find((s) => s.sleutel === sleutel)?.label ?? sleutel);

/**
 * De regel onder de camera in de pop-up: waarover, en van welke camera.
 *
 * "Mens, voertuig en aanbellen · Oprit en Voordeur". Met `persoon` wat hij krijgt.
 *
 * @param {object} p
 * @param {object} [p.stand] van de server
 * @param {(id: string) => string} [p.naam] de naam van een camera
 */
export function cameraRegel({ stand, persoon, naam = (id) => id } = {}) {
  if (stand && !stand.bekend) return t("Actief zodra het dashboard is opgeslagen");
  if (!stand?.cameras?.length) return t("Nog geen camera met snapshots en meldingen");
  const k = persoon ? cameraKeuze(stand, persoon) : { cameras: stand.cameras, soorten: stand.soorten ?? [] };
  if (!k.cameras.length || !k.soorten.length) return t("Niets gekozen om te melden");
  const woorden = k.soorten.map((s, i) => (i ? cameraSoortNaam(s).toLocaleLowerCase() : cameraSoortNaam(s)));
  return `${opsomming(woorden)} · ${opsomming(k.cameras.map(naam))}`;
}

/**
 * Waarover de robotstofzuiger meldt, in de volgorde van de editor. Dezelfde
 * sleutels als `GEBEURTENISSEN` in meldingen/stofzuiger.py. `kort` is het
 * woord in de regel onder de soort in de pop-up.
 */
export const STOFZUIGER_GEBEURTENISSEN = [
  { id: "klaar", naam: nt("Klaar met schoonmaken"), kort: nt("klaar") },
  { id: "storing", naam: nt("Storing"), kort: nt("storing") },
  { id: "station", naam: nt("Water en stofzak"), kort: nt("tanks") },
  { id: "onderhoud", naam: nt("Onderhoud"), kort: nt("onderhoud") },
];

/** De gekozen gebeurtenissen; zonder keuze alle, net als `stofzuiger_uit` in kaarten.py. */
export function stofzuigerGebeurtenissen(config) {
  const gekozen = config?.stofzuiger_meldingen;
  if (!Array.isArray(gekozen)) return STOFZUIGER_GEBEURTENISSEN.map((g) => g.id);
  return STOFZUIGER_GEBEURTENISSEN.map((g) => g.id).filter((id) => gekozen.includes(id));
}

/** De robots op de kaart: alleen `vacuum.*`, zonder dubbelen. */
export function stofzuigersUit(config) {
  const r = config?.stofzuigers;
  const lijst = Array.isArray(r) ? r : typeof r === "string" ? [r] : [];
  return [...new Set(lijst.filter((s) => typeof s === "string" && s.startsWith("vacuum.")))];
}

/**
 * Wat deze persoon van de robotstofzuiger wil (sinds 0.86.0).
 *
 * De kaart zegt wat er te KIEZEN is (`stofzuiger_meldingen` en `stofzuigers`);
 * ieder kiest daar zelf uit in de pop-up. Gevraagd op 25 oktober 2026: *"ik wil
 * dat de gebruiker ook zelf kan kiezen welke meldingen hij van de stofzuiger
 * wilt ontvangen."* Een lijst die de persoon nooit aanraakte is alles, net als
 * `_ontvangers` in meldingen/motor.py.
 *
 * @returns {{gebeurtenissen: string[], robots: string[]}} wat hij krijgt,
 *   binnen wat de kaart aanbiedt, in de volgorde van de kaart
 */
export function persoonKeuze(config, stand, persoon) {
  const keuze = stand?.keuzes?.[persoon] ?? {};
  const aangeboden = stofzuigerGebeurtenissen(config);
  const robots = stofzuigersUit(config);
  return {
    gebeurtenissen: Array.isArray(keuze.gebeurtenissen)
      ? aangeboden.filter((g) => keuze.gebeurtenissen.includes(g))
      : aangeboden,
    robots: Array.isArray(keuze.robots) ? robots.filter((r) => keuze.robots.includes(r)) : robots,
  };
}

/**
 * De nieuwe lijst na één tik op een keuze, of `null` als dat weer "alles" is.
 *
 * `null` en niet de volle lijst: komt er later een robot of een soort bij op de
 * kaart, dan krijgt wie alles had die er vanzelf bij.
 *
 * @param {string[]} alle wat er te kiezen is
 * @param {string[]} nu wat er nu gekozen is
 * @param {string} waarde waarop getikt is
 * @param {boolean} aan
 */
export function nieuweKeuze(alle, nu, waarde, aan) {
  const nieuw = alle.filter((x) => (x === waarde ? aan : nu.includes(x)));
  return nieuw.length === alle.length ? null : nieuw;
}

/**
 * De regel onder de robotstofzuiger in de pop-up: waarover, en van welke robot.
 *
 * "Klaar, storing en onderhoud · X50 Ultra Complete en dreame boven". Er is
 * geen tijd: deze melding komt als er iets gebeurt. Met `persoon` (sinds
 * 0.86.0) wat die persoon zelf koos.
 *
 * @param {object} p
 * @param {object} p.config
 * @param {object} [p.stand] van de server
 * @param {string[]} [p.namen] de namen van de robots, in de volgorde van de config
 */
export function stofzuigerRegel({ config, stand, namen = [], persoon } = {}) {
  if (stand && !stand.bekend) return t("Actief zodra het dashboard is opgeslagen");
  if (!stofzuigersUit(config).length) return t("Nog geen stofzuiger gekozen");
  // Met een persoon: wat HIJ gekozen heeft. `namen` horen dan bij zijn robots.
  const ids = persoon ? persoonKeuze(config, stand, persoon).gebeurtenissen : stofzuigerGebeurtenissen(config);
  if (!ids.length) return t("Niets gekozen om te melden");
  const woorden = STOFZUIGER_GEBEURTENISSEN.filter((g) => ids.includes(g.id)).map((g) => t(g.kort));
  const wat = opsomming(woorden);
  const zin = wat[0].toUpperCase() + wat.slice(1);
  return namen.length ? `${zin} · ${opsomming(namen)}` : zin;
}

/**
 * Staat deze soort aan op deze kaart?
 *
 * Een `true` of `false` onder de naam van de soort beslist. Staat die er niet,
 * dan is de kaart van vóór 0.50.0: toen WAS hij één soort, en die stond in
 * `soort` -- met afval als standaard. Zo leest `soort_aan` in kaarten.py het ook,
 * en dat moet gelijk blijven: wat de kaart als aan toont, hoort de server te
 * versturen.
 */
export function soortAan(config, soort) {
  const waarde = config?.[soort];
  if (typeof waarde === "boolean") return waarde;
  return String(config?.soort || "afval") === soort;
}

/** De soorten die op deze kaart aan staan. */
export const soortenVan = (config) => SOORTEN.filter((s) => soortAan(config, s.id));

/**
 * Het id waaronder de server de melding van deze soort kent.
 *
 * Voor afval is dat `id` uit de config of anders "afval", zoals het altijd was:
 * onder die naam staat bij hem al opgeslagen wie er aan en uit staat. Zie
 * `melding_uit` in kaarten.py.
 */
export const meldingId = (config, soort = "afval") =>
  soort === "afval" ? String(config?.id || "").trim() || "afval" : soort;

/**
 * Krijgt deze persoon iets van deze kaart?
 *
 * Voor het icoon op de rij: alleen het icoon draagt de toestand. Staat er geen
 * enkele soort aan op de kaart, dan krijgt niemand iets -- en dat hoort de rij
 * ook te zeggen.
 *
 * @param {Record<string, object>} standen per soort de stand van de server
 * @param {string[]} soorten de soorten op deze kaart
 * @param {string} persoon
 */
export function krijgtIets(standen, soorten, persoon) {
  return soorten.some((soort) => staatAan(standen?.[soort], persoon));
}

/**
 * De regel onder een soort in de pop-up: wat er komt, of wat er ontbreekt.
 *
 * Voor afval is dat dezelfde regel die eerst in de kop van de kaart stond
 * (`kopRegel`), en anders de tijden -- zodat er altijd staat WANNEER de melding
 * komt. Kent de server de kaart nog niet, dan staat dat er: in de editor is dat
 * het eerste wat je wilt weten.
 */
export function afvalRegel({ config, stand, vandaag, morgen, door, persoon, nu = new Date() } = {}) {
  if (stand && !stand.bekend) return t("Actief zodra het dashboard is opgeslagen");
  if (!config?.afval_vandaag && !config?.afval_morgen) return t("Nog geen afvalsensor gekozen");
  // Met een persoon (0.87.0): alleen de momenten die hij koos, en geen "melding
  // om" als hij voor de bakken van morgen niets krijgt.
  const keuze = persoon ? afvalKeuze(config, stand, persoon) : null;
  if (keuze && !keuze.momenten.length) return t("Niets gekozen om te melden");
  const wil = (m) => !keuze || keuze.momenten.includes(m);
  const niet = new Set((keuze?.bakkenNiet ?? []).map((b) => b.toLowerCase()));
  const krijgtMorgen = wil("morgen") && afvalSoorten(morgen).some((b) => !niet.has(b.toLowerCase()));
  // De tijden die de SERVER gebruikt gaan voor die van deze kaart. Staat
  // dezelfde kaart op twee dashboards met andere tijden, dan geldt er één, en
  // de andere kaart hoort niet te beweren dat zijn tijd geldt.
  // Met een persoon zijn eigen tijd (0.146.0), en of HIJ hem al kreeg.
  const tijdMorgen = persoon ? afvalTijd(config, stand, persoon, "morgen") : afvalStandaardTijd(config, stand, "morgen");
  const tijdVandaag = persoon ? afvalTijd(config, stand, persoon, "vandaag") : afvalStandaardTijd(config, stand, "vandaag");
  const perMorgen = stand?.verstuurd_per?.morgen;
  const verstuurd = (persoon && perMorgen ? perMorgen[persoon] : stand?.verstuurd?.morgen) === isoDag(nu);
  const wat = kopRegel({
    vandaag, morgen, tijdMorgen: krijgtMorgen ? tijdMorgen : "", buiten: stand?.buiten, door, verstuurd: verstuurd && krijgtMorgen, nu,
  });
  if (wat) return wat;
  const momenten = [
    config.afval_morgen && wil("morgen") ? t("de avond ervoor om {tijd}", { tijd: tijdMorgen }) : "",
    config.afval_vandaag && wil("vandaag") ? t("de ochtend zelf om {tijd}", { tijd: tijdVandaag }) : "",
  ].filter(Boolean);
  const zin = momenten.join(` ${t("en")} `);
  return zin[0].toUpperCase() + zin.slice(1);
}

/* ------------------------------------------------- afval per persoon (0.87.0) */

/** De twee momenten van afval, in de volgorde van de pop-up. */
export const AFVAL_MOMENTEN = [
  { id: "morgen", naam: nt("De avond ervoor") },
  { id: "vandaag", naam: nt("De ochtend zelf") },
];

/** De momenten die op deze kaart een sensor hebben. */
export const afvalMomenten = (config) =>
  AFVAL_MOMENTEN.map((m) => m.id).filter((id) => (id === "morgen" ? config?.afval_morgen : config?.afval_vandaag));

/**
 * De bakken om uit te kiezen: eerst wat in de editor staat (`afval_bakken`),
 * dan wat de server de sensor ooit zag noemen (`stand.bakken`). Netjes
 * geschreven, zoals in de melding.
 */
export function afvalBakken(config, stand) {
  const rauw = config?.afval_bakken;
  const lijst = Array.isArray(rauw) ? rauw : typeof rauw === "string" ? [rauw] : [];
  const uit = [];
  for (const naam of [...lijst.flatMap((b) => afvalSoorten(b)), ...(stand?.bakken ?? [])]) {
    if (!uit.some((x) => x.toLowerCase() === String(naam).toLowerCase())) uit.push(String(naam));
  }
  return uit;
}

/**
 * Wat deze persoon van afval wil. Gevraagd op 25 oktober 2026, na hetzelfde
 * voor de stofzuiger: *"ja doe dat ook voor afval"*.
 *
 * `momenten` is wat hij krijgt (niets gekozen: allebei). Bij de bakken wordt
 * bewaard wat hij NIET wil (`bakken_niet`): een bak die later opduikt, krijgt
 * hij gewoon. Zo filtert de server ook (`async_verstuur` in meldingen/motor.py).
 *
 * @returns {{momenten: string[], bakkenNiet: string[]}}
 */
export function afvalKeuze(config, stand, persoon) {
  const keuze = stand?.keuzes?.[persoon] ?? {};
  const alle = afvalMomenten(config);
  return {
    momenten: Array.isArray(keuze.momenten) ? alle.filter((m) => keuze.momenten.includes(m)) : alle,
    bakkenNiet: Array.isArray(keuze.bakken_niet) ? keuze.bakken_niet.map(String) : [],
  };
}

/* ---------------------------------------------- afval per persoon: de tijd (0.146.0) */

/**
 * Ieder kiest zijn eigen tijd voor de avond ervoor en de ochtend zelf. De eigenaar, 27 november 2026: "ik wil dat elke
 * melding zo ingesteld kan worden"; voor afval koos hij de tijden. In de opslag `tijd_morgen` en `tijd_vandaag`, een
 * lijst van één waarde, net als `KEUZE_TIJD` in meldingen/afval.py. Wat iemand niet koos, is de tijd van de kaart.
 */
const AFVAL_TIJDEN = {
  morgen: ["18:00", "19:00", "19:30", "20:00", "21:00", "22:00"],
  vandaag: ["06:00", "06:30", "07:00", "07:30", "08:00"],
};
const AFVAL_TIJD_KOP = { morgen: nt("Avond ervoor om"), vandaag: nt("Ochtend zelf om") };

/** De tijd van de kaart; die de SERVER gebruikt gaat voor (zie `afvalRegel`). */
export function afvalStandaardTijd(config, stand, moment) {
  const sleutel = `tijd_${moment}`;
  return tijdKort(stand?.tijden?.[moment]) || tijdKort(config?.[sleutel]) || (moment === "morgen" ? "19:30" : "07:30");
}

/** De tijd van deze persoon: zijn keuze als die deugt, anders de kaart. Zoals `tijd_voor` in meldingen/afval.py. */
export function afvalTijd(config, stand, persoon, moment) {
  const eigen = stand?.keuzes?.[persoon]?.[`tijd_${moment}`];
  return (Array.isArray(eigen) && eigen.length ? klokGeldig(eigen[0]) : null) ?? afvalStandaardTijd(config, stand, moment);
}

/** De rijtjes met tijden in de pop-up, alleen voor de momenten die hij krijgt. Er staat er altijd één aan. */
export function afvalTijdKeuzes(config, stand, persoon) {
  return AFVAL_MOMENTEN.map((m) => m.id)
    .filter((m) => afvalKeuze(config, stand, persoon).momenten.includes(m))
    .map((m) => {
      const nu = afvalTijd(config, stand, persoon, m);
      const tijden = [...new Set([...AFVAL_TIJDEN[m], afvalStandaardTijd(config, stand, m), nu])].sort();
      return { groep: `tijd_${m}`, kop: t(AFVAL_TIJD_KOP[m]), enkel: true, opties: tijden.map((x) => ({ id: x, naam: x, aan: x === nu })) };
    });
}

/** Wat er in de opslag komt als iemand `waarde` kiest: null als dat de tijd van de kaart is, zodat hij die blijft volgen. */
export function nieuweAfvalTijd(config, stand, groep, waarde) {
  const moment = groep === "tijd_vandaag" ? "vandaag" : "morgen";
  return waarde === afvalStandaardTijd(config, stand, moment) ? null : [String(waarde)];
}

/**
 * De nieuwe lijst "niet" na een tik op een bak, of `null` als hij weer alles wil.
 *
 * @param {string[]} niet wat hij nu niet wil
 * @param {string} bak
 * @param {boolean} aan wil hij hem nu wel?
 */
export function nieuwNiet(niet, bak, aan) {
  const zonder = niet.filter((b) => b.toLowerCase() !== bak.toLowerCase());
  const nieuw = aan ? zonder : [...zonder, bak];
  return nieuw.length ? nieuw : null;
}

/**
 * Wat er onder de proefknop komt te staan, uit het antwoord van de server.
 *
 * De server geeft `{verstuurd, zonder_telefoon, titel}` terug, of `{reden}` als
 * hij niet kon (zie `async_verstuur` in meldingen/motor.py). "Verstuurd" is wat
 * Home Assistant aan de telefoon doorgaf; of hij aankwam weet niemand, en daar
 * hoort de klant zelf naar te kijken.
 *
 * @param {object} uitkomst het antwoord van `meldingen/proef`
 * @param {string} naam     de voornaam van de persoon
 * @returns {{tekst: string, fout: boolean}}
 */
export function proefUitkomst(uitkomst, naam) {
  if (uitkomst?.reden) return { tekst: uitkomst.reden, fout: true };
  if (uitkomst?.verstuurd?.length) {
    return { tekst: t("Verstuurd naar {naam}: “{titel}”. Kijk op de telefoon.", { naam, titel: uitkomst.titel }), fout: false };
  }
  if (uitkomst?.zonder_telefoon?.length) {
    return { tekst: t("Niet verstuurd: geen werkende telefoon gevonden voor {naam}.", { naam }), fout: true };
  }
  return { tekst: t("Niet verstuurd."), fout: true };
}

/**
 * De knop om de garagemelding te negeren: "Negeer 15 min", "Negeer 1 uur". Zelfde woorden als
 * `negeer_label` in meldingen/garage.py, zodat de kaart en de telefoon hetzelfde zeggen.
 */
export function negeerNaam(minuten) {
  const uren = minuten / 60;
  if (uren === 1) return t("Negeer 1 uur");
  if (Number.isInteger(uren)) return t("Negeer {n} uur", { n: uren });
  return t("Negeer {n} min", { n: minuten });
}

/**
 * De regel onder de garagedeur in de pop-up (0.139.0). `tijd` maakt van een moment "14:05", op de
 * klok van Home Assistant; `naam` maakt van een persoon een voornaam. Met `persoon` diens eigen
 * minuten (0.145.0).
 */
export function garageRegel({ stand, tijd = (iso) => iso, naam = (id) => id, persoon } = {}) {
  if (stand && !stand.bekend) return t("Actief zodra het dashboard is opgeslagen");
  const g = stand?.garage;
  if (!g?.contact) return t("Nog geen contact gekozen");
  if (g.open === true) {
    if (g.negeer_tot) {
      return g.negeer_door
        ? t("Open · genegeerd tot {tijd} door {naam}", { tijd: tijd(g.negeer_tot), naam: naam(g.negeer_door) })
        : t("Open · genegeerd tot {tijd}", { tijd: tijd(g.negeer_tot) });
    }
    return g.open_sinds ? t("Open sinds {tijd}", { tijd: tijd(g.open_sinds) }) : t("Open");
  }
  if (g.open === false) {
    return t("Dicht · melding na {n} min open", { n: persoon ? garageKeuze(stand, persoon).minuten : g.minuten ?? 5 });
  }
  return t("Contact niet bereikbaar");
}

/**
 * De knoppen onder de garagedeur: negeren zolang hij open staat, en weer melden als er genegeerd
 * wordt. Dicht staat er niets: negeren vervalt dan toch. Sluiten staat hier met opzet niet; dat is
 * de knop op het dashboard zelf.
 *
 * @returns {Array<{id: string, naam: string}>}
 */
export function garageKnoppen(stand) {
  const g = stand?.garage;
  if (!stand?.bekend || g?.open !== true) return [];
  if (g.negeer_tot) return [{ id: "hervat", naam: t("Weer melden") }];
  return (g.negeer ?? []).map((n) => ({ id: `negeer:${n}`, naam: negeerNaam(n) }));
}

/* --------------------------------------------- de garagedeur per persoon (0.145.0) */

/**
 * Ieder kiest in zijn pop-up na hoeveel minuten, hoe vaak daarna en de avondmelding. De eigenaar, 27 november 2026:
 * "maar personen kunnen niet instellen dus na hoeveel minuten etc etc?". In de opslag een lijst van één waarde, onder
 * dezelfde sleutels als `KEUZES` in meldingen/garage.py. Wat iemand niet koos, komt van de kaart; de server stuurt die
 * standaard mee in `stand.garage` (`minuten`, `herhaal`, `avond`, met `null` voor geen avondmelding).
 */
export const GARAGE_AVOND_UIT = "uit";
const GARAGE_MINUTEN = [5, 10, 15, 30, 60];
const GARAGE_HERHAAL = [0, 15, 30, 60, 120];
const GARAGE_AVOND = ["21:00", "22:00", "23:00"];

/** "5 min", "1 uur", "1 uur 30 min". */
export function duurNaam(minuten) {
  const uren = Math.floor(minuten / 60);
  const rest = minuten % 60;
  if (!uren) return t("{n} min", { n: minuten });
  const u = uren === 1 ? t("1 uur") : t("{n} uur", { n: uren });
  return rest ? t("{uur} {n} min", { uur: u, n: rest }) : u;
}

const geheel = (waarde, laag, hoog) => {
  const n = Math.trunc(Number(waarde));
  return Number.isFinite(n) && String(waarde ?? "").trim() !== "" ? Math.max(laag, Math.min(hoog, n)) : null;
};

const klokGeldig = (tijd) => {
  const m = /^\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*$/.exec(String(tijd ?? ""));
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${m[1].padStart(2, "0")}:${m[2]}`;
};

/** Wat de kaart zegt, zoals de server het meestuurt. */
export function garageStandaard(stand) {
  const g = stand?.garage ?? {};
  return {
    minuten: geheel(g.minuten, 1, 24 * 60) ?? 5,
    herhaal: geheel(g.herhaal, 0, 24 * 60) ?? 60,
    avond: g.avond === null ? null : klokGeldig(g.avond) ?? "22:00",
  };
}

/** Wat deze persoon krijgt: zijn keuze, anders de kaart. Dezelfde regels als `voor_persoon` in meldingen/garage.py. */
export function garageKeuze(stand, persoon) {
  const std = garageStandaard(stand);
  const eigen = stand?.keuzes?.[persoon] ?? {};
  const een = (sleutel) => (Array.isArray(eigen[sleutel]) && eigen[sleutel].length ? String(eigen[sleutel][0]) : null);
  const [minuten, herhaal, avond] = [een("garage_minuten"), een("garage_herhaal"), een("garage_avond")];
  return {
    minuten: minuten === null ? std.minuten : geheel(minuten, 1, 24 * 60) ?? std.minuten,
    herhaal: herhaal === null ? std.herhaal : geheel(herhaal, 0, 24 * 60) ?? std.herhaal,
    avond: avond === null ? std.avond : avond === GARAGE_AVOND_UIT ? null : klokGeldig(avond) ?? std.avond,
  };
}

/** Een rijtje waarvan er één aan staat: de vaste waarden, plus de standaard en wat er gekozen is als die er niet in staan. */
function rijtje(vast, standaard, gekozen, naam) {
  const waarden = [...new Set([...vast, standaard, gekozen])].sort((a, b) => a - b);
  return waarden.map((w) => ({ id: String(w), naam: naam(w), aan: w === gekozen }));
}

/**
 * De keuzes onder de garagedeur in de pop-up. `enkel`: er staat er altijd één aan, en een tik kiest die (zie
 * meldingen-scherm.js).
 */
export function garageKeuzes(stand, persoon) {
  const std = garageStandaard(stand);
  const nu = garageKeuze(stand, persoon);
  const avonden = [...new Set([...GARAGE_AVOND, std.avond, nu.avond].filter(Boolean))].sort();
  return [
    { groep: "garage_minuten", kop: t("Eerste melding na"), enkel: true, opties: rijtje(GARAGE_MINUTEN, std.minuten, nu.minuten, duurNaam) },
    {
      groep: "garage_herhaal",
      kop: t("Daarna elke"),
      enkel: true,
      opties: rijtje(GARAGE_HERHAAL, std.herhaal, nu.herhaal, (n) => (n ? duurNaam(n) : t("Niet herhalen"))),
    },
    {
      groep: "garage_avond",
      kop: t("Avondmelding"),
      enkel: true,
      opties: [
        { id: GARAGE_AVOND_UIT, naam: t("Geen"), aan: nu.avond === null },
        ...avonden.map((a) => ({ id: a, naam: a, aan: a === nu.avond })),
      ],
    },
  ];
}

/** Wat er in de opslag komt als iemand `waarde` kiest: null als dat de standaard is, zodat hij de kaart blijft volgen. */
export function nieuweGarageKeuze(stand, groep, waarde) {
  const std = garageStandaard(stand);
  const standaard =
    groep === "garage_minuten" ? String(std.minuten) : groep === "garage_herhaal" ? String(std.herhaal) : std.avond ?? GARAGE_AVOND_UIT;
  return String(waarde) === standaard ? null : [String(waarde)];
}

/** De berichtensensoren op deze kaart, zoals `auto_uit` in kaarten.py ze leest. */
export function autosUit(config) {
  const r = config?.auto_berichten;
  const lijst = Array.isArray(r) ? r : r ? [r] : [];
  return [...new Set(lijst.filter((id) => typeof id === "string" && id.startsWith("sensor.")))];
}

/**
 * Waarover de auto meldt (sinds 0.142.0), in de volgorde van de editor. Dezelfde sleutels als `GEBEURTENISSEN` in
 * meldingen/auto.py. `kort` is het woord in de regel onder de soort in de pop-up.
 */
export const AUTO_GEBEURTENISSEN = [
  { id: "berichten", naam: nt("Berichten van de fabrikant"), kort: nt("berichten") },
  { id: "laden", naam: nt("Klaar met laden"), kort: nt("klaar met laden") },
  { id: "accu", naam: nt("Accu laag"), kort: nt("accu laag") },
];

/** Wat de kaart aanbiedt; zonder `auto_meldingen` alles, net als `auto_uit` in kaarten.py. */
export function autoGebeurtenissen(config) {
  const gekozen = config?.auto_meldingen;
  const alle = AUTO_GEBEURTENISSEN.map((g) => g.id);
  return Array.isArray(gekozen) ? alle.filter((id) => gekozen.includes(id)) : alle;
}

/** Wat deze persoon van de auto wil, binnen wat de kaart aanbiedt. Wie niets koos, krijgt alles. */
export function autoKeuze(config, stand, persoon) {
  const eigen = stand?.keuzes?.[persoon]?.gebeurtenissen;
  const aangeboden = autoGebeurtenissen(config);
  return Array.isArray(eigen) ? aangeboden.filter((g) => eigen.includes(g)) : aangeboden;
}

/** Onder welk percentage de accu laag is, zoals `_accu_grens` in kaarten.py. */
export function autoAccuGrens(config) {
  const n = Math.trunc(Number(config?.auto_accu_grens));
  return Number.isFinite(n) && n >= 1 && n <= 90 ? n : 20;
}

/**
 * De regel onder de auto in de pop-up: waarover, en van welke auto. "Berichten, klaar met laden en accu laag (onder
 * 20%) · Bus". Met `persoon` wat die persoon zelf koos.
 */
export function autoRegel({ config, stand, namen = [], persoon } = {}) {
  if (stand && !stand.bekend) return t("Actief zodra het dashboard is opgeslagen");
  if (!autosUit(config).length) return t("Nog geen auto gekozen");
  const ids = persoon ? autoKeuze(config, stand, persoon) : autoGebeurtenissen(config);
  if (!ids.length) return t("Niets gekozen om te melden");
  const woorden = AUTO_GEBEURTENISSEN.filter((g) => ids.includes(g.id)).map((g) =>
    g.id === "accu" ? t("accu laag (onder {pct}%)", { pct: autoAccuGrens(config) }) : t(g.kort)
  );
  const wat = opsomming(woorden);
  return `${wat[0].toUpperCase()}${wat.slice(1)} · ${opsomming(namen)}`;
}
