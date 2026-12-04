import {
  BusLine,
  BusStop,
  TariffStepId,
  TariffStepInfo,
  TicketProduct,
} from '../types/ticketing';

export const BUS_LINES: BusLine[] = [
  {
    id: 'linie-71',
    number: '71',
    name: 'Aalen ZOB – Wasseralfingen – Ellwangen ZOB',
    operator: 'OVA / OstalbMobil',
    stops: [
      { id: 'aa-zob', name: 'Aalen ZOB', shortName: 'Aalen ZOB', zone: 10, zoneName: 'Aalen Stadt', kmFromStart: 0 },
      { id: 'aa-rathaus', name: 'Aalen Rathaus / Marktplatz', shortName: 'Rathaus', zone: 10, zoneName: 'Aalen Stadt', kmFromStart: 1.1 },
      { id: 'aa-ksk', name: 'Aalen Ostalbkreis / Landratsamt', shortName: 'Landratsamt', zone: 10, zoneName: 'Aalen Stadt', kmFromStart: 2.3 },
      { id: 'aa-wa-bahnhof', name: 'Wasseralfingen Bahnhof', shortName: 'Wasseralf. Bf', zone: 11, zoneName: 'Wasseralfingen', kmFromStart: 4.6 },
      { id: 'aa-wa-spiesel', name: 'Wasseralfingen Spiesel', shortName: 'Spiesel', zone: 11, zoneName: 'Wasseralfingen', kmFromStart: 6.0 },
      { id: 'aa-hofen', name: 'Hofen Ortsmitte', shortName: 'Hofen', zone: 12, zoneName: 'Hofen / Goldshöfe', kmFromStart: 8.5 },
      { id: 'aa-goldshoefe', name: 'Goldshöfe Bahnhof', shortName: 'Goldshöfe', zone: 12, zoneName: 'Hofen / Goldshöfe', kmFromStart: 10.2 },
      { id: 'el-schrezheim', name: 'Schrezheim Bundesstraße', shortName: 'Schrezheim', zone: 20, zoneName: 'Ellwangen', kmFromStart: 14.8 },
      { id: 'el-spital', name: 'Ellwangen St. Anna-Virngrund', shortName: 'EL Klinik', zone: 20, zoneName: 'Ellwangen', kmFromStart: 16.4 },
      { id: 'el-zob', name: 'Ellwangen ZOB / Bahnhof', shortName: 'Ellwangen ZOB', zone: 20, zoneName: 'Ellwangen', kmFromStart: 18.0 },
    ],
  },
  {
    id: 'linie-1',
    number: '1',
    name: 'Aalen ZOB – Hochschule – Oberkochen – Königsbronn',
    operator: 'OVA / OstalbMobil',
    stops: [
      { id: 'l1-aa-zob', name: 'Aalen ZOB', shortName: 'Aalen ZOB', zone: 10, zoneName: 'Aalen Stadt', kmFromStart: 0 },
      { id: 'l1-hochschule', name: 'Aalen Hochschule / Campus', shortName: 'Hochschule', zone: 10, zoneName: 'Aalen Stadt', kmFromStart: 2.1 },
      { id: 'l1-unterkochen', name: 'Unterkochen Rathaus', shortName: 'Unterkochen', zone: 13, zoneName: 'Unterkochen', kmFromStart: 4.9 },
      { id: 'l1-zeiss-nord', name: 'Oberkochen Carl Zeiss Tor 1', shortName: 'Zeiss Nord', zone: 14, zoneName: 'Oberkochen', kmFromStart: 8.6 },
      { id: 'l1-oberkochen-bf', name: 'Oberkochen Bahnhof', shortName: 'Oberkochen Bf', zone: 14, zoneName: 'Oberkochen', kmFromStart: 9.8 },
      { id: 'l1-itzenberg', name: 'Itzelberg Brenzursprung', shortName: 'Itzelberg', zone: 15, zoneName: 'Königsbronn', kmFromStart: 13.4 },
      { id: 'l1-koenigsbronn', name: 'Königsbronn Rathaus / ZOB', shortName: 'Königsbronn', zone: 15, zoneName: 'Königsbronn', kmFromStart: 15.2 },
    ],
  },
  {
    id: 'linie-7695',
    number: '7695',
    name: 'Aalen ZOB – Essingen – Mögglingen – Schwäbisch Gmünd ZOB',
    operator: 'RBS / OstalbMobil',
    stops: [
      { id: 'l95-aa-zob', name: 'Aalen ZOB', shortName: 'Aalen ZOB', zone: 10, zoneName: 'Aalen Stadt', kmFromStart: 0 },
      { id: 'l95-essingen', name: 'Essingen Rathausplatz', shortName: 'Essingen', zone: 16, zoneName: 'Essingen', kmFromStart: 6.5 },
      { id: 'l95-moegglingen', name: 'Mögglingen Bahnhof / Mitte', shortName: 'Mögglingen', zone: 32, zoneName: 'Mögglingen', kmFromStart: 12.0 },
      { id: 'l95-boebingen', name: 'Böbingen (Rems) Römerhalle', shortName: 'Böbingen', zone: 31, zoneName: 'Böbingen / Heubach', kmFromStart: 15.6 },
      { id: 'l95-hussenhofen', name: 'Hussenhofen Ortsmitte', shortName: 'Hussenhofen', zone: 30, zoneName: 'Schwäb. Gmünd', kmFromStart: 20.1 },
      { id: 'l95-gd-ost', name: 'Schwäb. Gmünd Hochschule / Ost', shortName: 'GD Ost', zone: 30, zoneName: 'Schwäb. Gmünd', kmFromStart: 22.8 },
      { id: 'l95-gd-zob', name: 'Schwäbisch Gmünd ZOB', shortName: 'Gmünd ZOB', zone: 30, zoneName: 'Schwäb. Gmünd', kmFromStart: 24.5 },
    ],
  },
  {
    id: 'linie-63',
    number: '63',
    name: 'Schwäbisch Gmünd ZOB – Mutlangen – Spraitbach – Gschwend',
    operator: 'Stadtbus Gmünd / OstalbMobil',
    stops: [
      { id: 'l63-gd-zob', name: 'Schwäbisch Gmünd ZOB', shortName: 'Gmünd ZOB', zone: 30, zoneName: 'Schwäb. Gmünd', kmFromStart: 0 },
      { id: 'l63-klinik', name: 'Mutlangen Stauferklinikum', shortName: 'Klinikum', zone: 33, zoneName: 'Mutlangen', kmFromStart: 4.4 },
      { id: 'l63-mutlangen', name: 'Mutlangen Ortsmitte', shortName: 'Mutlangen', zone: 33, zoneName: 'Mutlangen', kmFromStart: 5.5 },
      { id: 'l63-spraitbach', name: 'Spraitbach Rathaus', shortName: 'Spraitbach', zone: 34, zoneName: 'Spraitbach', kmFromStart: 11.8 },
      { id: 'l63-ruppertshofen', name: 'Ruppertshofen Krone', shortName: 'Ruppertshofen', zone: 35, zoneName: 'Frickenhofer Höhe', kmFromStart: 15.2 },
      { id: 'l63-gschwend', name: 'Gschwend Marktplatz', shortName: 'Gschwend', zone: 36, zoneName: 'Gschwend', kmFromStart: 21.0 },
    ],
  },
  {
    id: 'linie-7681',
    number: '7681',
    name: 'Ellwangen ZOB – Westhausen – Lauchheim – Bopfingen – Neresheim',
    operator: 'Beck+Schubert / OstalbMobil',
    stops: [
      { id: 'l81-el-zob', name: 'Ellwangen ZOB / Bahnhof', shortName: 'Ellwangen ZOB', zone: 20, zoneName: 'Ellwangen', kmFromStart: 0 },
      { id: 'l81-westhausen', name: 'Westhausen Rathaus', shortName: 'Westhausen', zone: 22, zoneName: 'Westhausen', kmFromStart: 7.4 },
      { id: 'l81-lauchheim', name: 'Lauchheim Marktplatz', shortName: 'Lauchheim', zone: 41, zoneName: 'Lauchheim', kmFromStart: 12.1 },
      { id: 'l81-bopfingen', name: 'Bopfingen Bahnhof / Ipf', shortName: 'Bopfingen', zone: 40, zoneName: 'Bopfingen', kmFromStart: 18.6 },
      { id: 'l81-elchingen', name: 'Elchingen (Härtsfeld)', shortName: 'Elchingen', zone: 42, zoneName: 'Härtsfeld', kmFromStart: 25.0 },
      { id: 'l81-neresheim', name: 'Neresheim ZOB / Abtei', shortName: 'Neresheim', zone: 43, zoneName: 'Neresheim', kmFromStart: 31.2 },
    ],
  },
];

