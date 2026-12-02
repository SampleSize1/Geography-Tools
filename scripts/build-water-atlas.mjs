// Builds World Waters' map data, public/tools/water-atlas/data/waters.json and waters-high.json, from Natural Earth
// (public domain, naturalearthdata.com) and World Capitals' own map files, and the names of its waters in Natural
// Earth's 25 languages, tools-src/water-atlas/names.json, which tools-src/capital-atlas/lang.mjs puts in World
// Capitals' language files (World Waters is World Capitals' page code with a fourth subject: capital-atlas/subjects.js).
// First written by Vad Myro (November 2026); reworked for the site in December 2026 (README beside this file).
//
// The site doesn't depend on these packages, so run it from a scratch folder:
//   mkdir /tmp/ww && cd /tmp/ww && npm i d3-geo@3 topojson-server@3 topojson-client@3 topojson-simplify@3 polylabel@1
//   for f in ne_50m_geography_marine_polys ne_10m_geography_marine_polys ne_10m_rivers_lake_centerlines_scale_rank; do
//     curl -LO https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/$f.geojson; done
//   node /path/to/website/tools-src/water-atlas/build.mjs .
// then, in the website: node tools-src/capital-atlas/lang.mjs <its inputs> (World Capitals' README says how)
//
// What it makes:
//   - oceans, seas, gulfs, bays, straits and channels: Natural Earth's 1:50m marine areas (the 114 names World
//     Capitals labels, less the three river mouths: the Amazon, the Yangtze and the Columbia are here as rivers; the
//     North and South Atlantic and Pacific one ocean each; the Caspian Sea with the lakes), the better-known ones
//     only its 1:10m file has (MORE_SEAS: the Bosporus, the Sea of Azov, the East Siberian Sea…), and two it has
//     nowhere, drawn by hand (DRAWN: the Strait of Hormuz, the Bering Strait)
//   - lakes: every named lake on World Capitals' map (data/water-high.json), the same shapes, but for LAKES_OUT,
//     with the Vistula Lagoon one water (MERGE); and three lagoons people call lakes, from the 1:10m marine file
//   - rivers: RIVERS below, from Natural Earth's 1:10m rivers, chosen by their Wikidata id (a name alone isn't enough:
//     there are two Colorados and three Negros), each with every piece of it that Natural Earth has; and the other
//     rivers World Capitals' map draws and names, as it draws them, but for RIVERS_OUT (delta channels, the
//     headwaters of a river that's here already, streams too small to be worth asking)
//   - the rest of World Capitals' map (its unnamed lakes, the rivers it doesn't name, what's left out): drawn, not asked
//   - each one's group (the ocean it belongs to, or the continent it's on), a point for its label, its size, and where
//     World Capitals puts its name and from what zoom (the Names button)
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(process.cwd() + '/');
const { geoArea, geoBounds, geoCentroid, geoContains, geoDistance, geoLength, geoInterpolate } = require('d3-geo');
const { topology } = require('topojson-server');
const { presimplify, simplify, sphericalTriangleArea, quantile } = require('topojson-simplify');
const { feature, merge, quantize } = require('topojson-client');
const polylabelPkg = require('polylabel');
const polylabel = polylabelPkg.default || polylabelPkg;

const [srcDir] = process.argv.slice(2);
if (!srcDir) throw new Error('usage: node tools-src/water-atlas/build.mjs <folder with the Natural Earth files>');
// In the website this file is tools-src/water-atlas/build.mjs; in the Geography Tools repo it's scripts/build-water-atlas.mjs,
// with the tools' folders one up
const HERE = new URL('.', import.meta.url).pathname;
const SITE = fs.existsSync(`${HERE}../../public/tools/capital-atlas`);
const TOOLS = SITE ? `${HERE}../../public/tools` : `${HERE}..`;
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const round = (v) => Math.round(v * 1000) / 1000;
const slug = (s) =>
	s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[øØ]/g, 'o').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const CA = `${TOOLS}/capital-atlas/data`;
const CA_LANG = `${TOOLS}/capital-atlas/lang`;
const OUT = `${TOOLS}/water-atlas`;
const NAMES_OUT = SITE ? `${HERE}names.json` : `${OUT}/names.json`;
// English name -> the Natural Earth properties its names in other languages come from (name_de…), for names.json
const neNames = new Map();
const LANGS = ['ar', 'bn', 'de', 'el', 'es', 'fa', 'fr', 'he', 'hi', 'hu', 'id', 'it', 'ja', 'ko', 'nl', 'pl', 'pt', 'ru', 'sv', 'tr', 'uk', 'ur', 'vi', 'zh', 'zht'];

