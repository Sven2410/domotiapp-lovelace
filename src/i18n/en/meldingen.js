/** Het Engels van afval, personen, weer, rookmelder en meldingen (sinds 0.82.0). */
export const MELDINGEN = {
  // afval-logica.js
  "aan de weg": "at the kerb",
  "nu aan de weg": "at the kerb now",
  "over {n} dagen": "in {n} days",
  "dag": "day",
  "dagen": "days",
  "Staat buiten · {naam}": "Put out · {naam}",
  "Staat buiten": "Put out",

  // waste-card.js
  "geen datum": "no date",
  "is geweest": "has passed",
  "sensor ontbreekt": "sensor missing",
  "vandaag": "today",
  "Kies minstens één afvalsensor waarvan de status een datum is, of een agenda met de ophaaldagen.":
    "Choose at least one waste sensor whose state is a date, or a calendar with the collection days.",
  "Geen ophaaldata gevonden. Controleer of de gekozen sensoren een datum als toestand hebben.":
    "No collection dates found. Check that the chosen sensors have a date as their state.",
  "Afvalkalender": "Waste calendar",
  "Kleur voor {naam}": "Colour for {naam}",
  "Lijst (eerstvolgende uitgelicht)": "List (next one highlighted)",
  "Over de breedte (veel lager)": "Full width (much lower)",
  "Afvalsensoren": "Waste sensors",
  "Eerstvolgende uitlichten": "Highlight the next one",
  "Overige data tonen": "Show other dates",
  "Over de breedte zet alle bakken naast elkaar in plaats van onder elkaar. Vier bakken passen dan op één rasterrij in plaats van vier — dat scheelt bijna tweehonderd pixels. De eerstvolgende licht op.":
    "Full width puts all bins side by side instead of below each other. Four bins then fit on one grid row instead of four, which saves almost two hundred pixels. The next one is highlighted.",
  "Sensoren waarvan de status een datum is, bijvoorbeeld 18-08-2026, of een agenda met elke ophaling als afspraak en de soort als titel. De kaart sorteert zelf; laat een kleur leeg om de bakkleur op de naam te laten kiezen.":
    "Sensors whose state is a date, for example 18-08-2026, or a calendar with each collection as an event and the type as its title. The card sorts them itself; leave a colour empty to let the name choose the bin colour.",
  "DomotiApp Afvalkalender": "DomotiApp Waste Calendar",
  "Eerstvolgende ophaling als hero, de rest eronder. Kleur per fractie.":
    "The next collection up front, the rest below. A colour per waste type.",

  // person-card.js
  "Onbekend": "Unknown",
  "Kies minstens één persoon.": "Choose at least one person.",
  "Personen": "People",
  "Thuis is groen, weg is rood, geen melding is oranje. Per persoon kun je hieronder een eigen naam zetten.":
    "Home is green, away is red, no report is orange. You can set a name of your own for each person below.",
  "DomotiApp Personen": "DomotiApp People",
  "Wie er thuis is, compact. Het hele huishouden in één kaart.": "Who is home, compact. The whole household in one card.",

  // forecast-card.js
  "Kies een weerentiteit.": "Choose a weather entity.",
  "Geen verbinding voor de voorspelling.": "No connection for the forecast.",
  "Deze weerbron geeft geen uurvoorspelling.": "This weather source has no hourly forecast.",
  "Deze weerbron geeft geen dagvoorspelling.": "This weather source has no daily forecast.",
  "Nog geen voorspelling ontvangen…": "No forecast received yet…",
  "Per dag": "Daily",
  "Per uur": "Hourly",
  "Weerentiteit": "Weather entity",
  "Naam (overschrijft die van de weerbron)": "Name (overrides the weather source's)",
  "Voorspelling": "Forecast",
  "Hoeveel punten": "How many points",
  "Nu-regel tonen": "Show current conditions",
  "Meer hoeft er niet ingevuld te worden: de kaart leest zelf uit wat je weerbron levert.":
    "Nothing else needs filling in: the card reads what your weather source provides.",
  "Niet elke weerbron kan allebei. Kan hij het niet, dan zegt de kaart dat in plaats van leeg te blijven.":
    "Not every weather source can do both. If it can't, the card says so instead of staying empty.",
  "DomotiApp Weersvoorspelling": "DomotiApp Weather Forecast",
  "Vandaag groot, de dagen erna op een rij. Eén entiteit invullen.":
    "Today large, the days after in a row. Fill in one entity.",

  // weer-animatie.js: de namen van Home Assistant
  "Zonnig": "Sunny",
  "Heldere nacht": "Clear, night",
  "Half bewolkt": "Partly cloudy",
  "Bewolkt": "Cloudy",
  "Regen": "Rainy",
  "Stortregen": "Pouring",
  "Hagel": "Hail",
  "Onweer": "Lightning",
  "Onweer met regen": "Lightning, rainy",
  "Sneeuw": "Snowy",
  "Natte sneeuw": "Snowy, rainy",
  "Mist": "Fog",
  "Winderig": "Windy",
  "Winderig en bewolkt": "Windy, cloudy",
  "Uitzonderlijk weer": "Exceptional",

  // smoke-logica.js
  "Rook": "Smoke",
  "Rook gedetecteerd": "Smoke detected",
  "Koolmonoxide": "Carbon monoxide",
  "Koolmonoxide gedetecteerd": "Carbon monoxide detected",
  "Warmte": "Heat",
  "Te warm": "Too hot",
  "Normaal": "Normal",
  "Batterij": "Battery",
  "Rustig": "Quiet",
  "Batterij bijna leeg ({pct}%)": "Battery low ({pct}%)",
  "Alles rustig": "All clear",

  // smoke-card.js
  "Kies minstens één entiteit: rook, koolmonoxide, warmte, temperatuur of batterij.":
    "Choose at least one entity: smoke, carbon monoxide, heat, temperature or battery.",
  "onbekend": "unknown",
  "Alarm": "Alarm",
  "Naam (overschrijft die van de melder)": "Name (overrides the detector's)",
  "Tikken op de kaart": "Tap on the card",
  "Vasthouden op de kaart": "Hold on the card",
  "Alle vijf zijn optioneel: vul in wat je melder heeft. Wat je leeg laat, komt niet op de kaart.":
    "All five are optional: fill in what your detector has. Whatever you leave empty stays off the card.",
  "Een percentage of een 'batterij bijna leeg'-sensor. Onder de 20% meldt de kaart het uit zichzelf.":
    "A percentage or a 'battery low' sensor. Below 20% the card reports it by itself.",
  "DomotiApp Rookmelder": "DomotiApp Smoke Detector",
  "Rook, koolmonoxide, warmte, temperatuur en batterij — alles optioneel.":
    "Smoke, carbon monoxide, heat, temperature and battery, all optional.",

  // meldingen-logica.js
  "staat buiten ({door})": "put out ({door})",
  "staat buiten": "put out",
  "Vandaag {wat}": "Today {wat}",
  "Morgen {wat}": "Tomorrow {wat}",
  "melding verstuurd": "notification sent",
  "melding om {tijd}": "notification at {tijd}",
  "Afvalmeldingen": "Waste notifications",
  "Actief zodra het dashboard is opgeslagen": "Active once the dashboard is saved",
  "Nog geen afvalsensor gekozen": "No waste sensor chosen yet",
  "de avond ervoor om {tijd}": "the evening before at {tijd}",
  "de ochtend zelf om {tijd}": "the morning itself at {tijd}",
  "Verstuurd naar {naam}: “{titel}”. Kijk op de telefoon.": "Sent to {naam}: “{titel}”. Check the phone.",
  "Niet verstuurd: geen werkende telefoon gevonden voor {naam}.": "Not sent: no working phone found for {naam}.",
  "Niet verstuurd.": "Not sent.",

  // meldingen-card.js
  "Geen telefoon gevonden. Zonder de app van Home Assistant krijgt {naam} niets, ook niet met een vinkje.":
    "No phone found. Without the Home Assistant app, {naam} gets nothing, even with a tick.",
  "Proef mislukt: {fout}": "Test failed: {fout}",
  "Geen telefoon gevonden": "No phone found",
  "Meldingen van {naam} instellen": "Set notifications for {naam}",
  "Sensoren en tijden": "Sensors and times",
  "Afval morgen": "Waste tomorrow",
  "Melding de avond ervoor": "Notification the evening before",
  "Afval vandaag": "Waste today",
  "Melding op de dag zelf": "Notification on the day itself",
  "Wie er op de kaart staat. Met het potlood kiest ieder zelf welke meldingen hij krijgt. De telefoon wordt bij de persoon gezocht (de app van Home Assistant); vindt de kaart er geen, dan staat dat op de rij.":
    "Who is on the card. With the pencil, everyone chooses which notifications they get. The phone is looked up from the person (the Home Assistant app); if the card finds none, the row says so.",
  "Een herinnering om de container buiten te zetten: de avond ervoor en de ochtend zelf, met een knop 'Staat buiten' in de melding.":
    "A reminder to put the bin out: the evening before and the morning itself, with a 'Put out' button in the notification.",
  "De sensor die zegt wat er MORGEN opgehaald wordt, zoals sensor.mijnafvalwijzer_morgen, of een agenda met elke ophaling als afspraak en de soort als titel. Leeg laten: geen melding de avond ervoor.":
    "The sensor that says what is collected TOMORROW, such as sensor.mijnafvalwijzer_morgen, or a calendar with each collection as an event and the type as its title. Leave empty: no notification the evening before.",
  "De standaard; ieder kan in zijn pop-up een eigen tijd kiezen. Leeg is 19:30.": "The default; everyone can choose their own time in their pop-up. Empty is 19:30.",
  "De sensor die zegt wat er VANDAAG opgehaald wordt, of dezelfde agenda. Leeg laten: geen melding op de dag zelf.":
    "The sensor that says what is collected TODAY, or the same calendar. Leave empty: no notification on the day itself.",
  "De standaard; ieder kan in zijn pop-up een eigen tijd kiezen. Leeg is 07:30. Vervalt als iemand de avond ervoor in de melding op 'Staat buiten' tikte.":
    "The default; everyone can choose their own time in their pop-up. Empty is 07:30. Skipped if someone tapped 'Put out' in the notification the evening before.",
  "DomotiApp Meldingen": "DomotiApp Notifications",

  // meldingen-scherm.js
  "Meldingen op de telefoon": "Notifications on the phone",
  "Stuur een proefmelding": "Send a test notification",
  "Op deze kaart staan nog geen meldingen aan. Zet ze aan in de editor van de kaart.":
    "No notifications are switched on for this card yet. Switch them on in the card's editor.",
  "{soort} voor {naam}: aan": "{soort} for {naam}: on",
  "{soort} voor {naam}: uit": "{soort} for {naam}: off",
  "Versturen…": "Sending…",
  "Keuzes tonen": "Show choices",
  "Keuzes verbergen": "Hide choices",

  // De robotstofzuiger (0.85.0)
  "Robots en meldingen": "Robots and notifications",
  "Robots": "Robots",
  "Waarover": "Notify about",
  "Een melding als de robot klaar is, een storing heeft, water of een lege tank nodig heeft, of als een onderdeel aan de beurt is.":
    "A notification when the robot has finished, has a fault, needs water or an empty tank, or when a part is due.",
  "De robots waarover gemeld wordt. Werkt met Dreame (dreame_vacuum).": "The robots to notify about. Works with Dreame (dreame_vacuum).",
  "Wat iedereen in zijn pop-up kan kiezen. Ieder kiest daar zelf waarover en van welke robot; wie niets kiest krijgt alles wat hier aan staat. Water en stofzak: de schoonwatertank, de vuilwatertank en de stofzak. Onderhoud: een onderdeel met 10 % of minder over.":
    "What everyone can choose in their pop-up. Each person picks what about and which robot there; whoever picks nothing gets everything switched on here. Water and dust bag: the clean water tank, the dirty water tank and the dust bag. Maintenance: a part with 10 % or less left.",
  "Te kiezen": "To choose from",
  "Van welke robot": "Which robot",
  "De personen van het huis, met per persoon een potlood: kies welke herinneringen hij op zijn telefoon krijgt. Afval, de robotstofzuiger, de camera, de garagedeur en de auto.":
    "The people of the house, each with a pencil: choose which reminders they get on their phone. Waste, the robot vacuum, the camera, the garage door and the car.",
  "Klaar met schoonmaken": "Finished cleaning",
  "klaar": "finished",
  "Water en stofzak": "Water and dust bag",
  "tanks": "tanks",
  "onderhoud": "maintenance",
  "Nog geen stofzuiger gekozen": "No vacuum chosen yet",
  "Niets gekozen om te melden": "Nothing chosen to notify about",

  // Afval per persoon (0.87.0)
  "Wanneer": "When",
  "Welke bakken": "Which bins",
  "Bakken om uit te kiezen": "Bins to choose from",
  "Ieder kiest in zijn pop-up zelf wanneer, hoe laat en welke bakken. De bakken leert de kaart vanzelf zodra de sensor ze noemt; vul ze hier in om ze meteen te kunnen kiezen.":
    "Each person picks when, what time and which bins in their own pop-up. The card learns the bins as soon as the sensor mentions them; fill them in here to be able to pick them right away.",
  "De avond ervoor": "The evening before",
  "De ochtend zelf": "That morning",

  // De camera (0.109.0)
  "Camerameldingen": "Camera notifications",
  "Van welke camera": "Which camera",
  "Nog geen camera met snapshots en meldingen": "No camera with snapshots and notifications yet",
  "De meldingen van de camerakaarten met Snapshots en meldingen. Ieder vinkt in zijn pop-up zelf aan of hij ze krijgt, van welke camera en waarover (mens, voertuig, aanbellen...). Wie nog niets koos, krijgt wat de camerakaart hem al gaf. Wie niet op deze kaart staat, houdt wat de camerakaart zegt.":
    "The notifications of the camera cards with Snapshots and notifications. Each person ticks in their own pop-up whether they get them, from which camera and what about (person, vehicle, doorbell...). Whoever has not chosen yet gets what the camera card already gave them. Whoever is not on this card keeps what the camera card says.",

  // Garagedeur (0.139.0)
  "Garagedeur": "Garage door",
  "Negeer 1 uur": "Ignore for 1 hour",
  "Negeer {n} uur": "Ignore for {n} hours",
  "Negeer {n} min": "Ignore for {n} min",
  "Nog geen contact gekozen": "No contact chosen yet",
  "Open · genegeerd tot {tijd} door {naam}": "Open · ignored until {tijd} by {naam}",
  "Open · genegeerd tot {tijd}": "Open · ignored until {tijd}",
  "Open sinds {tijd}": "Open since {tijd}",
  "Dicht · melding na {n} min open": "Closed · notification after {n} min open",
  "Contact niet bereikbaar": "Contact unavailable",
  "Weer melden": "Notify again",
  // Afval per persoon: de tijd (0.146.0)
  "Avond ervoor om": "Evening before at",
  "Ochtend zelf om": "Morning itself at",
  // Per persoon (0.145.0)
  "Eerste melding na": "First notification after",
  "Daarna elke": "Then every",
  "Niet herhalen": "Don't repeat",
  "Geen": "None",
  "1 uur": "1 hour",
  "{n} uur": "{n} hours",
  "{n} min": "{n} min",
  "{uur} {n} min": "{uur} {n} min",
  "Deur, bediening en tijden": "Door, control and times",
  "Contact van de deur": "Door contact",
  "Naam in de melding": "Name in the notification",
  "Eerste melding na (minuten open)": "First notification after (minutes open)",
  "Daarna elke (minuten)": "Then every (minutes)",
  "Negeren": "Ignore",
  "Avondmelding": "Evening notification",
  "Avondmelding om": "Evening notification at",
  "Tot morgen betekent tot": "Until tomorrow means until",
  "Pad bij een tik op de melding": "Path when the notification is tapped",
  "Een melding als de garagedeur openstaat, met Sluiten en negeren erin. Ieder kiest in zijn pop-up of hij hem krijgt, na hoeveel minuten, hoe vaak daarna en de avondmelding; wat hieronder staat is de standaard voor wie niets kiest. Negeren geldt voor het hele huis.":
    "A notification when the garage door is left open, with Close and ignore in it. Everyone chooses in their pop-up whether they get it, after how many minutes, how often after that and the evening notification; what is below is the default for whoever chooses nothing. Ignoring counts for the whole house.",
  "Het magneetcontact op de deur: aan is open. Dit is de waarheid, ook als de deur met een gewone afstandsbediening dichtgaat.":
    "The magnetic contact on the door: on is open. This is the truth, also when the door is closed with an ordinary remote.",
  "Wat de deur laat bewegen, zoals een schakelaar met een puls. Sluiten stuurt alleen iets als het contact open zegt. Leeg laten: geen knop Sluiten in de melding.":
    "What moves the door, such as a switch with a pulse. Close only sends something when the contact says open. Leave empty: no Close button in the notification.",
  "Leeg laten: Garagedeur.": "Leave empty: Garage door.",
  "De standaard voor wie in zijn pop-up niets kiest; leeg is 5.": "The default for whoever chooses nothing in their pop-up; empty is 5.",
  "Zolang hij open staat. De standaard voor wie in zijn pop-up niets kiest; leeg is 60, 0 is geen herinnering.":
    "As long as it is open. The default for whoever chooses nothing in their pop-up; empty is 60, 0 is no reminder.",
  "De knoppen om de melding een tijd te negeren, in minuten. Op Android passen er twee naast Sluiten; de rest staat in de pop-up van de kaart.":
    "The buttons to ignore the notification for a while, in minutes. On Android two fit next to Close; the rest are in the pop-up of the card.",
  "Staat de deur om deze tijd open, dan komt er hoe dan ook een melding, ook als er genegeerd wordt, met een knop Tot morgen. De standaard: ieder kan in zijn pop-up een andere tijd kiezen, of geen.":
    "If the door is open at this time, a notification comes regardless, even while ignored, with an Until tomorrow button. The default: everyone can choose a different time in their pop-up, or none.",
  "Standaard 07:00.": "Default 07:00.",
  "Waar een tik op de melding naartoe gaat, zoals /dashboard-home/0#garage. Leeg laten: de app opent gewoon.":
    "Where a tap on the notification goes, such as /dashboard-home/0#garage. Leave empty: the app just opens.",

  // De auto (0.141.0)
  "Autoberichten": "Car messages",
  "Auto's": "Cars",
  "Nog geen auto gekozen": "No car chosen yet",
  "Bij elk nieuw bericht van {namen}": "On every new message from {namen}",
  "Een melding bij elk nieuw bericht van de auto, zoals een waarschuwing over de bandenspanning, als hij klaar is met laden, en als de accu laag is. Ieder kiest in zijn pop-up zelf waarover. Wat er al stond als je hem aanzet, komt niet als melding.":
    "A notification for every new message from the car, such as a tyre pressure warning, when it has finished charging, and when the battery is low. Everyone chooses in their pop-up what about. Messages already there when you switch it on do not come as a notification.",
  "De sensor met de berichten van de fabrikant, per auto één. Laadstatus, stekker en accu zoekt de kaart zelf op dezelfde auto. Werkt met FordPass.":
    "The sensor with the manufacturer's messages, one per car. The card finds the charging status, plug and battery of the same car itself. Works with FordPass.",
  "Wat iedereen in zijn pop-up kan kiezen. Klaar met laden: 15 minuten niet meer laden terwijl de stekker erin zit. Accu laag: 5 minuten onder de grens zonder stekker, één keer tot hij weer 5% boven de grens is geweest.":
    "What everyone can choose in their pop-up. Finished charging: 15 minutes without charging while still plugged in. Battery low: 5 minutes below the limit without the plug, once until it has been 5% above the limit again.",
  "Accu laag onder (%)": "Battery low below (%)",
  "Standaard 20.": "Default 20.",
  "Berichten van de fabrikant": "Messages from the manufacturer",
  "berichten": "messages",
  "Klaar met laden": "Finished charging",
  "klaar met laden": "finished charging",
  "Accu laag": "Battery low",
  "accu laag": "battery low",
  "accu laag (onder {pct}%)": "battery low (below {pct}%)",
  "Waar een tik op de melding naartoe gaat, zoals /dashboard-home/0#auto. Leeg laten: de app opent gewoon.":
    "Where a tap on the notification goes, such as /dashboard-home/0#auto. Leave empty: the app just opens.",
};
