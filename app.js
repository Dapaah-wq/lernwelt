'use strict';
// =====================================================================
// Lernwelt – kleine Lese-Lern-App für Vorschulkinder
// =====================================================================

const app = document.getElementById('app');

// ---------------------------------------------------------------------
// Speicher (Einstellungen, Lernstand, Sticker, Bildschirmzeit)
// ---------------------------------------------------------------------
const STORE_KEY = 'lernwelt.v1';
const DEFAULT_SETTINGS = {
  childName: '',
  activeLetters: Object.keys(LETTERS).filter((l) => !UMLAUTS.includes(l)),
  umlautMode: 'auto',     // Ä Ö Ü: auto (mit der Schulinsel) | an | aus
  schoolMode: 'auto',     // Schulinsel: auto (Kind erspielt sie) | zeigen (schon jetzt, zum Testen) | offen (alles offen)
  caseMode: 'gross',      // gross | beide | klein
  caseByGame: {},         // pro Spiel abweichend: { trace: 'klein', ... }
  sayMode: 'wort',        // wort ("M wie Maus") | laut ("mmm") | name ("emm")
  gridSize: 9,
  roundLength: 5,
  rate: 0.85,
  voiceURI: '',
  timeLimit: 15,          // Minuten pro Tag, 0 = aus
  askWords: true,         // (alt) ABC-Reise: Wort-Karte an/aus
  wordCardMode: 'beispiele', // ABC-Reise nach jedem Buchstaben: beispiele | frage | aus
  sheetShuffle: false,    // ABC-Reise: 🔀-Knopf zum Durchmischen zeigen
  hardWords: 'aus',       // Wörter mit SCH, EI, AU ...: aus (noch nicht) | spaeter (ab 🦅)
  wordCase: 'gross',      // gross (MAMA) | normal (Mama)
  words: DEFAULT_WORDS.join('\n'),
  guideName: '',          // eigener Name für den Begleiter
  worldNames: {},         // eigene Namen für die Welten
  mapLayout: 'frei',      // frei (Inseln verteilt) | mitte (Begleiter in der Mitte)
  levelFix: {},           // pro Spiel: fest eingestellte Stufe (1–3), sonst wählt das Kind
  unlockAll: false,       // alle Stufen sofort offen (sonst nacheinander freischalten)
  voiceMode: 'laura',     // laura (fertige Aufnahmen) | geraet (Stimme des Geräts)
  fullscreen: true,       // beim Start automatisch Vollbild (wo das Gerät es erlaubt)
};

function loadState() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { s = {}; }
  return {
    settings: { ...DEFAULT_SETTINGS, ...(s.settings || {}) },
    stats: s.stats || {},
    stickers: s.stickers || [],
    time: s.time || { day: '', seconds: 0 },
    unlockedDay: s.unlockedDay || '',
    customStickers: s.customStickers || [],
    levels: s.levels || {},
    seenHowto: s.seenHowto || {},
    boatAnnounced: !!s.boatAnnounced,
    letterBags: s.letterBags || {},
    daily: s.daily || null,        // Tagesaufgaben { day, tasks: [{ g, lv, pic, done }], sparkle }
    sparkles: s.sparkles || [],    // Glitzersticker (nur aus Tagesaufgaben)
  };
}
let S = loadState();
if (S.settings.askWords === false && S.settings.wordCardMode === 'beispiele' && !S.settings._wcMigrated) S.settings.wordCardMode = 'aus';
S.settings._wcMigrated = true;
if ([OLD_DEFAULT_WORDS, OLD_DEFAULT_WORDS_32].some((l) => S.settings.words.trim() === l.join('\n'))) S.settings.words = DEFAULT_WORDS.join('\n');
const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(S));
const today = () => new Date().toISOString().slice(0, 10);

// ---------------------------------------------------------------------
// Kleine Helfer
// ---------------------------------------------------------------------
const rand = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rand(a.length)];
// Abwechslung: wählt etwas, das in letzter Zeit nicht dran war (über Runden hinweg).
// keep = wie viele der letzten Treffer gesperrt sind (höchstens 2/3 der Auswahl).
const RECENT = {};
function fresh(key, list, id = (x) => x, keep = 3) {
  const hist = RECENT[key] || (RECENT[key] = []);
  const k = Math.min(keep, Math.floor((list.length * 2) / 3));
  const blocked = hist.slice(-k);
  const pool = list.filter((x) => !blocked.includes(id(x)));
  const x = pick(pool.length ? pool : list);
  hist.push(id(x)); if (hist.length > 30) hist.shift();
  return x;
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Groß/klein: Einstellung des Spiels (falls gesetzt), sonst die allgemeine
const CASE_GAMES = { find: 'Buchstaben finden', sheet: 'ABC-Reise', trace: 'Nachmalen', anlaut: 'Laute hören' };
const caseFor = (game) => (S.settings.caseByGame || {})[game] || S.settings.caseMode;
function inCase(L, mode = S.settings.caseMode) {
  if (mode === 'gross') return L.toUpperCase();
  if (mode === 'klein') return L.toLowerCase();
  return Math.random() < 0.5 ? L.toUpperCase() : L.toLowerCase();
}
// Umlaute Ä Ö Ü: automatisch, sobald das Schiff zur Schulinsel da ist (oder per Eltern-Schalter)
function umlautsOn() {
  const m = S.settings.umlautMode;
  return m === 'an' || (m !== 'aus' && typeof boatArrived === 'function' && boatArrived());
}
// alle Buchstaben, die gerade dran sein dürfen (ohne Umlaute, solange die noch nicht dran sind)
const letterPool = () => Object.keys(LETTERS).filter((l) => umlautsOn() || !UMLAUTS.includes(l));
function activeLetters() {
  const pool = letterPool();
  const a = S.settings.activeLetters.filter((l) => pool.includes(l));
  const base = a.length >= 3 ? a : pool.filter((l) => !UMLAUTS.includes(l));
  return umlautsOn() ? [...new Set([...base, ...UMLAUTS])] : base;
}
function stat(L, ok) {
  const k = L.toUpperCase();
  const st = S.stats[k] || (S.stats[k] = { c: 0, w: 0 });
  ok ? st.c++ : st.w++;
  save();
}
// ---------- Schwierigkeitsstufen ----------
// Jedes Spiel hat Stufe 1 bis 3. Automatisch: nach zwei sehr guten Runden
// (mind. 80 % auf Anhieb richtig) geht es eine Stufe hoch, nach einer
// schwierigen Runde (unter 50 %) still eine Stufe zurück.
const GAME_INFO = {
  find:   { name: 'Buchstaben finden', start: 2, lv: ['6 Eier, gut zu unterscheiden', '9 Eier, mit ähnlichen Buchstaben', '12 Eier, viele ähnliche Buchstaben'] },
  sheet:  { name: 'ABC-Reise', start: 2, lv: ['A bis Z der Reihe nach', 'A bis Z durcheinander', 'durcheinander, Buchstabe wird nur gesagt, nicht gezeigt'] },
  trace:  { name: 'Nachmalen', start: 2, lv: ['großzügig (bei „gemischt“ nur große)', 'normal (kleine großzügiger)', 'genauer'] },
  anlaut: { name: 'Womit fängt es an?', start: 2, lv: ['2 Buchstaben zur Wahl', '3 zur Wahl', '4 zur Wahl, mit ähnlichen Buchstaben'] },
  read:   { name: 'Wörter lesen', start: 2, lv: ['kurze Wörter (bis 4 Buchstaben), 2 Bilder, Vorlese-Hilfe sofort da', 'auch lange Wörter, 3 Bilder', '4 Bilder, auf Wunsch auch Wörter mit SCH, EI, AU …'] },
  count:  { name: 'Wie viele?', start: 1, lv: ['1 bis 5 in einer Reihe, Laura zählt beim Antippen mit', '1 bis 10 durcheinander, Antippen hakt nur ab', '3 bis 10, nur anschauen, mit anderen Dingen dazwischen'] },
  more:   { name: 'Wo sind mehr?', start: 1, lv: ['bis 5, großer Unterschied', 'bis 10', 'bis 10, auch „Wo sind weniger?“'] },
  shapes:   { name: 'Formen finden', start: 1, lv: ['Kreis, Quadrat, Dreieck', 'dazu Rechteck, Stern, Herz', 'auch gedreht, mit ähnlichen Formen (Kreis/Oval, Quadrat/Rechteck)'] },
  shapeobj: { name: 'Welche Form?', start: 1, lv: ['2 Formen zur Wahl', '3 Formen zur Wahl', '4 Formen, auch Quadrat und Rechteck'] },
  plus:     { name: 'Rechnen', start: 1, lv: ['Plus bis 5, mit Punkten', 'Plus bis 10', 'Plus und Minus bis 10'] },
  blitz:  { name: 'Blitzblick', start: 1, lv: ['1 bis 3, wie auf dem Würfel', 'bis 5, wie auf dem Würfel', 'bis 6, durcheinander, kürzer zu sehen'] },
  feed:   { name: 'Dino füttern', start: 1, lv: ['1 bis 5, mit Punkten', '3 bis 10', 'Weiterzählen: Der Dino hat schon ein paar'] },
  draw:   { name: 'Bilder malen', start: 1, bonus: true, lv: ['Linien nachfahren', 'Strich wird kurz gezeigt, dann nur Hilfspunkte', 'frei malen nach einer kleinen Vorlage (ohne Bewertung)'] },
  // Schulinsel
  sheetpaar: { name: 'Laut-Paare finden', start: 1, school: true, lv: ['sch, ei, au, st der Reihe nach', 'alle 8 durcheinander', 'durcheinander, nur gehört'] },
  lautpaar: { name: 'Laut-Paare', start: 1, school: true, lv: ['sch, ei, au gegen einen Buchstaben', 'sch, ei, au, eu, 3 zur Wahl', 'auch st und sp, 4 zur Wahl'] },
  build:    { name: 'Wörter bauen', start: 1, school: true, lv: ['kurze Wörter (3 Buchstaben)', '4 Buchstaben', 'längere Wörter, mit falschen Buchstaben dazwischen'] },
  count20:  { name: 'Zählen bis 20', start: 1, school: true, lv: ['11 bis 15', '11 bis 20', '11 bis 20, mit anderen Dingen dazwischen'] },
  plus20:   { name: 'Rechnen bis 20', start: 1, school: true, lv: ['ohne Zehnerübergang (12 + 5)', 'mit Zehnerübergang (8 + 5)', 'auch Minus bis 20'] },
  nachbar:  { name: 'Nachbarzahlen', start: 1, school: true, lv: ['bis 10', 'bis 20', 'bis 20, auch die erste Zahl fehlt'] },
};
// Stufen: Das Kind wählt selbst (🐣 🐥 🦅). Eine Stufe ist geschafft (⭐), wenn eine Runde
// mit mindestens 80 % auf Anhieb richtig gelingt; dann geht die nächste Stufe auf.
const LEVEL_ICONS = ['🐣', '🐥', '🦅'];
function levelState(game) {
  let L = S.levels[game];
  if (!L || !Array.isArray(L.won)) { // ältere Version: bisher erreichte Stufe bleibt offen
    const old = (L && L.lv) || 1;
    L = S.levels[game] = { lv: Math.min(old, 3), open: Math.max(1, Math.min(3, old)), won: [false, false, false] };
  }
  return L;
}
const openLevels = (game) => (S.settings.unlockAll ? 3 : levelState(game).open);
function level(game) {
  if (typeof round !== 'undefined' && round && round.practice && round.game === game) return 1; // Übung immer leicht
  const fix = (S.settings.levelFix || {})[game];
  if (fix) return +fix;
  return GAME_INFO[game] ? Math.min(levelState(game).lv || 1, openLevels(game)) : 1;
}
// Ergebnis einer Runde: { won: neu geschafft, unlocked: nächste Stufe neu offen, easier: lieber leichter }
function levelAfterRound(game, rate) {
  if (!GAME_INFO[game] || (S.settings.levelFix || {})[game]) return {};
  const L = levelState(game), lv = level(game), res = {};
  if (rate >= 0.8) {
    if (!L.won[lv - 1]) { L.won[lv - 1] = true; res.won = true; }
    if (lv < 3 && L.open < lv + 1) { L.open = lv + 1; res.unlocked = true; }
  } else if (rate < 0.5 && lv > 1) res.easier = true;
  save();
  return res;
}
const wonStars = (game) => levelState(game).won.map((w, i) => LEVEL_ICONS[i] + (w ? '⭐' : '☆')).join(' ');
const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

// Adaptiv: Buchstaben mit vielen Fehlern oder wenig Übung kommen öfter dran.
let lastLetter = null;
// Buchstaben auswählen wie ein gemischter Kartenstapel: Jeder Buchstabe kommt dran,
// bevor neu gemischt wird (so wird das ganze ABC durchgegangen). Buchstaben mit vielen
// Fehlern liegen doppelt im Stapel. Der Stapel bleibt gespeichert (auch nach dem Schließen).
function pickLetter(key = 'all') {
  const act = activeLetters();
  S.letterBags = S.letterBags || {};
  let bag = (S.letterBags[key] || []).filter((l) => act.includes(l));
  if (!bag.length) {
    const weak = act.filter((l) => { const st = S.stats[l] || { c: 0, w: 0 }; return st.w >= 2 && st.w / (st.c + st.w) > 0.3; });
    bag = shuffle([...act, ...weak]);
    // nicht zweimal hintereinander denselben Buchstaben (auch über den Stapelwechsel hinweg)
    if (bag.length > 1 && bag[0] === lastLetter) bag.push(bag.shift());
    for (let k = 1; k < bag.length; k++) if (bag[k] === bag[k - 1]) { const m = bag.findIndex((x, n) => n > k && x !== bag[k]); if (m > 0) [bag[k], bag[m]] = [bag[m], bag[k]]; }
  }
  const pickL = bag.shift();
  S.letterBags[key] = bag;
  save();
  return (lastLetter = pickL);
}

// ---------------------------------------------------------------------
// Sprache und Töne
// ---------------------------------------------------------------------
const Speech = {
  voices: [], voice: null,
  // Natürlich klingende Stimmen bevorzugen (Online-/Neural-Stimmen, dann Google)
  best(list) {
    const score = (v) => Speech.score(v);
    return list.slice().sort((a, b) => score(b) - score(a))[0] || null;
  },
  // Spaß-Stimmen (Apple: Eddy, Grandma …) klingen nach Roboter und kommen zuletzt
  score(v) {
    return (/natural|neural|online|premium|enhanced/i.test(v.name) ? 4 : 0)
      + (/google/i.test(v.name) ? 2 : 0) + (/anna|helena|petra|markus|yannick|katja|conrad|amala/i.test(v.name) ? 3 : 0)
      + (/de-DE|de_DE/i.test(v.lang) ? 1 : 0)
      - (/eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|bad news|good news|bells|bubbles|jester|organ|whisper|zarvox|trinoids|albert|boing|cellos|wobble|superstar|ralph|fred|junior|kathy/i.test(v.name) ? 10 : 0);
  },
  init() {
    if (!('speechSynthesis' in window)) return;
    const choose = () => {
      this.voices = speechSynthesis.getVoices().filter((v) => (v.lang || '').toLowerCase().startsWith('de'));
      // Gespeicherte Wahl nur nehmen, wenn es keine Roboter-Spaßstimme ist
      const saved = this.voices.find((v) => v.voiceURI === S.settings.voiceURI);
      this.voice = (saved && Speech.score(saved) >= 0 ? saved : null) || Speech.best(this.voices);
    };
    choose();
    speechSynthesis.onvoiceschanged = choose;
  },
  say(text, opts = {}) {
    if (!text) return Promise.resolve();
    if (!opts.queue) stopAudio();
    if (Laura.on()) return Laura.say(String(text), opts);
    return this.tts(text, opts);
  },
  tts(text, opts = {}) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window) || !text) return resolve();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE';
      if (this.voice) u.voice = this.voice;
      u.rate = opts.rate || S.settings.rate;
      u.pitch = 1; // natürliche Tonhöhe klingt weniger nach Roboter
      let done = false;
      const fin = () => { if (!done) { done = true; resolve(); } };
      u.onend = fin; u.onerror = fin;
      speechSynthesis.speak(u);
      setTimeout(fin, 1500 + text.length * 160);
    });
  },
};
const say = (t, o) => Speech.say(t, o);

let currentAudio = null;
let audioToken = 0; // wird bei jedem Stopp erhöht, damit laufende Satzfolgen abbrechen
function stopAudio() {
  audioToken++;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (currentAudio) { currentAudio.pause(); if (currentAudio._done) currentAudio._done(); currentAudio = null; }
}
function playUrl(url, rate = 1, tok = audioToken) {
  return new Promise((resolve) => {
    if (tok !== audioToken) return resolve();
    // Nie zwei Aufnahmen gleichzeitig: eine noch laufende wird angehalten
    if (currentAudio) { currentAudio.pause(); if (currentAudio._done) currentAudio._done(); }
    const a = new Audio(url);
    a.playbackRate = rate;
    a._done = resolve;
    currentAudio = a;
    a.onended = a.onerror = () => resolve();
    a.play().catch(() => resolve());
  });
}

// ---------- Laura-Stimme: fertige Aufnahmen in audio/laura ----------
// Jeder Satz wird zuerst als Ganzes gesucht. Fehlt er, wird er aus Stücken
// zusammengesetzt (z. B. "drei ist mehr" + "als zwei"). Klappt auch das nicht,
// spricht die Gerätestimme diesen einen Satz, und er kommt auf die Fehlliste.
const LAURA_DIR = 'audio/laura/';
// Spricht Laura diesen Text komplett? (Mit Gerätestimme immer ja.) Spiele nehmen nur
// Wörter, die Laura schon kann; neue Wörter erscheinen, sobald ihre Aufnahmen da sind.
function lauraHas(...texts) {
  if (!Laura.on()) return true;
  return texts.every((t) => Laura.segments(t).every((seg) => Laura.plan(seg) !== null));
}
const MISSING_KEY = 'lernwelt.laura-missing';
const Laura = {
  map: null,
  missing: [],
  async load() {
    try { this.missing = JSON.parse(localStorage.getItem(MISSING_KEY) || '[]'); } catch (e) { this.missing = []; }
    // Aufnahmen liegen in audio/laura/ (Mac) oder im Online-Ordner direkt daneben als laura-…
    this.map = {};
    for (const [dir, pre] of [[LAURA_DIR, ''], ['', 'laura-']]) {
      try { const r = await fetch(dir + pre + 'manifest.json', { cache: 'no-cache' }); if (r.ok) { this.map = await r.json(); this.dir = dir; this.pre = pre; break; } } catch (e) { /* nächster Ort */ }
    }
    // Online-Version: Aufnahmen gebündelt in wenigen Paketen (packs.json)
    try { const r = await fetch(this.dir + this.pre + 'packs.json', { cache: 'no-cache' }); this.packs = r.ok ? await r.json() : null; } catch (e) { this.packs = null; }
    if (this.packs) setTimeout(() => this.packs.packs.forEach((_, i) => this.pack(i)), 2500); // im Hintergrund vorladen
  },
  packs: null, packBuf: {}, urls: {}, dir: LAURA_DIR, pre: '',
  pack(i) {
    if (!this.packBuf[i]) this.packBuf[i] = fetch(this.dir + this.pre + this.packs.packs[i]).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)));
    return this.packBuf[i];
  },
  // Adresse einer Aufnahme: aus dem Paket (als Blob) oder als einzelne Datei
  async url(f) {
    if (this.urls[f]) return this.urls[f];
    const e = this.packs && this.packs.files[f];
    if (!e) return this.dir + f;
    try {
      const buf = await this.pack(e[0]);
      const blob = new Blob([buf.slice(e[1], e[1] + e[2])], { type: f.endsWith('.mp3') ? 'audio/mpeg' : 'audio/mp4' });
      return (this.urls[f] = URL.createObjectURL(blob));
    } catch (err) { delete this.packBuf[e[0]]; return this.dir + f; }
  },
  on() { return S.settings.voiceMode !== 'geraet' && !!this.map && Object.keys(this.map).length > 0; },
  key(t) {
    const q = /\?\s*$/.test(t);
    const w = String(t).toLowerCase().replace(/[^a-zäöüß0-9]+/g, ' ').trim();
    return w ? w + (q ? '?' : '') : '';
  },
  segments(text) { return String(text).split(/(?<=[.!?:;])\s+/).map((x) => x.trim()).filter(Boolean); },
  plan(seg) {
    const k = this.key(seg);
    if (!k) return [];
    if (this.map[k]) return [this.map[k]];
    const q = k.endsWith('?');
    const words = k.replace(/\?$/, '').split(' ');
    const out = [];
    for (let i = 0; i < words.length;) {
      let f = null, j = words.length;
      for (; j > i; j--) {
        const base = words.slice(i, j).join(' ');
        f = (j === words.length && q && this.map[base + '?']) || this.map[base];
        if (f) break;
      }
      if (!f) return null;
      out.push(f);
      i = j;
    }
    return out;
  },
  noteMissing(seg) {
    if (this.missing.includes(seg) || this.missing.length >= 300) return;
    this.missing.push(seg);
    try { localStorage.setItem(MISSING_KEY, JSON.stringify(this.missing)); } catch (e) { /* egal */ }
  },
  // Sätze laufen nacheinander wie bei der Gerätestimme: "queue" hängt sich hinten an,
  // ohne "queue" wurde vorher alles gestoppt und es beginnt eine neue Reihe.
  chain: Promise.resolve(),
  say(text, opts) {
    const tok = audioToken;
    const p = (opts.queue ? this.chain : Promise.resolve()).then(() => this.play(text, opts, tok));
    this.chain = p.catch(() => {});
    return p;
  },
  async play(text, opts, tok) {
    const rate = opts.rate ? opts.rate / S.settings.rate : 1;
    for (const seg of this.segments(text)) {
      if (tok !== audioToken) return;
      const files = this.plan(seg);
      if (files && files.length) {
        for (const f of files) { if (tok !== audioToken) return; const u = await this.url(f); if (tok !== audioToken) return; await playUrl(u, rate, tok); }
      } else if (files === null) {
        this.noteMissing(seg);
        await Speech.tts(seg, { ...opts, queue: true });
      }
    }
  },
};