/* ---------- the 166 rivers chosen by hand ---------- */
// [the English name shown, its continent, Wikidata ids of its pieces in Natural Earth (the first is the river itself)]
// The Nile is the Nile and the White Nile (its longer branch, from Lake Victoria); the Congo is the Congo and the
// Lualaba (its upper course). Natural Earth draws some rivers shorter than they are (the Yangtze from Yibin, the
// Amazon from Manaus); they're kept as it draws them.
const RIVERS = [
	// Africa
	['Nile', 'africa', ['Q3392', 'Q4814791']],
	['Blue Nile', 'africa', ['Q882739']],
	['Congo', 'africa', ['Q3503', 'Q836812']],
	['Niger', 'africa', ['Q3542']],
	['Zambezi', 'africa', ['Q43106']],
	['Orange', 'africa', ['Q181475']],
	['Limpopo', 'africa', ['Q173017']],
	['Senegal', 'africa', ['Q3569']],
	['Ubangi', 'africa', ['Q171649']],
	['Kasai', 'africa', ['Q186541']],
	['Okavango', 'africa', ['Q188773']],
	['Gambia', 'africa', ['Q160819']],
	['Benue', 'africa', ['Q204806']],
	['Chari', 'africa', ['Q135477']],
	['Jubba', 'africa', ['Q138491']],
	// Europe
	['Volga', 'europe', ['Q626']],
	['Danube', 'europe', ['Q1653']],
	['Dnieper', 'europe', ['Q40855']],
	['Don', 'europe', ['Q1229']],
	['Ural', 'europe', ['Q80240']],
	['Rhine', 'europe', ['Q584']],
	['Elbe', 'europe', ['Q1644']],
	['Vistula', 'europe', ['Q548']],
	['Oder', 'europe', ['Q552']],
	['Loire', 'europe', ['Q1469']],
	['Seine', 'europe', ['Q1471']],
	['Rhône', 'europe', ['Q602']],
	['Thames', 'europe', ['Q19686']],
	['Po', 'europe', ['Q643']],
	['Tagus', 'europe', ['Q14294']],
	['Ebro', 'europe', ['Q10965']],
	['Dniester', 'europe', ['Q131210']],
	['Pechora', 'europe', ['Q8168']],
	['Northern Dvina', 'europe', ['Q8187']],
	['Daugava', 'europe', ['Q8197']],
	['Garonne', 'europe', ['Q5077']],
	['Tiber', 'europe', ['Q13712']],
	// Asia
	['Yangtze', 'asia', ['Q5413']],
	['Yellow River', 'asia', ['Q7355']],
	['Mekong', 'asia', ['Q41179']],
	['Ganges', 'asia', ['Q5089']],
	['Indus', 'asia', ['Q7348']],
	['Brahmaputra', 'asia', ['Q45403', 'Q2599627']], // with its upper course in Tibet, the Yarlung Tsangpo
	['Ob', 'asia', ['Q973']],
	['Irtysh', 'asia', ['Q128102']],
	['Yenisei', 'asia', ['Q78707']],
	['Lena', 'asia', ['Q46841']],
	['Amur', 'asia', ['Q6862']],
	['Euphrates', 'asia', ['Q34589']],
	['Tigris', 'asia', ['Q35591']],
	['Amu Darya', 'asia', ['Q8493']],
	['Syr Darya', 'asia', ['Q483159']],
	['Salween', 'asia', ['Q26422']],
	['Irrawaddy', 'asia', ['Q26076']],
	['Kolyma', 'asia', ['Q78879']],
	['Angara', 'asia', ['Q162737']],
	['Godavari', 'asia', ['Q191314']],
	['Chao Phraya', 'asia', ['Q118850']],
	['Red River', 'asia', ['Q206850']],
	['Xi River', 'asia', ['Q216941', 'Q615328', 'Q1569231']],
	['Jordan', 'asia', ['Q40059']],
	['Yamuna', 'asia', ['Q132726']],
	['Selenga', 'asia', ['Q75745']],
	// North America
	['Mississippi', 'north-america', ['Q1497']],
	['Missouri', 'north-america', ['Q5419']],
	['Yukon', 'north-america', ['Q104437']],
	['Mackenzie', 'north-america', ['Q3411']],
	['Rio Grande', 'north-america', ['Q160636']],
	['Columbia', 'north-america', ['Q2251']],
	['Colorado', 'north-america', ['Q1265', 'Q270627']],
	['Ohio', 'north-america', ['Q4915']],
	['Arkansas', 'north-america', ['Q8319']],
	['Nelson', 'north-america', ['Q3292']],
	['Fraser', 'north-america', ['Q269710']],
	['Churchill', 'north-america', ['Q3318']],
	['Hudson', 'north-america', ['Q3140']],
	['Tennessee', 'north-america', ['Q193737']],
	['Peace', 'north-america', ['Q2220']],
	['Snake', 'north-america', ['Q272074']],
	// South America
	['Amazon', 'south-america', ['Q3783']],
	['Paraná', 'south-america', ['Q127892', 'Q21847787']],
	['Orinoco', 'south-america', ['Q131792']],
	['São Francisco', 'south-america', ['Q142148']],
	['Madeira', 'south-america', ['Q118251']],
	['Rio Negro', 'south-america', ['Q118771']],
	['Uruguay', 'south-america', ['Q18278']],
	['Tocantins', 'south-america', ['Q156054']],
	['Araguaia', 'south-america', ['Q171847']],
	['Xingu', 'south-america', ['Q49544']],
	['Tapajós', 'south-america', ['Q752674']],
	['Magdalena', 'south-america', ['Q191829']],
	['Purus', 'south-america', ['Q26271']],
	['Ucayali', 'south-america', ['Q200952']],
	// Oceania
	['Murray', 'oceania', ['Q183078']],
	['Darling', 'oceania', ['Q181482']],
	['Lachlan', 'oceania', ['Q1321316']],
	['Fly', 'oceania', ['Q739751']],
	['Sepik', 'oceania', ['Q848308']],
	['Waikato', 'oceania', ['Q1048219']],
	['Clutha', 'oceania', ['Q613522']],
	// Added in December 2026: rivers worth knowing that weren't here (the Paraguay and the lower Paraná were missing
	// because Natural Earth gives the two one id, Q21847787: ONLY_IN splits it at their meeting)
	['Paraguay', 'south-america', ['Q21847787']],
	['St. Lawrence', 'north-america', ['Q134750']],
	['Volta', 'africa', ['Q192415']],
	['Atbara', 'africa', ['Q753897']],
	['Shebelle', 'africa', ['Q141915']],
	['Sanaga', 'africa', ['Q1250532']],
	['Ogooué', 'africa', ['Q750021']],
	['Kwango', 'africa', ['Q732790']],
	['Douro', 'europe', ['Q14299']],
	['Kama', 'europe', ['Q79082']],
	['Oka', 'europe', ['Q172089']],
	['Shannon', 'europe', ['Q192820']],
	['Severn', 'europe', ['Q19682']],
	['Neman', 'europe', ['Q5622']],
	['Tisza', 'europe', ['Q134350']],
	['Drava', 'europe', ['Q171009']],
	['Guadalquivir', 'europe', ['Q14309']],
	['Guadiana', 'europe', ['Q14305']],
	['Meuse', 'europe', ['Q41986']],
	['Weser', 'europe', ['Q1650']],
	['Pripyat', 'europe', ['Q157042']],
	['Southern Bug', 'europe', ['Q188940']],
	['Kuban', 'europe', ['Q82308']],
	['Krishna', 'asia', ['Q193499']],
	['Narmada', 'asia', ['Q234004']],
	['Kaveri', 'asia', ['Q216239']],
	['Mahanadi', 'asia', ['Q271044']],
	['Sutlej', 'asia', ['Q171675']],
	['Chenab', 'asia', ['Q216875']],
	['Ghaghara', 'asia', ['Q390232']],
	['Han', 'asia', ['Q875573']],
	['Huai', 'asia', ['Q213576']],
	['Liao', 'asia', ['Q559661']],
	['Songhua', 'asia', ['Q210326']],
	['Ussuri', 'asia', ['Q207777']],
	['Zeya', 'asia', ['Q210220']],
	['Vilyuy', 'asia', ['Q26433']],
	['Yana', 'asia', ['Q78861']],
	['Olenyok', 'asia', ['Q26799']],
	['Anadyr', 'asia', ['Q26390']],
	['Ishim', 'asia', ['Q191524']],
	['Tarim', 'asia', ['Q237901']],
	['Ili', 'asia', ['Q192567']],
	['Shatt al-Arab', 'asia', ['Q166966']],
	['Chindwin', 'asia', ['Q870069']],
	['Kapuas', 'asia', ['Q841359']],
	['Liard', 'north-america', ['Q2249']],
	['Platte', 'north-america', ['Q655754']],
	['Brazos', 'north-america', ['Q903306']],
	['Gila', 'north-america', ['Q838143']],
	['Susquehanna', 'north-america', ['Q27538']],
	['Delaware', 'north-america', ['Q143762']],
	['Connecticut', 'north-america', ['Q379648']],
	['Savannah', 'north-america', ['Q370750']],
	['Usumacinta', 'north-america', ['Q1139679']],
	['Pilcomayo', 'south-america', ['Q21806688']],
	['Putumayo', 'south-america', ['Q213782']],
	['Juruá', 'south-america', ['Q117526']],
	['Essequibo', 'south-america', ['Q589911']],
	['Meta', 'south-america', ['Q655251']],
	['Beni', 'south-america', ['Q142604']],
	['Cauca', 'south-america', ['Q853332']],
	['Salado', 'south-america', ['Q1162365']],
	['Chubut', 'south-america', ['Q955354']],
	['Burdekin', 'oceania', ['Q1010448']],
	['Mamberamo', 'oceania', ['Q726986']],
];
// The English name of a river World Capitals doesn't have, where Natural Earth's is cut short ("Syr Dar") or not the
// usual one in English
const RIVER_EN = { 'Xi River': 'Xi River', Atbara: 'Atbara', Pilcomayo: 'Pilcomayo', Juruá: 'Juruá', Pripyat: 'Pripyat', Paraguay: 'Paraguay' };
// Only a river's pieces whose middle is inside [west, south, east, north] count, for an id that covers more than the
// river. Natural Earth's Colorado (Q270627) also has pieces in Argentina; its Q21847787 is the Paraguay down to where
// it meets the Paraná (27.3° S), then the lower Paraná.
const ONLY_IN = {
	Colorado: { Q270627: [-125, 25, -100, 45] },
	Paraná: { Q21847787: [-62, -35, -54, -27.32] },
	Paraguay: { Q21847787: [-62, -27.32, -54, -14] },
};
// Natural Earth's St. Lawrence stops at Cornwall, Ontario (its lower course and estuary are drawn as sea in the 1:10m
// marine file); the rest of its course, past Montreal, Trois-Rivières and Quebec City to the Gulf, drawn by hand
const MORE_LINE = {
	'St. Lawrence': [[-74.73, 45.02], [-74.3, 45.2], [-73.9, 45.38], [-73.55, 45.5], [-73.3, 45.8], [-73.1, 46.04], [-72.8, 46.2], [-72.54, 46.34], [-72.1, 46.55], [-71.6, 46.7], [-71.21, 46.81], [-70.85, 46.98], [-70.3, 47.3], [-69.8, 47.75], [-69.4, 48.1], [-68.7, 48.5], [-68.0, 48.9], [-67.4, 49.3]],
};
// The English name shown, where World Capitals' map has another: the usual name in English, and a typo in Natural Earth
const NAME_FIX = { Godävari: 'Godavari', 'Severnaya Dvina': 'Northern Dvina', 'Zapadnaya Dvina': 'Daugava', Yellow: 'Yellow River', Red: 'Red River', Xi: 'Xi River', 'Tikahtnu Inlet': 'Cook Inlet', Pskov: 'Lake Pskov' };

