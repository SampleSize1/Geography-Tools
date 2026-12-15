// @ts-check
// World Capitals (formerly Capital Atlas; the folder and saved-progress id stay capital-atlas): learn the capital of every country on a 3D globe or a flat map.
// Built like Bone Atlas: Study, Practice and Test, by region, with two kinds of question
// (click the country for a capital, or type the capital of a highlighted country).
// The same page code runs World Countries (country-atlas/), World Flags (flag-atlas/) and World Waters (water-atlas/):
// each page says which with <html data-subject="…">, and what differs between them is in subjects.js. World Waters
// asks about waters instead of countries: oceans, seas, gulfs and straits drawn as areas under the land, lakes on it,
// rivers as lines; everything it does differently is where `W` is (its data is ../water-atlas/data/, built by
// tools-src/water-atlas/build.mjs; what it knows about its waters, waters.js). It was first built by Vad Myro.
// World Cities (city-atlas/) asks about the world's biggest cities: rings on the map, where `C` is (its data is
// ../city-atlas/data/, built by tools-src/city-atlas/build/; what it knows about its cities, cities.js).
// There's also Images mode (press I, listed last in the Keys window, or open the page with #images): Study with
// your own pictures pasted onto countries as memory hooks. See "image mode" below. (States & Provinces has the same
// for its regions.)
// The map is drawn on two canvases: `map` (land and sea, redrawn when the view moves) and
// `fx` (highlights, capital dots, flashes; cheap to redraw every frame).
import {
	geoOrthographic, geoNaturalEarth1, geoPath, geoGraticule10, geoContains, geoBounds, geoCentroid, geoDistance, geoArea, feature,
} from './geo.js';
import { norm, subjectFor, makeChecker, flagUrl } from './subjects.js';
import { BACK_SOON, BACK_LATER } from '../shell/spacing.js';
import { holdToAdd } from '../shell/hold.js';
import { GLOBE, seaFill, drawGlow, drawShade } from './globe.js';
import { EN, t, useLanguage, lang, locale, nameOf, capitalOf, placeName, waterName, waterTitle, useWaterList, cityTitle, useCityList, numbers } from './text.js';
import { GROUPS, subsOf, inSelection, isSelection, nameForms } from './waters.js';
import { SIZES, FIRST, regionOf, sizeOf, selection, isSelection as isCitySelection, bigEnough, nameForms as cityNames } from './cities.js';

const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const SPHERE = { type: 'Sphere' };
const GRAT = geoGraticule10();

/* ---------------- what this page teaches ---------------- */
const S = subjectFor(document.documentElement.dataset.subject);
// World Waters: the questions are about waters, not countries
const W = S.key === 'waters';
// World Cities: the questions are about cities, each a ring on the map
const C = S.key === 'cities';
// the map files are World Capitals' own, wherever the page is; World Waters' waters are in its own folder
const DATA = new URL('data/', import.meta.url).href;
const WATER_DATA = new URL('../water-atlas/data/', import.meta.url).href;
const CITY_DATA = new URL('../city-atlas/data/', import.meta.url).href;

/* ---------------- storage (per-browser, optional) ---------------- */
const store = window.SiteProgress ? window.SiteProgress.tool(S.tool) : { get: (k, d) => d, set() {} };

/* ---------------- sound ---------------- */
// The site's sounds (/js/sound.js): Glass, quick, the 3D atlases' bells made for rounds of a hundred quick answers.
// On or off is the visitor's, for every tool: the Sound switch in the settings, or M. A right answer is heard a
// little from the side of the map its country is on. Nothing for typing, dragging or zooming in and out.
const sound = window.SiteSound ? window.SiteSound.kit('glass-quick') : { play() {} };
const soundOn = () => !!window.SiteSound && window.SiteSound.on;
function panFor(c) {
	const pt = proj && projectPoint(proj, pointOf(c)), f = free();
	return pt ? Math.max(-1, Math.min(1, (pt[0] - f.cx) / (f.fw / 2))) * 0.6 : 0;
}

/* ---------------- regions and places to zoom to ---------------- */
const REGIONS = [
	{ key: 'world', label: 'World' },
	{ key: 'europe', label: 'Europe' },
	{ key: 'asia', label: 'Asia' },
	{ key: 'north-america', label: 'North America' },
	{ key: 'south-america', label: 'South America' },
	{ key: 'africa', label: 'Africa' },
	{ key: 'oceania', label: 'Oceania' },
];
// Subregions: each big continent split into a few groups of neighbouring countries (South America
// stays whole). box = what the map frames for it, same format as AREAS below.
const SUBREGIONS = [
	{ key: 'north-central-america', parent: 'north-america', label: 'North & Central America', box: [-170, 7, -52, 72],
		ids: ['CAN', 'USA', 'MEX', 'GTM', 'BLZ', 'HND', 'SLV', 'NIC', 'CRI', 'PAN'] },
	{ key: 'caribbean', parent: 'north-america', label: 'Caribbean', box: [-86, 10, -59, 27],
		ids: ['CUB', 'JAM', 'HTI', 'DOM', 'BHS', 'KNA', 'ATG', 'DMA', 'LCA', 'VCT', 'BRB', 'GRD', 'TTO'] },
	{ key: 'northern-europe', parent: 'europe', label: 'Northern Europe', box: [-25, 50, 32, 71],
		ids: ['GBR', 'IRL', 'ISL', 'NOR', 'SWE', 'FIN', 'DNK', 'EST', 'LVA', 'LTU'] },
	{ key: 'western-europe', parent: 'europe', label: 'Western Europe', box: [-6, 41, 18, 56],
		ids: ['FRA', 'BEL', 'NLD', 'LUX', 'MCO', 'DEU', 'CHE', 'LIE', 'AUT'] },
	{ key: 'southern-europe', parent: 'europe', label: 'Southern Europe', box: [-10, 34, 35, 47.5],
		ids: ['PRT', 'ESP', 'AND', 'ITA', 'SMR', 'VAT', 'MLT', 'SVN', 'HRV', 'BIH', 'SRB', 'MNE', 'KOS', 'ALB', 'MKD', 'GRC', 'CYP'] },
	{ key: 'eastern-europe', parent: 'europe', label: 'Eastern Europe', box: [12, 41, 50, 61],
		ids: ['POL', 'CZE', 'SVK', 'HUN', 'ROU', 'BGR', 'MDA', 'UKR', 'BLR', 'RUS'] },
	{ key: 'east-asia', parent: 'asia', label: 'East Asia', box: [73, 18, 146, 54],
		ids: ['CHN', 'JPN', 'PRK', 'KOR', 'MNG', 'TWN'] },
	{ key: 'southeast-asia', parent: 'asia', label: 'Southeast Asia', box: [92, -11, 141, 28],
		ids: ['MMR', 'THA', 'LAO', 'KHM', 'VNM', 'MYS', 'SGP', 'IDN', 'BRN', 'PHL', 'TLS'] },
	{ key: 'south-central-asia', parent: 'asia', label: 'South & Central Asia', box: [46, -1, 98, 56],
		ids: ['IND', 'PAK', 'AFG', 'BGD', 'NPL', 'BTN', 'LKA', 'MDV', 'KAZ', 'UZB', 'TKM', 'KGZ', 'TJK'] },
	{ key: 'middle-east', parent: 'asia', label: 'Middle East', box: [25, 12, 64, 44],
		ids: ['TUR', 'GEO', 'ARM', 'AZE', 'IRN', 'IRQ', 'SYR', 'LBN', 'ISR', 'PSX', 'JOR', 'SAU', 'YEM', 'OMN', 'ARE', 'QAT', 'BHR', 'KWT'] },
	{ key: 'north-africa', parent: 'africa', label: 'North Africa', box: [-18, 7, 39, 38],
		ids: ['MAR', 'DZA', 'TUN', 'LBY', 'EGY', 'SDN', 'TCD'] },
	{ key: 'west-africa', parent: 'africa', label: 'West Africa', box: [-26, -4, 17, 27.5],
		ids: ['MRT', 'SEN', 'GMB', 'GNB', 'GIN', 'SLE', 'LBR', 'CPV', 'MLI', 'BFA', 'NER', 'CIV', 'GHA', 'TGO', 'BEN', 'NGA', 'CMR', 'GNQ', 'GAB', 'STP'] },
	{ key: 'east-africa', parent: 'africa', label: 'East Africa', box: [14, -26, 58, 18.5],
		ids: ['ERI', 'DJI', 'ETH', 'SOM', 'SDS', 'CAF', 'KEN', 'UGA', 'RWA', 'BDI', 'TZA', 'MDG', 'COM', 'MUS', 'SYC'] },
	{ key: 'southern-africa', parent: 'africa', label: 'Southern Africa', box: [11, -35, 41, 5.5],
		ids: ['COG', 'COD', 'AGO', 'ZMB', 'MWI', 'MOZ', 'ZWE', 'NAM', 'BWA', 'ZAF', 'LSO', 'SWZ'] },
	{ key: 'australia-melanesia', parent: 'oceania', label: 'Australia & Melanesia', box: [112, -48, 183, 0],
		ids: ['AUS', 'NZL', 'PNG', 'SLB', 'VUT', 'FJI'] },
	{ key: 'micronesia-polynesia', parent: 'oceania', label: 'Micronesia & Polynesia', box: [130, -23, 192, 15],
		ids: ['PLW', 'FSM', 'MHL', 'NRU', 'KIR', 'WSM', 'TON', 'TUV'] },
];
const REGION = Object.fromEntries([...REGIONS, ...SUBREGIONS].map((r) => [r.key, r]));
const SUB_IDS = new Map(SUBREGIONS.map((s) => [s.key, new Set(s.ids)]));
// [west, south, east, north] in degrees; east goes past 180 for areas that cross the date line
const AREAS = {
	world: { label: 'World', box: null },
	europe: { label: 'Europe', box: [-25, 34, 45, 71] },
	asia: { label: 'Asia', box: [25, -11, 150, 55] },
	'north-america': { label: 'North America', box: [-170, 7, -52, 72] },
	'south-america': { label: 'South America', box: [-82, -56, -34, 13] },
	africa: { label: 'Africa', box: [-26, -36, 58, 38] },
	oceania: { label: 'Oceania', box: [110, -48, 200, 20] },
	caribbean: { label: 'Caribbean', box: [-86, 10, -59, 27] },
	'middle-east': { label: 'Middle East', box: [25, 12, 63, 42] },
	pacific: { label: 'Pacific islands', box: [130, -25, 200, 15] },
	'central-america': { label: 'Central America', box: [-93, 7, -77, 19] },
	'lesser-antilles': { label: 'Lesser Antilles', box: [-64, 11, -59, 19] },
	'southeast-asia': { label: 'Southeast Asia', box: [92, -11, 141, 28] },
	'east-asia': { label: 'East Asia', box: [100, 18, 146, 53] },
	'south-asia': { label: 'South Asia', box: [60, 5, 98, 37] },
	'central-asia': { label: 'Central Asia', box: [46, 35, 88, 56] },
	'persian-gulf': { label: 'Persian Gulf', box: [46, 22, 58, 31] },
	balkans: { label: 'Balkans', box: [13, 39, 30, 47] },
	scandinavia: { label: 'Scandinavia', box: [4, 54, 32, 71] },
	'western-europe': { label: 'Western Europe', box: [-11, 36, 17, 56] },
	'eastern-europe': { label: 'Eastern Europe', box: [14, 41, 41, 60] },
	'north-africa': { label: 'North Africa', box: [-18, 15, 36, 38] },
	'west-africa': { label: 'West Africa', box: [-18, 3, 16, 25] },
	'central-africa': { label: 'Central Africa', box: [8, -14, 32, 12] },
	'east-africa': { label: 'East Africa', box: [28, -12, 52, 16] },
	'southern-africa': { label: 'Southern Africa', box: [11, -35, 41, -8] },
	polynesia: { label: 'Polynesia', box: [170, -25, 200, -7] },
	melanesia: { label: 'Melanesia', box: [140, -23, 180, 0] },
	'micronesia-region': { label: 'Micronesia (region)', box: [130, -2, 175, 15] },
};
// the ones the page shows (rail and zoom buttons) are translated; the rest are only for voice, which is English
const EN_REGION = new Set([...REGIONS, ...SUBREGIONS].map((r) => r.key).concat('pacific'));
// every subregion is also a place to zoom to (this replaces the older boxes of the same name)
for (const s of SUBREGIONS) AREAS[s.key] = { label: s.label, box: s.box };
const ZOOM_KEYS = ['world', 'europe', 'asia', 'north-america', 'south-america', 'africa', 'oceania', 'caribbean', 'middle-east', 'pacific'];

// the regions of a selection of several (below), each on its own
function partsOf(key) {
	return String(key).split('+');
}
// The list's order: each continent, then its subregions (World Waters: each kind of water, then its parts)
function listOrder() {
	return W ? ['all', ...GROUPS.flatMap((g) => [g, ...subsOf(g).map((s) => `${g}.${s}`)])] : REGIONS.flatMap((r) => [r.key, ...SUBREGIONS.filter((s) => s.parent === r.key).map((s) => s.key)]);
}
// The one form of a selection of several (above): no part twice, none inside another picked (a subregion of a picked
// continent, a sea of picked seas), the whole world alone, in the list's order; World Cities' size kept.
function normRegion(key) {
	const size = C ? sizeOf(key) : 0;
	const all = W ? 'all' : 'world';
	let parts = [...new Set(partsOf(C ? regionOf(key) : key))];
	if (!parts.length || parts.includes(all)) parts = [all];
	else {
		const up = (k) => (W ? (k.includes('.') ? k.split('.')[0] : null) : REGION[k] && REGION[k].parent) || null;
		const order = listOrder();
		parts = parts.filter((k) => !parts.includes(up(k) || '')).sort((a, b) => order.indexOf(a) - order.indexOf(b));
	}
	return C ? selection(parts.join('+'), size) : parts.join('+');
}

/* ---------------- state ---------------- */
const oneOf = (v, list, d) => (list.includes(v) ? v : d);
const state = {
	mode: oneOf(store.get('mode', 'study'), ['study', 'practice', 'test'], 'study'),
	format: oneOf(store.get('format', 'click'), ['click', 'type'], 'click'),
	// (World Waters: 'all', a kind of water, 'seas', or a kind and its ocean or continent, 'seas.pacific')
	// (several regions at once: their keys joined by '+', below)
	region: W ? (String(store.get('region', 'all')).split('+').every(isSelection) ? normRegion(store.get('region', 'all')) : 'all')
		: C ? (isCitySelection(store.get('region', FIRST), Object.keys(REGION)) ? normRegion(store.get('region', FIRST)) : FIRST) // (World Cities: a region and a size, 'europe.1')
		: String(store.get('region', 'world')).split('+').every((k) => !!REGION[k]) ? normRegion(store.get('region', 'world')) : 'world',
	view: oneOf(store.get('view', 'globe'), ['globe', 'map'], 'globe'),
	level: oneOf(store.get('level', 'easy'), ['easy', 'hard'], 'easy'),
	clean: false,
	names: store.get('waterNames', S.waterNames) !== false, // names of oceans, seas, lakes and rivers (on or off at first: subjects.js)
	// (World Waters: the waters' own names, in Explore and on a finished round's map only)
	zoomArea: null, // the zoom chip the view was last set to (cleared by moving the map by hand)
	pins: false, // the hidden Images mode: Study, plus your own pictures pinned to countries
	pinSize: 2, // which of PIN_SIZES the pictures are drawn at
};
// Images mode is part of Study. It comes back after a reload if you left it on, and #images turns it on.
if (location.hash === '#images') {
	state.mode = 'study';
	state.pins = true;
	store.set('mode', 'study');
	store.set('imageMode', true);
} else state.pins = state.mode === 'study' && store.get('imageMode', false) === true;
if (W || C) state.pins = false; // Images mode is about countries
{
	const n = Number(store.get('imageSize', 2));
	state.pinSize = Number.isFinite(n) ? Math.min(4, Math.max(0, Math.round(n))) : 2;
}

let COUNTRIES = [];
const BY_ID = new Map();
// World Waters: its waters ({ id, n, k (kind), g (group), s (ocean or continent), layer, lp, rank, km, f, fh, c, r, area,
// box, line }), the shapes of each layer in drawing order, and the rest of World Capitals' map (drawn, not asked)
/** @type {any[]} */
let WATERS = [];
const WATER_BY_ID = new Map();
const LAYERS = { marine: /** @type {any[]} */ ([]), lakes: /** @type {any[]} */ ([]), rivers: /** @type {any[]} */ ([]) };
const OTHER = { lakes: /** @type {any[]} */ ([]), rivers: /** @type {any[]} */ ([]) };
let watersHigh = false, waterLevel = 'low'; // waterLevel: the detail the map was last drawn with, so clicks go by what's on screen
const shapeOf = (w) => (waterLevel === 'high' && w.fh) || w.f;
// The edge drawn round a sea or ocean: its outline without the seams inside it, which would show as lines across the
// water (Natural Earth has the Pacific in four pieces, cut at the equator and at the date line)
const EDGES = new WeakMap();
function edgesOf(w) {
	const f = shapeOf(w);
	let e = EDGES.get(f);
	if (e) return e;
	const g = f.geometry, rings = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flat();
	const key = (a, b) => (a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]) ? a + ';' + b : b + ';' + a);
	const uses = new Map();
	for (const r of rings) for (let i = 1; i < r.length; i++) uses.set(key(r[i - 1], r[i]), (uses.get(key(r[i - 1], r[i])) || 0) + 1);
	const lines = [];
	for (const r of rings) {
		let line = null;
		for (let i = 1; i < r.length; i++) {
			const a = r[i - 1], b = r[i];
			if (uses.get(key(a, b)) > 1 || (Math.abs(a[0]) > 179.999 && Math.abs(b[0]) > 179.999)) line = null; // a seam, or the date line
			else if (line) line.push(b);
			else lines.push((line = [a, b]));
		}
	}
	e = { type: 'MultiLineString', coordinates: lines };
	EDGES.set(f, e);
	return e;
}
/** @type {Record<string, any>} */
const SEL_BOX = {}; // what the map frames for each of World Waters' selections
// World Cities: its cities ({ id, n, c, lon, lat, p, cap, a, o: cities.js }, each with its `country` from the list)
/** @type {any[]} */
let CITIES = [];
const CITY_BY_ID = new Map();
// what the questions are about: the countries, World Waters' waters or World Cities' cities
const items = () => (W ? WATERS : C ? CITIES : COUNTRIES);
const itemById = (id) => (W ? WATER_BY_ID.get(id) : C ? CITY_BY_ID.get(id) : BY_ID.get(id));
// an item's name in the language in use: a country's, a water's or a city's
const itemName = (c) => (W ? waterTitle(c) : C ? cityTitle(c) : nameOf(c));
// the point a question's sound is heard from and its callout hangs on: a capital (World Capitals' countries), a
// water's label point, a city's centre
function pointOf(c) {
	return W ? c.lp : [c.lon, c.lat];
}
const LOD = { xlow: null, low: null, mid: null, high: null }; // GeoJSON features at four levels of detail (same order)
let META = []; // per feature: { i, id, country, name, of, c, r, area, box }

const inRegion = (c, key) => key === 'world' || c.region === key || (SUB_IDS.has(key) && SUB_IDS.get(key).has(c.id));
// Several regions at once (picked with Ctrl / ⌘-click, or a press held on a phone): their keys joined by '+', in the
// list's order ('europe+east-asia'). World Waters' selections the same way ('seas.pacific+lakes'); World Cities' regions
// before the size ('europe+east-asia.1'). normRegion keeps one form, so that one mix has one name and one best.
const inRegions = (c, key) => partsOf(key).some((k) => inRegion(c, k));
// (World Cities: a city is in the selection when its country is in the region and it is as big as the size)
const cityInScope = (c) => !!c.country && inRegions(c.country, regionOf(state.region)) && bigEnough(c, state.region);
const inScope = (c) => (W ? partsOf(state.region).some((k) => inSelection(c, k)) : C ? cityInScope(c) : inRegions(c, state.region));
const scopeCountries = () => items().filter(inScope);
// a region's or zoom area's name, in the language in use (the English label where it has no translation)
const regionName = (k) => (EN_REGION.has(k) ? t('region.' + k) : (AREAS[k] || REGION[k]).label);
// World Waters' selections: "Seas", or "Seas · Pacific" (a kind's parts are oceans, or continents for lakes and rivers)
const partName = (g, s) => (g === 'lakes' || g === 'rivers' ? t('region.' + s) : t('waters.ocean.' + s));
function selectionName(key) {
	if (key === 'all') return t('waters.group.all');
	const [g, s] = key.split('.');
	return s ? `${t('waters.group.' + g)} · ${partName(g, s)}` : t('waters.group.' + g);
}
// World Cities' selections: "Europe · 1M+" (the size in the language in use: "10M", "10 Mio.", "1000万")
const sizeName = (s) => t('cities.size_n', { size: numbers({ notation: 'compact' }).format(s * 1e6) });
const regionLabel = (k = state.region) => (W ? partsOf(k).map(selectionName).join(' + ') : C ? `${partsOf(regionOf(k)).map(regionName).join(' + ')} · ${sizeName(sizeOf(k))}` : partsOf(k).map(regionName).join(' + '));

/* ---------------- typed answers ---------------- */
// checkAnswer(c, typed, { strict, keepSecret }), made when the countries have loaded (subjects.js)
/** @type {(c: any, typed: string, opts?: { strict?: boolean, keepSecret?: boolean }) => any} */
let checkAnswer = () => ({ ok: false, msg: '' });

/* ---------------- layout: the area the panels leave free ---------------- */
const layout = { w: 1, h: 1, left: 0, right: 0, top: 0, bottom: 0 };
const narrow = () => window.innerWidth <= 900;
const FADE_TOP = 0.5; // (how long the dark bar's fade is at the top, as a share of its length under the map)
function measureInsets() {
	const w = window.innerWidth, h = window.innerHeight, wide = w > 900;
	if (spin.on) return { w, h, top: 0, bottom: 0, left: 0, right: 0 }; // the spinning globe has the whole screen
	const vis = (el) => el && !el.hidden && el.offsetParent !== null;
	let top = 0, bottom = 0, panel = 0, side = 0, panelLeft = false;
	const under = wide && card.place === 'bottom' && vis($('prompt')); // (Preferences: the name under the map, no card)
	for (const id of (under ? [] : ['prompt']).concat(['stats'], wide ? [] : ['rail'])) {
		const el = $(id);
		if (vis(el)) top = Math.max(top, el.getBoundingClientRect().bottom + 6);
	}
	// the dock row: the same space whichever buttons it shows, so the map doesn't move between modes
	if (!state.clean) bottom = h - document.querySelector('.dock').getBoundingClientRect().bottom + 44;
	if (under) bottom = Math.max(bottom, h - $('prompt').getBoundingClientRect().top + 6);
	// (Gradient: the name stands on a dark bar that fades into the map. Under the map it fades in over a third of the window's
	// height, down to the top of the name; at the top it is dark down to the foot of the name and of what hangs
	// under it, and fades out over a shorter run, so the top of the map stays clear)
	placeFade(under);
	// the settings panel and the regions column, on whichever side they are (they swap in a right-to-left language)
	const room = (r) => (r.left + r.right < w ? r.right + 8 : w - r.left + 8);
	if (wide && !state.clean) {
		if (vis($('panel'))) {
			const r = $('panel').getBoundingClientRect();
			panelLeft = r.left + r.right < w;
			panel = room(r);
		}
		for (const id of ['rail', 'viewCard']) if (vis($(id))) side = Math.max(side, room($(id).getBoundingClientRect()));
	}
	panel = Math.min(panel, w * 0.35);
	side = Math.min(side, w * 0.3);
	return { w, h, top: Math.min(top, h * 0.45), bottom: Math.min(bottom, h * 0.3), left: panelLeft ? panel : side, right: panelLeft ? side : panel };
}
function placeFade(under) {
	const vis = (el) => el && !el.hidden && el.offsetParent !== null;
	const run = Math.round(Math.min(520, Math.max(240, window.innerHeight * 0.36))), short = Math.round(run * FADE_TOP);
	const p = $('prompt').getBoundingClientRect(), more = $('pMore');
	const foot = vis(more) ? Math.max(p.bottom, more.getBoundingClientRect().bottom) : p.bottom;
	card.fade.hidden = !vis($('prompt'));
	card.fade.style.setProperty('--run', (under ? run : short) + 'px');
	card.fade.style.top = under ? Math.round(p.top - run) + 'px' : '';
	card.fade.style.height = under ? '' : Math.round(foot + short) + 'px';
}
// Previous and Next stand outside the name card, beside it, where there is room between it and the columns either
// side; where there isn't (a narrower window, a bigger card), inside its edges.
function fitFlanks() {
	const body = document.body;
	body.classList.remove('flank-in');
	if (narrow() || state.clean) return;
	const c = $('prompt').getBoundingClientRect();
	const near = ['rail', 'viewCard', 'panel'].some((id) => {
		const el = $(id);
		if (!el || el.hidden || el.offsetParent === null) return false;
		const r = el.getBoundingClientRect();
		return (r.right <= c.left ? c.left - r.right : r.left >= c.right ? r.left - c.right : 0) < 60;
	});
	body.classList.toggle('flank-in', near);
}
function free() {
	const x0 = layout.left, x1 = layout.w - layout.right, y0 = layout.top, y1 = layout.h - layout.bottom;
	return { x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, fw: Math.max(1, x1 - x0), fh: Math.max(1, y1 - y0) };
}

