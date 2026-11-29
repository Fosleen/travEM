const aliases = {
  VCE: ["Venecija", "Venice", "Venezia"],
  TSF: ["Venecija", "Venice", "Venezia", "Treviso"],
  VIE: ["Beč", "Vienna", "Wien"],
  BUD: ["Budimpešta", "Budapest"],
  BEG: ["Beograd", "Belgrade"],
  TRS: ["Trst", "Trieste"],
  FCO: ["Rim", "Rome", "Roma"],
  CIA: ["Rim", "Rome", "Roma"],
  CDG: ["Pariz", "Paris"],
  ORY: ["Pariz", "Paris"],
  BVA: ["Pariz", "Paris"],
  JFK: ["New York"],
  EWR: ["New York"],
  LGA: ["New York"],
  MLA: ["Malta"],
  MUC: ["München", "Munich"],
  BER: ["Berlin"],
  ATH: ["Atena", "Athens"],
  IST: ["Istanbul"],
  SAW: ["Istanbul"],
  CPH: ["Kopenhagen", "Copenhagen"],
  PRG: ["Prag", "Prague"],
  WAW: ["Varšava", "Warsaw"],
  LIS: ["Lisabon", "Lisbon"],
  ZRH: ["Zürich", "Zurich"],
};
const normalize = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d");
const displayNames = {
  ZAG: "Zagreb",
  BSL: "Basel",
  CRL: "Brussels Charleroi",
  BGY: "Milan Bergamo",
  FKB: "Karlsruhe/Baden-Baden",
  OTP: "Bukurešt",
  STN: "London Stansted",
  SKP: "Skoplje",
  ACE: "Lanzarote",
  WMI: "Waršava Modlin",
  ADB: "Izmir",
  MXP: "Milano Malpensa",
  KRK: "Krakow",
  NCL: "Newcastle",
  BHX: "Birmingham",
  LPA: "Gran Canaria",
  CXR: "Cam Ranh",
};
let catalog;
let loading;

export async function loadAirportCatalog(Airport) {
  if (catalog) return;
  loading ??= (async () => {
    const rows = await Airport.findAll({ raw: true });
    if (!rows.length) throw new Error("Airport catalog is empty");
    catalog = indexCatalog(rows);
  })().finally(() => {
    loading = undefined;
  });
  await loading;
}

function requireCatalog() {
  if (!catalog) throw new Error("Airport catalog has not been loaded");
  return catalog;
}

