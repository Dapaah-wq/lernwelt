'use strict';
// =====================================================================
// Inhalte der Lernwelt. Hier kann man Wörter, Bilder und Sticker ändern.
// =====================================================================

// Pro Buchstabe: Anlaut-Wort mit Bild, Buchstabenname (so geschrieben, dass die
// Sprachausgabe ihn richtig vorliest, z. B. 'iks' statt 'X', sonst sagt sie "neun") und (wo es per
// Sprachausgabe gut klingt) der gedehnte Laut.
const LETTERS = {
  A: { word: 'Affe',    emoji: '🐒', name: 'ah',       laut: 'aa' },
  B: { word: 'Banane',  emoji: '🍌', name: 'beh',      laut: null },
  C: { word: 'Clown',   emoji: '🤡', name: 'zeh',      laut: null },
  D: { word: 'Dino',    emoji: '🦕', name: 'deh',      laut: null },
  E: { word: 'Ente',    emoji: '🦆', name: 'eh',       laut: 'ee' },
  F: { word: 'Fisch',   emoji: '🐟', name: 'eff',     laut: 'fff' },
  G: { word: 'Giraffe', emoji: '🦒', name: 'geh',      laut: null },
  H: { word: 'Hund',    emoji: '🐶', name: 'hah',      laut: null },
  I: { word: 'Igel',    emoji: '🦔', name: 'ih',       laut: 'ii' },
  J: { word: 'Jacke',   emoji: '🧥', name: 'jott',    laut: null },
  K: { word: 'Katze',   emoji: '🐱', name: 'kah',      laut: null },
  L: { word: 'Löwe',    emoji: '🦁', name: 'ell',     laut: 'lll' },
  M: { word: 'Maus',    emoji: '🐭', name: 'emm',     laut: 'mmm' },
  N: { word: 'Nase',    emoji: '👃', name: 'enn',     laut: 'nnn' },
  O: { word: 'Oma',     emoji: '👵', name: 'oh',       laut: 'oo' },
  P: { word: 'Pinguin', emoji: '🐧', name: 'peh',      laut: null },
  Q: { word: 'Quadrat', emoji: '🟥', name: 'kuh',      laut: null },
  R: { word: 'Rakete',  emoji: '🚀', name: 'err',     laut: 'rrr' },
  S: { word: 'Sonne',   emoji: '☀️', name: 'ess',     laut: 'sss' },
  T: { word: 'Tiger',   emoji: '🐯', name: 'teh',      laut: null },
  U: { word: 'Uhu',     emoji: '🦉', name: 'uh',       laut: 'uu' },
  V: { word: 'Vulkan',  emoji: '🌋', name: 'fau',     laut: null },
  W: { word: 'Wal',     emoji: '🐳', name: 'weh',      laut: 'www' },
  X: { word: 'Xylofon', emoji: '🎶', name: 'iks',      laut: null },
  Y: { word: 'Yoga',    emoji: '🧘', name: 'üpsilon', laut: null },
  Z: { word: 'Zebra',   emoji: '🦓', name: 'zett',    laut: null },
  // Umlaute: kommen erst mit der Schulinsel dazu (oder wenn die Eltern sie anschalten)
  Ä: { word: 'Ähre',    emoji: '🌾', name: 'äh',       laut: 'ää' },
  Ö: { word: 'Öl',      emoji: '🛢️', name: 'öh',       laut: 'öö' },
  Ü: { word: 'Überraschung', emoji: '🎉', name: 'üh',   laut: 'üü' },
};
const UMLAUTS = ['Ä', 'Ö', 'Ü'];

// Buchstaben, die Kinder oft verwechseln. Sie tauchen beim Suchen
// bevorzugt als "falsche" Buchstaben auf, damit genau hingeschaut wird.
const CONFUSABLE = {
  Ä: ['A', 'Ö'], Ö: ['O', 'Ü'], Ü: ['U', 'Ö'],
  C: ['G', 'O', 'Q'], G: ['C', 'O', 'Q'], O: ['Q', 'C', 'D'], Q: ['O', 'G'],
  M: ['N', 'W'], N: ['M', 'H'], W: ['M', 'V'], V: ['Y', 'W', 'U'], Y: ['V', 'X', 'T'],
  E: ['F', 'B'], F: ['E', 'P'], P: ['R', 'B', 'F'], R: ['P', 'B', 'K'], B: ['P', 'R', 'D'],
  I: ['L', 'T', 'J'], L: ['I', 'T'], T: ['I', 'L', 'Y'], J: ['I', 'L'],
  D: ['B', 'O', 'P'], U: ['V', 'O'], K: ['X', 'R'], X: ['K', 'Y'], H: ['N', 'A'],
  A: ['H', 'V'], S: ['Z'], Z: ['S', 'N'],
};
// Bei kleinen Buchstaben sind andere Paare schwierig (b/d/p/q, n/m/u ...).
const CONFUSABLE_LOWER = {
  b: ['d', 'p', 'q'], d: ['b', 'q', 'p'], p: ['q', 'b', 'd'], q: ['p', 'd', 'b'],
  n: ['m', 'u', 'h'], m: ['n', 'w'], u: ['n', 'v'], h: ['n', 'b'],
  i: ['l', 'j'], l: ['i', 't'], j: ['i'], t: ['f', 'l'], f: ['t'],
  a: ['o', 'e'], e: ['a', 'c'], c: ['e', 'o'], o: ['a', 'c'],
  v: ['w', 'y'], w: ['v', 'm'], y: ['v'], g: ['q', 'y'],
};

