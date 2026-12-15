// @ts-check
// Every word World Capitals, World Countries and World Flags show, and the names in the language in use.
//
// EN below is the English text. A key with a subject in front ('capitals.sub') is that tool's own wording and
// wins over the plain key. Other languages come from lang/<code>.json (built by tools-src/capital-atlas/lang.mjs):
// country, capital, place and water names for all of them, and the interface (ui) for the ones it has been
// translated into. Picking, loading and looking up a language is /js/language.js, the same for every tool; the
// start-up text (the loading line) is in the page. No page code here.
//
// {name} in a text is filled in; a text can also be { one: '…', other: '…' } (or few / many), picked by the number n.

export const EN = {
	/* ---------- the page ---------- */
	map_aria: 'Map of the world. Drag to move, scroll or pinch to zoom, click a country to select it.',
	home_aria: 'SampleSize_1 home page',
	'capitals.sub': 'Learn the capital of every country',
	'countries.sub': 'Find every country on the map',
	'flags.sub': 'Learn the flag of every country',
	loading: 'Loading',
	world_map: 'World map',
	answer_aria: 'Your answer',
	enter: 'Enter',
	r_misspelled: 'misspelled (½ point)',
	r_hint: 'Click any country to see how it went.',
	r_again: 'Go again',
	r_practice: 'Practise the misses',
	stat_acc: 'Accuracy',
	stat_time: 'Time',
	stat_streak: 'Streak',
	rail_aria: 'Regions',
	rail_pick: 'Study one or more', // (the regions list's title: one region, or several picked together)
	rail_one: 'One',
	rail_one_how: 'Pick a region, or one of its parts, to study just that.',
	rail_more: 'Several',
	rail_more_how: 'Ctrl-click (⌘-click on a Mac), or press and hold on a phone, to add a region or part, or take it off. The arrow beside a region shows its parts without picking it. Each mix keeps its own best.',
	rail_open: 'Show the parts of {region}',
	rail_close: 'Hide the parts of {region}',
	keys_regions: '<kbd>{ctrl}</kbd> + click add a region or part, or take it off',
	key_ctrl: 'Ctrl', // (the Ctrl key's name on a keyboard: Strg in German)
	view: 'View',
	names: 'Names',
	names_title: 'Names of oceans, seas, lakes and rivers on the map (L)',
	names_on: 'Water names on.',
	names_off: 'Water names off.',
	sound_on: 'Sound on',
	sound_off: 'Sound off',
	keys_sound: '<kbd>M</kbd> sound',
	keys_images: '<kbd>I</kbd> Images mode', // the hidden mode for pinning your own pictures to countries (English only)
	// voice commands, which listen in English in every language
	voice: 'Voice',
	voice_title: 'Voice commands (V). Say a place, like “Caribbean”, “Japan” or “Europe”, or “globe” / “map”.',
	voice_listening: 'Listening… say “Caribbean”, “Japan”, “globe” or “map”',
	voice_need: 'Voice commands need Chrome, Edge or Safari. Firefox doesn’t support speech recognition.',
	voice_not_allowed: 'Microphone blocked. Allow it from the icon in the address bar.',
	voice_service: 'Speech recognition isn’t allowed on this page.',
	voice_no_mic: 'No microphone found. Plug one in, then turn Voice on again.',
	voice_lang: 'Speech recognition doesn’t support this browser’s language.',
	voice_network: 'Can’t reach the speech service. Retrying…',
	voice_not_cmd: '“{text}” isn’t a command',
	voice_partial: '“{text}”…',
	voice_no_names: '“{text}”: country names aren’t commands during a quiz here',
	voice_did: '“{text}” → {view}',
	correct_short: 'Correct.',
	done: 'Done',
	globe: 'Globe',
	globe_title: '3D globe (G switches)',
	flat: 'Flat map',
	flat_title: 'Flat map (G switches)',
	zoom_to: 'Zoom to',
	zoom_out: 'Zoom −',
	zoom_out_title: 'Zoom out (−)',
	zoom_in: 'Zoom +',
	zoom_in_title: 'Zoom in (+)',
	reset: 'Reset view',
	reset_title: 'Back to the region you’re studying (Esc)',
	view_hint_narrow: 'Zoom only moves the map; the quiz carries on. Pinch to zoom, drag to move.',
	settings: 'Settings',
	prefs: 'Preferences',
	keys_title: 'Keys',
	card_title: 'Name card',
	card_size: 'Size',
	card_place: 'Place',
	card_top: 'Top',
	card_bottom: 'Bottom',
	card_style: 'Style',
	card_card: 'Card',
	card_flat: 'Gradient',
	sound_title: 'Sound',
	on: 'On',
	off: 'Off',
	help_aria: 'What this does',
	start_q: 'What would you like to do?',
	start_foot: 'You can switch at any time.',
	progress: 'You know {n} of {m}',
	result_best: 'New best',
	result_save: 'Save as a picture',
	close: 'Close',
	// a language with names but no translated interface (shown in English, so {lang} is in its own name)
	lang_note: '', // (in other languages: that voice answers are English only)
	mode: 'Mode',
	mode_study: 'Explore',
	mode_practice: 'Learn',
	mode_test: 'Test',
	questions: 'Questions',
	'capitals.fmt_click': 'Click the capital',
	'capitals.fmt_type': 'Type the capital',
	'countries.fmt_click': 'Click the country',
	'countries.fmt_type': 'Type the name',
	'flags.fmt_click': 'Click the country',
	'flags.fmt_type': 'Type the country',
	difficulty: 'Difficulty',
	easy: 'Easy',
	hard: 'Hard',
	find: 'Find a country',
	search_ph: 'Country or capital, e.g. Peru, Oslo',
	restart: 'Restart',
	clean: 'Clean view',
	// the credit line: {ne}, {cf}, {fi} and {vm} are its links (Natural Earth, country-flags, flag-icons, Vad Myro's World Waters)
	'capitals.credit': 'Map: {ne} (public domain). Capitals checked October 2026. Made by @samplesize_1.',
	'countries.credit': 'Map: {ne} (public domain). The 197 countries of World Capitals. Made by @samplesize_1.',
	'flags.credit': 'Map: {ne} (public domain). Flags: {cf}, from Wikimedia Commons (public domain); Syria’s and Kyrgyzstan’s current flags from {fi} (MIT). Checked November 2026. Made by @samplesize_1.',
	// added to the credit in any other language
	names_credit: 'Names in other languages: Unicode CLDR (countries) and Natural Earth, from Wikidata (capitals, seas, lakes and rivers).',
	prev: 'Previous',
	next: 'Next',
	back: 'Back',
	skip: 'Skip',
	show_me: 'Show me',
	give_up: 'Give up',
	clean_exit: 'Exit clean view',
	confirm_title: 'End this test?',
	end_test: 'End test',
	keep_going: 'Keep going',

	/* ---------- regions ---------- */
	'region.world': 'World',
	'region.europe': 'Europe',
	'region.asia': 'Asia',
	'region.north-america': 'North America',
	'region.south-america': 'South America',
	'region.africa': 'Africa',
	'region.oceania': 'Oceania',
	'region.north-central-america': 'North & Central America',
	'region.caribbean': 'Caribbean',
	'region.northern-europe': 'Northern Europe',
	'region.western-europe': 'Western Europe',
	'region.southern-europe': 'Southern Europe',
	'region.eastern-europe': 'Eastern Europe',
	'region.east-asia': 'East Asia',
	'region.southeast-asia': 'Southeast Asia',
	'region.south-central-asia': 'South & Central Asia',
	'region.middle-east': 'Middle East',
	'region.north-africa': 'North Africa',
	'region.west-africa': 'West Africa',
	'region.east-africa': 'East Africa',
	'region.southern-africa': 'Southern Africa',
	'region.australia-melanesia': 'Australia & Melanesia',
	'region.micronesia-polynesia': 'Micronesia & Polynesia',
	'region.pacific': 'Pacific islands',

	/* ---------- the prompt and the quiz ---------- */
	nothing_to_study: 'Nothing to study here',
	pick_country: 'Pick a country',
	study_meta_all: { one: '{n} country · click it, or → to carry on', other: '{n} countries · click one, or ← → to carry on' },
	study_meta: '{i} of {n} · ← → to move, or click any country',
	no_countries: 'No countries in this selection',
	test_complete: 'Test complete',
	set_learned: 'Set learned',
	test_finished: 'Test finished',
	review_meta: '{acc}% accuracy · {time} · best {best}/{total}',
	n_of_n: '{a} of {n}',
	meta_answered: '{region} · {a}/{n} answered',
	meta_learned: '{region} · {a}/{n} learned',
	last_one: 'This is the last one left.',
	outside: 'That’s {name}, outside {region}.',
	not_that_glow: 'Not that one. Click the glowing country.',
	that_glow: 'That’s {name}. Click the glowing country.',
	not_that: 'Not that one.',
	type_to_go_on: 'Type “{answer}” to carry on.',
	correct_that: 'Correct, that’s {name}.',
	it_was: 'It was {name}.',
	r_correct: 'correct',
	r_first: 'first try',
	r_gave_up: 'gave up',
	r_missed: 'missed',
	r_needed_help: 'needed help',
	type_x: 'Type {answer}',
	flag_to_find: 'The flag to find',
	here_it_is: 'Here it is. Click the glowing country',
	type_it: 'Type it to carry on.',
	restarting: 'Restarting',
	switching_to: 'Switching to {region}',
	changing_mode: 'Changing mode',
	changing_format: 'Changing the question type',
	changing_level: 'Changing the difficulty',
	leaving: 'Leaving this page',
	// {what} is one of the six above
	confirm_msg: 'You’ve answered {a} of {n} ({region}). {what} ends this test, and it won’t count toward your best score.',
	hint_practice: 'Misses come back until you get them right. Countries you’ve missed before come up first.',
	hint_test: 'Every country in the region once, timed. Your best score is saved for each region.',
	hint_click_easy: 'Countries you’ve answered stay green or red, and a wrong click tells you which country it was.',
	hint_click_hard: 'Clicks flash green or red, but nothing stays coloured until the end and wrong clicks aren’t named: each question stands on its own.',
	hint_type_easy: 'Guess as often as you like, skip back and forth between countries (Enter with nothing typed skips), or give up to see the answer. A small misspelling turns the country yellow and counts as half a point.',
	// the keys: only the words between the <kbd> tags change
	keys: '<kbd>←</kbd><kbd>→</kbd> previous / next · <kbd>1</kbd>–<kbd>0</kbd> zoom · <kbd>+</kbd><kbd>−</kbd> zoom in / out · <kbd>Esc</kbd> deselect, then back to the region ·<kbd>G</kbd> globe / flat map · <kbd>V</kbd> voice · <kbd>L</kbd> water names · <kbd>C</kbd> clean view',
	// the same, where voice is English-only and so not offered
	no_best: 'No saved result for this selection yet.',
	best_here: 'Best here: <b>{score}/{total}</b> in <b>{time}</b>',
	best_test: 'Best test here: <b>{score}/{total}</b> in <b>{time}</b>',
	best_test_none: 'No test taken here yet.',
	lake_is: 'That’s {name}.',
	a_lake: 'That’s a lake.',
	not_country: '{name} isn’t a country in this quiz.',
	place_of: '{name} ({of})',

	/* ---------- typed answers ---------- */
	try_again: 'Try again.',
	not_quite: 'Not quite. Try again, skip it, or give up.',
	close_note: 'Close: it’s spelled {answer}. Half a point.',
	so_close_hard: 'So close, but Hard needs the exact spelling: {answer}.',

	/* ---------- World Capitals ---------- */
	'capitals.study_hint': 'Step through each country with the arrows, or click any country to see its capital. No score.',
	'capitals.click_hint': 'You get a capital; click its country. Small countries have a ring you can click.',
	'capitals.type_hint': 'A country lights up; type its capital. Accents don’t matter. On Easy, a small spelling slip counts as half a point.',
	'capitals.type_hard_hint': 'One try per country, spelled right (accents and capitals don’t matter). Enter with nothing typed gives up.',
	'capitals.placeholder': 'Type the capital',
	'capitals.click_ask': 'Click the country whose capital is',
	'capitals.type_ask': 'What’s the capital of',
	'capitals.type_reveal': 'The capital of {name} is',
	'capitals.capital_of': '{capital} is the capital of {name}.',
	'capitals.former': '{typed} used to be the capital.',
	'capitals.other': '{capital} is the capital of {name}.',
	'capitals.tell': '{name}’s capital is {capital}.',
	'capitals.fact': '{name}: {capital}.',
	'capitals.pair': '{name}: {capital}',
	'capitals.outside': '{name}: {capital}. It’s outside {region}.',
	'capitals.miss_click': 'It was {name}.',

	/* ---------- World Countries ---------- */
	'countries.study_hint': 'Step through each country with the arrows, or click any country to see its name. No score.',
	'countries.click_hint': 'You get a country’s name; click it on the map. Small countries have a ring you can click.',
	'countries.type_hint': 'A country lights up; type its name. Accents don’t matter, and short names count (UK, Ivory Coast). On Easy, a small spelling slip counts as half a point.',
	'countries.type_hard_hint': 'One try per country, spelled right (accents and capital letters don’t matter). Enter with nothing typed gives up.',
	'countries.placeholder': 'Type the country',
	'countries.click_ask': 'Click the country',
	'countries.type_ask': 'Type the name of',
	'countries.the_glowing': 'the glowing country',
	'countries.type_reveal': 'The glowing country is',
	'countries.former': '{typed} is an old name.',
	'countries.other': '{name} is somewhere else.',
	'countries.tell': 'This is {name}.',
	'countries.fact': 'That’s {name}.',
	'countries.outside': 'That’s {name}, outside {region}.',
	'countries.miss_click': 'That’s {clicked}.',

	/* ---------- World Flags ---------- */
	'flags.study_hint': 'Step through each country with the arrows, or click any country to see its flag. No score.',
	'flags.click_hint': 'You get a flag; click its country. Small countries have a ring you can click.',
	'flags.type_hint': 'You get a flag; type the country’s name. Accents don’t matter, and short names count (UK, Ivory Coast). On Easy, a small spelling slip counts as half a point.',
	'flags.type_hard_hint': 'One try per flag, the country spelled right (accents and capital letters don’t matter). Enter with nothing typed gives up.',
	'flags.placeholder': 'Type the country',
	'flags.click_ask': 'Click the country with this flag',
	'flags.type_ask': 'Whose flag is this?',
	'flags.type_reveal': 'This is the flag of',
	'flags.former': '{typed} is an old name.',
	'flags.other': 'That’s not {name}’s flag.',
	'flags.tell': 'It’s the flag of {name}.',
	'flags.fact': 'That’s the flag of {name}.',
	'flags.outside': 'That’s {name}, outside {region}.',
	'flags.miss_click': 'That’s {clicked}. It was {name}.',

	/* ---------- World Waters (its own words for what the others say about countries) ---------- */
	'waters.sub': 'Find every ocean, sea, lake and river',
	'waters.map_aria': 'Map of the world. Drag to move, scroll or pinch to zoom, click an ocean, sea, lake or river to select it.',
	'waters.r_hint': 'Click any water to see how it went.',
	'waters.rail_aria': 'Kinds of water',
	'waters.rail_one_how': 'Pick a kind of water, or one of its oceans or continents, to study just that.',
	'waters.rail_more_how': 'Ctrl-click (⌘-click on a Mac), or press and hold on a phone, to add a kind of water or one of its parts, or take it off. The arrow beside a kind shows its parts without picking it. Each mix keeps its own best.',
	'waters.fmt_click': 'Click the water',
	'waters.fmt_type': 'Type the name',
	'waters.find': 'Find a water',
	'waters.search_ph': 'Ocean, sea, lake or river, e.g. Nile',
	// {ne} is the link to Natural Earth
	'waters.credit': 'Map: {ne} (public domain). Oceans, seas, lakes and rivers from Natural Earth too. Created by {vm}. Adapted and maintained by @samplesize_1.', // {vm}: Vad Myro, linked
	'waters.reset_title': 'Back to the waters you’re studying (Esc)',
	'waters.voice_title': 'Voice commands (V). Say a place, like “Mediterranean”, “Danube” or “Europe”, or “globe” / “map”.',
	'waters.voice_no_names': '“{text}”: the names of waters aren’t commands during a quiz here',
	'waters.voice_listening': 'Listening… say “Mediterranean”, “Danube”, “globe” or “map”',
	'waters.keys': '<kbd>←</kbd><kbd>→</kbd> previous / next · <kbd>1</kbd>–<kbd>0</kbd> zoom · <kbd>+</kbd><kbd>−</kbd> zoom in / out · <kbd>Esc</kbd> deselect, then back to the selection · <kbd>G</kbd> globe / flat map · <kbd>V</kbd> voice · <kbd>L</kbd> names · <kbd>C</kbd> clean view',
	'waters.names_title': 'Names of the waters on the map (L), in Explore and on a finished round’s map',
	'waters.pick_country': 'Pick a water',
	'waters.study_meta_all': { one: '{n} water · click it, or → to carry on', other: '{n} waters · click one, or ← → to carry on' },
	'waters.study_meta': '{i} of {n} · ← → to move, or click any water',
	'waters.no_countries': 'No waters in this selection',
	'waters.not_that_glow': 'Not that one. Click the glowing water.',
	'waters.that_glow': 'That’s {name}. Click the glowing water.',
	'waters.here_it_is': 'Here it is. Click the glowing water',
	'waters.hint_practice': 'Misses come back until you get them right. Waters you’ve missed before come up first.',
	'waters.hint_test': 'Every water in the selection once, timed. Your best score is saved for each selection.',
	'waters.hint_click_easy': 'Waters you’ve answered stay green or red, and a wrong click tells you which one it was.',
	'waters.hint_type_easy': 'Guess as often as you like, skip back and forth (Enter with nothing typed skips), or give up to see the answer. A small misspelling turns it yellow and counts as half a point.',
	'waters.confirm_msg': 'You’ve answered {a} of {n} ({region}). {what} ends this test, and it won’t count toward your best score.',
	'waters.study_hint': 'Step through each water with the arrows, or click any ocean, sea, lake or river to see its name. No score.',
	'waters.click_hint': 'You get a name; click it on the map. Small lakes and straits have a ring you can click, and a click near a river counts.',
	'waters.type_hint': 'An ocean, sea, lake or river lights up; type its name. Accents don’t matter, and “Lake” or “River” can be left out. On Easy, a small spelling slip counts as half a point.',
	'waters.type_hard_hint': 'One try each, spelled right (accents and capital letters don’t matter). Enter with nothing typed gives up.',
	'waters.placeholder': 'Type the name',
	'waters.type_ask': 'Type the name of',
	'waters.former': '{typed} is an old name.',
	'waters.other': '{name} is somewhere else.',
	'waters.tell': 'This is {name}.',
	'waters.fact': 'That’s {name}.',
	'waters.outside': 'That’s {name}, outside {region}.',
	'waters.miss_click': 'That’s {clicked}.',
	'waters.land_is': 'That’s {name}: land, not water.',
	'waters.land': 'That’s land, not water.',
	// several waters too small to see, in one ring: a click zooms in to them
	'waters.bubble_aria': '{n} small waters here: click to zoom in',
	// the list on the left: the kinds of water, then each one's oceans or continents (the continents are region.*)
	'waters.group.all': 'All waters',
	'waters.group.oceans': 'Oceans',
	'waters.group.seas': 'Seas',
	'waters.group.gulfs': 'Gulfs & bays',
	'waters.group.straits': 'Straits & channels',
	'waters.group.lakes': 'Lakes',
	'waters.group.rivers': 'Rivers',
	'waters.ocean.atlantic': 'Atlantic Ocean',
	'waters.ocean.arctic': 'Arctic Ocean',
	'waters.ocean.indian': 'Indian Ocean',
	'waters.ocean.pacific': 'Pacific Ocean',
	'waters.ocean.southern': 'Southern Ocean',
	// one of a kind, under its name on the map and in the name card
	'waters.kind.ocean': 'ocean',
	'waters.kind.sea': 'sea',
	'waters.kind.gulf': 'gulf',
	'waters.kind.bay': 'bay',
	'waters.kind.estuary': 'estuary',
	'waters.kind.strait': 'strait',
	'waters.kind.channel': 'channel',
	'waters.kind.sound': 'sound',
	'waters.kind.lake': 'lake',
	'waters.kind.river': 'river',
	// the question, by kind of water (a whole phrase each: other languages need it, for their genders)
	'waters.click_ask.ocean': 'Click the ocean',
	'waters.click_ask.sea': 'Click the sea',
	'waters.click_ask.gulf': 'Click the gulf',
	'waters.click_ask.bay': 'Click the bay',
	'waters.click_ask.estuary': 'Click the estuary',
	'waters.click_ask.strait': 'Click the strait',
	'waters.click_ask.channel': 'Click the channel',
	'waters.click_ask.sound': 'Click the sound',
	'waters.click_ask.lake': 'Click the lake',
	'waters.click_ask.river': 'Click the river',
	'waters.the_glowing.ocean': 'the glowing ocean',
	'waters.the_glowing.sea': 'the glowing sea',
	'waters.the_glowing.gulf': 'the glowing gulf',
	'waters.the_glowing.bay': 'the glowing bay',
	'waters.the_glowing.estuary': 'the glowing estuary',
	'waters.the_glowing.strait': 'the glowing strait',
	'waters.the_glowing.channel': 'the glowing channel',
	'waters.the_glowing.sound': 'the glowing sound',
	'waters.the_glowing.lake': 'the glowing lake',
	'waters.the_glowing.river': 'the glowing river',
	'waters.type_reveal.ocean': 'The glowing ocean is',
	'waters.type_reveal.sea': 'The glowing sea is',
	'waters.type_reveal.gulf': 'The glowing gulf is',
	'waters.type_reveal.bay': 'The glowing bay is',
	'waters.type_reveal.estuary': 'The glowing estuary is',
	'waters.type_reveal.strait': 'The glowing strait is',
	'waters.type_reveal.channel': 'The glowing channel is',
	'waters.type_reveal.sound': 'The glowing sound is',
	'waters.type_reveal.lake': 'The glowing lake is',
	'waters.type_reveal.river': 'The glowing river is',

	/* ---------- World Cities (its own words for what the others say about countries) ---------- */
	'cities.sub': 'Find the world’s biggest cities',
	'cities.map_aria': 'Map of the world. Drag to move, scroll or pinch to zoom, click a city’s ring to select it.',
	'cities.r_hint': 'Click any city to see how it went.',
	'cities.fmt_click': 'Click the city',
	'cities.fmt_type': 'Type the city',
	'cities.find': 'Find a city',
	'cities.search_ph': 'City or country, e.g. Lagos',
	'cities.credit': 'Map: {ne} (public domain). Cities: United Nations, {un} (CC BY 3.0 IGO), named after Natural Earth’s places. Made by @samplesize_1.', // {un}: World Urbanization Prospects 2025, linked
	'cities.names_credit': 'Names in other languages: Unicode CLDR (countries) and Natural Earth, from Wikidata (cities).',
	'cities.voice_title': 'Voice commands (V). Say a place, like “Lagos”, “Japan” or “Europe”, or “globe” / “map”.',
	'cities.voice_no_names': '“{text}”: city names aren’t commands during a quiz here',
	'cities.voice_listening': 'Listening… say “Lagos”, “Japan”, “globe” or “map”',
	'cities.keys': '<kbd>←</kbd><kbd>→</kbd> previous / next · <kbd>1</kbd>–<kbd>0</kbd> zoom · <kbd>+</kbd><kbd>−</kbd> zoom in / out · <kbd>Esc</kbd> deselect, then back to the selection · <kbd>G</kbd> globe / flat map · <kbd>V</kbd> voice · <kbd>L</kbd> names · <kbd>C</kbd> clean view',
	'cities.names_title': 'Names of the cities on the map (L), in Explore and on a finished round’s map',
	'cities.names_on': 'City names on.',
	'cities.names_off': 'City names off.',
	'cities.pick_country': 'Pick a city',
	'cities.study_meta_all': { one: '{n} city · click it, or → to carry on', other: '{n} cities · click one, or ← → to carry on' },
	'cities.study_meta': '{i} of {n} · ← → to move, or click any city',
	'cities.no_countries': 'No cities in this selection',
	'cities.not_that_glow': 'Not that one. Click the glowing city.',
	'cities.that_glow': 'That’s {name}. Click the glowing city.',
	'cities.here_it_is': 'Here it is. Click the glowing city',
	'cities.hint_practice': 'Misses come back until you get them right. Cities you’ve missed before come up first.',
	'cities.hint_test': 'Every city in the selection once, timed. Your best score is saved for each selection.',
	'cities.hint_click_easy': 'Cities you’ve answered stay green or red, and a wrong click tells you which city it was.',
	'cities.hint_type_easy': 'Guess as often as you like, skip back and forth (Enter with nothing typed skips), or give up to see the answer. A small misspelling turns the city yellow and counts as half a point.',
	'cities.study_hint': 'Step through each city with the arrows, or click any city to see its name, country and size. No score.',
	'cities.click_hint': 'You get a city’s name; click it on the map. Every city has a ring; a ring with a number holds several close together: click it to zoom in.',
	'cities.type_hint': 'A city lights up; type its name. Accents don’t matter, and its own spelling counts too (Moskva, Roma). On Easy, a small spelling slip counts as half a point.',
	'cities.type_hard_hint': 'One try per city, spelled right (accents and capital letters don’t matter). Enter with nothing typed gives up.',
	'cities.placeholder': 'Type the city',
	'cities.click_ask': 'Click the city',
	'cities.type_ask': 'Type the name of',
	'cities.the_glowing': 'the glowing city',
	'cities.type_reveal': 'The glowing city is',
	'cities.former': '{typed} is an old name.',
	'cities.other': '{name} is somewhere else.',
	'cities.tell': 'This is {name}.',
	'cities.fact': 'That’s {name}.',
	'cities.outside': 'That’s {name}, outside {region}.',
	'cities.miss_click': 'That’s {clicked}.',
	'cities.land_is': 'That’s {name}. Click a city’s ring.',
	'cities.land': 'Click a city’s ring.',
	// what Explore and a revealed answer say about a city: its country and its size ({pop}: "33.4 million", in the
	// language in use)
	'cities.tip': '{country}. {pop} people live in its urban area (UN estimate, 2025).',
	'cities.tip_capital': '{country}, capital city. {pop} people live in its urban area (UN estimate, 2025).', // (a label: “the capital of {country}” would need “the” before some names, and a case in some languages)
	// the Size row: which cities, by how many people live in each ({size}: "10M", in the language in use)
	'cities.size': 'Size',
	'cities.size_n': '{size}+',
	'cities.size_part': { one: '{n} city here of {size} people or more.', other: '{n} cities here of {size} people or more.' },
	'cities.size_hint': 'The UN counts a city the same way in every country: the whole area around it where at least 1,500 people live on each square kilometre. Suburbs and towns that have grown into it count too, so the figures are bigger than a city’s own limits, and a city that has grown into a bigger one is part of it.',
	// note.<id> (a capital's note, from countries.json) and flag.<id> (subjects.js) are added below
};