export function airportByCode(code) {
  return requireCatalog().byCode.get(code) || null;
}
// Explicit metro groups also cover airports whose municipality differs from the city served.
const cityDefinitions = [
  ["NYC", "New York", "JFK LGA EWR"],
  ["VCE", "Venecija", "VCE TSF"],
  ["LON", "London", "LHR LGW STN LTN LCY SEN"],
  ["BRU", "Bruxelles", "BRU CRL"],
  ["MIL", "Milano", "MXP LIN BGY"],
  ["PAR", "Pariz", "CDG ORY BVA"],
  ["ROM", "Rim", "FCO CIA"],
  ["WAW", "Varšava", "WAW WMI"],
  ["IST", "Istanbul", "IST SAW"],
  ["BER", "Berlin", "BER"],
  ["BUH", "Bukurešt", "OTP BBU"],
  ["STO", "Stockholm", "ARN BMA NYO VST"],
  ["OSL", "Oslo", "OSL TRF"],
  ["CPH", "Kopenhagen", "CPH"],
  ["TYO", "Tokyo", "HND NRT"],
  ["OSA", "Osaka", "KIX ITM UKB"],
  ["SEL", "Seoul", "ICN GMP"],
  ["BKK", "Bangkok", "BKK DMK"],
  ["JKT", "Jakarta", "CGK HLP"],
  ["KUL", "Kuala Lumpur", "KUL SZB"],
  ["TPE", "Taipei", "TPE TSA"],
  ["SHA", "Shanghai", "PVG SHA"],
  ["BJS", "Peking", "PEK PKX"],
  ["DXB", "Dubai", "DXB DWC"],
  ["MOW", "Moskva", "SVO DME VKO ZIA"],
  ["YTO", "Toronto", "YYZ YTZ"],
  ["YMQ", "Montreal", "YUL YHU"],
  ["CHI", "Chicago", "ORD MDW"],
  ["WAS", "Washington", "IAD DCA BWI"],
  ["BUE", "Buenos Aires", "EZE AEP"],
  ["SAO", "São Paulo", "GRU CGH VCP"],
  ["RIO", "Rio de Janeiro", "GIG SDU"],
  ["REK", "Reykjavik", "KEF RKV"],
  ["TCI", "Tenerife", "TFS TFN"],
  ["DUS", "Düsseldorf", "DUS NRN"],
];
function indexCatalog(rows) {
  const airports = rows.map((airport) => ({
    ...airport,
    scheduled: Boolean(airport.scheduled),
    city:
      displayNames[airport.code] || aliases[airport.code]?.[0] || airport.city,
    aliases: [airport.city, ...(aliases[airport.code] || [])],
  }));
  const byCode = new Map(airports.map((airport) => [airport.code, airport]));
  const indexed = airports.map((airport) => ({
    airport,
    city: normalize(airport.city),
    text: normalize(
      [airport.code, airport.city, airport.name, ...airport.aliases].join(" "),
    ),
  }));
  const cityGroups = cityDefinitions
    .map(([id, city, codes]) => {
      const members = codes
        .split(" ")
        .map((code) => byCode.get(code))
        .filter(Boolean);
      return {
        code: `city:${id}`,
        city,
        name: "Svi aerodromi",
        country: members[0]?.country,
        airports: members.map((a) => a.code),
      };
    })
    .filter((group) => group.airports.length > 1);
  return {
    byCode,
    indexed,
    cityGroups,
    citiesByCode: new Map(cityGroups.map((group) => [group.code, group])),
    citiesByAirport: new Map(
      cityGroups.flatMap((group) =>
        group.airports.map((code) => [code, group]),
      ),
    ),
  };
}
export function airportCityGroup(code) {
  return requireCatalog().citiesByCode.get(code) || null;
}
export function accommodationDestination(code) {
  return (
    requireCatalog().citiesByAirport.get(code)?.city ||
    airportByCode(code)?.city ||
    code
  );
}
export function routeDestinations(input) {
  return airportCityGroup(input.destination)?.airports || [input.destination];
}
// Land neighbours for countries represented by the CMS's active origin airports.
// Maritime neighbours are intentionally excluded: Zagreb -> Milan remains relevant.
// Editorial exception: Montenegro is useful by air from Croatia and stays eligible.
const neighbours = {
  HR: ["SI", "HU", "RS", "BA"],
  SI: ["IT", "AT", "HU", "HR"],
  HU: ["AT", "SK", "UA", "RO", "RS", "HR", "SI"],
  AT: ["DE", "CZ", "SK", "HU", "SI", "IT", "CH", "LI"],
  IT: ["FR", "CH", "AT", "SI", "SM", "VA"],
  BA: ["HR", "RS", "ME"],
  RS: ["HU", "RO", "BG", "MK", "XK", "AL", "ME", "BA", "HR"],
};
export function excludedDiscoveryCountries(origin) {
  const country = airportByCode(origin)?.country;
  return country ? [country, ...(neighbours[country] || [])] : [];
}
export function discoveryDestinationAllowed(origin, destination) {
  const country = airportByCode(destination)?.country;
  return !country || !excludedDiscoveryCountries(origin).includes(country);
}
export function searchAirports(query) {
  const q = normalize(query).trim().slice(0, 100);
  if (q.length < 2) return [];
  const words = q.split(/\s+/);
  return requireCatalog()
    .indexed.filter((a) => words.every((w) => a.text.includes(w)))
    .map((a) => ({
      airport: a.airport,
      score:
        (a.airport.code.toLowerCase() === q
          ? 100
          : a.airport.code.toLowerCase().startsWith(q)
            ? 80
            : a.city === q
              ? 60
              : a.city.startsWith(q)
                ? 40
                : 0) + (a.airport.scheduled ? 10 : 0),
    }))
    .sort(
      (a, b) =>
        b.score - a.score || a.airport.code.localeCompare(b.airport.code),
    )
    .slice(0, 20)
    .map((a) => a.airport);
}
export function searchFlightDestinations(query) {
  const q = normalize(query).trim().slice(0, 100);
  if (q.length < 2) return [];
  const words = q.split(/\s+/);
  const groups = requireCatalog().cityGroups.filter((group) =>
    words.every((word) =>
      normalize(
        [
          group.city,
          group.code.slice(5),
          ...group.airports.flatMap((code) => {
            const a = airportByCode(code);
            return [code, a.city, ...a.aliases];
          }),
        ].join(" "),
      ).includes(word),
    ),
  );
  return [...groups, ...searchAirports(query)].slice(0, 30);
}
export function offerAirportNames(offer, origins = []) {
  const o = offer.toJSON ? offer.toJSON() : offer,
    origin = airportByCode(o.origin),
    destination = airportByCode(o.destination);
  if (o.data?.type === "roundup") {
    const destinations = [
      ...new Set((o.data.flights || []).map((f) => f.destination)),
    ].map((code) => {
      const airport = airportByCode(code),
        outsideEurope = airport?.continent
          ? !["CY", "GR", "ES", "PT"].includes(airport.country) &&
            airport.continent !== "EU"
          : null;
      return {
        code,
        name: airport?.city || code,
        country: airport?.country,
        outsideEurope,
      };
    });
    return {
      ...o,
      originName:
        origins.find((a) => a.code === o.origin)?.name ||
        origin?.city ||
        o.origin,
      originCountry: origin?.country,
      originAirportName: origin?.name,
      destinationName: `${destinations.length} odredišta`,
      destinationAirportName: destinations
        .map((d) => `${d.name} (${d.code})`)
        .join(", "),
      destinations,
      outsideEurope: destinations.some((d) => d.outsideEurope === true),
    };
  }
  const continent = destination?.continent || null;
  const european =
    destination &&
    (continent === "EU" ||
      ["CY", "GR", "ES", "PT"].includes(destination.country));
  return {
    ...o,
    originName:
      origins.find((a) => a.code === o.origin)?.name ||
      origin?.city ||
      o.origin,
    destinationName:
      destination?.city || o.data?.destinationName || o.destination,
    originCountry: origin?.country,
    destinationCountry: destination?.country,
    originAirportName: origin?.name,
    destinationAirportName: destination?.name,
    destinationContinent: continent,
    outsideEurope: continent ? !european : null,
  };
}