/* ---------------- camera and projections ---------------- */
// One camera for both views: the point in the middle of the free area, and a zoom (1 = whole world).
const cam = { lon: 10, lat: 15, zoom: 1 };
// The hidden spinning globe (see "spinning globe" below). level 1-3; speed eases toward SPIN_SPEEDS[level],
// or toward 0 while paused; labels: capital id -> { a: how visible its name is, left: drawn left of the dot }
const SPIN_SPEEDS = [0, 6, 15, 36]; // degrees a second: a turn a minute, every 24 s, every 10 s
const spin = { on: false, level: 0, speed: 0, paused: false, last: 0, fxLast: 0, back: null, labels: new Map() };
const spinStill = () => spin.on && spin.paused && !spin.speed; // paused and come to a stop: nothing to redraw
let mapBase = 100;
const baseScale = (view = state.view) => (view === 'globe' ? Math.min(free().fw, free().fh) * 0.46 : mapBase);
function computeMapBase() {
	const f = free();
	mapBase = geoNaturalEarth1().fitSize([f.fw, f.fh], SPHERE).scale() * 0.97;
}
function projFor(c = cam, view = state.view) {
	const f = free();
	if (view === 'globe') {
		return geoOrthographic().rotate([-c.lon, -c.lat]).translate([f.cx, f.cy]).scale(baseScale('globe') * c.zoom).clipAngle(90).precision(0);
	}
	const p = geoNaturalEarth1().rotate([-c.lon, 0]).scale(mapBase * c.zoom).translate([0, 0]).precision(0);
	const [x, y] = p([c.lon, c.lat]);
	return p.translate([f.cx - x, f.cy - y]);
}
const ZOOM_LIMITS = { globe: [0.7, 90], map: [1, 140] };
function constrain(c = cam, view = state.view) {
	const [z0, z1] = ZOOM_LIMITS[view];
	c.zoom = Math.min(z1, Math.max(z0, c.zoom));
	c.lon = ((((c.lon + 180) % 360) + 360) % 360) - 180;
	c.lat = Math.max(-85, Math.min(85, c.lat));
	if (view === 'map') {
		// keep the flat map covering the view top to bottom (or centred when it all fits)
		const p = projFor(c, 'map'), f = free();
		const [[, y0], [, y1]] = geoPath(p).bounds(SPHERE);
		let dy = 0;
		if (y1 - y0 <= f.fh) dy = f.cy - (y0 + y1) / 2;
		else if (y0 > f.y0) dy = f.y0 - y0;
		else if (y1 < f.y1) dy = f.y1 - y1;
		if (Math.abs(dy) > 0.5) {
			const ll = p.invert([f.cx, f.cy - dy]);
			if (ll && isFinite(ll[1])) c.lat = ll[1];
		}
	}
	return c;
}
let proj = null;
function updateProj() {
	proj = projFor();
}
function boxPoints([w, s, e, n]) {
	const pts = [];
	for (let i = 0; i <= 16; i++) {
		const t = i / 16;
		pts.push([w + (e - w) * t, s], [w + (e - w) * t, n], [w, s + (n - s) * t], [e, s + (n - s) * t]);
	}
	return { type: 'MultiPoint', coordinates: pts };
}
// The camera that fits a [w, s, e, n] box into the free area
function camForBox(box, view = state.view, pad = 18) {
	if (!box) return constrain(view === 'globe' ? { lon: cam.lon, lat: 15, zoom: 1 } : { lon: 10, lat: 0, zoom: 1 }, view);
	const [w, s, e, n] = box;
	const lon = (w + e) / 2, lat = (s + n) / 2;
	const f = free();
	const ext = [[f.x0 + pad, f.y0 + pad], [f.x1 - pad, f.y1 - pad]];
	const geo = boxPoints(box);
	if (view === 'globe') {
		const p = geoOrthographic().rotate([-lon, -lat]).clipAngle(90).fitExtent(ext, geo);
		return constrain({ lon, lat, zoom: p.scale() / baseScale('globe') }, 'globe');
	}
	const p = geoNaturalEarth1().rotate([-lon, 0]).fitExtent(ext, geo);
	const ll = p.invert([f.cx, f.cy]);
	return constrain({ lon: ll[0], lat: ll[1], zoom: p.scale() / mapBase }, 'map');
}
// Frame a country with some of its surroundings (tiny countries get at least ~14° of context; on World
// Countries and World Flags more, since the neighbours are how you tell a country from its shape)
function camForCountry(c, view = state.view) {
	const [[w, s], [e, n]] = META[c.fi].box;
	const E = e < w ? e + 360 : e;
	const cx = (w + E) / 2, cy = (s + n) / 2;
	const hw = Math.max((E - w) / 2, S.around[0]), hh = Math.max((n - s) / 2, S.around[1]);
	return camForBox([cx - hw, cy - hh, cx + hw, cy + hh], view, 48);
}

/* ---------------- moving the camera ---------------- */
let fly = null, moving = false, settleTimer = 0;
function interacting() {
	moving = true;
	clearTimeout(settleTimer);
}
function settle() {
	clearTimeout(settleTimer);
	settleTimer = setTimeout(() => {
		moving = false;
		invalidate();
	}, 150);
}
function flyTo(target, ms = 700) {
	const to = constrain({ ...target });
	const from = { ...cam };
	const dl = ((((to.lon - from.lon + 180) % 360) + 360) % 360) - 180;
	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 0;
	// straight there: turn and zoom together, no zooming out on the way
	fly = { from, to, dl, t0: performance.now(), ms };
	interacting();
	invalidate();
}
function stepFly(now) {
	if (!fly) return;
	const k = fly.ms ? Math.min(1, (now - fly.t0) / fly.ms) : 1;
	const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
	cam.lon = fly.from.lon + fly.dl * e;
	cam.lat = fly.from.lat + (fly.to.lat - fly.from.lat) * e;
	cam.zoom = Math.exp(Math.log(fly.from.zoom) + (Math.log(fly.to.zoom) - Math.log(fly.from.zoom)) * e);
	constrain();
	updateProj();
	baseDirty = true;
	if (k >= 1) {
		fly = null;
		settle();
	}
}
function cancelFly() {
	if (fly) {
		fly = null;
		settle();
	}
}
function zoomAround(x, y, factor) {
	cancelFly();
	const before = proj.invert([x, y]);
	cam.zoom *= factor;
	constrain();
	updateProj();
	const after = proj.invert([x, y]);
	const okPt = (ll) => ll && isFinite(ll[0]) && isFinite(ll[1]);
	if (okPt(before) && okPt(after) && (state.view === 'map' || geoDistance(before, [cam.lon, cam.lat]) < Math.PI / 2)) {
		cam.lon += before[0] - after[0];
		cam.lat += before[1] - after[1];
		constrain();
		updateProj();
	}
	state.zoomArea = null;
	renderZoom();
	interacting();
	settle();
	invalidate();
}
function frameArea(key, ms) {
	// (several regions: the box round them, with no zoom chip of its own)
	state.zoomArea = key.includes('+') ? null : key;
	renderZoom();
	flyTo(camForBox(boxRound(partsOf(key).map((k) => AREAS[k].box))), ms);
}
const frameRegion = (ms) => (W ? frameSelection(ms) : frameArea(C ? regionOf(state.region) : state.region, ms));
// the box round several boxes ([w, s, e, n]; null, the whole world, if any is)
function boxRound(boxes) {
	if (!boxes.length || boxes.some((b) => !b)) return null;
	return [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))];
}
// World Waters: a continent's lakes or rivers frame the continent, an ocean's seas the seas themselves, a kind of water
// the whole world
function frameSelection(ms) {
	const s = state.region.split('.')[1], box = boxRound(partsOf(state.region).map((k) => SEL_BOX[k] || null));
	state.zoomArea = !state.region.includes('+') && s && AREAS[s] ? s : box ? null : 'world';
	renderZoom();
	flyTo(camForBox(box), ms);
}
// Frame one water with some of its surroundings (the coasts and countries around are how you tell where it is)
function camForWater(w, view = state.view) {
	const [[x0, s], [x1, n]] = w.box;
	const E = x1 < x0 ? x1 + 360 : x1;
	if (E - x0 > 200) return camForBox(null, view); // an ocean: the whole world
	const cx = (x0 + E) / 2, cy = (s + n) / 2;
	const hw = Math.max((E - x0) / 2, S.around[0]), hh = Math.max((n - s) / 2, S.around[1]);
	return camForBox([cx - hw * 1.15, Math.max(-80, cy - hh * 1.15), cx + hw * 1.15, Math.min(85, cy + hh * 1.15)], view, 48);
}

// World Cities: a city with its surroundings (the coasts, rivers and borders around are how you tell where it is)
function camForCity(c, view = state.view) {
	const [hw, hh] = S.around;
	return camForBox([c.lon - hw, Math.max(-80, c.lat - hh), c.lon + hw, Math.min(85, c.lat + hh)], view, 48);
}

/* ---------------- map data ---------------- */
function eachPoint(geom, fn) {
	const walk = (a) => (typeof a[0] === 'number' ? fn(a) : a.forEach(walk));
	walk(geom.coordinates);
}
function useTopology(topo) {
	return feature(topo, topo.objects.land).features;
}
const SCATTERED = new Set(['KIR', 'FSM', 'MHL', 'CPV']); // island groups spread over a lot of ocean
function buildMeta(feats) {
	META = feats.map((f, i) => {
		const p = f.properties;
		const country = p.id ? BY_ID.get(p.id) : null;
		if (country) country.fi = i;
		const c = geoCentroid(f);
		let r = 0;
		eachPoint(f.geometry, (pt) => {
			r = Math.max(r, geoDistance(c, pt));
		});
		const area = geoArea(f);
		// microstates and small island nations get a ring you can click while they're too small to see
		const small = !!country && (area * 6371 ** 2 < 3000 || SCATTERED.has(p.id));
		return { i, id: p.id || null, country, name: country ? country.name : p.name, of: p.of || null, c, r: r + 0.03, area, small, box: geoBounds(f) };
	});
}

/* ---------------- World Waters' waters ---------------- */
// the middle of a shape and how far it reaches from there (radians), to skip what's off screen
function reach(f) {
	const c = geoCentroid(f);
	let r = 0;
	eachPoint(f.geometry, (pt) => {
		r = Math.max(r, geoDistance(c, pt));
	});
	return { c, r: r + 0.01 };
}
// ../water-atlas/data/waters.json: the shapes (marine areas, lakes, rivers, and the rest of World Capitals' map) and the
// list (items)
function useWaters(topo) {
	const shapes = new Map();
	for (const layer of ['marine', 'lakes', 'rivers']) for (const f of feature(topo, topo.objects[layer]).features) shapes.set(f.properties.id, f);
	WATERS = topo.items.map((it) => {
		const f = shapes.get(it.id);
		return { ...it, rank: it.r, f, ...reach(f), area: it.layer === 'rivers' ? 0 : geoArea(f), box: geoBounds(f), line: it.layer === 'rivers' };
	});
	for (const w of WATERS) {
		WATER_BY_ID.set(w.id, w);
		LAYERS[w.layer].push(w);
	}
	LAYERS.marine.sort((a, b) => b.area - a.area); // biggest first, so a gulf is drawn over the sea around it
	LAYERS.lakes.sort((a, b) => b.area - a.area);
	LAYERS.rivers.sort((a, b) => b.rank - a.rank); // the big rivers last, on top
	OTHER.lakes = feature(topo, topo.objects.otherLakes).features.map((f) => ({ f, ...reach(f), area: geoArea(f) }));
	OTHER.rivers = feature(topo, topo.objects.otherRivers).features.map((f) => ({ f, ...reach(f) }));
	useWaterList(WATERS);
	// what each selection frames: a continent's box, or the box around its own waters
	for (const g of GROUPS)
		for (const s of subsOf(g)) {
			const key = `${g}.${s}`, list = WATERS.filter((w) => inSelection(w, key));
			if (list.length) SEL_BOX[key] = AREAS[s] ? AREAS[s].box : boxAround(list);
		}
}
// waters-high.json: every point, for closer in (loaded after the page)
function useWatersHigh(topo) {
	for (const layer of ['marine', 'lakes', 'rivers'])
		for (const f of feature(topo, topo.objects[layer]).features) {
			const w = WATER_BY_ID.get(f.properties.id);
			if (!w) continue;
			w.fh = f;
			// a narrow lake the lighter shapes shrink to a point (Lake Como, the Finger Lakes): its size and box come from
			// these, or a click inside it would never find it
			if (!w.line && !w.area) Object.assign(w, reach(f), { area: geoArea(f), box: geoBounds(f) });
		}
	LAYERS.lakes.sort((a, b) => b.area - a.area);
	feature(topo, topo.objects.otherLakes).features.forEach((f, i) => (OTHER.lakes[i].fh = f));
	feature(topo, topo.objects.otherRivers).features.forEach((f, i) => (OTHER.rivers[i].fh = f));
	watersHigh = true;
	invalidate();
}
// ../city-atlas/data/cities.json: World Cities' cities, each given its country
function useCities(data) {
	CITIES = data.cities;
	for (const c of CITIES) {
		c.country = BY_ID.get(c.c);
		CITY_BY_ID.set(c.id, c);
	}
	useCityList(CITIES);
}
// The box around some waters, the short way round the globe (the Pacific's seas cross the date line)
function boxAround(list) {
	let s = 90, n = -90;
	const iv = [];
	for (const w of list) {
		const [[x0, y0], [x1, y1]] = w.box;
		s = Math.min(s, y0);
		n = Math.max(n, y1);
		iv.push([x0, x1 < x0 ? x1 + 360 : x1]);
	}
	iv.sort((a, b) => a[0] - b[0]);
	const m = [];
	for (const [w, e] of iv) {
		if (m.length && w <= m[m.length - 1][1]) m[m.length - 1][1] = Math.max(m[m.length - 1][1], e);
		else m.push([w, e]);
	}
	// the widest stretch of longitude with none of them is what's left out
	let gap = -1, at = 0;
	for (let i = 0; i < m.length; i++) {
		const next = i + 1 < m.length ? m[i + 1][0] : m[0][0] + 360;
		if (next - m[i][1] > gap) {
			gap = next - m[i][1];
			at = i;
		}
	}
	if (gap < 60) return null;
	const w = at + 1 < m.length ? m[at + 1][0] : m[0][0];
	let e = m[at][1];
	while (e < w) e += 360;
	return [w - 3, Math.max(-80, s - 3), e + 3, Math.min(85, n + 3)];
}

function inBox(box, [lon, lat]) {
	const [[w, s], [e, n]] = box;
	if (lat < s - 0.01 || lat > n + 0.01) return false;
	return w <= e ? lon >= w - 0.01 && lon <= e + 0.01 : lon >= w - 0.01 || lon <= e + 0.01;
}
let highRequested = false;
function requestHigh() {
	if (highRequested) return;
	highRequested = true;
	fetch(DATA + 'map-high.json')
		.then((r) => r.json())
		.then((t) => {
			LOD.high = useTopology(t);
			refreshMeta(LOD.high);
			invalidate();
		})
		.catch(() => {
			highRequested = false;
		});
}
const LEVELS = ['xlow', 'low', 'mid', 'high'];
function lodName(p) {
	const ppd = p.scale() * DEG;
	let want = ppd < 5 ? 0 : ppd < 14 ? 1 : ppd < 70 ? 2 : 3;
	// on slow devices, one level less while the map moves (except very close in, where few shapes are on screen)
	if (moving && slowDevice && want > 0 && !(want === 3 && ppd > 120)) want--;
	if (want === 3 && !LOD.high) requestHigh();
	while (want > 0 && !LOD[LEVELS[want]]) want--;
	return LEVELS[want];
}
const bestFeats = () => LOD.high || LOD.mid || LOD.low || LOD.xlow;
// Better shapes have arrived: refresh the outlines used for picking and for spotting tiny countries
function refreshMeta(feats) {
	for (const m of META) {
		const f = feats[m.i];
		m.area = geoArea(f);
		m.small = !!m.country && (m.area * 6371 ** 2 < 3000 || SCATTERED.has(m.id));
		m.box = geoBounds(f);
	}
}

/* ---------------- drawing ---------------- */
const mapCv = $('map'), fxCv = $('fx'), lblCv = $('labels');
const bctx = mapCv.getContext('2d'), fctx = fxCv.getContext('2d'), lctx = lblCv.getContext('2d');
// slowDevice: drawing the map while it moves took too long, so moving frames use less detail
let dpr = 1, baseDirty = true, raf = 0, drawnFeats = null, slowDevice = false;
// laggy: frames came slowly while the map moved, for a while: the pixels, not the code, are what's slow
// (the code's own time is what sets slowDevice). Once seen it stays, as it's the device, not the moment.
// States & Provinces does the same (state-atlas/js/map.js).
let laggy = false, lagFrames = 0, lastFrame = 0;
// (the globe's own look, shared with States & Provinces, is GLOBE in globe.js)
const COL = {
	inScope: GLOBE.land,
	outScope: GLOBE.other,
	territory: GLOBE.territory,
	okTint: GLOBE.okTint,
	badTint: GLOBE.badTint,
	closeTint: GLOBE.closeTint, // Easy typing: right but misspelled (half a point)
	close: '#f5d04e',
	border: GLOBE.border,
	grat: GLOBE.grat,
	target: GLOBE.target,
	ok: '#5fd39a',
	bad: '#ff7a6b',
	hover: GLOBE.hover,
	dot: '#101b24',
	ring: GLOBE.ring,
	lake: GLOBE.lake,
	lakeEdge: GLOBE.lakeEdge,
	river: GLOBE.river,
	label: '#a9dcf3',
	labelHalo: 'rgba(8, 15, 21, 0.82)',
	oceanLabel: 'rgba(169, 220, 243, 0.62)',
	pinEdge: GLOBE.pinEdge, // dark outline round an image icon, so it stands off the land
	pinRing: GLOBE.pinRing,
	pinEmpty: GLOBE.pinEmpty, // the dashed square where the selected country's image will go
	// World Waters: the seas in the selection are outlined (and coloured once answered), the lakes and rivers outside it
	// dimmed, the ones in it as World Countries draws its own
	seaEdge: 'rgba(111, 208, 232, 0.22)',
	okSea: '#2a6a52',
	badSea: '#73403b',
	closeSea: '#6c5f2a',
	lakeOut: '#162f42',
	riverOut: 'rgba(74, 146, 190, 0.35)',
	// World Cities: a city's ring, dark inside so it stands out on the pale land as on the sea (as World Capitals' dark
	// capital dots do), and its name (the Names button) in the land's own cream
	cityRing: 'rgba(16, 27, 36, 0.42)',
	cityLabel: '#efe4cd',
};
function sizeCanvases() {
	dpr = Math.min(2, window.devicePixelRatio || 1);
	for (const cv of [mapCv, fxCv, lblCv]) {
		cv.width = Math.round(layout.w * dpr);
		cv.height = Math.round(layout.h * dpr);
	}
}
function invalidate(base = true) {
	if (base) baseDirty = true;
	if (!raf) raf = requestAnimationFrame(frame);
}
function frame(now) {
	raf = 0;
	const gap = now - lastFrame;
	lastFrame = now;
	if (moving && gap > 34 && gap < 250) {
		if (++lagFrames >= 6) laggy = true;
	} else lagFrames = 0;
	stepFly(now);
	stepSpin(now);
	const based = baseDirty && !!proj;
	if (based) {
		baseDirty = false;
		drawBase();
	}
	const busy = proj ? drawFx(now) : false;
	if (based && W) drawWaterNames(proj); // after the overlay: World Waters' names keep clear of its rings and bubbles
	else if (based && C) drawCityNames(proj); // (World Cities' the same)
	if (fly || busy || (spin.on && !spinStill())) raf = requestAnimationFrame(frame);
}
function viewCap(p) {
	const f = free();
	const half = Math.max(...[[0, 0], [layout.w, 0], [0, layout.h], [layout.w, layout.h]].map(([x, y]) => Math.hypot(x - f.cx, y - f.cy)));
	const s = p.scale();
	if (state.view === 'globe') return half >= s ? Math.PI / 2 : Math.asin(half / s);
	return s * DEG < 8 ? Math.PI * 2 : Math.min(Math.PI, (half / s) * 1.7);
}
function visibleIndices(p) {
	const R = viewCap(p) + 0.02, ctr = [cam.lon, cam.lat];
	if (R >= Math.PI) return META.map((m) => m.i);
	return META.filter((m) => geoDistance(m.c, ctr) - m.r < R).map((m) => m.i);
}
function statusOf(id) {
	if (review) return review.status.get(id) || null;
	if (session && state.mode !== 'study' && state.level === 'easy') return session.result.get(id) || null;
	return null; // Hard: no colours until the end, so each question stands on its own
}
const quiet = () => state.level === 'hard' && state.format === 'click';
const typeEasy = () => state.format === 'type' && state.level === 'easy' && state.mode !== 'study';
function landColor(m) {
	if (!m.country) return COL.territory;
	if (spin.on) return COL.inScope; // the spinning globe shows every country, with no region or results
	if (C) return inRegions(m.country, regionOf(state.region)) ? COL.inScope : COL.outScope; // (World Cities: the region; the cities carry the results)
	if (!inScope(m.country)) return COL.outScope;
	const st = statusOf(m.id);
	return st === 'ok' ? COL.okTint : st === 'bad' ? COL.badTint : st === 'close' ? COL.closeTint : COL.inScope;
}
function drawBase() {
	const t0 = performance.now(), p = proj, ctx = bctx;
	const path = geoPath(p, ctx);
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	ctx.clearRect(0, 0, layout.w, layout.h);
	const globe = state.view === 'globe';
	const [cx, cy] = p.translate(), R = p.scale();
	// The sea's edge and the grid are a few long curves (a meridian is only 3 points), so let d3
	// add points along them; the land is already dense and stays fast with resampling off.
	p.precision(0.5);
	// sea
	ctx.beginPath();
	path(SPHERE);
	ctx.fillStyle = globe ? seaFill(ctx, cx, cy, R) : GLOBE.flatSea;
	ctx.fill();
	if (globe) drawGlow(ctx, cx, cy, R); // a thin atmosphere around the globe
	if (W) return drawWatersBase(ctx, path, p, t0);
	ctx.beginPath();
	path(GRAT);
	ctx.strokeStyle = COL.grat;
	ctx.lineWidth = GLOBE.gratWidth;
	ctx.stroke();
	p.precision(0);
	// land: each country filled on its own (one big combined path is several times slower to fill
	// on the flat map); the dark outline doubles as the borders
	const feats = LOD[lodName(p)];
	drawnFeats = feats;
	ctx.lineJoin = 'round';
	ctx.lineWidth = borderWidth(p);
	ctx.strokeStyle = COL.border;
	for (const i of visibleIndices(p)) {
		if (!traceShape(ctx, p, path, feats[i], META[i])) continue;
		ctx.fillStyle = landColor(META[i]);
		ctx.fill();
		ctx.stroke();
	}
	drawWater(ctx, path, p);
	if (globe) drawShade(ctx, cx, cy, R); // shade toward the rim so it reads as a ball
	if (moving) {
		const ms = performance.now() - t0;
		if (ms > 24 || laggy) slowDevice = true;
		else if (ms < 8) slowDevice = false;
	}
	drawWaterLabels(p);
}

/* ---------- World Waters' map ---------- */
// on screen at all (m: { c, r }, a water's or a feature's reach)
function onScreen(m, p) {
	const R = viewCap(p) + 0.02;
	return R >= Math.PI || geoDistance(m.c, [cam.lon, cam.lat]) - m.r < R;
}
// a water's colour: by its layer, whether it's in the selection, and how it went
function waterColor(w) {
	const st = statusOf(w.id);
	if (w.layer === 'marine') {
		if (!inScope(w)) return null;
		return st === 'ok' ? COL.okSea : st === 'bad' ? COL.badSea : st === 'close' ? COL.closeSea : null;
	}
	if (w.layer === 'lakes') {
		if (!inScope(w)) return COL.lakeOut;
		return st === 'ok' ? COL.okTint : st === 'bad' ? COL.badTint : st === 'close' ? COL.closeTint : COL.lake;
	}
	if (!inScope(w)) return COL.riverOut;
	return st === 'ok' ? COL.ok : st === 'bad' ? COL.bad : st === 'close' ? COL.close : COL.river;
}
// rivers in the selection stand out, by size, and thicken as you zoom in
function waterRiverWidth(w, p) {
	const zoomed = Math.min(1.6, p.scale() * DEG * 0.012);
	if (!w || !inScope(w)) return 0.6 + zoomed * 0.3;
	return (w.rank <= 2 ? 1.5 : w.rank <= 4 ? 1.2 : 1) + zoomed * 0.7;
}
const MARINE_GROUPS = new Set(['oceans', 'seas', 'gulfs', 'straits']);
// After the sea: the oceans, seas, gulfs and straits in the selection, under the land (their coasts are rougher than the
// land's), then the grid, the land in one colour (it's only the background here), and the lakes and rivers on it.
// The seas' edges out at sea show only when seas are what's studied: among all the waters they'd be lines across the
// ocean that the other tools don't have.
function drawWatersBase(ctx, path, p, t0) {
	const globe = state.view === 'globe';
	const [cx, cy] = p.translate(), R = p.scale();
	// every point once zoomed in to a country or so, unless the map is moving on a slow device
	waterLevel = watersHigh && p.scale() * DEG >= 14 && !(moving && slowDevice) ? 'high' : 'low';
	ctx.lineJoin = 'round';
	const edges = partsOf(state.region).some((k) => MARINE_GROUPS.has(k.split('.')[0]));
	for (const w of LAYERS.marine) {
		if (!inScope(w) || !onScreen(w, p) || !traceShape(ctx, p, path, shapeOf(w), w)) continue;
		const fill = waterColor(w);
		if (fill) {
			ctx.fillStyle = fill;
			ctx.fill();
		}
		if (moving || !edges) continue; // the edges come back when the map stops
		ctx.beginPath();
		path(edgesOf(w));
		ctx.lineWidth = 0.8;
		ctx.strokeStyle = COL.seaEdge;
		ctx.stroke();
	}
	ctx.beginPath();
	path(GRAT);
	ctx.strokeStyle = COL.grat;
	ctx.lineWidth = GLOBE.gratWidth;
	ctx.stroke();
	p.precision(0);
	const feats = LOD[lodName(p)];
	drawnFeats = feats;
	ctx.lineWidth = borderWidth(p);
	ctx.strokeStyle = COL.border;
	for (const i of visibleIndices(p)) {
		if (!traceShape(ctx, p, path, feats[i], META[i])) continue;
		ctx.fillStyle = META[i].country ? COL.inScope : COL.territory;
		ctx.fill();
		ctx.stroke();
	}
	drawWaterItems(ctx, path, p);
	if (globe) drawShade(ctx, cx, cy, R);
	if (moving) {
		const ms = performance.now() - t0;
		if (ms > 24 || laggy) slowDevice = true;
		else if (ms < 8) slowDevice = false;
	}
}
function drawWaterItems(ctx, path, p) {
	// on a slow device, while the map moves, only the selection's lakes and rivers (the others come back when it stops)
	const lean = moving && slowDevice;
	if (!lean) {
		for (const m of OTHER.lakes) {
			if (!onScreen(m, p) || !traceShape(ctx, p, path, shapeOf(m), m)) continue;
			ctx.fillStyle = COL.lakeOut;
			ctx.fill();
			if (moving) continue;
			ctx.lineWidth = 0.6;
			ctx.strokeStyle = COL.lakeEdge;
			ctx.stroke();
		}
		ctx.lineCap = 'round';
		ctx.strokeStyle = COL.riverOut;
		ctx.lineWidth = waterRiverWidth(null, p);
		for (const m of OTHER.rivers) {
			if (!onScreen(m, p)) continue;
			ctx.beginPath();
			path(shapeOf(m));
			ctx.stroke();
		}
		ctx.lineCap = 'butt';
	}
	for (const w of LAYERS.lakes) {
		if (!onScreen(w, p) || (lean && !inScope(w)) || !traceShape(ctx, p, path, shapeOf(w), w)) continue;
		ctx.fillStyle = waterColor(w);
		ctx.fill();
		if (moving) continue;
		ctx.lineWidth = 0.6;
		ctx.strokeStyle = COL.lakeEdge;
		ctx.stroke();
	}
	ctx.lineCap = 'round';
	for (const w of LAYERS.rivers) {
		if (!onScreen(w, p) || (lean && !inScope(w))) continue;
		ctx.beginPath();
		path(shapeOf(w));
		ctx.strokeStyle = waterColor(w);
		ctx.lineWidth = waterRiverWidth(w, p);
		ctx.stroke();
	}
	ctx.lineCap = 'butt';
}