// Eigene Aufnahmen (Eltern-Stimme) in IndexedDB
const Rec = {
  db: null, cache: {},
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('lernwelt-audio', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('rec');
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async run(mode, fn) {
    const db = await this.open();
    return new Promise((res) => {
      const tx = db.transaction('rec', mode);
      const req = fn(tx.objectStore('rec'));
      tx.oncomplete = () => res(req ? req.result : undefined);
      tx.onerror = () => res(null);
    });
  },
  async get(k) { if (k in this.cache) return this.cache[k]; try { return (this.cache[k] = (await this.run('readonly', (s) => s.get(k))) || null); } catch (e) { return null; } },
  async set(k, blob) { this.cache[k] = blob; return this.run('readwrite', (s) => s.put(blob, k)); },
  async del(k) { this.cache[k] = null; return this.run('readwrite', (s) => s.delete(k)); },
  async keys() { try { return (await this.run('readonly', (s) => s.getAllKeys())) || []; } catch (e) { return []; } },
};
function playBlob(blob) {
  return new Promise((resolve) => {
    stopAudio();
    const a = new Audio(URL.createObjectURL(blob));
    a._done = resolve;
    currentAudio = a;
    a.onended = a.onerror = () => resolve();
    a.play().catch(() => resolve());
  });
}

// Eigene Bilder (bleiben nur auf diesem Gerät, in IndexedDB)
const Img = {
  urls: {},
  async load() {
    try {
      for (const k of await Rec.keys()) {
        if (!String(k).startsWith('img:')) continue;
        const b = await Rec.get(k);
        if (b) this.urls[k] = URL.createObjectURL(b);
      }
    } catch (e) { /* ohne eigene Bilder weiter */ }
  },
  url(k) { return this.urls[k] || null; },
  async set(k, blob) { await Rec.set(k, blob); if (this.urls[k]) URL.revokeObjectURL(this.urls[k]); this.urls[k] = URL.createObjectURL(blob); },
  async del(k) { await Rec.del(k); if (this.urls[k]) URL.revokeObjectURL(this.urls[k]); delete this.urls[k]; },
};
// Bild verkleinern (max. 512 px), Transparenz bleibt erhalten
async function shrinkImage(file, max = 512) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

// Wie ein Buchstabe vorgelesen wird
// Gedehnte Laute wie "mmm" oder "ee" liest die Computerstimme als einzelne
// Buchstaben vor ("e, e") und klingt dann wie Stottern. Deshalb sagt sie hier den
// Namen (bei Vokalen ist das ohnehin der Laut). Echte gedehnte Laute kommen später
// über Aufnahmen (eigene Stimme oder Laura).
function ttsLaut(d) {
  return d.laut && !/^(.)\1+$/i.test(d.laut) ? d.laut : d.name;
}
function letterText(L, mode = S.settings.sayMode) {
  const d = LETTERS[L.toUpperCase()];
  if (mode === 'name') return d.name;
  if (mode === 'laut') return ttsLaut(d);
  return `${ttsLaut(d)}, wie ${d.word}`;
}
async function playLetter(L, opts = {}) {
  const k = L.toUpperCase();
  const blob = await Rec.get('L:' + k);
  if (blob) {
    await playBlob(blob);
    if (S.settings.sayMode === 'wort' && !opts.short) await say(`wie ${LETTERS[k].word}`, { queue: true });
    return;
  }
  return say(letterText(k, opts.short && S.settings.sayMode === 'wort' ? 'laut' : S.settings.sayMode), { queue: opts.queue });
}

const Sfx = {
  ctx: null,
  tone(freqs, dur = 0.12, type = 'sine', gap = 0.09, vol = 0.22) {
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const t0 = this.ctx.currentTime;
      freqs.forEach((f, i) => {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type; o.frequency.value = f;
        const t = t0 + i * gap;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(this.ctx.destination);
        o.start(t); o.stop(t + dur + 0.05);
      });
    } catch (e) { /* kein Ton möglich */ }
  },
  pop() { this.tone([880, 1175], 0.1, 'triangle', 0.06); },
  good() { this.tone([660, 880, 1100], 0.14); },
  bad() { this.tone([330, 262], 0.2, 'triangle', 0.14, 0.15); },
  win() { this.tone([523, 659, 784, 1047, 784, 1047], 0.2, 'sine', 0.13); },
};

function confetti(n = 60) {
  const box = document.getElementById('confetti');
  const colors = ['#ff6f9c', '#ffc566', '#7fd1ff', '#9277f2', '#3fb27f', '#ffe14d'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = pick(colors);
    p.style.animationDuration = 1.6 + Math.random() * 1.8 + 's';
    p.style.animationDelay = Math.random() * 0.4 + 's';
    box.appendChild(p);
    setTimeout(() => p.remove(), 4200);
  }
}
const praise = () => {
  const n = S.settings.childName.trim();
  const p = pick(PRAISE);
  return n && Math.random() < 0.35 ? `${p.replace(/!$/, '')}, ${n}!` : p;
};

// ---------------------------------------------------------------------
// Bildschirme
// ---------------------------------------------------------------------
const APP_V = '20261231a'; // bei jeder Änderung erhöhen (auch index.html, sw.js)
let current = 'start';
function show(name, html) {
  stopAudio();
  Hand.hide();
  current = name;
  app.innerHTML = html;
  fitScreen();
  if (newVersion) setTimeout(updateIfIdle, 50);
  setTimeout(fitScreen, 30); // nochmal, nachdem das Spiel seinen Inhalt eingefüllt hat
}
// Passt der Bildschirm nicht ganz hinein (kleines Handy, flaches Tablet, schmales
// Fenster), wird erst der Inhalt einzelner Kästen kleiner (data-fit) und wenn das
// nicht reicht, der ganze Bildschirm gleichmäßig, statt dass sich etwas überlappt.
function fitBoxes() {
  let ok = true;
  document.querySelectorAll('#app [data-fit]').forEach((c) => {
    const [v, max, min, kids] = c.dataset.fit.split('|');
    const boxes = kids ? [...c.querySelectorAll(kids)] : [c];
    let good = false;
    for (let f = +max; f >= +min; f -= 3) {
      c.style.setProperty(v, f + 'px');
      if (boxes.every((b) => b.scrollHeight <= b.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1)) { good = true; break; }
    }
    if (!good) ok = false;
  });
  // Verteilte Dinge (Zählen, ABC-Reise): neu verteilen und prüfen, ob alle ins Feld passen
  document.querySelectorAll('#app [data-scatter]').forEach((p) => {
    scatterLayout(p);
    const r = p.getBoundingClientRect();
    if ([...p.children].some((c) => { const q = c.getBoundingClientRect(); return q.left < r.left - 2 || q.right > r.right + 2 || q.top < r.top - 2 || q.bottom > r.bottom + 2; })) ok = false;
  });
  return ok;
}
function overflowRatio(root) {
  const rr = root.getBoundingClientRect();
  let maxB = rr.bottom, maxR = rr.right;
  for (const e of root.querySelectorAll('*')) {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || e.closest('.book') && !e.classList.contains('book')) continue; // Stickerbuch wird gewischt
    if (r.bottom > maxB) maxB = r.bottom;
    if (r.right > maxR) maxR = r.right;
  }
  return Math.min(rr.height / (maxB - rr.top), rr.width / (maxR - rr.left));
}
function fitScreen() {
  const root = app.firstElementChild;
  if (!root) return;
  const before = root.style.zoom;
  root.style.zoom = '';
  for (let k = 0; k < 6; k++) {
    const boxesOk = fitBoxes();
    const f = overflowRatio(root);
    if (f >= 0.995 && boxesOk) break;
    const z = +root.style.zoom || 1;
    if (z <= 0.46) break;
    root.style.zoom = Math.max(0.45, z * Math.min(f, boxesOk ? 1 : 0.9) * 0.98).toFixed(3);
  }
  if (root.style.zoom !== before) {
    document.querySelectorAll('[data-scatter]').forEach(scatterLayout);
    if (current === 'home') layoutMap();
  }
}
let fitTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(fitTimer);
  fitTimer = setTimeout(() => { fitScreen(); if (current === 'game' && round && round.relayout) round.relayout(); }, 120);
});

// ---------- Begleiter und Welten (mit eigenen Bildern) ----------
const guideName = () => (S.settings.guideName || '').trim() || 'Rexi';
function guideHTML() {
  const u = Img.url('img:guide');
  return u ? `<img class="guide-img" src="${u}" alt="">` : '🦕';
}
const worldName = (w) => ((S.settings.worldNames || {})[w.id] || '').trim() || w.name;
function worldIcon(w) {
  const u = Img.url('img:world:' + w.id);
  return u ? `<img class="w-img" src="${u}" alt="">` : `<span class="w-emoji">${w.emoji}</span>`;
}
let currentWorld = null;
function setWorld(w) {
  currentWorld = w;
  document.body.dataset.world = w ? w.id : '';
  let d = document.getElementById('deco');
  if (!d) { d = document.createElement('div'); d.id = 'deco'; document.body.prepend(d); }
  d.innerHTML = w ? Array.from({ length: 10 }, (_, i) =>
    `<span style="left:${(i * 37 + 11) % 95}%;top:${(i * 53 + 7) % 88}%;animation-delay:${i * 0.7}s;font-size:${28 + (i * 13) % 30}px">${w.deco}</span>`).join('') : '';
}

function startScreen() {
  show('start', `
    <div class="start">
      <div class="dino-big">${guideHTML()}</div>
      <h1>Lernwelt</h1>
      <button class="play-circle" id="go" aria-label="Starten">▶</button>
    </div>`);
  document.getElementById('go').onclick = () => {
    Sfx.pop();
    if (S.settings.fullscreen && FS.can() && !FS.on() && !isStandalone()) FS.enter();
    home(true);
  };
}

// ---------- Schulinsel: Schiff, Freischalten, Reisen ----------
let currentIsland = 'home';
const preschoolGames = () => WORLDS.flatMap((w) => visibleGames(w).map(([g]) => g)).filter((g) => GAME_INFO[g]);
function starsCollected() { return preschoolGames().reduce((n, g) => n + levelState(g).won.filter(Boolean).length, 0); }
// Malen ist Bonus: Sterne zählen mit, die Hürde fürs Schiff steigt dadurch nicht
const starsNeeded = () => Math.ceil((preschoolGames().filter((g) => !GAME_INFO[g].bonus).length * 3) / 2);
// Laura muss die Sätze der Schulinsel schon sprechen können, sonst bleibt sie versteckt
const schoolAudioReady = () => lauraHas(...SCHOOL_AUDIO);
function boatVisible() {
  const m = S.settings.schoolMode;
  return m === 'zeigen' || m === 'offen' || schoolAudioReady();
}
function boatArrived() {
  const m = S.settings.schoolMode;
  return m === 'zeigen' || m === 'offen' || (schoolAudioReady() && starsCollected() >= starsNeeded());
}
function schoolWorldOpen(w) {
  if (S.settings.schoolMode === 'offen' || S.settings.schoolMode === 'zeigen') return true;
  return w.needs.every((id) => visibleGames(WORLDS.find((x) => x.id === id)).every(([g]) => !GAME_INFO[g] || levelState(g).won[2]));
}
// Reise mit dem Schiff: das Meer zieht vorbei, dann kommt die andere Insel
function travel(to) {
  Sfx.pop();
  const ov = document.createElement('div');
  ov.className = 'voyage';
  ov.innerHTML = `<div class="wave w1"></div><div class="wave w2"></div><div class="ship">⛵</div><div class="goal">${to === 'school' ? '🏫' : '🏡'}</div>`;
  document.body.appendChild(ov);
  say(to === 'school' ? 'Auf zur Schulinsel!' : 'Ab nach Hause!');
  setTimeout(() => { currentIsland = to; home(); }, 1900);
  setTimeout(() => ov.remove(), 2400);
}

// Startseite = Weltkarte
function home(greet = false) {
  if (timeIsUp()) return pauseScreen();
  setWorld(null);
  const n = S.settings.childName.trim();
  const hello = n ? `Hallo ${esc(n)}!` : 'Hallo!';
  const school = currentIsland === 'school' && boatArrived();
  if (!school) currentIsland = 'home';
  document.body.dataset.island = currentIsland;
  const hub = !school && S.settings.mapLayout === 'mitte';
  const worlds = school ? SCHOOL_WORLDS : WORLDS;
  const boat = boatVisible() ? (school || boatArrived()
    ? `<button class="island boat" id="boatBtn" style="--c:#8fd3ff"><span class="badge">⛵</span><span class="isle-shadow"></span><span class="island-name">${school ? 'Nach Hause' : 'Schulinsel'}</span></button>`
    : `<button class="island boat far" id="boatBtn" style="--c:#cfe9f7"><span class="badge">🚢</span><span class="isle-shadow"></span><span class="island-name">⭐ ${starsCollected()} von ${starsNeeded()}</span></button>`) : '';
  show('home', `
    <div class="home">
      <div class="topbar">
        <div class="guide">
          ${hub ? '' : `<div class="dino" id="dino">${guideHTML()}</div>`}
          <div class="bubble">${school ? 'Schulinsel 🏫' : `${hello} Wohin reisen wir?`}</div>
        </div>
        <div class="top-btns">${fsButton()}${parentButton()}</div>
      </div>
      ${school ? '' : todayButton()}
      <div class="map ${hub ? 'hub' : ''}" id="map">
        ${hub ? `<button class="island home-isle" id="dino"><span class="badge">${guideHTML()}</span><span class="isle-shadow"></span><span class="island-name">Zuhause</span></button>` : ''}
        ${worlds.map((w, i) => `
          <button class="island ${w.games.length && (!school || schoolWorldOpen(w)) ? '' : 'soon'}" data-i="${i}" style="--c:${w.color};--d:${(-i * 1.3).toFixed(1)}s">
            <span class="badge">${worldIcon(w)}</span>${(() => {
              const n = w.games.reduce((sum, [g]) => sum + (GAME_INFO[g] ? levelState(g).won.filter(Boolean).length : 0), 0);
              return n ? `<span class="isle-stars">⭐${n}</span>` : '';
            })()}
            <span class="isle-shadow"></span>
            <span class="island-name">${esc(worldName(w))}</span>
            ${!w.games.length ? '<span class="lock">🔒 bald</span>' : school && !schoolWorldOpen(w) ? '<span class="lock">🔒</span>' : ''}
          </button>`).join('')}
        ${boat}
      </div>
      <div class="bottom-row">
        <button class="sticker-btn" id="book">⭐ Mein Stickerbuch (${S.stickers.length + S.sparkles.length})</button>
      </div>
    </div>`);
  bindParentButton();
  bindFsButton();
  const tb = document.getElementById('today');
  if (tb) tb.onclick = () => { Sfx.pop(); todayScreen(); };
  layoutMap();
  document.querySelectorAll('.island[data-i]').forEach((b) => (b.onclick = () => {
    const w = worlds[+b.dataset.i];
    if (!w.games.length) { Sfx.pop(); say(`${worldName(w)} kommt bald! Da gibt es dann ${w.soon}.`); return; }
    if (school && !schoolWorldOpen(w)) { Sfx.bad(); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
    Sfx.pop();
    openWorld(w);
  }));
  const bb = document.getElementById('boatBtn');
  if (bb) bb.onclick = () => {
    if (bb.classList.contains('far')) { Sfx.bad(); bb.classList.remove('shake'); void bb.offsetWidth; bb.classList.add('shake'); return; }
    travel(school ? 'home' : 'school');
  };
  // Das Schiff ist zum ersten Mal da
  if (!school && boatArrived() && !S.boatAnnounced) { S.boatAnnounced = true; save(); setTimeout(() => current === 'home' && say('Ein Schiff ist angekommen!', { queue: true }), 900); }
  document.getElementById('book').onclick = () => { Sfx.pop(); stickerBook(); };
  const greetText = `${n ? 'Hallo ' + n : 'Hallo'}! Ich bin ${guideName()}. Wohin reisen wir heute?`;
  const dn = document.getElementById('dino');
  if (dn) dn.onclick = () => say(greetText);
  if (greet && !school) (async () => {
    await say(greetText);
    if (current === 'home' && !dailyFinished()) say(DAILY_TEXT.invite, { queue: true });
  })();
}
// Inseln frei verteilen, ohne Weg und ohne Reihenfolge: jede Welt steht für sich.
const MAP_SPOTS = {
  wide: [[13, 27], [38, 22], [63, 27], [87, 24], [13, 75], [38, 77], [63, 74]],
  tall: [[28, 13], [73, 15], [27, 38], [72, 40], [28, 63], [73, 65], [28, 87]],
};
// Variante "Begleiter in der Mitte": Welten im Kreis um das Zuhause
const MAP_HUB = {
  wide: [[27, 20], [73, 20], [89, 54], [73, 86], [27, 86], [11, 54], [91, 14]],
  tall: [[50, 11], [80, 31], [80, 69], [50, 89], [20, 69], [20, 31], [12, 92]],
};
// Schiff und Schulinsel
const BOAT_SPOT = { free: { wide: [87, 74], tall: [73, 88] }, hub: { wide: [9, 14], tall: [88, 92] }, school: { wide: [80, 72], tall: [72, 78] } };
const SCHOOL_SPOTS = { wide: [[20, 30], [55, 26], [30, 74]], tall: [[28, 17], [72, 40], [28, 63]] };
function layoutMap(fallback = false) {
  const map = document.getElementById('map');
  if (!map) return;
  // Flacher Bildschirm (Handy quer): "Heute" nach unten neben das Stickerbuch, damit die Karte Platz hat
  const tb = document.getElementById('today'), low = innerHeight < 480;
  if (tb && low !== !!tb.closest('.bottom-row')) { if (low) document.querySelector('.bottom-row').prepend(tb); else map.before(tb); }
  const r = map.getBoundingClientRect();
  const wide = r.width >= r.height;
  const hub = map.classList.contains('hub');
  const school = currentIsland === 'school';
  const spots = school ? SCHOOL_SPOTS[wide ? 'wide' : 'tall'] : hub ? MAP_HUB[wide ? 'wide' : 'tall'] : MAP_SPOTS[wide ? 'wide' : 'tall'];
  const boatEl = map.querySelector('.boat');
  if (boatEl) { const [bx, by] = BOAT_SPOT[school ? 'school' : hub ? 'hub' : 'free'][wide ? 'wide' : 'tall']; boatEl.style.left = bx + '%'; boatEl.style.top = by + '%'; }
  const home = document.querySelector('.home-isle');
  if (home) { home.style.left = '50%'; home.style.top = '50%'; }
  map.querySelectorAll('.island[data-i]').forEach((el, i) => {
    const [x, y] = spots[i % spots.length];
    el.style.left = x + '%'; el.style.top = y + '%';
  });
  // Inselgröße an den Platz anpassen: so groß wie möglich, aber ohne Überlappung
  // und ganz innerhalb der Karte (Handy, Tablet, Desktop, hoch oder quer)
  const isles = [...map.querySelectorAll('.island')];
  const fits = () => {
    const rs = isles.map((e) => e.getBoundingClientRect());
    if (rs.some((q) => q.left < r.left - 2 || q.right > r.right + 2 || q.top < r.top - 2 || q.bottom > r.bottom + 2)) return false;
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i], b = rs[j];
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > -6 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > -6) return false;
    }
    return true;
  };
  let size = Math.round(Math.min(190, r.height * 0.3, r.width * 0.3));
  map.classList.add('sizing'); // Wippen kurz anhalten, damit richtig gemessen wird
  let ok = false;
  map.classList.remove('compact');
  for (; size >= 44; size -= 4) {
    map.style.setProperty('--badge', size + 'px');
    if ((ok = fits())) break;
  }
  if (!ok && !hub) { // ganz wenig Platz: nur die Bilder, ohne Namen
    map.classList.add('compact');
    for (size = Math.round(Math.min(190, r.height * 0.4, r.width * 0.3)); size >= 36; size -= 4) {
      map.style.setProperty('--badge', size + 'px');
      if ((ok = fits())) break;
    }
  }
  map.classList.remove('sizing');
  // Auf sehr kleinen Bildschirmen passt der Begleiter in der Mitte nicht: dann frei verteilen
  if (!ok && hub && !fallback) {
    map.classList.remove('hub');
    if (home) home.style.display = 'none';
    return layoutMap(true);
  }
}
window.addEventListener('resize', () => {
  if (current !== 'home') return;
  const map = document.getElementById('map'), home = document.querySelector('.home-isle');
  if (map && S.settings.mapLayout === 'mitte' && currentIsland === 'home') { map.classList.add('hub'); if (home) home.style.display = ''; }
  layoutMap();
});

// ---------- Tagesaufgaben: "Heute" ----------
// Jeden Tag drei Aufgaben (Lesen, Zahlen, Malen/Schreiben). Freies Spielen geht immer, auch vorher.
// Sind alle drei fertig, gibt es einen Glitzersticker. Verpasste Tage kosten nichts.
const worldOf = (g) => WORLDS.find((w) => w.games.some(([id]) => id === g));
const nextLevel = (g) => { const L = levelState(g), open = openLevels(g); return [1, 2, 3].find((n) => n <= open && !L.won[n - 1]) || open; };
function dailyTasks() {
  if (S.daily && S.daily.day === today() && S.daily.tasks.every((t) => GAMES[t.g])) return S.daily;
  const last = S.daily ? S.daily.tasks.map((t) => t.g) : [], lastPic = S.daily && (S.daily.tasks.find((t) => t.pic) || {}).pic;
  const shown = WORLDS.flatMap((w) => visibleGames(w).map(([g]) => g));
  const tasks = DAILY_GROUPS.map((group) => {
    let c = group.filter((g) => shown.includes(g));
    if (c.length > 1) c = c.filter((g) => !last.includes(g)); // nicht zweimal hintereinander dasselbe
    // Zuerst, was noch am wenigsten sitzt
    const least = Math.min(...c.map((g) => levelState(g).won.filter(Boolean).length));
    const g = pick(c.filter((x) => levelState(x).won.filter(Boolean).length === least));
    const t = { g, done: false };
    if (g === 'draw') t.pic = pick(PICS.filter((p) => p.id !== lastPic)).id;
    return t;
  });
  S.daily = { day: today(), tasks, sparkle: null };
  save();
  return S.daily;
}
const dailyFinished = () => dailyTasks().tasks.every((t) => t.done);
function todayButton() {
  const T = dailyTasks().tasks, n = T.filter((t) => t.done).length;
  return `<button class="today-btn${n === T.length ? ' all' : ''}" id="today"><span class="td-ico">${n === T.length ? '✅' : '📅'}</span><b>Heute</b><span class="td-dots">${T.map((t) => `<i class="${t.done ? 'on' : ''}">${t.done ? '✓' : ''}</i>`).join('')}</span></button>`;
}
function todayScreen() {
  if (timeIsUp()) return pauseScreen();
  setWorld(null);
  const D = dailyTasks(), next = D.tasks.findIndex((t) => !t.done);
  const st = D.sparkle && SPARKLES.find(([e]) => e === D.sparkle);
  show('today', `
    <div class="game">
      <div class="topbar">
        <button class="icon-btn" id="homeBtn" aria-label="Zur Karte">🗺️</button>
        <h2 class="title">📅 Heute</h2>
        <button class="icon-btn" id="again" aria-label="Nochmal hören">🔊</button>
      </div>
      <div class="today-list">
        ${D.tasks.map((t, i) => {
          const [, label, icon] = worldOf(t.g).games.find(([id]) => id === t.g);
          const p = t.pic && PICS.find((x) => x.id === t.pic);
          return `<button class="td-task${t.done ? ' done' : ''}${i === next ? ' next' : ''}" data-i="${i}" style="--c:${worldOf(t.g).color}">
            <span class="td-pic">${p ? picSVG(p) : icon}</span><span class="td-name">${p ? `${p.name} malen` : label}</span><span class="td-state">${t.done ? '✓' : i === next ? '▶' : ''}</span></button>`;
        }).join('')}
      </div>
      <button class="td-prize" id="prize">${st ? sparkleHTML(st) : '<span class="spk closed"><span class="spk-in">?</span></span>'}<span>${st ? 'Geschafft!' : 'Glitzersticker'}</span></button>
    </div>`);
  const ask = () => (next < 0 ? (async () => { await say(DAILY_TEXT.all); if (current === 'today') say(DAILY_TEXT.tomorrow, { queue: true }); })() : say(DAILY_TEXT.ask));
  ask();
  document.getElementById('again').onclick = ask;
  document.getElementById('homeBtn').onclick = () => home();
  document.getElementById('prize').onclick = () => { Sfx.pop(); if (st) { playSparkle(document.querySelector('#prize .spk')); say(st[1] + '!'); } else say(DAILY_TEXT.prize); };
  document.querySelectorAll('.td-task').forEach((b) => (b.onclick = () => {
    const i = +b.dataset.i, t = D.tasks[i];
    if (t.done) { Sfx.pop(); say(DAILY_TEXT.already); return; }
    Sfx.pop();
    setWorld(worldOf(t.g));
    if (GAME_INFO[t.g]) { levelState(t.g).lv = nextLevel(t.g); save(); }
    startRound(t.g, { daily: i, dailyDay: D.day, ...(t.pic ? { pic: t.pic } : {}) });
  }));
}
// Aufgabe abhaken. Sofort gespeichert (auch der Glitzersticker), damit nichts verloren geht.
function dailyDone(r) {
  const D = S.daily;
  if (r.daily == null || !D || D.day !== r.dailyDay || !D.tasks[r.daily]) return false;
  D.tasks[r.daily].done = true;
  if (D.tasks.every((t) => t.done) && !D.sparkle) {
    const missing = SPARKLES.filter(([e]) => !S.sparkles.includes(e));
    D.sparkle = pick(missing.length ? missing : SPARKLES)[0];
    S.sparkles.push(D.sparkle);
    save();
    return true;
  }
  save();
  return false;
}
const sparkleHTML = ([e, , move]) => `<span class="spk" data-move="${move}"><span class="spk-in">${e}</span></span>`;
function playSparkle(el) {
  el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('go'), 3200);
}
function sparkleScreen() {
  const st = SPARKLES.find(([e]) => e === S.daily.sparkle);
  if (!st) return todayScreen();
  setWorld(null);
  show('sparkle', `
    <div class="reward spark">
      <div class="big-spk">${sparkleHTML(st)}</div>
      <h2>${esc(st[1])}!</h2>
      <div class="row">
        <button class="big-btn green" id="book">✨ Stickerbuch</button>
        <button class="big-btn light" id="homeBtn" aria-label="Zur Karte">🗺️</button>
      </div>
    </div>`);
  Sfx.win(); confetti(120);
  const el = document.querySelector('.big-spk .spk');
  playSparkle(el);
  el.onclick = () => { Sfx.pop(); playSparkle(el); say(st[1] + '!'); };
  document.getElementById('book').onclick = () => stickerBook();
  document.getElementById('homeBtn').onclick = () => home();
  (async () => {
    await say(DAILY_TEXT.all);
    if (current === 'sparkle') await say(`${DAILY_TEXT.sparkle} ${st[1]}!`, { queue: true });
    if (current === 'sparkle') playSparkle(el);
  })();
}