// Wörter zum Lesen: Silben mit Bindestrich trennen, dann ein Bild.
const DEFAULT_WORDS = [
  // kurz und lautgetreu
  'MA-MA 👩', 'PA-PA 👨', 'O-MA 👵', 'O-PA 👴', 'LA-MA 🦙', 'SO-FA 🛋️',
  'NA-SE 👃', 'HO-SE 👖', 'RO-SE 🌹', 'HA-SE 🐰', 'DI-NO 🦕', 'AU-TO 🚗',
  'TO-MA-TE 🍅', 'BA-NA-NE 🍌', 'NU-DEL 🍝', 'TI-GER 🐯', 'LÖ-WE 🦁',
  'EIS 🍦', 'MAUS 🐭', 'SON-NE ☀️',
  'U-HU 🦉', 'I-GEL 🦔', 'EN-TE 🦆', 'AF-FE 🐒', 'ZE-BRA 🦓', 'HUND 🐶', 'WAL 🐳', 'MOND 🌙',
  'RA-KE-TE 🚀', 'ME-LO-NE 🍉', 'SA-LAT 🥗', 'KA-MEL 🐫',
  // weitere Wörter (Laura spricht sie, sobald die Aufnahmen da sind)
  'FISCH 🐟', 'BALL ⚽', 'BUCH 📕', 'HAUS 🏠', 'BAUM 🌳', 'BOOT ⛵', 'ZUG 🚂', 'BUS 🚌',
  'RO-BO-TER 🤖', 'TED-DY 🧸', 'BRIL-LE 👓', 'KRO-NE 👑', 'LAM-PE 💡', 'UHR ⌚', 'HERZ ❤️',
  'STERN ⭐', 'WOL-KE ☁️', 'RE-GEN-BO-GEN 🌈', 'BLU-ME 🌸', 'KÄ-SE 🧀', 'BROT 🍞', 'MILCH 🥛',
  'PIZ-ZA 🍕', 'TOR-TE 🎂', 'KEKS 🍪', 'AP-FEL 🍎', 'BIR-NE 🍐', 'KIR-SCHE 🍒', 'ZI-TRO-NE 🍋',
  'KA-ROT-TE 🥕', 'GUR-KE 🥒', 'EI 🥚', 'HO-NIG 🍯', 'SUP-PE 🍲', 'FROSCH 🐸', 'KUH 🐄',
  'PFERD 🐴', 'SCHWEIN 🐷', 'SCHAF 🐑', 'ZIE-GE 🐐', 'KAT-ZE 🐱', 'BÄR 🐻', 'FUCHS 🦊',
  'WOLF 🐺', 'PAN-DA 🐼', 'KO-A-LA 🐨', 'PIN-GU-IN 🐧', 'SCHNE-CKE 🐌', 'BIE-NE 🐝', 'KÄ-FER 🐞',
  'SCHMET-TER-LING 🦋', 'SPIN-NE 🕷️', 'KRO-KO-DIL 🐊', 'SCHLAN-GE 🐍', 'SCHILD-KRÖ-TE 🐢',
  'DEL-FIN 🐬', 'KRA-KE 🐙', 'HAI 🦈', 'GI-RAF-FE 🦒', 'E-LE-FANT 🐘', 'NAS-HORN 🦏',
  'HAHN 🐓', 'HUHN 🐔', 'SCHWAN 🦢', 'PA-PA-GEI 🦜', 'PILZ 🍄', 'KAK-TUS 🌵', 'TAN-NE 🌲',
  'VUL-KAN 🌋', 'IN-SEL 🏝️', 'SCHIFF 🚢', 'FLUG-ZEUG ✈️', 'FAHR-RAD 🚲', 'TRAK-TOR 🚜',
  'GEI-GE 🎻', 'TROM-MEL 🥁', 'GI-TAR-RE 🎸', 'TROM-PE-TE 🎺', 'HUT 🎩', 'SCHUH 👟',
  'SO-CKE 🧦', 'JA-CKE 🧥', 'KLEID 👗', 'RING 💍', 'SCHE-RE ✂️', 'STIFT ✏️', 'PIN-SEL 🖌️',
  'BE-SEN 🧹', 'SCHLÜS-SEL 🔑', 'KER-ZE 🕯️', 'TÜR 🚪', 'BETT 🛏️', 'SEI-FE 🧼', 'ZAHN 🦷',
  'OHR 👂', 'AU-GE 👁️', 'MUND 👄', 'HAND ✋', 'FUSS 🦶', 'SCHNEE-MANN ⛄', 'GE-SCHENK 🎁',
  'BAL-LON 🎈', 'DRA-CHE 🐉', 'EN-GEL 👼', 'BA-BY 👶', 'AN-KER ⚓', 'A-MEI-SE 🐜',
];
// Frühere Standardliste: wer sie unverändert hat, bekommt automatisch die neuen Wörter dazu
const OLD_DEFAULT_WORDS = DEFAULT_WORDS.slice(0, 20);
const OLD_DEFAULT_WORDS_32 = DEFAULT_WORDS.slice(0, 32);