/* ---------- World Waters' overlay: highlights, rings, flashes ---------- */
// Light up a water: an area is filled, a river drawn thick, a tiny one gets its ring filled
function fillWater(ctx, path, id, fill, alpha, stroke) {
	const w = WATER_BY_ID.get(id);
	if (!w) return;
	const s = screen.get(id);
	ctx.globalAlpha = alpha;
	if (s && s.tiny) {
		ctx.beginPath();
		ctx.arc(s.x, s.y, RING, 0, TAU);
		ctx.fillStyle = fill;
		ctx.fill();
	} else if (w.line) {
		// a river: a wide glow, with a light core when it's the one asked about (stroke)
		ctx.beginPath();
		path(shapeOf(w));
		ctx.lineCap = 'round';
		ctx.lineJoin = 'round';
		ctx.strokeStyle = fill;
		ctx.lineWidth = waterRiverWidth(w, proj) + 6;
		ctx.stroke();
		if (stroke) {
			ctx.globalAlpha = 1;
			ctx.strokeStyle = stroke;
			ctx.lineWidth = waterRiverWidth(w, proj);
			ctx.stroke();
		}
		ctx.lineCap = 'butt';
	} else if (traceShape(ctx, proj, path, shapeOf(w), w)) {
		ctx.fillStyle = fill;
		ctx.fill();
		if (stroke) {
			ctx.globalAlpha = 1;
			ctx.beginPath();
			path(edgesOf(w));
			ctx.lineWidth = 1.6;
			ctx.strokeStyle = stroke;
			ctx.stroke();
		}
	}
	ctx.globalAlpha = 1;
}
function drawWatersFx(ctx, p, path, now) {
	let busy = false;
	// where each water in the selection is on screen, and which are too small to click (the flat map projects the whole
	// world, off the edges too: only the ones in the window count)
	screen.clear();
	for (const w of WATERS) {
		if (!inScope(w) || !onScreen(w, p)) continue;
		const pt = projectPoint(p, w.lp);
		if (pt && pt[0] > -RING && pt[0] < layout.w + RING && pt[1] > -RING && pt[1] < layout.h + RING) screen.set(w.id, { x: pt[0], y: pt[1], tiny: isTinyWater(w, p), in: null });
	}
	const tid = targetId();
	makeBubbles(tid);
	if (hoverId && canHover && !moving) fillWater(ctx, path, hoverId, COL.hover, 1);
	// answer flashes fade out
	flashes = flashes.filter((fl) => now - fl.t0 < 900);
	for (const fl of flashes) {
		busy = true;
		const a = 1 - (now - fl.t0) / 900;
		fillWater(ctx, path, fl.id, fl.kind === 'reveal' ? COL.target : COL[fl.kind], 0.85 * a);
	}
	// the water being studied or asked about
	if (tid) {
		const pulse = session && state.mode !== 'study' && (session.phase === 'reveal' || state.format === 'type');
		const a = pulse ? 0.55 + 0.3 * Math.sin(now / 260) : 0.78;
		if (pulse) busy = true;
		ctx.shadowColor = 'rgba(111, 208, 232, 0.8)';
		ctx.shadowBlur = 14;
		fillWater(ctx, path, tid, COL.target, a, '#bff0fb');
		ctx.shadowBlur = 0;
	}
	// rings around waters too small to see, then the bubbles, with how many each holds
	for (const [id, s] of screen) {
		if (!s.tiny || s.in) continue;
		ctx.beginPath();
		ctx.arc(s.x, s.y, RING, 0, TAU);
		ctx.fillStyle = 'rgba(111, 208, 232, 0.16)';
		ctx.fill();
		ctx.lineWidth = 1.3;
		ctx.strokeStyle = statusRingColor(id);
		ctx.stroke();
	}
	drawBubbles(ctx);
	placeCallout(p);
	return busy;
}
// The bubbles (World Waters' small waters, World Cities' cities), each with how many it holds
function drawBubbles(ctx) {
	if (bubbles.length && !labelFont) labelFont = getComputedStyle(document.body).fontFamily;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	for (const b of bubbles) {
		ctx.beginPath();
		ctx.arc(b.x, b.y, b.r, 0, TAU);
		ctx.fillStyle = b.key === hoverBubble && canHover && !moving ? COL.hover : 'rgba(111, 208, 232, 0.22)';
		ctx.fill();
		ctx.lineWidth = 1.3;
		ctx.strokeStyle = COL.ring;
		ctx.stroke();
		// on Easy, a share of the edge per water answered, green, yellow then red, clockwise from the top
		const n = { ok: 0, close: 0, bad: 0 };
		for (const id of b.ids) {
			const st = statusOf(id);
			if (st in n) n[st]++;
		}
		let a0 = -Math.PI / 2;
		ctx.lineWidth = 2.2;
		for (const k of ['ok', 'close', 'bad']) {
			if (!n[k]) continue;
			const a1 = a0 + (TAU * n[k]) / b.ids.length;
			ctx.beginPath();
			ctx.arc(b.x, b.y, b.r, a0, a1);
			ctx.strokeStyle = COL[k];
			ctx.stroke();
			a0 = a1;
		}
		ctx.font = `600 ${b.ids.length > 99 ? 9 : 10}px ${labelFont}`;
		ctx.fillStyle = COL.ring;
		ctx.fillText(String(b.ids.length), b.x, b.y + 0.5);
	}
}
// Group the rings that are close together (the one asked about or looked at, and any flashing, keep their own ring)
function makeBubbles(tid) {
	bubbles = [];
	const own = new Set(flashes.map((fl) => fl.id));
	if (tid) own.add(tid);
	const groups = [];
	for (const [id, s] of screen) {
		s.in = null;
		if (!s.tiny || own.has(id)) continue;
		const g = groups.find((g) => Math.hypot(g.x0 - s.x, g.y0 - s.y) < (C ? CITY_BUBBLE : BUBBLE));
		if (g) g.ids.push(id);
		else groups.push({ x0: s.x, y0: s.y, x: s.x, y: s.y, ids: [id] });
	}
	// then bubbles (and rings) that would touch join up
	const radius = (n) => (n < 2 ? RING : RING + 3 + Math.min(6, Math.log2(n) * 1.5));
	for (const g of groups) {
		const pts = g.ids.map((id) => screen.get(id));
		g.x = pts.reduce((a, q) => a + q.x, 0) / pts.length;
		g.y = pts.reduce((a, q) => a + q.y, 0) / pts.length;
	}
	for (let i = 0; i < groups.length; i++)
		for (let j = i + 1; j < groups.length; j++) {
			const a = groups[i], c = groups[j];
			if (Math.hypot(a.x - c.x, a.y - c.y) >= radius(a.ids.length) + radius(c.ids.length) + 6) continue;
			const n = a.ids.length + c.ids.length;
			a.x = (a.x * a.ids.length + c.x * c.ids.length) / n;
			a.y = (a.y * a.ids.length + c.y * c.ids.length) / n;
			a.ids.push(...c.ids);
			groups.splice(j, 1);
			j = i; // it has grown: look again at the others
		}
	for (const g of groups) {
		if (g.ids.length < 2) continue;
		const b = { key: g.ids[0], ids: g.ids, x: g.x, y: g.y, r: radius(g.ids.length) };
		for (const id of g.ids) screen.get(id).in = b;
		bubbles.push(b);
	}
}
// Zoom in to a bubble's waters (or cities): to fit them, at least twice as close, at most eight times
function openBubble(b) {
	const ws = b.ids.map((id) => pointOf(itemById(id)));
	const lon0 = ws[0][0], lons = ws.map((w) => lon0 + ((((w[0] - lon0 + 180) % 360) + 360) % 360) - 180), lats = ws.map((w) => w[1]);
	const pad = 0.6;
	const box = [Math.min(...lons) - pad, Math.max(-80, Math.min(...lats) - pad), Math.max(...lons) + pad, Math.min(85, Math.max(...lats) + pad)];
	const to = camForBox(box, state.view, 60);
	to.zoom = Math.min(cam.zoom * 8, Math.max(cam.zoom * 2, to.zoom));
	state.zoomArea = null;
	renderZoom();
	setHover(null);
	flyTo(to);
}
// The waters' names (the Names button): oceans and seas first, on the spot nearest the middle of the view that fits, then
// lakes and rivers once zoomed in, each from the zoom World Countries names it from; the ones in the selection first,
// skipped where they'd overlap a ring or another name, left off while the map moves. Only in Explore and on a finished
// round's map: in a quiz they'd be the answers.
const namesShown = () => state.names && (state.mode === 'study' || !!review);
function drawWaterNames(p) {
	const ctx = lctx;
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	ctx.clearRect(0, 0, layout.w, layout.h);
	if (moving || !namesShown()) return;
	if (!labelFont) labelFont = getComputedStyle(document.body).fontFamily;
	const f = free(), z = webZoom(p), ctr = [cam.lon, cam.lat], taken = [];
	for (const [, s] of screen) if (s.tiny && !s.in) taken.push([s.x - RING - 2, s.y - RING - 2, s.x + RING + 2, s.y + RING + 2]);
	for (const b of bubbles) taken.push([b.x - b.r - 2, b.y - b.r - 2, b.x + b.r + 2, b.y + b.r + 2]);
	const fits = (b) =>
		b[0] >= f.x0 + 4 && b[2] <= f.x1 - 4 && b[1] >= f.y0 + 4 && b[3] <= f.y1 - 4 &&
		!taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.lineJoin = 'round';
	const place = (text, points, size, ocean) => {
		ctx.font = `italic ${ocean ? 600 : 500} ${size}px ${labelFont}`;
		if ('letterSpacing' in ctx) ctx.letterSpacing = ocean && !/[\u0600-\u06ff]/.test(text) ? '2px' : '0px';
		const half = ctx.measureText(text).width / 2 + 2, h = size / 2 + 2;
		for (const ll of points) {
			const pt = projectPoint(p, ll);
			if (!pt) continue;
			const b = [pt[0] - half, pt[1] - h, pt[0] + half, pt[1] + h];
			if (!fits(b)) continue;
			taken.push(b);
			ctx.lineWidth = 3;
			ctx.strokeStyle = COL.labelHalo;
			ctx.strokeText(text, pt[0], pt[1]);
			ctx.fillStyle = ocean ? COL.oceanLabel : COL.label;
			ctx.fillText(text, pt[0], pt[1]);
			return true;
		}
		return false;
	};
	const inScopeFirst = (a, b) => Number(inScope(b)) - Number(inScope(a));
	const spots = (w) => (w.lps || [w.lp]).slice().sort((a, b) => geoDistance(a, ctr) - geoDistance(b, ctr));
	let n = 0;
	for (const w of LAYERS.marine.slice().sort((a, b) => inScopeFirst(a, b) || a.rank - b.rank)) {
		const ocean = w.k === 'ocean';
		if ((ocean ? z < 1 : z < w.ml - 0.2) || !onScreen(w, p)) continue;
		const name = waterTitle(w);
		if (n < 80 && place(ocean ? name.toLocaleUpperCase(locale()) : name, spots(w), ocean ? 13 : w.rank <= 1 ? 12 : 11, ocean)) n++;
	}
	if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
	if (z < LABEL_MIN_ZOOM) return; // lakes and rivers: not on the whole-world view
	const near = (w) => w.ml <= z + RIVER_LEAD && onScreen(w, p);
	for (const w of LAYERS.lakes.filter(near).sort((a, b) => inScopeFirst(a, b) || a.rank - b.rank || b.area - a.area))
		if (n < 40 && place(waterTitle(w), spots(w), w.rank <= 1 ? 12 : 11)) n++;
	for (const w of LAYERS.rivers.filter(near).sort((a, b) => inScopeFirst(a, b) || a.rank - b.rank))
		if (n < 70 && place(waterTitle(w), spots(w), 11)) n++;
}

/* ---------- World Cities' overlay: rings, the city asked about, flashes, names ---------- */
// Every city in the selection is a ring at the UN's centre for it, with a dot in the middle. Rings closer than
// CITY_BUBBLE pixels are one bubble with how many it holds, as World Waters' small waters are; a click on it zooms in.
const CITY_BUBBLE = 26;
// a city's ring filled (lit up, flashing, hovered)
function fillCity(ctx, id, fill, alpha) {
	const s = screen.get(id);
	if (!s) return;
	ctx.globalAlpha = alpha;
	ctx.beginPath();
	ctx.arc(s.x, s.y, RING, 0, TAU);
	ctx.fillStyle = fill;
	ctx.fill();
	ctx.globalAlpha = 1;
}
// its ring and dot, in the colour of how it went (Easy, and a finished round)
function ringCity(ctx, s, color, fill) {
	ctx.beginPath();
	ctx.arc(s.x, s.y, RING, 0, TAU);
	if (fill) {
		ctx.fillStyle = fill;
		ctx.fill();
	}
	ctx.lineWidth = 1.3;
	ctx.strokeStyle = color;
	ctx.stroke();
	ctx.beginPath();
	ctx.arc(s.x, s.y, 2.4, 0, TAU);
	ctx.fillStyle = color;
	ctx.fill();
}
function drawCitiesFx(ctx, p, now) {
	let busy = false;
	// where each city in the selection is on screen (the flat map projects the whole world, off the edges too: only
	// the ones in the window count)
	screen.clear();
	for (const c of CITIES) {
		if (!inScope(c)) continue;
		const pt = projectPoint(p, [c.lon, c.lat]);
		if (pt && pt[0] > -RING && pt[0] < layout.w + RING && pt[1] > -RING && pt[1] < layout.h + RING) screen.set(c.id, { x: pt[0], y: pt[1], tiny: true, in: null });
	}
	const tid = targetId();
	makeBubbles(tid);
	if (hoverId && canHover && !moving) fillCity(ctx, hoverId, COL.hover, 1);
	// answer flashes fade out
	flashes = flashes.filter((fl) => now - fl.t0 < 900);
	for (const fl of flashes) {
		busy = true;
		fillCity(ctx, fl.id, fl.kind === 'reveal' ? COL.target : COL[fl.kind], 0.85 * (1 - (now - fl.t0) / 900));
	}
	for (const [id, s] of screen) if (!s.in && id !== tid) ringCity(ctx, s, statusRingColor(id), id === hoverId ? null : COL.cityRing);
	drawBubbles(ctx);
	// the city being studied or asked about, on top
	const ts = tid && screen.get(tid);
	if (ts) {
		const pulse = session && state.mode !== 'study' && (session.phase === 'reveal' || state.format === 'type');
		const a = pulse ? 0.55 + 0.3 * Math.sin(now / 260) : 0.78;
		if (pulse) busy = true;
		ctx.shadowColor = 'rgba(111, 208, 232, 0.8)';
		ctx.shadowBlur = 14;
		fillCity(ctx, tid, COL.target, a);
		ctx.shadowBlur = 0;
		ringCity(ctx, ts, '#bff0fb', null);
	}
	placeCallout(p);
	return busy;
}
// The cities' names (the Names button): beside their rings, the biggest first, where they fit without covering a ring,
// a bubble or another name; left off while the map moves. Only in Explore and on a finished round's map, as World
// Waters' (in a quiz they'd be the answers).
function drawCityNames(p) {
	const ctx = lctx;
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	ctx.clearRect(0, 0, layout.w, layout.h);
	if (moving || !namesShown()) return;
	if (!labelFont) labelFont = getComputedStyle(document.body).fontFamily;
	const f = free(), taken = [];
	for (const [, s] of screen) if (!s.in) taken.push([s.x - RING - 1, s.y - RING - 1, s.x + RING + 1, s.y + RING + 1]);
	for (const b of bubbles) taken.push([b.x - b.r - 2, b.y - b.r - 2, b.x + b.r + 2, b.y + b.r + 2]);
	ctx.font = `600 11px ${labelFont}`;
	ctx.textAlign = 'left';
	ctx.textBaseline = 'middle';
	ctx.lineJoin = 'round';
	let n = 0;
	const shown = CITIES.filter((c) => screen.has(c.id) && !screen.get(c.id).in && !(callout && callout.id === c.id)).sort((a, b) => b.p - a.p);
	for (const c of shown) {
		if (n >= 80) break;
		const s = screen.get(c.id), text = cityTitle(c), w = ctx.measureText(text).width;
		// to the right of its ring, or else to the left
		for (const x0 of [s.x + RING + 4, s.x - RING - 4 - w]) {
			const b = [x0 - 2, s.y - 7, x0 + w + 2, s.y + 7];
			if (b[0] < f.x0 + 4 || b[2] > f.x1 - 4 || b[1] < f.y0 + 4 || b[3] > f.y1 - 4) continue;
			if (taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])) continue;
			taken.push(b);
			ctx.lineWidth = 3;
			ctx.strokeStyle = COL.labelHalo;
			ctx.strokeText(text, x0, s.y);
			ctx.fillStyle = COL.cityLabel;
			ctx.fillText(text, x0, s.y);
			n++;
			break;
		}
	}
}

/* ---------- shapes at the globe's rim ---------- */
// d3 trims each shape where the globe turns away, and now and then, at one angle, a shape near the
// rim comes out inside out: it fills the whole globe instead of the sliver that shows. That was the
// beige flicker while the globe turned. A drawn shape can't be bigger than the place itself (an
// inside-out one is about the whole globe, many times bigger than even Russia looks), so one near the
// rim that comes out more than twice its size is drawn again trimmed a degree or two inside the rim
// (the same picture: at the rim a degree is less than a tenth of a pixel), or left out of that frame.
// m: what the shape covers on the globe ({ c: centre, r: radius, area }, as in META and the lakes).
const rimCheck = new WeakMap(); // projection -> { area: geoPath for areas, alts: the same view trimmed earlier }
function rimFor(p) {
	let fix = rimCheck.get(p);
	if (!fix) rimCheck.set(p, (fix = { area: geoPath(p), alts: null }));
	return fix;
}
const nearRim = (m) => geoDistance(m.c, [cam.lon, cam.lat]) + m.r > Math.PI / 2 - 0.35;
const tooBig = (areaPath, f, m, p) => areaPath.area(f) > m.area * p.scale() ** 2 * 2 + 50;
function insideOut(p, f, m) {
	return state.view === 'globe' && nearRim(m) && tooBig(rimFor(p).area, f, m, p);
}
// Start a path for a shape (ctx.beginPath() and the outline); false if it's left out of this frame
function traceShape(ctx, p, path, f, m) {
	if (!insideOut(p, f, m)) {
		ctx.beginPath();
		path(f);
		return true;
	}
	const fix = rimFor(p);
	if (!fix.alts) {
		fix.alts = [89, 87.5].map((deg) => {
			const q = geoOrthographic().rotate(p.rotate()).translate(p.translate()).scale(p.scale()).clipAngle(deg).precision(0);
			return { draw: geoPath(q), area: geoPath(q) };
		});
	}
	for (const alt of fix.alts) {
		if (tooBig(alt.area, f, m, p)) continue;
		ctx.beginPath();
		alt.draw.context(ctx)(f);
		return true;
	}
	return false;
}

/* ---------- rivers and lakes ---------- */
// Natural Earth's big lakes and major rivers (data/water-low and water-high, built by
// scripts/build-capital-atlas-water.mjs), drawn over the land by zoom level and labelled where
// there's room. A click on one names it instead of counting as the country underneath.
const WATER = { low: null, high: null };
let waterHighRequested = false;
function useWater(t) {
	const prep = (f) => {
		const c = geoCentroid(f);
		let r = 0;
		eachPoint(f.geometry, (pt) => {
			r = Math.max(r, geoDistance(c, pt));
		});
		f.c = c;
		f.r = r + 0.005;
		f.area = geoArea(f);
		return f;
	};
	return { lakes: feature(t, t.objects.lakes).features.map(prep), rivers: feature(t, t.objects.rivers).features.map(prep) };
}
// seas and oceans: just names and places to put them (data/seas.json), biggest first
let SEAS = null;
function loadSeas() {
	return fetch(DATA + 'seas.json')
		.then((r) => r.json())
		.then((list) => {
			SEAS = list.sort((a, b) => a.r - b.r);
			invalidate();
		});
}
function loadWater(name) {
	return fetch(`${DATA}water-${name}.json`)
		.then((r) => r.json())
		.then((t) => {
			WATER[name] = useWater(t);
			invalidate();
		});
}
// Natural Earth gives each lake and river the web-map zoom it shows from (zoom 0 = the world in 256 px)
const webZoom = (p) => Math.log2((p.scale() * DEG * 360) / 256);
function waterSet(p) {
	if (webZoom(p) >= 4.6) {
		if (!WATER.high && !waterHighRequested) {
			waterHighRequested = true;
			loadWater('high').catch(() => {
				waterHighRequested = false;
			});
		}
		if (WATER.high && !(moving && slowDevice)) return WATER.high;
	}
	return WATER.low;
}
// lakes show from half a zoom level early, rivers a little less; no labels on the whole-world view
const LAKE_LEAD = 0.5, RIVER_LEAD = 0.3, LABEL_MIN_ZOOM = 3;
function visibleWater(list, p, z, lead) {
	const R = viewCap(p) + 0.02, ctr = [cam.lon, cam.lat];
	return list.filter((f) => f.properties.mz <= z + lead && (R >= Math.PI || geoDistance(f.c, ctr) - f.r < R));
}
// borders get thicker as you zoom in; rivers stay thinner than them so borders read first
const borderWidth = (p) => Math.min(1.2, 0.45 + p.scale() * DEG * 0.01);
function riverWidth(rank, p) {
	return Math.max(0.45, borderWidth(p) * (rank <= 2 ? 0.75 : rank <= 4 ? 0.6 : 0.5));
}
const RIVER_CLASSES = [[0, 2], [3, 4], [5, 99]];
// near: only the water close to some countries (redrawing it over a highlighted country)
function drawWater(ctx, path, p, near) {
	const w = waterSet(p);
	if (!w) return;
	const z = webZoom(p);
	const lakes = visibleWater(w.lakes, p, z, LAKE_LEAD).filter((f) => !near || near(f));
	if (lakes.length) {
		ctx.beginPath();
		for (const f of lakes) if (!insideOut(p, f, f)) path(f);
		ctx.fillStyle = COL.lake;
		ctx.fill();
		ctx.lineWidth = 0.6;
		ctx.strokeStyle = COL.lakeEdge;
		ctx.stroke();
	}
	if (moving && slowDevice) return; // rivers come back when the map stops
	const rivers = visibleWater(w.rivers, p, z, RIVER_LEAD).filter((f) => !near || near(f));
	ctx.lineCap = 'round';
	ctx.strokeStyle = COL.river;
	for (const [lo, hi] of RIVER_CLASSES) {
		ctx.beginPath();
		let any = false;
		for (const f of rivers) {
			if (f.properties.r < lo || f.properties.r > hi) continue;
			path(f);
			any = true;
		}
		if (!any) continue;
		ctx.lineWidth = riverWidth(lo, p);
		ctx.stroke();
	}
	ctx.lineCap = 'butt';
}
// Labels go on their own canvas above the highlights, so a lit-up country never hides them.
// They're placed biggest first, skipped where they'd overlap a capital or another label,
// and left off while the map moves.
let labelFont = '';
function drawWaterLabels(p) {
	const ctx = lctx;
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	ctx.clearRect(0, 0, layout.w, layout.h);
	const w = waterSet(p), z = webZoom(p);
	if (!w || moving || spin.on || !state.names || C) return; // none on the spinning globe, turning or paused (or World Cities, where Names names the cities)
	if (!labelFont) labelFont = getComputedStyle(document.body).fontFamily;
	const f = free();
	const taken = [];
	for (const c of COUNTRIES) {
		if (!inScope(c)) continue;
		const pt = projectPoint(p, [c.lon, c.lat]);
		if (pt) taken.push([pt[0] - 9, pt[1] - 9, pt[0] + 9, pt[1] + 9]);
	}
	if (state.pins) {
		const half = PIN_SIZES[state.pinSize] / 2 + 3;
		for (const s of pinSpots(p)) taken.push([s.x - half, s.y - half, s.x + half, s.y + half]);
	}
	const fits = (b) =>
		b[0] >= f.x0 + 4 && b[2] <= f.x1 - 4 && b[1] >= f.y0 + 4 && b[3] <= f.y1 - 4 &&
		!taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.lineJoin = 'round';
	const place = (text, points, size, ocean) => {
		ctx.font = `italic ${ocean ? 600 : 500} ${size}px ${labelFont}`;
		// oceans are spaced out, except in Arabic script, whose letters join
		if ('letterSpacing' in ctx) ctx.letterSpacing = ocean && !/[\u0600-\u06ff]/.test(text) ? '2px' : '0px';
		const half = ctx.measureText(text).width / 2 + 2, h = size / 2 + 2;
		for (const ll of points) {
			const pt = projectPoint(p, ll);
			if (!pt) continue;
			const b = [pt[0] - half, pt[1] - h, pt[0] + half, pt[1] + h];
			if (!fits(b)) continue;
			taken.push(b);
			ctx.lineWidth = 3;
			ctx.strokeStyle = COL.labelHalo;
			ctx.strokeText(text, pt[0], pt[1]);
			ctx.fillStyle = ocean ? COL.oceanLabel : COL.label;
			ctx.fillText(text, pt[0], pt[1]);
			return true;
		}
		return false;
	};
	let n = 0;
	// oceans and seas first (they sit in open water): the spot nearest the middle of the view that fits
	if (SEAS) {
		const ctr = [cam.lon, cam.lat];
		for (const s of SEAS) {
			const ocean = s.k === 'ocean';
			if (ocean ? z < 1 : z < s.ml - 0.2) continue;
			const pts = s.lp.slice().sort((a, b) => geoDistance(a, ctr) - geoDistance(b, ctr));
			const name = waterName(s.n);
			if (n < 80 && place(ocean ? name.toLocaleUpperCase(locale()) : name, pts, ocean ? 13 : s.r <= 1 ? 12 : 11, ocean)) n++;
		}
		if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
	}
	if (z < LABEL_MIN_ZOOM) return; // lakes and rivers: not on the whole-world view
	const lakes = visibleWater(w.lakes, p, z, LAKE_LEAD)
		.filter((l) => l.properties.n && l.properties.ml <= z + RIVER_LEAD)
		.sort((a, b) => a.properties.r - b.properties.r || b.area - a.area);
	for (const l of lakes) if (n < 40 && place(waterName(l.properties.n), [l.properties.lp], l.properties.r <= 1 ? 12 : 11)) n++;
	// a river is several pieces: one label per name, on the first of its points that fits
	const byName = new Map();
	for (const r of visibleWater(w.rivers, p, z, RIVER_LEAD)) {
		const q = r.properties;
		if (!q.n || q.ml > z + RIVER_LEAD) continue;
		const g = byName.get(q.n) || { r: q.r, points: [] };
		g.r = Math.min(g.r, q.r);
		g.points.push(...q.lp);
		byName.set(q.n, g);
	}
	for (const [name, g] of [...byName].sort((a, b) => a[1].r - b[1].r)) if (n < 70 && place(waterName(name), g.points, 11)) n++;
}
// The lake under the pointer, if one is on screen: { text } for the message. Lakes can be clicked
// and don't count as the country around them; rivers are too thin for that, so a click or hover
// on a river goes to the country under it.
function waterAt(x, y) {
	const p = proj, w = p && waterSet(p);
	if (!w) return null;
	const ll = p.invert([x, y]);
	if (!ll || !isFinite(ll[0]) || !isFinite(ll[1])) return null;
	if (state.view === 'globe' && geoDistance(ll, [cam.lon, cam.lat]) >= Math.PI / 2) return null;
	const z = webZoom(p);
	for (const f of w.lakes) {
		const q = f.properties;
		if (q.mz <= z + LAKE_LEAD && geoDistance(f.c, ll) < f.r && geoContains(f, ll)) return { text: q.n ? t('lake_is', { name: waterName(q.n) }) : t('a_lake') };
	}
	return null;
}

