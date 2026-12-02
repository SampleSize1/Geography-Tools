// @ts-check
// What World Waters (the fourth subject of this page code: <html data-subject="waters">) knows about its waters, with
// no page code: the kinds of water and their order in the list, and the other names that count as a typed answer.
// The waters themselves are ../water-atlas/data/waters.json, built by tools-src/water-atlas/build.mjs. Checking an
// answer is subjects.js's makeChecker, as for the countries. First written by Vad Myro (November 2026).

/* ---------------- the kinds of water ---------------- */
// The list on the left, biggest first. Salt water is split by ocean, fresh water by continent.
export const GROUPS = ['oceans', 'seas', 'gulfs', 'straits', 'lakes', 'rivers'];
export const OCEANS = ['atlantic', 'arctic', 'indian', 'pacific', 'southern'];
export const CONTINENTS = ['europe', 'asia', 'africa', 'north-america', 'south-america', 'oceania'];
// the kinds of water there are, one word each for the prompt ("Click the strait")
export const KINDS = ['ocean', 'sea', 'gulf', 'bay', 'estuary', 'strait', 'channel', 'sound', 'lake', 'river'];
/** @param {string} g */
export const subsOf = (g) => (g === 'oceans' ? [] : g === 'lakes' || g === 'rivers' ? CONTINENTS : OCEANS);
// A selection: 'all', a group ('seas') or a group and one of its parts ('seas.pacific')
/** @param {any} w @param {string} key */
export function inSelection(w, key) {
	if (key === 'all') return true;
	const [g, s] = key.split('.');
	return w.g === g && (!s || w.s === s);
}
/** @param {string} key */
export function isSelection(key) {
	if (key === 'all') return true;
	const [g, s, more] = String(key).split('.');
	return !more && GROUPS.includes(g) && (!s || subsOf(g).includes(s));
}

