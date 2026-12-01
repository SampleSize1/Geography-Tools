// @ts-check
// The map: a globe you can drag and zoom, drawn on one canvas. It shows the world's countries
// (the World Capitals map's own shapes, so the borders are the same) and, on top, the subdivisions
// of the country being studied. The page decides the colours and labels through `view`.
//
// It is drawn to look like the World Capitals globe, from the same files: its sea, glow, grid, shading and colours
// are World Capitals' own (capital-atlas/globe.js, which both import), and its border widths, lakes and rivers are
// drawn the same way (capital-atlas/app.js: drawBase, drawWater, lodName; change one, change the other). What it
// leaves out on purpose: the names of seas, lakes and rivers, and naming a lake when it is clicked.
import { geoOrthographic, geoPath, geoGraticule10, geoContains, geoBounds, geoCentroid, geoDistance, geoArea } from '../../capital-atlas/geo.js';
import { GLOBE, seaFill, drawGlow, drawShade as shadeGlobe } from '../../capital-atlas/globe.js';

export const COL = {
	seaLit: GLOBE.seaLit, // the sea where the light falls, top left
	seaDark: GLOBE.seaDark,
	glow: GLOBE.glow, // the thin atmosphere round the globe
	grat: GLOBE.grat,
	shade: GLOBE.shade, // darkening toward the rim, so it reads as a ball
	lake: GLOBE.lake,
	lakeEdge: GLOBE.lakeEdge,
	river: GLOBE.river,
	land: GLOBE.land, // a country you can study, or a subdivision not yet answered
	landOff: '#857f6f', // a country with no subdivisions to learn
	other: GLOBE.other, // the rest of the world while one country is open
	territory: GLOBE.territory,
	border: GLOBE.border,
	subBorder: 'rgba(9, 14, 19, 0.7)', // the lines between subdivisions on the spinning globe (chosen from five weights)
	hover: GLOBE.hover,
	target: GLOBE.target,
	targetEdge: '#bff0fb', // the thin light line round the province being looked at or asked about
	ok: GLOBE.okTint,
	close: GLOBE.closeTint,
	bad: GLOBE.badTint,
	ring: GLOBE.ring,
	label: '#ecdec2',
	labelHalo: 'rgba(8, 15, 21, 0.85)',
	// Images mode (World Capitals' colours): the dark outline round a picture, so it stands off the land; its light
	// ring; and the dashed square where the selected region's picture will go
	pinEdge: GLOBE.pinEdge,
	pinRing: GLOBE.pinRing,
	pinEmpty: GLOBE.pinEmpty,
};
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const TINY = 12; // a unit smaller than this on screen gets a ring you can click
const RING = 9;
const GRAT = geoGraticule10();
const LEVELS = ['xlow', 'low', 'mid', 'high']; // the world's shapes, coarse to fine (World Capitals' four)
const LAKE_LEAD = 0.5, RIVER_LEAD = 0.3; // lakes show from half a zoom level early, rivers a little less
const RIVER_CLASSES = [[0, 2], [3, 4], [5, 99]];

const biggestPiece = (g) => {
	if (g.type !== 'MultiPolygon') return g;
	let best = null, area = -1;
	for (const coords of g.coordinates) {
		const a = geoArea({ type: 'Polygon', coordinates: coords });
		if (a > area) [best, area] = [coords, a];
	}
	return { type: 'Polygon', coordinates: best };
};
// A point inside a polygon whose centroid isn't: the middle of the widest stretch of the shape along
// the centroid's latitude (holes cut the stretches)
function insidePoint(poly) {
	const lat = geoCentroid(poly)[1], xs = [];
	for (const ring of poly.coordinates) {
		for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
			const [x1, y1] = ring[i], [x2, y2] = ring[j];
			if (y1 > lat !== y2 > lat) xs.push(x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1));
		}
	}
	xs.sort((a, b) => a - b);
	let best = null, width = 0;
	for (let k = 0; k + 1 < xs.length; k += 2) if (xs[k + 1] - xs[k] > width) [best, width] = [(xs[k] + xs[k + 1]) / 2, xs[k + 1] - xs[k]];
	return best == null ? null : [best, lat];
}
// The part of a country worth framing: its units' main pieces, without one or two far-off ones
// (Alaska and Hawaii, the Canaries, Svalbard), which would shrink everything else.
// -> { shape, far: [unit indexes left out] }
export function mainCluster(features) {
	const pieces = features.map((f) => ({ type: 'Feature', properties: {}, geometry: biggestPiece(f.geometry) }));
	const centres = pieces.map((p) => geoCentroid(p));
	const reachOf = (keep) => {
		let x = 0, y = 0, z = 0;
		for (const i of keep) {
			const [lon, lat] = centres[i];
			x += Math.cos(lat * DEG) * Math.cos(lon * DEG);
			y += Math.cos(lat * DEG) * Math.sin(lon * DEG);
			z += Math.sin(lat * DEG);
		}
		const mid = [Math.atan2(y, x) / DEG, Math.atan2(z, Math.hypot(x, y)) / DEG];
		let far = -1, reach = 0;
		const ds = [];
		for (const i of keep) {
			const d = geoDistance(mid, centres[i]);
			ds.push(d);
			if (d > reach) [far, reach] = [i, d];
		}
		ds.sort((a, b) => a - b);
		return { far, reach, typical: ds[ds.length >> 1] };
	};
	// boxes that touch: the unit is joined to (or right beside) another one, not off on its own
	const boxes = features.map((f) => geoBounds(f));
	const spans = ([[w], [e]]) => (w <= e ? [[w, e]] : [[w, 180], [-180, e]]);
	const touching = (a, b) => a[0][1] <= b[1][1] + 0.05 && b[0][1] <= a[1][1] + 0.05 && spans(a).some(([w1, e1]) => spans(b).some(([w2, e2]) => w1 <= e2 + 0.05 && w2 <= e1 + 0.05));
	const alone = (i, keep) => !keep.some((j) => j !== i && touching(boxes[i], boxes[j]));
	let keep = features.map((_, i) => i);
	const out = [];
	for (let n = Math.min(2, Math.floor((features.length - 1) / 4)); n > 0; n--) {
		const all = reachOf(keep), rest = keep.filter((i) => i !== all.far);
		// far-off means: on its own, three times as far out as a typical unit, and the view gets a fifth tighter without it
		if (!alone(all.far, keep) || all.reach < 3 * all.typical || reachOf(rest).reach > 0.8 * all.reach) break;
		out.push(all.far);
		keep = rest;
	}
	return { shape: { type: 'FeatureCollection', features: keep.map((i) => pieces[i]) }, far: out };
}
// What a shape needs for drawing, picking and labels
function measure(f) {
	const main = biggestPiece(f.geometry);
	const b = geoBounds(f);
	let c = geoCentroid(main);
	if (!geoContains(main, c)) c = insidePoint(main) || c; // a hollow or bent shape (Brandenburg round Berlin)
	const far = Math.max(...[[b[0][0], b[0][1]], [b[1][0], b[1][1]], [b[0][0], b[1][1]], [b[1][0], b[0][1]]].map((p) => geoDistance(c, p)));
	return { bounds: b, centre: c, reach: Math.min(Math.PI, far), area: geoArea(f) };
}
// d3 reads a ring's direction to tell a shape from everything-but-that-shape. Make every ring of a
// feature run the way d3 expects (an outer ring encloses less than half the globe; a hole, as d3 sees
// it, more), whatever the map files' builder did.
export function rewind(f) {
	const fix = (poly) => poly.forEach((ring, k) => {
		const big = geoArea({ type: 'Polygon', coordinates: [ring] }) > 2 * Math.PI;
		if (big !== k > 0) ring.reverse();
	});
	if (f.geometry.type === 'Polygon') fix(f.geometry.coordinates);
	else if (f.geometry.type === 'MultiPolygon') f.geometry.coordinates.forEach(fix);
	return f;
}
const inBounds = ([[w, s], [e, n]], [lon, lat]) => lat >= s && lat <= n && (w <= e ? lon >= w && lon <= e : lon >= w || lon <= e);
// A lake or river: where it is and how far it reaches, for leaving out what's off screen
function measureWater(f) {
	const c = geoCentroid(f);
	let r = 0;
	const walk = (a) => (typeof a[0] === 'number' ? (r = Math.max(r, geoDistance(c, a))) : a.forEach(walk));
	walk(f.geometry.coordinates);
	return { f, m: { centre: c, reach: r + 0.005, area: geoArea(f) } };
}
// Where a region's picture goes in Images mode (World Capitals' way): the middle of its biggest piece, the point
// farthest from any coast or border, so a square picture lands inside even a long or bent region. [lon, lat], or null.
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
// The "pole of inaccessibility" (Mapbox's polylabel method), as in World Capitals: split the shape's box into squares,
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