// Sticker für das Stickerbuch (Bild + Name, der beim Antippen gesagt wird).
const STICKERS = [
  ['🦕', 'Dino'], ['🦖', 'T-Rex'], ['🐸', 'Frosch'], ['❄️', 'Schneeflocke'],
  ['⛄', 'Schneemann'], ['🦊', 'Fuchs'], ['🐰', 'Hase'], ['🦁', 'Löwe'],
  ['🐳', 'Wal'], ['🦋', 'Schmetterling'], ['🌈', 'Regenbogen'], ['⭐', 'Stern'],
  ['🌸', 'Blume'], ['🍓', 'Erdbeere'], ['🧁', 'Muffin'], ['🎈', 'Luftballon'],
  ['👑', 'Krone'], ['🏰', 'Schloss'], ['🦄', 'Einhorn'], ['🐞', 'Marienkäfer'],
  ['🐢', 'Schildkröte'], ['🐧', 'Pinguin'], ['🦉', 'Eule'], ['🐼', 'Panda'],
  ['🐨', 'Koala'], ['🌻', 'Sonnenblume'], ['🍉', 'Melone'], ['🎀', 'Schleife'],
  ['💎', 'Edelstein'], ['🚀', 'Rakete'], ['🌙', 'Mond'], ['🐬', 'Delfin'],
  ['🦒', 'Giraffe'], ['🐙', 'Krake'], ['🍭', 'Lutscher'], ['🌺', 'Blüte'],
  // seit Dezember 2026 dazu
  ['🐶', 'Hund'], ['🐱', 'Katze'], ['🐴', 'Pferd'], ['🐮', 'Kuh'],
  ['🐷', 'Schwein'], ['🐑', 'Schaf'], ['🐔', 'Huhn'], ['🐥', 'Küken'],
  ['🦆', 'Ente'], ['🐻', 'Bär'], ['🐯', 'Tiger'], ['🐵', 'Affe'],
  ['🐘', 'Elefant'], ['🦓', 'Zebra'], ['🐫', 'Kamel'], ['🦔', 'Igel'],
  ['🐿️', 'Eichhörnchen'], ['🐌', 'Schnecke'], ['🐝', 'Biene'], ['🐠', 'Bunter Fisch'],
  ['🐡', 'Kugelfisch'], ['🦀', 'Krebs'], ['🦈', 'Hai'], ['🐊', 'Krokodil'],
  ['🦜', 'Papagei'], ['🦩', 'Flamingo'], ['🦢', 'Schwan'], ['🦦', 'Otter'],
  ['🦥', 'Faultier'], ['🐭', 'Maus'], ['🌞', 'Sonne'], ['☁️', 'Wolke'],
  ['☂️', 'Regenschirm'], ['🍀', 'Kleeblatt'], ['🌷', 'Tulpe'], ['🌹', 'Rose'],
  ['🍄', 'Pilz'], ['🌳', 'Baum'], ['🎄', 'Tannenbaum'], ['🌵', 'Kaktus'],
  ['🌴', 'Palme'], ['🐚', 'Muschel'], ['🍎', 'Apfel'], ['🍌', 'Banane'],
  ['🍒', 'Kirschen'], ['🍇', 'Trauben'], ['🍍', 'Ananas'], ['🍑', 'Pfirsich'],
  ['🍐', 'Birne'], ['🥕', 'Karotte'], ['🍦', 'Eis'], ['🍩', 'Donut'],
  ['🍪', 'Keks'], ['🎂', 'Torte'], ['🍬', 'Bonbon'], ['🍕', 'Pizza'],
  ['🥨', 'Brezel'], ['🍯', 'Honigtopf'], ['🚗', 'Auto'], ['🚒', 'Feuerwehr'],
  ['🚜', 'Traktor'], ['🚌', 'Bus'], ['🚂', 'Lokomotive'], ['⛵', 'Segelboot'],
  ['🚲', 'Fahrrad'], ['🚁', 'Hubschrauber'], ['✈️', 'Flugzeug'], ['⚽', 'Ball'],
  ['🧸', 'Teddy'], ['🪁', 'Drachen'], ['🎁', 'Geschenk'], ['🥁', 'Trommel'],
  ['🎸', 'Gitarre'], ['🎺', 'Trompete'], ['🖌️', 'Pinsel'], ['🖍️', 'Buntstift'],
  ['⛺', 'Zelt'], ['🎡', 'Riesenrad'], ['🎠', 'Karussell'], ['❤️', 'Herz'],
  ['💍', 'Ring'], ['👸', 'Prinzessin'], ['🧚', 'Fee'], ['🧜‍♀️', 'Meerjungfrau'],
];

// Glitzersticker: gibt es nur für die Tagesaufgaben (einer am Tag). [Bild, Name, Bewegung beim Antippen]
const SPARKLES = [
  ['🦕', 'Glitzer-Dino', 'hop'], ['🚀', 'Glitzer-Rakete', 'fly'], ['🦋', 'Glitzer-Schmetterling', 'flutter'],
  ['🦄', 'Glitzer-Einhorn', 'hop'], ['🐬', 'Glitzer-Delfin', 'swim'], ['🐰', 'Glitzer-Hase', 'hop'],
  ['🦉', 'Glitzer-Eule', 'flutter'], ['🌈', 'Glitzer-Regenbogen', 'glow'], ['👑', 'Glitzer-Krone', 'swing'],
  ['🌟', 'Glitzer-Stern', 'spin'], ['❄️', 'Glitzer-Schneeflocke', 'spin'], ['🐞', 'Glitzer-Marienkäfer', 'flutter'],
  ['🐸', 'Glitzer-Frosch', 'hop'], ['🐳', 'Glitzer-Wal', 'swim'], ['🐧', 'Glitzer-Pinguin', 'swing'],
  ['🦁', 'Glitzer-Löwe', 'glow'], ['🐢', 'Glitzer-Schildkröte', 'swim'], ['🐱', 'Glitzer-Katze', 'hop'],
  ['🦜', 'Glitzer-Papagei', 'flutter'], ['🐙', 'Glitzer-Krake', 'swim'], ['🎈', 'Glitzer-Luftballon', 'fly'],
  ['💎', 'Glitzer-Edelstein', 'glow'], ['🌸', 'Glitzer-Blume', 'spin'], ['🧸', 'Glitzer-Teddy', 'swing'],
  ['🧜‍♀️', 'Glitzer-Meerjungfrau', 'swim'], ['🧚', 'Glitzer-Fee', 'flutter'], ['🏰', 'Glitzer-Schloss', 'glow'],
  ['💖', 'Glitzer-Herz', 'glow'], ['🐝', 'Glitzer-Biene', 'flutter'], ['🐉', 'Glitzer-Drache', 'fly'],
];

// Tagesaufgaben: aus jeder Gruppe kommt jeden Tag eine Aufgabe (ABC-Reise ist dafür zu lang)
const DAILY_GROUPS = [
  ['find', 'anlaut', 'read'],
  ['count', 'more', 'feed', 'blitz', 'shapes', 'shapeobj', 'plus'],
  ['trace', 'draw'],
];
const DAILY_TEXT = {
  invite: 'Deine Aufgaben warten auf dich!',
  ask: 'Das sind deine Aufgaben für heute.',
  already: 'Das hast du schon geschafft!',
  prize: 'Wenn du alles geschafft hast, bekommst du einen Glitzersticker!',
  all: 'Du hast alle Aufgaben geschafft!',
  sparkle: 'Du bekommst einen Glitzersticker:',
  tomorrow: 'Morgen gibt es neue Aufgaben.',
};