export const TARIFF_STEPS: TariffStepInfo[] = [
  { id: 'K', label: 'Kurzstrecke (bis 3 Halte)', shortLabel: 'Kurz', description: 'Gültig bis 3 Haltestellen ohne Umstieg' },
  { id: '1', label: 'Preisstufe 1 (1 Zone)', shortLabel: 'PS 1', description: 'Fahrt innerhalb einer Tarifzone' },
  { id: '2', label: 'Preisstufe 2 (2 Zonen)', shortLabel: 'PS 2', description: 'Fahrt über 2 angrenzende Tarifzonen' },
  { id: '3', label: 'Preisstufe 3 (3 Zonen)', shortLabel: 'PS 3', description: 'Regionalfahrt über 3 Tarifzonen' },
  { id: '4', label: 'Preisstufe 4 (4 Zonen)', shortLabel: 'PS 4', description: 'Regionalfahrt über 4 Tarifzonen' },
  { id: '5', label: 'Preisstufe 5 (5 Zonen)', shortLabel: 'PS 5', description: 'Kreisweite Verbindung 5 Zonen' },
  { id: '6', label: 'Preisstufe 6 (6 Zonen)', shortLabel: 'PS 6', description: 'Großraumverbindung 6 Zonen' },
  { id: '7', label: 'Preisstufe 7 (7+ Zonen)', shortLabel: 'PS 7', description: 'Ostalb-Langstrecke 7+ Zonen' },
  { id: 'N', label: 'Gesamtnetz OstalbMobil', shortLabel: 'Netz', description: 'Freie Fahrt im gesamten Verbundgebiet' },
];