/* ---------- seas ---------- */
// which ocean each sea, gulf, bay, strait and channel belongs to (the IHO's: the Mediterranean and the Black Sea are
// the Atlantic's, the Red Sea and the Persian Gulf the Indian Ocean's). The ones not here are the ocean nearest them.
const OCEAN_OF = {
	'Mediterranean Sea': 'atlantic', 'Black Sea': 'atlantic', 'Tyrrhenian Sea': 'atlantic', 'Adriatic Sea': 'atlantic',
	'Ionian Sea': 'atlantic', 'Aegean Sea': 'atlantic', 'Balearic Sea': 'atlantic', 'Gulf of Lion': 'atlantic',
	'Strait of Gibraltar': 'atlantic', 'Baltic Sea': 'atlantic', 'Gulf of Bothnia': 'atlantic', 'Gulf of Finland': 'atlantic',
	'North Sea': 'atlantic', 'English Channel': 'atlantic', 'Irish Sea': 'atlantic', 'Bristol Channel': 'atlantic',
	'Sea of the Hebrides': 'atlantic', 'Norwegian Sea': 'arctic', 'Greenland Sea': 'arctic', 'Barents Sea': 'arctic',
	'White Sea': 'arctic', 'Kara Sea': 'arctic', 'Laptev Sea': 'arctic', 'Chukchi Sea': 'arctic', 'Beaufort Sea': 'arctic',
	'Baffin Bay': 'arctic', 'Melville Bay': 'arctic', 'Amundsen Gulf': 'arctic', 'Viscount Melville Sound': 'arctic',
	'Northwest Passage': 'arctic', 'Hudson Bay': 'arctic', 'James Bay': 'arctic', 'Hudson Strait': 'arctic',
	// the Davis Strait with Baffin Bay and the Hudson Strait, as the IHO's draft 4th edition has it (9.9)
	'Ungava Bay': 'arctic', 'Davis Strait': 'arctic', 'Labrador Sea': 'atlantic',
	'Red Sea': 'indian', 'Persian Gulf': 'indian', 'Gulf of Oman': 'indian', 'Gulf of Aden': 'indian',
	'Arabian Sea': 'indian', 'Laccadive Sea': 'indian', 'Gulf of Mannar': 'indian', 'Gulf of Kutch': 'indian',
	'Bay of Bengal': 'indian', 'Andaman Sea': 'indian', 'Mozambique Channel': 'indian', 'Strait of Malacca': 'indian',
	'Timor Sea': 'indian', 'Great Australian Bight': 'indian',
	'Weddell Sea': 'southern', 'Ross Sea': 'southern', 'Amundsen Sea': 'southern', 'Bellingshausen Sea': 'southern',
	'Scotia Sea': 'southern', 'Drake Passage': 'southern',
	'Gulf of Mexico': 'atlantic', 'Caribbean Sea': 'atlantic', 'Bay of Campeche': 'atlantic', 'Gulf of Honduras': 'atlantic',
	'Florida Strait': 'atlantic', 'Sargasso Sea': 'atlantic', 'Gulf of Guinea': 'atlantic', 'Río de la Plata': 'atlantic',
	'San Jorge Gulf': 'atlantic', 'Gulf of Saint Lawrence': 'atlantic', 'Gulf of Maine': 'atlantic', 'Bay of Fundy': 'atlantic',
	'Chesapeake Bay': 'atlantic', 'Bay of Biscay': 'atlantic',
	'Singapore Strait': 'pacific', 'Java Sea': 'pacific', 'Banda Sea': 'pacific', 'Arafura Sea': 'pacific',
	'Gulf of Carpentaria': 'pacific', 'Makassar Strait': 'pacific', 'Celebes Sea': 'pacific', 'Sulu Sea': 'pacific',
	'Molucca Sea': 'pacific', 'Ceram Sea': 'pacific', 'Gulf of Thailand': 'pacific', 'South China Sea': 'pacific',
	'Gulf of Tonkin': 'pacific', 'Seto Inland Sea': 'pacific', 'Bohai Sea': 'pacific', 'Yellow Sea': 'pacific',
	// MORE_SEAS and DRAWN
	'Sea of Azov': 'atlantic', 'Sea of Marmara': 'atlantic', 'Bosporus': 'atlantic', 'Dardanelles': 'atlantic',
	'Ligurian Sea': 'atlantic', 'Alboran Sea': 'atlantic', 'Sea of Crete': 'atlantic', 'Gulf of Sidra': 'atlantic',
	'Gulf of Gabès': 'atlantic', 'Kattegat': 'atlantic', 'Skagerrak': 'atlantic', 'Øresund': 'atlantic', 'Gulf of Riga': 'atlantic',
	'Wadden Sea': 'atlantic', 'Denmark Strait': 'arctic', 'Bight of Benin': 'atlantic', 'Bight of Biafra': 'atlantic',
	'Strait of Magellan': 'atlantic', 'San Matías Gulf': 'atlantic', 'Yucatán Channel': 'atlantic', 'Strait of Belle Isle': 'atlantic',
	'Delaware Bay': 'atlantic', 'Long Island Sound': 'atlantic', 'Foxe Basin': 'arctic', 'Gulf of Boothia': 'arctic',
	'East Siberian Sea': 'arctic', 'Lincoln Sea': 'arctic', 'Gulf of Ob': 'arctic', 'Kara Strait': 'arctic',
	'Bab-el-Mandeb': 'indian', 'Gulf of Suez': 'indian', 'Gulf of Aqaba': 'indian', 'Strait of Hormuz': 'indian',
	'Gulf of Khambhat': 'indian', 'Palk Strait': 'indian', 'Gulf of Martaban': 'indian', 'Shark Bay': 'indian',
	'Savu Sea': 'indian', 'Joseph Bonaparte Gulf': 'indian',
	'Bering Strait': 'pacific', 'Gulf of Anadyr': 'pacific', 'Strait of Tartary': 'pacific', 'La Pérouse Strait': 'pacific',
	'Tsugaru Strait': 'pacific', 'Qiongzhou Strait': 'pacific', 'Hangzhou Bay': 'pacific', 'Flores Sea': 'pacific',
	'Bali Sea': 'pacific', 'Halmahera Sea': 'pacific', 'Gulf of Tomini': 'pacific', 'Gulf of Papua': 'pacific',
	'Torres Strait': 'pacific', 'Bass Strait': 'pacific', 'Cook Strait': 'pacific', 'Salish Sea': 'pacific',
	'San Francisco Bay': 'pacific', 'Prince William Sound': 'pacific', 'Gulf of Tehuantepec': 'pacific',
	'Gulf of Guayaquil': 'pacific', 'McMurdo Sound': 'southern',
};
// The better-known waters that Natural Earth's 1:10m marine file has and its 1:50m one doesn't: the name there, and the
// name shown and the kind, where they differ from its own. Drawn over the bigger water they're in (as a gulf is over
// its sea), so a click on one picks it. Three of its lagoons are lakes here, as people call them.
const MORE_SEAS = {
	'Sea of Azov': {}, 'Sea of Marmara': {}, Bosporus: {}, Dardanelles: { kind: 'strait' }, 'Ligurian Sea': {},
	'Alboran Sea': {}, 'Sea of Crete': {}, 'Gulf of Sidra': {}, 'Gulf of Gabès': {}, Kattegat: { kind: 'strait' },
	Skagerrak: { kind: 'strait' }, Øresund: { kind: 'strait' }, 'Gulf of Riga': {}, 'Wadden Sea': { kind: 'sea' },
	'Denmark Strait': {}, 'Bight of Benin': {}, 'Bight of Biafra': {}, 'Strait of Magellan': {}, 'San Matías Gulf': {},
	'Yucatán Channel': {}, 'Strait of Belle Isle': {}, 'Delaware Bay': {}, 'Long Island Sound': {}, 'Foxe Basin': { kind: 'bay' },
	'Gulf of Boothia': {}, 'East Siberian Sea': {}, 'Lincoln Sea': {}, 'Gulf of Ob': {}, 'Kara Strait': {},
	'Bab-el-Mandeb': {}, 'Gulf of Suez': {}, 'Gulf of Aqaba': {}, 'Gulf of Khambhat': {}, 'Palk Strait': {},
	'Gulf of Martaban': {}, 'Shark Bay': {}, 'Savu Sea': {}, 'Joseph Bonaparte Gulf': {}, 'Gulf of Anadyr': {},
	'Strait of Tartary': {}, 'La Pérouse Strait': {}, 'Tsugaru Strait': {}, 'Qiongzhou Strait': {},
	Hangzhouwan: { name: 'Hangzhou Bay', kind: 'bay' }, 'Flores Sea': {}, 'Bali Sea': {}, 'Halmahera Sea': {},
	'Gulf of Tomini': {}, 'Gulf of Papua': {}, 'Torres Strait': {}, 'Bass Strait': {}, 'Cook Strait': {}, 'Salish Sea': {},
	'San Francisco Bay': {}, 'Prince William Sound': {}, 'Gulf of Tehuantepec': {}, 'Gulf of Guayaquil': {},
	'McMurdo Sound': {},
	'Lake Maracaibo': { kind: 'lake', region: 'south-america' }, 'Patos Lagoon': { kind: 'lake', region: 'south-america' },
	'Lake Pontchartrain': { kind: 'lake', region: 'north-america' },
};
/* ---------- names ---------- */
// The names are World Capitals': its English names (Natural Earth's) and its names in other languages, so the two
// tools always say the same. Only real mistakes are changed: NAME_FIX above, these, and water-names.json (lang.mjs).
// In World Capitals' lakes file, but a river (the wide stretch between Lake Superior and Lake Huron)
const NOT_LAKES = new Set(['St. Marys River']);
// Lakes on World Capitals' map that aren't asked: drawn, as on its map (two lakes 25 km apart in the Yamal both called
// Yarroto; two backwaters of Poyang Lake), or not drawn at all (the Kakhovka Reservoir drained when its dam was
// destroyed in June 2023)
// World Capitals' named rivers that aren't asked (drawn, as on its map): channels of a delta (the Lena's, the Rhine's,
// the Nile's), the headwaters or a short piece of a river that's here already, and streams too small to be worth asking
const RIVERS_OUT = new Set([
	'Bykovskaya Protoka', 'Olenekskaya Protoka', 'Trofimovskaya Protoka', 'Tumatskaya Protoka', 'Lek', 'Waal', 'Nederrijn',
	'IJssel', 'Rosetta Branch', 'Damietta Branch', 'Indaiá', 'Culuene', 'Juruena', 'Guaporé', 'Sprague', 'Tongariro',
	'Madison', 'Holston', 'Weir', 'Barwon', 'Kibali', 'Quan', 'Pamir', 'Za', 'Teslin', 'Chixoy', 'Tongtian', 'Hongshui',
	'Nanpan', 'Svir', 'Sukhona', 'Bafing', 'St. Clair', 'Han', 'Grande', 'San Juan',
]);
// Lakes World Capitals' map names that are too little known to ask (drawn, not asked): two Yarrotos 25 km apart in Yamal,
// and small lakes in Yamal, Karelia, Finland, Kamchatka and China that a visitor wouldn't have heard of
const LAKES_OUT = new Set(['Yarroto', 'Lake Yarroto', 'Lake Long', 'Lake Daguan', 'Lake Neyto', 'Lake Yambuto', "Lake Nerpich'ye", 'Pääjärvi', 'Koitere', 'Rikkavesi', 'Lake Srednye Kuyto']);
const GONE = new Set(['Kakhovka Reservoir']);
// One water that World Capitals' map has as two: the Vistula Lagoon, its Russian and Polish halves
const MERGE = { 'Vistula Lagoon': ['Kaliningradskiy Zaliv', 'Zalew Wislany'] };
// A water's names in other languages taken from World Capitals' under another English name (renamed or merged)
const NAMES_FROM = { 'Vistula Lagoon': 'Zalew Wislany', 'Lake Pskov': 'Pskov', 'Cook Inlet': 'Tikahtnu Inlet', 'Godavari': 'Godävari', 'Northern Dvina': 'Severnaya Dvina', 'Daugava': 'Zapadnaya Dvina', 'Yellow River': 'Yellow', 'Red River': 'Red', 'Xi River': 'Xi' };