function openWorld(w) {
  setWorld(w);
  const g = visibleGames(w);
  if (g.length === 1) launchGame(g[0][0]);
  else worldScreen(w);
}
function launchGame(id) {
  const go = () => (id !== 'sheet' ? startRound(id) : caseFor('sheet') === 'beide' ? sheetPicker() : startRound('sheet', { sheetCase: caseFor('sheet') }));
  if ((S.settings.levelFix || {})[id] || !GAME_INFO[id]) return go();
  levelPicker(id, go);
}
// Stufen-Auswahl: drei große Knöpfe ohne Text. Geschafft = ⭐, noch zu = 🔒,
// der empfohlene Knopf wackelt.
function levelPicker(id, go) {
  if (timeIsUp()) return pauseScreen();
  const L = levelState(id), open = openLevels(id);
  const rec = [1, 2, 3].find((n) => n <= open && !L.won[n - 1]) || open;
  show('levels', `
    <div class="game">
      <div class="topbar">
        <button class="icon-btn" id="homeBtn" aria-label="Zurück">↩️</button>
        <h2 class="title">${esc(GAME_INFO[id].name)}</h2>
        <button class="icon-btn" id="again" aria-label="Nochmal hören">🔊</button>
      </div>
      <div class="lvl-pick">
        ${[1, 2, 3].map((n) => {
          const isOpen = n <= open, won = L.won[n - 1];
          return `<button class="lvl-btn${isOpen ? '' : ' locked'}${n === rec ? ' rec' : ''}${won ? ' won' : ''}" data-n="${n}" aria-label="Stufe ${n}">
            <span class="lvl-ico">${LEVEL_ICONS[n - 1]}</span>
            <span class="lvl-stars-row">${Array.from({ length: n }, () => `<i class="${won ? 'gold' : ''}">★</i>`).join('')}</span>
            ${isOpen ? '' : '<span class="lvl-lock">🔒</span>'}
          </button>`;
        }).join('')}
      </div>
    </div>`);
  const ask = () => say('Welche Stufe spielst du?');
  ask();
  document.getElementById('again').onclick = ask;
  document.getElementById('homeBtn').onclick = () => goBack();
  document.querySelectorAll('.lvl-btn').forEach((b) => (b.onclick = () => {
    const n = +b.dataset.n;
    if (n > open) { Sfx.bad(); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
    Sfx.pop();
    L.lv = n; save();
    go();
  }));
}
function worldScreen(w) {
  if (timeIsUp()) return pauseScreen();
  setWorld(w);
  show('world', `
    <div class="game">
      <div class="topbar">
        <button class="icon-btn" id="homeBtn" aria-label="Zur Karte">🗺️</button>
        <h2 class="title world-title">${esc(worldName(w))}</h2>
        <span style="width:64px"></span>
      </div>
      <div class="world-hero">${worldIcon(w)}</div>
      <div class="world-tiles">
        ${visibleGames(w).map(([id, label, icon]) => `<button class="tile wt" data-g="${id}"><span class="ti">${icon}</span><span class="tl">${label}</span><span class="tstars">${wonStars(id)}</span></button>`).join('')}
      </div>
    </div>`);
  document.getElementById('homeBtn').onclick = () => home();
  document.querySelectorAll('.wt').forEach((b) => (b.onclick = () => { Sfx.pop(); launchGame(b.dataset.g); }));
  say(`${worldName(w)}! Was spielen wir hier?`);
}
// Zurück: in die Welt (wenn sie mehrere Spiele hat), sonst zur Karte
function goBack() {
  if (current === 'game' && round && round.daily != null) return todayScreen();
  if (currentWorld && visibleGames(currentWorld).length > 1) worldScreen(currentWorld);
  else home();
}

// ---------- Runden-Rahmen ----------
let round = null;
async function startRound(game, opts = {}) {
  if (timeIsUp()) return pauseScreen();
  // Beim ersten Mal (oder mit ❓): eine geführte Übungsaufgabe
  const practice = !!opts.practice || (!S.seenHowto[game] && !!HOWTO[game]);
  round = { game, step: 0, clean: 0, total: S.settings.roundLength, instr: null, hint: null, lastWord: null, ...opts, practice, opts };
  if (practice) round.total = 1;
  GAMES[game].next();
  if (practice) guide(round);
}

// ---------- Übungsrunde mit Zeige-Hand ----------
// Der Begleiter erklärt das Spiel (nur gesprochen), die Hand macht es einmal vor,
// danach zeigt sie so lange auf die richtige Stelle, bis das Kind es selbst geschafft hat.
const HOWTO = {
  find:   [['🔊', 'Hör zu, welcher Buchstabe gesucht wird.'], ['🥚', 'Dann tippst du alle Eier mit diesem Buchstaben an.']],
  sheet:  [['🔤', 'Auf dem Blatt liegen viele Buchstaben.'], ['👆', 'Du suchst sie der Reihe nach. Erst A, dann B, dann C.']],
  trace:  [['✏️', 'Du siehst einen großen Buchstaben. Fahr ihn mit dem Finger nach.'], ['⭐', 'Fang beim grünen Punkt an und fahr bis zum Stern.']],
  anlaut: [['🖼️', 'Du siehst ein Bild und hörst das Wort.'], ['👂', 'Hör genau hin, wie das Wort anfängt, und tippe auf den Buchstaben.']],
  read:   [['📖', 'Lies das Wort. Wenn du auf ein Stück tippst, hörst du es.'], ['🖼️', 'Dann tippst du auf das passende Bild.']],
  count:  [['👆', 'Tippe jedes Ding einmal an und zähle mit.'], ['🔢', 'Dann tippst du auf die Zahl.']],
  more:   [['👀', 'Schau dir die beiden Nester an.'], ['👆', 'Tippe auf das Nest, das ich suche.']],
  shapes:   [['🔺', 'Hör zu, welche Form gesucht wird.'], ['👆', 'Dann tippst du auf die richtige Form.']],
  shapeobj: [['🍕', 'Du siehst ein Ding.'], ['🔺', 'Welche Form hat es? Tippe auf die passende Form.']],
  plus:     [['🍎', 'Du siehst zwei Gruppen.'], ['👆', 'Zähle alle zusammen. Tippe jedes Ding einmal an.'], ['🔢', 'Dann tippst du auf die Zahl.']],
  nachbar:  [['🔢', 'Hier fehlt eine Zahl.'], ['👆', 'Tippe auf die Zahl, die fehlt.']],
  build:    [['🖼️', 'Du siehst ein Bild und hörst das Wort.'], ['🔤', 'Tippe die Buchstaben der Reihe nach an.']],
  sheetpaar: [['🔤', 'Auf dem Blatt liegen Laut-Paare.'], ['👆', 'Hör zu und tippe auf das richtige.']],
  lautpaar: [['🖼️', 'Du siehst ein Bild und hörst das Wort.'], ['👂', 'Manche Laute schreibt man mit mehreren Buchstaben.'], ['👆', 'Tippe auf die Buchstaben, mit denen das Wort anfängt.']],
  draw:   [['⭐', 'Fang beim grünen Punkt an und fahr bis zum Stern.']],
  blitz:  [['👀', 'Die Dinge sind nur ganz kurz zu sehen.'], ['🔢', 'Dann tippst du, wie viele es waren.']],
  feed:   [['🦕', 'Der Dino sagt, wie viele Äpfel er möchte.'], ['🍎', 'Tippe die Äpfel an, dann kommen sie auf den Teller.'], ['✅', 'Wenn es genau so viele sind, tippst du auf den grünen Haken.']],
};
HOWTO.count20 = HOWTO.count;
// Neue Spiele erscheinen erst, wenn Laura ihre Sätze sprechen kann (kein Stimmen-Mischmasch).
// Im Elternbereich "Schon jetzt zeigen (zum Testen)" macht sie vorher sichtbar.
const GAME_AUDIO = {
  blitz: ['Schau genau hin!', 'Wie viele waren es?', 'Schau nochmal.', ...HOWTO.blitz.map((x) => x[1])],
};
const gameReady = (id) => !GAME_AUDIO[id] || S.settings.schoolMode === 'zeigen' || lauraHas(...GAME_AUDIO[id]);
const visibleGames = (w) => w.games.filter(([id]) => gameReady(id));
HOWTO.plus20 = HOWTO.plus;
const Hand = {
  el: null, timer: null,
  ensure() {
    if (!this.el) { this.el = document.createElement('div'); this.el.className = 'hand'; this.el.textContent = '👆'; document.body.appendChild(this.el); }
    return this.el;
  },
  place(t) {
    const el = this.ensure();
    if (!t) { el.style.opacity = 0; return; }
    const r = t.getBoundingClientRect();
    el.style.left = r.left + r.width / 2 + 'px';
    el.style.top = r.top + r.height / 2 + 'px';
    el.style.opacity = 1;
  },
  async demo(t) {
    if (!t) return;
    const el = this.ensure();
    this.stop();
    el.classList.remove('tap');
    el.style.transition = 'none';
    el.style.left = '50%'; el.style.top = '105%'; el.style.opacity = 1;
    void el.offsetWidth;
    el.style.transition = '';
    this.place(t);
    await wait(900);
    el.classList.add('tap');
    await wait(1600);
  },
  follow(getTarget) {
    this.stop();
    this.ensure().classList.add('tap');
    const tick = () => { const t = getTarget(); if (!t) return this.hide(); this.place(t); };
    tick();
    this.timer = setInterval(tick, 300);
  },
  stop() { clearInterval(this.timer); this.timer = null; },
  hide() { this.stop(); if (this.el) { this.el.style.opacity = 0; this.el.classList.remove('tap'); } },
};
const yourTurn = (g) => (g === 'draw' ? 'Jetzt du!' : g === 'trace' ? 'Jetzt du! Fahr mit dem Finger über den Buchstaben.' : 'Jetzt du! Tippe da, wo die Hand ist.');
async function guide(r) {
  const alive = () => round === r && current === 'game' && !r.practiceDone;
  await wait(60);
  stopAudio();
  await say('Wir üben das erst einmal zusammen.');
  for (const [, t] of HOWTO[r.game]) { if (!alive()) return; await say(t, { queue: true }); }
  if (!alive()) return;
  if (r.instr) await r.instr();
  if (!alive()) return;
  say('Schau mal, so geht das.', { queue: true });
  await Hand.demo(r.hint && r.hint());
  if (!alive()) return;
  await say(yourTurn(r.game), { queue: true });
  if (!alive()) return;
  Hand.follow(() => (alive() && r.hint ? r.hint() : null));
}
// ❓ im Spiel: erklärt die Aufgabe, die gerade offen ist (keine neue Übung).
// Die Hand zeigt, was zu tun ist; diese Aufgabe zählt dann nicht als "auf Anhieb richtig".
async function explainHere() {
  const r = round;
  if (!r || !HOWTO[r.game]) return;
  if (r.practice) return startRound(r.game, { ...r.opts, practice: true });
  const s0 = r.step;
  const alive = () => round === r && current === 'game' && r.step === s0;
  stopAudio();
  Hand.hide();
  r.helpedStep = s0;
  for (const [, t] of r.howto || HOWTO[r.game]) { if (!alive()) return; await say(t, { queue: true }); }
  if (!alive()) return;
  if (r.instr) await r.instr();
  if (!alive()) return;
  const t = r.hint && r.hint();
  if (t) {
    say('Schau mal, so geht das.', { queue: true });
    await Hand.demo(t);
    if (!alive()) return;
    await say(yourTurn(r.game), { queue: true });
    if (!alive()) return;
    Hand.follow(() => (alive() && r.hint ? r.hint() : null));
  }
}
async function practiceDone() {
  const r = round;
  if (r.practiceDone) return;
  r.practiceDone = true;
  Hand.hide();
  S.seenHowto[r.game] = true; save();
  Sfx.win(); confetti(70);
  await wait(400);
  await say('Super! Du hast es verstanden. Jetzt geht es richtig los!');
  if (round !== r || current !== 'game') return;
  startRound(r.game, { ...r.opts, practice: false });
}
// Sichtbare Aufgabe oben im Spiel (zum Mitlesen für Eltern, Antippen = nochmal hören)
function task(text) {
  const el = document.getElementById('instrText');
  if (el) el.textContent = text;
}
function gameShell(inner) {
  const dots = Array.from({ length: round.total }, (_, i) => `<span class="${i < round.step ? 'done' : ''}"></span>`).join('');
  show('game', `
    <div class="game">
      <div class="topbar">
        <button class="icon-btn" id="homeBtn" aria-label="Nach Hause">🏠</button>
        <div class="dots">${dots}</div>
        <button class="icon-btn" id="helpBtn" aria-label="So geht's">❓</button>
      </div>
      <button class="instr" id="again" aria-label="Nochmal hören"><span class="instr-ear">🔊</span><span id="instrText"></span></button>
      <div class="task">${inner}</div>
    </div>`);
  document.getElementById('homeBtn').onclick = () => goBack();
  document.getElementById('again').onclick = () => round.instr && round.instr();
  document.getElementById('helpBtn').onclick = () => { Sfx.pop(); explainHere(); };
}
function stepDone(clean = true) {
  if (round.practice) return practiceDone();
  if (round.helpedStep === round.step) clean = false; // mit Hilfe gelöst: zählt nicht als "auf Anhieb"
  round.step++;
  if (clean) round.clean++;
  const d = document.querySelectorAll('.dots span')[round.step - 1];
  if (d) d.classList.add('done');
  const myRound = round;
  if (round.step >= round.total) setTimeout(() => round === myRound && current === 'game' && reward(), 1600);
  else setTimeout(() => round === myRound && current === 'game' && GAMES[round.game].next(), 1700);
}

// ---------------------------------------------------------------------
// Spiele
// ---------------------------------------------------------------------
const GAMES = {};

// 1) Buchstaben finden – wie das Spiel auf Papier: alle richtigen antippen
GAMES.find = {
  next() {
    const T = pickLetter('find');
    const mode = caseFor('find');
    const lv = level('find');
    const n = [6, 9, 12][lv - 1];
    let targets;
    if (mode === 'beide') targets = lv > 1 ? [T, T.toLowerCase(), T, T.toLowerCase()] : [T, T.toLowerCase()];
    else targets = Array(lv + 1).fill(inCase(T, mode));

    const conf = mode === 'klein'
      ? (CONFUSABLE_LOWER[T.toLowerCase()] || []).map((c) => c.toUpperCase())
      : (CONFUSABLE[T] || []);
    // Stufe 1: ähnliche Buchstaben weglassen, Stufe 3: besonders viele davon
    const rest = shuffle(activeLetters());
    const pool = lv === 1
      ? shuffle([...new Set([...rest, ...letterPool()])]).filter((l) => l !== T && !conf.includes(l))
      : [...new Set([...shuffle(conf.filter((l) => letterPool().includes(l))), ...rest])].filter((l) => l !== T);
    if (lv === 3) pool.unshift(...conf.filter((l) => l !== T && letterPool().includes(l)));
    const fillers = [];
    for (let i = 0; fillers.length < n - targets.length; i++) fillers.push(inCase(pool[i % pool.length]));
    const items = shuffle([...targets, ...fillers]);

    const shown = mode === 'gross' ? T : mode === 'klein' ? T.toLowerCase() : `${T} ${T.toLowerCase()}`;
    gameShell(`
      <button class="target-card" id="target"><span>${shown}</span><span class="ear">🔊</span></button>
      <div class="grid n${n}">
        ${items.map((c, i) => `<button class="cell" data-i="${i}" data-c="${c}">${c}</button>`).join('')}
      </div>`);

    task(`Finde alle ${shown}${mode === 'beide' ? ' (groß und klein)' : ''}!`);
    round.instr = async () => {
      await say('Finde alle');
      await playLetter(T, { queue: true, short: true });
      if (mode === 'beide') await say('groß und klein', { queue: true });
    };
    round.instr();
    document.getElementById('target').onclick = () => playLetter(T);

    round.hint = () => [...document.querySelectorAll('.cell')].find((b) => b.dataset.c.toUpperCase() === T && !b.classList.contains('found'));
    let left = targets.length, errors = 0;
    document.querySelectorAll('.cell').forEach((b) => (b.onclick = () => {
      if (b.classList.contains('found') || left === 0) return;
      const c = b.dataset.c;
      if (c.toUpperCase() === T) {
        b.classList.add('found');
        Sfx.pop();
        left--;
        if (left === 0) {
          stat(T, errors === 0);
          Sfx.good();
          confetti(25);
          say(praise());
          stepDone(errors === 0);
        } else playLetter(c, { short: true });
      } else {
        errors++;
        Sfx.bad();
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        playLetter(c, { short: true });
      }
    }));
  },
};

// 1b) Suchblatt / ABC-Reise – erst groß oder klein wählen
function sheetPicker() {
  if (timeIsUp()) return pauseScreen();
  show('picker', `
    <div class="game">
      <div class="topbar">
        <button class="icon-btn" id="homeBtn" aria-label="Nach Hause">🏠</button>
        <span></span>
        <button class="icon-btn" id="again" aria-label="Nochmal hören">🔊</button>
      </div>
      <div class="task">
        <div class="pick-row">
          <button class="pick-card" data-c="gross">A B C</button>
          <button class="pick-card small" data-c="klein">a b c</button>
        </div>
      </div>
    </div>`);
  const ask = () => say('Große Buchstaben oder kleine Buchstaben?');
  ask();
  document.getElementById('again').onclick = ask;
  document.getElementById('homeBtn').onclick = () => goBack();
  document.querySelectorAll('.pick-card').forEach((b) => (b.onclick = () => {
    Sfx.pop();
    startRound('sheet', { sheetCase: b.dataset.c });
  }));
}

// ABC-Reise: Alle Buchstaben A bis Z liegen verstreut auf dem Blatt
// und werden der Reihe nach gesucht und eingekreist.
const ALPHABET = Object.keys(LETTERS).filter((l) => !UMLAUTS.includes(l)); // ABC-Reise: A bis Z

// Verteilt Elemente zufällig ohne Überlappung auf dem Blatt (Positionen in Prozent)
function scatter(paper, items, render, padK = 0.75) {
  const colors = ['#3b2f5c', '#2f7de1', '#e5484d', '#2a8a5e', '#c2410c', '#8a6cf0', '#be185d'];
  paper.innerHTML = items.map((it) => render(it,
    `--r:${Math.round(Math.random() * 50 - 25)}deg;color:${pick(colors)}`)).join('');
  [...paper.children].forEach((el) => (el.dataset.k = (0.85 + Math.random() * 0.3).toFixed(2)));
  paper.dataset.scatter = padK;
  scatterLayout(paper);
}
// Verteilt die Dinge ohne Überlappung. Wird es eng, werden die Dinge kleiner
// (nicht nur dichter). Läuft beim Drehen des Geräts neu, ohne den Spielstand zu ändern.
function scatterLayout(paper) {
  const r = paper.getBoundingClientRect();
  const els = [...paper.children];
  if (!els.length || !r.width || !r.height) return;
  const padK = +paper.dataset.scatter || 0.75;
  let fs = Math.max(26, Math.min(90, Math.sqrt((r.width * r.height) / els.length) * 0.6));
  let placed = null;
  for (let attempt = 0; attempt < 40 && !placed; attempt++, fs *= 0.93) {
    const pad = fs * padK, minD = fs * 1.55, pts = [];
    for (let i = 0; i < els.length; i++) {
      let p = null;
      for (let t = 0; t < 500 && !p; t++) {
        const c = [pad + Math.random() * Math.max(1, r.width - 2 * pad), pad + Math.random() * Math.max(1, r.height - 2 * pad)];
        if (pts.every((q) => Math.hypot(q[0] - c[0], q[1] - c[1]) >= minD)) p = c;
      }
      if (!p) break;
      pts.push(p);
    }
    if (pts.length === els.length) placed = pts;
  }
  if (!placed) return;
  const apply = (f) => els.forEach((el, i) => {
    el.style.left = (placed[i][0] / r.width) * 100 + '%';
    el.style.top = (placed[i][1] / r.height) * 100 + '%';
    el.style.fontSize = Math.round(f * (+el.dataset.k || 1)) + 'px';
  });
  // Nachmessen: berührt sich doch etwas (breite Buchstaben, Drehung), wird alles kleiner
  const clash = () => {
    const rs = els.map((e) => e.getBoundingClientRect());
    for (let i = 0; i < rs.length; i++) {
      const a = rs[i];
      if (a.left < r.left - 2 || a.right > r.right + 2 || a.top < r.top - 2 || a.bottom > r.bottom + 2) return true;
      for (let j = i + 1; j < rs.length; j++) {
        const b = rs[j];
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) return true;
      }
    }
    return false;
  };
  let f = fs / 0.93;
  apply(f);
  for (let k = 0; k < 25 && clash(); k++) { f *= 0.93; apply(f); }
}
let relayoutTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(relayoutTimer);
  relayoutTimer = setTimeout(() => document.querySelectorAll('[data-scatter]').forEach(scatterLayout), 150);
});