const PRAISE = ['Super!', 'Toll gemacht!', 'Klasse!', 'Ja, richtig!', 'Prima!', 'Wow, super!', 'Sehr gut!'];

// Beispielwörter für die ABC-Reise ("💡 Tipp"): Bild + Wort
const WORD_IDEAS = {
  A: [['🍎', 'Apfel'], ['🚗', 'Auto'], ['🐜', 'Ameise']],
  B: [['🐻', 'Bär'], ['⚽', 'Ball'], ['🌳', 'Baum']],
  C: [['💻', 'Computer'], ['🤠', 'Cowboy']],
  D: [['🐉', 'Drache'], ['🐬', 'Delfin'], ['🥫', 'Dose']],
  E: [['🐘', 'Elefant'], ['🍦', 'Eis'], ['🍓', 'Erdbeere']],
  F: [['🐸', 'Frosch'], ['🔥', 'Feuer'], ['🚲', 'Fahrrad']],
  G: [['🎁', 'Geschenk'], ['🥒', 'Gurke'], ['🎸', 'Gitarre']],
  H: [['🏠', 'Haus'], ['🐰', 'Hase'], ['❤️', 'Herz']],
  I: [['🏝️', 'Insel'], ['🐞', 'Insekt']],
  J: [['👖', 'Jeans'], ['👦', 'Junge'], ['🪀', 'Jojo']],
  K: [['🐄', 'Kuh'], ['🍪', 'Keks'], ['👑', 'Krone']],
  L: [['🦙', 'Lama'], ['🥄', 'Löffel'], ['💡', 'Lampe']],
  M: [['🌙', 'Mond'], ['🥛', 'Milch'], ['👩', 'Mama']],
  N: [['🍝', 'Nudel'], ['🥜', 'Nuss'], ['🌃', 'Nacht']],
  O: [['👂', 'Ohr'], ['🍊', 'Orange'], ['👴', 'Opa']],
  P: [['🍕', 'Pizza'], ['🐴', 'Pferd'], ['👨', 'Papa']],
  Q: [['🦆', 'Quietscheente']],
  R: [['🤖', 'Roboter'], ['🌹', 'Rose'], ['🌧️', 'Regen']],
  S: [['🛋️', 'Sofa'], ['🥗', 'Salat'], ['🧼', 'Seife']],
  T: [['🍅', 'Tomate'], ['🧸', 'Teddy'], ['🎂', 'Torte']],
  U: [['⌚', 'Uhr'], ['🛸', 'Ufo']],
  V: [['🐦', 'Vogel'], ['🧛', 'Vampir']],
  W: [['☁️', 'Wolke'], ['💧', 'Wasser'], ['🪱', 'Wurm']],
  X: [],
  Y: [['🐃', 'Yak']],
  Z: [['🚂', 'Zug'], ['🦷', 'Zahn'], ['🍋', 'Zitrone']],
};

// Welten auf der Karte. Name und Symbol sagen, was man dort macht.
// games: [Spiel-ID, Name, Symbol]. Ohne Spiele = "kommt bald".
const WORLDS = [
  { id: 'ice',   name: 'Buchstaben suchen', emoji: '🔍', deco: '❄️', color: '#7cc4f5',
    games: [['find', 'Buchstaben finden', '🥚'], ['sheet', 'ABC-Reise', '🔤']] },
  { id: 'tower', name: 'Buchstaben malen', emoji: '✏️', deco: '🌸', color: '#b48cf5', games: [['trace', 'Nachmalen', '✏️']] },
  { id: 'house', name: 'Laute hören', emoji: '👂', deco: '🦋', color: '#ff8fb1', games: [['anlaut', 'Womit fängt es an?', '👂']] },
  { id: 'city',  name: 'Wörter lesen', emoji: '📖', deco: '🐾', color: '#f5b04d', games: [['read', 'Wörter lesen', '📖']] },
  { id: 'dino',  name: 'Zählen', emoji: '🔢', deco: '🌿', color: '#6cc47a',
    games: [['count', 'Wie viele?', '🔢'], ['more', 'Wo sind mehr?', '⚖️'], ['feed', 'Dino füttern', '🍎'], ['blitz', 'Blitzblick', '👀']] },
  { id: 'bayou', name: 'Formen und Rechnen', emoji: '🔷', deco: '🔶', color: '#4fb79a',
    games: [['shapes', 'Formen finden', '🔺'], ['shapeobj', 'Welche Form?', '🍕'], ['plus', 'Rechnen', '➕']] },
  { id: 'paint', name: 'Malen', emoji: '🎨', deco: '🖍️', color: '#ff9a76', games: [['draw', 'Bilder malen', '🎨']] },
];

// Mathe im Dino-Tal: Zahlwörter und Dinge zum Zählen [Bild, Mehrzahl, Einzahl]
// (alle Einzahl-Wörter passen zu "ein": ein Ei, ein Knochen ...)
const NUM = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn', 'zwanzig'];
const COUNT_THINGS = [
  ['🥚', 'Eier', 'Ei'], ['🦴', 'Knochen', 'Knochen'], ['🍪', 'Kekse', 'Keks'], ['🦕', 'Dinos', 'Dino'],
  ['🐞', 'Käfer', 'Käfer'], ['🍎', 'Äpfel', 'Apfel'], ['⭐', 'Sterne', 'Stern'], ['🐟', 'Fische', 'Fisch'],
];

