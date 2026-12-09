// @ts-check
// States & Provinces: pick a country, then learn its first-level subdivisions on the map.
// One state object, one named action per control. The quiz rules are in core/session.js, the
// answer checking in core/answer.js, the drawing in map.js. Data: data/index.json (the countries)
// and data/sub/<ID>.json (one country, loaded when it's picked); the world's country shapes are
// the World Capitals map's own files, so the borders are the same.
// There's also World Capitals' Images mode (I, or the page opened with #images): Explore with your own pictures
// pinned to the regions (see "Images mode" below).
import { feature } from '../../capital-atlas/geo.js';
import { createMap, COL, rewind, mainCluster } from './map.js';
import { norm } from './core/answer.js';
import { newSession, current, finished, answerClick, answerType, giveUp, skip, summary, better, accuracy } from './core/session.js';
import { EN, t, useLanguage, language, unitName, unitForms, countryName, countryForms, placeName, lakeName, typeName, kindCount, kindWhich } from './text.js';

const $ = (id) => document.getElementById(id);
const saved = window.SiteProgress ? window.SiteProgress.tool('state-atlas') : { get: (k, d) => d, set() {} };
// The site's sounds (/js/sound.js): Glass, quick, as on World Capitals. On or off is the visitor's, for every tool: the
// Sound switch in the options, or M. A right answer is heard a little from the side of the map its region is on.
const sound = window.SiteSound ? window.SiteSound.kit('glass-quick') : { play() {} };
const soundOn = () => !!window.SiteSound && window.SiteSound.on;
const CONTINENTS = ['north-america', 'south-america', 'asia', 'europe', 'africa', 'oceania'];

const state = {
	countries: [], // [{ id, name, region, count, kind }]
	none: [], // countries with nothing to learn
	byId: new Map(),
	open: null, // the country being studied: { id, name, kind, units: [{ name, alts?, type? }] }
	mode: ['study', 'practice', 'test'].includes(saved.get('mode')) ? saved.get('mode') : 'study',
	format: saved.get('format') === 'type' ? 'type' : 'click',
	names: false, // Study: every name on the map
	clean: false, // clean view: the map and the name alone
	selected: null, // Study and review: the unit being looked at
	session: null,
	review: null, // the finished round: { sum, ms, best }
	flash: null, // { i, color, until }
	hover: null,
	startedAt: 0,
	collapsed: new Set(),
	pins: false, // Images mode: Explore, plus your own pictures pinned to the regions
	pinSize: 2, // which of PIN_SIZES the pictures are drawn at
};
// Images mode is part of Explore. It comes back after a reload if you left it on, and #images turns it on.
if (location.hash === '#images') {
	state.pins = true;
	state.mode = 'study';
	saved.set('mode', 'study');
	saved.set('imageMode', true);
} else state.pins = state.mode === 'study' && saved.get('imageMode', false) === true;
{
	const n = Number(saved.get('imageSize', 2));
	state.pinSize = Number.isFinite(n) ? Math.min(4, Math.max(0, Math.round(n))) : 2;
}
const loaded = new Map(); // country id -> its data

const narrow = () => window.innerWidth <= 900;
let spinning = false; // the hidden spinning globe (see "spinning globe" below)
const FADE_TOP = 0.5; // (how long the dark bar's fade is at the top, as a share of its length under the map)
function insets() {
	if (spinning) return { left: 0, right: 0, top: 0, bottom: 0 }; // it has the whole screen
	const pr = $('prompt').getBoundingClientRect();
	// (Gradient: the name stands on a dark bar that fades into the map. Under the map it fades in over a third of the window's
	// height, down to the top of the name; at the top it is dark down to the foot of the name and fades out over a
	// shorter run, so the top of the map stays clear)
	if (card.fade) {
		const under = !narrow() && card.place === 'bottom', run = Math.round(Math.min(520, Math.max(240, window.innerHeight * 0.36))), short = Math.round(run * FADE_TOP);
		card.fade.style.setProperty('--run', (under ? run : short) + 'px');
		card.fade.style.top = under ? Math.round(pr.top - run) + 'px' : '';
		card.fade.style.height = under ? '' : Math.round(pr.bottom + short) + 'px';
	}
	if (narrow()) return { left: 10, right: 10, top: Math.max(pr.bottom, $('stats').getBoundingClientRect().bottom) + 10, bottom: 74 }; // (the score is under the name on a phone)
	if (state.clean) return card.place === 'bottom' ? { left: 16, right: 16, top: 64, bottom: window.innerHeight - pr.top + 14 } : { left: 16, right: 16, top: pr.bottom + 14, bottom: 64 };
	// the panels at either side (#left is on the right in a right-to-left language)
	const [l, r] = [$('left').getBoundingClientRect(), $('right').getBoundingClientRect()].sort((a, b) => a.left - b.left);
	// (Preferences: the name under the map, with no card)
	if (card.place === 'bottom') return { left: l.right + 16, right: window.innerWidth - r.left + 16, top: 64, bottom: window.innerHeight - pr.top + 14 };
	return { left: l.right + 16, right: window.innerWidth - r.left + 16, top: pr.bottom + 14, bottom: 64 };
}
// The name card's size and its place, over the map or under it (Preferences): saved with the 3D atlases' (one
// setting for every atlas on the site). On a phone the place is the top.
const shared = window.SiteProgress ? window.SiteProgress.tool('atlas-engine') : saved;
const card = { scale: Math.min(2, Math.max(0.6, +shared.get('cardScale', 1) || 1)), place: shared.get('cardPlace', 'top') === 'bottom' ? 'bottom' : 'top', style: shared.get('cardStyleMaps', 'card') === 'flat' ? 'flat' : 'card' };
// (its style, Card or Gradient: 'flat' is no card, the name on a dark bar that fades into the map. Saved for the map
// tools apart from the 3D atlases, which start with Gradient; the map tools start with Card)