const KIND_GROUP = { ocean: 'oceans', sea: 'seas', bay: 'gulfs', gulf: 'gulfs', estuary: 'gulfs', strait: 'straits', channel: 'straits', sound: 'straits' };
// A kind other than Natural Earth's: the Río de la Plata is an estuary (Natural Earth's "gulf")
const KIND_FIX = { 'Río de la Plata': 'estuary' };

// Natural Earth's 1:50m (and 1:10m) outlines of these four are broken: a few slivers a few km² across where the label
// goes, nothing you could click. Each is drawn here as a rough outline instead, [lon, lat] corners. It runs under the
// land (the map draws the sea first), so only its sea edges show. The build stops if another water comes out that small.
const DRAWN = {
	'Strait of Gibraltar': [[-6.05, 35.75], [-6.05, 36.22], [-5.3, 36.22], [-5.3, 35.75]],
	'Drake Passage': [[-68, -56.2], [-63.2, -55.1], [-57, -60.6], [-61, -63], [-68.5, -60.2]],
	'Scotia Sea': [[-63, -54.6], [-55, -53.2], [-40, -53], [-27, -55], [-26, -59], [-35, -61], [-45, -61.5], [-57, -60.6], [-63.2, -55.1]],
	'Luzon Strait': [[119.6, 21.9], [121.9, 22.1], [122.3, 18.8], [120.2, 18.6]],
	// broken the same way in its 1:10m file, which the rest of MORE_SEAS comes from (December 2026)
	'Yucatán Channel': [[-87.0, 21.2], [-87.0, 22.4], [-84.7, 22.4], [-84.7, 21.2]],
	'Kara Strait': [[57.4, 70.25], [57.6, 70.9], [59.4, 70.9], [59.2, 70.25]],
	'La Pérouse Strait': [[141.2, 45.35], [141.2, 46.1], [142.8, 46.1], [142.8, 45.35]],
	'Bab-el-Mandeb': [[42.95, 12.25], [42.9, 13.0], [43.65, 13.0], [43.7, 12.25]],
	// not in Natural Earth at all (December 2026)
	'Strait of Hormuz': [[55.9, 26.05], [56.0, 26.95], [56.55, 27.3], [57.15, 26.65], [56.85, 25.95]],
	'Bering Strait': [[-171.2, 65.0], [-171.2, 66.7], [-166.8, 66.7], [-166.8, 65.0]],
};
const DRAWN_KIND = { 'Strait of Hormuz': 'strait', 'Bering Strait': 'strait' };
function drawnPolygon(corners) {
	const ring = [...corners, corners[0]];
	let poly = [ring];
	if (geoArea({ type: 'Polygon', coordinates: poly }) > 2 * Math.PI) poly = [ring.slice().reverse()]; // d3: clockwise
	return poly;
}