// Startpunkte beim Nachmalen (Druckschrift): Position im Buchstaben, x und y von 0 bis 1
// (0,0 = oben links, 1,1 = unten rechts). Der grüne Punkt rutscht von dort auf die
// nächste Stelle des Buchstabens.
const START_POINTS = {
  A: [0.5, 0], B: [0.1, 0], C: [0.9, 0.2], D: [0.1, 0], E: [0.1, 0], F: [0.1, 0], G: [0.9, 0.2],
  H: [0.1, 0], I: [0.5, 0], J: [0.8, 0], K: [0.1, 0], L: [0.1, 0], M: [0.1, 0], N: [0.1, 0],
  O: [0.5, 0], P: [0.1, 0], Q: [0.5, 0], R: [0.1, 0], S: [0.9, 0.2], T: [0.5, 0], U: [0.1, 0],
  V: [0.1, 0], W: [0.1, 0], X: [0.1, 0], Y: [0.1, 0], Z: [0.1, 0],
  a: [0.75, 0.2], b: [0.1, 0], c: [0.9, 0.2], d: [0.65, 0.42], e: [0.1, 0.5], f: [0.9, 0.05],
  g: [0.75, 0.08], h: [0.1, 0], i: [0.5, 0.35], j: [0.65, 0.3], k: [0.1, 0], l: [0.5, 0],
  m: [0.1, 0], n: [0.1, 0], o: [0.5, 0], p: [0.1, 0], q: [0.75, 0.08], r: [0.1, 0],
  s: [0.9, 0.2], t: [0.4, 0], u: [0.1, 0], v: [0.1, 0], w: [0.1, 0], x: [0.1, 0], y: [0.1, 0], z: [0.1, 0],
};

// Formen: Name, mit Artikel (der/das), Akkusativ (den/das), unbestimmt (ein)
const SHAPES = {
  kreis:    { name: 'Kreis',    der: 'der Kreis',    den: 'den Kreis',    ein: 'ein Kreis' },
  quadrat:  { name: 'Quadrat',  der: 'das Quadrat',  den: 'das Quadrat',  ein: 'ein Quadrat' },
  dreieck:  { name: 'Dreieck',  der: 'das Dreieck',  den: 'das Dreieck',  ein: 'ein Dreieck' },
  rechteck: { name: 'Rechteck', der: 'das Rechteck', den: 'das Rechteck', ein: 'ein Rechteck' },
  stern:    { name: 'Stern',    der: 'der Stern',    den: 'den Stern',    ein: 'ein Stern' },
  herz:     { name: 'Herz',     der: 'das Herz',     den: 'das Herz',     ein: 'ein Herz' },
  oval:     { name: 'Oval',     der: 'das Oval',     den: 'das Oval',     ein: 'ein Oval' },
};
// Dinge aus dem Alltag und ihre Form: [Bild, mit Artikel, Form]
const SHAPE_OBJECTS = [
  ['⚽', 'der Ball', 'kreis'], ['🍪', 'der Keks', 'kreis'], ['🕐', 'die Uhr', 'kreis'], ['🌕', 'der Mond', 'kreis'],
  ['🎁', 'das Geschenk', 'quadrat'], ['🪟', 'das Fenster', 'quadrat'],
  ['🍕', 'das Pizzastück', 'dreieck'], ['⛺', 'das Zelt', 'dreieck'], ['⚠️', 'das Schild', 'dreieck'],
  ['🚪', 'die Tür', 'rechteck'], ['📱', 'das Handy', 'rechteck'], ['📕', 'das Buch', 'rechteck'],
];

// Strichfolge der Großbuchstaben (Druckschrift, wie in der Vorschule/Grundschule).
// Jeder Buchstabe: Breite w (Höhe immer 100) und Striche in Reihenfolge.
// Ein Strich: ['M', x, y] Start, ['L', x, y] gerade Linie, ['A', mx, my, rx, ry, von°, bis°] Bogen
// (Winkel wie auf dem Bildschirm: 0° rechts, 90° unten, -90° oben). Jeder Strich hat
// einen Start- und einen Zielpunkt und muss in dieser Richtung nachgefahren werden.
const STROKES = {
  A: { w: 80, s: [[['M', 40, 0], ['L', 0, 100]], [['M', 40, 0], ['L', 80, 100]], [['M', 17, 60], ['L', 63, 60]]] },
  B: { w: 60, s: [[['M', 0, 0], ['L', 0, 100]], [['M', 0, 0], ['L', 30, 0], ['A', 30, 24, 26, 24, -90, 90], ['L', 0, 48]], [['M', 0, 48], ['L', 32, 48], ['A', 32, 74, 28, 26, -90, 90], ['L', 0, 100]]] },
  C: { w: 82, s: [[['A', 42, 50, 40, 50, -40, -320]]] },
  D: { w: 66, s: [[['M', 0, 0], ['L', 0, 100]], [['M', 0, 0], ['L', 16, 0], ['A', 16, 50, 50, 50, -90, 90], ['L', 0, 100]]] },
  E: { w: 56, s: [[['M', 0, 0], ['L', 0, 100]], [['M', 0, 0], ['L', 56, 0]], [['M', 0, 50], ['L', 46, 50]], [['M', 0, 100], ['L', 56, 100]]] },
  F: { w: 56, s: [[['M', 0, 0], ['L', 0, 100]], [['M', 0, 0], ['L', 56, 0]], [['M', 0, 50], ['L', 46, 50]]] },
  G: { w: 82, s: [[['A', 42, 50, 40, 50, -40, -360], ['L', 56, 50]]] },
  H: { w: 62, s: [[['M', 0, 0], ['L', 0, 100]], [['M', 62, 0], ['L', 62, 100]], [['M', 0, 50], ['L', 62, 50]]] },
  I: { w: 0, s: [[['M', 0, 0], ['L', 0, 100]]] },
  J: { w: 46, s: [[['M', 46, 0], ['L', 46, 70], ['A', 23, 70, 23, 30, 0, 180]]] },
  K: { w: 60, s: [[['M', 0, 0], ['L', 0, 100]], [['M', 60, 0], ['L', 3, 55]], [['M', 20, 40], ['L', 60, 100]]] },
  L: { w: 50, s: [[['M', 0, 0], ['L', 0, 100], ['L', 50, 100]]] },
  M: { w: 80, s: [[['M', 0, 0], ['L', 0, 100]], [['M', 0, 0], ['L', 40, 62], ['L', 80, 0]], [['M', 80, 0], ['L', 80, 100]]] },
  N: { w: 64, s: [[['M', 0, 0], ['L', 0, 100]], [['M', 0, 0], ['L', 64, 100]], [['M', 64, 100], ['L', 64, 0]]] },
  O: { w: 76, s: [[['A', 38, 50, 38, 50, -90, -450]]] },
  P: { w: 58, s: [[['M', 0, 0], ['L', 0, 100]], [['M', 0, 0], ['L', 30, 0], ['A', 30, 25, 28, 25, -90, 90], ['L', 0, 50]]] },
  Q: { w: 80, s: [[['A', 38, 50, 38, 50, -90, -450]], [['M', 46, 68], ['L', 80, 100]]] },
  R: { w: 62, s: [[['M', 0, 0], ['L', 0, 100]], [['M', 0, 0], ['L', 30, 0], ['A', 30, 25, 28, 25, -90, 90], ['L', 0, 50]], [['M', 26, 50], ['L', 62, 100]]] },
  S: { w: 60, s: [[['A', 32, 25, 28, 24, -25, -270], ['A', 30, 74, 30, 26, -90, 150]]] },
  T: { w: 64, s: [[['M', 0, 0], ['L', 64, 0]], [['M', 32, 0], ['L', 32, 100]]] },
  U: { w: 62, s: [[['M', 0, 0], ['L', 0, 64], ['A', 31, 64, 31, 36, 180, 0], ['L', 62, 0]]] },
  V: { w: 72, s: [[['M', 0, 0], ['L', 36, 100], ['L', 72, 0]]] },
  W: { w: 92, s: [[['M', 0, 0], ['L', 23, 100]], [['M', 46, 0], ['L', 23, 100]], [['M', 46, 0], ['L', 69, 100]], [['M', 92, 0], ['L', 69, 100]]] },
  X: { w: 64, s: [[['M', 0, 0], ['L', 64, 100]], [['M', 64, 0], ['L', 0, 100]]] },
  Y: { w: 66, s: [[['M', 0, 0], ['L', 33, 50]], [['M', 66, 0], ['L', 33, 50]], [['M', 33, 50], ['L', 33, 100]]] },
  Z: { w: 62, s: [[['M', 0, 0], ['L', 62, 0], ['L', 0, 100], ['L', 62, 100]]] },
};
// Ä Ö Ü: wie A O U, dazu zwei Punkte (kurze Striche) obendrüber
STROKES['Ä'] = { s: [...STROKES.A.s, [['M', 24, -26], ['L', 24, -16]], [['M', 56, -26], ['L', 56, -16]]] };
STROKES['Ö'] = { s: [...STROKES.O.s, [['M', 24, -26], ['L', 24, -16]], [['M', 52, -26], ['L', 52, -16]]] };
STROKES['Ü'] = { s: [...STROKES.U.s, [['M', 18, -26], ['L', 18, -16]], [['M', 44, -26], ['L', 44, -16]]] };