const view = {
	country: (c) => (!c.id ? COL.territory : state.open ? COL.other : state.byId.has(c.id) ? (state.hover && state.hover.country === c.id ? '#e2d8c0' : COL.land) : COL.landOff),
	fill(i) {
		const f = state.flash;
		if (f && f.i === i && performance.now() < f.until) return f.color;
		const s = state.session, shown = s || state.review;
		const r = shown && (state.review ? state.review.result : s.result).get(i);
		if (r) return r === 'ok' ? COL.ok : r === 'close' ? COL.close : COL.bad;
		return state.hover && state.hover.unit === i ? '#e2d8c0' : COL.land;
	},
	// the province lit up: the one being asked about (typing) or looked at. fill: washed blue all over;
	// in the results it keeps its right/wrong colour and only its edge lights
	lit() {
		const s = state.session;
		if (s && !state.review && s.format === 'type' && current(s) != null) return [{ i: current(s), fill: true }];
		return state.selected != null ? [{ i: state.selected, fill: !state.review }] : [];
	},
	callouts() {
		if (state.selected == null || !state.open) return [];
		if (state.session && !state.review) return [];
		return [{ i: state.selected, text: unitName(state.open.units[state.selected]) }];
	},
	names: () => state.names && state.mode === 'study' && !!state.open,
	// Images mode's pictures (map.js draws them; see "Images mode" below)
	pins() {
		if (!pinsOn()) return null;
		const units = state.open.units;
		return { size: PIN_SIZES[state.pinSize], sel: state.selected, has: (i) => PINS.has(units[i].id), tile: (i, px) => pinTile(PINS.get(units[i].id), px) };
	},
};

// The World Capitals map's other files, fetched when the map first wants them: its finer country
// shapes (zoomed in) and its lakes and rivers. A failed fetch only means the coarser picture stays.
const CAPITALS = '../capital-atlas/data/';
function fetchForMap(file) {
	fetch(CAPITALS + file + '.json')
		.then((r) => r.json())
		.then((t) => {
			if (file.startsWith('water-')) map.setWater(file.slice(6), feature(t, t.objects.lakes).features, feature(t, t.objects.rivers).features);
			else map.setWorldDetail(file.slice(4), feature(t, t.objects.land).features);
		})
		.catch(() => {});
}
const map = createMap({ canvas: $('map'), insets, view, onClick: clickMap, onHover: hoverMap, need: fetchForMap });

// -1 (left) to 1 (right): where a region is on the map, toned down
function panFor(i) {
	const pt = map.unitCentre(i), w = $('map').clientWidth;
	return pt && w ? Math.max(-1, Math.min(1, (2 * pt[0]) / w - 1)) * 0.6 : 0;
}