/* ---------- overlay: capital dots, small-country rings, highlights ---------- */
const RING = 8;
const screen = new Map(); // id -> { x, y, tiny } for in-scope countries on screen, rebuilt each overlay draw
let hoverId = null, hoverIdx = null;
let flashes = []; // { id, kind: 'ok' | 'bad' | 'reveal', t0 }
let callout = null; // { id, title, sub }
const canHover = window.matchMedia('(hover: hover)').matches;
function projectPoint(p, ll) {
	if (state.view === 'globe' && geoDistance(ll, [cam.lon, cam.lat]) > Math.PI / 2 - 0.004) return null;
	const pt = p(ll);
	return pt && isFinite(pt[0]) ? pt : null;
}
const isTiny = (m, p) => m.small && m.area * p.scale() * p.scale() < 250;
// World Waters: too small to see or click: a lake or strait a few pixels across, a river a few pixels long (or a lake so
// narrow it can't be hit: Lake Como, the Finger Lakes; its width is its area over its length, its box's diagonal)
const lengthOf = (w) => {
	const [[x0, s], [x1, n]] = w.box;
	return (w.len ??= Math.hypot(((x1 < x0 ? x1 + 360 : x1) - x0) * Math.cos(((s + n) / 2) * DEG), n - s) * DEG || 1e-9);
};
const isTinyWater = (w, p) => (w.line ? (w.km / 6371) * p.scale() < 28 : w.area * p.scale() ** 2 < 140 || (w.area / lengthOf(w)) * p.scale() < 4);
// Rings closer than BUBBLE pixels are one bigger ring with how many it holds (there can be a couple of hundred small
// lakes and rivers on the whole world, where the countries have some twenty small ones). A click on it zooms in to them.
const BUBBLE = 40;
/** @type {{ key: string, x: number, y: number, r: number, ids: string[] }[]} */
let bubbles = [];
let hoverBubble = null;
function targetId() {
	if (state.mode === 'study') return studySelected() ? study.items[study.index].id : null;
	if (!session || !session.current || review) return null;
	if (session.phase === 'reveal' || (state.format === 'type' && S.lightTyped)) return session.current.id;
	return null;
}
function fillCountry(ctx, path, id, fill, alpha, stroke) {
	const c = BY_ID.get(id);
	if (!c) return;
	const s = screen.get(id);
	ctx.globalAlpha = alpha;
	ctx.fillStyle = fill;
	if (s && s.tiny) {
		ctx.beginPath();
		ctx.arc(s.x, s.y, RING, 0, TAU);
		ctx.fill();
	} else if (traceShape(ctx, proj, path, (moving && drawnFeats ? drawnFeats : bestFeats())[c.fi], META[c.fi])) {
		ctx.fill();
		if (stroke) {
			ctx.globalAlpha = 1;
			ctx.lineWidth = 1.6;
			ctx.strokeStyle = stroke;
			ctx.stroke();
		}
	}
	ctx.globalAlpha = 1;
}
function drawFx(now) {
	const ctx = fctx, p = proj, path = geoPath(p, ctx);
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	ctx.clearRect(0, 0, layout.w, layout.h);
	if (W) return drawWatersFx(ctx, p, path, now);
	if (C) return drawCitiesFx(ctx, p, now);
	let busy = false;
	// where each in-scope capital is on screen, and which countries are too small to click
	screen.clear();
	if (spin.on) {
		pinRects = [];
		return drawSpinFx(ctx, p, now);
	}
	for (const c of COUNTRIES) {
		if (!inScope(c) || c.fi == null) continue;
		const pt = projectPoint(p, [c.lon, c.lat]);
		if (pt) screen.set(c.id, { x: pt[0], y: pt[1], tiny: isTiny(META[c.fi], p) });
	}
	// hover
	if (hoverIdx != null && canHover && !moving) {
		const s = hoverId && screen.get(hoverId);
		let drawn = true;
		if (s && s.tiny) {
			ctx.beginPath();
			ctx.arc(s.x, s.y, RING, 0, TAU);
		} else drawn = traceShape(ctx, p, path, bestFeats()[hoverIdx], META[hoverIdx]);
		ctx.fillStyle = COL.hover;
		if (drawn) ctx.fill();
	}
	// answer flashes fade out
	flashes = flashes.filter((fl) => now - fl.t0 < 900);
	for (const fl of flashes) {
		busy = true;
		const a = 1 - (now - fl.t0) / 900;
		fillCountry(ctx, path, fl.id, fl.kind === 'reveal' ? COL.target : COL[fl.kind], 0.85 * a);
	}
	// the country being studied or asked about
	const tid = targetId();
	if (tid) {
		const pulse = session && (session.phase === 'reveal' || (state.format === 'type' && S.lightTyped)) && state.mode !== 'study';
		const a = pulse ? 0.55 + 0.3 * Math.sin(now / 260) : 0.78;
		if (pulse) busy = true;
		ctx.shadowColor = 'rgba(111, 208, 232, 0.8)';
		ctx.shadowBlur = 14;
		fillCountry(ctx, path, tid, COL.target, a, '#bff0fb');
		ctx.shadowBlur = 0;
	}
	// lakes and rivers back on top of any lit-up country (the water isn't part of it)
	const lit = [];
	const light = (id) => {
		const c = id && BY_ID.get(id);
		if (c && c.fi != null) lit.push(META[c.fi]);
	};
	if (hoverIdx != null && canHover && !moving) lit.push(META[hoverIdx]);
	for (const fl of flashes) light(fl.id);
	light(tid);
	if (lit.length) drawWater(ctx, path, p, (f) => lit.some((m) => geoDistance(m.c, f.c) < m.r + f.r));
	// rings around countries too small to see, then every capital (World Capitals only)
	for (const [id, s] of screen) {
		if (!s.tiny) continue;
		ctx.beginPath();
		ctx.arc(s.x, s.y, RING, 0, TAU);
		ctx.fillStyle = 'rgba(236, 222, 194, 0.16)';
		ctx.fill();
		ctx.lineWidth = 1.3;
		ctx.strokeStyle = statusRingColor(id);
		ctx.stroke();
	}
	const r = Math.min(3.6, 2.2 + p.scale() * DEG * 0.004);
	for (const [, s] of S.dots ? screen : []) {
		ctx.beginPath();
		ctx.arc(s.x, s.y, r, 0, TAU);
		ctx.fillStyle = COL.dot;
		ctx.fill();
		ctx.lineWidth = 1.2;
		ctx.strokeStyle = COL.ring;
		ctx.stroke();
	}
	if (state.pins) drawPins(ctx, p, tid);
	else pinRects = [];
	placeCallout(p);
	return busy;
}
function statusRingColor(id) {
	const st = statusOf(id);
	return st === 'ok' ? COL.ok : st === 'bad' ? COL.bad : st === 'close' ? COL.close : COL.ring;
}
function flash(id, kind) {
	// Hard clicking: a click still flashes green or red and fades back, but a missed country's
	// location stays hidden, and nothing stays coloured until the end
	if (quiet() && !review && kind === 'reveal') return;
	flashes.push({ id, kind, t0: performance.now() });
	invalidate(false);
}

/* ---------- name callout pinned to a capital ---------- */
// World Flags: a country's flag, as a picture
function flagImg(id) {
	const img = document.createElement('img');
	img.className = 'flag';
	img.src = flagUrl(id);
	img.alt = '';
	img.decoding = 'async';
	return img;
}
const calloutFor = (c) => {
	const k = S.callout(c);
	setCallout(c.id, k.title, k.sub, k.flag);
};
function setCallout(id, title, sub, flag) {
	callout = id ? { id, title, sub } : null;
	const el = $('callout');
	if (!callout) {
		el.hidden = true;
		$('leader').style.display = 'none';
		return;
	}
	el.replaceChildren(document.createTextNode(title));
	if (flag) el.prepend(flagImg(flag));
	if (sub) {
		const s = document.createElement('small');
		s.textContent = sub;
		el.append(s);
	}
	invalidate(false);
}
function placeCallout(p) {
	const el = $('callout'), line = $('leaderLine');
	if (!callout) return;
	const c = itemById(callout.id);
	const pt = c && projectPoint(p, pointOf(c));
	if (!pt) {
		el.hidden = true;
		$('leader').style.display = 'none';
		return;
	}
	el.hidden = false;
	$('leader').style.display = '';
	const f = free(), bw = el.offsetWidth, bh = el.offsetHeight;
	let x = pt[0] + 22, y = pt[1] - bh - 18;
	if (x + bw > f.x1 - 6) x = pt[0] - 22 - bw;
	if (y < f.y0 + 4) y = pt[1] + 18;
	// Images mode: keep the label off the country's own picture (the first corner that fits and is clear)
	const pinPt = !W && !C && state.pins && c.fi != null && projectPoint(p, iconLL(c));
	if (pinPt) {
		const h = PIN_SIZES[state.pinSize] / 2 + 6;
		const clear = ([cx, cy]) => cx > pinPt[0] + h || cx + bw < pinPt[0] - h || cy > pinPt[1] + h || cy + bh < pinPt[1] - h;
		const fits = ([cx, cy]) => cx >= f.x0 + 4 && cx + bw <= f.x1 - 6 && cy >= f.y0 + 4 && cy + bh <= f.y1 - 4;
		const spots = /** @type {[number, number][]} */ ([[pt[0] + 22, pt[1] - bh - 18], [pt[0] - 22 - bw, pt[1] - bh - 18], [pt[0] + 22, pt[1] + 18], [pt[0] - 22 - bw, pt[1] + 18]]);
		const pick = spots.find((s) => fits(s) && clear(s));
		if (pick) [x, y] = pick;
	}
	el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
	const ex = x > pt[0] ? x : x + bw, ey = y > pt[1] ? y : y + bh;
	line.setAttribute('x1', pt[0]);
	line.setAttribute('y1', pt[1]);
	line.setAttribute('x2', ex);
	line.setAttribute('y2', ey);
}

/* ---------------- picking ---------------- */
// What's under the pointer: { id, i } for a country (i: its shape), { water } for a lake (named, not a country), or
// null. World Waters: { id } for a water, { land } for land, { bubble } for a ring of several small waters (pickWater).
// tol: how near a river counts in World Waters, in pixels (more for a finger than a mouse)
function pickAt(x, y, tol = 9) {
	if (W) return pickWater(x, y, tol);
	if (C) return pickCity(x, y, tol);
	let best = null, bd = Infinity;
	// 0. Images mode: a picture belongs to its country, even where it hangs over a neighbour (the top one wins)
	for (let k = pinRects.length - 1; k >= 0; k--) {
		const r = pinRects[k];
		if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return { id: r.id, i: BY_ID.get(r.id).fi };
	}
	// 1. right on a capital dot: that capital's country (Jerusalem sits on the West Bank border, Rome next to the Vatican)
	for (const [id, s] of screen) {
		const d = Math.hypot(s.x - x, s.y - y);
		if (d <= 5 && d < bd) {
			bd = d;
			best = id;
		}
	}
	if (best) return { id: best, i: BY_ID.get(best).fi };
	// 2. a ring around a small country
	for (const [id, s] of screen) {
		if (!s.tiny) continue;
		const d = Math.hypot(s.x - x, s.y - y);
		if (d <= RING + 4 && d < bd) {
			bd = d;
			best = id;
		}
	}
	if (best) return { id: best, i: BY_ID.get(best).fi };
	// 3. a lake: it gets named, and doesn't count as the country around it
	const water = waterAt(x, y);
	if (water) return { water };
	// 4. the land under the pointer
	const ll = proj.invert([x, y]);
	if (ll && isFinite(ll[0]) && isFinite(ll[1]) && (state.view === 'map' || geoDistance(ll, [cam.lon, cam.lat]) < Math.PI / 2)) {
		const feats = bestFeats();
		for (const m of META) if (inBox(m.box, ll) && geoContains(feats[m.i], ll)) return { id: m.id, i: m.i };
	}
	// 5. close to a capital dot (islands too small to hit, but not small enough for a ring)
	for (const [id, s] of screen) {
		const d = Math.hypot(s.x - x, s.y - y);
		if (d <= 10 && d < bd) {
			bd = d;
			best = id;
		}
	}
	return best ? { id: best, i: BY_ID.get(best).fi } : null;
}

// World Waters: the rivers on screen, as lines of points, for a click near one (worked out once per view)
let riverCacheFor = null, riverCacheLevel = null;
const riverCache = new Map();
function riverOnScreen(w) {
	if (riverCacheFor !== proj || riverCacheLevel !== waterLevel) {
		riverCache.clear();
		riverCacheFor = proj;
		riverCacheLevel = waterLevel;
	}
	let lines = riverCache.get(w.id);
	if (lines) return lines;
	lines = [];
	for (const part of shapeOf(w).geometry.coordinates) {
		let cur = [];
		for (const ll of part) {
			const pt = projectPoint(proj, ll);
			if (pt) cur.push(pt);
			else {
				if (cur.length > 1) lines.push(cur);
				cur = [];
			}
		}
		if (cur.length > 1) lines.push(cur);
	}
	riverCache.set(w.id, lines);
	return lines;
}
function segDist(x, y, [ax, ay], [bx, by]) {
	const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
	const k = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
	return Math.hypot(x - ax - k * dx, y - ay - k * dy);
}
function pickWater(x, y, tol) {
	let best = null, bd = Infinity;
	// 1. a ring around a small water, or a bubble of them
	let bubble = null;
	for (const [id, s] of screen) {
		if (!s.tiny || s.in) continue;
		const d = Math.hypot(s.x - x, s.y - y);
		if (d <= RING + 4 && d < bd) {
			bd = d;
			best = id;
		}
	}
	for (const b of bubbles) {
		const d = Math.hypot(b.x - x, b.y - y);
		if (d <= b.r + 4 && d < bd) {
			bd = d;
			bubble = b;
		}
	}
	if (bubble) return { bubble };
	if (best) return { id: best };
	const ll = proj.invert([x, y]);
	const onMap = ll && isFinite(ll[0]) && isFinite(ll[1]) && !(state.view === 'globe' && geoDistance(ll, [cam.lon, cam.lat]) >= Math.PI / 2);
	const containing = (list) => {
		let hit = null;
		for (const w of list) if ((!hit || w.area < hit.area) && inBox(w.box, ll) && geoContains(shapeOf(w), ll)) hit = w;
		return hit;
	};
	// a click inside a lake is the lake, not a river running through it (Lake Nasser, the Nile), unless only the river
	// is in the selection
	const lake = onMap ? containing(LAYERS.lakes) : null;
	// 2. near a river (the ones in the selection first: they're drawn thicker)
	for (const pass of [true, false]) {
		if (lake && (inScope(lake) || !pass)) break;
		for (const w of LAYERS.rivers) {
			if (inScope(w) !== pass || !onScreen(w, proj)) continue;
			for (const line of riverOnScreen(w))
				for (let i = 1; i < line.length; i++) {
					const d = segDist(x, y, line[i - 1], line[i]);
					if (d < bd) {
						bd = d;
						best = w.id;
					}
				}
		}
		if (best && bd <= tol) return { id: best };
		best = null;
		bd = Infinity;
	}
	if (!onMap) return null;
	// 3. a lake (it sits on the land)
	if (lake) return { id: lake.id };
	// 4. the land (the middle level of detail is plenty to tell land from water, and quick enough for hovering)
	const feats = LOD.mid || LOD.low || LOD.xlow;
	for (const m of META) if (inBox(m.box, ll) && geoContains(feats[m.i], ll)) return { land: m };
	// 5. the sea: the smallest marine area there (a gulf before the sea around it)
	const sea = containing(LAYERS.marine);
	return sea ? { id: sea.id } : null;
}
// World Cities: { bubble } for a bubble of cities, { id } for a city's ring (a finger gets a little more room than a
// mouse), { land } for the land away from every ring
function pickCity(x, y, tol) {
	let best = null, bubble = null, bd = Infinity;
	const reach = RING + Math.max(4, tol - 5);
	for (const b of bubbles) {
		const d = Math.hypot(b.x - x, b.y - y);
		if (d <= b.r + 4 && d < bd) {
			bd = d;
			bubble = b;
		}
	}
	for (const [id, s] of screen) {
		if (s.in) continue;
		const d = Math.hypot(s.x - x, s.y - y);
		if (d <= reach && d < bd) {
			bd = d;
			best = id;
			bubble = null;
		}
	}
	if (bubble) return { bubble };
	if (best) return { id: best };
	const ll = proj.invert([x, y]);
	if (!ll || !isFinite(ll[0]) || !isFinite(ll[1]) || (state.view === 'globe' && geoDistance(ll, [cam.lon, cam.lat]) >= Math.PI / 2)) return null;
	const feats = LOD.mid || LOD.low || LOD.xlow;
	for (const m of META) if (inBox(m.box, ll) && geoContains(feats[m.i], ll)) return { land: m };
	return null;
}
// World Waters: a click on land names it (World Cities: a click away from every city's ring)
function toastLand(m) {
	const c = m.country;
	const name = c ? nameOf(c) : m.name ? placeName(m.name) : null;
	const k = C ? 'cities' : 'waters';
	toast(name ? t(k + '.land_is', { name }) : t(k + '.land'));
}

/* ---------------- pointer and wheel ---------------- */
const pointers = new Map();
let drag = null;
function localXY(e) {
	const r = mapCv.getBoundingClientRect();
	return [e.clientX - r.left, e.clientY - r.top];
}
mapCv.addEventListener('pointerdown', (e) => {
	closeHelp();
	mapCv.setPointerCapture(e.pointerId);
	const [x, y] = localXY(e);
	pointers.set(e.pointerId, { x, y });
	if (pointers.size === 1) drag = { x0: x, y0: y, x, y, moved: false };
	else drag && (drag.moved = true);
	cancelFly();
});
mapCv.addEventListener('pointermove', (e) => {
	const [x, y] = localXY(e);
	const prev = pointers.get(e.pointerId);
	if (!prev) {
		hoverAt(x, y);
		return;
	}
	if (pointers.size >= 2) {
		// pinch: zoom around the midpoint and pan with it
		const pts = [...pointers.values()];
		const other = pts.find((q) => q !== prev);
		const d0 = Math.hypot(prev.x - other.x, prev.y - other.y), d1 = Math.hypot(x - other.x, y - other.y);
		prev.x = x;
		prev.y = y;
		if (d0 > 0 && d1 > 0) zoomAround((x + other.x) / 2, (y + other.y) / 2, d1 / d0);
		return;
	}
	const dx = x - prev.x, dy = y - prev.y;
	prev.x = x;
	prev.y = y;
	if (!drag) return;
	if (!drag.moved && Math.hypot(x - drag.x0, y - drag.y0) < 5) return;
	drag.moved = true;
	$('stage').classList.add('dragging');
	panBy(dx, dy, x, y);
});
function panBy(dx, dy, x, y) {
	const s = proj.scale();
	if (state.view === 'globe') {
		cam.lon -= dx / (s * DEG);
		cam.lat += dy / (s * DEG);
	} else {
		const a = proj.invert([x - dx, y - dy]), b = proj.invert([x, y]);
		if (a && b && isFinite(a[0]) && isFinite(b[0])) {
			cam.lon += a[0] - b[0];
			cam.lat += a[1] - b[1];
		}
	}
	constrain();
	updateProj();
	state.zoomArea = null;
	renderZoom();
	interacting();
	settle();
	invalidate();
}
function endPointer(e) {
	const [x, y] = localXY(e);
	const wasDrag = drag && drag.moved;
	pointers.delete(e.pointerId);
	if (pointers.size === 0) {
		$('stage').classList.remove('dragging');
		if (drag && !wasDrag && e.type === 'pointerup' && !spin.on) {
			// (the spinning globe is only for looking at)
			const hit = pickAt(x, y, e.pointerType === 'mouse' ? 9 : 18);
			if (hit && hit.bubble) openBubble(hit.bubble); // World Waters: a ring of several zooms in to them, whatever the mode
			else onMapClick(hit);
		}
		drag = null;
	}
}
mapCv.addEventListener('pointerup', endPointer);
mapCv.addEventListener('pointercancel', endPointer);
mapCv.addEventListener('pointerleave', () => {
	if (!pointers.size) setHover(null);
});
mapCv.addEventListener(
	'wheel',
	(e) => {
		e.preventDefault();
		const [x, y] = localXY(e);
		const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
		zoomAround(x, y, Math.exp(-dy * 0.0016));
	},
	{ passive: false },
);
let hoverRaf = 0;
function hoverAt(x, y) {
	if (!canHover || !proj || spin.on) return;
	cancelAnimationFrame(hoverRaf);
	hoverRaf = requestAnimationFrame(() => {
		const hit = pickAt(x, y);
		setHover(hit);
	});
}
function setHover(hit) {
	if (W || C) {
		const id = hit && hit.id ? hit.id : null, bubble = hit && hit.bubble ? hit.bubble.key : null;
		if (id === hoverId && bubble === hoverBubble) return;
		hoverId = id;
		hoverBubble = bubble;
		$('stage').classList.toggle('hovering', !!(id || bubble));
		invalidate(false);
		return;
	}
	const idx = hit && hit.i != null ? hit.i : null;
	if (idx === hoverIdx) return;
	hoverIdx = idx;
	hoverId = hit ? hit.id : null;
	$('stage').classList.toggle('hovering', idx != null);
	invalidate(false);
}