export const TICKET_PRODUCTS: TicketProduct[] = [
  // Einzelfahrscheine
  {
    id: 'einzel-erw',
    name: 'Einzelfahrschein Erwachsene',
    shortName: 'Erwachsene',
    group: 'einzel',
    description: 'Einfache Fahrt für Personen ab 15 Jahren inkl. Umstieg',
    validityLabel: 'Sofort gültig · 90–180 Min.',
    pricingMode: 'zone',
    zonePrices: {
      K: 2.00,
      '1': 2.80,
      '2': 3.60,
      '3': 4.50,
      '4': 5.40,
      '5': 6.30,
      '6': 7.20,
      '7': 8.10,
      N: 9.20,
    },
    vatRate: 7,
  },
  {
    id: 'einzel-kind',
    name: 'Einzelfahrschein Kind (6–14 J.)',
    shortName: 'Kind (6–14)',
    group: 'einzel',
    description: 'Ermäßigte Einzelfahrt für Kinder von 6 bis einschließlich 14 Jahren',
    validityLabel: 'Sofort gültig · 90–180 Min.',
    pricingMode: 'zone',
    zonePrices: {
      K: 1.30,
      '1': 1.70,
      '2': 2.20,
      '3': 2.70,
      '4': 3.20,
      '5': 3.80,
      '6': 4.30,
      '7': 4.90,
      N: 5.50,
    },
    vatRate: 7,
  },
  {
    id: 'kurzstrecke-erw',
    name: 'Kurzstrecken-Ticket',
    shortName: 'Kurzstrecke',
    group: 'einzel',
    description: 'Für maximal 3 Haltestellen ab Einstieg ohne Umstieg',
    validityLabel: 'Max. 3 Haltestellen · kein Umstieg',
    pricingMode: 'fixed',
    fixedPrice: 2.00,
    vatRate: 7,
  },
  {
    id: 'anschluss-bw',
    name: 'Anschlussfahrschein / D-Ticket Übergang',
    shortName: 'Anschluss',
    group: 'einzel',
    description: 'Anschlussfahrt bei Verbundüberschreitung oder Sondertarif',
    validityLabel: 'Nur mit gültigem Grundticket',
    pricingMode: 'zone',
    zonePrices: {
      K: 1.80,
      '1': 2.20,
      '2': 2.90,
      '3': 3.60,
      '4': 4.30,
      '5': 5.00,
      '6': 5.80,
      '7': 6.50,
      N: 7.40,
    },
    vatRate: 7,
  },

  // Tageskarten
  {
    id: 'tages-einzel',
    name: 'Tageskarte Einzel (Erwachsene)',
    shortName: 'Tages Einzel',
    group: 'tages',
    description: 'Beliebig viele Fahrten am Geltungstag in der gewählten Zone',
    validityLabel: 'Gültig bis Betriebsschluss (03:00 Uhr)',
    pricingMode: 'zone',
    zonePrices: {
      K: 5.60,
      '1': 5.80,
      '2': 7.40,
      '3': 9.20,
      '4': 10.90,
      '5': 12.60,
      '6': 14.30,
      '7': 16.00,
      N: 17.80,
    },
    vatRate: 7,
  },
  {
    id: 'tages-kind',
    name: 'Tageskarte Kind (6–14 J.)',
    shortName: 'Tages Kind',
    group: 'tages',
    description: 'Ganztägige Fahrtberechtigung für Kinder von 6–14 Jahren',
    validityLabel: 'Gültig bis Betriebsschluss (03:00 Uhr)',
    pricingMode: 'zone',
    zonePrices: {
      K: 3.40,
      '1': 3.60,
      '2': 4.50,
      '3': 5.50,
      '4': 6.60,
      '5': 7.60,
      '6': 8.60,
      '7': 9.60,
      N: 10.70,
    },
    vatRate: 7,
  },
  {
    id: 'tages-gruppe',
    name: 'Tageskarte Gruppe / Familie',
    shortName: 'Gruppe (5 Pers.)',
    group: 'tages',
    description: 'Für bis zu 5 Personen gemeinsam im gewählten Geltungsbereich',
    validityLabel: 'Bis zu 5 Personen · ganztägig',
    pricingMode: 'zone',
    zonePrices: {
      K: 10.80,
      '1': 11.20,
      '2': 14.20,
      '3': 17.40,
      '4': 20.50,
      '5': 23.80,
      '6': 26.90,
      '7': 29.50,
      N: 32.00,
    },
    vatRate: 7,
    passengerNote: 'Max. 5 Personen',
  },
  {
    id: 'senioren-tag',
    name: 'Senioren-Tagesticket (65plus)',
    shortName: 'Senioren 65+',
    group: 'tages',
    description: 'Tageskarte ab 09:00 Uhr (Wochenende ganztägig) ab 65 Jahren',
    validityLabel: 'Mo–Fr ab 09:00 · Sa/So ganztags',
    pricingMode: 'fixed',
    fixedPrice: 7.90,
    vatRate: 7,
  },

  // Zusatz: Fahrrad, Hund, Zuschläge
  {
    id: 'fahrrad-einzel',
    name: 'Fahrradkarte (Einzelfahrt)',
    shortName: 'Fahrrad Einzel',
    group: 'zusatz',
    description: 'Fahrradmitnahme je nach Kapazität im Bus (1 Fahrrad)',
    validityLabel: 'Einfache Fahrt · nur bei freiem Platz',
    pricingMode: 'fixed',
    fixedPrice: 2.50,
    vatRate: 7,
  },
  {
    id: 'fahrrad-tag',
    name: 'Fahrrad-Tageskarte (Netz)',
    shortName: 'Fahrrad Tag',
    group: 'zusatz',
    description: 'Ganztägige Fahrradmitnahme im gesamten OstalbMobil-Netz',
    validityLabel: 'Ganztägig · Gesamtnetz',
    pricingMode: 'fixed',
    fixedPrice: 4.50,
    vatRate: 7,
  },
  {
    id: 'hund-ticket',
    name: 'Hund / Tier (Kindertarif)',
    shortName: 'Hund / Tier',
    group: 'zusatz',
    description: 'Mitnahme eines Hundes (Leinen-/Maulkorbpflicht beachten)',
    validityLabel: 'Einfache Fahrt · Strecke wie Ticket',
    pricingMode: 'zone',
    zonePrices: {
      K: 1.30,
      '1': 1.70,
      '2': 2.20,
      '3': 2.70,
      '4': 3.20,
      '5': 3.80,
      '6': 4.30,
      '7': 4.90,
      N: 5.50,
    },
    vatRate: 7,
  },
  {
    id: 'rufbus-zuschlag',
    name: 'Rufbus- / Komfortzuschlag',
    shortName: 'Rufbus-Zuschlag',
    group: 'zusatz',
    description: 'Bedienungszuschlag für Anruf-Sammeltaxi / Rufbus-Linien',
    validityLabel: 'Pro Fahrt & Person',
    pricingMode: 'fixed',
    fixedPrice: 1.50,
    vatRate: 19,
  },
  {
    id: 'kinderwagen-frei',
    name: 'Kinderwagen / Rollstuhl / Kleinkind (<6)',
    shortName: 'Freifahrt (<6 J.)',
    group: 'zusatz',
    description: 'Kostenloser Kontroll-Bon für Kinder unter 6 Jahren oder Kinderwagen',
    validityLabel: 'Kostenlose Beförderung · Kontrollbon',
    pricingMode: 'fixed',
    fixedPrice: 0.00,
    vatRate: 7,
  },

  // Zeitkarten
  {
    id: 'woche-erw',
    name: 'Wochenkarte Erwachsene',
    shortName: 'Woche Erw.',
    group: 'zeit',
    description: '7 aufeinanderfolgende Kalendertage unbegrenzte Fahrten',
    validityLabel: '7 Tage ab Ausstellungsdatum',
    pricingMode: 'zone',
    zonePrices: {
      K: 18.50,
      '1': 21.00,
      '2': 27.50,
      '3': 34.00,
      '4': 40.50,
      '5': 47.00,
      '6': 53.50,
      '7': 59.00,
      N: 64.00,
    },
    vatRate: 7,
  },
  {
    id: 'woche-azubi',
    name: 'Wochenkarte Schüler / Azubi',
    shortName: 'Woche Azubi',
    group: 'zeit',
    description: 'Ermäßigte 7-Tage-Karte mit gültigem Berechtigungsausweis',
    validityLabel: '7 Tage · nur mit Schülerausweis',
    pricingMode: 'zone',
    zonePrices: {
      K: 13.80,
      '1': 15.80,
      '2': 20.60,
      '3': 25.50,
      '4': 30.40,
      '5': 35.20,
      '6': 40.10,
      '7': 44.20,
      N: 48.00,
    },
    vatRate: 7,
  },
  {
    id: 'monat-erw',
    name: 'Monatskarte Erwachsene',
    shortName: 'Monat Erw.',
    group: 'zeit',
    description: '1 Monat unbegrenzte Fahrten in der gewählten Tarifzone',
    validityLabel: '1 Kalendermonat ab Druckdatum',
    pricingMode: 'zone',
    zonePrices: {
      K: 58.00,
      '1': 66.00,
      '2': 86.00,
      '3': 106.00,
      '4': 126.00,
      '5': 146.00,
      '6': 166.00,
      '7': 184.00,
      N: 198.00,
    },
    vatRate: 7,
  },
  {
    id: 'monat-azubi',
    name: 'Monatskarte Schüler / Azubi',
    shortName: 'Monat Azubi',
    group: 'zeit',
    description: 'Ermäßigte Monatskarte für Schüler, Auszubildende und Studierende',
    validityLabel: '1 Monat · mit Berechtigungsnachweis',
    pricingMode: 'zone',
    zonePrices: {
      K: 43.50,
      '1': 49.50,
      '2': 64.50,
      '3': 79.50,
      '4': 94.50,
      '5': 109.50,
      '6': 124.50,
      '7': 138.00,
      N: 148.50,
    },
    vatRate: 7,
  },
];