/* ---------- the land: which continent a point is on ---------- */
const countries = read(`${CA}/countries.json`);
const REGION_OF = new Map(countries.map((c) => [c.id, c.region]));
const landTopo = read(`${CA}/map-low.json`);
const land = feature(landTopo, landTopo.objects.land).features.map((f) => ({ f, box: geoBounds(f) }));
// territories (no id): the continent they're on, not their country's
const TERRITORY_REGION = { Greenland: 'north-america', 'Puerto Rico': 'north-america', 'French Guiana': 'south-america', 'Western Sahara': 'africa' };
function regionAt(pt) {
	for (const { f, box } of land) {
		const [[w, s], [e, n]] = box;
		if (pt[1] < s || pt[1] > n || (w <= e ? pt[0] < w || pt[0] > e : pt[0] < w && pt[0] > e)) continue;
		if (!geoContains(f, pt)) continue;
		const p = f.properties;
		if (p.id === 'RUS') return pt[0] > 58 ? 'asia' : 'europe'; // the Urals
		if (p.id === 'KAZ') return 'asia';
		if (p.id) return REGION_OF.get(p.id) || null;
		return TERRITORY_REGION[p.name] || null;
	}
	return null;
}
// the continent most of a shape's points are on
function continentOf(f) {
	const votes = new Map();
	const walk = (a) => {
		if (typeof a[0] === 'number') {
			const r = regionAt(a);
			if (r) votes.set(r, (votes.get(r) || 0) + 1);
		} else a.forEach(walk);
	};
	walk(f.geometry.coordinates);
	return [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}

/* ---------- simplifying lines (rivers): Douglas-Peucker on longitude and latitude ---------- */
function simplifyLine(pts, tol) {
	if (pts.length < 3) return pts;
	const keep = new Uint8Array(pts.length);
	keep[0] = keep[pts.length - 1] = 1;
	const stack = [[0, pts.length - 1]];
	while (stack.length) {
		const [a, b] = stack.pop();
		const [x1, y1] = pts[a], [x2, y2] = pts[b];
		const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1e-12;
		let best = -1, bd = 0;
		for (let i = a + 1; i < b; i++) {
			const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / len;
			if (d > bd) {
				bd = d;
				best = i;
			}
		}
		if (bd > tol) {
			keep[best] = 1;
			stack.push([a, best], [best, b]);
		}
	}
	return pts.filter((_, i) => keep[i]);
}

/* ---------- 1. oceans and seas ---------- */
// Natural Earth draws its seas and oceans for a flat map: a long straight edge there is a line of latitude (the Southern
// Ocean's 60.5°S runs in three pieces, one 146° long), but the globe joins two points by a great circle, which would cut
// across Antarctica. So every long edge gets a point each degree (densify), and simplifying keeps them (keepDense).
const STEP = 1;
function densify(polys) {
	return polys.map((poly) =>
		poly.map((ring) => {
			const out = [ring[0]];
			for (let i = 1; i < ring.length; i++) {
				const [x0, y0] = ring[i - 1], [x1, y1] = ring[i];
				const n = Math.abs(x1 - x0) > 180 ? 1 : Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / STEP);
				for (let k = 1; k < n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
				out.push(ring[i]);
			}
			return out;
		}),
	);
}
// a point between two long edges in a straight line is one densify added (Natural Earth's own points are closer)
function keepDense(t) {
	const [a, b, c] = t;
	const len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
	const straight = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 0.01 * len(a, b) * len(a, c);
	return len(a, b) > STEP / 2 && len(b, c) > STEP / 2 && straight ? Infinity : sphericalTriangleArea(t);
}
const marineSrc = read(`${srcDir}/ne_50m_geography_marine_polys.geojson`).features;
const seasJson = read(`${CA}/seas.json`);
const SEA_LP = new Map(seasJson.map((s) => [s.n, s.lp[0]]));
const SEA_RANK = new Map(seasJson.map((s) => [s.n, s.r]));
const marineByName = new Map();
for (const f of marineSrc) {
	const p = f.properties, n = NAME_FIX[p.name_en] || p.name_en;
	if (p.featurecla === 'reef' || p.featurecla === 'river') continue;
	const g = marineByName.get(n) || { kind: p.featurecla, polys: [] };
	const geom = f.geometry;
	g.polys.push(...densify(geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates));
	marineByName.set(n, g);
	if (!neNames.has(n)) neNames.set(n, p);
}
// MORE_SEAS, from the 1:10m file (its names in other languages too)
const more = new Set();
for (const f of read(`${srcDir}/ne_10m_geography_marine_polys.geojson`).features) {
	const p = f.properties, src = p.name_en;
	if (!MORE_SEAS[src]) continue;
	const n = MORE_SEAS[src].name || src;
	const g = marineByName.get(n) || { kind: MORE_SEAS[src].kind || p.featurecla, polys: [], region: MORE_SEAS[src].region };
	g.polys.push(...densify(f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates));
	marineByName.set(n, g);
	more.add(n);
	if (!neNames.has(n)) neNames.set(n, p);
}
for (const src of Object.keys(MORE_SEAS)) if (!marineByName.has(MORE_SEAS[src].name || src)) throw new Error(`${src} isn't in the 1:10m marine file`);
// DRAWN's two that Natural Earth hasn't got
for (const n of Object.keys(DRAWN_KIND)) if (!marineByName.has(n)) marineByName.set(n, { kind: DRAWN_KIND[n], polys: [] });
const items = [];
const shapes = { marine: [], lakes: [], rivers: [] };
const oceans = [];
for (const [n, g] of marineByName) {
	const f = { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: g.polys } };
	if (g.kind === 'ocean') oceans.push({ n, f, key: n.split(' ')[0].toLowerCase() });
}
const nearestOcean = (f) => {
	const c = geoCentroid(f);
	let best = null, bd = Infinity;
	for (const o of oceans) {
		let d = Infinity;
		const walk = (a) => (typeof a[0] === 'number' ? (d = Math.min(d, geoDistance(c, a))) : a.forEach(walk));
		walk(o.f.geometry.coordinates);
		if (d < bd) {
			bd = d;
			best = o.key;
		}
	}
	return best;
};
for (const [n, g] of marineByName) {
	if (DRAWN[n]) g.polys = [drawnPolygon(DRAWN[n])];
	const f = { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: g.polys } };
	const km2 = Math.round(geoArea(f) * 6371 ** 2);
	// a strait from the 1:10m file can be that small (the Bosporus is about 50 km²); one from the 1:50m file can't
	if (km2 < 1000 && !more.has(n)) throw new Error(`${n} is ${km2} km²: broken in Natural Earth? Draw it in DRAWN`);
	if (more.has(n)) console.log(`  ${n}: from the 1:10m file, ${km2} km²`);
	const id = slug(n);
	const kind = KIND_FIX[n] || g.kind;
	const lake = n === 'Caspian Sea' || kind === 'lake';
	const group = lake ? 'lakes' : KIND_GROUP[kind];
	if (!group) throw new Error(`no group for ${n} (${kind})`);
	const sub = lake ? g.region || 'asia' : kind === 'ocean' ? null : OCEAN_OF[n] || nearestOcean(f);
	if (!lake && kind !== 'ocean' && !OCEAN_OF[n]) console.log(`  ${n}: nearest ocean ${sub}`);
	f.properties.id = id;
	shapes.marine.push(f);
	items.push({
		id, n, k: lake ? 'lake' : kind, g: group, s: sub, layer: 'marine',
		lp: SEA_LP.get(NAMES_FROM[n] || n) || polylabel(g.polys.sort((a, b) => b[0].length - a[0].length)[0], 0.05),
		r: SEA_RANK.get(NAMES_FROM[n] || n) ?? (more.has(n) || DRAWN_KIND[n] ? 5 : 9), area: geoArea(f),
	});
}