// ABC-Reise: Buchstaben (oder auf der Schulinsel Laut-Paare) auf dem Blatt finden.
// 🐣 der Reihe nach, 🐥 durcheinander, 🦅 durcheinander und nur gehört.
GAMES.sheet = { next() {
  const small = round.sheetCase === 'klein';
  sheetGame({
    game: 'sheet',
    items: (lv) => (round.practice ? ALPHABET.slice(0, 3) : ALPHABET),
    disp: (l) => (small ? l.toLowerCase() : l),
    play: (l, o) => playLetter(l, o),
    words: true,
    finish: 'Du hast das ganze ABC gefunden!',
  });
} };
GAMES.sheetpaar = { next() {
  sheetGame({
    game: 'sheetpaar',
    items: (lv) => (round.practice ? ['SCH', 'EI', 'AU'] : lv === 1 ? ['SCH', 'EI', 'AU', 'ST'] : SHEET_GRAPHEMES),
    disp: (g) => (S.settings.wordCase === 'gross' ? g : g.charAt(0) + g.slice(1).toLowerCase()),
    play: (g) => playGrapheme(g),
    words: false,
    finish: 'Wahnsinn!',
  });
} };
function sheetGame(cfg) {
  {
    const { disp } = cfg;
    const lv = level(cfg.game);
    const ordered = round.practice || lv === 1;
    const hidden = !round.practice && lv === 3; // Stufe 3: nur hören, nicht sehen
    const all = cfg.items(lv);
    let letters = ordered ? all.slice() : shuffle(all);
    round.total = letters.length;
    let idx = 0, errors = 0, busy = false;
    const T = () => letters[idx];

    gameShell(`
      <button class="target-card" id="target"><span id="tgt">${hidden ? '?' : disp(letters[0])}</span><span class="ear">🔊</span></button>
      ${S.settings.sheetShuffle && !round.practice ? '<button class="icon-btn shuffle-btn" id="shuffle" aria-label="Durcheinander">🔀</button>' : ''}
      <div class="paper" id="paper"></div>`);
    // Statt Punkten: die Reihenfolge als Fortschritt
    const strip = document.querySelector('.dots');
    strip.className = 'abc-strip';
    const drawStrip = () => { strip.innerHTML = letters.map((l) => `<span>${hidden ? '•' : disp(l)}</span>`).join(''); };
    drawStrip();
    const update = () => {
      strip.querySelectorAll('span').forEach((sp, i) => {
        sp.classList.toggle('done', i < idx); sp.classList.toggle('now', i === idx);
        if (hidden) sp.textContent = i < idx ? disp(letters[i]) : '•';
      });
      document.getElementById('tgt').textContent = hidden ? '?' : disp(T());
      task(hidden ? 'Hör gut zu: Was ist es? Finde es auf dem Blatt!' : `Finde das ${disp(T())} auf dem Blatt!`);
    };
    update();

    round.instr = async () => { await say('Finde das'); await cfg.play(T(), { queue: true, short: true }); };
    round.instr();
    document.getElementById('target').onclick = () => cfg.play(T());
    // 🔀: der Rest wird neu durchgemischt (jedes Antippen eine neue Reihenfolge)
    const sh = document.getElementById('shuffle');
    if (sh) sh.onclick = () => {
      if (busy || idx >= letters.length - 1) return;
      Sfx.pop();
      letters = [...letters.slice(0, idx), ...shuffle(letters.slice(idx))];
      drawStrip(); update(); round.instr();
    };

    const paper = document.getElementById('paper');
    round.hint = () => paper.querySelector(`.sheet-l[data-l="${T()}"]:not(.found)`);
    scatter(paper, shuffle(all), (l, style) => `<button class="sheet-l" data-l="${l}" style="${style}"><span>${disp(l)}</span></button>`);

    paper.querySelectorAll('.sheet-l').forEach((b) => (b.onclick = async () => {
      if (busy || b.classList.contains('found')) return;
      const l = b.dataset.l, inner = b.firstElementChild;
      if (l === T()) {
        busy = true;
        b.classList.add('found');
        Sfx.good();
        if (LETTERS[l]) stat(l, errors === 0);
        if (errors === 0) round.clean++;
        errors = 0;
        if (cfg.words && S.settings.wordCardMode !== 'aus' && !round.practice) await wordPrompt(l, disp);
        else { await cfg.play(l); await wait(300); }
        if (current !== 'game') return;
        idx++;
        if (idx >= letters.length && round.practice) return practiceDone();
        if (idx >= letters.length) {
          confetti(120);
          await say(`${cfg.finish.replace(/!$/, '')}${S.settings.childName.trim() ? ', ' + S.settings.childName.trim() : ''}! Wahnsinn!`.replace('Wahnsinn! Wahnsinn!', 'Wahnsinn!'));
          if (current === 'game') reward();
          return;
        }
        update();
        busy = false;
        round.instr();
      } else {
        errors++;
        Sfx.bad();
        inner.classList.remove('shake'); void inner.offsetWidth; inner.classList.add('shake');
        await cfg.play(l, { short: true });
        await say('Wir suchen das', { queue: true });
        await cfg.play(T(), { queue: true, short: true });
      }
    }));
  }
}

// Nach jedem gefundenen Buchstaben: Wort-Karte. Standard: Beispielwörter zeigen und
// sagen ("A wie Affe. Das fängt auch so an: Apfel, Ameise"). Mit Eltern: als Frage.
function wordPrompt(L, disp) {
  return new Promise((resolve) => {
    const d = LETTERS[L];
    const asQuestion = S.settings.wordCardMode === 'frage';
    const extra = (WORD_IDEAS[L] || []).slice();
    const examples = shuffle((ANLAUT_WORDS[L] || []).filter(([, w]) => w !== d.word && lauraHas(w + '.'))).slice(0, 3);
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `
      <div class="word-card">
        <div class="wc-top">
          <div class="wc-letter">${L} ${L.toLowerCase()}</div>
          <button class="wc-pic" id="wcMain">${d.emoji}<span>${esc(d.word)}</span></button>
        </div>
        ${asQuestion ? `<p class="wc-q">Welche Wörter kennst du noch mit ${disp(L)}?</p>`
          : examples.length ? `<p class="wc-q">Das fängt auch so an:</p>` : ''}
        <div class="wc-hints" id="hints">${asQuestion ? '' : examples.map(([e, w]) => `<button class="wc-pic small ex" data-w="${esc(w)}">${e}<span>${esc(w)}</span></button>`).join('')}</div>
        <div class="row">
          ${asQuestion && extra.length ? '<button class="big-btn light" id="tip">💡 Tipp</button>' : ''}
          <button class="big-btn green" id="wcNext">Weiter ▶</button>
        </div>
      </div>`;
    app.appendChild(ov);
    const open = () => document.body.contains(ov); // nach "Weiter" nichts mehr nachsprechen
    const talk = async () => {
      await playLetter(L, { short: true });
      if (!open()) return;
      await say(`wie ${d.word}!`, { queue: true });
      if (!open()) return;
      if (asQuestion) { await say('Welche Wörter kennst du noch, die so anfangen?', { queue: true }); return; }
      if (!examples.length || !lauraHas('Das fängt auch so an:')) return;
      await say('Das fängt auch so an:', { queue: true });
      for (const b of ov.querySelectorAll('.ex')) {
        if (!open()) return;
        b.classList.add('glow');
        await say(b.dataset.w + '.', { queue: true });
        await wait(200);
      }
    };
    talk();
    ov.querySelector('#wcMain').onclick = () => say(d.word);
    ov.querySelectorAll('.ex').forEach((b) => (b.onclick = () => { Sfx.pop(); say(b.dataset.w + '.'); }));
    const tip = ov.querySelector('#tip');
    if (tip) tip.onclick = () => {
      const [emoji, word] = extra.shift();
      const h = document.createElement('button');
      h.className = 'wc-pic small';
      h.innerHTML = `${emoji}<span>${esc(word)}</span>`;
      h.onclick = () => say(word);
      ov.querySelector('#hints').appendChild(h);
      Sfx.pop();
      say(word);
      if (!extra.length) tip.remove();
    };
    ov.querySelector('#wcNext').onclick = () => { Sfx.pop(); stopAudio(); ov.remove(); resolve(); };
  });
}

// 2) Nachmalen mit Finger oder Stift
GAMES.trace = {
  next() {
    const T = pickLetter('trace');
    // 🐣 nur Großbuchstaben; ab 🐥 auch kleine (die werden großzügiger bewertet)
    const tlv = round.practice ? 1 : level('trace');
    // Einstellung gilt; bei "gemischt" auf 🐣 nur Großbuchstaben
    const cm = caseFor('trace');
    const ch = cm === 'gross' ? T.toUpperCase() : cm === 'klein' ? T.toLowerCase() : tlv === 1 ? T.toUpperCase() : inCase(T, 'beide');
    gameShell(`
      <div class="trace-wrap" id="tw"><canvas id="cv"></canvas></div>
      <div class="row">
        <button class="big-btn light" id="clear">🧽 Nochmal</button>
      </div>`);
    task(`Fahr das ${ch} mit dem Finger nach!`);
    round.instr = async () => {
      await say('Fahr den Buchstaben nach:');
      await playLetter(ch, { queue: true, short: true });
    };
    round.instr();
    round.hint = () => document.querySelector('.start-dot');
    let clears = 0;
    const r0 = round;
    const build = () => {
      const tw = document.getElementById('tw');
      if (!tw || round !== r0 || tw.classList.contains('done')) return;
      // Leinwand neu anlegen (auch nach dem Drehen des Geräts), damit Finger und Linie übereinstimmen
      tw.innerHTML = '<canvas id="cv"></canvas>';
      const tracer = (STROKES[ch] ? setupStrokeTracer : setupTracer)(document.getElementById('cv'), ch, () => {
        tw.classList.add('done');
        stat(T, true);
        Sfx.good();
        confetti(30);
        say(praise());
        stepDone(clears === 0);
      }, () => Sfx.pop(), STROKES[ch] ? level('trace') : Math.max(1, level('trace') - 1));
      document.getElementById('clear').onclick = () => { clears++; tracer.clear(); };
      if (tracer.strokes) return; // Start- und Zielpunkte setzt der Strich-Modus selbst
      // Grüner Startpunkt: hier fängt man an
      const z = +(app.firstElementChild && app.firstElementChild.style.zoom) || 1;
      const dot = document.createElement('span');
      dot.className = 'start-dot';
      dot.style.left = tracer.start[0] / z + 'px'; dot.style.top = tracer.start[1] / z + 'px';
      tw.appendChild(dot);
      document.getElementById('cv').addEventListener('pointerdown', () => dot.remove(), { once: true });
    };
    build();
    round.relayout = build;
  },
};

// ---------- Nachmalen Strich für Strich ----------
// Jeder Strich hat einen grünen Startpunkt und ein Ziel 🎯. Er zählt nur, wenn das Kind
// am Start beginnt, ungefähr auf der Linie bleibt und bis zum Ziel kommt. Lässt es vorher
// los oder malt daneben, verschwindet dieser eine Strich wieder. Fertige Striche bleiben.
// iPad/Safari: Stift (Apple Pencil) und Finger auf der Zeichenfläche nicht von
// Safari-Gesten (Markieren, Lupe, Scrollen, Zoomen) abfangen lassen.
function guardCanvas(canvas) {
  const stop = (e) => { if (e.cancelable) e.preventDefault(); };
  ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'gesturechange', 'contextmenu', 'selectstart', 'dragstart']
    .forEach((ev) => canvas.addEventListener(ev, stop, { passive: false }));
}
function strokePoints(def) {
  return def.s.map((cmds) => {
    const pts = [];
    let cur = null;
    const add = (p) => { if (!cur || Math.hypot(p[0] - cur[0], p[1] - cur[1]) > 0.01) pts.push(p); cur = p; };
    for (const c of cmds) {
      if (c[0] === 'M') add([c[1], c[2]]);
      else if (c[0] === 'L') {
        const [x0, y0] = cur, n = Math.max(1, Math.ceil(Math.hypot(c[1] - x0, c[2] - y0) / 1.5));
        for (let i = 1; i <= n; i++) add([x0 + ((c[1] - x0) * i) / n, y0 + ((c[2] - y0) * i) / n]);
      } else if (c[0] === 'A') {
        const [, mx, my, rx, ry, a0, a1] = c, n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 3));
        for (let i = 0; i <= n; i++) { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; add([mx + rx * Math.cos(a), my + ry * Math.sin(a)]); }
      }
    }
    return pts;
  });
}
// Für ganze Bilder (Malen) kommt o dazu: { colors, state, hide, onFail }.
// state merkt sich fertige Striche (in Bild-Koordinaten), damit beim Drehen nichts verloren geht.
// hide = Linien nicht zeigen: jeder Strich wird einmal vorgemalt, danach bleiben nur Hilfspunkte.
function setupStrokeTracer(canvas, ch, onDone, onStroke, lv = 2, o = null) {
  const def = typeof ch === 'string' ? STROKES[ch] : ch;
  guardCanvas(canvas);
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const W = rect.width, H = rect.height;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.scale(dpr, dpr);
  // Buchstabe groß, aber vollständig sichtbar; Höhe 100 Einheiten
  const raw = strokePoints(def), allP = raw.flat();
  const minX = Math.min(...allP.map((p) => p[0])), maxX = Math.max(...allP.map((p) => p[0]));
  const minY = Math.min(...allP.map((p) => p[1])), maxY = Math.max(...allP.map((p) => p[1]));
  const sc = o ? Math.min((H * 0.84) / (maxY - minY), (W * 0.84) / (maxX - minX))
    : Math.min((H * 0.7) / Math.max(100, maxY - minY), maxX > minX ? (W * 0.78) / (maxX - minX) : Infinity);
  const unit = 100 * sc, ox = W / 2 - ((minX + maxX) / 2) * sc, oy = H / 2 - ((minY + maxY) / 2) * sc;
  const paths = raw.map((pts) => pts.map(([x, y]) => [ox + x * sc, oy + y * sc]));
  const cum = paths.map((P) => { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return c; });
  // Wie genau: Stufe 1 großzügig, Stufe 3 genau (aber nie enger als eine Fingerkuppe)
  const tol = o ? Math.max(20, (o.hide ? 0.13 : 0.1) * unit) : Math.max(22, [0.15, 0.11, 0.08][lv - 1] * unit);
  const startTol = Math.max(30, tol * 1.5);
  const lineW = o ? Math.max(12, unit * 0.06) : Math.max(18, unit * 0.16), penW = o ? Math.max(6, unit * 0.026) : Math.max(12, unit * 0.09);
  const toUnit = (p) => [(p[0] - ox) / sc, (p[1] - oy) / sc], toPx = (p) => [ox + p[0] * sc, oy + p[1] * sc];
  let fails = 0, demoTo = -1, demoTimer = null; // nur beim Vormalen (o.hide)

  let doneN = 0, ink = [], cur = null, idx = 0, finished = false, hue = rand(360);
  if (o) { doneN = o.state.ink.length; ink = o.state.ink.map((s) => ({ color: s.color, pts: s.u.map(toPx) })); }
  const wrap = canvas.parentElement;
  wrap.querySelectorAll('.start-dot, .end-dot').forEach((d) => d.remove());
  const sDot = document.createElement('span'); sDot.className = 'start-dot';
  const eDot = document.createElement('span'); eDot.className = 'end-dot'; eDot.textContent = '⭐';
  wrap.append(eDot, sDot);
  const place = (el, p) => { el.style.left = (p[0] / W) * 100 + '%'; el.style.top = (p[1] / H) * 100 + '%'; };
  function showDots() {
    if (doneN >= paths.length) { sDot.style.display = eDot.style.display = 'none'; return; }
    const P = paths[doneN];
    sDot.style.display = eDot.style.display = '';
    place(sDot, P[0]); place(eDot, P[P.length - 1]);
    const num = o && o.num && o.num[doneN]; // Ecken mit Zahlen verbinden
    sDot.textContent = num ? num[0] : ''; eDot.dataset.n = num ? num[1] : '';
    sDot.classList.toggle('num', !!num); eDot.classList.toggle('num', !!num);
    if (o && cum[doneN][P.length - 1] <= tol * 1.2) eDot.style.display = 'none'; // Pünktchen: nur antippen
  }
  const line = (P, w, color, dash) => {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = w; ctx.strokeStyle = color;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); ctx.restore();
  };
  function arrow(P) { // kleiner Pfeil am Anfang: in diese Richtung geht es
    const i = Math.min(P.length - 1, Math.max(3, Math.round(P.length * 0.25)));
    const a = P[i], b = P[Math.max(0, i - 3)], ang = Math.atan2(a[1] - b[1], a[0] - b[0]), r = lineW * 0.55;
    ctx.save(); ctx.fillStyle = '#8a6cf0'; ctx.beginPath();
    ctx.moveTo(a[0] + Math.cos(ang) * r, a[1] + Math.sin(ang) * r);
    ctx.lineTo(a[0] + Math.cos(ang + 2.5) * r, a[1] + Math.sin(ang + 2.5) * r);
    ctx.lineTo(a[0] + Math.cos(ang - 2.5) * r, a[1] + Math.sin(ang - 2.5) * r);
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function redraw() {
    ctx.clearRect(0, 0, W, H);
    const hidden = o && o.hide && fails < 2; // nach zwei Fehlversuchen hilft die Linie doch
    if (!o) {
      paths.forEach((P) => line(P, lineW, '#efe8ff'));
      paths.forEach((P) => line(P, 3, '#cbbcf0', [8, 9]));
    } else if (!o.hide) paths.slice(doneN).forEach((P) => line(P, 3, '#d9cff5', [6, 8]));
    if (doneN < paths.length && hidden) {
      const P = paths[doneN], L = cum[doneN][P.length - 1];
      if (demoTo > 0) line(P.slice(0, demoTo + 1), penW * 1.4, '#b9a3f5');
      else if (L > tol * 1.2) { // Hilfspunkte auf dem Weg
        const n = Math.max(2, Math.round(L / (unit * 0.22)));
        ctx.fillStyle = '#b9a3f5';
        for (let k = 1; k < n; k++) { const i = cum[doneN].findIndex((c) => c >= (L * k) / n); ctx.beginPath(); ctx.arc(P[i][0], P[i][1], Math.max(4, unit * 0.013), 0, 7); ctx.fill(); }
      }
    } else if (doneN < paths.length) { line(paths[doneN], lineW, '#ddd0ff'); line(paths[doneN], 3, '#9d86e0', [8, 9]); arrow(paths[doneN]); }
    if (o && o.num && !finished && o.num[doneN]) { // die übrigen Ecken schon mit ihrer Zahl zeigen
      const now = o.num[doneN], seen = new Set(now);
      ctx.save(); ctx.font = '800 17px ' + getComputedStyle(document.body).fontFamily; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      paths.forEach((P, i) => {
        if (i <= doneN || o.group[i] !== o.group[doneN] || seen.has(o.num[i][1])) return;
        seen.add(o.num[i][1]);
        const q = P[P.length - 1];
        ctx.beginPath(); ctx.arc(q[0], q[1], 14, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#9d86e0'; ctx.stroke();
        ctx.fillStyle = '#6a4fd0'; ctx.fillText(o.num[i][1], q[0], q[1] + 1);
      });
      ctx.restore();
    }
    ink.forEach((s, i) => { if (!(finished && o && o.skip && o.skip.includes(i))) line(s.pts, penW, s.color); });
    if (cur) line(cur.pts, penW, cur.color);
  }
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  function advance(q) { // true = noch auf dem Weg
    const P = paths[doneN], C = cum[doneN];
    // kleine Formen (Fenster, Äpfel): nur ein Stück vorausschauen, sonst gäbe es Abkürzungen
    const back = unit * 0.15, ahead = o ? Math.min(unit * 0.35, Math.max(tol, C[C.length - 1] * 0.3)) : unit * 0.35;
    let best = -1, bestD = Infinity;
    for (let j = idx; j >= 0 && C[idx] - C[j] <= back; j--) { const d = Math.hypot(P[j][0] - q[0], P[j][1] - q[1]); if (d < bestD) { bestD = d; best = j; } }
    for (let j = idx + 1; j < P.length && C[j] - C[idx] <= ahead; j++) { const d = Math.hypot(P[j][0] - q[0], P[j][1] - q[1]); if (d < bestD) { bestD = d; best = j; } }
    if (bestD > tol) return false;
    if (best > idx) idx = best;
    return true;
  }
  // Zwischenpunkte prüfen, damit schnelles Wischen keine Abkürzung erlaubt
  function follow(from, to) {
    const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 4);
    for (let i = 1; i <= n; i++) if (!advance([from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n])) return false;
    return true;
  }
  // Malen: Kreis und Viereck dürfen auch andersherum gemalt werden
  function otherWay(p) {
    const P = paths[doneN], E = P[P.length - 1];
    if (!o || Math.hypot(P[0][0] - E[0], P[0][1] - E[1]) > 1) return false;
    const turn = () => { P.reverse(); const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); cum[doneN] = c; };
    turn(); idx = 0;
    const all = [...cur.pts, p];
    if (all.every((q, i) => !i || follow(all[i - 1], q))) return true;
    turn();
    return false;
  }
  const atEnd = () => cum[doneN][cum[doneN].length - 1] - cum[doneN][idx] <= Math.max(tol * 0.6, unit * 0.06);
  function fail() {
    // nach einer Ecke nur ein Stück zu weit gefahren: kein Fehler, einfach neu ansetzen
    if (cur && cur.auto && cum[doneN][idx] < unit * 0.12) { cur = null; idx = 0; return redraw(); }
    cur = null; idx = 0;
    Sfx.tone([300, 240], 0.12, 'triangle', 0.08, 0.08); // leises "nochmal"
    fails++;
    redraw();
    if (o && o.hide && fails < 2) demo();
  }
  function strokeDone() {
    if (o && cur.pts.length > 1) cur.pts.push(paths[doneN][paths[doneN].length - 1]); // Lücke am Ende schließen
    ink.push(cur); if (o) o.state.ink.push({ color: cur.color, u: cur.pts.map(toUnit) });
    cur = null; idx = 0; doneN++; fails = 0;
    if (doneN >= paths.length) finished = true;
    if (onStroke) onStroke(doneN);
    redraw(); showDots();
    if (finished) onDone(); else demo();
  }
  // Strich vormalen: läuft einmal vom Start zum Stern, danach bleiben die Hilfspunkte
  function demo() {
    clearInterval(demoTimer); demoTo = -1;
    if (!o || !o.hide || finished || doneN >= paths.length) return;
    const P = paths[doneN], L = cum[doneN][P.length - 1];
    if (L <= tol * 1.2) return redraw();
    const t0 = Date.now(), dur = Math.min(1800, Math.max(500, (L / unit) * 900));
    demoTimer = setInterval(() => {
      if (!canvas.isConnected) return clearInterval(demoTimer);
      const k = (Date.now() - t0) / dur;
      if (k >= 1.35) { clearInterval(demoTimer); demoTo = -1; } else demoTo = Math.min(P.length - 1, Math.max(1, Math.round(k * (P.length - 1))));
      if (!cur) redraw();
    }, 33);
  }
  canvas.onpointerdown = (e) => {
    if (finished || cur) return;
    const p = pos(e), P = paths[doneN];
    if (Math.hypot(p[0] - P[0][0], p[1] - P[0][1]) > startTol) { // nicht am grünen Punkt angefangen
      sDot.classList.remove('nudge'); void sDot.offsetWidth; sDot.classList.add('nudge');
      return;
    }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
    hue = (hue + 47) % 360;
    clearInterval(demoTimer); demoTo = -1;
    cur = { color: o ? o.colors[doneN] : `hsl(${hue} 80% 55%)`, pts: [p], id: e.pointerId }; idx = 0;
    redraw();
  };
  canvas.onpointermove = (e) => {
    if (!cur || e.pointerId !== cur.id) return; // zweiter Finger oder Handballen zählt nicht
    const p = pos(e), last = cur.pts[cur.pts.length - 1];
    const dist = Math.hypot(p[0] - last[0], p[1] - last[1]);
    if (dist < 2) return;
    if (!follow(last, p) && !otherWay(p)) return fail();
    cur.pts.push(p);
    if (atEnd()) {
      const id = cur.id, g = o && o.group ? o.group[doneN] : -1;
      strokeDone();
      // Ohne Absetzen um die Ecke: der nächste Strich derselben Form läuft gleich weiter
      if (!finished && g >= 0 && o.group[doneN] === g) cur = { color: o.colors[doneN], pts: [paths[doneN][0]], id, auto: true };
      return;
    }
    line([last, p], penW, cur.color);
  };
  const up = (e) => { // vor dem Ziel losgelassen: Strich verschwindet (Pünktchen reicht Antippen)
    if (!cur || e.pointerId !== cur.id) return;
    const C = cum[doneN];
    if (C[C.length - 1] <= tol * 1.2) return strokeDone();
    fail();
  };
  canvas.onpointerup = up; canvas.onpointercancel = up;
  redraw(); showDots(); demo();
  return { strokes: true, geo: { W, H, ox, oy, sc, penW }, ink: () => ink, redraw,
    undo() { // letzten Strich wegwischen
      if (finished || cur || !ink.length) return;
      ink.pop(); if (o) o.state.ink.pop(); doneN--; idx = 0; fails = 0; redraw(); showDots(); demo();
    },
    clear() { if (!finished) { ink = []; cur = null; doneN = 0; idx = 0; redraw(); showDots(); } } };
}

