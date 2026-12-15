// @ts-check
// What World Cities (the fifth subject of this page code: <html data-subject="cities">) knows about its cities, with no
// page code: which cities a selection takes in, and the English names that count as a typed answer. The cities
// themselves are ../city-atlas/data/cities.json, built by tools-src/city-atlas/build/build.mjs from the UN's World
// Urbanization Prospects 2025 (each: id, n its English name, c its country's id, lon and lat the UN's centre for it, p
// thousands of people in 2025, cap if it is its country's capital, a its other English names, o its old ones).
// Checking an answer is subjects.js's makeChecker, as for the countries.

/* ---------------- selections ---------------- */
// A selection is one of World Capitals' regions and the least size, in millions of people: 'world.10', 'europe.1',
// 'east-asia.5'. Each size takes in the bigger ones (the Size row: the biggest only, or more). Several regions are
// joined by '+' before the size: 'europe+east-asia.1'.
export const SIZES = [10, 5, 2, 1];
export const FIRST = 'world.10'; // the world's biggest cities: where a first visit starts
/** @param {string} key */
export const regionOf = (key) => String(key).split('.')[0];
/** @param {string} key */
export const sizeOf = (key) => Number(String(key).split('.')[1]);
/** @param {string} region @param {number} size */
export const selection = (region, size) => `${region}.${size}`;
/** @param {string} key @param {string[]} regions the region keys there are */
export function isSelection(key, regions) {
	const [r, s, more] = String(key).split('.');
	return !more && r.split('+').every((k) => regions.includes(k)) && SIZES.includes(Number(s));
}
/** big enough for a selection's size @param {any} c @param {string} key */
export const bigEnough = (c, key) => c.p >= sizeOf(key) * 1000;

/* ---------------- typed answers ---------------- */
// Every English spelling of a city's name that counts: its name and its other names (the UN's own, "Tōkyō", "Al-Qahirah";
// Wikidata's English one; a few by hand: build/content.mjs). Its old names are `o` ("Bombay": "that's an old name").
/** @param {any} c */
export const nameForms = (c) => [c.n, ...(c.a || [])];