/* ---------- 2. lakes: World Capitals' ---------- */
const waterTopo = read(`${CA}/water-high.json`);
const lakeByName = new Map();
const mergedInto = new Map(Object.entries(MERGE).flatMap(([to, from]) => from.map((f) => [f, to])));
for (const g of waterTopo.objects.lakes.geometries) {
	const m = g.properties.n;
	if (!m || NOT_LAKES.has(m) || LAKES_OUT.has(m) || GONE.has(m)) continue;
	const key = mergedInto.get(m) || NAME_FIX[m] || m;
	const a = lakeByName.get(key) || [];
	a.push(g);
	lakeByName.set(key, a);
}
for (const [n, geoms] of lakeByName) {
	const id = slug(n);
	const geom = merge(waterTopo, geoms);
	const f = { type: 'Feature', properties: { id }, geometry: geom };
	const p = geoms[0].properties;
	const sub = continentOf(f) || regionAt(p.lp);
	if (!sub) console.log(`  lake ${n}: no continent`);
	shapes.lakes.push(f);
	items.push({ id, n, k: 'lake', g: 'lakes', s: sub, layer: 'lakes', lp: p.lp, r: Math.min(...geoms.map((x) => x.properties.r)), area: geoArea(f) });
}

/* ---------- 3. rivers ---------- */
const riverSrc = read(`${srcDir}/ne_10m_rivers_lake_centerlines_scale_rank.geojson`).features;
const byQid = new Map();
for (const f of riverSrc) {
	const q = f.properties.wikidataid;
	if (!q) continue;
	const a = byQid.get(q) || [];
	a.push(f);
	byQid.set(q, a);
}
// World Capitals' named rivers, to name ours the same: a river of ours takes the name of the one of World Capitals' that
// runs along it (most of its length within 5 km). The ones World Capitals doesn't have keep Natural Earth's name.
const theirRivers = new Map(); // name -> its points
for (const f of feature(waterTopo, waterTopo.objects.rivers).features) {
	const n = f.properties.n;
	if (!n) continue;
	const pts = theirRivers.get(n) || [];
	eachPt(f.geometry.coordinates, (pt) => pts.push(pt));
	theirRivers.set(n, pts);
}
function eachPt(a, fn) {
	return typeof a[0] === 'number' ? fn(a) : a.forEach((b) => eachPt(b, fn));
}
// how far a point is from some lines, in km (near enough on the flat, for a few km)
function kmFrom(pt, lines) {
	let best = Infinity;
	const k = Math.cos((pt[1] * Math.PI) / 180);
	for (const l of lines)
		for (let i = 1; i < l.length; i++) {
			const [ax, ay] = l[i - 1], [bx, by] = l[i];
			const dx = (bx - ax) * k, dy = by - ay, px = (pt[0] - ax) * k, py = pt[1] - ay, l2 = dx * dx + dy * dy;
			const t = l2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / l2)) : 0;
			best = Math.min(best, Math.hypot(px - t * dx, py - t * dy) * 111.2);
		}
	return best;
}
function theirName(lines) {
	let best = null, most = 0;
	for (const [n, pts] of theirRivers) {
		const near = pts.filter((pt) => kmFrom(pt, lines) < 5).length;
		if (near / pts.length > 0.6 && near > most) {
			most = near;
			best = n;
		}
	}
	return best;
}
// a river's label: halfway along its longest piece
function halfway(lines) {
	const longest = lines.slice().sort((a, b) => geoLength({ type: 'LineString', coordinates: b }) - geoLength({ type: 'LineString', coordinates: a }))[0];
	let half = geoLength({ type: 'LineString', coordinates: longest }) / 2;
	for (let i = 1; i < longest.length; i++) {
		const d = geoDistance(longest[i - 1], longest[i]);
		if (half <= d) return geoInterpolate(longest[i - 1], longest[i])(d ? half / d : 0).map(round);
		half -= d;
	}
	return longest[0].map(round);
}
for (const [label, cont, qids] of RIVERS) {
	const lines = [];
	let main = null, rank = 99;
	for (const q of qids) {
		for (const f of byQid.get(q) || []) {
			const box = ONLY_IN[label]?.[q];
			if (box) {
				const [x, y] = geoCentroid(f);
				if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) continue;
			}
			if (!main && q === qids[0]) main = f.properties;
			rank = Math.min(rank, f.properties.scalerank);
			const g = f.geometry;
			for (const l of g.type === 'LineString' ? [g.coordinates] : g.coordinates) lines.push(simplifyLine(l, 0.015).map(([x, y]) => [round(x), round(y)]));
		}
	}
	if (!lines.length || !main) throw new Error(`no river found for ${label} (${qids.join(', ')})`);
	if (MORE_LINE[label]) lines.push(MORE_LINE[label]);
	const theirs = theirName(lines);
	const raw = RIVER_EN[label] || theirs || main.name_en;
	const n = NAME_FIX[raw] || raw;
	const id = slug(n) + (items.some((it) => it.id === slug(n)) ? '-river' : '');
	const f = { type: 'Feature', properties: { id }, geometry: { type: 'MultiLineString', coordinates: lines } };
	const km = Math.round(geoLength(f) * 6371);
	const auto = continentOf(f);
	if (auto && auto !== cont) console.log(`  river ${label}: listed in ${cont}, mostly in ${auto}`);
	const lp = halfway(lines);
	shapes.rivers.push(f);
	// its names in other languages: Natural Earth's for this river (World Capitals' language files have names only for
	// what its map labels); the Paraguay's are written by hand (water-names.json), as Natural Earth's piece is called Paraná
	if (label !== 'Paraguay') neNames.set(n, main);
	items.push({ id, n, k: 'river', g: 'rivers', s: cont, layer: 'rivers', lp, r: rank, km });
	console.log(`  ${label}: "${n}"${theirs ? ' (World Capitals’ name)' : ' (Natural Earth’s)'}, ${km} km, ${lines.length} pieces`);
}