// Wörter für "Laute hören": Anfangslaut klingt genau wie der Buchstabe
// (keine Wörter mit Ei-, Au-, Sch-, Pf- am Anfang). [Bild, Wort]
const ANLAUT_WORDS = {
  A: [['🐒', 'Affe'], ['🍎', 'Apfel'], ['🐜', 'Ameise'], ['⚓', 'Anker']],
  B: [['🍌', 'Banane'], ['⚽', 'Ball'], ['📕', 'Buch'], ['🌳', 'Baum'], ['🐻', 'Bär'], ['🐝', 'Biene'], ['⛵', 'Boot'], ['🍞', 'Brot'], ['🚌', 'Bus'], ['🍐', 'Birne']],
  C: [['🤡', 'Clown']],
  D: [['🦕', 'Dino'], ['🐬', 'Delfin'], ['🐉', 'Drache']],
  E: [['🦆', 'Ente'], ['🐘', 'Elefant'], ['👼', 'Engel']],
  F: [['🐟', 'Fisch'], ['🐸', 'Frosch'], ['🦊', 'Fuchs'], ['🚲', 'Fahrrad'], ['🦶', 'Fuß']],
  G: [['🦒', 'Giraffe'], ['🥒', 'Gurke'], ['🎁', 'Geschenk'], ['🎸', 'Gitarre'], ['🎻', 'Geige']],
  H: [['🐶', 'Hund'], ['🐰', 'Hase'], ['🏠', 'Haus'], ['❤️', 'Herz'], ['🎩', 'Hut'], ['🐔', 'Huhn'], ['🐓', 'Hahn'], ['🍯', 'Honig'], ['✋', 'Hand']],
  I: [['🦔', 'Igel'], ['🏝️', 'Insel']],
  J: [['🧥', 'Jacke']],
  K: [['🐱', 'Katze'], ['🐄', 'Kuh'], ['🧀', 'Käse'], ['🍪', 'Keks'], ['👑', 'Krone'], ['🕯️', 'Kerze'], ['🐙', 'Krake'], ['🌵', 'Kaktus'], ['🐫', 'Kamel'], ['🍒', 'Kirsche']],
  L: [['🦁', 'Löwe'], ['🦙', 'Lama'], ['💡', 'Lampe']],
  M: [['🐭', 'Maus'], ['🌙', 'Mond'], ['👩', 'Mama'], ['🍉', 'Melone'], ['🥛', 'Milch'], ['👄', 'Mund']],
  N: [['👃', 'Nase'], ['🍝', 'Nudel'], ['🦏', 'Nashorn']],
  O: [['👵', 'Oma'], ['👴', 'Opa'], ['👂', 'Ohr']],
  P: [['🐧', 'Pinguin'], ['👨', 'Papa'], ['🍕', 'Pizza'], ['🐼', 'Panda'], ['🍄', 'Pilz'], ['🦜', 'Papagei'], ['🖌️', 'Pinsel']],
  Q: [['🟥', 'Quadrat']],
  R: [['🚀', 'Rakete'], ['🌹', 'Rose'], ['💍', 'Ring'], ['🤖', 'Roboter'], ['🌈', 'Regenbogen']],
  S: [['☀️', 'Sonne'], ['🛋️', 'Sofa'], ['🥗', 'Salat'], ['🧼', 'Seife'], ['🧦', 'Socke'], ['🍲', 'Suppe']],
  T: [['🐯', 'Tiger'], ['🍅', 'Tomate'], ['🎂', 'Torte'], ['🚜', 'Traktor'], ['🥁', 'Trommel'], ['🚪', 'Tür'], ['🌲', 'Tanne'], ['🧸', 'Teddy']],
  U: [['🦉', 'Uhu'], ['⌚', 'Uhr']],
  V: [['🌋', 'Vulkan']],
  W: [['🐳', 'Wal'], ['☁️', 'Wolke'], ['🐺', 'Wolf']],
  X: [['🎶', 'Xylofon']],
  Y: [['🧘', 'Yoga']],
  Z: [['🦓', 'Zebra'], ['🍋', 'Zitrone'], ['🚂', 'Zug'], ['🦷', 'Zahn'], ['🐐', 'Ziege']],
  Ä: [['🌾', 'Ähre']],
  Ö: [['🛢️', 'Öl']],
  Ü: [['🎉', 'Überraschung']],
};