/**
 * Calculates the automatic OstalbMobil Preisstufe based on origin and destination stop index & distinct zones.
 */
export function calculateTariffStep(
  stops: BusStop[],
  originIndex: number,
  destinationIndex: number
): TariffStepId {
  if (originIndex < 0 || destinationIndex < 0 || originIndex >= stops.length || destinationIndex >= stops.length) {
    return '1';
  }
  if (originIndex === destinationIndex) {
    return '1';
  }

  const start = Math.min(originIndex, destinationIndex);
  const end = Math.max(originIndex, destinationIndex);
  const stopDiff = end - start;

  const uniqueZones = new Set<number>();
  for (let i = start; i <= end; i++) {
    uniqueZones.add(stops[i].zone);
  }

  // Within same zone and max 2-3 stops -> Kurzstrecke if <= 3 stops and <= 3.5 km
  const distKm = Math.abs(stops[end].kmFromStart - stops[start].kmFromStart);
  if (stopDiff <= 2 && distKm <= 3.5 && uniqueZones.size === 1) {
    return 'K';
  }

  const zoneCount = uniqueZones.size;
  if (zoneCount <= 1) return '1';
  if (zoneCount === 2) return '2';
  if (zoneCount === 3) return '3';
  if (zoneCount === 4) return '4';
  if (zoneCount === 5) return '5';
  if (zoneCount === 6) return '6';
  return '7';
}

export function getProductPrice(product: TicketProduct, step: TariffStepId, isReturnTrip: boolean): number {
  let base = 0;
  if (product.pricingMode === 'fixed') {
    base = product.fixedPrice ?? 0;
  } else {
    base = product.zonePrices?.[step] ?? 2.8;
  }
  // Return trip doubles single-trip / animal / single-bike tickets
  const supportsReturn =
    product.group === 'einzel' ||
    product.id === 'fahrrad-einzel' ||
    product.id === 'hund-ticket' ||
    product.id === 'rufbus-zuschlag';
  if (isReturnTrip && supportsReturn) {
    return Number((base * 2).toFixed(2));
  }
  return Number(base.toFixed(2));
}

export function formatEuro(amount: number): string {
  return amount.toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + ' €';
}