/* ---------- small helpers ---------- */
let toastTimer = 0;
function toast(msg, kind = '') {
	const t = $('toast');
	t.textContent = msg;
	t.className = 'toast show ' + kind;
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
let pulseTimer = 0;
function pulse(kind) {
	const p = $('prompt');
	p.classList.remove('is-ok', 'is-bad', 'is-close');
	p.classList.add('is-' + kind);
	clearTimeout(pulseTimer);
	pulseTimer = setTimeout(() => p.classList.remove('is-ok', 'is-bad', 'is-close'), 600);
}
function flash(i, color, ms = 700) {
	state.flash = { i, color, until: performance.now() + ms };
	map.invalidate();
	setTimeout(() => map.invalidate(), ms + 30);
}
const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const points = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
// (mode: the mode whose best is wanted; Explore has none of its own and shows the test's)
const bestKey = (mode = state.mode) => `${state.open.id}|${mode}|${state.format}`;

/* ---------- actions ---------- */
async function openCountry(id, { animate = true } = {}) {
	const meta = state.byId.get(id);
	if (!meta) return;
	setSheet(null);
	let data = loaded.get(id);
	if (!data) {
		$('pMeta').textContent = t('loading_country', { name: countryName(meta) });
		try {
			const res = await fetch(`data/sub/${id}.json`);
			if (!res.ok) throw new Error(String(res.status));
			data = await res.json();
		} catch (err) {
			toast(t('load_country_fail', { name: countryName(meta) }), 'bad');
			render();
			return;
		}
		const fc = feature(data.topology, data.topology.objects.units);
		fc.features.forEach((f, i) => {
			f.properties = { name: unitName(data.units[i]) };
			rewind(f);
		});
		data.features = fc.features;
		// what the view is fitted to: the country without one or two far-off units
		const main = mainCluster(fc.features);
		data.shape = main.shape;
		data.far = main.far;
		loaded.set(id, data);
	}
	state.open = data;
	state.selected = null;
	state.session = state.review = null;
	saved.set('country', id);
	if (state.pins) loadPins(id);
	if (location.hash !== '#selftest') history.replaceState(null, '', '#' + id);
	map.setUnits(data.features, id);
	render(); // first, so the prompt has its real height when the view is fitted under it
	const row = $('list').querySelector('button[aria-pressed="true"]');
	if (row) row.scrollIntoView({ block: 'nearest' });
	map.frame(data.shape, animate);
	if (state.mode !== 'study') startRound();
}
function closeCountry() {
	state.open = null;
	state.selected = null;
	state.session = state.review = null;
	saved.set('country', null);
	if (location.hash !== '#selftest') history.replaceState(null, '', location.pathname);
	map.setUnits([], null);
	render();
	map.frame(null);
}
// Esc with a country open: back to the whole globe. A round with answers already in it asks for a second press first,
// so one stray key doesn't throw a test away.
let leaveAsked = -Infinity;
function escCountry() {
	const s = state.session;
	const midRound = s && !state.review && (s.result.size > 0 || s.wrongNow);
	if (midRound && performance.now() - leaveAsked > 3000) {
		leaveAsked = performance.now();
		toast(t('esc_again'));
		return;
	}
	leaveAsked = -Infinity;
	sound.play('zoom');
	closeCountry();
}
function setMode(mode) {
	sound.play('mode');
	state.mode = mode;
	saved.set('mode', mode);
	if (mode !== 'study' && state.pins) {
		state.pins = false;
		saved.set('imageMode', false);
	}
	state.selected = null;
	state.session = state.review = null;
	if (state.open && mode !== 'study') startRound();
	else render();
}
function setFormat(format) {
	sound.play('mode');
	state.format = format;
	saved.set('format', format);
	if (state.open && state.mode !== 'study') startRound();
	else render();
}
// A country's regions as a round asks them: each with its names in the language in use as other answers
// (its English names always count)
const askable = (o) => o.units.map((u) => ({ ...u, alts: [...(u.alts || []), ...unitForms(u)] }));
function startRound(only = null) {
	state.session = newSession(askable(state.open), { mode: state.mode, format: state.format, only });
	state.review = null;
	state.selected = null;
	state.startedAt = performance.now();
	render();
	showCurrent();
}
function showCurrent() {
	const s = state.session;
	if (!s || finished(s)) return;
	if (s.format === 'type') {
		map.lookAt(current(s));
		$('answer').value = '';
		if (!narrow() || document.activeElement === $('answer')) $('answer').focus({ preventScroll: true });
	}
	map.invalidate();
}
function endRound() {
	const s = state.session, sum = summary(s), ms = performance.now() - state.startedAt;
	const all = saved.get('best', {});
	const mine = { score: sum.score, total: sum.total, ms: Math.round(ms) };
	const whole = sum.total === state.open.units.length; // a "practise the misses" round doesn't count as a best
	const isBest = whole && better(mine, all[bestKey()]), beaten = isBest && !!all[bestKey()];
	// the end of a round sounds better the better it went (nothing missed, two thirds or more, or less), and a best
	// beaten (not the first result here) adds a flourish
	sound.play('finish', sum.score === sum.total ? 'perfect' : sum.score >= (sum.total * 2) / 3 ? 'good' : 'rough');
	if (isBest && all[bestKey()]) setTimeout(() => sound.play('best'), 420);
	if (isBest) {
		all[bestKey()] = mine;
		saved.set('best', all);
	}
	state.review = { sum, ms, result: s.result, isBest, beaten, acc: accuracy(s) || 0, top: s.top };
	state.selected = null;
	render();
}
// "You know N of M" (under the best line, as in World Capitals): the regions of the open country whose last answer
// was right. Kept by each region's fixed id, so it survives renames, reforms and languages.
function recordKnown(target, right) {
	const known = saved.get('known', {}), id = state.open.units[target].id;
	if (!id || (known[id] === 1) === right) return;
	if (right) known[id] = 1;
	else delete known[id];
	saved.set('known', known);
}
function renderKnow() {
	const o = state.open, known = o ? saved.get('known', {}) : null;
	knowNow = o ? { n: o.units.filter((u) => known[u.id] === 1).length, m: o.units.length } : { n: 0, m: 0 };
	$('know').textContent = o ? t('progress', knowNow) : '';
}
let knowNow = { n: 0, m: 0 };
// Stream mode (/js/stream.js; on only in a browser where it was turned on at the site's /stream/): the round's numbers
// for the stream's overlay in OBS, the same ones the 3D atlases and World Capitals send. Sent after each render (the
// clock goes on by itself in the overlay; the score's own clock redraws on its own).
function streamOut() {
	if (!window.SiteStream || !SiteStream.on()) return;
	const s = state.session, rv = state.review, o = state.open, quiz = !!s && !!o && state.mode !== 'study';
	SiteStream.send({
		tool: 'state-atlas',
		mode: state.mode, set: o ? countryName(o) : '',
		done: quiz ? s.total - new Set(s.queue).size : 0, total: quiz ? s.total : 0, // (Learn: the ones settled; Test: the ones answered)
		accuracy: quiz && s.attempts ? s.correct / s.attempts : null,
		streak: quiz ? s.streak : 0, top: quiz ? s.top : 0,
		ms: quiz ? Math.max(0, Math.round(rv ? rv.ms : performance.now() - state.startedAt)) : 0,
		running: quiz && !rv,
		finished: !!rv, score: rv ? rv.sum.score : null,
		know: knowNow,
	});
}
// After any answer: feedback, then the next question or the results
function afterAnswer(res, pickedName) {
	const s = state.session, name = unitName(state.open.units[res.target]);
	// (an answer that settles the question: right, misspelled but right, or missed. A wrong try in Learn is a miss.)
	if (res.moved || res.outcome === 'wrong') recordKnown(res.target, res.outcome === 'ok' || res.outcome === 'close');
	const pan = { pan: panFor(res.target) };
	if (res.outcome === 'ok') {
		flash(res.target, COL.ok);
		pulse('ok');
		// (practice, after a wrong answer: the streak starts again, and finding it has its own sound)
		if (s.streak) sound.play('correct', s.streak, pan);
		else sound.play('found', 0, pan);
	} else if (res.outcome === 'close') {
		flash(res.target, COL.close);
		pulse('close');
		sound.play('close', s.streak, pan);
		toast(t('close_spelling', { name }), 'close');
	} else if (res.outcome === 'gaveup') {
		sound.play('skip');
		flash(res.target, COL.bad, 1100);
		map.lookAt(res.target);
		toast(t(s.format === 'type' ? 'its_name' : 'is_here', { name }), 'bad');
	} else {
		pulse('bad');
		sound.play('wrong');
		if (res.moved) {
			flash(res.target, COL.bad, 1100);
			toast(s.format === 'type' ? t('its_name', { name }) : t('marked_red', { picked: pickedName, name }), 'bad');
		} else toast(s.format === 'type' ? t('not_that_type') : t('not_that_click', { picked: pickedName }), 'bad');
	}
	if (finished(s)) endRound();
	else {
		render();
		if (res.moved) showCurrent();
	}
}
function clickMap(hit) {
	if (!hit) return;
	// the same words as World Capitals for a lake, and for land that is no country's (Greenland, Western Sahara)
	if (hit.lake != null) return toast(hit.lake ? t('lake_is', { name: lakeName(hit.lake) }) : t('a_lake'));
	if (hit.place) return toast(t('not_country', { name: hit.of && hit.of !== hit.place ? t('place_of', { name: placeName(hit.place), of: placeName(hit.of) }) : placeName(hit.place) }));
	if (hit.country) {
		if (state.open) return; // while a country is open, the rest of the world is just background
		sound.play('zoom');
		return openCountry(hit.country);
	}
	const i = hit.unit, s = state.session;
	if (s && !state.review) {
		if (s.format !== 'click') return;
		if (s.result.has(i) && s.result.get(i) !== 'bad' && current(s) !== i) return toast(t('already_done', { name: unitName(state.open.units[i]) }));
		const res = answerClick(s, i);
		if (res) afterAnswer(res, unitName(state.open.units[i]));
		return;
	}
	state.selected = state.selected === i ? null : i;
	render();
}
function hoverMap(hit) {
	// only what a click would pick lights up: a province, or a country on the world view (not a lake, nor land that is no country's)
	const live = hit && (hit.unit != null ? !(state.session && !state.review && state.session.format === 'type') : hit.country ? !state.open : false);
	const next = live ? hit : null;
	if (JSON.stringify(next) === JSON.stringify(state.hover)) return;
	state.hover = next;
	$('stage').classList.toggle('hovering', !!next);
	map.invalidate();
}
function submitTyped() {
	const s = state.session;
	if (!s || state.review) return;
	const res = answerType(s, $('answer').value);
	if (!res) return;
	if (res.outcome === 'empty') return doSkip();
	if (res.moved || res.outcome === 'wrong') $('answer').select();
	afterAnswer(res);
}
function doSkip() {
	const s = state.session;
	if (!s || state.review) return;
	if (!skip(s)) return toast(t('last_one'));
	render();
	showCurrent();
}
function doGiveUp() {
	const s = state.session;
	if (!s || state.review) return;
	afterAnswer(giveUp(s));
}
function studyStep(d) {
	if (!state.open || (state.session && !state.review)) return;
	const n = state.open.units.length;
	state.selected = state.selected == null ? (d > 0 ? 0 : n - 1) : (state.selected + d + n) % n;
	map.lookAt(state.selected);
	render();
}
// Clean view (the Clean view button, C): the map and the name alone, for showing or filming it. Esc, C or the
// button under the map leaves it.
function setClean(on) {
	state.clean = !!on;
	document.body.classList.toggle('clean', state.clean);
	if (state.clean) setSheet(null);
	closeHelp();
	renderPinBar(); // (Images mode's buttons go in clean view)
	fitFlanks();
	map.resize();
}
function setNames(on) {
	state.names = on;
	render();
}
function setSheet(which) {
	document.body.classList.toggle('sheet-countries', which === 'countries');
	document.body.classList.toggle('sheet-options', which === 'options');
}

/* ---------- Images mode ---------- */
// World Capitals' Images mode, for the regions: Explore with picture hooks. Pick a region, paste an image (from
// Google Images, say) and it's pinned to the middle of that region as a small square, the same size for every region,
// so a country fills up into a picture map to learn from. I turns it on and off (it's in the Keys window; #images
// opens the page in it); the Mode row shows "Images" while it's on, and Learn or Test leaves it. Pictures are cropped
// to a square, shrunk, and kept in this browser only (IndexedDB: too big for localStorage), each under its region's
// fixed id (USA.california), so it survives renames, reforms and languages. Only the open country's pictures are read
// in, so a few thousand of them cost nothing until their country is opened. Nothing is uploaded. Its words are English
// only, as on World Capitals.
const PIN_SIZES = [28, 36, 44, 56, 72]; // picture sizes on screen, in CSS pixels
const PIN_PX = 160; // saved pictures: a square this many pixels a side (sharp up to the biggest size on a 2x screen)
const PIN_BG = '#ffffff'; // behind see-through parts of a picture (a PNG cut-out sits on white, like on most image sites)
const PINS = new Map(); // region id -> { img, tile } (tile: the picture pre-drawn at the current size)
const PASTE_KEY = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '') ? '⌘V' : 'Ctrl+V';

