# World Cities

Find the world's biggest cities on a 3D globe or a flat map.

**Use it here: [samplesize1.com/tools/city-atlas](https://samplesize1.com/tools/city-atlas/)**

**In beta.** Made by [@samplesize_1](https://www.instagram.com/samplesize_1/), on [World Capitals](../capital-atlas/)' map and code.

## What it does

- Every city of a million people or more in 2025, by the United Nations' count, named after a place [Natural Earth](https://www.naturalearthdata.com/) has there: 459 cities in 125 countries (the list, and the UN's cities left out and why, is in [`CITIES.md`](CITIES.md))
- The UN counts a city the same way in every country (the [Degree of Urbanisation](https://population.un.org/wup/faqs): the whole area around it where at least 1,500 people live on each square kilometre), not a city's legal limits or a metropolitan area, which differ wildly from one country to the next
- Study one region at a time (a continent, or a part of one), and choose the size: the 33 cities of 10 million or more first, then 5, 2 or 1 million and more
- A 3D globe or a flat map, and you can switch at any time, even mid-test
- **Explore** (each city's country, size and whether it is its country's capital), **Learn** (a miss comes back a few questions later, and once more after that) and **Test** (every city in the selection once, timed, with your best score saved)
- Two kinds of question: you get a city's name and click it, or a city lights up and you type its name
- Every city is a ring; rings close together are one bubble with how many it holds, and a click on it zooms in to them
- Typed names take the city's own spelling too (Moskva, Krung Thep Maha Nakhon) and its English one; an old name (Bombay, Saigon) gets "that's an old name" instead of a plain miss
- Easy and Hard: in Hard, clicks only flash green or red and nothing stays coloured until the end, and typed answers get one try, spelled right
- The cities' names on the map (L or the Names button) in Explore and on a finished round's map; in a quiz they'd be the answers
- English and 25 other languages, the whole page in each, with every city's name in each (Arabic, Persian, Hebrew and Urdu laid out right to left)
- Voice commands to zoom ("Lagos", "Japan", "Europe") in Chrome, Edge and Safari
- Progress and best scores stay in your browser: no account, nothing is sent anywhere

## Files

This tool is one folder of [Geography Tools](../README.md) and runs on World Capitals' code: its page loads [`../capital-atlas/app.js`](../capital-atlas/app.js), which reads `<html data-subject="cities">` and takes what differs from World Capitals (the question, which spellings count, the prompts and hints) from [`../capital-atlas/subjects.js`](../capital-atlas/subjects.js) and [`../capital-atlas/cities.js`](../capital-atlas/cities.js) (the sizes and the English names that count). Its words and languages are World Capitals' too (`../capital-atlas/text.js` and `lang/`, which hold every city's name in each language). To run it on your computer, see [Run them yourself](../README.md#run-them-yourself).

| File | What it is |
| --- | --- |
| `index.html` | The page: World Capitals' page with this tool's title, buttons, credits and its Size row |
| `data/cities.json` | The cities: each one's English name, country, the UN's centre for it (its population-weighted middle), its people in 2025 (thousands), whether it is its country's capital, and its other English names |
| `CITIES.md` | Every city of the UN's of a million or more: in, or left out and why; and how the cities were checked against Natural Earth and Wikidata |

## Licences and credits

- **Code**: MIT, see [LICENSE](../LICENSE).
- **Cities, their centres and figures**: United Nations, Department of Economic and Social Affairs, Population Division (2025), *World Urbanization Prospects 2025*, file 21 (cities by the Degree of Urbanisation), [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/), see the [licenses](../licenses/) folder. The names and the list are this site's work from it, not the UN's.
- **Which place a city is, and its names in other languages**: [Natural Earth](https://www.naturalearthdata.com/) populated places (public domain), whose names come from Wikidata, and [Wikidata](https://www.wikidata.org/) (CC0); sources in [`../capital-atlas/lang/LICENSES.md`](../capital-atlas/lang/LICENSES.md).
- **Map**: Natural Earth, public domain (World Capitals' map files).
- **d3-geo, d3-array and topojson-client** by Mike Bostock: ISC, see the [licenses](../licenses/) folder.

## Updates and feedback

This folder is copied automatically from [samplesize1.com](https://samplesize1.com/tools/) whenever the tool changes, so edits made directly here would be overwritten. Found a bug or a city in the wrong place, or have an idea? [Open an issue](https://github.com/SampleSize1/Geography-Tools/issues) and say which tool it's about.