/* ---------- 3b. World Capitals' other rivers, and what's left of its map ---------- */
// World Capitals' map draws more rivers than the 100. The ones it names in its language files are asked too, drawn as
// it draws them, on the continent they're mostly on; but not a piece of one of the 100 already (the White Nile is the
// Nile's, the Lualaba the Congo's: most of it within 5 km of it). What's left (the rivers it doesn't name, the pieces,
// its unnamed lakes, St. Marys River) is drawn as it is on its map, but not asked: "other" in waters.json.
const CAP_WATER = LANGS.map((code) => read(`${CA_LANG}/${code}.json`).water || {});
const named = (n) => CAP_WATER.some((w) => w[n]);
const ourLines = shapes.rivers.flatMap((f) => f.geometry.coordinates);
const mostlyOurs = (pts) => pts.filter((pt) => kmFrom(pt, ourLines) < 5).length / pts.length > 0.6;
const taken = new Set(items.map((it) => it.n));
const other = { lakes: [], rivers: [] };
const theirByName = new Map();
for (const g of waterTopo.objects.rivers.geometries) {
	const n = g.properties.n;
	if (n && taken.has(n)) continue;
	const key = n || `#${theirByName.size}`;
	theirByName.set(key, [...(theirByName.get(key) || []), g]);
}
let added = 0;
for (const [key, geoms] of theirByName) {
	const n = geoms[0].properties.n;
	const geom = feature(waterTopo, { type: 'GeometryCollection', geometries: geoms });
	const lines = geom.features.flatMap((f) => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates)).map((l) => l.map(([x, y]) => [round(x), round(y)]));
	const pts = lines.flat();
	if (mostlyOurs(pts)) continue; // drawn already, as one of ours
	if (!n || !named(n) || RIVERS_OUT.has(n)) {
		other.rivers.push({ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: lines } });
		continue;
	}
	const id = slug(n) + (items.some((it) => it.id === slug(n)) ? '-river' : '');
	const f = { type: 'Feature', properties: { id }, geometry: { type: 'MultiLineString', coordinates: lines } };
	const km = Math.round(geoLength(f) * 6371);
	const cont = continentOf(f) || regionAt(halfway(lines));
	if (!cont) throw new Error(`river ${n}: no continent`);
	shapes.rivers.push(f);
	items.push({ id, n, k: 'river', g: 'rivers', s: cont, layer: 'rivers', lp: halfway(lines), r: Math.min(...geoms.map((g) => g.properties.r)), km });
	added++;
	console.log(`  ${n}: World Capitals’ river, ${cont}, ${km} km`);
}
for (const g of waterTopo.objects.lakes.geometries)
	if (!g.properties.n || NOT_LAKES.has(g.properties.n) || LAKES_OUT.has(g.properties.n)) other.lakes.push({ type: 'Feature', properties: {}, geometry: merge(waterTopo, [g]) });