const pinDb = (() => {
	let opening = null;
	const open = () =>
		opening ||
		(opening = new Promise((resolve, reject) => {
			if (!window.indexedDB) return reject(new Error('no IndexedDB'));
			const rq = indexedDB.open('ss1.state-atlas', 1);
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
		// one country's pictures: every id starts with the country's code and a dot (USA.california)
		country: (cid) =>
			run('readonly', (st) => {
				const rows = [];
				st.openCursor(IDBKeyRange.bound(cid + '.', cid + '.￿')).onsuccess = (e) => {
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

// A country's pictures, read in the first time it's open in Images mode
const pinsRead = new Map(); // country id -> the promise of its pictures
function loadPins(cid) {
	if (!pinsRead.has(cid)) {
		pinsRead.set(cid, pinDb
			.country(cid)
			.then(async (rows) => {
				for (const [id, blob] of rows) {
					if (PINS.has(id)) continue;
					try {
						PINS.set(id, { img: await blobImage(blob), tile: null });
					} catch (e) {
						/* an unreadable picture: leave it out */
					}
				}
			})
			.catch(() => pinsRead.delete(cid)) // (no IndexedDB here, or it failed: try again next time)
			.then(() => {
				if (state.open && state.open.id === cid) {
					renderPrompt();
					map.invalidate();
				}
			}));
	}
	return pinsRead.get(cid);
}
function pinsOn() {
	return state.pins && !!state.open && state.mode === 'study' && !spinning;
}
const selectedPinId = () => (pinsOn() && state.selected != null && !state.session ? state.open.units[state.selected].id : null);
// Pin a picture (a promise of a loaded <img>) to a region of the open country: the one selected when the paste or drop happened
async function pinPicture(source, id = selectedPinId()) {
	const o = state.open, u = id && o ? o.units.find((x) => x.id === id) : null;
	if (!u || !source) {
		if (source) source.catch(() => {});
		toast(u ? 'That wasn’t an image.' : 'Pick a region first.', 'bad');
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
	const replaced = PINS.has(id);
	PINS.set(id, { img, tile: null });
	toast(replaced ? `New image for ${unitName(u)}.` : `Image pinned to ${unitName(u)}.`, 'ok');
	pinDb.put(id, blob).catch(() => toast('This browser won’t save images (a private window?), so it’ll be gone after a reload.', 'bad'));
	renderPrompt();
	map.invalidate();
}
function removePin(id = selectedPinId()) {
	if (!id || !PINS.has(id)) return;
	PINS.delete(id);
	pinDb.del(id).catch(() => {});
	const u = state.open && state.open.units.find((x) => x.id === id);
	toast(u ? `Image removed from ${unitName(u)}.` : 'Image removed.');
	renderPrompt();
	map.invalidate();
}
async function pasteFromButton() {
	const id = selectedPinId();
	if (!id) return toast('Pick a region first.', 'bad');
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
// I, or the Images button in the Mode row while it's on. In the middle of a round, a second press first (the round is
// thrown away), as Esc asks.
let pinsAsked = -Infinity;
function setPins(on) {
	if (on === state.pins) return;
	const s = state.session;
	if (on && s && !state.review && (s.result.size > 0 || s.wrongNow) && performance.now() - pinsAsked > 3000) {
		pinsAsked = performance.now();
		return toast('Press I again to leave this round for Images.');
	}
	pinsAsked = -Infinity;
	state.pins = on;
	saved.set('imageMode', on);
	if (on) {
		if (state.open) loadPins(state.open.id);
		if (state.mode !== 'study') setMode('study');
		else render();
		toast(narrow() ? 'Images: tap a region, then paste or upload a picture for it.' : `Images: pick ${state.open ? 'a region' : 'a country, then a region'}, then paste a picture onto it (${PASTE_KEY}). Press I to leave.`);
	} else {
		render();
		toast('Images off.');
	}
}
function setPinSize(d) {
	const n = Math.min(PIN_SIZES.length - 1, Math.max(0, state.pinSize + d));
	if (n === state.pinSize) return;
	state.pinSize = n;
	saved.set('imageSize', n);
	renderPinBar();
	map.invalidate();
}
// The row of buttons in the name card, while Images mode has a country open (not in clean view: Ctrl+V still works
// there). It stays while no region is picked (Paste and Upload greyed out), so the card doesn't change height with
// every click; when it comes or goes, the map is fitted round the card again.
let pinBarShown = false;
function renderPinBar() {
	const show = pinsOn() && !state.clean, id = selectedPinId();
	$('pinBar').hidden = !show;
	$('pinPaste').disabled = $('pinUpload').disabled = !id;
	$('pinRemove').hidden = !(id && PINS.has(id));
	$('pinSmaller').disabled = state.pinSize === 0;
	$('pinBigger').disabled = state.pinSize === PIN_SIZES.length - 1;
	if (show !== pinBarShown) {
		pinBarShown = show;
		map.resize();
	}
}
// A region's picture, drawn once at the size wanted (px: device pixels) and drawn again when the size changes
function pinTile(pin, px) {
	if (pin.tile && pin.tile.px === px) return pin.tile.cv;
	const cv = document.createElement('canvas');
	cv.width = cv.height = px;
	const t = cv.getContext('2d');
	t.beginPath();
	t.roundRect(0, 0, px, px, px * 0.22);
	t.clip();
	t.imageSmoothingQuality = 'high';
	t.drawImage(pin.img, 0, 0, px, px);
	pin.tile = { px, cv };
	return cv;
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
	if (!state.pins || spinning || dialog || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
	e.preventDefault();
	if (!state.open) return toast('Pick a country, then a region.', 'bad');
	const source = imageFromTransfer(e.clipboardData);
	if (!source) return toast('There’s no image on the clipboard. Right-click a picture and choose Copy image first.', 'bad');
	pinPicture(source);
});
// Drag a picture onto a region (from your computer, or from another page where the site allows it)
window.addEventListener('dragover', (e) => {
	if (!pinsOn() || dialog) return;
	e.preventDefault();
	e.dataTransfer.dropEffect = 'copy';
	hoverMap(map.pick(e.clientX, e.clientY));
});
window.addEventListener('drop', (e) => {
	if (!pinsOn() || dialog) return;
	e.preventDefault();
	const hit = map.pick(e.clientX, e.clientY);
	let id = selectedPinId();
	if (hit && hit.unit != null) {
		state.selected = hit.unit;
		id = state.open.units[hit.unit].id;
		render();
	}
	pinPicture(imageFromTransfer(e.dataTransfer), id);
});

/* ---------- drawing the page ---------- */
function renderList() {
	const q = norm($('search').value).replace(/ /g, '');
	const frag = document.createDocumentFragment();
	for (const key of CONTINENTS) {
		const label = t('continent.' + key);
		const all = state.countries.filter((c) => c.region === key);
		// found by its name in the language in use or in English; listed by the name shown
		const rows = all
			.filter((c) => !q || [c.name, ...countryForms(c)].some((n) => norm(n).replace(/ /g, '').includes(q)))
			.sort((a, b) => countryName(a).localeCompare(countryName(b), language().locale));
		if (!rows.length) continue;
		const shut = !q && state.collapsed.has(key);
		const h = document.createElement('h3');
		const hb = document.createElement('button');
		hb.type = 'button';
		hb.dataset.group = key;
		hb.setAttribute('aria-expanded', String(!shut));
		hb.innerHTML = `<span>${label}</span><em>${rows.length}${shut ? ' ▸' : ''}</em>`;
		h.append(hb);
		frag.append(h);
		if (shut) continue;
		const ul = document.createElement('ul');
		for (const c of rows) {
			const li = document.createElement('li'), b = document.createElement('button');
			b.type = 'button';
			b.dataset.id = c.id;
			b.setAttribute('aria-pressed', String(!!state.open && state.open.id === c.id));
			const name = document.createElement('span'), n = document.createElement('em');
			name.textContent = countryName(c);
			n.textContent = c.count;
			b.append(name, n);
			li.append(b);
			ul.append(li);
		}
		frag.append(ul);
	}
	if (!q && state.none.length) {
		const p = document.createElement('p');
		p.className = 'none';
		p.textContent = t('nothing_in', { names: language().join(state.none.map(countryName)) });
		frag.append(p);
	}
	if (!frag.childNodes.length) {
		const p = document.createElement('p');
		p.className = 'none';
		p.textContent = t('no_match');
		frag.append(p);
	}
	$('list').replaceChildren(frag);
}
function renderPrompt() {
	const o = state.open, s = state.session, rv = state.review;
	const quiz = !!s && !rv;
	renderPinBar();
	$('answerForm').hidden = !(quiz && s.format === 'type');
	$('quizRow').hidden = !quiz;
	$('review').hidden = !rv;
	$('pBar').hidden = !o; // (in a country: how far through the round, or in Explore through its regions)
	$('prevBtn').hidden = $('nextBtn').hidden = !o || quiz || !!rv; // (Explore only, as in the other atlases)
	$('prompt').classList.toggle('stepping', !!o && !quiz && !rv);
	if (!o) {
		const total = state.countries.reduce((n, c) => n + c.count, 0);
		$('pEyebrow').textContent = t('title');
		$('pName').textContent = t('pick_country');
		$('pMeta').textContent = state.countries.length
			? t('overview', { countries: state.countries.length, regions: total.toLocaleString(language().locale), how: t(narrow() ? 'overview_narrow' : 'overview_wide') })
			: t('loading');
		return;
	}
	$('pEyebrow').textContent = t('eyebrow', { mode: state.pins ? 'Images' : t('mode_' + state.mode), country: countryName(o) });
	// The result of a round stands in the name's place, as in the other atlases (the map, coloured by how it went,
	// stays in view): the score, the time, the accuracy and the longest streak, and whether a best was beaten (not
	// the first result here). The name's own lines make way (.prompt.is-review); the score boxes go back to nothing.
	$('prompt').classList.toggle('is-review', !!rv);
	document.body.classList.toggle('reviewing', !!rv);
	$('rBest').hidden = !(rv && rv.beaten);
	if (rv) {
		$('pEyebrow').textContent = `${t(state.mode === 'test' ? 'test_complete' : 'set_learned')} · ${countryName(o)}`;
		$('rScore').textContent = points(rv.sum.score);
		$('rTotal').textContent = `/ ${rv.sum.total}`;
		$('rTime').textContent = clock(rv.ms);
		$('rAcc').textContent = rv.acc + '%';
		$('rStreak').textContent = rv.top;
		const hint = t('click_region');
		$('rHint').textContent = hint.charAt(0).toLocaleUpperCase(language().locale) + hint.slice(1) + '.';
		$('rOk').textContent = rv.sum.ok;
		$('rClose').textContent = rv.sum.close;
		$('rCloseKey').hidden = !rv.sum.close;
		$('rBad').textContent = rv.sum.bad;
		$('missedBtn').hidden = !rv.sum.missed.length;
		if (state.selected != null) $('pName').textContent = unitName(o.units[state.selected]);
		return;
	}
	if (quiz) {
		const i = current(s), done = s.total - new Set(s.queue).size;
		$('pName').textContent = s.format === 'click' ? unitName(o.units[i]) : kindWhich(o.kind, o.id);
		$('pMeta').textContent = `${t('n_of', { i: Math.min(done + 1, s.total), n: s.total })} · ${t(s.format === 'click' ? 'how_click' : 'how_type')}`;
		$('pBarFill').style.width = `${(100 * done) / s.total}%`;
		return;
	}
	$('pBarFill').style.width = `${state.selected == null ? 0 : (100 * (state.selected + 1)) / o.units.length}%`;
	if (state.pins) {
		// Images mode: how many of the country's regions have a picture (the words are English only, as on World Capitals)
		const have = o.units.filter((u) => PINS.has(u.id)).length;
		$('pName').textContent = state.selected == null ? kindCount(o.kind, o.units.length, o.id) : unitName(o.units[state.selected]);
		$('pMeta').textContent = state.selected == null
			? `${have} of ${o.units.length} with images`
			: `${state.selected + 1} of ${o.units.length} · ${have} with images${narrow() ? '' : ` · ${PASTE_KEY} pastes onto this one`}`;
		return;
	}
	if (state.selected == null) {
		$('pName').textContent = kindCount(o.kind, o.units.length, o.id);
		const far = o.far.map((i) => unitName(o.units[i])).sort((a, b) => a.localeCompare(b, language().locale));
		$('pMeta').textContent = far.length
			? t('far_off', { n: far.length, names: language().join(far) })
			: '\u00a0'; // (no instruction: the arrows are beside the card)
	} else {
		const u = o.units[state.selected], shown = unitName(u);
		// its other names: the English one where another language's is shown, then the map data's
		const also = [...new Set([u.name, ...(u.alts || [])])].filter((n) => norm(n) !== norm(shown)).slice(0, 2);
		$('pName').textContent = shown;
		$('pMeta').textContent = [t('n_of', { i: state.selected + 1, n: o.units.length }), typeName(u.type), also.length ? t('also', { names: also.join(', ') }) : ''].filter(Boolean).join(' · ');
	}
}
function renderStats() {
	const s = state.session, rv = state.review;
	$('stats').classList.toggle('is-off', !s || !!rv); // (the score stays where it is in Explore, greyed out; and while a result shows, its numbers are in the result block)
	if (!s || rv) {
		$('sAcc').textContent = '–';
		$('sTime').textContent = '0:00';
		$('sStreak').textContent = '0';
		return;
	}
	const acc = accuracy(s); // (the share of the answers given that were right, as in the other atlases)
	$('sAcc').textContent = acc == null ? '–' : acc + '%';
	$('sTime').textContent = clock(rv ? rv.ms : performance.now() - state.startedAt);
	$('sStreak').textContent = s.streak;
}
function renderControls() {
	$('imagesModeBtn').hidden = !state.pins; // the hidden mode shows up in the Mode row only while it's on
	for (const [id, v] of [['modeSeg', state.pins ? 'images' : state.mode], ['formatSeg', state.format], ['soundSeg', soundOn() ? 'on' : 'off']]) {
		for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === v));
	}
	// the same rows in every mode: in Explore the kind of question is greyed out, not taken away
	const study = state.mode === 'study';
	$('formatBox').classList.toggle('is-off', study);
	for (const b of $('formatSeg').querySelectorAll('button')) b.disabled = study;
	for (const b of $('placeSeg').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === card.place));
	for (const b of $('styleSeg').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === card.style));
	closeHelp();
	$('restartBtn').disabled = !state.open || state.mode === 'study';
	$('namesBtn').disabled = !state.open || state.mode !== 'study';
	$('namesBtn').setAttribute('aria-pressed', String(view.names()));
	$('worldBtn').disabled = !state.open;
	// Learn and Test: the best in this country in that mode. Explore: the best test in it, or that none has been taken.
	const best = state.open ? saved.get('best', {})[bestKey(study ? 'test' : state.mode)] : null;
	renderKnow();
	$('bestLine').textContent = best ? t(study ? 'best_test' : 'best_here', { score: points(best.score), total: best.total, time: clock(best.ms) }) : state.open ? t(study ? 'best_test_none' : 'no_best') : '';
}
function render() {
	renderList();
	renderPrompt();
	renderStats();
	renderControls();
	map.invalidate();
	streamOut();
}
setInterval(() => {
	if (state.session && !state.review) renderStats();
}, 500);

/* ---------- controls ---------- */
$('list').addEventListener('click', (e) => {
	const g = e.target.closest('button[data-group]');
	if (g) {
		state.collapsed[state.collapsed.has(g.dataset.group) ? 'delete' : 'add'](g.dataset.group);
		return renderList();
	}
	const b = e.target.closest('button[data-id]');
	if (b) {
		sound.play('zoom');
		openCountry(b.dataset.id);
	}
});
$('search').addEventListener('input', renderList);
$('modeSeg').addEventListener('click', (e) => {
	const b = e.target.closest('button[data-v]');
	const v = b && b.dataset.v;
	if (!v || v === (state.pins ? 'images' : state.mode)) return;
	if (v === 'images') return setPins(true);
	if (v === 'study' && state.pins) return setPins(false); // from Images back to plain Explore (from Learn or Test, a normal switch)
	setMode(v);
});
$('formatSeg').addEventListener('click', (e) => {
	const b = e.target.closest('button[data-v]');
	if (b && b.dataset.v !== state.format) setFormat(b.dataset.v);
});
$('answerForm').addEventListener('submit', (e) => {
	e.preventDefault();
	submitTyped();
});
$('skipBtn').addEventListener('click', doSkip);
$('giveUpBtn').addEventListener('click', doGiveUp);
$('againBtn').addEventListener('click', () => startRound());
$('missedBtn').addEventListener('click', () => {
	const missed = state.review.sum.missed;
	state.mode = 'practice';
	saved.set('mode', 'practice');
	startRound(missed);
});
$('restartBtn').addEventListener('click', () => state.open && state.mode !== 'study' && startRound());
$('namesBtn').addEventListener('click', () => setNames(!state.names));
$('cleanBtn').addEventListener('click', () => setClean(true));
$('cleanExit').addEventListener('click', () => setClean(false));
$('prevBtn').addEventListener('click', () => studyStep(-1));
$('nextBtn').addEventListener('click', () => studyStep(1));
$('zoomIn').addEventListener('click', () => map.zoomBy(1.4));
$('zoomOut').addEventListener('click', () => map.zoomBy(1 / 1.4));
$('resetView').addEventListener('click', () => {
	sound.play('zoom');
	map.frame(state.open ? state.open.shape : null);
});
$('worldBtn').addEventListener('click', () => {
	sound.play('zoom');
	closeCountry();
});
// The Sound switch (#soundSeg, and M): on or off for every tool on the site (/js/sound.js). Turned on, it says so.
function setSound(on, say) {
	if (!window.SiteSound || on === window.SiteSound.on) return;
	window.SiteSound.setOn(on);
	if (on) sound.play('mode');
	renderControls();
	if (say) toast(`${t('sound_title')}: ${t(on ? 'on' : 'off')}`);
}
$('soundBox').hidden = !window.SiteSound; // (a copy of the page without /js/sound.js)
$('soundSeg').addEventListener('click', (e) => {
	const b = e.target.closest('button[data-v]');
	if (b) setSound(b.dataset.v === 'on');
});
$('countriesBtn').addEventListener('click', () => setSheet('countries'));
$('optionsBtn').addEventListener('click', () => setSheet('options'));
for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => setSheet(null));

/* ---------- "?": what a row of the settings does ---------- */
// The explanation floats beside the settings, so opening it moves nothing. Each part is a choice of the row and what
// it does; the one in use is marked.
let helpFor = null;
function helpParts(what) {
	if (what === 'mode') return ['study', 'practice', 'test'].map((m) => [t('mode_' + m), t('hint_' + m), m === state.mode]);
	if (what === 'format') return ['click', 'type'].map((f) => [t('fmt_' + f), t('hint_' + f), f === state.format && state.mode !== 'study']);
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
	// beside the settings, on the side with room (a phone: above the button, else below)
	const r = btn.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, W = window.innerWidth, H = window.innerHeight;
	let x, y;
	if (!narrow()) {
		const hr = $('right').getBoundingClientRect();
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

/* ---------- Preferences and Keys (dialogs) ---------- */
let dialog = null;
function setDialog(id) {
	if (dialog) $(dialog).hidden = true;
	dialog = id || null;
	if (!dialog) return;
	closeHelp();
	if (dialog === 'keys') renderKeys();
	$(dialog).hidden = false;
	$(dialog).querySelector('.card-x').focus({ preventScroll: true });
}
// The keys: the text is a row of "<kbd>key</kbd> what it does" parts joined by " · " (our own markup, from the text table).
// Images mode is listed here, last, as on World Capitals.
function renderKeys() {
	const rows = (t('keys') + (window.SiteSound ? ' · ' + t('keys_sound') : '') + ' · ' + t('keys_images')).split(/\s*·\s*/).filter(Boolean);
	$('keysList').replaceChildren(...rows.map((html) => {
		const li = document.createElement('li');
		li.innerHTML = html;
		return li;
	}));
}
// A first visit (nothing saved for this tool yet) opens on a card with the three modes, each with its one line, as
// in the other atlases. Picking one sets it (a round starts once a country is picked); closing the card leaves
// Explore. (Not under the checks' #selftest, which start from an empty browser every time, unless the address
// asks: ?welcome. Not when the address opens a country, either.)
function welcome() {
	if (saved.get('seen', false)) return;
	const fresh = saved.get('mode', null) === null && saved.get('country', null) === null && !Object.keys(saved.get('best', {})).length;
	saved.set('seen', true);
	if (!fresh || state.open || state.clean || spinning || (location.hash === '#selftest' && !new URLSearchParams(location.search).has('welcome'))) return;
	$('startName').textContent = document.querySelector('.brand .mark').textContent.replace(/\s+/g, ' ').trim();
	for (const b of $('startModes').querySelectorAll('button')) b.lastElementChild.textContent = t('hint_' + b.dataset.mode);
	setDialog('start');
	$('startModes').querySelector('button').focus({ preventScroll: true });
}
$('startModes').addEventListener('click', (e) => {
	const b = e.target.closest('button[data-mode]');
	if (!b) return;
	setDialog(null);
	if (b.dataset.mode !== state.mode) setMode(b.dataset.mode);
});
$('prefsBtn').addEventListener('click', () => setDialog('prefs'));
$('keysBtn').addEventListener('click', () => setDialog('keys'));
for (const id of ['prefs', 'keys', 'start']) {
	$(id).addEventListener('click', (e) => {
		if (e.target === $(id) || e.target.closest('.card-x')) setDialog(null);
	});
}
// the name card's size and place (see `card`); Previous and Next go inside the card's edges where there is no room
// beside it
card.fade = document.createElement('div');
card.fade.className = 'card-fade'; // (Gradient: the dark bar the name stands on)
$('map').after(card.fade);
function applyCard(save) {
	const wide = !narrow(), v = wide ? card.scale : 1 + (card.scale - 1) * 0.5;
	document.body.style.setProperty('--card-scale', v.toFixed(3));
	document.body.style.setProperty('--card-w', Math.max(1, Math.min(v, (window.innerWidth - 760) / 560)).toFixed(3));
	document.body.classList.toggle('card-bottom', card.place === 'bottom');
	document.body.classList.toggle('name-flat', card.style === 'flat');
	$('cardSize').value = Math.round(card.scale * 100);
	$('cardSizeOut').textContent = Math.round(card.scale * 100) + '%';
	if (save) {
		shared.set('cardScale', card.scale);
		shared.set('cardPlace', card.place);
		shared.set('cardStyleMaps', card.style);
	}
	fitFlanks();
	map.resize();
}
function fitFlanks() {
	const body = document.body;
	body.classList.remove('flank-in');
	if (narrow() || state.clean) return;
	const c = $('prompt').getBoundingClientRect();
	body.classList.toggle('flank-in', ['left', 'right'].some((id) => {
		const r = $(id).getBoundingClientRect();
		return (r.right <= c.left ? c.left - r.right : r.left >= c.right ? r.left - c.right : 0) < 60;
	}));
}
$('cardSize').addEventListener('input', (e) => {
	card.scale = e.target.value / 100;
	applyCard(true);
});
$('placeSeg').addEventListener('click', (e) => {
	const b = e.target.closest('button[data-v]');
	if (!b) return;
	card.place = b.dataset.v;
	applyCard(true);
	renderControls();
});
$('styleSeg').addEventListener('click', (e) => {
	const b = e.target.closest('button[data-v]');
	if (!b) return;
	card.style = b.dataset.v === 'flat' ? 'flat' : 'card';
	applyCard(true);
	renderControls();
});
window.addEventListener('resize', () => applyCard(false));

/* ---------- spinning globe (hidden) ---------- */
// S on the world globe (no country open), as on World Capitals: everything but the globe fades away and
// it turns on its own, every country's subdivisions drawn in thin lines and no names. S again goes faster
// (three speeds); Space pauses it and starts it again; Esc stops it and puts the view back. Dragging and zooming still work; clicks pick
// nothing. Not listed in the key hints. The lines (data/borders.json) are fetched the first time.
let bordersAsked = false;
function startSpin() {
	if (spinning || state.open || !state.countries.length) return;
	if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
	spinning = true;
	setSheet(null);
	state.hover = null;
	$('stage').classList.remove('hovering');
	document.body.classList.add('spinning');
	map.spinStart();
	if (!bordersAsked) {
		bordersAsked = true;
		fetch('data/borders.json')
			.then((r) => r.json())
			.then((doc) => map.setBorders(doc))
			.catch(() => (bordersAsked = false)); // try again next time; the globe spins without them
	}
}
function stopSpin() {
	if (!spinning) return;
	spinning = false;
	document.body.classList.remove('spinning');
	map.spinStop();
}

document.addEventListener('keydown', (e) => {
	if (dialog) {
		// (Preferences or Keys is up: Esc closes it, and the map's keys wait)
		if (e.key === 'Escape') {
			e.preventDefault();
			setDialog(null);
		}
		return;
	}
	const typing = /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
	if (spinning) {
		// while the globe spins: S goes faster, Space pauses, Esc stops it, + and − zoom; nothing else
		const plain = !e.metaKey && !e.ctrlKey && !e.altKey;
		if (e.key === 'Escape') stopSpin();
		else if ((e.key === 's' || e.key === 'S') && plain) map.spinFaster();
		else if (e.key === ' ' && plain) {
			if (!e.repeat) map.spinPause(); // held down, it doesn't flicker between paused and turning
		}
		else if (e.key === '+' || e.key === '=') map.zoomBy(1.25);
		else if (e.key === '-' || e.key === '_') map.zoomBy(1 / 1.25);
		else return;
		e.preventDefault();
		return;
	}
	// Esc, one step at a time, in the same order as the other atlases: close what is open (an explanation, a phone's
	// sheet), clear the selected region (in Explore or after a round), leave clean view, then go back out (to the
	// whole globe, asking first in the middle of a round)
	if (e.key === 'Escape') {
		if (helpFor) closeHelp();
		else if (document.body.classList.contains('sheet-countries') || document.body.classList.contains('sheet-options')) setSheet(null);
		else if (state.selected != null) {
			state.selected = null;
			render();
		} else if (state.clean) setClean(false);
		else if (state.open) escCountry();
		else map.frame(null);
		return;
	}
	if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
	// (the arrow towards Next: right, or left in a language written right to left, where Next stands on the left)
	const fwd = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
	if (e.key === fwd || e.key === 'ArrowDown') studyStep(1);
	else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp') studyStep(-1);
	else if (e.key === '+' || e.key === '=') map.zoomBy(1.25);
	else if (e.key === '-' || e.key === '_') map.zoomBy(1 / 1.25);
	else if ((e.key === 'n' || e.key === 'N') && !$('namesBtn').disabled) setNames(!state.names);
	else if (e.key === 'c' || e.key === 'C') setClean(!state.clean);
	else if (e.key === 'm' || e.key === 'M') setSound(!soundOn(), true);
	else if (e.key === '?') setDialog('keys');
	else if (e.key === 'i' || e.key === 'I') setPins(!state.pins); // Images mode
	else if ((e.key === 's' || e.key === 'S') && !state.open) startSpin(); // the hidden spinning globe (world globe only)
	else return;
	e.preventDefault();
});
window.addEventListener('resize', () => {
	if (!narrow()) setSheet(null);
});

/* ---------- start ---------- */
// where the names come from, after the credit line, when they are in another language than English
function nameCredit() {
	const credit = document.querySelector('[data-i18n-html="credit"]');
	if (!credit) return;
	credit.querySelector('.names-credit')?.remove();
	if (language().code === 'en') return;
	const span = document.createElement('span');
	span.className = 'names-credit';
	span.textContent = ' ' + t('names_credit');
	credit.append(span);
}
async function boot() {
	const [index, low, lang] = await Promise.all([
		fetch('data/index.json').then((r) => r.json()),
		fetch(CAPITALS + 'map-low.json').then((r) => r.json()),
		// the page's words, in the language picked (/js/language.js, which the page started)
		// the page's words and the regions' names in the language picked (/js/language.js, which the page started),
		// and World Capitals' names of countries, places and lakes in it
		SiteLanguage.open({ layers: [{ text: EN, files: new URL('../lang/', import.meta.url) }, { files: new URL('../../capital-atlas/lang/', import.meta.url) }] }),
	]);
	useLanguage(lang);
	nameCredit();
	lang.onChange(() => {
		nameCredit();
		// the map's labels and a round's answers follow the new language; the round itself carries on
		for (const d of loaded.values()) d.features.forEach((f, i) => (f.properties.name = unitName(d.units[i])));
		if (state.session && state.open) state.session.units = askable(state.open);
		render();
	});
	state.countries = index.countries;
	state.none = index.none;
	state.byId = new Map(index.countries.map((c) => [c.id, c]));
	const names = new Map([...index.countries, ...index.none].map((c) => [c.id, c.name]));
	map.setWorld(feature(low, low.objects.land).features.map((f) => ({ id: f.properties.id || null, name: names.get(f.properties.id) || f.properties.name, of: f.properties.of, feature: f })));
	applyCard(false); // (the name card's saved size and place, then the map fitted round it)
	render();
	map.frame(null, false);
	$('loading').hidden = true;
	fetchForMap('water-low');
	const want = /^#[A-Z]{3}$/.test(location.hash) ? location.hash.slice(1) : saved.get('country', null);
	if (want && state.byId.has(want)) await openCountry(want, { animate: false });
	welcome();
	if (location.hash === '#selftest') {
		window.__stateAtlas = { state, map, view, setClean, setDialog, openCountry, closeCountry, setMode, setFormat, startRound, clickMap, studyStep, loaded, current, summary, startSpin, stopSpin, setPins, PINS, pinPicture, removePin, blobImage, pinsReady: () => pinsRead.get(state.open && state.open.id) };
	}
}
boot().catch((err) => {
	console.error(err);
	$('loadingText').textContent = SiteLanguage.bootText('load_fail');
});