/* ---------------- study mode ---------------- */
let study = null;
function startStudy(selectId) {
	const items = shuffle(scopeCountries()); // a new order each visit (and each Restart), so the arrows aren't the same walk every time
	const at = items.findIndex((c) => c.id === selectId);
	study = { items, index: Math.max(0, at), cleared: false };
	showStudyItem(false);
}
function showStudyItem(move) {
	if (!study || !study.items.length) {
		setCallout(null);
		renderPrompt();
		return;
	}
	study.cleared = false;
	const c = study.items[study.index];
	calloutFor(c);
	if (move) showCountry(c, false);
	renderPrompt();
	invalidate(false);
}
function studyStep(d) {
	if (state.mode !== 'study' || !study || !study.items.length) return;
	// after Esc, → brings back the country you were on (and ← goes to the one before it)
	if (study.cleared && d > 0) d = 0;
	study.index = (study.index + d + study.items.length) % study.items.length;
	showStudyItem(true);
}
// Esc in Study (as in the 3D atlases): nothing is selected, the prompt shows the region, and the
// arrows pick up where you were
function clearStudySelection() {
	study.cleared = true;
	setCallout(null);
	renderPrompt();
	invalidate(false);
}
const studySelected = () => state.mode === 'study' && !!study && study.items.length > 0 && !study.cleared;
function studyPick(hit) {
	if (!hit) return;
	if (hit.land) return toastLand(hit.land);
	if (!hit.id) return toastPlace(hit.i);
	const c = itemById(hit.id);
	const at = study ? study.items.findIndex((x) => x.id === c.id) : -1;
	if (at < 0) {
		toast(S.outside(c, regionLabel()));
		return;
	}
	study.index = at;
	showStudyItem(false);
}
function toastPlace(i) {
	const m = META[i];
	const name = placeName(m.name), of = m.of && m.of !== m.name ? placeName(m.of) : null;
	toast(t('not_country', { name: of ? t('place_of', { name, of }) : name }));
}
// Bring a country into view if it isn't comfortably visible (always, for typed questions)
function showCountry(c, forTyping) {
	if (W) return showWater(c, forTyping);
	if (C) return showCity(c, forTyping);
	const m = META[c.fi], f = free();
	const pt = projectPoint(proj, [c.lon, c.lat]);
	const area = m.area * proj.scale() ** 2;
	const inside = pt && pt[0] > f.x0 + 40 && pt[0] < f.x1 - 40 && pt[1] > f.y0 + 40 && pt[1] < f.y1 - 40;
	if (inside && (!forTyping || (area > 500 && area < f.fw * f.fh * 0.6))) return;
	state.zoomArea = null;
	renderZoom();
	flyTo(camForCountry(c));
}

// World Waters: the same for a water (a river by its length, an area by its size)
function showWater(w, forTyping) {
	const f = free();
	const pt = projectPoint(proj, w.lp);
	const size = w.line ? (w.km / 6371) * proj.scale() : Math.sqrt(w.area) * proj.scale();
	const facing = state.view === 'map' || geoDistance(w.lp, [cam.lon, cam.lat]) < 1.05;
	const inside = facing && pt && pt[0] > f.x0 + 40 && pt[0] < f.x1 - 40 && pt[1] > f.y0 + 40 && pt[1] < f.y1 - 40;
	if (inside && (!forTyping || (size > (w.line ? 90 : 30) && size < Math.max(f.fw, f.fh) * 1.4))) return;
	state.zoomArea = null;
	renderZoom();
	flyTo(camForWater(w));
}

// World Cities: the same for a city; a typed question is asked close enough to tell it from its neighbours (a country or
// so across the view), not so close that where it is in the world is lost
function showCity(c, forTyping) {
	const f = free(), pt = projectPoint(proj, [c.lon, c.lat]), ppd = proj.scale() * DEG;
	const inside = pt && pt[0] > f.x0 + 40 && pt[0] < f.x1 - 40 && pt[1] > f.y0 + 40 && pt[1] < f.y1 - 40;
	if (inside && (!forTyping || (ppd >= 12 && ppd <= 160))) return;
	state.zoomArea = null;
	renderZoom();
	flyTo(camForCity(c));
}

/* ---------------- image mode ---------------- */
// Study with picture hooks: pick a country, paste an image (from Google Images, say) and it's pinned
// to the middle of that country as a small square icon, the same size for every country. Turn it on
// with I or #images; the Mode bar shows "Images" while it's on. Pictures are cropped to a square,
// shrunk, and saved in this browser only (IndexedDB: too big for localStorage). Nothing is uploaded.
const PIN_SIZES = [28, 36, 44, 56, 72]; // icon sizes on screen, in CSS pixels
const PIN_PX = 160; // saved pictures: a square this many pixels a side (sharp up to the biggest icon on a 2x screen)
const PIN_BG = '#ffffff'; // behind see-through parts of a picture (a PNG cut-out sits on white, like on most image sites)
const PINS = new Map(); // country id -> { img, tile } (tile: the icon pre-drawn at the current size)
const PASTE_KEY = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '') ? '⌘V' : 'Ctrl+V';
let pinRects = []; // where each icon was drawn last, for clicks: { id, x0, y0, x1, y1 }, top one last

const pinDb = (() => {
	let opening = null;
	const open = () =>
		opening ||
		(opening = new Promise((resolve, reject) => {
			if (!window.indexedDB) return reject(new Error('no IndexedDB'));
			const rq = indexedDB.open('ss1.' + S.tool, 1);
			rq.onupgradeneeded = () => rq.result.createObjectStore('images');
			rq.onsuccess = () => resolve(rq.result);
			rq.onerror = () => reject(rq.error);
		}).catch((err) => {
			opening = null;
			throw err;
		}));
	const run = (mode, fn) =>
		open().then(
			(db) =>
				new Promise((resolve, reject) => {
					const tx = db.transaction('images', mode);
					const out = fn(tx.objectStore('images'));
					tx.oncomplete = () => resolve(out);
					tx.onerror = tx.onabort = () => reject(tx.error);
				}),
		);
	return {
		all: () =>
			run('readonly', (st) => {
				const rows = [];
				st.openCursor().onsuccess = (e) => {
					const cur = e.target.result;
					if (!cur) return;
					rows.push([cur.key, cur.value]);
					cur.continue();
				};
				return rows;
			}),
		put: (id, blob) => run('readwrite', (st) => st.put(blob, id)),
		del: (id) => run('readwrite', (st) => st.delete(id)),
	};
})();

function blobImage(blob) {
	return new Promise((resolve, reject) => {
		const url = URL.createObjectURL(blob);
		const img = new Image();
		img.onload = () => {
			URL.revokeObjectURL(url);
			resolve(img);
		};
		img.onerror = () => {
			URL.revokeObjectURL(url);
			reject(new Error('not an image'));
		};
		img.src = url;
	});
}
// An image from a web address (dragged in, or an <img> in pasted HTML). Most sites don't allow
// reading their pictures from another site, so this often fails; copying the image itself works.
function urlImage(url) {
	return new Promise((resolve, reject) => {
		const img = new Image();
		if (!/^data:/i.test(url)) img.crossOrigin = 'anonymous';
		img.referrerPolicy = 'no-referrer';
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error('not an image'));
		img.src = url;
	});
}
// The middle square of a picture, shrunk to PIN_PX and saved as WebP (JPEG where WebP can't be written)
function squareBlob(img) {
	const w = img.naturalWidth || img.width || 300, h = img.naturalHeight || img.height || 300;
	const side = Math.min(w, h);
	// halve in steps on the way down, so big photos stay smooth instead of grainy
	let cv = document.createElement('canvas'), size = side;
	while (size / 2 >= PIN_PX * 1.5) size = Math.round(size / 2);
	cv.width = cv.height = Math.max(PIN_PX, size);
	let ctx = cv.getContext('2d');
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, cv.width, cv.height);
	while (cv.width / 2 >= PIN_PX) {
		const half = document.createElement('canvas');
		half.width = half.height = Math.round(cv.width / 2);
		const hc = half.getContext('2d');
		hc.imageSmoothingQuality = 'high';
		hc.drawImage(cv, 0, 0, half.width, half.height);
		cv = half;
	}
	const out = document.createElement('canvas');
	out.width = out.height = PIN_PX;
	ctx = out.getContext('2d');
	ctx.fillStyle = PIN_BG;
	ctx.fillRect(0, 0, PIN_PX, PIN_PX);
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(cv, 0, 0, PIN_PX, PIN_PX);
	const encode = (type, q) => new Promise((resolve) => out.toBlob(resolve, type, q));
	return encode('image/webp', 0.86).then((b) => (b && b.type === 'image/webp' ? b : encode('image/jpeg', 0.88)));
}
// The picture in a paste or a drop: an image file first, then an <img> in copied HTML, then a link
function imageFromTransfer(dt) {
	if (!dt) return null;
	let file = [...(dt.files || [])].find((f) => /^image\//.test(f.type));
	if (!file) for (const it of dt.items || []) if (!file && it.kind === 'file' && /^image\//.test(it.type)) file = it.getAsFile();
	if (file) return blobImage(file);
	const html = dt.getData('text/html') || '';
	const m = html.match(/<img[^>]+src\s*=\s*["']([^"']+)["']/i);
	const link = (s) => String(s || '').split(/\r?\n/).map((l) => l.trim()).find((l) => /^(https?:|data:image\/)/i.test(l));
	const url = (m && m[1].replace(/&amp;/g, '&')) || link(dt.getData('text/uri-list')) || link(dt.getData('text/plain'));
	return url ? urlImage(url) : null;
}

let pinsLoading = null;
function loadPins() {
	if (!pinsLoading) {
		pinsLoading = pinDb
			.all()
			.then(async (rows) => {
				for (const [id, blob] of rows) {
					if (!BY_ID.has(id) || PINS.has(id)) continue;
					try {
						PINS.set(id, { img: await blobImage(blob), tile: null });
					} catch (e) {
						/* an unreadable picture: leave it out */
					}
				}
			})
			.catch(() => {})
			.then(() => {
				renderPrompt();
				invalidate();
			});
	}
	return pinsLoading;
}
const selectedPinId = () => (state.pins && studySelected() ? study.items[study.index].id : null);
// Pin a picture (a promise of a loaded <img>) to a country: the one selected when the paste or drop happened
async function pinPicture(source, id = selectedPinId()) {
	const c = id && BY_ID.get(id);
	if (!c || !source) {
		if (source) source.catch(() => {});
		toast(c ? 'That wasn’t an image.' : 'Pick a country first.', 'bad');
		return;
	}
	let blob, img;
	try {
		blob = await squareBlob(await source);
		img = await blobImage(blob);
	} catch (err) {
		toast('Couldn’t use that image. On Google Images, right-click the picture, choose Copy image, then paste.', 'bad');
		return;
	}
	const replaced = PINS.has(c.id);
	PINS.set(c.id, { img, tile: null });
	toast(replaced ? `New image for ${nameOf(c)}.` : `Image pinned to ${nameOf(c)}.`, 'ok');
	pinDb.put(c.id, blob).catch(() => toast('This browser won’t save images (a private window?), so it’ll be gone after a reload.', 'bad'));
	renderPrompt();
	invalidate();
}
function removePin(id = selectedPinId()) {
	if (!id || !PINS.has(id)) return;
	PINS.delete(id);
	pinDb.del(id).catch(() => {});
	toast(`Image removed from ${nameOf(BY_ID.get(id))}.`);
	renderPrompt();
	invalidate();
}
async function pasteFromButton() {
	const id = selectedPinId();
	if (!id) return toast('Pick a country first.', 'bad');
	if (!navigator.clipboard || !navigator.clipboard.read) return toast(`Copy an image, then press ${PASTE_KEY} here.`);
	let items;
	try {
		items = await navigator.clipboard.read();
	} catch (err) {
		return toast(`The browser didn’t let this page read the clipboard. Press ${PASTE_KEY} instead.`, 'bad');
	}
	for (const it of items) {
		const type = it.types.find((t) => /^image\//.test(t));
		if (type) return pinPicture(it.getType(type).then(blobImage), id);
	}
	for (const it of items) {
		if (!it.types.includes('text/html')) continue;
		const m = (await (await it.getType('text/html')).text()).match(/<img[^>]+src\s*=\s*["']([^"']+)["']/i);
		if (m) return pinPicture(urlImage(m[1].replace(/&amp;/g, '&')), id);
	}
	toast('There’s no image on the clipboard. Right-click a picture and choose Copy image first.', 'bad');
}
function setPins(on) {
	if (W || C) return; // Images mode is about countries
	if (on === state.pins) return;
	const go = () => {
		state.pins = on;
		store.set('imageMode', on);
		if (on) {
			loadPins();
			if (state.mode !== 'study') setMode('study');
			else renderAll();
			toast(narrow() ? 'Images: tap a country, then paste or upload a picture for it.' : `Images: pick a country, then paste a picture onto it (${PASTE_KEY}). Press I to leave.`);
		} else {
			renderAll();
			toast('Images off.');
		}
	};
	if (on) guardTest('Switching to Images', go);
	else go();
}
function setPinSize(d) {
	const n = Math.min(PIN_SIZES.length - 1, Math.max(0, state.pinSize + d));
	if (n === state.pinSize) return;
	state.pinSize = n;
	store.set('imageSize', n);
	renderPinBar();
	invalidate();
}
// The buttons under the prompt card (not in the clean recording view: Ctrl+V still works there)
function renderPinBar() {
	const id = selectedPinId();
	$('pinBar').hidden = !id || state.clean;
	$('pinRemove').hidden = !(id && PINS.has(id));
	$('pinSmaller').disabled = state.pinSize === 0;
	$('pinBigger').disabled = state.pinSize === PIN_SIZES.length - 1;
}
$('pinPaste').addEventListener('click', pasteFromButton);
$('pinUpload').addEventListener('click', () => $('pinFile').click());
$('pinFile').addEventListener('change', () => {
	const f = $('pinFile').files[0];
	$('pinFile').value = '';
	if (f) pinPicture(blobImage(f));
});
$('pinRemove').addEventListener('click', () => removePin());
$('pinSmaller').addEventListener('click', () => setPinSize(-1));
$('pinBigger').addEventListener('click', () => setPinSize(1));
document.addEventListener('paste', (e) => {
	if (!state.pins || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable || pendingConfirm) return;
	const source = imageFromTransfer(e.clipboardData);
	e.preventDefault();
	if (!source) return toast('There’s no image on the clipboard. Right-click a picture and choose Copy image first.', 'bad');
	pinPicture(source);
});
// Drag a picture onto a country (from your computer, or from another page where the site allows it)
window.addEventListener('dragover', (e) => {
	if (!state.pins) return;
	e.preventDefault();
	e.dataTransfer.dropEffect = 'copy';
	const [x, y] = localXY(e);
	hoverAt(x, y);
});
window.addEventListener('drop', (e) => {
	if (!state.pins) return;
	e.preventDefault();
	const [x, y] = localXY(e);
	const hit = proj && pickAt(x, y);
	let id = selectedPinId();
	if (hit && hit.id && study) {
		const at = study.items.findIndex((c) => c.id === hit.id);
		if (at < 0) return toast(`${nameOf(BY_ID.get(hit.id))} is outside ${regionLabel()}.`, 'bad');
		study.index = at;
		showStudyItem(false);
		id = hit.id;
	}
	pinPicture(imageFromTransfer(e.dataTransfer), id);
});

// Where a country's picture goes: the middle of its biggest piece of land (the point farthest from
// any coast or border, so it lands inside even for curved countries like Croatia), or the capital for
// countries too small to see, where their ring is.
const PIN_AT = new Map(); // id -> { feats, ll }
function iconLL(c) {
	const m = META[c.fi];
	if (m.small) return [c.lon, c.lat];
	const feats = LOD.mid || LOD.low || LOD.xlow; // detailed enough, and quick to search
	const known = PIN_AT.get(c.id);
	if (known && known.feats === feats) return known.ll;
	const ll = landMiddle(feats[c.fi].geometry) || [c.lon, c.lat];
	PIN_AT.set(c.id, { feats, ll });
	return ll;
}
function landMiddle(g) {
	const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
	let best = null;
	for (const poly of polys) {
		// flatten around the piece's own latitude, unwrapping pieces that cross the date line
		const lons = poly[0].map((q) => q[0]);
		const wrap = Math.max(...lons) - Math.min(...lons) > 180;
		const lats = poly[0].map((q) => q[1]);
		const k = Math.cos(((Math.min(...lats) + Math.max(...lats)) / 2) * DEG);
		const rings = poly.map((r) => r.map(([lon, lat]) => [(wrap && lon < 0 ? lon + 360 : lon) * k, lat]));
		let a = 0;
		const o = rings[0];
		for (let i = 0, j = o.length - 1; i < o.length; j = i++) a += (o[j][0] - o[i][0]) * (o[j][1] + o[i][1]);
		a = Math.abs(a) / 2;
		if (!best || a > best.a) best = { a, rings, k };
	}
	if (!best || !best.a) return null;
	const [x, y] = farthestInside(best.rings);
	let lon = x / best.k;
	if (lon > 180) lon -= 360;
	return [lon, y];
}
// The "pole of inaccessibility" (Mapbox's polylabel method): split the shape's box into squares,
// keep splitting the ones that could still hold a point farther from the edge than the best so far
function farthestInside(rings) {
	let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
	for (const [x, y] of rings[0]) {
		x0 = Math.min(x0, x);
		y0 = Math.min(y0, y);
		x1 = Math.max(x1, x);
		y1 = Math.max(y1, y);
	}
	const w = x1 - x0, h = y1 - y0, cell = Math.min(w, h);
	if (!cell) return [x0, y0];
	const precision = Math.max(w, h) / 250;
	// distance to the nearest edge, negative outside the shape
	const edgeDist = (px, py) => {
		let inside = false, d2 = Infinity;
		for (const r of rings) {
			for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
				const [ax, ay] = r[i], [bx, by] = r[j];
				if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
				let dx = bx - ax, dy = by - ay, t = 0;
				if (dx || dy) t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
				dx = ax + t * dx - px;
				dy = ay + t * dy - py;
				d2 = Math.min(d2, dx * dx + dy * dy);
			}
		}
		return (inside ? 1 : -1) * Math.sqrt(d2);
	};
	const mk = (x, y, half) => {
		const d = edgeDist(x, y);
		return { x, y, half, d, max: d + half * Math.SQRT2 };
	};
	// a small max-heap on `max`
	const heap = [];
	const push = (c) => {
		heap.push(c);
		for (let i = heap.length - 1; i > 0; ) {
			const p = (i - 1) >> 1;
			if (heap[p].max >= heap[i].max) break;
			[heap[p], heap[i]] = [heap[i], heap[p]];
			i = p;
		}
	};
	const pop = () => {
		const top = heap[0], last = heap.pop();
		if (heap.length) {
			heap[0] = last;
			for (let i = 0; ; ) {
				const l = 2 * i + 1, r = l + 1;
				let m = i;
				if (l < heap.length && heap[l].max > heap[m].max) m = l;
				if (r < heap.length && heap[r].max > heap[m].max) m = r;
				if (m === i) break;
				[heap[m], heap[i]] = [heap[i], heap[m]];
				i = m;
			}
		}
		return top;
	};
	for (let x = x0; x < x1; x += cell) for (let y = y0; y < y1; y += cell) push(mk(x + cell / 2, y + cell / 2, cell / 2));
	let best = mk(x0 + w / 2, y0 + h / 2, 0);
	for (let n = 0; heap.length && n < 4000; n++) {
		const c = pop();
		if (c.d > best.d) best = c;
		if (c.max - best.d <= precision) continue;
		const q = c.half / 2;
		push(mk(c.x - q, c.y - q, q));
		push(mk(c.x + q, c.y - q, q));
		push(mk(c.x - q, c.y + q, q));
		push(mk(c.x + q, c.y + q, q));
	}
	return [best.x, best.y];
}
// The pictures on screen: countries in the region you're studying that have one
function pinSpots(p) {
	const out = [];
	if (!PINS.size) return out;
	for (const c of COUNTRIES) {
		if (c.fi == null || !PINS.has(c.id) || !inScope(c)) continue;
		const pt = projectPoint(p, iconLL(c));
		if (pt) out.push({ c, x: pt[0], y: pt[1] });
	}
	return out;
}
function roundRect(ctx, x, y, w, h, r) {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.arcTo(x + w, y, x + w, y + h, r);
	ctx.arcTo(x + w, y + h, x, y + h, r);
	ctx.arcTo(x, y + h, x, y, r);
	ctx.arcTo(x, y, x + w, y, r);
	ctx.closePath();
}
// A country's icon, drawn once at the current size (and redrawn when the size changes)
function pinTile(pin, s) {
	const px = Math.round(s * dpr);
	if (pin.tile && pin.tile.px === px) return pin.tile.cv;
	const cv = document.createElement('canvas');
	cv.width = cv.height = px;
	const t = cv.getContext('2d');
	roundRect(t, 0, 0, px, px, px * 0.22);
	t.clip();
	t.imageSmoothingQuality = 'high';
	t.drawImage(pin.img, 0, 0, px, px);
	pin.tile = { px, cv };
	return cv;
}
function drawPins(ctx, p, selId) {
	const s = PIN_SIZES[state.pinSize], half = s / 2, r = s * 0.22;
	const spots = pinSpots(p).sort((a, b) => Number(a.c.id === selId) - Number(b.c.id === selId)); // the selected one on top
	pinRects = [];
	for (const { c, x, y } of spots) {
		const x0 = x - half, y0 = y - half;
		ctx.drawImage(pinTile(PINS.get(c.id), s), x0, y0, s, s);
		roundRect(ctx, x0, y0, s, s, r);
		ctx.lineWidth = 3;
		ctx.strokeStyle = COL.pinEdge;
		ctx.stroke();
		ctx.lineWidth = c.id === selId ? 2 : 1.2;
		ctx.strokeStyle = c.id === selId ? COL.target : COL.pinRing;
		ctx.stroke();
		pinRects.push({ id: c.id, x0, y0, x1: x0 + s, y1: y0 + s });
	}
	// the selected country without a picture yet: a dashed square where one will go
	const c = selId && !PINS.has(selId) && BY_ID.get(selId);
	const pt = c && c.fi != null && projectPoint(p, iconLL(c));
	if (!pt) return;
	const x0 = pt[0] - half, y0 = pt[1] - half;
	roundRect(ctx, x0, y0, s, s, r);
	ctx.fillStyle = COL.pinEmpty;
	ctx.fill();
	ctx.setLineDash([4, 3]);
	ctx.lineWidth = 1.4;
	ctx.strokeStyle = COL.target;
	ctx.stroke();
	ctx.setLineDash([]);
	const arm = Math.max(4, s * 0.16);
	ctx.beginPath();
	ctx.moveTo(pt[0] - arm, pt[1]);
	ctx.lineTo(pt[0] + arm, pt[1]);
	ctx.moveTo(pt[0], pt[1] - arm);
	ctx.lineTo(pt[0], pt[1] + arm);
	ctx.lineWidth = 1.6;
	ctx.stroke();
}

/* ---------------- quiz (practice / test) ---------------- */
let session = null, sessionSeq = 0, review = null;
const statKey = (id) => `${state.format}:${id}`;
function shuffle(a) {
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}
function startSession(onlyIds) {
	clearReview();
	setCallout(null);
	flashes = [];
	if (state.mode === 'study') {
		session = null;
		closeInput();
		startStudy(study && study.items.length ? study.items[study.index].id : null);
		renderAll();
		return;
	}
	study = null;
	let items = scopeCountries();
	if (onlyIds) items = items.filter((c) => onlyIds.includes(c.id));
	shuffle(items);
	if (state.mode === 'practice') {
		const hist = store.get('stats', {});
		const weak = (c) => {
			const h = hist[statKey(c.id)];
			return h ? h[1] - h[0] * 0.5 : 0;
		};
		items = items.map((c, i) => [c, weak(c), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map((x) => x[0]);
	}
	session = {
		id: ++sessionSeq, items, queue: items.slice(), total: items.length, done: 0, attempts: 0, correct: 0, streak: 0,
		start: performance.now(), end: null, current: null, phase: 'ask', everMissed: new Set(), result: new Map(), busy: false, top: 0, need: new Map(),
		tried: new Set(),
	};
	renderAll();
	nextItem();
}
function later(ms) {
	const id = session && session.id;
	setTimeout(() => {
		if (session && session.id === id) nextItem();
	}, ms);
}
function nextItem() {
	if (!session) return;
	setCallout(null);
	session.busy = false;
	if (!session.queue.length) return finishSession();
	session.current = session.queue.shift();
	showQuestion();
}
// Easy typing: leave this country for later (dir 1) or go back to the last one skipped (dir -1)
function moveQuestion(dir) {
	if (!session || !session.current || session.busy || review || session.phase === 'reveal') return;
	if (!session.queue.length) {
		toast(t('last_one'));
		return;
	}
	if (dir > 0) {
		session.queue.push(session.current);
		session.current = session.queue.shift();
	} else {
		session.queue.unshift(session.current);
		session.current = session.queue.pop();
	}
	$('answer').value = '';
	showQuestion();
}
function showQuestion() {
	session.phase = 'ask';
	if (state.format === 'type') {
		if (S.lightTyped) showCountry(session.current, true);
		openInput();
	} else closeInput();
	renderPrompt();
	invalidate();
}
// A country's history, per kind of question: [times right, times wrong, how the last one went (1 right, 0 wrong)]
function recordStat(id, ok) {
	const hist = store.get('stats', {});
	const h = hist[statKey(id)] || [0, 0];
	h[ok ? 0 : 1]++;
	h[2] = ok ? 1 : 0;
	hist[statKey(id)] = h;
	store.set('stats', hist);
	renderKnow();
}
function onMapClick(hit) {
	if (hit && hit.water) return toast(hit.water.text);
	if (review) return reviewPick(hit);
	if (state.mode === 'study') return studyPick(hit);
	if (!session || !session.current || session.busy) return;
	if (state.format === 'type') {
		// typed questions: clicks only say what you clicked
		if (hit && hit.land) toastLand(hit.land);
		else if (hit && !hit.id) toastPlace(hit.i);
		return;
	}
	if (!hit) return;
	if (hit.land) return toastLand(hit.land);
	if (!hit.id) return toastPlace(hit.i);
	const c = itemById(hit.id);
	if (!inScope(c)) {
		toast(t('outside', { name: itemName(c), region: regionLabel() }), 'bad');
		return;
	}
	// Easy: a country already coloured green or red has been answered, so a click on it doesn't count
	if (c.id !== session.current.id && statusOf(c.id)) return;
	const cur = session.current, right = c.id === cur.id;
	if (session.phase === 'reveal') {
		if (right) {
			flash(c.id, 'ok');
			sound.play('found', 0, { pan: panFor(c) });
			session.busy = true;
			later(350);
		} else {
			flash(c.id, 'bad');
			sound.play('wrong');
			toast(quiet() ? t('not_that_glow') : t('that_glow', { name: itemName(c) }), 'bad');
		}
		return;
	}
	session.attempts++;
	if (right) gotIt(cur);
	else {
		flash(c.id, 'bad');
		sound.play('wrong');
		// World Capitals says only what the answer was, never the capital of the country you clicked
		toast(quiet() ? t('not_that') : S.missClick(cur, c), 'bad');
		missed(cur, true);
	}
	renderStats();
}
function submitAnswer(text) {
	if (!session || !session.current || session.busy || state.format !== 'type' || review) return;
	const cur = session.current;
	// Enter with nothing typed moves on: Easy skips this country for later, Hard gives up on it
	// (the same as the Skip / Show me button; after a reveal it goes to the next country)
	if (!text.trim()) {
		if (session.phase !== 'reveal' && typeEasy()) moveQuestion(1);
		else skip();
		return;
	}
	const res = checkAnswer(cur, text, { strict: state.level === 'hard', keepSecret: typeEasy() && session.phase !== 'reveal' });
	if (session.phase === 'reveal') {
		if (res.ok) {
			$('answer').value = '';
			flash(cur.id, 'ok');
			sound.play('found', 0, { pan: panFor(cur) });
			session.busy = true;
			later(350);
		} else {
			sound.play('wrong');
			badInput();
			toast(t('type_to_go_on', { answer: S.answer(cur) }), 'bad');
		}
		return;
	}
	session.attempts++;
	$('answer').value = '';
	if (res.ok) gotIt(cur, res.note, res.close);
	else if (typeEasy()) {
		// Easy: keep guessing; the first wrong guess counts against this country in practice history
		toast(res.msg, 'bad');
		sound.play('wrong');
		badInput();
		session.streak = 0;
		pulsePrompt('bad');
		if (!session.tried.has(cur.id)) {
			session.tried.add(cur.id);
			recordStat(cur.id, false);
		}
	} else {
		toast(res.msg, 'bad');
		sound.play('wrong');
		badInput();
		missed(cur, true);
	}
	renderStats();
}
// Learn: when a country comes back. One that was missed returns BACK_SOON questions later and is then owed two right
// answers, the second BACK_LATER after the first, so it is remembered and not just repeated (the gaps every tool keeps,
// shell/spacing.js; counted in questions, and near the end of a round there may be fewer left than that).
const comeBack = (cur, after) => session.queue.splice(Math.min(after, session.queue.length), 0, cur);
// "You know 41 of 197", under the tool's name: the countries whose last answer was right, in either kind of question.
// (History from before the last answer was kept: right more often than wrong.) Nothing to say until there is one.
function renderKnow() {
	const hist = store.get('stats', {});
	const knows = (h) => !!h && (h.length > 2 ? h[2] === 1 : h[0] > h[1]);
	const n = items().filter((c) => knows(hist[`click:${c.id}`]) || knows(hist[`type:${c.id}`])).length;
	$('know').textContent = t('progress', { n, m: items().length });   // (always there, from nought up: nothing appears as answers come in)
	knowNow = { n, m: items().length };
	streamOut();
}
let knowNow = { n: 0, m: 0 };
// close: right, but misspelled (Easy typing). It turns yellow and scores half a point.
function gotIt(cur, note, close = false) {
	session.correct += close ? 0.5 : 1;
	session.streak++;
	if (session.streak > session.top) session.top = session.streak;
	// (Learn: a country that was missed is owed two right answers)
	const owed = state.mode === 'practice' ? (session.need.get(cur.id) || 1) - 1 : 0;
	if (owed > 0) {
		session.need.set(cur.id, owed);
		comeBack(cur, BACK_LATER);
	} else {
		session.need.delete(cur.id);
		session.done++;
	}
	recordStat(cur.id, true);
	session.result.set(cur.id, session.everMissed.has(cur.id) ? 'bad' : close ? 'close' : 'ok');
	flash(cur.id, close ? 'close' : 'ok');
	pulsePrompt(close ? 'close' : 'ok');
	sound.play(close ? 'close' : 'correct', session.streak, { pan: panFor(cur) });
	if (note) toast(note, close ? 'close' : 'ok');
	else if (quiet()) toast(t('correct_short'), 'ok');
	else if (state.format === 'click') toast(t('correct_that', { name: itemName(cur) }), 'ok');
	session.busy = true;
	renderPrompt();
	invalidate();
	later(state.mode === 'test' ? 300 : 480);
}
function missed(cur, answered) {
	session.streak = 0;
	recordStat(cur.id, false);
	pulsePrompt('bad');
	session.everMissed.add(cur.id);
	if (state.mode === 'test') {
		// tests move on, but show where it was
		session.result.set(cur.id, 'bad');
		flash(cur.id, 'reveal'); // (Hard clicking: flash() skips this, so the answer stays hidden)
		session.busy = true;
		renderPrompt();
		invalidate();
		later(answered ? 1100 : 700);
		return;
	}
	// practice: show it, make you answer it, and bring it back a few questions later; it is then owed two right answers
	session.need.set(cur.id, 2);
	comeBack(cur, BACK_SOON);
	session.phase = 'reveal';
	if (state.format === 'click') calloutFor(cur);
	showCountry(cur, state.format === 'type');
	renderPrompt();
	invalidate();
}
function skip() {
	if (state.mode === 'study' || !session || !session.current || session.busy || review) return;
	if (session.phase === 'reveal') {
		setCallout(null);
		nextItem();
		return;
	}
	session.attempts++;
	sound.play('skip');
	if (state.format === 'type') toast(S.fact(session.current));
	else if (state.mode === 'test' && !quiet()) toast(t('it_was', { name: itemName(session.current) }));
	missed(session.current, false);
	renderStats();
}
// (mode: the mode whose best is wanted; Explore has none of its own and shows the test's)
function bestKey(mode = state.mode) {
	return `${mode}|${state.format}|${state.level}|${state.region}`;
}
function finishSession() {
	session.end = performance.now();
	session.current = null;
	closeInput();
	const ms = session.end - session.start;
	// misspelled answers (yellow) count half
	const statusOfItem = (c) => (session.everMissed.has(c.id) ? 'bad' : session.result.get(c.id) === 'close' ? 'close' : 'ok');
	const closeCount = session.items.filter((c) => statusOfItem(c) === 'close').length;
	const firstTry = session.total - session.everMissed.size - closeCount / 2;
	const acc = session.attempts ? Math.round((100 * session.correct) / session.attempts) : 0;
	const scoreNow = state.mode === 'test' ? session.correct : firstTry;
	const all = store.get('best', {});
	const prev = all[bestKey()];
	if (!prev || scoreNow > prev.score || (scoreNow === prev.score && ms < prev.ms)) {
		all[bestKey()] = { score: scoreNow, total: session.total, ms };
		store.set('best', all);
		if (prev) setTimeout(() => sound.play('best'), 420); // (a best beaten, not the first result here)
	}
	// the end of a round sounds better the better it went: nothing missed, two thirds or more, or less
	if (session.total) sound.play('finish', scoreNow === session.total ? 'perfect' : scoreNow >= (session.total * 2) / 3 ? 'good' : 'rough');
	const missedIds = session.items.filter((c) => session.everMissed.has(c.id)).map((c) => c.id);
	const status = new Map(session.items.map((c) => [c.id, statusOfItem(c)]));
	const count = (st) => session.items.filter((c) => status.get(c.id) === st).length;
	review = { status, score: scoreNow, ok: count('ok'), close: closeCount, bad: count('bad'), acc, ms, best: all[bestKey()], missedIds };
	// The result stands under the name (no card over the map, which is now coloured by how it went): the score, the
	// time, the accuracy and the longest streak, and whether a best was beaten (not the first result here).
	$('rScore').textContent = fmtScore(review.score);
	$('rTotal').textContent = `/ ${session.total}`;
	$('rTime').textContent = fmtTime(ms);
	$('rAcc').textContent = acc + '%';
	$('rStreak').textContent = session.top || 0;
	$('rBest').hidden = !(prev && review.best.ms === ms && review.best.score === scoreNow);
	$('rOk').textContent = review.ok;
	$('rClose').textContent = review.close;
	$('rCloseKey').hidden = !review.close;
	$('rBad').textContent = review.bad;
	$('rOkLabel').textContent = state.mode === 'test' || typeEasy() ? t('r_correct') : t('r_first');
	$('rBadLabel').textContent = typeEasy() ? t('r_gave_up') : state.mode === 'test' ? t('r_missed') : t('r_needed_help');
	$('rPractice').hidden = !missedIds.length;
	renderAll();
	frameRegion();
}

const fmtScore = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1)); // (a misspelled answer scores half)
function clearReview() {
	if (!review) return;
	review = null;
	setCallout(null);
	$('review').hidden = true;
	$('pBarWrap').classList.remove('is-off');
	syncMore();
	invalidate();
}
function reviewPick(hit) {
	if (!hit) return;
	if (hit.land) return toastLand(hit.land);
	if (!hit.id) return toastPlace(hit.i);
	const c = itemById(hit.id);
	if (!review.status.get(c.id)) return toast(S.fact(c));
	// the map's green / red already says how it went
	calloutFor(c);
}
$('rAgain').addEventListener('click', () => startSession());
$('rPractice').addEventListener('click', () => {
	const ids = review ? review.missedIds.slice() : [];
	setMode('practice', false);
	startSession(ids);
});

/* ---------------- typed answer box ---------------- */
function openInput() {
	$('answerForm').hidden = false;
	$('answer').classList.remove('is-bad');
	$('answer').placeholder = session && session.phase === 'reveal' ? t('type_x', { answer: S.answer(session.current) }) : S.placeholder();
	syncMore();
	if (!narrow() || document.activeElement === $('answer')) $('answer').focus({ preventScroll: true });
}
function closeInput() {
	const form = $('answerForm');
	if (form.hidden) return;
	form.hidden = true;
	$('answer').value = '';
	syncMore();
}
function badInput() {
	const el = $('answer');
	el.classList.add('is-bad');
	setTimeout(() => el.classList.remove('is-bad'), 700);
	if (session && session.phase === 'reveal') el.placeholder = t('type_x', { answer: S.answer(session.current) });
}
// Enter that finishes a word in a Chinese, Japanese or Korean input method isn't an answer yet (Safari sends it
// just after compositionend, so a few milliseconds after one count too)
let composedAt = -1e9;
$('answer').addEventListener('compositionend', () => (composedAt = performance.now()));
$('answer').addEventListener('keydown', (e) => {
	if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229 || performance.now() - composedAt < 80)) e.preventDefault();
});
$('answerForm').addEventListener('submit', (e) => {
	e.preventDefault();
	submitAnswer($('answer').value);
	if (session && session.phase === 'reveal' && state.format === 'type') $('answer').placeholder = t('type_x', { answer: S.answer(session.current) });
});