// need(file): the map would like 'map-mid', 'map-high' or 'water-high' (it asks once for each);
// the page fetches it and hands it over with setWorldDetail or setWater
// Douglas–Peucker: the points of a line that keep it within `tol` degrees of where it was (ends kept)
function simplify(pts, tol) {
	if (pts.length < 3) return pts;
	const keep = new Uint8Array(pts.length);
	keep[0] = keep[pts.length - 1] = 1;
	const stack = [[0, pts.length - 1]];
	while (stack.length) {
		const [a, b] = stack.pop();
		const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-9;
		let far = -1, fd = tol;
		for (let i = a + 1; i < b; i++) {
			const d = Math.abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / len;
			if (d > fd) [far, fd] = [i, d];
		}
		if (far < 0) continue;
		keep[far] = 1;
		stack.push([a, far], [far, b]);
	}
	return pts.filter((_, i) => keep[i]);
}

export function createMap({ canvas, insets, view, onClick, onHover, need = (_file) => {} }) {
	// What only changes when the view does is kept as two pictures and pasted in on every other redraw
	// (a hover, an answer): `under` the provinces the sea and the world, `over` them the lakes, the
	// rivers and the shading. `ctx` is whichever of the three canvases is being drawn on.
	const screen = canvas.getContext('2d');
	const sheet = () => {
		const c = document.createElement('canvas');
		return { c, ctx: c.getContext('2d') };
	};
	const under = sheet(), over = sheet();
	const shore = sheet(), shoreLit = sheet(); // the lit province's lake shores (see drawShores)
	let shoreKept = '';
	let kept = ''; // the view the two pictures were drawn for
	let stamp = 0; // goes up when their contents change for another reason (new shapes arrived)
	let ctx = screen;
	let dpr = 1, W = 0, H = 0;
	let world = []; // [{ id, name, feature, m, detail: { mid, high } }]
	const water = { low: null, high: null }; // { lakes: [{ f, m }], rivers: [{ f, m }] }
	const asked = new Set();
	let moving = false, movingTimer = 0, slow = false; // slow: this device can't keep up while the map moves
	// laggy: frames came slowly while the map moved, for a while: the pixels, not the code, are what's slow
	// (the code's own time is what sets `slow`). Once seen it stays, as it's the device, not the moment.
	let laggy = false, lagFrames = 0, lastFrame = 0;
	let rim = null; // for shapes at the globe's rim (see trace)
	let units = []; // [{ feature, m }]
	let openId = null; // the country whose units are showing (its world shape isn't drawn)
	const cam = { lon: 10, lat: 20, scale: 200 };
	let fitScale = 200;
	let proj = null, path = null;
	let fly = null, raf = 0;
	let tiny = { scale: 0, set: new Set(), full: false };
	let rings = []; // tiny units on screen: { i, x, y }
	let pinRects = []; // Images mode: where each picture was drawn last, for clicks: { i, x0, y0, x1, y1 }, the top one last
	let spin = null; // the hidden spinning globe: { level, speed, paused, last, back } (see "the spinning globe" below)
	let borders = []; // every country's internal borders, for the spinning globe (see setBorders)

	function free() {
		const i = insets();
		return { x0: i.left, y0: i.top, x1: W - i.right, y1: H - i.bottom, w: Math.max(60, W - i.left - i.right), h: Math.max(60, H - i.top - i.bottom) };
	}
	function setProjection() {
		const f = free();
		proj = geoOrthographic().rotate([-cam.lon, -cam.lat]).scale(cam.scale).translate([f.x0 + f.w / 2, f.y0 + f.h / 2]).clipAngle(90).precision(0);
		path = geoPath(proj, ctx);
		rim = { area: geoPath(proj), alts: null };
	}
	// The map is moving (a drag, a pinch, the wheel, a flight): slow devices draw less until it stops
	function stir() {
		moving = true;
		clearTimeout(movingTimer);
		movingTimer = setTimeout(() => {
			moving = false;
			invalidate();
		}, 180);
	}
	function resize() {
		dpr = Math.min(2, window.devicePixelRatio || 1);
		W = window.innerWidth;
		H = window.innerHeight;
		for (const c of [canvas, under.c, over.c, shore.c, shoreLit.c]) {
			c.width = Math.round(W * dpr);
			c.height = Math.round(H * dpr);
		}
		kept = '';
		setProjection();
		invalidate();
	}

	// Where to look to see all of `shape` (a GeoJSON object), or the whole globe for null
	function cameraFor(shape) {
		const f = free();
		if (!shape) return { lon: cam.lon, lat: 15, scale: (Math.min(f.w, f.h) / 2) * 0.94 };
		const [lon, lat] = geoCentroid(shape);
		const p = geoOrthographic().rotate([-lon, -lat]).scale(1).translate([0, 0]).clipAngle(90);
		const [[x0, y0], [x1, y1]] = geoPath(p).bounds(shape);
		const scale = Math.min(f.w / Math.max(1e-6, x1 - x0), f.h / Math.max(1e-6, y1 - y0)) * 0.9;
		// the shape's box is rarely centred on its centroid: shift the view to the box's middle
		const mid = p.invert([(x0 + x1) / 2, (y0 + y1) / 2]) || [lon, lat];
		return { lon: mid[0], lat: Math.max(-85, Math.min(85, mid[1])), scale: Math.min(scale, 40000) };
	}
	function frame(shape, animate = true) {
		const to = cameraFor(shape);
		fitScale = to.scale;
		if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			Object.assign(cam, to);
			fly = null;
			setProjection();
			invalidate();
			return;
		}
		let dl = to.lon - cam.lon;
		dl = ((dl + 540) % 360) - 180;
		fly = { from: { ...cam }, dl, to, t0: performance.now(), ms: 650 };
		invalidate();
	}
	function stepFly(now) {
		if (!fly) return;
		const t = Math.min(1, (now - fly.t0) / fly.ms), e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
		cam.lon = fly.from.lon + fly.dl * e;
		cam.lat = fly.from.lat + (fly.to.lat - fly.from.lat) * e;
		cam.scale = Math.exp(Math.log(fly.from.scale) + (Math.log(fly.to.scale) - Math.log(fly.from.scale)) * e);
		if (t >= 1) fly = null;
		setProjection();
	}
	function invalidate() {
		if (!raf) raf = requestAnimationFrame(draw);
	}

	// how far round the globe the screen can see: a quarter turn at most, less when zoomed in
	function viewCap() {
		const f = free(), cx = f.x0 + f.w / 2, cy = f.y0 + f.h / 2;
		const half = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - cx, y - cy)));
		return half >= cam.scale ? Math.PI / 2 : Math.asin(half / cam.scale);
	}
	let cap = Math.PI / 2; // viewCap() for the frame being drawn
	// some of the shape is on screen (so it is worth drawing)
	const facing = (m) => geoDistance(m.centre, [cam.lon, cam.lat]) - m.reach < cap;

	/* ---------- shapes at the globe's rim ---------- */
	// d3 trims each shape where the globe turns away, and now and then, at one angle, a shape near the
	// rim comes out inside out: it fills the whole globe instead of the sliver that shows. A drawn shape
	// can't be bigger than the place itself, so one near the rim that comes out more than twice its size
	// is drawn again trimmed a degree or two inside the rim, or left out of that frame.
	const nearRim = (m) => geoDistance(m.centre, [cam.lon, cam.lat]) + m.reach > Math.PI / 2 - 0.35;
	const tooBig = (areaPath, f, m) => areaPath.area(f) > m.area * cam.scale ** 2 * 2 + 50;
	const insideOut = (f, m) => nearRim(m) && tooBig(rim.area, f, m);
	// Add a shape's outline to the current path; false if it's left out of this frame
	function trace(f, m) {
		if (!insideOut(f, m)) {
			path(f);
			return true;
		}
		if (!rim.alts) {
			rim.alts = [89, 87.5].map((deg) => geoPath(geoOrthographic().rotate(proj.rotate()).translate(proj.translate()).scale(proj.scale()).clipAngle(deg).precision(0)));
		}
		for (const alt of rim.alts) {
			if (tooBig(alt, f, m)) continue;
			alt.context(ctx)(f);
			alt.context(null);
			return true;
		}
		return false;
	}

	/* ---------- detail, lakes and rivers ---------- */
	const ppd = () => cam.scale * DEG; // pixels per degree
	// Natural Earth gives each lake and river the web-map zoom it shows from (zoom 0 = the world in 256 px)
	const webZoom = () => Math.log2((ppd() * 360) / 256);
	// borders get thicker as you zoom in; rivers stay thinner than them so borders read first
	const borderWidth = () => Math.min(1.2, 0.45 + ppd() * 0.01);
	const riverWidth = (rank) => Math.max(0.45, borderWidth() * (rank <= 2 ? 0.75 : rank <= 4 ? 0.6 : 0.5));
	// on the spinning globe, countries' borders are bolder than usual and subdivisions' thin and fainter,
	// so both read: first the countries, then the regions inside them
	const countryWidth = () => Math.min(1.8, 0.95 + ppd() * 0.012);
	const subWidth = () => Math.min(0.9, 0.4 + ppd() * 0.006);
	const ask = (file) => {
		if (asked.has(file)) return;
		asked.add(file);
		need(file);
	};
	// which of the world's shapes to draw at this zoom, as World Capitals picks (lodName): the page starts
	// with 'low'; the others are fetched the first time they'd show
	function level() {
		let want = ppd() < 5 ? 0 : ppd() < 14 ? 1 : ppd() < 70 ? 2 : 3;
		if (moving && slow && want > 0 && !(want === 3 && ppd() > 120)) want--;
		if (want !== 1) ask('map-' + LEVELS[want]);
		return LEVELS[want];
	}
	const shapeOf = (c, lvl) => (lvl === 'xlow' && c.detail.xlow) || (lvl === 'high' && c.detail.high) || ((lvl === 'mid' || lvl === 'high') && c.detail.mid) || c.feature;
	function waterSet() {
		if (webZoom() >= 4.6) {
			ask('water-high');
			if (water.high && !(moving && slow)) return water.high;
		}
		return water.low;
	}
	function drawWater() {
		const w = waterSet();
		if (!w) return;
		const z = webZoom();
		const shown = (list, lead) => list.filter(({ f, m }) => f.properties.mz <= z + lead && facing(m));
		const lakes = shown(w.lakes, LAKE_LEAD);
		if (lakes.length) {
			ctx.beginPath();
			for (const { f, m } of lakes) if (!insideOut(f, m)) path(f);
			ctx.fillStyle = COL.lake;
			ctx.fill();
			ctx.lineWidth = 0.6;
			ctx.strokeStyle = COL.lakeEdge;
			ctx.stroke();
		}
		if (moving && slow) return; // rivers come back when the map stops
		const rivers = shown(w.rivers, RIVER_LEAD);
		ctx.lineCap = 'round';
		ctx.strokeStyle = COL.river;
		for (const [lo, hi] of RIVER_CLASSES) {
			ctx.beginPath();
			let any = false;
			for (const { f } of rivers) {
				if (f.properties.r < lo || f.properties.r > hi) continue;
				path(f);
				any = true;
			}
			if (!any) continue;
			ctx.lineWidth = riverWidth(lo);
			ctx.stroke();
		}
		ctx.lineCap = 'butt';
	}

	// the sea, the glow, the grid and the world's countries
	function drawUnder(lvl) {
		const [cx, cy] = proj.translate(), R = cam.scale;
		// The sea's edge and the grid are a few long curves (a meridian is only 3 points), so let d3
		// add points along them; the land is already dense and stays fast with that off.
		proj.precision(0.5);
		ctx.beginPath();
		path({ type: 'Sphere' });
		ctx.fillStyle = seaFill(ctx, cx, cy, R);
		ctx.fill();
		drawGlow(ctx, cx, cy, R);
		ctx.beginPath();
		path(GRAT);
		ctx.strokeStyle = COL.grat;
		ctx.lineWidth = GLOBE.gratWidth;
		ctx.stroke();
		proj.precision(0);
		// the world's countries, and the land that is no country's (Greenland, Western Sahara…)
		ctx.lineJoin = 'round';
		ctx.lineWidth = spin ? countryWidth() : borderWidth();
		ctx.strokeStyle = COL.border;
		for (const c of world) {
			if ((openId && c.id === openId) || !facing(c.m)) continue;
			ctx.beginPath();
			if (!trace(shapeOf(c, lvl), c.m)) continue;
			ctx.fillStyle = view.country(c);
			ctx.fill();
			ctx.stroke();
		}
	}
	// lakes and rivers lie on top of the land (they are part of no country or province)
	function drawOver() {
		ctx.lineJoin = 'round';
		drawWater();
	}
	// darkening toward the rim, so it reads as a ball (last, over everything on the globe)
	function drawShade() {
		const [cx, cy] = proj.translate(), R = cam.scale;
		shadeGlobe(ctx, cx, cy, R);
	}
	// Where the lit province meets a lake, its shore gets the same light edge and glow as a coast or a land
	// border. The province's own outline runs through the lake (Michigan's legal border is out in the
	// water) and is covered by it, so the shore is drawn again, kept to the province's part of it. Only
	// the outer shore of all the lakes together: some lakes come in pieces (Saginaw Bay and Lake Huron),
	// and the line where two pieces meet is water, not shore. So the shore is drawn on its own sheet twice
	// as wide, the lakes are wiped out of it (leaving the land side), and the sheet is pasted in with the glow.
	function drawShores(lit) {
		const w = waterSet(), z = webZoom();
		if (!w) return;
		for (const { i } of lit) {
			const u = units[i];
			const lakes = w.lakes.filter(({ f, m }) => f.properties.mz <= z + LAKE_LEAD && facing(m) && !insideOut(f, m) && geoDistance(m.centre, u.m.centre) < m.reach + u.m.reach);
			if (!lakes.length) continue;
			const e = shore.ctx, to = ctx;
			e.setTransform(1, 0, 0, 1, 0, 0);
			e.clearRect(0, 0, shore.c.width, shore.c.height);
			e.setTransform(dpr, 0, 0, dpr, 0, 0);
			path.context(e);
			e.beginPath();
			for (const { f } of lakes) path(f);
			path.context(to);
			e.lineJoin = 'round';
			e.lineWidth = 3.2;
			e.strokeStyle = COL.targetEdge;
			e.stroke();
			e.globalCompositeOperation = 'destination-out';
			e.fill(); // nonzero: where two pieces overlap a little it's still lake; islands wind the other way, so they stay
			e.globalCompositeOperation = 'source-over';
			to.save();
			proj.precision(0.3);
			to.beginPath();
			const shown = trace(u.feature, u.m);
			proj.precision(0);
			if (shown) {
				to.clip();
				to.shadowColor = `rgba(${COL.glow}, 0.8)`;
				to.shadowBlur = 14;
				paste(shore);
			}
			to.restore();
		}
	}
	function drawOn(to, fn) {
		ctx = to.ctx;
		path.context(ctx);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, W, H);
		fn();
		ctx = screen;
		path.context(ctx);
	}
	const paste = (from) => {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.drawImage(from.c, 0, 0);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	};

	function draw(now) {
		raf = 0;
		const gap = now - lastFrame;
		lastFrame = now;
		if (moving && gap > 34 && gap < 250) {
			if (++lagFrames >= 6) laggy = true;
		} else lagFrames = 0;
		stepFly(now);
		stepSpin(now);
		const t0 = performance.now();
		cap = Math.min(Math.PI / 2, viewCap() + 0.02);
		const lvl = level(), w = waterSet();
		if (spin) {
			// the view changes every frame, so the kept pictures would only be drawn to be pasted: draw
			// straight onto the screen (the spinning globe is the world view: no country is open)
			kept = shoreKept = '';
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, W, H);
			drawUnder(lvl);
			drawBorders();
			drawOver();
			drawShade();
			rings = pinRects = [];
			const ms = performance.now() - t0;
			if (ms > 24 || laggy) slow = true;
			else if (ms < 8) slow = false;
			// paused and come to a stop: nothing more to draw until it moves (a drag or zoom asks for its own frames)
			if (spin.paused && !spin.speed && !fly) return;
			stir();
			invalidate();
			return;
		}
		const view_ = [cam.lon, cam.lat, cam.scale, W, H, dpr, lvl, w === water.high, moving && slow, openId, stamp, world.map((c) => view.country(c)).join()].join('|');
		if (view_ !== kept) {
			kept = view_;
			drawOn(under, () => drawUnder(lvl));
			drawOn(over, drawOver);
		}
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, W, H);
		ctx.lineJoin = 'round';
		paste(under);
		// the open country's subdivisions
		if (units.length) {
			if (Math.abs(tiny.scale / cam.scale - 1) > 0.04 || (!tiny.full && !moving)) {
				tiny = { scale: cam.scale, set: new Set(), full: !moving };
				const measurer = geoPath(proj);
				const box = units.map((u) => measurer.bounds(u.feature));
				const size = box.map(([[x0, y0], [x1, y1]]) => Math.max(x1 - x0, y1 - y0));
				size.forEach((s, i) => s < TINY && tiny.set.add(i));
				// a small unit wholly under its tiny neighbours' rings can't be clicked at all (Valletta among Malta's
				// councils): it gets a ring of its own, and a click picks the nearest ring
				// (or under a lake drawn over it: Likoma's islands in Lake Malawi)
				const clickable = (i, ringAt) => {
					const [[x0, y0], [x1, y1]] = box[i];
					const tries = [point(units[i].m.centre)]; // its middle first: that settles almost every unit
					for (let a = 0.5; a < 6; a++) for (let b = 0.5; b < 6; b++) tries.push([x0 + ((x1 - x0) * a) / 6, y0 + ((y1 - y0) * b) / 6]);
					for (const t of tries) {
						if (!t || ringAt.some((p) => (p[0] - t[0]) ** 2 + (p[1] - t[1]) ** 2 < (RING + 1.5) ** 2)) continue;
						const h = pickShape(t[0], t[1]);
						if (h && h.unit === i) return true; // a spot of its own to click
					}
					return false;
				};
				// (a few hundred clicks' worth of work, so it waits until the map stops moving)
				for (let grew = !moving; grew; ) {
					grew = false;
					const ringAt = [...tiny.set].map((i) => point(units[i].m.centre)).filter(Boolean);
					size.forEach((s, i) => {
						if (tiny.set.has(i) || s > 4 * TINY || !facing(units[i].m) || clickable(i, ringAt)) return;
						tiny.set.add(i);
						grew = true; // its ring may cover a neighbour in turn
					});
				}
			}
			ctx.lineWidth = 1;
			ctx.strokeStyle = COL.border;
			proj.precision(0.3); // a province's long straight border has few points: let d3 curve it with the globe
			units.forEach((u, i) => {
				if (!facing(u.m)) return;
				ctx.beginPath();
				if (!trace(u.feature, u.m)) return;
				ctx.fillStyle = view.fill(i);
				ctx.fill();
				ctx.stroke();
			});
			// The one being looked at or asked about, lit the way World Capitals lights a country: a blue
			// wash, a thin light edge and a soft glow. The edge sits on the border and is thin, so the
			// coast keeps its detail; the lakes go on top afterwards, so it never crosses water.
			for (const { i, fill } of view.lit()) {
				if (tiny.set.has(i) || !facing(units[i].m)) continue; // a tiny one lights its ring instead
				ctx.beginPath();
				if (!trace(units[i].feature, units[i].m)) continue;
				ctx.shadowColor = `rgba(${COL.glow}, 0.8)`;
				ctx.shadowBlur = 14;
				if (fill) {
					ctx.globalAlpha = 0.78;
					ctx.fillStyle = COL.target;
					ctx.fill();
					ctx.globalAlpha = 1;
				}
				ctx.lineWidth = 1.6;
				ctx.strokeStyle = COL.targetEdge;
				ctx.stroke();
				ctx.shadowBlur = 0;
			}
			proj.precision(0);
		}
		paste(over);
		// the lit province's lake shores: kept as a picture, since the glow is slow to draw and the shore
		// only changes with the view or the selection, not with a hover
		if (units.length) {
			const lit = view.lit().filter(({ i }) => !tiny.set.has(i) && facing(units[i].m));
			const key = view_ + '|' + lit.map(({ i }) => i).join();
			if (key !== shoreKept) {
				shoreKept = key;
				drawOn(shoreLit, () => drawShores(lit));
			}
			if (lit.length) paste(shoreLit);
		}
		drawShade();
		if (moving) {
			const ms = performance.now() - t0;
			if (ms > 24 || laggy) slow = true;
			else if (ms < 8) slow = false;
		}
		if (units.length) {
			const lit = new Map(view.lit().map((l) => [l.i, l.fill]));
			rings = [];
			for (const i of tiny.set) {
				const pt = point(units[i].m.centre);
				if (!pt) continue;
				rings.push({ i, x: pt[0], y: pt[1] });
				ctx.beginPath();
				ctx.arc(pt[0], pt[1], RING, 0, Math.PI * 2);
				ctx.fillStyle = lit.get(i) ? COL.target : view.fill(i);
				ctx.globalAlpha = lit.get(i) ? 0.78 : 0.55;
				ctx.fill();
				ctx.globalAlpha = 1;
				ctx.lineWidth = lit.has(i) ? 2.2 : 1.3;
				ctx.strokeStyle = lit.has(i) ? COL.target : COL.ring;
				ctx.stroke();
			}
			const pins = drawPins();
			drawLabels(pins);
		} else rings = pinRects = [];
		if (fly) {
			stir();
			invalidate();
		}
	}

	// pins: Images mode's pictures on screen (see drawPins), Map i -> [x, y, half]: a region with one is named next to
	// it (the selected one's name over it, or under it where the top of the map is too near; any other name under
	// it), and other names keep off the pictures
	function drawLabels(pins = new Map()) {
		const callouts = view.callouts(); // [{ i, text }]
		const named = view.names() ? units.map((u, i) => i).sort((a, b) => units[b].m.area - units[a].m.area) : [];
		if (!callouts.length && !named.length) return;
		const small = W < 600;
		ctx.textBaseline = 'middle';
		ctx.textAlign = 'center';
		const taken = [...pins.values()].map(([x, y, half]) => [x - half - 2, y - half - 2, x + half + 2, y + half + 2]);
		const place = (i, text, strong) => {
			const pin = pins.get(i);
			const pt = pin || point(units[i].m.centre);
			if (!pt) return;
			ctx.font = `${strong ? 700 : 600} ${strong ? (small ? 13 : 15) : small ? 10 : 11.5}px Archivo, "Helvetica Neue", Arial, sans-serif`;
			const w = ctx.measureText(text).width, h = strong ? 20 : 14;
			let y = pt[1] - (strong && tiny.set.has(i) ? RING + 14 : 0);
			if (pin) {
				const off = pin[2] + h / 2 + (strong ? 9 : 3);
				y = strong && pt[1] - off - h / 2 - 3 >= free().y0 ? pt[1] - off : pt[1] + off;
			}
			const box = [pt[0] - w / 2 - 3, y - h / 2, pt[0] + w / 2 + 3, y + h / 2];
			if (!strong && taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) return;
			taken.push(box);
			if (strong) {
				ctx.fillStyle = 'rgba(13, 20, 27, 0.9)';
				ctx.strokeStyle = COL.target;
				ctx.lineWidth = 1;
				ctx.beginPath();
				ctx.roundRect(box[0] - 5, box[1] - 3, box[2] - box[0] + 10, h + 6, 6);
				ctx.fill();
				ctx.stroke();
			} else {
				ctx.lineWidth = 3;
				ctx.strokeStyle = COL.labelHalo;
				ctx.strokeText(text, pt[0], y);
			}
			ctx.fillStyle = COL.label;
			ctx.fillText(text, pt[0], y);
		};
		for (const c of callouts) place(c.i, c.text, true);
		const skip = new Set(callouts.map((c) => c.i));
		for (const i of named) if (!skip.has(i)) place(i, units[i].feature.properties.name, false);
	}

	// Images mode (app.js's view.pins(): null when it's off, else { size, sel, has(i), tile(i, px) }): each region's own
	// picture, a small rounded square at the middle of its biggest piece, all the same size, the selected one on top;
	// the selected region without a picture yet gets a dashed square where one will go. Where each was drawn is kept
	// for clicks (a picture belongs to its region even where it hangs over a neighbour). Returns Map i -> [x, y, half].
	function drawPins() {
		const pins = view.pins && view.pins();
		const out = new Map();
		pinRects = [];
		if (!pins) return out;
		const s = pins.size, half = s / 2, r = s * 0.22;
		const at = (i) => {
			const u = units[i];
			if (!facing(u.m)) return null;
			if (!u.pinLL) u.pinLL = landMiddle(u.feature.geometry) || u.m.centre;
			return point(u.pinLL);
		};
		const order = units.map((u, i) => i).filter((i) => i !== pins.sel && pins.has(i));
		if (pins.sel != null && pins.has(pins.sel)) order.push(pins.sel);
		for (const i of order) {
			const pt = at(i);
			if (!pt) continue;
			const x0 = pt[0] - half, y0 = pt[1] - half;
			ctx.drawImage(pins.tile(i, Math.round(s * dpr)), x0, y0, s, s);
			ctx.beginPath();
			ctx.roundRect(x0, y0, s, s, r);
			ctx.lineWidth = 3;
			ctx.strokeStyle = COL.pinEdge;
			ctx.stroke();
			ctx.lineWidth = i === pins.sel ? 2 : 1.2;
			ctx.strokeStyle = i === pins.sel ? COL.target : COL.pinRing;
			ctx.stroke();
			pinRects.push({ i, x0, y0, x1: x0 + s, y1: y0 + s });
			out.set(i, [pt[0], pt[1], half]);
		}
		const pt = pins.sel != null && !pins.has(pins.sel) && at(pins.sel);
		if (!pt) return out;
		const x0 = pt[0] - half, y0 = pt[1] - half;
		ctx.beginPath();
		ctx.roundRect(x0, y0, s, s, r);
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
		out.set(pins.sel, [pt[0], pt[1], half]);
		return out;
	}

	// lon/lat -> screen, or null when it's round the back of the globe
	function point(ll) {
		if (geoDistance(ll, [cam.lon, cam.lat]) > Math.PI / 2 - 0.01) return null;
		const p = proj(ll);
		return p && isFinite(p[0]) ? p : null;
	}

	/* ---------- the spinning globe (hidden: S on the world globe, see app.js) ---------- */
	// The globe tilts to show the north and turns on its own the way the Earth does, with every
	// country's subdivisions drawn in thin lines and no names (3,000 names would be a blur). S again
	// goes faster (three speeds, then back to the first); Space pauses it (it slows to a stop in about a
	// second and stands still at full detail) and starts it again; Esc puts the view back. Dragging and
	// zooming still work. The speeds and the pause are World Capitals'.
	const SPIN_SPEEDS = [0, 6, 15, 36]; // degrees a second: a turn a minute, every 24 s, every 10 s
	function stepSpin(now) {
		if (!spin) return;
		const dt = spin.last ? Math.min(0.1, (now - spin.last) / 1000) : 0;
		spin.last = now;
		if (fly || drag || pinch) return; // it waits while the camera flies in, or while a hand holds the globe
		spin.speed += ((spin.paused ? 0 : SPIN_SPEEDS[spin.level]) - spin.speed) * Math.min(1, dt * (spin.paused ? 4 : 1.2));
		if (spin.paused && spin.speed < 0.05) spin.speed = 0; // stopped (the moving flag then lapses: full detail)
		if (!spin.speed) return;
		cam.lon -= spin.speed * dt; // west to east, like the Earth
		if (cam.lon < -180) cam.lon += 360;
		setProjection();
	}
	function pauseSpin() {
		if (!spin) return;
		spin.paused = !spin.paused;
		spin.last = 0;
		invalidate();
	}
	// The borders are projected by hand rather than through d3: some 67,000 points every frame, each a
	// unit vector worked out once (see setBorders), so a point costs a few multiplications. A line stops
	// where it goes round the back; the lines are thin, so the rim needs no finer trimming.
	function drawBorders() {
		if (!borders.length) return;
		// the coarse copy while a pixel is more than 0.05 of a degree (the globe seen whole), else the fine one
		const set = ppd() < 20 ? 'coarse' : 'fine';
		const [tx, ty] = proj.translate(), R = cam.scale;
		const l0 = cam.lon * DEG, p0 = cam.lat * DEG;
		const cl = Math.cos(l0), sl = Math.sin(l0), cp = Math.cos(p0), sp = Math.sin(p0);
		const vx = cp * cl, vy = cp * sl, vz = sp; // where the camera looks, as a unit vector
		ctx.beginPath();
		for (const b of borders) {
			// all of it round the back (or off the side of the screen, zoomed in)
			if (Math.acos(Math.max(-1, Math.min(1, b.c[0] * vx + b.c[1] * vy + b.c[2] * vz))) - b.reach > cap) continue;
			const P = b[set].xyz, S = b[set].starts;
			for (let l = 0; l + 1 < S.length; l++) {
				let down = false;
				for (let k = S[l]; k < S[l + 1]; k += 3) {
					const X = P[k], Y = P[k + 1], Z = P[k + 2];
					const a = X * cl + Y * sl;
					if (sp * Z + cp * a <= 0) {
						down = false;
						continue;
					}
					const x = tx + R * (Y * cl - X * sl), y = ty - R * (cp * Z - sp * a);
					if (down) ctx.lineTo(x, y);
					else {
						ctx.moveTo(x, y);
						down = true;
					}
				}
			}
		}
		ctx.lineJoin = 'bevel'; // the cheapest join, and at this width it looks the same
		ctx.lineWidth = subWidth();
		ctx.strokeStyle = COL.subBorder;
		ctx.stroke();
		ctx.lineJoin = 'round';
	}

	// What's under a screen point: { unit } (index), { country } (id), { lake } (its name, '' if it has
	// none), { place, of } (land that is no country's: its name and whose it is) or null. As on World
	// Capitals, a lake is named instead of counting as the land around it; rivers are only scenery.
	function pick(x, y) {
		// Images mode: a picture belongs to its region, even where it hangs over a neighbour (the top one wins)
		for (let k = pinRects.length - 1; k >= 0; k--) {
			const r = pinRects[k];
			if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return { unit: r.i };
		}
		let best = null, bd = (RING + 1.5) ** 2;
		for (const r of rings) {
			const d = (r.x - x) ** 2 + (r.y - y) ** 2;
			if (d < bd) [best, bd] = [r.i, d];
		}
		if (best != null) return { unit: best };
		return pickShape(x, y);
	}
	// what a click picks if no ring takes it: a lake, a unit, another country or a place
	function pickShape(x, y) {
		const f = free();
		const cx = f.x0 + f.w / 2, cy = f.y0 + f.h / 2;
		if ((x - cx) ** 2 + (y - cy) ** 2 > cam.scale ** 2) return null; // off the globe
		const ll = proj.invert([x, y]);
		if (!ll || !isFinite(ll[0])) return null;
		const w = waterSet(), z = webZoom();
		for (const { f: lake, m } of w ? w.lakes : []) {
			if (lake.properties.mz <= z + LAKE_LEAD && geoDistance(m.centre, ll) < m.reach && geoContains(lake, ll)) return { lake: lake.properties.n || '' };
		}
		for (let i = 0; i < units.length; i++) {
			if (inBounds(units[i].m.bounds, ll) && geoContains(units[i].feature, ll)) return { unit: i };
		}
		for (const c of world) {
			if ((openId && c.id === openId) || !inBounds(c.m.bounds, ll) || !geoContains(c.feature, ll)) continue;
			return c.id ? { country: c.id } : { place: c.name, of: c.of };
		}
		return null;
	}

	/* ---------- dragging, zooming, clicking ---------- */
	const pointers = new Map();
	let drag = null, pinch = null, moved = false;
	const clampScale = (s) => Math.max(fitScale * 0.45, Math.min(fitScale * 16, s));
	function zoomBy(k) {
		fly = null;
		stir();
		cam.scale = clampScale(cam.scale * k);
		setProjection();
		invalidate();
	}
	canvas.addEventListener('pointerdown', (e) => {
		canvas.setPointerCapture(e.pointerId);
		pointers.set(e.pointerId, [e.clientX, e.clientY]);
		moved = false;
		fly = null;
		if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, lon: cam.lon, lat: cam.lat };
		else if (pointers.size === 2) {
			const [a, b] = [...pointers.values()];
			pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), scale: cam.scale };
			drag = null;
			moved = true;
		}
	});
	canvas.addEventListener('pointermove', (e) => {
		if (!pointers.has(e.pointerId)) {
			if (e.pointerType === 'mouse' && !spin) onHover(pick(e.clientX, e.clientY));
			return;
		}
		pointers.set(e.pointerId, [e.clientX, e.clientY]);
		if (pinch && pointers.size === 2) {
			const [a, b] = [...pointers.values()];
			cam.scale = clampScale((pinch.scale * Math.hypot(a[0] - b[0], a[1] - b[1])) / pinch.d);
		} else if (drag) {
			const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
			if (!moved && Math.hypot(dx, dy) < 5) return;
			moved = true;
			canvas.parentElement.classList.add('dragging');
			const k = 1 / (cam.scale * DEG);
			cam.lon = drag.lon - dx * k;
			cam.lat = Math.max(-85, Math.min(85, drag.lat + dy * k));
		}
		stir();
		setProjection();
		invalidate();
	});
	const lift = (e) => {
		if (!pointers.has(e.pointerId)) return;
		pointers.delete(e.pointerId);
		canvas.parentElement.classList.remove('dragging');
		if (pointers.size < 2) pinch = null;
		if (!pointers.size) {
			if (!moved && e.type === 'pointerup' && !spin) onClick(pick(e.clientX, e.clientY)); // the spinning globe is only for looking at
			drag = null;
		}
	};
	canvas.addEventListener('pointerup', lift);
	canvas.addEventListener('pointercancel', lift);
	canvas.addEventListener('pointerleave', () => onHover(null));
	canvas.addEventListener('wheel', (e) => {
		e.preventDefault();
		zoomBy(Math.exp(-e.deltaY * (e.deltaMode ? 0.03 : 0.0015)));
	}, { passive: false });
	window.addEventListener('resize', resize);

	return {
		resize, invalidate, frame, zoomBy, pick, point,
		setWorld(list) {
			world = list.map((c) => ({ ...c, m: measure(c.feature), detail: {} }));
			stamp++;
			invalidate();
		},
		// the same shapes in more detail ('mid' or 'high'), in the same order as setWorld's
		setWorldDetail(name, features) {
			if (features.length !== world.length) return;
			world.forEach((c, i) => (c.detail[name] = features[i]));
			stamp++;
			invalidate();
		},
		// name: 'low' or 'high'; lakes and rivers: GeoJSON features with properties mz (the zoom they show from) and r (rank)
		setWater(name, lakes, rivers) {
			water[name] = { lakes: lakes.map(measureWater), rivers: rivers.map(measureWater) };
			stamp++;
			invalidate();
		},
		// features: GeoJSON features with properties.name, or [] to close the country
		setUnits(features, countryId) {
			units = features.map((feature) => ({ feature, m: measure(feature) }));
			openId = features.length ? countryId : null;
			tiny = { scale: 0, set: new Set(), full: false };
			pinRects = [];
			invalidate();
		},
		unitCentre: (i) => (units[i] ? point(units[i].m.centre) : null),
		pinRects: () => pinRects, // (Images mode: where the pictures were drawn last; for the checks)
		// data/borders.json: { q, c: { id: [[x0, y0, dx, dy, ...], ...] } } in steps of 1/q degree
		setBorders(doc) {
			borders = Object.values(doc.c).map((lines) => {
				// each line as lon/lat in degrees, then a coarser copy of it (a point every 7 km at most, a
				// third as many points) for the globe seen whole, where a pixel is 15 km or more
				const fine = lines.map((f) => {
					const pts = [];
					for (let j = 0, x = 0, y = 0; j < f.length; j += 2) pts.push([(x += f[j]) / doc.q, (y += f[j + 1]) / doc.q]);
					return pts;
				});
				const coarse = fine.map((pts) => simplify(pts, 0.07));
				const pack = (list) => {
					const xyz = new Float32Array(list.reduce((t, pts) => t + pts.length, 0) * 3), starts = new Int32Array(list.length + 1);
					let k = 0;
					list.forEach((pts, l) => {
						starts[l] = k;
						for (const [lon, lat] of pts) {
							const lam = lon * DEG, phi = lat * DEG;
							xyz[k++] = Math.cos(phi) * Math.cos(lam);
							xyz[k++] = Math.cos(phi) * Math.sin(lam);
							xyz[k++] = Math.sin(phi);
						}
					});
					starts[list.length] = k;
					return { xyz, starts };
				};
				const b = { fine: pack(fine), coarse: pack(coarse) };
				// the middle of the country's lines, and how far round the globe its farthest point is from it
				const P = b.fine.xyz;
				let sx = 0, sy = 0, sz = 0;
				for (let j = 0; j < P.length; j += 3) [sx, sy, sz] = [sx + P[j], sy + P[j + 1], sz + P[j + 2]];
				const len = Math.hypot(sx, sy, sz) || 1;
				b.c = [sx / len, sy / len, sz / len];
				let minDot = 1;
				for (let j = 0; j < P.length; j += 3) minDot = Math.min(minDot, P[j] * b.c[0] + P[j + 1] * b.c[1] + P[j + 2] * b.c[2]);
				b.reach = Math.acos(Math.max(-1, Math.min(1, minDot)));
				return b;
			});
			invalidate();
		},
		// the spinning globe: start it (tilted to show the north, on the whole screen: the page gives the map
		// no insets while it spins), go faster, pause and start again, or stop and fly back to where the view was
		spinStart() {
			if (spin) return;
			spin = { level: 1, speed: 0, paused: false, last: 0, back: { cam: { ...cam }, fitScale } };
			const to = cameraFor(null);
			fitScale = to.scale;
			fly = { from: { ...cam }, dl: 0, to: { lon: cam.lon, lat: 20, scale: to.scale * 0.95 }, t0: performance.now(), ms: 1400 };
			setProjection();
			invalidate();
		},
		spinFaster() {
			if (!spin) return;
			spin.level = (spin.level % 3) + 1;
			if (spin.paused) pauseSpin(); // faster from a pause starts it again
		},
		spinPause: pauseSpin,
		spinStop() {
			if (!spin) return;
			const back = spin.back;
			spin = null;
			fitScale = back.fitScale;
			let dl = back.cam.lon - cam.lon;
			dl = ((dl + 540) % 360) - 180;
			fly = { from: { ...cam }, dl, to: back.cam, t0: performance.now(), ms: 1000 };
			setProjection();
			invalidate();
		},
		spinning: () => !!spin,
		lookAt(i) {
			// bring a unit into view if it's off screen or round the back
			const u = units[i];
			if (!u) return;
			const pt = point(u.m.centre), f = free();
			if (pt && pt[0] > f.x0 + 20 && pt[0] < f.x1 - 20 && pt[1] > f.y0 + 20 && pt[1] < f.y1 - 20) return;
			let dl = u.m.centre[0] - cam.lon;
			dl = ((dl + 540) % 360) - 180;
			fly = { from: { ...cam }, dl, to: { lon: u.m.centre[0], lat: Math.max(-85, Math.min(85, u.m.centre[1])), scale: cam.scale }, t0: performance.now(), ms: 450 };
			invalidate();
		},
		cam,
		state: () => ({ units: units.length, openId, tiny: [...tiny.set], scale: cam.scale, fitScale, level: level(), water: Object.keys(water).filter((k) => water[k]), asked: [...asked], spin: spin && { level: spin.level, speed: spin.speed, paused: spin.paused }, moving, drawing: !!raf, borders: borders.length }),
	};
}