// ---------- Malen: Bilder Strich für Strich ----------
// 🐣 Linien nachfahren, 🐥 vorgemalt + Hilfspunkte, 🦅 frei malen neben einer Vorlage.
// Beim Malen gibt es kein "falsch": Wer sein Bild fertig malt, bekommt den Stern.
const picStrokes = (p) => p.parts.flatMap((x) => x.s);
// 🐣 und 🐥: Eckige Formen Seite für Seite (Viereck = 4 Striche, Ecken mit Zahlen 1-2-3-4).
// a/b = Zahl am Anfang und am Ende der Seite.
// Seiten, die auf dem Bildschirm zu kurz wären, bleiben ein Strich.
function splitSides(list, pxPerUnit) {
  return list.flatMap((x, g) => {
    const p = x.c.map((c) => [c[1], c[2]]);
    const eckig = x.c.length > 2 && x.c.every((c) => c[0] !== 'A');
    if (!eckig || p.some((q, i) => i && Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) * pxPerUnit < 45)) return [{ ...x, g }];
    const zu = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 0.1;
    return p.slice(1).map((q, i) => ({ c: [['M', ...p[i]], ['L', ...q]], col: x.col, g, a: i + 1, b: zu && i === p.length - 2 ? 1 : i + 2 }));
  });
}
const svgPath = (pts) => pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('');
function picSVG(p) {
  const st = picStrokes(p), pts = strokePoints({ s: st.map((x) => x.c) }), all = pts.flat();
  const x0 = Math.min(...all.map((q) => q[0])) - 5, x1 = Math.max(...all.map((q) => q[0])) + 5;
  const y0 = Math.min(...all.map((q) => q[1])) - 5, y1 = Math.max(...all.map((q) => q[1])) + 5;
  return `<svg class="pic-svg" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${
    st.map((x, i) => `<path d="${svgPath(pts[i])}" stroke="${x.col}" fill="${x.f || 'none'}"/>`).join('')}</svg>`;
}
function drawPicker() {
  if (timeIsUp()) return pauseScreen();
  show('drawpick', `
    <div class="game">
      <div class="topbar">
        <button class="icon-btn" id="homeBtn" aria-label="Zurück">🏠</button>
        <h2 class="title">${LEVEL_ICONS[level('draw') - 1]} Bilder malen</h2>
        <button class="icon-btn" id="again" aria-label="Nochmal hören">🔊</button>
      </div>
      <div class="pic-pick">${PICS.map((p) => `<button class="pic-btn" data-id="${p.id}" aria-label="${p.name}">${picSVG(p)}</button>`).join('')}</div>
    </div>`);
  const ask = () => say(DRAW_TEXT.pick);
  ask();
  document.getElementById('again').onclick = ask;
  document.getElementById('homeBtn').onclick = () => goBack();
  document.querySelectorAll('.pic-btn').forEach((b) => (b.onclick = () => { Sfx.pop(); startRound('draw', { pic: b.dataset.id }); }));
}
GAMES.draw = {
  next() {
    const r = round;
    if (!r.practice && !r.pic) return drawPicker();
    // Übungsrunde: nur der Kreis der Sonne
    const pic = r.practice ? { ...PICS[0], parts: PICS[0].parts.slice(0, 1) } : PICS.find((p) => p.id === r.pic) || PICS[0];
    const lv = r.practice ? 1 : level('draw');
    if (lv === 3) return drawFree(r, pic);
    r.total = pic.parts.length;
    gameShell(`
      <div class="trace-wrap draw-wrap" id="tw"></div>
      <div class="row"><button class="big-btn light" id="undo" aria-label="Letzten Strich wegwischen">🧽</button></div>`);
    const whole = picStrokes(pic);
    const all = strokePoints({ s: whole.map((x) => x.c) }).flat(), span = (i) => Math.max(...all.map((p) => p[i])) - Math.min(...all.map((p) => p[i]));
    const sheet = document.getElementById('tw').getBoundingClientRect();
    const sides = splitSides(whole, Math.min((sheet.height * 0.84) / span(1), (sheet.width * 0.84) / span(0)));
    const strokes = sides;
    let formN = 0; // Strichzahl am Ende jedes Teils
    const ends = pic.parts.map((x) => { formN += x.s.length; return sides.filter((q) => q.g < formN).length; });
    const partOf = (n) => ends.findIndex((e) => n < e);
    const state = { ink: [] };
    let tracer = null, finished = false;
    const tell = (opts) => { const t = pic.parts[Math.max(0, partOf(state.ink.length))].say; task(t); return say(t, opts); };
    r.instr = () => tell();
    r.hint = () => document.querySelector('.start-dot');
    const marks = () => document.querySelectorAll('.dots span').forEach((d, i) => d.classList.toggle('done', i < r.step));
    const build = () => {
      const tw = document.getElementById('tw');
      if (!tw || round !== r || finished) return;
      tw.innerHTML = '<canvas id="cv"></canvas>';
      tracer = setupStrokeTracer(document.getElementById('cv'), { s: strokes.map((x) => x.c) }, () => {
        finished = true;
        colorIn(tw, tracer, strokes, whole);
        drawDone(r);
      }, (n) => {
        Sfx.pop();
        const p = partOf(n), before = r.step;
        r.step = p < 0 ? pic.parts.length : p;
        marks();
        if (p > before) tell();
      }, lv, { colors: strokes.map((x) => x.col), state, hide: lv === 2, group: strokes.map((x) => x.g), num: strokes.map((x) => (x.a ? [x.a, x.b] : null)), skip: strokes.flatMap((x, i) => (x.wave ? [i] : [])) });
    };
    document.getElementById('undo').onclick = () => {
      if (finished) return;
      tracer.undo();
      const p = partOf(state.ink.length);
      if (p !== r.step) { r.step = p; marks(); task(pic.parts[p].say); }
    };
    build();
    r.relayout = build;
    task(pic.parts[0].say);
    if (!r.practice) {
      (async () => {
        const alive = () => round === r && current === 'game' && !state.ink.length;
        await say(`Wir malen ${pic.wen}!`);
        if (lv === 2 && alive()) await say(DRAW_TEXT.watch, { queue: true });
        if (alive()) tell({ queue: true });
      })();
    }
  },
};
// Fertig: Farben erscheinen unter den Strichen des Kindes, das Männchen winkt
function colorIn(tw, tracer, strokes, whole) {
  const { W, H, ox, oy, sc, penW } = tracer.geo;
  const pts = strokePoints({ s: whole.map((x) => x.c) });
  const box = (cls, inner) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${inner}</svg>`; return d; };
  tw.prepend(box('draw-fill', `<g transform="translate(${ox} ${oy}) scale(${sc})">${whole.map((x, i) => (x.f ? `<path d="${svgPath(pts[i])}" fill="${x.f}"/>` : '')).join('')}</g>`));
  const ink = tracer.ink();
  const waving = strokes.map((x, i) => (x.wave ? `<path class="waving" style="transform-origin:${ox + x.wave[0] * sc}px ${oy + x.wave[1] * sc}px" d="${svgPath(ink[i].pts)}" stroke="${x.col}" stroke-width="${penW}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : '')).join('');
  if (waving) tw.append(box('draw-fill top', waving));
}
async function drawDone(r) {
  if (r.practice) return practiceDone();
  const tw = document.getElementById('tw');
  if (tw) tw.classList.add('done');
  r.clean = r.total; // kein "falsch" beim Malen
  Sfx.good(); confetti(50);
  const alive = () => round === r && current === 'game';
  await wait(300);
  if (!alive()) return;
  // Mindestens drei Sekunden zum Anschauen, auch wenn keine Stimme läuft
  await Promise.all([wait(3200), (async () => { await say(DRAW_TEXT.nice); if (alive() && Math.random() < 0.5) await say(DRAW_TEXT.paper, { queue: true }); })()]);
  if (alive()) reward();
}
// 🦅 Frei malen: leeres Blatt, kleine Vorlage daneben, grüner Haken wenn fertig
function drawFree(r, pic) {
  r.total = 1;
  r.howto = [['🖼️', DRAW_TEXT.free], ['✅', DRAW_TEXT.done]];
  gameShell(`
    <div class="free-row">
      <div class="free-model">${picSVG(pic)}</div>
      <div class="trace-wrap draw-wrap" id="tw"></div>
    </div>
    <div class="row">
      <button class="big-btn light" id="undo" aria-label="Letzten Strich wegwischen">🧽</button>
      <button class="big-btn green" id="ready" aria-label="Fertig" disabled>✔</button>
    </div>`);
  task(DRAW_TEXT.free);
  const ink = []; // Striche, Mitte = 0/0, Maß = kürzere Seite (bleibt beim Drehen erhalten)
  const colors = [...new Set(picStrokes(pic).map((x) => x.col))];
  const ready = document.getElementById('ready');
  let redraw = () => {}, finished = false;
  const length = () => ink.reduce((n, s) => n + s.pts.reduce((m, p, i) => (i ? m + Math.hypot(p[0] - s.pts[i - 1][0], p[1] - s.pts[i - 1][1]) : 0), 0), 0);
  const check = () => { ready.disabled = length() < 0.8; };
  const build = () => {
    const tw = document.getElementById('tw');
    if (!tw || round !== r) return;
    tw.innerHTML = '<canvas id="cv"></canvas>';
    redraw = setupFreeCanvas(document.getElementById('cv'), ink, colors, () => finished, check);
  };
  document.getElementById('undo').onclick = () => { if (!finished && ink.length) { Sfx.pop(); ink.pop(); redraw(); check(); } };
  ready.onclick = () => { if (finished || ready.disabled) return; finished = true; r.step = 1; drawDone(r); };
  build();
  r.relayout = build;
  r.instr = async () => { await say(DRAW_TEXT.free); if (round === r && current === 'game') await say(DRAW_TEXT.done, { queue: true }); };
  (async () => { await say(`Wir malen ${pic.wen}!`); if (round === r && current === 'game' && !ink.length) { await say(DRAW_TEXT.free, { queue: true }); if (round === r && current === 'game') await say(DRAW_TEXT.done, { queue: true }); } })();
}
function setupFreeCanvas(canvas, ink, colors, locked, onChange) {
  guardCanvas(canvas);
  const ctx = canvas.getContext('2d'), dpr = window.devicePixelRatio || 1, rect = canvas.getBoundingClientRect();
  const W = rect.width, H = rect.height, M = Math.min(W, H), penW = Math.max(6, M * 0.022);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); ctx.scale(dpr, dpr);
  let cur = null, id = null, penAt = 0;
  const px = (p) => [W / 2 + p[0] * M, H / 2 + p[1] * M];
  const pos = (e) => { const q = canvas.getBoundingClientRect(); return [(((e.clientX - q.left) / q.width) * W - W / 2) / M, (((e.clientY - q.top) / q.height) * H - H / 2) / M]; };
  const line = (s, from = 0) => {
    ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = penW; ctx.strokeStyle = s.color; ctx.beginPath();
    s.pts.slice(from).forEach((p, i) => { const q = px(p); if (i) ctx.lineTo(q[0], q[1]); else { ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + 0.1, q[1]); } }); ctx.stroke();
  };
  const redraw = () => { ctx.clearRect(0, 0, W, H); ink.forEach((s) => line(s)); };
  canvas.onpointerdown = (e) => {
    // Liegt die Hand beim Malen mit dem Stift auf dem Tablet, zählt sie nicht
    if (e.pointerType === 'pen') penAt = Date.now(); else if (e.pointerType === 'touch' && Date.now() - penAt < 2500) return;
    if (locked() || cur) return;
    id = e.pointerId;
    try { canvas.setPointerCapture(id); } catch (err) { /* egal */ }
    cur = { color: colors[ink.length % colors.length], pts: [pos(e)] };
    ink.push(cur); line(cur);
  };
  canvas.onpointermove = (e) => {
    if (!cur || e.pointerId !== id) return;
    if (e.pointerType === 'pen') penAt = Date.now();
    const p = pos(e), last = cur.pts[cur.pts.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) * M < 1.5) return;
    cur.pts.push(p); line(cur, cur.pts.length - 2);
  };
  canvas.onpointerup = canvas.onpointercancel = (e) => { if (cur && e.pointerId === id) { cur = null; onChange(); } };
  redraw();
  return redraw;
}

const LETTER_FONT = getComputedStyle(document.documentElement).getPropertyValue('--letter-font').trim() || 'sans-serif';

function setupTracer(canvas, ch, onDone, onStroke, lv = 2) {
  const [needCov, maxOut, needLen] = [[0.65, 0.45, 0.55], [0.75, 0.35, 0.7], [0.78, 0.3, 0.75]][lv - 1];
  guardCanvas(canvas);
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const W = rect.width, H = rect.height;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.scale(dpr, dpr);

  // Schriftgröße so wählen, dass der Buchstabe groß, aber vollständig sichtbar ist
  let fs = H * 0.78;
  ctx.font = `700 ${fs}px ${LETTER_FONT}`;
  let m = ctx.measureText(ch);
  const hBox = (m.actualBoundingBoxAscent || fs * 0.72) + (m.actualBoundingBoxDescent || 0);
  fs = Math.min(fs * (H * 0.78) / hBox, fs * (W * 0.8) / Math.max(m.width, 1));
  const font = `700 ${fs}px ${LETTER_FONT}`;
  ctx.font = font;
  m = ctx.measureText(ch);
  const asc = m.actualBoundingBoxAscent || fs * 0.72, desc = m.actualBoundingBoxDescent || 0;
  const tx = W / 2, ty = H / 2 + (asc - desc) / 2;

  function drawGuide(c, k = 1, fill = '#efe8ff', dash = true) {
    c.save(); c.scale(k, k);
    c.font = font; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillStyle = fill; c.fillText(ch, tx, ty);
    if (dash) {
      c.setLineDash([10, 10]); c.lineWidth = 3; c.strokeStyle = '#b9a6e6'; c.strokeText(ch, tx, ty);
    }
    c.restore();
  }

  // Masken in kleiner Auflösung für die Prüfung
  const k = 0.25, mw = Math.ceil(W * k), mh = Math.ceil(H * k);
  const mk = () => { const c = document.createElement('canvas'); c.width = mw; c.height = mh; return c.getContext('2d', { willReadFrequently: true }); };
  const gctx = mk(); drawGuide(gctx, k, '#000', false);
  const guide = gctx.getImageData(0, 0, mw, mh).data;
  const dctx = mk(); drawGuide(dctx, k, '#000', false);
  dctx.save(); dctx.scale(k, k); dctx.font = font; dctx.textAlign = 'center';
  dctx.lineWidth = fs * 0.14; dctx.lineJoin = 'round'; dctx.strokeStyle = '#000'; dctx.strokeText(ch, tx, ty); dctx.restore();
  const dil = dctx.getImageData(0, 0, mw, mh).data;
  let guideTotal = 0, bx0 = mw, by0 = mh, bx1 = 0, by1 = 0;
  const inG = (x, y) => x >= 0 && y >= 0 && x < mw && y < mh && guide[(y * mw + x) * 4 + 3] > 128;
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) if (inG(x, y)) {
    guideTotal++; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
  }
  // Startpunkt nach Druckschrift: Zielpunkt aus START_POINTS, dann die nächste Stelle,
  // die gut im Buchstaben liegt (nicht direkt am Rand)
  const sp = START_POINTS[ch] || [0.1, 0];
  const tx0 = bx0 + sp[0] * (bx1 - bx0), ty0 = by0 + sp[1] * (by1 - by0);
  let best = null, bestD = Infinity;
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
    if (!inG(x, y) || !inG(x - 2, y) || !inG(x + 2, y) || !inG(x, y - 2) || !inG(x, y + 2)) continue;
    const dd = (x - tx0) ** 2 + (y - ty0) ** 2;
    if (dd < bestD) { bestD = dd; best = [x, y]; }
  }
  const start = best ? [(best[0] + 0.5) / k, (best[1] + 0.5) / k] : [W / 2, H / 2];

  let strokes = [], cur = null, finished = false, hue = rand(360);
  const penW = Math.max(14, fs * 0.09);

  function redraw() {
    ctx.clearRect(0, 0, W, H);
    drawGuide(ctx);
    strokes.forEach(drawStroke);
  }
  function drawStroke(s) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = penW; ctx.strokeStyle = s.color;
    ctx.beginPath();
    s.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    if (s.pts.length === 1) ctx.lineTo(s.pts[0][0] + 0.1, s.pts[0][1]);
    ctx.stroke();
  }
  function paintStrokes(c, width, list = strokes) {
    c.clearRect(0, 0, mw, mh);
    c.save(); c.scale(k, k); c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = width; c.strokeStyle = '#000';
    list.forEach((s) => { c.beginPath(); s.pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); });
    c.restore();
    return c.getImageData(0, 0, mw, mh).data;
  }
  const cctx = mk(), octx = mk();
  // Länge eines Strichs in Pixeln
  const strokeLen = (st) => st.pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - st.pts[i - 1][0], p[1] - st.pts[i - 1][1]) : 0), 0);
  // Ungefähre Länge der Mittellinie des Buchstabens (Fläche geteilt durch Strichdicke)
  const skeleton = guideTotal / (k * k) / (fs * 0.13);
  function check() {
    // Nur echte Striche zählen, bloßes Antippen nicht
    const real = strokes.filter((st) => strokeLen(st) >= fs * 0.15);
    const total = real.reduce((sum, st) => sum + strokeLen(st), 0);
    if (!real.length || total < needLen * skeleton) return false;
    const cov = paintStrokes(cctx, fs * 0.18, real);
    let hit = 0;
    for (let i = 3; i < cov.length; i += 4) if (guide[i] > 128 && cov[i] > 128) hit++;
    const thin = paintStrokes(octx, penW);
    let drawn = 0, out = 0;
    for (let i = 3; i < thin.length; i += 4) if (thin[i] > 128) { drawn++; if (dil[i] <= 128) out++; }
    const coverage = hit / Math.max(guideTotal, 1), outside = out / Math.max(drawn, 1);
    return coverage >= needCov && outside <= maxOut;
  }

  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.onpointerdown = (e) => {
    if (finished) return;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
    hue = (hue + 40) % 360;
    cur = { color: `hsl(${hue} 80% 55%)`, pts: [pos(e)] };
    strokes.push(cur);
    drawStroke(cur);
  };
  canvas.onpointermove = (e) => {
    if (!cur) return;
    const p = pos(e), last = cur.pts[cur.pts.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 2) return;
    ctx.lineCap = 'round'; ctx.lineWidth = penW; ctx.strokeStyle = cur.color;
    ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
    cur.pts.push(p);
  };
  const end = () => {
    if (!cur) return;
    cur = null;
    if (onStroke) onStroke();
    if (!finished && check()) { finished = true; onDone(); }
  };
  canvas.onpointerup = end; canvas.onpointercancel = end;

  redraw();
  return { start, clear() { if (!finished) { strokes = []; redraw(); } } };
}

// 3) Anlaute: Womit fängt das Wort an?
GAMES.anlaut = {
  next() {
    const T = pickLetter('anlaut');
    const pool = (ANLAUT_WORDS[T] || []).map(([emoji, word]) => ({ emoji, word }))
      .filter((w) => lauraHas(`${w.word}. Womit fängt das Wort an?`, `wie ${w.word}`, `Hör nochmal genau: ${w.word}`));
    const d = pool.length ? fresh('anlautWord' + T, pool, (w) => w.word, Math.ceil(pool.length / 2)) : LETTERS[T];
    const lv = level('anlaut');
    const conf = (CONFUSABLE[T] || []).filter((l) => letterPool().includes(l));
    const all = shuffle(letterPool().filter((l) => l !== T));
    const others = (lv === 3
      ? [...new Set([...shuffle(conf), ...shuffle(activeLetters()), ...all])]
      : [...new Set([...shuffle(activeLetters()), ...all])].filter((l) => !conf.includes(l))
    ).filter((l) => l !== T).slice(0, lv);
    const opts = shuffle([T, ...others]);
    const mode = caseFor('anlaut');
    const showCase = (l) => (mode === 'klein' ? l.toLowerCase() : mode === 'beide' ? `${l}${l.toLowerCase()}` : l);
    gameShell(`
      <button class="pic-card" id="pic">${d.emoji}<span class="ear">🔊</span></button>
      <div class="choices">
        ${opts.map((l) => `<button class="choice" data-l="${l}" style="${mode === 'beide' ? 'font-size:clamp(48px,7vw,80px)' : ''}">${showCase(l)}</button>`).join('')}
      </div>`);
    task(`${d.word}: Womit fängt das Wort an? Tippe auf den Buchstaben.`);
    round.instr = () => say(`${d.word}. Womit fängt das Wort an?`);
    round.hint = () => document.querySelector(`.choice[data-l="${T}"]`);
    round.instr();
    document.getElementById('pic').onclick = () => say(d.word);
    let errors = 0, solved = false;
    document.querySelectorAll('.choice').forEach((b) => (b.onclick = async () => {
      if (solved) return;
      const l = b.dataset.l;
      if (l === T) {
        solved = true;
        b.classList.add('right');
        stat(T, errors === 0);
        Sfx.good(); confetti(25);
        await say(praise());
        await playLetter(T, { queue: true, short: true });
        await say(`wie ${d.word}`, { queue: true });
        stepDone(errors === 0);
      } else {
        errors++;
        Sfx.bad();
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        await playLetter(l, { short: true });
        await say(`Hör nochmal genau: ${d.word}`, { queue: true });
      }
    }));
  },
};

// 4) Wörter lesen – Silben in Blau/Rot, dann das passende Bild antippen
function parseWords(all = false) {
  const list = S.settings.words.split('\n').map((line) => {
    const m = line.trim().match(/^(\S+)\s+(.+)$/);
    if (!m) return null;
    const syl = m[1].split('-').filter(Boolean);
    return syl.length ? { syl, word: syl.join(''), emoji: m[2].trim() } : null;
  }).filter(Boolean);
  if (all) return list;
  const spoken = (w) => w.word.charAt(0) + w.word.slice(1).toLowerCase();
  const ok = list.filter((w) => lauraHas(spoken(w) + '!', `Das ist: ${spoken(w)}.`, ...w.syl.map((x) => x.toLowerCase())));
  return ok.length >= 8 ? ok : list;
}
function wordCase(w, i) {
  if (S.settings.wordCase === 'gross') return w.toUpperCase();
  const low = w.toLowerCase();
  return i === 0 ? low.charAt(0).toUpperCase() + low.slice(1) : low;
}
// Welche Wörter schon dran sind: Wörter mit mehreren Buchstaben für einen Laut (SCH, EI, AU ...),
// ST/SP und Umlauten sind für den Anfang zu schwer. Eigene Wörter der Eltern sind immer dabei.
const HARD_WORD = /SCH|CH|CK|EI|AI|AU|ÄU|EU|IE|QU|PF|PH|NG|ST|SP|[ÄÖÜXY]/;
let ownWord = null;
function readable(words, lv) {
  if (!ownWord) { const std = new Set(DEFAULT_WORDS.map((l) => l.split(' ')[0])); ownWord = (w) => !std.has(w.syl.join('-')); }
  if (lv === 3 && S.settings.hardWords === 'spaeter') return words;
  const easy = words.filter((w) => ownWord(w) || !HARD_WORD.test(w.word.toUpperCase()));
  const short = easy.filter((w) => ownWord(w) || w.word.length <= 4);
  if (lv === 1 && short.length >= 5) return short;
  return easy.length >= 5 ? easy : words;
}
GAMES.read = {
  next() {
    const words = parseWords();
    if (words.length < 3) { say('Es fehlen noch Wörter. Frag Mama oder Papa.'); return home(); }
    const lv = level('read');
    const usable = readable(words, lv);
    const W = fresh('read' + lv, usable, (w) => w.word, Math.ceil(usable.length * 0.6));
    const others = shuffle(words.filter((w) => w.emoji !== W.emoji)).slice(0, lv);
    const opts = shuffle([W, ...others]);
    const spoken = (w) => w.word.charAt(0) + w.word.slice(1).toLowerCase();
    gameShell(`
      <div class="word">${W.syl.map((s, i) => `<button class="syl s${i % 2}" data-s="${esc(s)}">${esc(wordCase(s, i))}</button>`).join('')}</div>
      <button class="hint" id="help" style="visibility:${lv === 1 ? 'visible' : 'hidden'}">🔊 Hilfe: vorlesen</button>
      <div class="choices">
        ${opts.map((w, i) => `<button class="choice pic" data-i="${i}">${w.emoji}</button>`).join('')}
      </div>`);
    task('Lies das Wort. Welches Bild passt?');
    round.instr = () => say('Lies das Wort. Welches Bild passt?');
    round.hint = () => document.querySelectorAll('.choice')[opts.indexOf(W)];
    round.instr();
    document.querySelectorAll('.syl').forEach((b) => (b.onclick = () => say(b.dataset.s.toLowerCase(), { rate: S.settings.rate * 0.85 })));
    const help = document.getElementById('help');
    help.onclick = async () => {
      for (const s of W.syl) { await say(s.toLowerCase(), { queue: true, rate: S.settings.rate * 0.8 }); await wait(250); }
      await say(spoken(W), { queue: true });
    };
    let errors = 0, solved = false;
    document.querySelectorAll('.choice').forEach((b) => (b.onclick = async () => {
      if (solved) return;
      const w = opts[+b.dataset.i];
      if (w === W) {
        solved = true;
        b.classList.add('right');
        Sfx.good(); confetti(30);
        await say(`${praise()} ${spoken(W)}!`);
        stepDone(errors === 0);
      } else {
        errors++;
        Sfx.bad();
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        await say(`Das ist: ${spoken(w)}. Lies nochmal.`);
        help.style.visibility = 'visible';
      }
    }));
  },
};