/* ---------------- typed answers ---------------- */
// Other names that count: the local names people use in English, and other spellings. By the water's id.
/** @type {Record<string, string[]>} */
export const ALTS = {
	'yellow-river': ['Huang He', 'Huanghe', 'Huang Ho'], // (not “Yellow” alone: the Yellow Sea is yellow too)
	yangtze: ['Chang Jiang', 'Changjiang', 'Yangtse', 'Yangtse Kiang', 'Yangtze River'],
	'xi-river': ['Xi', 'Xi Jiang', 'Pearl River', 'Zhujiang', 'Zhu Jiang'],
	'red-river': ['Red', 'Song Hong', 'Hong River'],
	amur: ['Heilong Jiang', 'Heilongjiang'],
	ganges: ['Ganga'],
	brahmaputra: ['Yarlung Tsangpo'],
	yenisey: ['Yenisei', 'Enisei'],
	irtysh: ['Ertis'],
	irrawaddy: ['Ayeyarwady'],
	salween: ['Thanlwin'],
	euphrates: ['Firat'],
	'amu-darya': ['Amudarya', 'Oxus'],
	'syr-darya': ['Syrdarya'],
	tagus: ['Tajo', 'Tejo'],
	daugava: ['Western Dvina', 'Zapadnaya Dvina', 'Dvina'],
	'northern-dvina': ['Severnaya Dvina'],
	dnieper: ['Dnipro', 'Dnepr'],
	dniester: ['Nistru', 'Dnister'],
	vistula: ['Wisla'],
	oder: ['Odra'],
	danube: ['Donau', 'Duna', 'Dunarea'],
	rhine: ['Rhein', 'Rhin', 'Rijn'],
	tiber: ['Tevere'],
	ural: ['Zhaiyq'],
	'rio-grande': ['Rio Bravo', 'Rio Bravo del Norte'],
	negro: ['Rio Negro'],
	'blue-nile': ['Abay'],
	ubangi: ['Oubangui'],
	okavango: ['Cubango'],
	jubba: ['Juba'],
	'clutha-mata-au': ['Clutha', 'Mata-Au'],
	'st-lawrence': ['Saint Lawrence', 'Saint-Laurent'],
	paraguay: ['Paraguai'],
	douro: ['Duero'],
	kaveri: ['Cauvery'],
	meuse: ['Maas'],
	neman: ['Nemunas', 'Niemen', 'Memel'],
	tisza: ['Tisa'],
	drava: ['Drau'],
	pripyat: ['Prypiat', 'Pripet'],
	'southern-bug': ['Pivdennyi Buh'],
	atbara: ['Atbarah'],
	shebelle: ['Shabelle'],
	ogooue: ['Ogowe'],
	kwango: ['Cuango'],
	'shatt-al-arab': ['Arvand Rud', 'Arvand'],
	vltava: ['Moldau'],
	maritsa: ['Evros', 'Meric', 'Hebrus'],
	aras: ['Araxes', 'Araks'],
	prut: ['Pruth'],
	panj: ['Pyanj', 'Pyandzh'],
	japura: ['Caqueta'],
	uele: ['Welle'],
	'lake-geneva': ['Lac Leman', 'Leman', 'Genfersee'],
	'lake-constance': ['Bodensee'],
	'lake-malawi': ['Lake Nyasa', 'Nyasa', 'Niassa'],
	'issyk-kul': ['Issyk Kul', 'Ysyk-Kol'],
	'caspian-sea': ['Caspian'],
	'vistula-lagoon': ['Zalew Wislany', 'Kaliningradskiy Zaliv', 'Kaliningrad Lagoon', 'Frisches Haff'],
	'lake-pskov': ['Pskov'],
	'lake-maracaibo': ['Maracaibo'],
	'patos-lagoon': ['Lagoa dos Patos'],
	'lake-buenos-aires': ['General Carrera Lake', 'Lake General Carrera'],
	'lake-eyre-north': ['Lake Eyre', 'Kati Thanda'],
	'samara-reservoir': ['Kuybyshev Reservoir'],
	'sea-of-japan': ['East Sea'],
	'persian-gulf': ['Arabian Gulf'],
	'english-channel': ['La Manche', 'The Channel'],
	'strait-of-gibraltar': ['Gibraltar', 'Straits of Gibraltar'],
	'strait-of-hormuz': ['Hormuz', 'Strait of Ormuz'],
	'bering-strait': ['Bering'],
	bosporus: ['Bosphorus', 'Istanbul Strait'],
	dardanelles: ['Hellespont', 'Canakkale Strait'],
	'bab-el-mandeb': ['Bab al-Mandab', 'Mandeb'],
	oresund: ['Oresund', 'The Sound'],
	'yucatan-channel': ['Yucatan Strait'],
	'la-perouse-strait': ['Soya Strait'],
	'strait-of-tartary': ['Tatar Strait'],
	'qiongzhou-strait': ['Hainan Strait'],
	'hangzhou-bay': ['Hangzhouwan'],
	'gulf-of-sidra': ['Gulf of Sirte'],
	'gulf-of-aqaba': ['Gulf of Eilat'],
	'florida-strait': ['Straits of Florida', 'Florida Straits'],
	'ceram-sea': ['Seram Sea'],
	'cook-inlet': ['Tikahtnu Inlet', 'Tikahtnu'],
	'strait-of-malacca': ['Malacca Strait', 'Straits of Malacca'],
	'southern-ocean': ['Antarctic Ocean'],
	'rio-de-la-plata': ['River Plate', 'La Plata', 'Plate'],
	'great-australian-bight': ['Australian Bight'],
};
// Old names: typing one gets "that's an old name" instead of a plain wrong answer
/** @type {Record<string, string[]>} */
export const FORMER = {
	congo: ['Zaire'],
	'lake-turkana': ['Lake Rudolf'],
};
// What can be left off a name and still count: "Lake Victoria" -> "Victoria", "Mediterranean Sea" -> "Mediterranean",
// "Pacific Ocean" -> "Pacific". Not where what's left says little on its own ("North Sea", "Red Sea", "Dead Sea").
const VAGUE = new Set(['north', 'south', 'east', 'west', 'red', 'black', 'white', 'yellow', 'dead', 'great', 'inland', 'irish', 'coral']);
const fold = (/** @type {string} */ s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
// Every English spelling of a water's name that counts
/** @param {any} w */
export function nameForms(w) {
	const out = [w.n, ...(ALTS[w.id] || [])];
	const n = w.n;
	const add = (/** @type {string} */ s) => s && !VAGUE.has(fold(s)) && fold(s).length >= 3 && out.push(s);
	let m;
	if ((m = n.match(/^Lake (.+)$/))) add(m[1]), out.push(m[1] + ' Lake');
	else if ((m = n.match(/^(.+) (Lake|Reservoir|Lagoon)$/))) add(m[1]), out.push('Lake ' + m[1]);
	if ((m = n.match(/^(.+) (Sea|Ocean)$/))) add(m[1]);
	if ((m = n.match(/^(.+) River$/))) add(m[1]);
	if (w.k === 'river' && !/River$/.test(n)) out.push(n + ' River', 'River ' + n);
	return [...out, ...out.map((s) => 'The ' + s)];
}