/* ---------------- prompt, stats and panels ---------------- */
function fmtTime(ms) {
	const s = Math.floor(ms / 1000);
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function fitName() {
	const el = $('pName');
	el.style.fontSize = '';
	el.style.whiteSpace = 'nowrap';
	const base = parseFloat(getComputedStyle(el).fontSize) || 28;
	el.style.lineHeight = (base * 1.1).toFixed(1) + 'px';
	const avail = el.clientWidth;
	if (!avail) return;
	let size = base;
	for (let i = 0; i < 5 && el.scrollWidth > avail + 1 && size > base * 0.55; i++) {
		size = Math.max(base * 0.55, size * (avail / el.scrollWidth) * 0.98);
		el.style.fontSize = size.toFixed(1) + 'px';
	}
	if (el.scrollWidth > avail + 1) el.style.whiteSpace = 'normal';
}
// The big line of the prompt. On World Flags a flag goes before the name, or stands alone when it's the question.
let nameFlag = null; // the flag picture, kept so it doesn't reload on every redraw
function setName(text, flag) {
	const el = $('pName');
	el.classList.toggle('flag-only', !!flag && !text);
	if (!flag) {
		el.textContent = text;
		return;
	}
	if (!nameFlag) nameFlag = flagImg(flag);
	else if (nameFlag.dataset.id !== flag) nameFlag.src = flagUrl(flag);
	nameFlag.dataset.id = flag;
	nameFlag.alt = text ? '' : t('flag_to_find');
	el.replaceChildren(nameFlag, ...(text ? [document.createTextNode(text)] : []));
}
function setTip(text) {
	const t = $('pTip');
	t.hidden = !text;
	t.textContent = text || '';
}
function renderPrompt() {
	renderPromptText();
	syncMore();
	fitName();
}
// Show the panel under the prompt card when it has something in it
function syncMore() {
	const any = !$('pTip').hidden || !$('answerForm').hidden || !$('review').hidden || !$('pinBar').hidden;
	$('pMore').hidden = !any;
	$('prompt').classList.toggle('has-more', any);
}
function renderPromptText() {
	const pr = $('prompt');
	pr.classList.toggle('is-reveal', !!session && session.phase === 'reveal' && !review);
	const reg = regionLabel();
	$('review').hidden = !review;
	$('pBarWrap').classList.toggle('is-off', !!review);
	// While a result shows, its numbers are in the result block: the name's own lines make way (.prompt.is-review), and
	// the score boxes go back to nothing, greyed out as in Explore (on a phone, where they sit right under the result,
	// they go: body.reviewing).
	pr.classList.toggle('is-review', !!review);
	document.body.classList.toggle('reviewing', !!review);
	if (!review) $('rBest').hidden = true;
	$('stats').classList.toggle('is-off', state.mode === 'study' || !!review);
	renderDock();
	renderPinBar();
	if (state.mode === 'study') {
		if (!study || !study.items.length) {
			$('pEyebrow').textContent = state.pins ? 'Images' : t('mode_study');
			setName(t('nothing_to_study'));
			$('pMeta').textContent = reg;
			setTip('');
			return;
		}
		$('pEyebrow').textContent = `${state.pins ? 'Images' : t('mode_study')} · ${reg}`;
		if (study.cleared) {
			setName(t('pick_country'));
			$('pMeta').textContent = t('study_meta_all', { n: study.items.length }).split(' · ')[0]; // (how many, without the instruction)
			setTip('');
			return;
		}
		const c = study.items[study.index], st = S.study(c);
		setName(st.name, st.flag);
		if (state.pins) {
			const have = study.items.filter((x) => PINS.has(x.id)).length;
			$('pMeta').textContent = `${study.index + 1} of ${study.items.length} · ${have} with images${narrow() ? '' : ` · ${PASTE_KEY} pastes onto this one`}`;
		} else $('pMeta').textContent = t('n_of_n', { a: study.index + 1, n: study.items.length });
		setTip(st.tip);
		$('pBar').style.width = ((100 * (study.index + 1)) / study.items.length).toFixed(1) + '%';
		return;
	}
	setTip('');
	if (!session) return;
	if (!session.total) {
		$('pEyebrow').textContent = state.mode === 'test' ? t('mode_test') : t('mode_practice');
		setName(t('no_countries'));
		$('pMeta').textContent = reg;
		return;
	}
	if (review) {
		$('pEyebrow').textContent = `${state.mode === 'test' ? t('test_complete') : t('set_learned')} · ${reg}`; // (the rest is the result block: #review)
		return;
	}
	const cur = session.current;
	if (!cur) {
		$('pEyebrow').textContent = state.mode === 'test' ? t('test_finished') : t('set_learned');
		setName(t('n_of_n', { a: session.total - session.everMissed.size, n: session.total }));
	} else {
		const q = (state.format === 'click' ? (session.phase === 'reveal' ? S.clickReveal : S.clickAsk) : session.phase === 'reveal' ? S.typeReveal : S.typeAsk)(cur);
		$('pEyebrow').textContent = q.eyebrow;
		setName(q.name, q.flag);
		if (q.tip) setTip(q.tip);
	}
	const answered = session.total - session.queue.length - (cur ? 1 : 0);
	$('pMeta').textContent = state.mode === 'test' ? t('meta_answered', { region: reg, a: answered, n: session.total }) : t('meta_learned', { region: reg, a: session.done, n: session.total });
	const frac = state.mode === 'test' ? answered / session.total : session.done / session.total;
	$('pBar').style.width = (100 * frac).toFixed(1) + '%';
}
let promptTimer = 0;
function pulsePrompt(kind) {
	const pr = $('prompt');
	pr.classList.remove('is-ok', 'is-bad', 'is-close');
	pr.classList.add(kind === 'ok' ? 'is-ok' : kind === 'close' ? 'is-close' : 'is-bad');
	clearTimeout(promptTimer);
	promptTimer = setTimeout(() => pr.classList.remove('is-ok', 'is-bad', 'is-close'), 600);
}
function renderStats() {
	const s = review ? null : session; // (a finished round's numbers are in the result block)
	$('sAcc').textContent = s && s.attempts ? Math.round((100 * s.correct) / s.attempts) + '%' : '–';
	$('sStreak').textContent = s ? s.streak : 0;
	if (!s) $('sTime').textContent = '0:00';
	streamOut();
}
setInterval(() => {
	if (session && !session.end && !pendingConfirm) $('sTime').textContent = fmtTime(performance.now() - session.start);
}, 250);
// The regions list. A click picks one; Ctrl / ⌘-click, or a press held on a phone, adds one to what is picked or takes it
// off (shell/hold.js). A continent (World Waters: a kind of water) lists its parts under it while it is open: the arrow
// beside it opens or closes it without picking it, so parts of several can be picked together. It is open while
// anything in it is picked, or once its arrow has opened it (railOpen, not saved).
// the parts a line has in the list (World Waters: only those with waters)
const railSubs = (k) => (W ? subsOf(k).filter((s) => WATERS.some((w) => inSelection(w, `${k}.${s}`))).map((s) => `${k}.${s}`) : SUBREGIONS.filter((s) => s.parent === k).map((s) => s.key));
const railUp = (k) => (W ? (k.includes('.') ? k.split('.')[0] : null) : (REGION[k] && REGION[k].parent) || null);
const pickedParts = () => partsOf(C ? regionOf(state.region) : state.region);
const railOpen = new Set(pickedParts().map((k) => railUp(k) || k));
let railKeep = false; // (the next drawing keeps the row where it is: one added, or an arrow pressed)
function renderRail() {
	const rail = $('rail'), scroll = rail.scrollLeft, top = rail.scrollTop, keep = railKeep;
	railKeep = false;
	const head = document.createElement('div');
	head.className = 'sec-h rail-head';
	const title = document.createElement('div');
	title.className = 'rail-title';
	title.textContent = t('rail_pick');
	const help = document.createElement('button');
	help.type = 'button';
	help.className = 'help';
	help.dataset.help = 'rail';
	help.textContent = 'i';
	help.setAttribute('aria-label', t('help_aria'));
	head.append(title, help);
	const picked = pickedParts();
	// a line: its key (World Cities: the region at the size chosen in the Size row, 'europe.1'), and how many it has
	const button = (k, label, sub) => {
		const b = document.createElement('button');
		const key = C ? selection(k, sizeOf(state.region)) : k;
		b.type = 'button';
		b.dataset.region = key;
		if (sub) b.className = 'sub';
		b.setAttribute('aria-pressed', String(picked.includes(k)));
		if (!sub && !picked.includes(k) && picked.some((p) => railUp(p) === k)) b.classList.add('part'); // (some of its parts are picked)
		const l = document.createElement('span');
		l.textContent = label;
		const n = document.createElement('em');
		n.textContent = String(W ? WATERS.filter((w) => inSelection(w, k)).length : C ? CITIES.filter((c) => inRegion(c.country, k) && bigEnough(c, key)).length : COUNTRIES.filter((c) => inRegion(c, k)).length);
		b.append(l, n);
		return b;
	};
	/** @type {HTMLElement[]} */
	const kids = [head];
	const tops = W ? ['all', ...GROUPS] : REGIONS.map((r) => r.key);
	const nameOfLine = (k) => (W ? (k === 'all' ? t('waters.group.all') : k.includes('.') ? partName(k.split('.')[0], k.split('.')[1]) : t('waters.group.' + k)) : regionName(k));
	for (const k of tops) {
		const subs = railSubs(k), open = subs.length > 0 && railOpen.has(k);
		const row = document.createElement('div');
		row.className = 'rhead';
		row.append(button(k, nameOfLine(k), false));
		if (subs.length) {
			const tog = document.createElement('button');
			tog.type = 'button';
			tog.className = 'rtog';
			tog.dataset.tog = k;
			tog.setAttribute('aria-expanded', String(open));
			tog.setAttribute('aria-label', t(open ? 'rail_close' : 'rail_open', { region: nameOfLine(k) }));
			row.append(tog);
		}
		kids.push(row);
		if (open) for (const sk of subs) kids.push(button(sk, nameOfLine(sk), true));
	}
	rail.replaceChildren(...kids);
	rail.scrollTop = top; // (a long list stays where it was scrolled to)
	const sel = rail.querySelector('[aria-pressed="true"]');
	if (keep) rail.scrollLeft = scroll;
	else if (sel && rail.scrollWidth > rail.clientWidth) rail.scrollLeft = Math.max(0, /** @type {HTMLElement} */ (sel).offsetLeft - 24);
}
// What picking a line does: alone, it is all that is picked; added, it joins what is picked, or leaves it if it was
// there. Adding a part of a picked continent takes that part out of it; adding a continent takes in its parts. Taking the
// last one off goes back to the whole world.
function pickedWith(key, add) {
	const all = W ? 'all' : 'world';
	const k = C ? regionOf(key) : key;
	const size = C ? sizeOf(state.region) : 0;
	const make = (parts) => normRegion(C ? selection(parts.join('+'), size) : parts.join('+'));
	if (!add || k === all) return make([k]);
	const cur = pickedParts().filter((x) => x !== all), up = railUp(k);
	let next;
	if (cur.includes(k)) next = cur.filter((x) => x !== k);
	else if (up && cur.includes(up)) next = cur.filter((x) => x !== up).concat(railSubs(up).filter((x) => x !== k));
	else next = cur.filter((x) => railUp(x) !== k).concat(k);
	return make(next.length ? next : [all]);
}
function pickRegion(key, add) {
	const next = pickedWith(key, add), k = C ? regionOf(key) : key, up = railUp(k);
	if (!add && !up) railOpen.clear(); // (a continent picked alone is the only one open; a part picked alone leaves the open ones open)
	railOpen.add(up || k);
	for (const p of partsOf(C ? regionOf(next) : next)) railOpen.add(railUp(p) || p);
	guardTest(next === state.region ? t('restarting') : t('switching_to', { region: regionLabel(next) }), () => {
		state.region = next;
		store.set('region', next);
		railKeep = add;
		renderRail();
		frameRegion();
		startSession();
	});
}
const railHold = holdToAdd($('rail'), 'button[data-region]', (el) => pickRegion(el.dataset.region || '', true));
$('rail').addEventListener('click', (e) => {
	if (railHold.swallowClick()) return; // (the click at the end of a held press, wherever it lands: it has added already)
	const tog = e.target.closest('button[data-tog]');
	if (tog) {
		const k = tog.dataset.tog;
		if (railOpen.has(k)) railOpen.delete(k);
		else railOpen.add(k);
		railKeep = true;
		renderRail();
		return;
	}
	const b = e.target.closest('button[data-region]');
	if (!b) return;
	pickRegion(b.dataset.region, e.ctrlKey || e.metaKey);
});
function renderZoom() {
	const grid = $('zoomGrid');
	if (grid.dataset.lang !== lang()) grid.replaceChildren(); // built again in another language
	grid.dataset.lang = lang();
	if (!grid.children.length) {
		ZOOM_KEYS.forEach((k, i) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'zchip';
			b.dataset.area = k;
			const l = document.createElement('span');
			l.textContent = regionName(k);
			const kb = document.createElement('kbd');
			kb.textContent = String((i + 1) % 10);
			b.append(l, kb);
			grid.append(b);
		});
	}
	for (const b of grid.children) b.setAttribute('aria-pressed', String(state.zoomArea === b.dataset.area));
}
$('zoomGrid').addEventListener('click', (e) => {
	const b = e.target.closest('[data-area]');
	if (!b) return;
	frameArea(b.dataset.area);
	sound.play('zoom');
	closeViewSheetOnPhone();
});
// what each setting does, in the language in use: shown by its "?" (helpParts)
const MODE_HINT = { study: () => S.hint('study'), practice: () => t('hint_practice'), test: () => t('hint_test') };
const FORMAT_HINT = { click: () => S.hint('click'), type: () => S.hint('type') };
function renderSegs() {
	$('imagesModeBtn').hidden = !state.pins; // the hidden mode shows up in the bar only while it's on
	for (const [id, v] of [['modeSeg', state.pins ? 'images' : state.mode], ['formatSeg', state.format], ['viewSeg', state.view], ['soundSeg', soundOn() ? 'on' : 'off'], ['levelSeg', state.level]]) {
		for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === v));
	}
	if (C) renderSizes();
	// the same rows in every mode: in Explore the difficulty is greyed out, not taken away
	const study = state.mode === 'study';
	$('levelBox').classList.toggle('is-off', study);
	for (const b of $('levelSeg').querySelectorAll('button')) b.disabled = study;
	// (finding a country by name is Explore's: in a question it would give the answer away)
	$('searchBox').classList.toggle('is-off', !study);
	$('search').disabled = !study;
	if (!study && $('search').value) {
		$('search').value = '';
		$('searchList').replaceChildren();
	}
	$('stats').classList.toggle('is-off', study || !!review); // (the score stays where it is in Explore, greyed out; and while a result shows)
	for (const b of $('placeSeg').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === card.place));
	for (const b of $('styleSeg').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === card.style));
	closeHelp();
	renderDock();
}
// World Cities' Size row: the biggest cities only, or more (each size takes in the bigger ones), in the language in use
function renderSizes() {
	for (const b of $('sizeSeg').querySelectorAll('button')) {
		b.textContent = sizeName(Number(b.dataset.v));
		b.setAttribute('aria-pressed', String(Number(b.dataset.v) === sizeOf(state.region)));
	}
}
if (C)
	$('sizeSeg').addEventListener('click', (e) => {
		const b = e.target.closest('button[data-v]');
		if (!b || Number(b.dataset.v) === sizeOf(state.region)) return;
		const key = selection(regionOf(state.region), Number(b.dataset.v));
		guardTest(t('switching_to', { region: regionLabel(key) }), () => {
			sound.play('mode');
			state.region = key;
			store.set('region', key);
			renderRail();
			renderSegs();
			renderBest();
			startSession();
		});
	});