// ---------------------------------------------------------------------
// Dino-Tal: Mathe – Zählen, Mengen vergleichen, Mengen bilden
// ---------------------------------------------------------------------
const randInt = (a, b) => a + rand(b - a + 1);
// "ein Ei" / "drei Eier"
const menge = (n, thing) => (n === 1 ? `ein ${thing[2]}` : `${NUM[n]} ${thing[1]}`);
// Akkusativ ("Er möchte einen Apfel"); alle Einzahl-Wörter außer Ei sind männlich
const mengeAkk = (n, thing) => (n === 1 && thing[2] !== 'Ei' ? `einen ${thing[2]}` : menge(n, thing));
const jeden = (thing) => (thing[2] === 'Ei' ? 'jedes' : 'jeden');
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

const dotsHTML = (n) => `<span class="ndots">${'<i></i>'.repeat(n)}</span>`;
// Richtige Zahl plus Nachbarzahlen, der Größe nach sortiert (wie am Zahlenstrahl)
function numChoices(T, k, lo, hi) {
  const set = new Set([T]);
  for (const x of shuffle([T - 1, T + 1, T - 2, T + 2].filter((x) => x >= lo && x <= hi))) if (set.size < k) set.add(x);
  while (set.size < k) set.add(randInt(lo, hi));
  return [...set].sort((a, b) => a - b);
}

// 5) Wie viele? – Dinge antippen und mitzählen, dann die Zahl wählen
GAMES.count = { next() { countGame('count', (lv) => ({ lo: lv === 3 ? 3 : 1, hi: lv === 1 ? 5 : 10, line: lv === 1, distract: lv === 3, k: lv === 3 ? 4 : 3, dots: lv === 1 })); } };
// Schulinsel: Zählen bis 20 (🐣 11–15, 🐥 11–20, 🦅 11–20 mit anderen Dingen dazwischen)
GAMES.count20 = { next() { countGame('count20', (lv) => ({ lo: 11, hi: lv === 1 ? 15 : 20, line: false, distract: lv === 3, k: 4, dots: false })); } };
function countGame(game, conf) {
  {
    const lv = level(game);
    const cf = conf(lv);
    const max = cf.hi;
    const T = fresh(game + lv, range(cf.lo, max), undefined, 3);
    const thing = fresh('thing', COUNT_THINGS, (t) => t[0], 4);
    let items = Array(T).fill(thing[0]);
    if (cf.distract) items = items.concat(Array(randInt(2, 4)).fill(pick(COUNT_THINGS.filter((t) => t !== thing))[0]));
    items = shuffle(items);
    const opts = numChoices(T, cf.k, 1, max);
    gameShell(`
      <div class="count-field ${cf.line ? 'line' : ''}" id="field" ${cf.line ? 'data-fit="--linefs|120|34"' : ''}></div>
      <div class="choices nums">${opts.map((n) => `<button class="choice num" data-n="${n}">${n}${cf.dots ? dotsHTML(n) : ''}</button>`).join('')}</div>`);
    const field = document.getElementById('field');
    const render = (e, style) => `<button class="cnt" data-e="${e}" style="${style}">${e}</button>`;
    if (cf.line) field.innerHTML = items.map((e) => render(e, '')).join('');
    else scatter(field, items, render, 1.05);

    task(`Wie viele ${thing[1]}? Tippe jedes an und zähle mit. Dann tippe die Zahl.`);
    round.instr = () => say(cf.distract ? `Wie viele ${thing[1]} sind das? Nur die ${thing[1]} zählen!` : `Wie viele ${thing[1]} sind das?`);
    round.instr();

    let counted = 0, errors = 0, solved = false, busy = false;
    const cnts = [...field.querySelectorAll('.cnt')];
    // Zählhilfe nach Stufe: 🐣 Laura zählt mit, 🐥 nur abhaken, 🦅 nur anschauen
    const help = round.practice ? 1 : lv;
    round.hint = () => (help < 3 && cnts.find((b) => b.dataset.e === thing[0] && !b.classList.contains('ticked'))) || document.querySelector(`.choice.num[data-n="${T}"]`);
    cnts.forEach((b) => (b.onclick = () => {
      if (busy || solved || help === 3) return;
      if (b.dataset.e !== thing[0]) { Sfx.bad(); say(`Nur die ${thing[1]} zählen!`); return; }
      if (b.classList.contains('ticked')) return;
      counted++;
      b.classList.add('ticked');
      b.dataset.k = help === 1 ? counted : '✓';
      Sfx.pop();
      if (help === 1) say(cap(NUM[counted]));
    }));
    // Gemeinsam zählen (nach zwei Fehlern): jedes Ding leuchtet nacheinander auf
    const countAlong = async () => {
      busy = true;
      cnts.forEach((b) => { b.classList.remove('ticked'); delete b.dataset.k; });
      await say('Wir zählen zusammen.');
      let k = 0;
      for (const b of cnts.filter((x) => x.dataset.e === thing[0])) {
        if (current !== 'game') return;
        k++; b.classList.add('ticked'); b.dataset.k = k; Sfx.pop();
        await say(cap(NUM[k]), { queue: true });
        await wait(250);
      }
      counted = k;
      busy = false;
    };
    document.querySelectorAll('.choice.num').forEach((b) => (b.onclick = async () => {
      if (solved || busy) return;
      const n = +b.dataset.n;
      if (n === T) {
        solved = true;
        b.classList.add('right');
        Sfx.good(); confetti(25);
        await say(`${praise()} Es ${T === 1 ? 'ist' : 'sind'} ${NUM[T]}.`);
        stepDone(errors === 0);
      } else {
        errors++;
        Sfx.bad();
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        if (errors >= 2) await countAlong();
        else await say(`${cap(NUM[n])}? Zähl nochmal. Tipp ${jeden(thing)} ${thing[2]} an.`);
      }
    }));
  }
}

// 6) Wo sind mehr? – zwei Nester vergleichen
GAMES.more = {
  next() {
    const lv = level('more');
    const max = lv === 1 ? 5 : 10;
    let a, b;
    const pairs = [];
    for (let x = 1; x <= max; x++) for (let y = 1; y <= max; y++) if (Math.abs(x - y) >= (lv === 1 ? 2 : 1)) pairs.push([x, y]);
    [a, b] = fresh('more' + lv, pairs, (p) => Math.min(...p) * 100 + Math.max(...p), 6);
    const less = lv === 3 && Math.random() < 0.5;
    const word = less ? 'weniger' : 'mehr';
    const thing = fresh('thing', COUNT_THINGS, (t) => t[0], 4);
    const nums = [a, b];
    const right = (less ? a < b : a > b) ? 0 : 1;
    gameShell(`
      <div class="nests">${nums.map((n, i) => `
        <button class="nest" data-i="${i}">${Array(n).fill(`<span>${thing[0]}</span>`).join('')}</button>`).join('')}
      </div>`);
    task(`Wo sind ${word} ${thing[1]}? Tippe auf das Nest.`);
    round.instr = () => say(`Wo sind ${word} ${thing[1]}?`);
    round.hint = () => document.querySelectorAll('.nest')[right];
    round.instr();
    let errors = 0, solved = false;
    document.querySelectorAll('.nest').forEach((el) => (el.onclick = async () => {
      if (solved) return;
      const i = +el.dataset.i;
      const x = nums[i], y = nums[1 - i];
      if (i === right) {
        solved = true;
        el.classList.add('right');
        Sfx.good(); confetti(25);
        await say(`${praise()} ${cap(NUM[x])} ist ${word} als ${NUM[y]}.`);
        stepDone(errors === 0);
      } else {
        errors++;
        Sfx.bad();
        el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
        await say(`Hier ${x === 1 ? 'ist' : 'sind'} ${NUM[x]}. Und da ${y === 1 ? 'ist' : 'sind'} ${NUM[y]}. Wo sind ${word}?`);
      }
    }));
  },
};

// 7) Dino füttern – genau so viele Äpfel geben, wie der Dino möchte
GAMES.feed = {
  next() {
    const lv = level('feed');
    const leaf = COUNT_THINGS.find((t) => t[0] === '🍎'); // ein einzelnes Ding pro Bild
    let want, have = 0;
    if (lv === 1) want = fresh('feed1', range(1, 5), undefined, 2);
    else if (lv === 2) want = fresh('feed2', range(3, 10), undefined, 3);
    else { want = fresh('feed3', range(4, 10), undefined, 3); have = randInt(1, want - 2); }
    const pileN = lv === 1 ? 7 : 12;
    gameShell(`
      <div class="feed">
        <div class="feed-top">
          <div class="feed-dino" id="fdino">🦕</div>
          <button class="want-card" id="want"><span>${want}</span>${lv === 1 ? dotsHTML(want) : ''}</button>
        </div>
        <div class="plate" id="plate" data-fit="--platefs|60|24">${`<span class="leaf fixed">${leaf[0]}</span>`.repeat(have)}</div>
        <div class="pile" id="pile" data-fit="--leaffs|72|28">${`<button class="leaf">${leaf[0]}</button>`.repeat(pileN)}</div>
        <button class="big-btn green" id="ok">✓ Fertig</button>
      </div>`);
    task(have
      ? `Der Dino hat schon ${have}. Er möchte ${want}. Gib ihm den Rest, dann tippe auf Fertig.`
      : `Der Dino möchte ${want} ${want === 1 ? leaf[2] : leaf[1]}. Tippe sie an, dann auf Fertig.`);
    round.instr = () => say(have
      ? `Der Dino hat schon ${mengeAkk(have, leaf)}. Er möchte ${mengeAkk(want, leaf)}. Gib ihm den Rest!`
      : `Der Dino hat Hunger. Er möchte ${mengeAkk(want, leaf)}.`);
    round.instr();
    const plate = document.getElementById('plate'), pile = document.getElementById('pile');
    document.getElementById('want').onclick = () => say(`${cap(menge(want, leaf))}.`);
    const onPlate = () => plate.querySelectorAll('.leaf').length;
    round.hint = () => {
      const n = onPlate();
      if (n < want) return pile.querySelector('.leaf');
      if (n > want) return plate.querySelector('button.leaf');
      return document.getElementById('ok');
    };
    let errors = 0, solved = false;
    pile.addEventListener('click', (e) => {
      const b = e.target.closest('.leaf');
      if (!b || solved) return;
      plate.appendChild(b);
      fitBoxes(); // Teller bleibt gleich groß, die Äpfel darauf werden bei Bedarf kleiner
      Sfx.pop();
      if (level('feed') === 1 || round.practice) say(cap(NUM[onPlate()] || String(onPlate())));
    });
    plate.addEventListener('click', (e) => {
      const b = e.target.closest('button.leaf');
      if (!b || solved) return;
      pile.appendChild(b);
      Sfx.pop();
      if (level('feed') === 1 || round.practice) say(onPlate() ? cap(NUM[onPlate()]) : 'Null');
    });
    document.getElementById('ok').onclick = async () => {
      if (solved) return;
      const n = onPlate();
      if (n === want) {
        solved = true;
        plate.classList.add('eaten');
        document.getElementById('fdino').classList.add('happy');
        Sfx.good(); confetti(30);
        await say(`Mampf! Danke! Genau ${mengeAkk(want, leaf)}. ${praise()}`);
        stepDone(errors === 0);
      } else {
        errors++;
        Sfx.bad();
        plate.classList.remove('shake'); void plate.offsetWidth; plate.classList.add('shake');
        await say(`Das ${n === 1 ? 'ist' : 'sind'} ${n === 0 ? `keine ${leaf[1]}` : menge(n, leaf)}. Er möchte ${mengeAkk(want, leaf)}. ${n < want ? 'Gib ihm noch mehr.' : 'Das ist zu viel.'}`);
      }
    };
  },
};

// ---------------------------------------------------------------------
// Formen und Rechnen
// ---------------------------------------------------------------------
const SHAPE_COLORS = ['#e5484d', '#2f7de1', '#f5b301', '#3fb27f', '#8a6cf0', '#ff7a45'];
function shapeSVG(type, color, rot = 0) {
  const body = {
    kreis: '<circle cx="50" cy="50" r="42"/>',
    quadrat: '<rect x="12" y="12" width="76" height="76" rx="4"/>',
    dreieck: '<polygon points="50,8 94,88 6,88" stroke-linejoin="round"/>',
    rechteck: '<rect x="3" y="26" width="94" height="48" rx="4"/>',
    stern: '<polygon points="50,5 61,38 96,38 68,59 79,93 50,72 21,93 32,59 4,38 39,38"/>',
    herz: '<path d="M50 90 C 14 64, 2 40, 16 22 C 28 8, 46 12, 50 28 C 54 12, 72 8, 84 22 C 98 40, 86 64, 50 90 Z"/>',
    oval: '<ellipse cx="50" cy="50" rx="45" ry="29"/>',
  }[type];
  return `<svg viewBox="0 0 100 100" class="shape-svg" style="transform:rotate(${rot}deg)"><g fill="${color}" stroke="#0002" stroke-width="3">${body}</g></svg>`;
}

// 8) Formen finden – "Finde den Kreis!"
GAMES.shapes = {
  next() {
    const lv = level('shapes');
    const pool = lv === 1 ? ['kreis', 'quadrat', 'dreieck'] : lv === 2 ? ['kreis', 'quadrat', 'dreieck', 'rechteck', 'stern', 'herz'] : Object.keys(SHAPES);
    const T = fresh('shapes' + lv, pool, undefined, Math.ceil(pool.length / 2));
    const twin = { kreis: 'oval', oval: 'kreis', quadrat: 'rechteck', rechteck: 'quadrat' }[T];
    let others = shuffle(pool.filter((x) => x !== T));
    if (lv === 3 && twin) others = [twin, ...others.filter((x) => x !== twin)];
    const opts = shuffle([T, ...others.slice(0, lv === 1 ? 2 : 3)]);
    const cols = shuffle(SHAPE_COLORS);
    gameShell(`
      <div class="choices shapes">${opts.map((x, i) => {
        const rot = lv === 3 && x !== 'kreis' ? rand(4) * 15 - 20 : 0;
        return `<button class="choice shape-c" data-s="${x}">${shapeSVG(x, cols[i % cols.length], rot)}</button>`;
      }).join('')}</div>`);
    task(`Finde ${SHAPES[T].den}! Tippe darauf.`);
    round.instr = () => say(`Finde ${SHAPES[T].den}!`);
    round.instr();
    round.hint = () => document.querySelector(`.shape-c[data-s="${T}"]`);
    let errors = 0, solved = false;
    document.querySelectorAll('.shape-c').forEach((b) => (b.onclick = async () => {
      if (solved) return;
      const x = b.dataset.s;
      if (x === T) {
        solved = true;
        b.classList.add('right');
        Sfx.good(); confetti(25);
        await say(`${praise()} Das ist ${SHAPES[T].ein}.`);
        stepDone(errors === 0);
      } else {
        errors++;
        Sfx.bad();
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        await say(`Das ist ${SHAPES[x].ein}. Wir suchen ${SHAPES[T].den}.`);
      }
    }));
  },
};

// 9) Welche Form? – Ding aus dem Alltag, passende Form wählen
GAMES.shapeobj = {
  next() {
    const lv = level('shapeobj');
    // nur Dinge, die Laura schon sprechen kann (neue kommen dazu, sobald ihre Aufnahmen da sind)
    const objs = SHAPE_OBJECTS.filter(([, o, sh]) => lauraHas(`${cap(o)}. Welche Form hat ${o}?`, `${cap(o)} ist ${SHAPES[sh].ein}.`));
    const obj = fresh('shapeobj', objs.length >= 4 ? objs : SHAPE_OBJECTS, (o) => o[0], 6);
    const T = obj[2];
    const all = ['kreis', 'quadrat', 'dreieck', 'rechteck'];
    // Stufe 1/2: Quadrat und Rechteck nicht gleichzeitig (zu schwer)
    let others = shuffle(all.filter((x) => x !== T));
    if (lv < 3) others = others.filter((x) => !(['quadrat', 'rechteck'].includes(T) && ['quadrat', 'rechteck'].includes(x)));
    const opts = shuffle([T, ...others.slice(0, lv)]);
    const cols = shuffle(SHAPE_COLORS);
    gameShell(`
      <button class="pic-card" id="pic">${obj[0]}<span class="ear">🔊</span></button>
      <div class="choices shapes">${opts.map((x, i) => `<button class="choice shape-c" data-s="${x}">${shapeSVG(x, cols[i % cols.length], x === 'rechteck' ? 90 : 0)}</button>`).join('')}</div>`);
    task(`Welche Form hat ${obj[1]}? Tippe auf die Form.`);
    round.instr = () => say(`${cap(obj[1])}. Welche Form hat ${obj[1]}?`);
    round.instr();
    round.hint = () => document.querySelector(`.shape-c[data-s="${T}"]`);
    document.getElementById('pic').onclick = () => say(cap(obj[1]));
    let errors = 0, solved = false;
    document.querySelectorAll('.shape-c').forEach((b) => (b.onclick = async () => {
      if (solved) return;
      const x = b.dataset.s;
      if (x === T) {
        solved = true;
        b.classList.add('right');
        Sfx.good(); confetti(25);
        await say(`${praise()} ${cap(obj[1])} ist ${SHAPES[T].ein}.`);
        stepDone(errors === 0);
      } else {
        errors++;
        Sfx.bad();
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        await say(`Das ist ${SHAPES[x].ein}. Schau nochmal genau hin.`);
      }
    }));
  },
};

// 10) Rechnen – zwei Gruppen zusammenzählen (Stufe 3 auch: wegnehmen)
GAMES.plus = { next() { plusGame('plus', (lv) => {
  const max = lv === 1 ? 5 : 10, minus = lv === 3 && Math.random() < 0.5, pairs = [];
  if (minus) { for (let x = 3; x <= 10; x++) for (let y = 1; y < x; y++) pairs.push([x, y]); }
  else { for (let x = 1; x < max; x++) for (let y = 1; x + y <= max; y++) pairs.push([x, y]); }
  return { max, minus, pairs, k: lv === 3 ? 4 : 3, dots: lv === 1 };
}); } };
// Schulinsel: Rechnen bis 20 (🐣 ohne Zehnerübergang 12+5, 🐥 mit Zehnerübergang 8+5, 🦅 auch Minus bis 20)
GAMES.plus20 = { next() { plusGame('plus20', (lv) => {
  const minus = lv === 3 && Math.random() < 0.5, pairs = [];
  if (minus) { for (let x = 11; x <= 20; x++) for (let y = 1; y <= Math.min(9, x - 1); y++) pairs.push([x, y]); }
  else if (lv === 1) { for (let x = 10; x <= 18; x++) for (let y = 1; (x % 10) + y <= 9; y++) pairs.push([x, y]); }
  else { for (let x = 2; x <= 9; x++) for (let y = 2; y <= 9; y++) if (x + y > 10) pairs.push([x, y]); }
  return { max: 20, minus, pairs, k: 4, dots: false, ten: true };
}); } };
function plusGame(game, conf) {
  {
    const lv = level(game);
    const cf = conf(lv);
    const { max, minus, pairs } = cf;
    const [a, b] = fresh(game + lv + minus, pairs, (p) => p.join('-'), 8);
    const T = minus ? a - b : a + b;
    const thing = fresh('thingPlus', COUNT_THINGS.filter((t) => t[0] !== '🦕'), (t) => t[0], 3);
    const opts = numChoices(T, cf.k, minus ? 0 : 1, max);
    const item = (k, gone) => `<button class="cnt${gone ? ' gone' : ''}" data-g="${gone ? 1 : 0}"><span class="e">${thing[0]}</span></button>`;
    const groups = minus
      ? `<div class="grp wide${cf.ten ? ' ten' : ''}">${Array.from({ length: a }, (_, i) => item(i, i >= a - b)).join('')}</div>`
      : `<div class="grp${cf.ten ? ' ten' : ''}">${Array.from({ length: a }, (_, i) => item(i)).join('')}</div><div class="op">+</div><div class="grp${cf.ten ? ' ten' : ''}">${Array.from({ length: b }, (_, i) => item(i)).join('')}</div>`;
    gameShell(`
      <div class="sum-row" data-fit="--cntfs|96|28|.grp">${groups}</div>
      <div class="eq">${a} ${minus ? '−' : '+'} ${b} = ?</div>
      <div class="choices nums">${opts.map((n) => `<button class="choice num" data-n="${n}">${n}${cf.dots ? dotsHTML(n) : ''}</button>`).join('')}</div>`);
    task(minus
      ? `${a} ${thing[1]}, der Dino isst ${b}. Wie viele bleiben übrig?`
      : `Wie viele ${thing[1]} sind das zusammen? Zähle alle und tippe die Zahl.`);
    round.instr = () => say(minus
      ? `Da sind ${NUM[a]}. Der Dino isst ${NUM[b]} davon. Wie viele bleiben übrig?`
      : `${cap(NUM[a])} und ${NUM[b]}. Wie viele sind das zusammen?`);
    round.instr();

    const cnts = [...document.querySelectorAll('.sum-row .cnt')].filter((x) => x.dataset.g === '0');
    const help = round.practice ? 1 : lv; // 🐣 Laura zählt mit, 🐥 nur abhaken, 🦅 nur anschauen
    round.hint = () => (help < 3 && cnts.find((x) => !x.classList.contains('ticked'))) || document.querySelector(`.choice.num[data-n="${T}"]`);
    let counted = 0, errors = 0, solved = false, busy = false;
    document.querySelectorAll('.sum-row .cnt').forEach((x) => (x.onclick = () => {
      if (busy || solved) return;
      if (x.dataset.g === '1') { Sfx.bad(); say('Die hat der Dino schon gegessen!'); return; }
      if (help === 3 || x.classList.contains('ticked')) return;
      counted++;
      x.classList.add('ticked'); x.dataset.k = help === 1 ? counted : '✓';
      Sfx.pop();
      if (help === 1) say(cap(NUM[counted]));
    }));
    const countAlong = async () => {
      busy = true;
      cnts.forEach((x) => { x.classList.remove('ticked'); delete x.dataset.k; });
      await say('Wir zählen zusammen.');
      let k = 0;
      for (const x of cnts) {
        if (current !== 'game') return;
        k++; x.classList.add('ticked'); x.dataset.k = k; Sfx.pop();
        await say(cap(NUM[k]), { queue: true });
        await wait(250);
      }
      counted = k;
      busy = false;
    };
    document.querySelectorAll('.choice.num').forEach((btn) => (btn.onclick = async () => {
      if (solved || busy) return;
      const n = +btn.dataset.n;
      if (n === T) {
        solved = true;
        btn.classList.add('right');
        document.querySelector('.eq').textContent = `${a} ${minus ? '−' : '+'} ${b} = ${T}`;
        Sfx.good(); confetti(30);
        await say(minus
          ? `${praise()} ${cap(NUM[a])} weniger ${NUM[b]} sind ${NUM[T]}.`
          : `${praise()} ${cap(NUM[a])} und ${NUM[b]} sind ${NUM[T]}.`);
        stepDone(errors === 0);
      } else {
        errors++;
        Sfx.bad();
        btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake');
        if (errors >= 2) await countAlong();
        else await say(minus ? `${cap(NUM[n])}? Zähl nochmal, welche noch da sind.` : `${cap(NUM[n])}? Zähl nochmal alle zusammen.`);
      }
    }));
  }
}

// ---------------------------------------------------------------------
// Belohnung und Stickerbuch
// ---------------------------------------------------------------------
function allStickers() {
  const own = (S.customStickers || []).filter((c) => Img.url('img:sticker:' + c.id)).map((c) => ({
    key: 'custom:' + c.id, name: (c.name || '').trim() || 'Sticker',
    html: `<img class="stk-img" src="${Img.url('img:sticker:' + c.id)}" alt="">`,
  }));
  return [...own, ...STICKERS.map(([e, name]) => ({ key: e, name, html: e }))];
}
// ===================== Spiele der Schulinsel =====================