// ---------- Schulinsel ----------
// Welten auf der Schulinsel. needs: diese Vorschul-Welten müssen bis 🦅 geschafft sein.
const SCHOOL_WORLDS = [
  { id: 's-laute', name: 'Laut-Paare', emoji: '🔠', deco: '✨', color: '#f59e7a', needs: ['ice', 'tower', 'house'],
    games: [['sheetpaar', 'Laut-Paare finden', '🔍'], ['lautpaar', 'Womit fängt es an?', '🔠']] },
  { id: 's-lesen', name: 'Lesen und Schreiben', emoji: '📝', deco: '📚', color: '#7aa7f5', needs: ['house', 'city'],
    games: [['build', 'Wörter bauen', '🧩']] },
  { id: 's-rechnen', name: 'Rechnen bis 20', emoji: '🧮', deco: '➕', color: '#a58af5', needs: ['dino', 'bayou'],
    games: [['count20', 'Zählen bis 20', '🔢'], ['plus20', 'Rechnen bis 20', '➕'], ['nachbar', 'Nachbarzahlen', '↔️']] },
];
// Laut-Paare: mehrere Buchstaben, ein Laut. [Bild, Wort], Laut steht am Wortanfang
const GRAPHEME_WORDS = {
  SCH: [['🐑', 'Schaf'], ['🐷', 'Schwein'], ['👟', 'Schuh'], ['🚢', 'Schiff'], ['🐌', 'Schnecke'], ['🐍', 'Schlange'], ['✂️', 'Schere'], ['🔑', 'Schlüssel'], ['🦢', 'Schwan'], ['⛄', 'Schneemann'], ['🐢', 'Schildkröte']],
  EI: [['🍦', 'Eis'], ['🥚', 'Ei'], ['🪣', 'Eimer'], ['🐿️', 'Eichhörnchen']],
  AU: [['🚗', 'Auto'], ['👁️', 'Auge'], ['🍆', 'Aubergine']],
  EU: [['🦉', 'Eule'], ['💶', 'Euro']],
  ST: [['⭐', 'Stern'], ['✏️', 'Stift'], ['👢', 'Stiefel']],
  SP: [['🕷️', 'Spinne'], ['🪞', 'Spiegel']],
};
// welcher einzelne Buchstabe als "Verwechsler" dient
const GRAPHEME_TRAP = { SCH: 'S', EI: 'E', AU: 'A', EU: 'E', ST: 'S', SP: 'S' };
// Sätze, die Laura für die Schulinsel braucht (vorher bleibt sie für das Kind versteckt)
const SCHOOL_AUDIO = ['Ein Schiff ist angekommen!', 'Auf zur Schulinsel!', 'Ab nach Hause!', 'Bau das Wort:', 'Welche Zahl fehlt?', 'Manche Laute schreibt man mit mehreren Buchstaben.'];
// Laut-Paare zum Finden auf dem Blatt (ABC-Reise der Schulinsel)
const SHEET_GRAPHEMES = ['SCH', 'EI', 'AU', 'EU', 'CH', 'ST', 'SP', 'IE'];

