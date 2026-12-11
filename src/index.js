/**
 * DomotiApp Lovelace -- de hele familie in één bundel.
 *
 * Dit is de bron-entry. Wat Home Assistant laadt is
 * `custom_components/domotiapp_lovelace/frontend/domotiapp-lovelace.js`, één
 * gebundeld bestand dat hieruit gebouwd wordt en meegecommit staat, want HACS
 * levert wat er in de repo staat.
 *
 * ## Waarom dit een integratie is en geen losse kaartresource
 *
 * De kaartenfamilie kan prima als losse resource. De scenekaart niet: die legt
 * per lichtgroep drie scenes vast, en dat moet aan de serverkant bewaard worden
 * -- anders hangen de scenes aan het dashboard in plaats van aan de kamer, zijn
 * ze weg zodra je de kaart verplaatst, en kan alleen een beheerder ze nog
 * instellen. Daar is Python voor nodig, en dus een integratie. Nu die er toch
 * is, meldt hij de bundel ook zelf aan bij de frontend: geen resource-regel meer
 * die met de hand toegevoegd moet worden.
 *
 * ## Twee families in één bundel
 *
 * De kaarten zijn framework-vrij (`DacCard` in base.js); de scenekaart draait op
 * lit. Dat is met opzet zo gelaten: die kaart is een werkend product met eigen
 * tests, en er is geen enkele reden om zijn logica te herschrijven om aan een
 * andere basisklasse te voldoen. Alleen zijn uiterlijk is gelijkgetrokken met de
 * rest. Wat ze wél delen is de vormtaal uit theme.js en één registratielus.
 *
 * Een kaart erbij? Schrijf hem in `src/cards` en importeer hem hieronder.
 * Registreren doet elke kaart zelf, naast de klasse die hij registreert.
 */

export const VERSION = __CARD_VERSION__;

// Op een Nest Hub met Home Assistant Cast: de laag van de ontvanger weg, zodat een tik bij de kaarten komt (cast.js).
import "./cast.js";

import "./cards/header-card.js";
import "./cards/separator-card.js";
import "./cards/terug-card.js";
import "./cards/light-card.js";
import "./cards/climate-card.js";
import "./cards/hvac-card.js";
import "./cards/airco-card.js";
import "./cards/stofzuiger-card.js";
import "./cards/stofzuiger-kamer-card.js";
import "./cards/boiler-card.js";
import "./cards/vriezer-card.js";
import "./cards/kantoorprinter-card.js";
import "./cards/wifi-card.js";
import "./cards/entities-card.js";
import "./cards/media-card.js";
import "./cards/smoke-card.js";
import "./cards/forecast-card.js";
import "./cards/cover-card.js";
import "./cards/person-card.js";
import "./cards/waste-card.js";
import "./cards/navbar-card.js";
import "./cards/tabs-card.js";
import "./cards/dishwasher-card.js";
import "./cards/laadpaal-card.js";
import "./cards/batterij-card.js";
import "./cards/meldingen-card.js";
import "./cards/automatisering-card.js";
import "./cards/favorieten-card.js";
import "./cards/bot-card.js";
import "./cards/overzicht-card.js";
import "./cards/nieuws-card.js";
import "./cards/brandstof-card.js";
import "./cards/agenda-card.js";
import "./cards/weerstation-card.js";
import "./cards/printer-card.js";
import "./cards/modem-card.js";
import "./cards/tikproef-card.js";
import "./cards/screensaver-card.js";
import "./cards/auto-card.js";
import "./cards/camera-card.js";
import "./cards/infoscherm-card.js";
import "./cards/infoscherm-beheer-card.js";
import "./scene/scene-card.js";
import "./alarm/alarm-card.js";
// Geen kaart maar een BADGE: hij staat in de kop van de view en meldt zich in
// `window.customBadges`. Zie registratie.js voor het gemeten verschil.
import "./badges/template-badge.js";
import "./badges/terug-badge.js";
// Het bevestigingsscherm. Geen kaart, maar wel altijd nodig: `runAction` vraagt
// het aan zodra een actie `confirmation` draagt. Zie de kop van vraag.js.
import "./vraag.js";
import "./editor/foto-picker.js";

import { startRegistratie } from "./registratie.js";
import { startVerversing } from "./verouderd.js";

// Pas hier, als alle kaarten zich hebben aangemeld: één wachtlus voor de hele
// bundel in plaats van tien.
startRegistratie((bericht) => console.warn(`domotiapp-lovelace: ${bericht}`));

// Draait deze pagina straks verouderde code, dan herlaadt hij zichzelf. Dat is
// hier de plek en niet in een kaart: het gaat over de hele bundel, en het hoort
// één keer te gebeuren en niet per kaart op het dashboard.
//
// `import.meta.url` is de URL waarmee deze bundel geladen is, inclusief de
// `?v=`-hash die de lader eraan gaf. Zie verouderd.js voor waarom de lader
// alléén niet genoeg was.
startVerversing({ eigenUrl: import.meta.url });

// Eén regel, één keer. Een bundel die niets zegt is een bundel die je niet kunt
// onderscheiden van een bundel die niet geladen is.
console.info(
  `%c DOMOTIAPP-LOVELACE %c ${VERSION} `,
  "background:#026fa1;color:#e8e4de;font-weight:600;border-radius:3px 0 0 3px;padding:2px 6px",
  "background:#12120f;color:#e8e4de;border-radius:0 3px 3px 0;padding:2px 6px"
);