/* ---------------- the language in use ---------------- */
// app.js opens it (/js/language.js) and hands it over here
let L = null;
export function useLanguage(lang) {
	L = lang;
}
const names = () => (L && L.file(0)) || {};
// Text for a key, in the language in use, with {name}s filled in
export const t = (key, vars) => (L ? L.t(key, vars) : key);
// its code ('fr'), and its BCP 47 tag for sorting and capital letters ('zh-Hant')
export const lang = () => (L ? L.code : 'en');
export const locale = () => (L ? L.locale : 'en');
// Numbers in the language in use, written as this page's other numbers are: 0–9 in Arabic, Bengali and Urdu (as the
// site writes them), Persian's own digits in Persian
export const numbers = (/** @type {Intl.NumberFormatOptions} */ opts) => new Intl.NumberFormat(['ar', 'bn', 'ur'].includes(lang()) ? locale() + '-u-nu-latn' : locale(), opts);
// A translated text that has no English key here (the notes: their English is in countries.json and
// subjects.js), or undefined
export const uiText = (key) => names().ui?.[key];

/* ---------------- names ---------------- */
// a country's name and its capital, in the language in use (English where a source has no translation)
export const nameOf = (c) => names().countries?.[c.id]?.[0] || c.name;
export const capitalOf = (c) => names().capitals?.[c.id]?.[0] || c.capital;
// every name of each that counts as a typed answer in this language (English ones count too: see subjects.js)
export const nameForms = (c) => names().countries?.[c.id] || [];
export const capitalForms = (c) => names().capitals?.[c.id] || [];
// the map's other places (Greenland, Puerto Rico…), and the names of seas, lakes and rivers, by their English name
export const placeName = (en) => (en && names().places?.[en]) || en;
export const waterName = (en) => (en && names().water?.[en]) || en;