// =====================================================================
// Malen: Bilder Strich für Strich (Koordinaten etwa 100 × 100).
// Jedes Bild hat Teile, Laura sagt jeden Teil an. Ein Strich ist
// { c: Weg wie bei STROKES, col: Stiftfarbe, f: Füllfarbe am Ende, wave: Drehpunkt (winkt am Ende) }.
// =====================================================================
const PIC_RING = (x, y, rx, ry = rx, a = -90) => [['A', x, y, rx, ry, a, a - 360]];
const PIC_LINE = (...p) => p.map(([x, y], i) => [i ? 'L' : 'M', x, y]);
const PIC_DOT = (x, y) => [['M', x, y], ['L', x, y + 2]];
const PICS = [
  { id: 'sonne', wen: 'eine Sonne', name: 'Sonne', parts: [
    { say: 'Erst ein Kreis.', s: [{ c: PIC_RING(50, 50, 22), col: '#f0a400', f: '#ffd84d' }] },
    { say: 'Jetzt die Strahlen.', s: [-90, -45, 0, 45, 90, 135, 180, 225].map((a) => {
      const k = Math.cos((a * Math.PI) / 180), n = Math.sin((a * Math.PI) / 180);
      return { c: PIC_LINE([50 + 29 * k, 50 + 29 * n], [50 + 48 * k, 50 + 48 * n]), col: '#f0a400' };
    }) },
    { say: 'Jetzt das Gesicht.', s: [{ c: PIC_DOT(42, 44), col: '#5b4a3a' }, { c: PIC_DOT(58, 44), col: '#5b4a3a' }, { c: [['A', 50, 52, 11, 9, 160, 20]], col: '#d9480f' }] },
  ] },
  { id: 'haus', wen: 'ein Haus', name: 'Haus', parts: [
    { say: 'Erst ein Viereck.', s: [{ c: PIC_LINE([12, 42], [12, 98], [88, 98], [88, 42], [12, 42]), col: '#c98a1b', f: '#ffe3a3' }] },
    { say: 'Jetzt das Dach.', s: [{ c: PIC_LINE([12, 42], [50, 8], [88, 42]), col: '#d6403a', f: '#ff8a7a' }] },
    { say: 'Jetzt die Tür.', s: [{ c: PIC_LINE([41, 98], [41, 68], [59, 68], [59, 98]), col: '#8a5a2b', f: '#c89058' }] },
    { say: 'Jetzt die Fenster.', s: [{ c: PIC_LINE([18, 53], [18, 70], [34, 70], [34, 53], [18, 53]), col: '#2f7de1', f: '#c5e6ff' }, { c: PIC_LINE([66, 53], [66, 70], [82, 70], [82, 53], [66, 53]), col: '#2f7de1', f: '#c5e6ff' }] },
    { say: 'Jetzt der Schornstein.', s: [{ c: PIC_LINE([64, 20.5], [64, 4], [76, 4], [76, 31.3]), col: '#8a4a3a', f: '#c07a68' }] },
  ] },
  { id: 'mann', wen: 'ein Strichmännchen', name: 'Strichmännchen', parts: [
    { say: 'Erst der Kopf.', s: [{ c: PIC_RING(50, 20, 15), col: '#d98a55', f: '#ffe0c2' }] },
    { say: 'Jetzt der Bauch.', s: [{ c: PIC_RING(50, 54, 14, 19), col: '#2f7de1', f: '#9fcbff' }] },
    { say: 'Jetzt die Arme.', s: [{ c: PIC_LINE([38, 45], [16, 58]), col: '#d98a55' }, { c: PIC_LINE([62, 45], [84, 30]), col: '#d98a55', wave: [62, 45] }] },
    { say: 'Jetzt die Beine.', s: [{ c: PIC_LINE([43, 71], [39, 98], [29, 98]), col: '#3a4a7a' }, { c: PIC_LINE([57, 71], [61, 98], [71, 98]), col: '#3a4a7a' }] },
    { say: 'Jetzt das Gesicht.', s: [{ c: PIC_DOT(44, 17), col: '#3a3a4a' }, { c: PIC_DOT(56, 17), col: '#3a3a4a' }, { c: [['A', 50, 22, 7, 6, 160, 20]], col: '#d9363e' }] },
    { say: 'Jetzt die Haare.', s: [{ c: PIC_LINE([41, 8], [35, -3]), col: '#7a4a21' }, { c: PIC_LINE([50, 5], [50, -8]), col: '#7a4a21' }, { c: PIC_LINE([59, 8], [65, -3]), col: '#7a4a21' }] },
  ] },
  { id: 'blume', wen: 'eine Blume', name: 'Blume', parts: [
    { say: 'Erst die Mitte.', s: [{ c: PIC_RING(50, 30, 9), col: '#e0a100', f: '#ffd84d' }] },
    { say: 'Jetzt die Blütenblätter.', s: [-90, -18, 54, 126, 198].map((a) => ({
      c: PIC_RING(50 + 20 * Math.cos((a * Math.PI) / 180), 30 + 20 * Math.sin((a * Math.PI) / 180), 11, 11, a + 180), col: '#e0559a', f: '#ffb3d6' })) },
    { say: 'Jetzt der Stiel.', s: [{ c: PIC_LINE([50, 44], [50, 98]), col: '#3a9a55' }] },
    { say: 'Jetzt die Blätter.', s: [{ c: PIC_RING(63, 76, 13, 7, 180), col: '#3a9a55', f: '#9be0a8' }, { c: PIC_RING(37, 86, 13, 7, 0), col: '#3a9a55', f: '#9be0a8' }] },
  ] },
  { id: 'baum', wen: 'einen Baum', name: 'Baum', parts: [
    { say: 'Erst der Stamm.', s: [{ c: PIC_LINE([42, 61], [42, 96], [58, 96], [58, 61]), col: '#8a5a2b', f: '#c08a55' }] },
    { say: 'Jetzt die Baumkrone.', s: [{ c: PIC_RING(50, 34, 34, 28), col: '#2f8f4a', f: '#8fd99a' }] },
    { say: 'Jetzt die Äpfel.', s: [[34, 30], [53, 22], [64, 42]].map(([x, y]) => ({ c: PIC_RING(x, y, 5), col: '#d9363e', f: '#ff7b7b' })) },
    { say: 'Jetzt die Wiese.', s: [{ c: PIC_LINE([6, 97], [94, 97]), col: '#3fa35f' }] },
  ] },
  { id: 'auto', wen: 'ein Auto', name: 'Auto', parts: [
    { say: 'Erst ein langes Viereck.', s: [{ c: PIC_LINE([2, 50], [2, 76], [98, 76], [98, 50], [2, 50]), col: '#d6403a', f: '#ff8a7a' }] },
    { say: 'Jetzt das Dach.', s: [{ c: PIC_LINE([20, 50], [33, 24], [67, 24], [80, 50]), col: '#d6403a', f: '#ff8a7a' }] },
    { say: 'Jetzt die Räder.', s: [{ c: PIC_RING(25, 77, 11), col: '#33384a', f: '#8b93a8' }, { c: PIC_RING(75, 77, 11), col: '#33384a', f: '#8b93a8' }] },
    { say: 'Jetzt die Fenster.', s: [{ c: PIC_LINE([29, 46], [37, 30], [47, 30], [47, 46], [29, 46]), col: '#2f7de1', f: '#c5e6ff' }, { c: PIC_LINE([53, 46], [53, 30], [63, 30], [71, 46], [53, 46]), col: '#2f7de1', f: '#c5e6ff' }] },
  ] },
];
const DRAW_TEXT = {
  pick: 'Was möchtest du malen?',
  watch: 'Schau genau hin, dann malst du es nach.',
  free: 'Schau dir das Bild an und mal es selbst.',
  done: 'Wenn du fertig bist, tippst du auf den grünen Haken.',
  nice: 'Das hast du toll gemalt!',
  paper: 'Mal das auch mal auf Papier!',
};
