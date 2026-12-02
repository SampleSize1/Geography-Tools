# World Waters

Find every ocean, sea, lake and river on a 3D globe or a flat map.

**Use it here: [samplesize1.com/tools/water-atlas](https://samplesize1.com/tools/water-atlas/)**

**In beta.** First built by [Vad Myro](https://github.com/vadmyro/world-waters), who offered it to the site; made part of it by [@samplesize_1](https://www.instagram.com/samplesize_1/), on [World Capitals](../capital-atlas/)' map and code.

## What it does

- 543 waters: 5 oceans, 65 seas, 60 gulfs and bays, 40 straits and channels, 158 lakes and 215 rivers
- Study one kind at a time, and each kind by ocean (seas, gulfs, straits) or by continent (lakes, rivers), or all of them at once
- A 3D globe or a flat map, and you can switch at any time, even mid-test
- **Explore**, **Learn** (a miss comes back a few questions later, and once more after that) and **Test** (every water in the selection once, timed, with your best score saved)
- Two kinds of question: you get a water's name and click it ("Click the strait"), or a water lights up and you type its name
- Small lakes and straits get a ring you can click, crowded ones a bubble that zooms in to them, and a click near a river counts
- Typed names leave out "Lake", "River" or "Sea" where it's clear without ("Baikal", "Mediterranean"), and take other names (Huang He, La Manche, the Arabian Gulf); an old name (Zaire) gets "that's an old name" instead of a plain miss
- Easy and Hard: in Hard, clicks only flash green or red and nothing stays coloured until the end, and typed answers get one try, spelled right
- The names of the waters on the map (L or the Names button) in Explore and on a finished round's map; in a quiz they'd be the answers
- English and 25 other languages, the whole page in each, with every water's name in each language that has its own script (Arabic, Persian, Hebrew and Urdu laid out right to left)
- Voice commands to zoom ("Danube", "Mediterranean", "Europe", a country's name) in Chrome, Edge and Safari
- Progress and best scores stay in your browser: no account, nothing is sent anywhere

## Files

This tool is one folder of [Geography Tools](../README.md) and runs on World Capitals' code: its page loads [`../capital-atlas/app.js`](../capital-atlas/app.js), which reads `<html data-subject="waters">` and takes what differs from World Capitals (the question, which spellings count, the prompts and hints) from [`../capital-atlas/subjects.js`](../capital-atlas/subjects.js) and [`../capital-atlas/waters.js`](../capital-atlas/waters.js) (the kinds of water, the lists, other names and old names). Its words and languages are World Capitals' too (`../capital-atlas/text.js` and `lang/`). To run it on your computer, see [Run them yourself](../README.md#run-them-yourself).

| File | What it is |
| --- | --- |
| `index.html` | The page: World Capitals' page with this tool's title, buttons and credits |
| `data/waters.json` | The waters (TopoJSON): their shapes, lighter, for the world view, and a list of each one's name, kind, list, label point and size |
| `data/waters-high.json` | The same shapes with every point, loaded after the page for closer in |
| [`../scripts/build-water-atlas.mjs`](../scripts/build-water-atlas.mjs) | Builds both from Natural Earth and World Capitals' map files (instructions at the top) |

## Licences and credits

- **Code**: MIT, see [LICENSE](../LICENSE). First written by Vad Myro, whose [World Waters](https://github.com/vadmyro/world-waters) this started from.
- **Map**: [Natural Earth](https://www.naturalearthdata.com/) 1:50m and 1:10m marine areas, 1:10m rivers, and World Capitals' 1:10m lakes and rivers, public domain. Six straits are drawn by hand where Natural Earth has none or a broken one.
- **Names in other languages**: Natural Earth (from Wikidata), with some written by hand; sources and licences in [`../capital-atlas/lang/LICENSES.md`](../capital-atlas/lang/LICENSES.md).
- **d3-geo, d3-array and topojson-client** by Mike Bostock: ISC, see the [licenses](../licenses/) folder.

## Updates and feedback

This folder is copied automatically from [samplesize1.com](https://samplesize1.com/tools/) whenever the tool changes, so edits made directly here would be overwritten. Found a bug or a misplaced water, or have an idea? [Open an issue](https://github.com/SampleSize1/Geography-Tools/issues) and say which tool it's about.