/* ---------------- World Waters' names ---------------- */
// A water's name in the language in use is its English name's in "water" (World Capitals' map labels and World Waters'
// own, tools-src/capital-atlas/lang.mjs). Where two waters have the same name in the language in use (the Vaal and the
// Waal in Arabic), the one whose English name isn't that name says it in brackets, "وال (Waal)", so a question can only
// mean one. useWaterList(list) is told the waters once they've loaded.
/** @type {any[]} */
let WATER_LIST = [];
/** @type {{ code: string, ids: Set<string> } | null} */
let twins = null;
export function useWaterList(/** @type {any[]} */ list) {
	WATER_LIST = list;
	twins = null;
}
const plainName = (/** @type {string} */ s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function twinsNow() {
	if (twins && twins.code === lang()) return twins.ids;
	const count = new Map();
	for (const w of WATER_LIST) count.set(plainName(waterName(w.n)), (count.get(plainName(waterName(w.n))) || 0) + 1);
	const ids = new Set(WATER_LIST.filter((w) => count.get(plainName(waterName(w.n))) > 1 && plainName(waterName(w.n)) !== plainName(w.n)).map((w) => w.id));
	twins = { code: lang(), ids };
	return ids;
}
export const waterTitle = (/** @type {any} */ w) => (twinsNow().has(w.id) ? `${waterName(w.n)} (${w.n})` : waterName(w.n));

/* ---------------- World Cities' names ---------------- */
// A city's name in the language in use is "cities" in lang/<code>.json, by its id (tools-src/capital-atlas/lang.mjs,
// from tools-src/city-atlas/names.json): Natural Earth's, from Wikidata, and a capital's the same as World Capitals'.
// Where two cities have the same name (the two Hyderabads, the two Valencias), each says its country in brackets,
// "Hyderabad (Pakistan)", so a question can only mean one. useCityList(list) is told the cities once they've loaded
// (each with its `country`).
/** @type {any[]} */
let CITY_LIST = [];
/** @type {{ code: string, ids: Set<string> } | null} */
let cityTwins = null;
export function useCityList(/** @type {any[]} */ list) {
	CITY_LIST = list;
	cityTwins = null;
}
export const cityName = (/** @type {any} */ c) => names().cities?.[c.id]?.[0] || c.n;
// every name of a city's that counts as a typed answer in this language (English ones count too: see subjects.js)
export const cityForms = (/** @type {any} */ c) => names().cities?.[c.id] || [];
function cityTwinsNow() {
	if (cityTwins && cityTwins.code === lang()) return cityTwins.ids;
	const count = new Map();
	for (const c of CITY_LIST) count.set(plainName(cityName(c)), (count.get(plainName(cityName(c))) || 0) + 1);
	cityTwins = { code: lang(), ids: new Set(CITY_LIST.filter((c) => count.get(plainName(cityName(c))) > 1).map((c) => c.id)) };
	return cityTwins.ids;
}
export const cityTitle = (/** @type {any} */ c) => (cityTwinsNow().has(c.id) && c.country ? `${cityName(c)} (${nameOf(c.country)})` : cityName(c));