// The Sound switch (#soundSeg, and M): on or off for every tool on the site (/js/sound.js). Turned on, it says so.
function setSound(on, say) {
	if (!window.SiteSound || on === window.SiteSound.on) return;
	window.SiteSound.setOn(on);
	if (on) sound.play('mode');
	renderSegs();
	if (say) toast(`${t('sound_title')}: ${t(on ? 'on' : 'off')}`);
}
$('soundBox').hidden = !window.SiteSound; // (a copy of the page without /js/sound.js)
$('soundSeg').addEventListener('click', (e) => {
	const b = e.target.closest('button[data-v]');
	if (b) setSound(b.dataset.v === 'on');
});
const LEVEL_HINT = {
	click: { easy: () => t('hint_click_easy'), hard: () => t('hint_click_hard') },
	type: { easy: () => t('hint_type_easy'), hard: () => S.hint('type_hard') },
};
// Explore: Previous / Next stand beside the name card. Under the map: Back / Skip / Give up for Easy typing; Show me
// (or Skip) otherwise.
function renderDock() {
	const study = state.mode === 'study', nav = typeEasy() && !review;
	$('prevBtn').hidden = $('nextBtn').hidden = !study;
	$('prompt').classList.toggle('stepping', study);
	$('backBtn').hidden = $('fwdBtn').hidden = !nav;
	// right to left, the two swap sides, and each arrow points out from its own side (the keys stay ← back, → on)
	const rtl = document.documentElement.dir === 'rtl';
	$('backBtn').textContent = (rtl ? '→ ' : '← ') + t('back');
	$('fwdBtn').textContent = t('skip') + (rtl ? ' ←' : ' →');
	$('giveUpBtn').hidden = !nav;
	$('skipBtn').hidden = study || nav || !!review;
	$('skipBtn').textContent = state.mode === 'test' ? t('skip') : t('show_me');
	// World Waters: the Names button names the waters, so it's off in Learn and Test, where they'd be the answers
	if (W || C) $('namesBtn').disabled = state.mode !== 'study' && !review; // (World Cities: the same, for the cities' names)
}
function renderBest() {
	// Learn and Test: the best here in that mode. Explore: the best test here, so going through the regions shows
	// where there is one to beat and where none has been taken.
	const el = $('best'), study = state.mode === 'study';
	const b = store.get('best', {})[bestKey(study ? 'test' : state.mode)];
	if (!b) {
		el.textContent = t(study ? 'best_test_none' : 'no_best');
		return;
	}
	el.innerHTML = t(study ? 'best_test' : 'best_here', { score: b.score, total: b.total, time: fmtTime(b.ms) });
}
function renderAll() {
	renderSegs();
	renderBest();
	renderPrompt();
	renderStats();
	invalidate();
}
function setMode(m, restart = true) {
	sound.play('mode');
	state.mode = m;
	store.set('mode', m);
	if (m !== 'study' && state.pins) {
		state.pins = false;
		store.set('imageMode', false);
	}
	renderSegs();
	renderBest();
	if (restart) startSession();
}
function setFormat(f) {
	sound.play('mode');
	state.format = f;
	store.set('format', f);
	renderSegs();
	renderBest();
	startSession();
}
function setView(v) {
	if (v === state.view) return;
	// keep the same spot and roughly the same scale when switching between globe and flat map
	cancelFly();
	cam.zoom *= baseScale(state.view) / baseScale(v);
	state.view = v;
	store.set('view', v);
	constrain();
	updateProj();
	renderSegs();
	invalidate();
}
$('modeSeg').addEventListener('click', (e) => {
	const b = e.target.closest('button[data-v]');
	const v = b && b.dataset.v;
	if (!v || v === (state.pins ? 'images' : state.mode)) return;
	if (v === 'images') return setPins(true);
	if (v === 'study' && state.pins) return setPins(false); // from Images back to plain Study (from Practice or Test, a normal switch)
	guardTest(t('changing_mode'), () => setMode(v));
});
$('formatSeg').addEventListener('click', (e) => {
	const b = e.target.closest('button[data-v]');
	if (!b || b.dataset.v === state.format) return;
	guardTest(t('changing_format'), () => setFormat(b.dataset.v));
});
$('viewSeg').addEventListener('click', (e) => {
	const b = e.target.closest('button[data-v]');
	if (b && b.dataset.v !== state.view) {
		setView(b.dataset.v);
		sound.play('zoom');
	}
});
$('restartBtn').addEventListener('click', () => guardTest('Restarting', () => startSession()));
$('prevBtn').addEventListener('click', () => studyStep(-1));
$('nextBtn').addEventListener('click', () => studyStep(1));
$('backBtn').addEventListener('click', () => moveQuestion(-1));
$('fwdBtn').addEventListener('click', () => moveQuestion(1));

$('skipBtn').addEventListener('click', skip);
$('giveUpBtn').addEventListener('click', skip);
$('levelSeg').addEventListener('click', (e) => {
	const b = e.target.closest('button[data-v]');
	if (!b || b.dataset.v === state.level) return;
	guardTest(t('changing_level'), () => {
		sound.play('mode');
		state.level = b.dataset.v;
		store.set('level', state.level);
		renderSegs();
		renderBest();
		startSession();
	});
});
$('zoomInBtn').addEventListener('click', () => {
	const f = free();
	zoomAround(f.cx, f.cy, 1.7);
});
$('zoomOutBtn').addEventListener('click', () => {
	const f = free();
	zoomAround(f.cx, f.cy, 1 / 1.7);
});
$('resetBtn').addEventListener('click', () => {
	frameRegion();
	sound.play('zoom');
	closeViewSheetOnPhone();
});

/* ---------- search (study) ---------- */
$('search').addEventListener('input', () => {
	const q = norm($('search').value);
	const list = $('searchList');
	if (!q) {
		list.replaceChildren();
		return;
	}
	// other names for a country count too ("turkey" finds Türkiye)
	// the names in the language in use count, and the English ones
	// (World Waters: its waters, by every name that counts as a typed answer)
	const words = (c) => (W || C ? S.forms(c) : [nameOf(c), capitalOf(c), c.name, c.capital, ...(c.alts || []), ...(COUNTRY_WORDS[c.id] || [])]);
	const hits = items().filter((c) => words(c).some((s) => norm(s).includes(q)))
		.sort((a, b) => Number(!norm(itemName(a)).startsWith(q)) - Number(!norm(itemName(b)).startsWith(q)) || itemName(a).localeCompare(itemName(b), locale()))
		.slice(0, 12);
	list.replaceChildren(
		...hits.map((c) => {
			const li = document.createElement('li');
			const b = document.createElement('button');
			b.type = 'button';
			const a = document.createElement('span');
			a.textContent = itemName(c);
			const d = document.createElement('span');
			d.textContent = W ? t('waters.kind.' + c.k) : C ? nameOf(c.country) : capitalOf(c);
			b.append(a, d);
			b.addEventListener('click', () => {
				if (!inScope(c)) {
					// (World Cities: every size of the region it is in, or of the world)
					state.region = W ? 'all' : C ? selection(inRegion(c.country, regionOf(state.region)) ? regionOf(state.region) : 'world', 1) : 'world';
					store.set('region', state.region);
					renderRail();
				}
				startStudy(c.id);
				showCountry(c, false);
				renderAll();
				setSheet(null);
			});
			li.append(b);
			return li;
		}),
	);
});

/* ---------- toast ---------- */
let toastTimer = 0;
function toast(msg, kind) {
	const t = $('toast');
	t.textContent = msg;
	t.className = 'toast show' + (kind ? ' ' + kind : '');
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => (t.className = 'toast'), 2600);
}

/* ---------- phones: settings and view are bottom sheets ---------- */
// One at a time, each from its button under the map. On a desktop both are always there, down the sides.
const SHEETS = { settings: ['sheet-open', 'settingsBtn'], view: ['view-open', 'viewBtn'] };
const sheetOpen = (which) => (which ? document.body.classList.contains(SHEETS[which][0]) : Object.values(SHEETS).some(([cls]) => document.body.classList.contains(cls)));
function setSheet(which) {
	closeHelp();
	for (const [k, [cls, btn]] of Object.entries(SHEETS)) {
		document.body.classList.toggle(cls, which === k);
		$(btn).setAttribute('aria-expanded', String(which === k));
	}
}
const toggleSheet = (which) => setSheet(sheetOpen(which) ? null : which);
function closeViewSheetOnPhone() {
	if (narrow()) setSheet(null);
}
for (const [k, [, btn]] of Object.entries(SHEETS)) $(btn).addEventListener('click', () => toggleSheet(k));
$('closeSheet').addEventListener('click', () => setSheet(null));
$('closeView').addEventListener('click', () => setSheet(null));

/* ---------- "?": what a row of the settings, or the modes, does ---------- */
// The explanation floats beside what it explains, so opening it moves nothing. Each part is a choice of the row and
// what it does; the one in use is marked.
let helpFor = null;
function helpParts(what) {
	if (what === 'mode') return ['study', 'practice', 'test'].map((m) => [t('mode_' + m), MODE_HINT[m](), m === state.mode]);
	if (what === 'format') return ['click', 'type'].map((f) => [$('formatSeg').querySelector(`[data-v="${f}"]`).textContent, FORMAT_HINT[f](), f === state.format]);
	if (what === 'level') return ['easy', 'hard'].map((l) => [t(l), LEVEL_HINT[state.format][l](), l === state.level]);
	if (what === 'rail') {
		const several = state.region.includes('+');
		return [[t('rail_one'), t('rail_one_how'), !several], [t('rail_more'), t('rail_more_how'), several]]; // (World Waters' own: waters.rail_one_how…)
	}
	if (what === 'size') {
		// each size and how many cities the region has at it, then how the UN counts a city
		const long = numbers({ notation: 'compact', compactDisplay: 'long' });
		const here = regionOf(state.region);
		return [
			...SIZES.map((s) => [sizeName(s), t('cities.size_part', { n: CITIES.filter((c) => inRegions(c.country, here) && c.p >= s * 1000).length, size: long.format(s * 1e6) }), s === sizeOf(state.region)]),
			['', t('cities.size_hint'), false],
		];
	}
	return [];
}
function closeHelp() {
	if (!helpFor) return;
	helpFor.setAttribute('aria-expanded', 'false');
	helpFor = null;
	document.querySelector('.helpbox')?.remove();
}
function openHelp(btn) {
	const same = helpFor === btn;
	closeHelp();
	if (same) return;
	const box = document.createElement('div');
	box.className = 'helpbox';
	box.setAttribute('role', 'note');
	for (const [name, text, now] of helpParts(btn.dataset.help)) {
		const pEl = document.createElement('p'), b = document.createElement('b');
		if (now) pEl.className = 'now';
		b.textContent = name;
		pEl.append(b, document.createTextNode(text));
		box.append(pEl);
	}
	document.body.append(box);
	helpFor = btn;
	btn.setAttribute('aria-expanded', 'true');
	// beside the panel it is in, on the side with room (a phone, or the modes: above the button, else below)
	const r = btn.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, W = window.innerWidth, H = window.innerHeight;
	const host = narrow() ? null : btn.closest('.panel');
	let x, y;
	if (host) {
		const hr = host.getBoundingClientRect();
		x = hr.left - w - 8 >= 8 ? hr.left - w - 8 : hr.right + 8;
		y = r.top - 8;
	} else {
		x = r.right - w;
		y = r.top - h - 8 >= 8 ? r.top - h - 8 : r.bottom + 8;
	}
	box.style.left = Math.max(8, Math.min(x, W - w - 8)) + 'px';
	box.style.top = Math.max(8, Math.min(y, H - h - 8)) + 'px';
}
document.addEventListener('click', (e) => {
	const h = e.target.closest('.help');
	if (h) openHelp(h);
	else if (helpFor && !e.target.closest('.helpbox')) closeHelp();
});

/* ---------- Preferences, Keys and the first-visit card (dialogs) ---------- */
let dialog = null;
function setDialog(id) {
	if (dialog) $(dialog).hidden = true;
	dialog = id || null;
	if (!dialog) return;
	closeHelp();
	if (dialog === 'keys') renderKeys();
	$(dialog).hidden = false;
	($(dialog).querySelector('.primary:not([hidden])') || $(dialog).querySelector('.card-x')).focus({ preventScroll: true });
}
// The keys: the text is a row of "<kbd>key</kbd> what it does" parts joined by " · " (our own markup, from the text table).
// Images mode is listed here, last; the hint line under the map leaves it out.
function renderKeys() {
	const ctrl = /Mac/.test(navigator.platform || navigator.userAgent) ? '⌘' : t('key_ctrl'); // (the key that adds a region with a click)
	const rows = (t('keys') + (window.SiteSound ? ' · ' + t('keys_sound') : '') + ' · ' + t('keys_regions', { ctrl }) + (W || C ? '' : ' · ' + t('keys_images'))).split(/\s*·\s*/).filter(Boolean);
	$('keysList').replaceChildren(...rows.map((html) => {
		const li = document.createElement('li');
		li.innerHTML = html;
		return li;
	}));
}
$('prefsBtn').addEventListener('click', () => setDialog('prefs'));
$('keysBtn').addEventListener('click', () => setDialog('keys'));
for (const id of ['prefs', 'keys', 'start']) {
	$(id).addEventListener('click', (e) => {
		if (e.target === $(id) || e.target.closest('.card-x')) setDialog(null);
	});
}
// The name card's size and its place, over the map or under it (Preferences): saved with the 3D atlases' (one
// setting for every atlas on the site). On a phone the place is the top (the keyboard takes the bottom).
const shared = window.SiteProgress ? window.SiteProgress.tool('atlas-engine') : store;
// Its style, Card or Gradient ('flat': no card, the name on a dark bar that fades into the map), is saved for the
// map tools apart from the 3D atlases, which start with Gradient; the map tools start with Card.
const card = { scale: 1, place: shared.get('cardPlace', 'top') === 'bottom' ? 'bottom' : 'top', style: shared.get('cardStyleMaps', 'card') === 'flat' ? 'flat' : 'card', fade: document.createElement('div') };
card.fade.className = 'card-fade'; // (Gradient: the dark bar the name stands on)
$('stage').after(card.fade);
function setCardSize(scale, save) {
	card.scale = Math.min(2, Math.max(0.6, +scale || 1));
	const wide = window.innerWidth > 900, v = wide ? card.scale : 1 + (card.scale - 1) * 0.5;
	document.body.style.setProperty('--card-scale', v.toFixed(3));
	// (the card grows with the name, as far as the columns beside it leave room)
	document.body.style.setProperty('--card-w', Math.max(1, Math.min(v, (window.innerWidth - 760) / 560)).toFixed(3));
	document.body.classList.toggle('card-bottom', card.place === 'bottom');
	document.body.classList.toggle('name-flat', card.style === 'flat');
	$('cardSize').value = Math.round(card.scale * 100);
	$('cardSizeOut').textContent = Math.round(card.scale * 100) + '%';
	if (save) shared.set('cardScale', card.scale);
	resize();
}
$('cardSize').addEventListener('input', (e) => setCardSize(e.target.value / 100, true));
$('placeSeg').addEventListener('click', (e) => {
	const b = e.target.closest('button[data-v]');
	if (!b) return;
	card.place = b.dataset.v;
	shared.set('cardPlace', card.place);
	setCardSize(card.scale, false);
	renderSegs();
	renderPrompt();
});
$('styleSeg').addEventListener('click', (e) => {
	const b = e.target.closest('button[data-v]');
	if (!b) return;
	card.style = b.dataset.v === 'flat' ? 'flat' : 'card';
	shared.set('cardStyleMaps', card.style);
	setCardSize(card.scale, false);
	renderSegs();
	renderPrompt();
});
window.addEventListener('resize', () => setCardSize(card.scale, false));

// A first visit (nothing saved for this tool yet) opens on a card with the three modes, each with its one line.
// Picking one starts it; closing the card leaves Explore. (Not under the checks' #selftest, which start from an
// empty browser every time, unless the address asks: ?welcome.)
function startLines() {
	for (const b of $('startModes').querySelectorAll('button')) b.lastElementChild.textContent = MODE_HINT[b.dataset.mode]();
}
function welcome() {
	if (store.get('seen', false)) return;
	const fresh = store.get('mode', null) === null && !Object.keys(store.get('stats', {})).length;
	store.set('seen', true);
	if (!fresh || state.clean || state.pins || (location.hash === '#selftest' && !new URLSearchParams(location.search).has('welcome'))) return;
	$('startName').textContent = document.querySelector('.brand .mark').textContent.replace(/\s+/g, ' ').trim();
	startLines();
	setDialog('start');
	$('startModes').querySelector('button').focus({ preventScroll: true });
}
$('startModes').addEventListener('click', (e) => {
	const b = e.target.closest('button[data-mode]');
	if (!b) return;
	setDialog(null);
	if (b.dataset.mode !== state.mode) setMode(b.dataset.mode);
});

/* ---------- clean view (for recording) ---------- */
function setClean(on) {
	state.clean = on;
	document.body.classList.toggle('clean', on);
	setSheet(null);
	setDialog(null);
	renderPrompt(); // the Images buttons hide in the clean view
	resize();
}
$('cleanBtn').addEventListener('click', () => setClean(true));
$('cleanExit').addEventListener('click', () => setClean(false));

/* ---------------- confirm before throwing away a test in progress ---------------- */
function testInProgress() {
	return state.mode === 'test' && !!session && !session.end && !!session.current && session.attempts > 0;
}
let pendingConfirm = null;
function guardTest(what, action) {
	if (!testInProgress()) {
		action();
		return;
	}
	const answered = session.total - session.queue.length - 1;
	$('confirmMsg').textContent = t('confirm_msg', { a: answered, n: session.total, region: regionLabel(), what });
	pendingConfirm = { action, t0: performance.now() };
	streamOut();
	$('confirm').hidden = false;
	$('confirmNo').focus();
}
function closeConfirm(go) {
	const p = pendingConfirm;
	if (!p) return;
	pendingConfirm = null;
	$('confirm').hidden = true;
	if (go) {
		setSheet(null);
		p.action();
	} else if (session && !session.end) session.start += performance.now() - p.t0;
	streamOut();
}
// Stream mode (public/js/stream.js; on only in a browser where it was turned on at the site's /stream/): the round's
// numbers for the stream's overlay in OBS, the same ones the 3D atlases send (atlas-engine/atlas.js, streamOut). The
// clock stands still while a test's "leave this test?" question is open, as the score's own clock does.
function streamOut() {
	if (!window.SiteStream || !SiteStream.on()) return;
	const s = session, test = state.mode === 'test', quiz = !!s && state.mode !== 'study';
	const answered = s ? s.total - s.queue.length - (s.current ? 1 : 0) : 0, paused = pendingConfirm ? pendingConfirm.t0 : 0;
	SiteStream.send({
		tool: S.key,
		mode: state.mode, set: regionLabel(),
		done: quiz ? (test ? answered : s.done) : 0, total: quiz ? s.total : 0,
		accuracy: quiz && s.attempts ? s.correct / s.attempts : null,
		streak: quiz ? s.streak : 0, top: quiz ? s.top : 0,
		ms: quiz ? Math.max(0, Math.round((s.end || paused || performance.now()) - s.start)) : 0,
		running: quiz && !s.end && !paused,
		finished: !!review, score: review ? review.score : null,
		know: knowNow,
	});
}
$('confirmYes').addEventListener('click', () => closeConfirm(true));
$('confirmNo').addEventListener('click', () => closeConfirm(false));
$('confirm').addEventListener('click', (e) => {
	if (e.target === $('confirm')) closeConfirm(false);
});
$('homeLink').addEventListener('click', (e) => {
	if (!testInProgress()) return;
	e.preventDefault();
	const href = e.currentTarget.href;
	guardTest(t('leaving'), () => {
		location.href = href;
	});
});

/* ---------------- spinning globe (hidden) ---------------- */
// S on the globe: everything but the globe fades away, the globe tilts to show the north (where most
// capitals are) and turns on its own the way the Earth does, every capital marked and named where
// there's room. S again goes faster (three speeds, then back to the first); Space pauses it and starts
// it again; Esc stops it and puts the view back. You can still drag and zoom; clicks don't select
// anything. Not listed in the key hints.
function spinKey() {
	if (W || C) return; // (it's about the capitals)
	if (spin.on) {
		spin.level = (spin.level % 3) + 1;
		if (spin.paused) pauseSpin(); // faster from a pause starts it again
		return;
	}
	if (state.view !== 'globe' || !proj) return;
	if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
	spin.on = true;
	spin.level = 1;
	spin.speed = 0;
	spin.paused = false;
	spin.last = spin.fxLast = 0;
	spin.labels.clear();
	spin.back = { cam: { ...cam }, zoomArea: state.zoomArea };
	setSheet(null);
	setHover(null);
	document.body.classList.add('spinning');
	keepGlobeSize(resize); // the globe gets the whole screen
	flyTo({ lon: cam.lon, lat: 20, zoom: 0.92 }, 1400);
}
// Space: the globe slows to a stop in about a second, and stands still at full detail until Space again
// (or S) starts it, easing up to speed as when it began. Dragging and zooming still work while it's paused.
function pauseSpin() {
	if (!spin.on) return;
	spin.paused = !spin.paused;
	spin.last = spin.fxLast = 0;
	invalidate(false);
}
function stopSpin() {
	if (!spin.on) return;
	spin.on = false;
	spin.paused = false;
	document.body.classList.remove('spinning');
	keepGlobeSize(resize);
	flyTo(spin.back.cam, 1000);
	state.zoomArea = spin.back.zoomArea;
	renderZoom();
}
// Give the globe more or less of the screen without it jumping in size
function keepGlobeSize(fn) {
	const s = baseScale() * cam.zoom;
	fn();
	cam.zoom = s / baseScale();
	constrain();
	updateProj();
}
// One frame of the turn, eased between speeds (and to a stop, faster, when paused). It waits while the
// camera flies in.
function stepSpin(now) {
	if (!spin.on) return;
	const dt = spin.last ? Math.min(0.1, (now - spin.last) / 1000) : 0;
	spin.last = now;
	if (fly || spinStill()) return;
	spin.speed += ((spin.paused ? 0 : SPIN_SPEEDS[spin.level]) - spin.speed) * Math.min(1, dt * (spin.paused ? 4 : 1.2));
	if (spin.paused && spin.speed < 0.05) {
		spin.speed = 0; // stopped: no longer moving, so the globe is drawn once more at full detail
		settle();
		return;
	}
	cam.lon -= spin.speed * dt; // west to east, like the Earth
	constrain();
	updateProj();
	interacting(); // the map counts as moving: no water names, and less detail on slow devices
	baseDirty = true;
}
// Every capital on the near side, fading toward the rim, and as many names as fit. Names already
// showing keep their place, then the biggest countries' capitals go first, so names don't flicker
// as the globe turns; they fade in and out instead of popping. Says whether any name is still fading.
const spinWidths = new Map();
function drawSpinFx(ctx, p, now) {
	const dt = spin.fxLast ? Math.min(0.1, (now - spin.fxLast) / 1000) : 0;
	spin.fxLast = now;
	if (!labelFont) labelFont = getComputedStyle(document.body).fontFamily;
	const size = layout.w < 600 ? 10 : 11.5, lh = size + 4;
	ctx.font = `600 ${size}px ${labelFont}`;
	const textW = (t) => {
		const k = size + '|' + t;
		if (!spinWidths.has(k)) spinWidths.set(k, ctx.measureText(t).width);
		return spinWidths.get(k);
	};
	const ctr = [cam.lon, cam.lat], pts = [];
	for (const c of COUNTRIES) {
		if (c.fi == null) continue;
		const d = geoDistance([c.lon, c.lat], ctr);
		if (d > Math.PI / 2 - 0.02) continue;
		const xy = p([c.lon, c.lat]);
		if (!xy || !isFinite(xy[0])) continue;
		pts.push({ c, x: xy[0], y: xy[1], face: Math.min(1, Math.max(0, (Math.cos(d) - 0.08) / 0.3)), area: META[c.fi].area });
	}
	// where the names go
	const taken = pts.filter((q) => q.face > 0.3).map((q) => [q.x - 3.5, q.y - 3.5, q.x + 3.5, q.y + 3.5]);
	const clear = (b) => b[0] > 4 && b[2] < layout.w - 4 && b[1] > 4 && b[3] < layout.h - 4 && !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
	const showing = (id) => (spin.labels.get(id) || { a: 0 }).a > 0.5;
	pts.sort((a, b) => Number(showing(b.c.id)) - Number(showing(a.c.id)) || b.area - a.area);
	const placed = new Map(); // id -> left
	for (const q of pts) {
		if (q.face < 0.45) continue;
		const w = textW(S.label(q.c)), prev = spin.labels.get(q.c.id);
		const right = [q.x + 6, q.y - lh / 2, q.x + 8 + w, q.y + lh / 2], left = [q.x - 8 - w, q.y - lh / 2, q.x - 6, q.y + lh / 2];
		const order = /** @type {[number[], boolean][]} */ (prev && prev.left ? [[left, true], [right, false]] : [[right, false], [left, true]]);
		const ok = order.find(([b]) => clear(b));
		if (!ok) continue;
		taken.push(ok[0]);
		placed.set(q.c.id, ok[1]);
	}
	// dots
	ctx.lineWidth = 1.1;
	for (const q of pts) {
		ctx.globalAlpha = q.face;
		ctx.beginPath();
		ctx.arc(q.x, q.y, 2.4, 0, TAU);
		ctx.fillStyle = COL.dot;
		ctx.fill();
		ctx.strokeStyle = COL.ring;
		ctx.stroke();
	}
	// names, faded in and out
	ctx.textBaseline = 'middle';
	ctx.lineJoin = 'round';
	let fading = false;
	for (const q of pts) {
		const id = q.c.id, prev = spin.labels.get(id) || { a: 0, left: false };
		const want = placed.has(id);
		const a = prev.a + ((want ? 1 : 0) - prev.a) * Math.min(1, dt * 5);
		if (want ? a < 0.99 : a >= 0.02) fading = true;
		const lab = { a, left: want ? placed.get(id) : prev.left };
		if (a < 0.02) {
			spin.labels.delete(id);
			continue;
		}
		spin.labels.set(id, lab);
		ctx.globalAlpha = a * q.face;
		ctx.textAlign = lab.left ? 'right' : 'left';
		const x = lab.left ? q.x - 7 : q.x + 7;
		ctx.lineWidth = 3;
		ctx.strokeStyle = COL.labelHalo;
		ctx.strokeText(S.label(q.c), x, q.y);
		ctx.fillStyle = COL.ring;
		ctx.fillText(S.label(q.c), x, q.y);
	}
	// names whose capital went round the back
	const front = new Set(pts.map((q) => q.c.id));
	for (const id of spin.labels.keys()) if (!front.has(id)) spin.labels.delete(id);
	ctx.globalAlpha = 1;
	ctx.textAlign = 'left';
	return fading;
}