console.log(`World Capitals’ other rivers: ${added} asked; drawn only: ${other.rivers.length} rivers, ${other.lakes.length} lakes`);

/* ---------- 4. where each water's name goes, and from what zoom (the Names button) ---------- */
// World Capitals' own: the places it tries (lps, nearest the middle of the view first; lp alone when there's one) and the
// web-map zoom its name shows from (ml), from seas.json and water-high.json. A river it doesn't have: halfway along,
// from the zoom its rank gives on that map.
const theirLabels = new Map(seasJson.map((s) => [`marine:${s.n}`, { ml: s.ml, lps: s.lp }]));
for (const layer of ['lakes', 'rivers'])
	for (const g of waterTopo.objects[layer].geometries) {
		const q = g.properties;
		if (!q.n) continue;
		const e = theirLabels.get(`${layer}:${q.n}`) || { ml: Infinity, lps: [] };
		e.ml = Math.min(e.ml, q.ml);
		e.lps.push(...(typeof q.lp[0] === 'number' ? [q.lp] : q.lp));
		theirLabels.set(`${layer}:${q.n}`, e);
	}
const ML_BY_RANK = [3, 3, 3.1, 4, 5, 5.7, 6, 6, 6, 6];
for (const it of items) {
	const their = theirLabels.get(`${it.layer}:${it.n}`) || theirLabels.get(`${it.layer}:${NAMES_FROM[it.n]}`);
	if (!their && it.layer !== 'rivers' && !more.has(it.n) && !DRAWN_KIND[it.n]) throw new Error(`no label place for ${it.n}`);
	it.ml = their ? their.ml : ML_BY_RANK[Math.min(it.r, 9)];
	if (their && their.lps.length > 1) it.lps = their.lps;
}

/* ---------- 5. write ---------- */
// biggest first (so a sea's shape is drawn before the gulf inside it), then by name
items.sort((a, b) => ['oceans', 'seas', 'gulfs', 'straits', 'lakes', 'rivers'].indexOf(a.g) - ['oceans', 'seas', 'gulfs', 'straits', 'lakes', 'rivers'].indexOf(b.g) || (b.area || 0) - (a.area || 0) || a.n.localeCompare(b.n));
const list = items.map(({ area, ...it }) => ({ ...it, lp: it.lp.map(round), ...(it.lps && { lps: it.lps.map((pt) => pt.map(round)) }) }));
// Two levels of detail, as World Capitals' map has: waters.json (the list, and shapes with about a fifth of the
// points, for the world and a continent: it loads with the page) and waters-high.json (every point, for closer in,
// loaded after). They share their arcs, so the two levels draw the same borders between seas.
const fc = (features) => ({ type: 'FeatureCollection', features });
const make = () => topology({ marine: fc(shapes.marine), lakes: fc(shapes.lakes), rivers: fc(shapes.rivers), otherLakes: fc(other.lakes), otherRivers: fc(other.rivers) }, 1e5);
const high = make();
let low = presimplify(make(), keepDense);
low = quantize(simplify(low, quantile(low, 0.2)), 1e5); // keep a fifth of the points (the ones that matter most to the shape)
low.items = list;
fs.mkdirSync(`${OUT}/data`, { recursive: true });
fs.writeFileSync(`${OUT}/data/waters.json`, JSON.stringify(low));
fs.writeFileSync(`${OUT}/data/waters-high.json`, JSON.stringify(high));
const points = (tp) => tp.arcs.reduce((n, a) => n + a.length, 0);
const count = (g) => list.filter((i) => i.g === g).length;
const kb = (f) => (fs.statSync(`${OUT}/data/${f}`).size / 1024).toFixed(0);
console.log(`waters.json: ${list.length} waters (${['oceans', 'seas', 'gulfs', 'straits', 'lakes', 'rivers'].map((g) => `${count(g)} ${g}`).join(', ')}), ${points(low)} points, ${kb('waters.json')} KB; waters-high.json: ${points(high)} points, ${kb('waters-high.json')} KB`);

// names.json: each water's names in Natural Earth's languages, for tools-src/capital-atlas/lang.mjs to put in World
// Capitals' language files (its "water", by English name) where they haven't one yet. Natural Earth's own (from Wikidata)
// where it has them; for a water renamed or merged here, World Capitals' under its old name. lang.mjs's water-names.json
// wins over both (the hand-written ones: the Paraguay, the two drawn straits, fixes).
const capLang = Object.fromEntries(LANGS.map((code) => [code, read(`${CA_LANG}/${code}.json`).water || {}]));
const clean = (v) => (v ? String(v).replace(/\s+/g, ' ').trim() : '');
const namesOut = {};
for (const w of list) {
	const p = neNames.get(w.n) || {};
	const from = NAMES_FROM[w.n];
	const e = {};
	for (const code of LANGS) {
		const v = (from && capLang[code][from]) || clean(p['name_' + code]);
		if (v && v !== w.n) e[code] = v;
	}
	if (Object.keys(e).length) namesOut[w.n] = e;
}
fs.writeFileSync(NAMES_OUT, JSON.stringify(namesOut, null, '\t') + '\n');
console.log(`names.json: ${Object.keys(namesOut).length} waters`);