// Nachbarzahlen: "12 13 ? 15" – welche Zahl fehlt?
GAMES.nachbar = {
  next() {
    const lv = level('nachbar');
    const max = lv === 1 ? 10 : 20, len = 4;
    const start = fresh('nachbar' + lv, range(1, max - len + 1), undefined, 4);
    const seq = range(start, start + len - 1);
    const gap = fresh('nachbarGap' + lv, lv === 3 ? range(0, len - 1) : range(1, len - 1), undefined, 1);
    const T = seq[gap];
    const opts = numChoices(T, lv === 1 ? 3 : 4, 1, max);
    gameShell(`
      <div class="numline">${seq.map((n, i) => `<span class="nl${i === gap ? ' gap' : ''}">${i === gap ? '?' : n}</span>`).join('')}</div>
      <div class="choices nums">${opts.map((n) => `<button class="choice num" data-n="${n}">${n}</button>`).join('')}</div>`);
    task('Welche Zahl fehlt? Tippe die Zahl.');
    const readOut = () => seq.map((n, i) => (i === gap ? '…' : NUM[n])).join(', ');
    round.instr = async () => { await say('Welche Zahl fehlt?'); };
    round.instr();
    round.hint = () => document.querySelector(`.choice.num[data-n="${T}"]`);
    let errors = 0, solved = false;
    document.querySelectorAll('.choice.num').forEach((b) => (b.onclick = async () => {
      if (solved) return;
      const n = +b.dataset.n;
      if (n === T) {
        solved = true;
        b.classList.add('right');
        const g = document.querySelector('.nl.gap'); g.textContent = T; g.classList.add('right');
        Sfx.good(); confetti(25);
        await say(`${praise()} ${cap(seq.map((x) => NUM[x]).join(', '))}.`);
        stepDone(errors === 0);
      } else {
        errors++;
        Sfx.bad();
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        if (errors >= 2) { // gemeinsam aufsagen, die Lücke leuchtet
          const tiles = [...document.querySelectorAll('.nl')];
          for (let i = 0; i < tiles.length; i++) {
            if (current !== 'game') return;
            tiles[i].classList.add('on');
            await say(i === gap ? '…' : cap(NUM[seq[i]]), { queue: true });
            await wait(250);
            tiles[i].classList.remove('on');
          }
        } else await say('Zähl mal von vorne.');
      }
    }));
  },
};

// Wörter bauen: Bild + Wort hören, Buchstaben der Reihe nach antippen
GAMES.build = {
  next() {
    const lv = level('build');
    const ok = (w) => /^[A-ZÄÖÜ]+$/.test(w.word);
    const all = parseWords().filter(ok);
    const byLen = (lo, hi) => all.filter((w) => w.word.length >= lo && w.word.length <= hi);
    let pool = lv === 1 ? byLen(2, 3) : lv === 2 ? byLen(4, 4) : byLen(5, 7);
    if (pool.length < 4) pool = lv === 1 ? byLen(2, 4) : lv === 2 ? byLen(3, 5) : byLen(4, 8);
    if (!pool.length) pool = all;
    const W = fresh('build' + lv, pool, (w) => w.word, Math.ceil(pool.length * 0.6));
    const letters = [...W.word];
    const extra = lv === 3 ? shuffle(letterPool().filter((l) => !letters.includes(l))).slice(0, 2) : [];
    const tiles = shuffle([...letters, ...extra]);
    const spoken = W.word.charAt(0) + W.word.slice(1).toLowerCase();
    const show1 = (l, i) => (S.settings.wordCase === 'gross' ? l : i === 0 ? l : l.toLowerCase());
    gameShell(`
      <button class="pic-card small" id="pic">${W.emoji}<span class="ear">🔊</span></button>
      <div class="slots">${letters.map(() => '<span class="slot"></span>').join('')}</div>
      <div class="choices letters-pick">${tiles.map((l, i) => `<button class="choice ltile" data-l="${l}" data-i="${i}">${S.settings.wordCase === 'gross' ? l : l.toLowerCase()}</button>`).join('')}</div>`);
    task(`Bau das Wort: ${spoken}`);
    round.instr = () => say(`Bau das Wort: ${spoken}.`);
    round.instr();
    document.getElementById('pic').onclick = () => say(spoken);
    let pos = 0, errors = 0, done = false;
    round.hint = () => [...document.querySelectorAll('.ltile:not(.used)')].find((b) => b.dataset.l === letters[pos]);
    document.querySelectorAll('.ltile').forEach((b) => (b.onclick = async () => {
      if (done || b.classList.contains('used')) return;
      if (b.dataset.l === letters[pos]) {
        b.classList.add('used');
        const slot = document.querySelectorAll('.slot')[pos];
        slot.textContent = show1(letters[pos], pos); slot.classList.add('filled');
        pos++;
        Sfx.pop();
        playLetter(b.dataset.l, { short: true });
        if (pos === letters.length) {
          done = true;
          document.querySelector('.slots').classList.add('right');
          Sfx.good(); confetti(30);
          await wait(500);
          await say(`${praise()} ${spoken}!`);
          stepDone(errors === 0);
        }
      } else {
        errors++;
        Sfx.bad();
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        if (errors >= 2) { const h = round.hint(); if (h) { h.classList.remove('glow'); void h.offsetWidth; h.classList.add('glow'); } }
      }
    }));
  },
};

// Blitzblick: Dinge sind nur kurz zu sehen – wie viele waren es? (Mengen auf einen Blick erfassen)
const DICE = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[24, 24], [50, 50], [76, 76]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[24, 24], [76, 24], [50, 50], [24, 76], [76, 76]], 6: [[28, 20], [72, 20], [28, 50], [72, 50], [28, 80], [72, 80]] };
GAMES.blitz = {
  next() {
    const lv = round.practice ? 1 : level('blitz');
    const max = lv === 1 ? 3 : lv === 2 ? 5 : 6;
    const T = fresh('blitz' + lv, range(1, max), undefined, 2);
    const thing = fresh('thing', COUNT_THINGS, (t) => t[0], 4);
    const showMs = lv === 1 ? 2500 : lv === 2 ? 2000 : 1500;
    let pos = DICE[T];
    if (lv === 3) { // frei verstreut, ohne Würfelmuster
      pos = [];
      while (pos.length < T) {
        const c = [15 + Math.random() * 70, 15 + Math.random() * 70];
        if (pos.every((q) => Math.hypot(q[0] - c[0], q[1] - c[1]) > 24)) pos.push(c);
      }
    }
    const opts = numChoices(T, lv === 1 ? 3 : 4, 1, max);
    gameShell(`
      <div class="blitz-card hidden" id="bc">${pos.map(([x, y]) => `<span class="bz" style="left:${x}%;top:${y}%">${thing[0]}</span>`).join('')}<div class="bz-cover">👀</div></div>
      <div class="choices nums">${opts.map((n) => `<button class="choice num" data-n="${n}">${n}</button>`).join('')}</div>`);
    task('Schau genau hin! Wie viele waren es? Tippe die Zahl.');
    const card = document.getElementById('bc');
    let solved = false, errors = 0, timer = null, shown = 0;
    const flash = (ms = showMs) => new Promise((res) => {
      clearTimeout(timer); card.classList.remove('hidden'); shown++;
      timer = setTimeout(() => { if (!solved) card.classList.add('hidden'); res(); }, ms);
    });
    round.instr = async () => {
      await say('Schau genau hin!');
      if (solved || current !== 'game') return;
      await flash();
      if (!solved) await say('Wie viele waren es?', { queue: true });
    };
    round.instr();
    // Antippen der Karte zeigt die Dinge nochmal (dann zählt die Aufgabe nicht als "auf Anhieb")
    card.onclick = () => { if (!solved && card.classList.contains('hidden')) { round.helpedStep = round.step; Sfx.pop(); flash(); } };
    round.hint = () => document.querySelector(`.choice.num[data-n="${T}"]`);
    document.querySelectorAll('.choice.num').forEach((b) => (b.onclick = async () => {
      if (solved) return;
      const n = +b.dataset.n;
      if (n === T) {
        solved = true; clearTimeout(timer); card.classList.remove('hidden');
        b.classList.add('right');
        Sfx.good(); confetti(25);
        await say(`${praise()} Es ${T === 1 ? 'ist' : 'sind'} ${NUM[T]}.`);
        stepDone(errors === 0);
      } else {
        errors++;
        Sfx.bad();
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        if (errors >= 2) { solved = false; clearTimeout(timer); card.classList.remove('hidden'); await say('Wir zählen zusammen.');
          let k = 0;
          for (const e of card.querySelectorAll('.bz')) { if (current !== 'game') return; k++; e.classList.add('on'); e.dataset.k = k; await say(cap(NUM[k]), { queue: true }); await wait(200); }
        } else { await say('Schau nochmal.'); await flash(); }
      }
    }));
  },
};

// Laut-Paare: Womit fängt "Schaf" an? SCH, S, EI …
function playGrapheme(g) {
  return Rec.get('L:' + g).then((blob) => (blob ? playBlob(blob) : say(g.toLowerCase())));
}
GAMES.lautpaar = {
  next() {
    const lv = level('lautpaar');
    const gs = lv === 1 ? ['SCH', 'EI', 'AU'] : lv === 2 ? ['SCH', 'EI', 'AU', 'EU'] : Object.keys(GRAPHEME_WORDS);
    const usable = gs.filter((g) => GRAPHEME_WORDS[g].some(([, w]) => lauraHas(`${w}. Womit fängt das Wort an?`, `wie ${w}`)));
    const G = fresh('lautpaar' + lv, usable.length ? usable : gs, undefined, 1);
    const words = GRAPHEME_WORDS[G].filter(([, w]) => lauraHas(`${w}. Womit fängt das Wort an?`, `wie ${w}`));
    const [emoji, word] = fresh('lpWord' + G, words.length ? words : GRAPHEME_WORDS[G], (x) => x[1], 2);
    const trap = GRAPHEME_TRAP[G];
    const others = shuffle(gs.filter((g) => g !== G));
    const opts = shuffle(lv === 1 ? [G, trap] : lv === 2 ? [G, trap, others[0]] : [G, trap, ...others.slice(0, 2)]);
    gameShell(`
      <button class="pic-card" id="pic">${emoji}<span class="ear">🔊</span></button>
      <div class="choices">${opts.map((g) => `<button class="choice graph" data-g="${g}">${S.settings.wordCase === 'gross' ? g : g.charAt(0) + g.slice(1).toLowerCase()}</button>`).join('')}</div>`);
    task(`${word}: Womit fängt das Wort an?`);
    round.instr = () => say(`${word}. Womit fängt das Wort an?`);
    round.instr();
    document.getElementById('pic').onclick = () => say(word);
    round.hint = () => document.querySelector(`.choice.graph[data-g="${G}"]`);
    let errors = 0, solved = false;
    document.querySelectorAll('.choice.graph').forEach((b) => (b.onclick = async () => {
      if (solved) return;
      if (b.dataset.g === G) {
        solved = true;
        b.classList.add('right');
        Sfx.good(); confetti(25);
        await say(praise());
        await playGrapheme(G);
        await say(`wie ${word}`, { queue: true });
        stepDone(errors === 0);
      } else {
        errors++;
        Sfx.bad();
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        await playGrapheme(b.dataset.g);
        await say(`Hör nochmal genau: ${word}`, { queue: true });
      }
    }));
  },
};

let sparkleWaiting = false; // Bildschirmzeit erst nach dem Glitzersticker beenden
function reward() {
  const all = allStickers();
  const missing = all.filter((s) => !S.stickers.includes(s.key));
  const ownMissing = missing.filter((s) => s.key.startsWith('custom:'));
  const st = ownMissing.length && Math.random() < 0.5 ? pick(ownMissing) : missing.length ? pick(missing) : pick(all);
  S.stickers.push(st.key);
  save();
  const game = round.game, opts = { sheetCase: round.sheetCase };
  const res = levelAfterRound(game, round.clean / Math.max(round.total, 1));
  const lvNow = level(game);
  const daily = round.daily != null, gotSparkle = dailyDone(round);
  sparkleWaiting = gotSparkle;
  show('reward', `
    <div class="reward">
      <div class="sticker">${st.html}</div>
      <h2>Ein neuer Sticker: ${esc(st.name)}!</h2>
      ${res.won ? (res.unlocked && !daily
        ? `<button class="lvl-next" id="nextLvl" aria-label="Nächste Stufe spielen"><span class="nx-top"><span class="lvl-won">${'⭐'.repeat(lvNow)}</span> Stufe geschafft!</span><span class="nx-go">▶ ${LEVEL_ICONS[lvNow]}</span></button>`
        : `<div class="lvl-up">${LEVEL_ICONS[lvNow - 1]} <span class="lvl-won">${'⭐'.repeat(lvNow)}</span> Stufe geschafft!</div>`) : ''}
      ${daily ? `<div class="row"><button class="big-btn green" id="goOn">${gotSparkle ? '✨ Weiter' : '▶ Weiter'}</button></div>` : ''}
      <div class="row"${daily ? ' hidden' : ''}>
        <button class="big-btn ${res.unlocked ? 'light' : 'green'}" id="more">${res.unlocked ? '↻ Weiter üben' : '▶ Weiter üben'}</button>
        <button class="big-btn light" id="book">⭐ Stickerbuch</button>
        <button class="big-btn light" id="homeBtn">🗺️</button>
      </div>
    </div>`);
  Sfx.win(); confetti(90);
  const n = S.settings.childName.trim();
  setTimeout(async () => {
    await say(`Super gemacht${n ? ', ' + n : ''}! Du bekommst einen Sticker: ${st.name}!`);
    if (current !== 'reward') return;
    if (res.won) say('Stufe geschafft!', { queue: true });
    if (res.unlocked && !daily) say('Die nächste Stufe ist offen!', { queue: true });
    if (res.easier) say('Probier mal die leichtere Stufe.', { queue: true });
  }, 700);
  if (daily) document.getElementById('goOn').onclick = () => { Sfx.pop(); sparkleWaiting = false; if (gotSparkle) sparkleScreen(); else todayScreen(); };
  // Nach einer neuen Stufe oder einem Tipp zur leichteren Stufe: zur Stufen-Auswahl
  document.getElementById('more').onclick = () => (res.unlocked || res.easier) && !(S.settings.levelFix || {})[game]
    ? levelPicker(game, () => startRound(game, opts)) : startRound(game, opts);
  document.getElementById('book').onclick = () => stickerBook();
  document.getElementById('homeBtn').onclick = () => home();
  // Knopf "Stufe geschafft": direkt in der neuen Stufe weiterspielen
  const nx = document.getElementById('nextLvl');
  if (nx) nx.onclick = () => { Sfx.pop(); levelState(game).lv = lvNow + 1; save(); startRound(game, opts); };
}

function stickerBook() {
  const counts = {};
  S.stickers.forEach((e) => (counts[e] = (counts[e] || 0) + 1));
  const all = allStickers();
  const have = all.filter((s) => counts[s.key]).length;
  // Gewonnene Glitzersticker zuerst, dazu nur ein paar freie Plätze: ihre anderen Sticker sollen nicht weit nach unten rutschen
  const gold = SPARKLES.filter(([e]) => S.sparkles.includes(e));
  const goldShown = [...gold, ...SPARKLES.filter((s) => !gold.includes(s))].slice(0, Math.max(6, Math.ceil((gold.length + 1) / 6) * 6));
  show('book', `
    <div class="game">
      <div class="topbar">
        <button class="icon-btn" id="homeBtn">🗺️</button>
        <h2 class="title">Mein Stickerbuch</h2>
        <span style="width:64px"></span>
      </div>
      <div class="book">
      <div class="gold-page"><h3>✨ Glitzersticker: ${SPARKLES.filter(([e]) => S.sparkles.includes(e)).length} von ${SPARKLES.length}</h3><div class="book-grid">
        ${goldShown.map((s) => { const n = S.sparkles.filter((e) => e === s[0]).length; return n
          ? `<button class="slot gold" data-n="${esc(s[1])}">${sparkleHTML(s)}${n > 1 ? `<span class="count">${n}</span>` : ''}</button>`
          : '<div class="slot empty gold-empty">?</div>'; }).join('')}
      </div></div>
      <h3>⭐ Sticker: ${have} von ${all.length}</h3><div class="book-grid">
        ${all.map((s) => counts[s.key]
          ? `<button class="slot have" data-n="${esc(s.name)}">${s.html}${counts[s.key] > 1 ? `<span class="count">${counts[s.key]}</span>` : ''}</button>`
          : `<div class="slot empty">?</div>`).join('')}
      </div></div>
    </div>`);
  document.getElementById('homeBtn').onclick = () => home();
  document.querySelectorAll('.slot.have').forEach((b) => (b.onclick = () => {
    b.classList.remove('bounce'); void b.offsetWidth; b.classList.add('bounce');
    Sfx.pop(); say(b.dataset.n);
  }));
  document.querySelectorAll('.slot.gold').forEach((b) => (b.onclick = () => { Sfx.pop(); playSparkle(b.querySelector('.spk')); say(b.dataset.n + '!'); }));
  say(have || S.sparkles.length ? 'Dein Stickerbuch!' : 'Noch keine Sticker. Spiel eine Runde, dann bekommst du einen!');
}

// ---------------------------------------------------------------------
// Bildschirmzeit
// ---------------------------------------------------------------------
function timeIsUp() {
  const lim = +S.settings.timeLimit;
  if (!lim || S.unlockedDay === today()) return false;
  return S.time.day === today() && S.time.seconds >= lim * 60;
}
setInterval(() => {
  if (document.hidden || current === 'parent' || current === 'start' || current === 'pause') return;
  if (S.time.day !== today()) S.time = { day: today(), seconds: 0 };
  S.time.seconds += 5;
  save();
  if (timeIsUp() && (current === 'home' || current === 'book' || (current === 'reward' && !sparkleWaiting))) pauseScreen();
}, 5000);

function pauseScreen() {
  show('pause', `
    <div class="pause">
      <div class="topbar" style="width:100%;justify-content:flex-end">${parentButton()}</div>
      <div class="zz">${guideHTML()}💤</div>
      <h2>${esc(guideName())} ist müde.<br>Genug gelernt für heute!</h2>
    </div>`);
  bindParentButton();
  say(`${guideName()} ist müde. Genug gelernt für heute! Bis morgen!`);
}

// ---------------------------------------------------------------------
// Elternbereich (Knopf 3 Sekunden gedrückt halten)
// ---------------------------------------------------------------------
function imgRow(key, preview, nameKey, nameVal, label) {
  return `
    <div class="img-row">
      <span class="img-prev">${preview}</span>
      <div class="img-meta">
        <small>${esc(label)}</small>
        <input type="text" data-name="${nameKey}" value="${esc(nameVal)}" placeholder="Eigener Name (optional)">
      </div>
      <label class="small-btn file-btn">Bild wählen<input type="file" accept="image/*" data-key="${key}" hidden></label>
      ${Img.url(key) ? `<button class="small-btn danger img-del" data-key="${key}">✕</button>` : ''}
    </div>`;
}
// ---------- Vollbild ----------
// Android und Desktop: echtes Vollbild. iPad: geht im Browser teils, iPhone gar nicht
// (dort hilft "Zum Home-Bildschirm"). Als installierte App startet sie ohnehin im Vollbild.
const FS = {
  can() { const d = document.documentElement; return !!(d.requestFullscreen || d.webkitRequestFullscreen) && (document.fullscreenEnabled || document.webkitFullscreenEnabled); },
  on() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  enter() {
    const d = document.documentElement;
    try { const p = (d.requestFullscreen || d.webkitRequestFullscreen).call(d, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch (e) { /* nicht erlaubt */ }
  },
  exit() { try { const p = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (p && p.catch) p.catch(() => {}); } catch (e) { /* egal */ } },
  toggle() { FS.on() ? FS.exit() : FS.enter(); },
};
// iPad: Safari legt im Vollbild ein eigenes X oben links über die Seite (nicht abschaltbar).
// Darum dort kein automatisches Vollbild; besser als App auf den Home-Bildschirm legen.
const isIPad = () => /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
// Vollbild-Knopf: nur durch 3 Sekunden Gedrückthalten (wie der Eltern-Knopf), damit Kinder nicht umschalten
function fsButton() {
  if (!FS.can() || isStandalone()) return '';
  return `<button class="fs-btn" id="fsBtn" aria-label="Vollbild: 3 Sekunden halten"><span class="fs-ico">${FS.on() ? '🗗' : '⛶'}</span><svg viewBox="0 0 56 56"><circle cx="28" cy="28" r="25"/></svg></button>`;
}
function bindFsButton() {
  const b = document.getElementById('fsBtn');
  if (!b) return;
  let t = null, armed = false;
  const reset = () => { clearTimeout(t); armed = false; b.classList.remove('holding', 'armed'); };
  const start = (e) => { if (e.cancelable) e.preventDefault(); if (t && b.classList.contains('holding')) return; reset(); b.classList.add('holding'); t = setTimeout(() => { armed = true; b.classList.add('armed'); Sfx.pop(); }, 2500); };
  // Umschalten erst beim Loslassen: Safari (iPad) erlaubt Vollbild nur direkt beim
  // Loslassen des Fingers (touchend), Chrome/Android auch bei pointerup.
  const release = (e) => { const go = armed; reset(); if (go) { if (e && e.cancelable) e.preventDefault(); FS.toggle(); } };
  b.addEventListener('touchstart', start, { passive: false });
  b.addEventListener('touchend', release, { passive: false });
  b.addEventListener('touchcancel', reset);
  if ('ontouchstart' in window) return; // iPad/Android: Finger und Apple Pencil kommen als touch-Ereignisse
  b.onpointerdown = start; b.onpointerup = release; b.onpointerleave = reset; b.onpointercancel = reset;
}
['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) => document.addEventListener(ev, () => {
  const i = document.querySelector('#fsBtn .fs-ico');
  if (i) i.textContent = FS.on() ? '🗗' : '⛶';
  document.body.classList.toggle('fs-ipad', FS.on() && isIPad()); // Leiste unter Safaris X rücken
}));
// Eltern: prüfen, ob Stift oder Finger auf der Zeichenfläche ankommt
function penTest() {
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = `<div class="word-card" style="width:min(720px,100%)">
    <p class="wc-q">Hier mit Stift oder Finger malen:</p>
    <div class="trace-wrap" style="height:min(50vh,420px)"><canvas id="ptc"></canvas></div>
    <p class="note" id="ptinfo" style="font-family:monospace">noch nichts</p>
    <div class="row"><button class="big-btn green" id="ptok">Fertig</button></div></div>`;
  document.body.appendChild(ov);
  const c = ov.querySelector('#ptc'); guardCanvas(c);
  const r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  c.width = r.width * dpr; c.height = r.height * dpr;
  const ctx = c.getContext('2d'); ctx.scale(dpr, dpr); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.strokeStyle = '#8a6cf0';
  const n = { down: 0, move: 0, up: 0, cancel: 0, typ: '-' };
  let last = null;
  const info = () => (ov.querySelector('#ptinfo').textContent = `Art: ${n.typ} · runter: ${n.down} · bewegt: ${n.move} · hoch: ${n.up} · abgebrochen: ${n.cancel}`);
  const pos = (e) => { const q = c.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; };
  c.onpointerdown = (e) => { n.down++; n.typ = e.pointerType; last = pos(e); try { c.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } info(); };
  c.onpointermove = (e) => { if (!last) return; n.move++; const p = pos(e); ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(...p); ctx.stroke(); last = p; info(); };
  c.onpointerup = () => { n.up++; last = null; info(); };
  c.onpointercancel = () => { n.cancel++; last = null; info(); };
  ov.querySelector('#ptok').onclick = () => ov.remove();
}
// ---------- Stift (Apple Pencil) überall bedienbar ----------
// Safari löst bei einem Stift-Tipp manchmal keinen Klick aus (kleine Bewegung beim
// Tippen, oder langes Drücken wird als Markieren gedeutet). Dann holen wir den Klick nach.
(() => {
  let down = null, clicked = false;
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'pen') return;
    down = { x: e.clientX, y: e.clientY, t: Date.now(), el: e.target.closest('button, .island, [data-n], [data-l], [data-g]') };
    clicked = false;
  }, true);
  document.addEventListener('click', () => { clicked = true; }, true);
  document.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'pen' || !down || !down.el) return;
    const d = down; down = null;
    if (d.el.closest('canvas') || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 24 || Date.now() - d.t > 1200) return;
    setTimeout(() => { if (!clicked && document.body.contains(d.el) && !d.el.disabled) d.el.click(); }, 120);
  }, true);
  document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input, textarea')) e.preventDefault(); });
})();
function parentButton() {
  return `<button class="parent-btn" id="parentBtn" aria-label="Elternbereich: 3 Sekunden halten">⚙️<svg viewBox="0 0 56 56"><circle cx="28" cy="28" r="25"/></svg></button>`;
}
function bindParentButton() {
  const b = document.getElementById('parentBtn');
  let t = null;
  const cancel = () => { clearTimeout(t); b.classList.remove('holding'); };
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.classList.add('holding');
    t = setTimeout(() => { cancel(); parentArea(); }, 2500);
  };
  b.onpointerup = cancel; b.onpointerleave = cancel; b.onpointercancel = cancel;
  b.oncontextmenu = (e) => e.preventDefault();
}