/* ---------------- keyboard ---------------- */
document.addEventListener('keydown', (e) => {
	if (pendingConfirm) {
		if (e.key === 'Escape') closeConfirm(false);
		return;
	}
	if (dialog) {
		// (Preferences, Keys or a card is up: Esc closes it, and the map's keys wait)
		if (e.key === 'Escape') {
			e.preventDefault();
			setDialog(null);
		}
		return;
	}
	const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
	if (spin.on) {
		// while the globe spins: S goes faster, Space pauses, Esc stops it, + and − zoom; nothing else
		const f = free();
		const plain = !e.metaKey && !e.ctrlKey && !e.altKey;
		if (e.key === 'Escape') stopSpin();
		else if ((e.key === 's' || e.key === 'S') && plain) spinKey();
		else if (e.key === ' ' && plain) {
			if (!e.repeat) pauseSpin(); // held down, it doesn't flicker between paused and turning
		}
		else if (e.key === '+' || e.key === '=') zoomAround(f.cx, f.cy, 1.25);
		else if (e.key === '-' || e.key === '_') zoomAround(f.cx, f.cy, 1 / 1.25);
		else return;
		e.preventDefault();
		return;
	}
	if (e.key === 'Escape') {
		// Esc, one step at a time, in the same order as the 3D atlases: close what is open (an explanation, a phone's
		// sheet), clear what is selected (the country in Explore, the name on a country clicked after a round), leave
		// clean view, then go back to the region
		if (helpFor) closeHelp();
		else if (sheetOpen()) setSheet(null);
		else if (!typing && studySelected()) clearStudySelection();
		else if (!typing && review && callout) setCallout(null);
		else if (state.clean) setClean(false);
		else if (!typing) {
			frameRegion();
			sound.play('zoom');
		}
		return;
	}
	if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
	const f = free();
	// (the arrow towards Next: right, or left in a language written right to left, where Next stands on the left)
	const fwd = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
	if (e.key === fwd) studyStep(1);
	else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') studyStep(-1);
	else if (/^[0-9]$/.test(e.key)) {
		const k = ZOOM_KEYS[(Number(e.key) + 9) % 10];
		if (k) {
			frameArea(k);
			sound.play('zoom');
		}
	} else if (e.key === '+' || e.key === '=') zoomAround(f.cx, f.cy, 1.7);
	else if (e.key === '-' || e.key === '_') zoomAround(f.cx, f.cy, 1 / 1.7);
	else if (e.key === 'g' || e.key === 'G') {
		setView(state.view === 'globe' ? 'map' : 'globe');
		sound.play('zoom');
	}
	else if (e.key === 'v' || e.key === 'V') setVoice(!voice.on);
	else if (e.key === 'c' || e.key === 'C') setClean(!state.clean);
	else if (e.key === 'r' || e.key === 'R') {
		frameRegion();
		sound.play('zoom');
	} else if (e.key === 'm' || e.key === 'M') setSound(!soundOn(), true);
	else if (e.key === 'l' || e.key === 'L') {
		if (!$('namesBtn').disabled) setNames(!state.names, true);
	}
	else if (e.key === '?') setDialog('keys');
	else if (e.key === 'i' || e.key === 'I') setPins(!state.pins); // Images mode (in the Keys window, not in the key hints)
	else if (e.key === 's' || e.key === 'S') spinKey(); // the hidden spinning globe (globe view only; not listed either)
	else return;
	e.preventDefault();
});

/* ---------------- voice commands ---------------- */
// Say a place: a region ("Europe"), a subregion or area ("West Africa", "Caribbean"), any country ("Japan"),
// "globe" / "flat map", "zoom in" / "zoom out", or "world". A command only fires when the whole
// phrase is a command. Capitals aren't commands, so voice can't answer a question for you.
// World Waters: any water too ("Danube", "Mediterranean"), but not during a round, where its name is the answer.
// A country keeps its own name ("Niger", "Chad"); its river or lake is "Niger River", "Lake Chad".
// Uses the browser's own speech recognition (Chrome, Edge, Safari; not Firefox).
const AREA_WORDS = {
	world: ['world', 'whole world', 'the world', 'earth', 'everything', 'whole map'],
	europe: ['europe'],
	asia: ['asia'],
	'north-america': ['north america'],
	'south-america': ['south america'],
	africa: ['africa'],
	oceania: ['oceania', 'australasia'],
	caribbean: ['caribbean', 'caribbean islands', 'west indies', 'carribean'],
	'middle-east': ['middle east', 'mideast', 'near east'],
	pacific: ['pacific', 'pacific islands', 'south pacific', 'pacific ocean'],
	'central-america': ['central america'],
	'north-central-america': ['north and central america', 'north central america', 'north america and central america'],
	'northern-europe': ['northern europe', 'north europe'],
	'southern-europe': ['southern europe', 'south europe'],
	'south-central-asia': ['south and central asia', 'south central asia', 'southern and central asia', 'central and south asia'],
	'australia-melanesia': ['australia and melanesia', 'australia melanesia'],
	'micronesia-polynesia': ['micronesia and polynesia', 'micronesia polynesia'],
	'lesser-antilles': ['lesser antilles', 'eastern caribbean', 'windward islands', 'leeward islands'],
	'southeast-asia': ['southeast asia', 'south east asia'],
	'east-asia': ['east asia', 'far east'],
	'south-asia': ['south asia', 'indian subcontinent'],
	'central-asia': ['central asia', 'the stans'],
	'persian-gulf': ['persian gulf', 'gulf', 'arabian gulf', 'gulf states'],
	balkans: ['balkans', 'balkan'],
	scandinavia: ['scandinavia', 'nordics', 'nordic countries'],
	'western-europe': ['western europe', 'west europe'],
	'eastern-europe': ['eastern europe', 'east europe'],
	'north-africa': ['north africa', 'northern africa'],
	'west-africa': ['west africa', 'western africa'],
	'central-africa': ['central africa'],
	'east-africa': ['east africa', 'eastern africa', 'horn of africa'],
	'southern-africa': ['southern africa'],
	polynesia: ['polynesia'],
	melanesia: ['melanesia'],
	'micronesia-region': ['micronesia region', 'micronesian islands'],
};
const COUNTRY_WORDS = {
	USA: ['usa', 'us', 'america', 'united states of america', 'the states'],
	GBR: ['uk', 'britain', 'great britain', 'england', 'scotland', 'wales', 'united kingdom'],
	CZE: ['czech republic'],
	CIV: ['ivory coast', 'cote divoire', 'cote d ivoire'],
	COD: ['democratic republic of the congo', 'drc', 'congo kinshasa', 'dr congo', 'democratic republic of congo'],
	COG: ['congo', 'republic of congo', 'congo brazzaville'],
	MMR: ['burma'],
	SWZ: ['swaziland'],
	TLS: ['east timor'],
	NLD: ['holland'],
	MKD: ['macedonia'],
	CPV: ['cape verde'],
	VAT: ['vatican', 'holy see'],
	FSM: ['federated states of micronesia'],
	ARE: ['uae', 'emirates'],
	KOR: ['korea'],
	RUS: ['russian federation'],
	TUR: ['turkey', 'turkiye'],
	BIH: ['bosnia'],
	TTO: ['trinidad'],
	ATG: ['antigua'],
	KNA: ['saint kitts', 'st kitts'],
	VCT: ['saint vincent', 'st vincent'],
	LCA: ['st lucia'],
	STP: ['sao tome'],
	PSX: ['palestinian territories', 'west bank'],
	CAF: ['central african republic', 'car'],
	SLB: ['solomons'],
	MHL: ['marshalls'],
	NZL: ['nz'],
	PNG: ['png'],
	DOM: ['dominican republic'],
	PHL: ['philippines'],
};
const voiceForm = (s) => norm(s).replace(/s$/, '');
const VOICE_LOOKUP = new Map();
function buildVoice() {
	for (const [k, list] of Object.entries(AREA_WORDS)) for (const w of list) VOICE_LOOKUP.set(voiceForm(w), { area: k });
	if (W) for (const w of WATERS) for (const f of nameForms(w)) VOICE_LOOKUP.set(voiceForm(f), { water: w.id }); // (voice is English)
	if (C) for (const c of CITIES) for (const f of cityNames(c)) VOICE_LOOKUP.set(voiceForm(f), { city: c.id });
	for (const c of COUNTRIES) VOICE_LOOKUP.set(voiceForm(c.name), { country: c.id });
	for (const [id, list] of Object.entries(COUNTRY_WORDS)) for (const w of list) VOICE_LOOKUP.set(voiceForm(w), { country: id });
	for (const w of ['globe', 'the globe', '3d', 'three d', 'globe view', 'sphere', 'ball']) VOICE_LOOKUP.set(voiceForm(w), { view: 'globe' });
	for (const w of ['map', 'flat map', 'flat', '2d', 'two d', 'map view', 'flat view']) VOICE_LOOKUP.set(voiceForm(w), { view: 'map' });
	for (const w of ['zoom out', 'back', 'reset view', 'reset']) VOICE_LOOKUP.set(voiceForm(w), { zoom: 'out' });
	for (const w of ['zoom in', 'closer', 'zoom closer']) VOICE_LOOKUP.set(voiceForm(w), { zoom: 'in' });
}
const VOICE_FILLER = new Set(['ok', 'okay', 'um', 'uh', 'so', 'now', 'and', 'hey', 'alright']);
const VOICE_PREFIX = new Set(['zoom', 'in', 'on', 'to', 'into', 'onto', 'show', 'me', 'go', 'view', 'look', 'at', 'focus', 'the', 'take', 'switch', 'fly', 'move']);
function parseVoice(raw) {
	const w = String(raw).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z\s']/g, ' ').split(/\s+/).filter(Boolean); // accents off first: "Türkiye"
	while (w.length && VOICE_FILLER.has(w[0])) w.shift();
	while (w.length && (w[w.length - 1] === 'please' || w[w.length - 1] === 'thanks')) w.pop();
	if (!w.length) return null;
	const direct = VOICE_LOOKUP.get(voiceForm(w.join(' ')));
	if (direct) return direct;
	while (w.length > 1 && VOICE_PREFIX.has(w[0])) w.shift();
	if (w.length > 1 && w[w.length - 1] === 'view') w.pop();
	return VOICE_LOOKUP.get(voiceForm(w.join(' '))) || null;
}
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
const VOICE_ONE_SHOT = /^((?!chrome|chromium|crios|android|edg|fxios).)*safari/i.test(navigator.userAgent);
const voice = { on: false, rec: null, startedAt: 0, gotResult: false, quickEnds: 0, fired: new Map(), steady: 0, restart: 0 };
function voiceStatus(text, kind) {
	const el = $('voiceHeard');
	el.textContent = text;
	el.className = 'voice-heard' + (kind ? ' ' + kind : '');
	el.hidden = !text;
}
function setVoice(on, reason) {
	if (on && !SpeechRec) {
		toast(t('voice_need'), 'bad');
		return;
	}
	voice.on = on;
	$('voiceBtn').setAttribute('aria-pressed', String(on));
	clearTimeout(voice.restart);
	clearTimeout(voice.steady);
	if (on) {
		voice.quickEnds = 0;
		voiceStatus(t('voice_listening'));
		voiceStart();
	} else {
		const rec = voice.rec;
		voice.rec = null;
		if (rec) {
			try {
				rec.abort();
			} catch (e) {
				/* already stopped */
			}
		}
		voiceStatus(reason || '', reason ? 'bad' : '');
		if (reason && (state.clean || narrow())) toast(reason, 'bad');
	}
}
function voiceStart() {
	if (!voice.on || voice.rec || document.hidden) return;
	const rec = new SpeechRec();
	rec.lang = /^en\b/i.test(navigator.language || '') ? navigator.language : 'en-US';
	rec.continuous = !VOICE_ONE_SHOT;
	rec.interimResults = true;
	rec.maxAlternatives = 3;
	voice.rec = rec;
	voice.fired = new Map();
	voice.startedAt = performance.now();
	voice.gotResult = false;
	rec.onresult = (e) => {
		if (voice.rec === rec) onVoiceResult(e, rec);
	};
	rec.onerror = (e) => {
		if (voice.rec !== rec) return;
		const stop = {
			'not-allowed': t('voice_not_allowed'),
			'service-not-allowed': t('voice_service'),
			'audio-capture': t('voice_no_mic'),
			'language-not-supported': t('voice_lang'),
		}[e.error];
		if (stop) {
			setVoice(false, stop);
			return;
		}
		if (e.error === 'network') voiceStatus(t('voice_network'), 'bad');
	};
	rec.onend = () => {
		if (voice.rec !== rec) return;
		voice.rec = null;
		if (!voice.on) return;
		const quick = !voice.gotResult && performance.now() - voice.startedAt < 1500;
		voice.quickEnds = quick ? voice.quickEnds + 1 : 0;
		voice.restart = setTimeout(voiceStart, quick ? Math.min(8000, 250 * 2 ** voice.quickEnds) : 60);
	};
	try {
		rec.start();
	} catch (err) {
		voice.rec = null;
		voice.restart = setTimeout(voiceStart, 500);
	}
}
function onVoiceResult(e, rec) {
	voice.gotResult = true;
	for (let i = e.resultIndex; i < e.results.length; i++) {
		const r = e.results[i];
		const alts = [];
		for (let j = 0; j < r.length; j++) alts.push(String(r[j].transcript || '').trim());
		const text = alts[0] || '';
		if (!text) continue;
		let cmd = null;
		for (const a of alts) if ((cmd = parseVoice(a))) break;
		const prev = voice.fired.get(i);
		clearTimeout(voice.steady);
		const same = (a, b) => a && b && JSON.stringify(a) === JSON.stringify(b);
		if (r.isFinal) {
			if (cmd && !same(prev, cmd)) voiceDo(cmd, text);
			else if (!cmd && !prev) voiceStatus(t('voice_not_cmd', { text }));
			voice.fired.set(i, cmd || prev || { none: true });
		} else if (!prev) {
			voiceStatus(t('voice_partial', { text }));
			if (cmd)
				voice.steady = setTimeout(() => {
					if (voice.rec === rec && !voice.fired.has(i)) {
						voice.fired.set(i, cmd);
						voiceDo(cmd, text);
					}
				}, 350);
		}
	}
}
function voiceDo(cmd, text) {
	if (pendingConfirm) return;
	let what;
	if (cmd.area) {
		frameArea(cmd.area);
		what = AREAS[cmd.area].label;
	} else if (cmd.water || cmd.city) {
		// (a water's or a city's name is the answer in a round: not then)
		const w = itemById(cmd.water || cmd.city);
		if (session && !review && state.mode !== 'study') {
			voiceStatus(t('voice_no_names', { text }), 'bad');
			return;
		}
		state.zoomArea = null;
		renderZoom();
		flyTo(W ? camForWater(w) : camForCity(w));
		what = itemName(w);
	} else if (cmd.country) {
		const c = BY_ID.get(cmd.country);
		if (S.namesAnswer && session && !review && state.mode !== 'study') {
			voiceStatus(t('voice_no_names', { text }), 'bad');
			return;
		}
		state.zoomArea = null;
		renderZoom();
		flyTo(camForCountry(c));
		what = c.name;
	} else if (cmd.view) {
		setView(cmd.view);
		what = cmd.view === 'globe' ? 'Globe' : 'Flat map';
	} else if (cmd.zoom === 'in') {
		const f = free();
		zoomAround(f.cx, f.cy, 1.8);
		what = 'Zoom in';
	} else {
		frameRegion();
		what = regionLabel();
	}
	if (!cmd.zoom) sound.play('zoom');
	voiceStatus(t('voice_did', { text, view: what }), 'ok');
	if (state.clean || narrow()) toast(what);
}
$('voiceBtn').addEventListener('click', () => setVoice(!voice.on));
// names of oceans, seas, lakes and rivers on the map: on/off (L)
function setNames(on, announce) {
	state.names = on;
	store.set('waterNames', on);
	$('namesBtn').setAttribute('aria-pressed', String(on));
	invalidate();
	if (announce) toast(on ? t('names_on') : t('names_off'));
}
$('namesBtn').setAttribute('aria-pressed', String(state.names));
$('namesBtn').addEventListener('click', () => setNames(!state.names));
document.addEventListener('visibilitychange', () => {
	if (!document.hidden && voice.on && !voice.rec) voiceStart();
});

/* ---------------- language ---------------- */
// /js/language.js picked it (a ?lang= link, then the one picked in this tool, then the one picked last on the site, then
// the browser's) and runs the menu; the page's fixed text (data-i18n) follows it. Voice answers are English only.

// the credit line says where the names come from, in a language other than English
function namesCredit() {
	if (lang() !== 'en') document.querySelector('.credit').append(' ' + t('names_credit'));
}
function onLanguage() {
	namesCredit();
	if (items().length) checkAnswer = makeChecker(S, items());
	renderRail();
	renderZoom();
	renderAll();
	if (callout) {
		const c = itemById(callout.id);
		if (c && !review) calloutFor(c);
		else if (c) setCallout(c.id, S.callout(c).title, S.callout(c).sub, S.callout(c).flag);
	}
	$('search').dispatchEvent(new Event('input'));
	renderKnow();
	if (dialog === 'start') startLines();
	if (dialog === 'keys') renderKeys();
	baseDirty = true;
	invalidate();
	resize();
}

/* ---------------- sizing ---------------- */
function resize() {
	fitFlanks();
	const ins = measureInsets();
	const sizeChanged = ins.w !== layout.w || ins.h !== layout.h;
	const sameArea = !sizeChanged && ['top', 'bottom', 'left', 'right'].every((k) => Math.abs(ins[k] - layout[k]) < 1);
	Object.assign(layout, ins);
	if (sizeChanged) sizeCanvases();
	fitName();
	if (sameArea) return;
	computeMapBase();
	constrain();
	updateProj();
	if (sizeChanged && COUNTRIES.length) {
		// setting a canvas's size wipes it: draw again straight away so nothing blinks
		baseDirty = false;
		drawBase();
		drawFx(performance.now());
	}
	invalidate();
}
window.addEventListener('resize', resize);
if (window.ResizeObserver) {
	let r = 0;
	const ro = new ResizeObserver(() => {
		cancelAnimationFrame(r);
		r = requestAnimationFrame(resize);
	});
	['prompt', 'pMore', 'rail', 'viewCard', 'panel'].forEach((id) => ro.observe($(id))); // (pMore: the dark bar reaches under it)
	ro.observe(document.querySelector('.dock'));
}

/* ---------------- boot ---------------- */
async function boot() {
	const bar = $('loadBar');
	const [countries, xlow, language, waters, cities] = await Promise.all([
		fetch(DATA + 'countries.json').then((r) => {
			if (!r.ok) throw new Error('HTTP ' + r.status);
			return r.json();
		}),
		fetch(DATA + 'map-xlow.json').then((r) => {
			if (!r.ok) throw new Error('HTTP ' + r.status);
			return r.json();
		}),
		SiteLanguage.open({ layers: [{ text: EN, files: new URL('lang/', import.meta.url) }], prefix: S.key }),
		// World Waters: its waters, the shapes light enough to load with the page (waters-high.json comes after)
		W
			? fetch(WATER_DATA + 'waters.json').then((r) => {
				if (!r.ok) throw new Error('HTTP ' + r.status);
				return r.json();
			})
			: null,
		// World Cities: its cities
		C
			? fetch(CITY_DATA + 'cities.json').then((r) => {
				if (!r.ok) throw new Error('HTTP ' + r.status);
				return r.json();
			})
			: null,
	]);
	bar.value = 0.8;
	COUNTRIES = countries;
	for (const c of COUNTRIES) BY_ID.set(c.id, c);
	useLanguage(language);
	if (W) useWaters(waters);
	if (C) useCities(cities);
	checkAnswer = makeChecker(S, items());
	namesCredit();
	language.onChange(onLanguage);
	LOD.xlow = useTopology(xlow);
	buildMeta(LOD.xlow);
	buildVoice();
	renderRail();
	renderZoom();
	renderSegs();
	setCardSize(shared.get('cardScale', 1), false);
	resize();
	if (W) {
		const box = boxRound(partsOf(state.region).map((k) => SEL_BOX[k] || null));
		Object.assign(cam, camForBox(box));
		state.zoomArea = box ? null : 'world';
	} else {
		const here = C ? regionOf(state.region) : state.region;
		Object.assign(cam, camForBox(boxRound(partsOf(here).map((k) => AREAS[k].box))));
		state.zoomArea = here.includes('+') ? null : here;
	}
	renderZoom();
	updateProj();
	$('loading').hidden = true;
	startSession();
	renderKnow();
	welcome();
	if (state.pins) loadPins();
	// the lakes, rivers and seas' names World Capitals, Countries and Flags draw (World Waters draws its own)
	if (!W) loadWater('low').catch(() => {});
	if (!W) loadSeas().catch(() => {});
	// more detail in the background
	const more = (name) =>
		fetch(`${DATA}map-${name}.json`)
			.then((r) => r.json())
			.then((t) => {
				LOD[name] = useTopology(t);
				invalidate();
			});
	more('low')
		.then(() => more('mid'))
		.then(() => refreshMeta(LOD.mid))
		.then(() => W && fetch(WATER_DATA + 'waters-high.json').then((r) => r.json()).then(useWatersHigh))
		.catch(() => {});
	if (location.hash === '#selftest') {
		window.__capitalAtlas = {
			state, cam, COUNTRIES, BY_ID, META, LOD, pickAt, setView, setMode, setFormat, startSession, submitAnswer, onMapClick, frameArea,
			parseVoice, checkAnswer, free, getSession: () => session, getStudy: () => study, getReview: () => review, setSheet, sheetOpen, setDialog, card, project: (ll) => projectPoint(proj, ll),
			camForCountry, screen, geoContains, bestFeats, waterAt, WATER, webZoom, getHoverIdx: () => hoverIdx, targetId, S,
			WATERS, WATER_BY_ID, LAYERS, camForWater, pickWater, bubbles: () => bubbles, openBubble, waterTitle, inScope,
			CITIES, CITY_BY_ID, camForCity, cityTitle,
			PINS, iconLL, setPins, removePin, setPinSize, pinRects: () => pinRects, loadPins, landMiddle,
			pinFromUrl: (url, id) => pinPicture(urlImage(url), id),
			spin, looping: () => !!raf, getMoving: () => moving,
			prof: (c, fast) => {
				Object.assign(cam, c);
				constrain();
				updateProj();
				moving = !!fast;
				slowDevice = !!fast;
				const t0 = performance.now();
				drawBase();
				const t1 = performance.now();
				drawFx(performance.now());
				const t2 = performance.now();
				// path building alone, no pixels
				const nul = { beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, arc() {} };
				const pth = geoPath(proj, nul), feats = LOD[lodName(proj)];
				const vis = visibleIndices(proj);
				let pts = 0;
				for (const i of vis) eachPoint(feats[i].geometry, () => pts++);
				for (const i of vis) pth(feats[i]);
				const t3 = performance.now();
				const r = { base: t1 - t0, fx: t2 - t1, pathOnly: t3 - t2, lod: lodName(proj), vis: vis.length, pts };
				moving = false;
				return r;
			},
			setCam: (c) => {
				Object.assign(cam, c);
				constrain();
				updateProj();
				drawBase();
				drawFx(performance.now());
			},
			flyNow: () => {
				if (fly) {
					fly.t0 = -1e9;
					stepFly(performance.now());
				}
			},
		};
	}
}
boot().catch((err) => {
	console.error(err);
	$('loadMsg').textContent = SiteLanguage.bootText('load_fail');
});