async function parentArea(keepScroll = false) {
  const oldScroll = keepScroll && document.querySelector('.parent') ? document.querySelector('.parent').scrollTop : 0;
  setWorld(null);
  const st = S.settings;
  const seg = (key, options) => `<div class="seg" data-key="${key}">${options.map(([v, label]) =>
    `<button data-v="${v}" class="${String(st[key]) === String(v) ? 'on' : ''}">${label}</button>`).join('')}</div>`;
  const usedMin = S.time.day === today() ? Math.round(S.time.seconds / 60) : 0;
  const recKeys = new Set(await Rec.keys());
  const lauraAll = lauraTexts();
  const lauraHave = lauraAll.filter((t) => Laura.map && Laura.map[Laura.key(t)]).length;
  const lauraMissing = [...new Set([...lauraAll.filter((t) => !(Laura.map && Laura.map[Laura.key(t)])), ...Laura.missing])];
  const stats = Object.keys(LETTERS).map((l) => ({ l, ...(S.stats[l] || { c: 0, w: 0 }) }))
    .filter((s) => s.c + s.w > 0)
    .sort((a, b) => b.w / (b.c + b.w) - a.w / (a.c + a.w));

  show('parent', `
    <div class="parent">
      <h2>Elternbereich</h2>
      <p class="note">Alle Änderungen werden sofort gespeichert. Die Daten bleiben nur auf diesem Gerät.<br>App-Version: <b>${APP_V}</b></p>

      <h3>Kind</h3>
      <label>Name (wird zur Begrüßung und beim Loben gesagt)<br><input type="text" id="name" value="${esc(st.childName)}" placeholder="z. B. Mia"></label>

      <h3>Welten und eigene Bilder</h3>
      <p class="note">Hier kannst du eigene Bilder einsetzen, zum Beispiel ihre Lieblingsfiguren. Die Bilder bleiben <b>nur auf diesem Gerät</b> gespeichert und werden nirgends hochgeladen. Tipp: Bilder mit durchsichtigem Hintergrund (PNG) sehen am schönsten aus.</p>
      <div class="img-list">
        ${imgRow('img:guide', guideHTML(), 'guideName', st.guideName, 'Begleiter (Standard: Rexi)')}
        ${WORLDS.map((w) => imgRow('img:world:' + w.id, worldIcon(w), 'world:' + w.id, (st.worldNames || {})[w.id] || '', w.name + (w.games.length ? '' : ' (kommt bald)'))).join('')}
      </div>
      <h3>Eigene Sticker</h3>
      <p class="note">Eigene Sticker werden zu den normalen dazugemischt und kommen bevorzugt dran, solange sie noch fehlen. Der Name wird beim Antippen vorgelesen.</p>
      <div class="img-list">
        ${(S.customStickers || []).map((c) => `
          <div class="img-row">
            <span class="img-prev">${Img.url('img:sticker:' + c.id) ? `<img src="${Img.url('img:sticker:' + c.id)}" alt="">` : '?'}</span>
            <input type="text" class="stk-name" data-id="${c.id}" value="${esc(c.name || '')}" placeholder="Name, z. B. Elsa">
            <button class="small-btn danger stk-del" data-id="${c.id}">✕</button>
          </div>`).join('')}
      </div>
      <p><label class="small-btn file-btn">+ Sticker hinzufügen<input type="file" accept="image/*" multiple id="addStickers" hidden></label></p>

      <h3>Welche Buchstaben werden geübt?</h3>
      <p class="note">Tipp: Anfangs lieber wenige Buchstaben (z. B. M, A, L, O, S, I, E) und neue nach und nach dazunehmen.</p>
      <div class="letter-toggles" id="letters">${Object.keys(LETTERS).map((l) =>
        `<button data-l="${l}" class="${st.activeLetters.includes(l) ? 'on' : ''}">${l}</button>`).join('')}</div>
      <p><button class="small-btn" id="allL">Alle</button> <button class="small-btn" id="startL">Nur Start-Buchstaben (M A L O S I E)</button></p>

      <h3>Groß- und Kleinbuchstaben</h3>
      ${seg('caseMode', [['gross', 'Nur GROSS'], ['beide', 'Groß und klein gemischt'], ['klein', 'Nur klein']])}
      <p class="note">Pro Spiel anders einstellen (sonst gilt die Einstellung darüber). Bei „gemischt“ kommen beim Nachmalen auf 🐣 nur große Buchstaben, bei der ABC-Reise wählt dein Kind selbst.</p>
      <div class="lvl-list">${Object.entries(CASE_GAMES).map(([g, name]) => {
        const cur = (st.caseByGame || {})[g] || 'allg';
        return `<div class="lvl-row"><div><b>${name}</b></div><div class="seg casegame" data-game="${g}">${[['allg', 'Wie oben'], ['gross', 'GROSS'], ['beide', 'Gemischt'], ['klein', 'klein']].map(([v, l]) =>
          `<button data-v="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
      }).join('')}</div>

      <h3>Wie werden Buchstaben vorgelesen?</h3>
      ${seg('sayMode', [['wort', 'Laut + Wort („mmm, wie Maus“)'], ['laut', 'Nur Laut („mmm“)'], ['name', 'Buchstabenname („emm“)']])}
      <p class="note">Für das Lesenlernen ist der <b>Laut</b> („mmm“) besser als der Name („emm“), weil man Laute zu Wörtern zusammenziehen kann. Die Computerstimme kann Laute wie B, D, K, T nicht sauber sprechen. Dafür gibt es unten die eigene Aufnahme.</p>
      <p><button class="small-btn" id="testVoice">🔊 Testen mit „M“</button></p>

      <h3>Stimme</h3>
      ${seg('voiceMode', [['laura', 'Laura (natürliche Stimme)'], ['geraet', 'Stimme des Geräts']])}
      <p class="note">Laura hat <b>${lauraHave} von ${lauraAll.length}</b> Sätzen fertig aufgenommen. Was fehlt, spricht so lange die Gerätestimme. Laute (Buchstaben nachgesprochen) kommen aus deinen eigenen Aufnahmen unten.</p>
      ${lauraMissing.length ? `<details class="laura-missing"><summary>Fehlt noch bei Laura (${lauraMissing.length})</summary>
        <p class="note">Diese Liste an Claude geben, dann werden nur diese Sätze nachgetragen.</p>
        <textarea readonly id="missingList">${esc(lauraMissing.join('\n'))}</textarea>
        <p><button class="small-btn" id="copyMissing">Liste kopieren</button> <button class="small-btn" id="clearMissing">Beim Spielen gefundene leeren</button></p>
      </details>` : ''}
      <label>Gerätestimme (springt ein, wo Laura noch fehlt)<br><select id="voice">${Speech.voices.length
        ? Speech.voices.map((v) => `<option value="${esc(v.voiceURI)}" ${Speech.voice && v.voiceURI === Speech.voice.voiceURI ? 'selected' : ''}>${esc(v.name)}</option>`).join('')
        : '<option>Standard-Stimme</option>'}</select></label>
      <label>Sprechtempo: <b id="rateV">${st.rate}</b><br><input type="range" id="rate" min="0.6" max="1.2" step="0.05" value="${st.rate}"></label>

      <h3>Eigene Stimme aufnehmen</h3>
      <p class="note">Sprich den <b>Laut</b> des Buchstabens, nicht den Namen: „mmm“, „aaa“, „b“ (kurz, ohne „e“). Die Aufnahme ersetzt dann die Computerstimme. Klappt nur, wenn die App über https oder localhost läuft.</p>
      <div class="rec-list">${[...Object.keys(LETTERS), ...SHEET_GRAPHEMES].map((l) => `
        <div class="rec-row" data-l="${l}">
          <b>${l} ${l.toLowerCase()}</b>
          <button class="small-btn rec">● Auf­nehmen</button>
          <button class="small-btn play">▶</button>
          <button class="small-btn del danger">✕</button>
          <span class="has">${recKeys.has('L:' + l) ? '✓' : ''}</span>
        </div>`).join('')}</div>

      <h3>Startseite</h3>
      <p>Anordnung der Welten: ${seg('mapLayout', [['frei', 'Frei verteilt'], ['mitte', 'Begleiter in der Mitte']])}</p>

      <h3>Schulinsel 🏫</h3>
      <p class="note">Hat dein Kind die Hälfte der Sterne gesammelt (gerade ⭐ ${starsCollected()} von ${starsNeeded()}), kommt ein Schiff zur Schulinsel. Dort öffnet sich jede Welt, sobald die passenden Vorschul-Welten bis 🦅 geschafft sind. ${schoolAudioReady() ? '' : '<b>Lauras Aufnahmen für die Schulinsel fehlen noch</b>, darum bleibt sie für dein Kind vorerst versteckt.'}</p>
      ${seg('schoolMode', [['auto', 'Kind erspielt sie'], ['zeigen', 'Schon jetzt zeigen (zum Testen)'], ['offen', 'Alles offen']])}
      <p>Umlaute Ä Ö Ü üben: ${seg('umlautMode', [['auto', 'Mit der Schulinsel'], ['an', 'Ab sofort'], ['aus', 'Nein']])}</p>
      <p class="note">Laute wie „sch“, „ei“, „au“ und „ä, ö, ü“ kannst du unten bei „Eigene Stimme aufnehmen“ selbst einsprechen.</p>
      <h3>Vollbild</h3>
      ${FS.can() ? `<p>Beim Start automatisch Vollbild: ${seg('fullscreen', [['true', 'An'], ['false', 'Aus']])}</p>
      <p class="note">Auf der Karte oben rechts schaltet ⛶ das Vollbild an und aus: <b>3 Sekunden gedrückt halten</b>, dann loslassen.${isIPad() ? ' <b>Auf dem iPad</b> zeigt Safari im Vollbild oben links ein X (die Leiste der App rückt dann darunter). Ganz ohne X: In Safari auf Teilen (□↑) → „Zum Home-Bildschirm“. Dann startet die Lernwelt wie eine eigene App, ohne Leisten.' : ''}</p>` : '<p class="note">Dieser Browser erlaubt kein Vollbild (z. B. iPhone). Tipp: Die App über „Zum Home-Bildschirm“ hinzufügen, dann startet sie ohne Browser-Leisten.</p>'}

      <h3>Schwierigkeit</h3>
      <p class="note">Jedes Spiel hat 3 Stufen: 🐣 leicht, 🐥 mittel, 🦅 schwer. Dein Kind wählt sie vor dem Spiel selbst. Eine Stufe ist geschafft (⭐), wenn eine Runde mit mindestens 4 von 5 auf Anhieb richtig gelingt; dann geht die nächste Stufe auf. Bei „Kind wählt“ entscheidet dein Kind, sonst ist die Stufe fest eingestellt und die Auswahl wird übersprungen.</p>
      <p>Alle Stufen von Anfang an offen: ${seg('unlockAll', [['false', 'Nein, nacheinander'], ['true', 'Ja, alle offen']])}</p>
      <div class="lvl-list">${Object.entries(GAME_INFO).map(([g, info]) => {
        const fix = (st.levelFix || {})[g] || 'auto';
        return `<div class="lvl-row"><div><b>${info.name}</b> <span class="lvl-stars">${wonStars(g)}</span><br><span class="note">${info.lv.map((t, i) => `${LEVEL_ICONS[i]} ${t}`).join(' · ')}</span></div>
          <div class="seg lvl" data-game="${g}">${[['auto', 'Kind wählt'], ['1', '🐣'], ['2', '🐥'], ['3', '🦅']].map(([v, l]) =>
            `<button data-v="${v}" class="${String(fix) === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
      }).join('')}</div>

      <p><button class="small-btn" id="resetHowto">Übungsrunden beim nächsten Spielen wieder zeigen</button></p>

      <h3>Spiele</h3>
      <p>Aufgaben pro Runde (danach gibt es einen Sticker): ${seg('roundLength', [[3, '3'], [5, '5'], [8, '8']])}</p>
      <p>ABC-Reise, nach jedem Buchstaben: ${seg('wordCardMode', [['beispiele', 'Beispielwörter zeigen'], ['frage', 'Fragen „Welche Wörter kennst du noch?“ (wenn ihr zusammen spielt)'], ['aus', 'Keine Wort-Karte']])}</p>
      <p>ABC-Reise: 🔀-Knopf zum Durchmischen der Reihenfolge zeigen ${seg('sheetShuffle', [['true', 'Ja'], ['false', 'Nein']])}</p>
      <p class="note">Die Antwort sagt sie laut zu dir, die App hört nicht zu. Mit „💡 Tipp“ zeigt die App Beispielwörter, mit „Weiter“ geht es zum nächsten Buchstaben.</p>

      <h3>Wörter zum Lesen</h3>
      <p class="note">Eine Zeile pro Wort: Silben mit Bindestrich trennen, dann Leerzeichen und ein Bild (Emoji). Beispiel: <code>SO-FA 🛋️</code>. Gut sind Wörter, die man so schreibt, wie man sie spricht.</p>
      <p>Wörter mit SCH, EI, AU, ST …: ${seg('hardWords', [['aus', 'Noch nicht'], ['spaeter', 'Ab 🦅']])}</p>
      ${seg('wordCase', [['gross', 'GROSS (MAMA)'], ['normal', 'Normal (Mama)']])}
      <p><textarea id="words">${esc(st.words)}</textarea></p>
      <p><button class="small-btn" id="resetWords">Standard-Wörter wiederherstellen</button></p>

      <h3>Bildschirmzeit</h3>
      <p>Heute gespielt: <b>${usedMin} Min.</b></p>
      ${seg('timeLimit', [[0, 'Aus'], [10, '10 Min.'], [15, '15 Min.'], [20, '20 Min.'], [30, '30 Min.']])}
      <p><button class="small-btn" id="unlock">Heute weiterspielen erlauben</button> <button class="small-btn" id="resetTime">Heutige Zeit zurücksetzen</button></p>

      <h3>Lernstand</h3>
      ${stats.length ? `<p class="note">Oben stehen die Buchstaben mit den meisten Fehlern. Die kommen in den Spielen automatisch öfter dran.</p>
      <table class="stats"><tr><th>Buchstabe</th><th>✓ richtig</th><th>✗ mit Fehler</th></tr>
      ${stats.map((s) => `<tr class="${s.w / (s.c + s.w) >= 0.4 && s.w >= 2 ? 'weak' : ''}"><td><b>${s.l} ${s.l.toLowerCase()}</b></td><td>${s.c}</td><td>${s.w}</td></tr>`).join('')}</table>`
      : '<p class="note">Noch keine Daten.</p>'}
      <p>Sticker gesammelt: <b>${S.stickers.length}</b>, Glitzersticker: <b>${S.sparkles.length}</b>, heutige Aufgaben: <b>${dailyTasks().tasks.filter((t) => t.done).length} von 3</b></p>
      <p><button class="small-btn" id="penTest">✏️ Stift / Finger testen</button></p>
      <p><button class="small-btn danger" id="resetLevels">Stufen zurücksetzen (nur 🐣 offen, Sterne weg)</button></p>
      <p><button class="small-btn danger" id="resetStats">Lernstand löschen</button> <button class="small-btn danger" id="resetStickers">Sticker löschen</button></p>

      <div class="parent-actions"><button class="big-btn" id="done">Fertig</button></div>
    </div>`);

  const $ = (id) => document.getElementById(id);
  $('name').oninput = (e) => { st.childName = e.target.value; save(); };
  document.querySelectorAll('.seg[data-key]').forEach((g) => g.querySelectorAll('button').forEach((b) => (b.onclick = () => {
    const key = g.dataset.key; const v = b.dataset.v;
    const def = typeof DEFAULT_SETTINGS[key];
    st[key] = def === 'number' ? +v : def === 'boolean' ? v === 'true' : v;
    save();
    g.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  })));
  $('letters').querySelectorAll('button').forEach((b) => (b.onclick = () => {
    const l = b.dataset.l;
    st.activeLetters = st.activeLetters.includes(l) ? st.activeLetters.filter((x) => x !== l) : [...st.activeLetters, l];
    save();
    b.classList.toggle('on');
  }));
  const setLetters = (arr) => { st.activeLetters = arr; save(); $('letters').querySelectorAll('button').forEach((b) => b.classList.toggle('on', arr.includes(b.dataset.l))); };
  $('allL').onclick = () => setLetters(Object.keys(LETTERS).filter((l) => !UMLAUTS.includes(l)));
  $('startL').onclick = () => setLetters(['M', 'A', 'L', 'O', 'S', 'I', 'E']);
  $('testVoice').onclick = () => playLetter('M');
  if ($('copyMissing')) $('copyMissing').onclick = () => { const t = $('missingList'); t.select(); (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).catch(() => document.execCommand('copy')); };
  if ($('clearMissing')) $('clearMissing').onclick = () => { Laura.missing = []; try { localStorage.removeItem(MISSING_KEY); } catch (e) { /* egal */ } parentArea(); };
  $('voice').onchange = (e) => { st.voiceURI = e.target.value; Speech.voice = Speech.voices.find((v) => v.voiceURI === st.voiceURI) || Speech.voice; save(); say('Hallo, ich bin die neue Stimme.'); };
  $('rate').oninput = (e) => { st.rate = +e.target.value; $('rateV').textContent = st.rate; save(); };
  $('rate').onchange = () => say('So schnell spreche ich jetzt.');
  $('words').oninput = (e) => { st.words = e.target.value; save(); };
  $('resetWords').onclick = () => { st.words = DEFAULT_WORDS.join('\n'); $('words').value = st.words; save(); };
  $('unlock').onclick = () => { S.unlockedDay = today(); save(); alert('Für heute freigegeben.'); };
  $('resetTime').onclick = () => { S.time = { day: today(), seconds: 0 }; save(); parentArea(); };
  $('resetStats').onclick = () => { if (confirm('Lernstand wirklich löschen?')) { S.stats = {}; S.levels = {}; save(); parentArea(); } };
  $('penTest').onclick = () => penTest();
  $('resetLevels').onclick = () => { if (confirm('Alle Stufen zurücksetzen? Dann ist überall nur 🐣 offen und die Stufen-Sterne sind weg. Sticker und Buchstaben-Lernstand bleiben.')) { S.levels = {}; S.boatAnnounced = false; save(); parentArea(true); } };
  $('resetStickers').onclick = () => { if (confirm('Alle Sticker löschen?')) { S.stickers = []; S.sparkles = []; save(); parentArea(); } };
  $('done').onclick = () => home();
  $('resetHowto').onclick = () => { S.seenHowto = {}; save(); alert('Beim nächsten Spielen kommt in jedem Spiel wieder zuerst die Übungsrunde.'); };
  document.querySelectorAll('.seg.casegame').forEach((g) => g.querySelectorAll('button').forEach((b) => (b.onclick = () => {
    const m = { ...(st.caseByGame || {}) };
    if (b.dataset.v === 'allg') delete m[g.dataset.game]; else m[g.dataset.game] = b.dataset.v;
    st.caseByGame = m; save();
    g.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  })));
  document.querySelectorAll('.seg.lvl').forEach((g) => g.querySelectorAll('button').forEach((b) => (b.onclick = () => {
    const fix = { ...(st.levelFix || {}) };
    if (b.dataset.v === 'auto') delete fix[g.dataset.game]; else fix[g.dataset.game] = +b.dataset.v;
    st.levelFix = fix;
    save();
    parentArea(true);
  })));
  if (oldScroll) document.querySelector('.parent').scrollTop = oldScroll;

  // Eigene Bilder
  document.querySelectorAll('.img-row input[type=file][data-key]').forEach((inp) => (inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try { await Img.set(inp.dataset.key, await shrinkImage(f)); } catch (e) { alert('Dieses Bild konnte nicht geladen werden.'); }
    parentArea(true);
  }));
  document.querySelectorAll('.img-del').forEach((b) => (b.onclick = async () => { await Img.del(b.dataset.key); parentArea(true); }));
  document.querySelectorAll('.img-row input[type=text][data-name]').forEach((inp) => (inp.oninput = () => {
    const k = inp.dataset.name;
    if (k === 'guideName') st.guideName = inp.value;
    else { st.worldNames = st.worldNames || {}; st.worldNames[k.slice(6)] = inp.value; }
    save();
  }));
  $('addStickers').onchange = async (e) => {
    for (const f of e.target.files) {
      const id = Date.now().toString(36) + rand(1000);
      try { await Img.set('img:sticker:' + id, await shrinkImage(f)); S.customStickers.push({ id, name: '' }); } catch (err) { /* überspringen */ }
    }
    save(); parentArea(true);
  };
  document.querySelectorAll('.stk-name').forEach((inp) => (inp.oninput = () => {
    const c = S.customStickers.find((x) => x.id === inp.dataset.id); if (c) { c.name = inp.value; save(); }
  }));
  document.querySelectorAll('.stk-del').forEach((b) => (b.onclick = async () => {
    const id = b.dataset.id;
    await Img.del('img:sticker:' + id);
    S.customStickers = S.customStickers.filter((x) => x.id !== id);
    S.stickers = S.stickers.filter((k) => k !== 'custom:' + id);
    save(); parentArea(true);
  }));

  // Aufnahmen
  let recorder = null;
  document.querySelectorAll('.rec-row').forEach((row) => {
    const l = row.dataset.l, key = 'L:' + l;
    const recBtn = row.querySelector('.rec');
    recBtn.onclick = async () => {
      if (recorder) { recorder.stop(); return; }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const chunks = [];
        recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (e) => chunks.push(e.data);
        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          recBtn.classList.remove('live'); recBtn.textContent = '● Aufnehmen';
          recorder = null;
          const blob = new Blob(chunks, { type: chunks[0] ? chunks[0].type : 'audio/webm' });
          await Rec.set(key, blob);
          row.querySelector('.has').textContent = '✓';
          playBlob(blob);
        };
        recorder.start();
        recBtn.classList.add('live'); recBtn.textContent = '■ Stopp';
        setTimeout(() => recorder && recorder.state === 'recording' && recorder.stop(), 3000);
      } catch (e) {
        alert('Mikrofon nicht verfügbar. Bitte Mikrofon erlauben und die App über https (oder localhost) öffnen.');
      }
    };
    row.querySelector('.play').onclick = async () => { const b = await Rec.get(key); b ? playBlob(b) : playLetter(l); };
    row.querySelector('.del').onclick = async () => { await Rec.del(key); row.querySelector('.has').textContent = ''; };
  });
}

// ---------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------
Speech.init();
Promise.all([Img.load(), Laura.load()]).finally(startScreen);
// Neue Version holen: Wird die App nur in den Hintergrund gelegt, lädt das Tablet sie nie neu.
// Deshalb beim Zurückkommen (und alle 10 Minuten) nachsehen und neu laden, aber nie mitten im Spiel.
let newVersion = false;
function updateIfIdle() {
  if (!newVersion || !['start', 'home'].includes(current)) return;
  let tried = null;
  try { tried = sessionStorage.getItem('upd'); sessionStorage.setItem('upd', newVersion); } catch (e) { return; }
  if (tried !== newVersion) location.reload(); // nur ein Versuch pro Version
}
async function checkVersion() {
  try {
    const m = (await (await fetch('sw.js', { cache: 'no-store' })).text()).match(/V = '([^']+)'/);
    if (m && m[1] !== APP_V) { newVersion = m[1]; updateIfIdle(); }
  } catch (e) { /* offline: später wieder */ }
}
if (location.protocol !== 'file:') {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });
  setInterval(checkVersion, 600000);
  setTimeout(checkVersion, 1500);
}
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js?v=' + APP_V).catch(() => {});
}
