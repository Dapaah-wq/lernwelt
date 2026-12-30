'use strict';
// =====================================================================
// Alle Sätze und Satzstücke, die Laura sprechen soll.
// Daraus werden die Aufnahmen in audio/laura erzeugt. Kommen neue Wörter
// oder Sätze dazu, hier ergänzen und nur die fehlenden nachtragen.
// Nicht dabei: die Laute (die nehmen die Eltern selbst auf) und alles mit
// dem Namen des Kindes (bleibt auf dem Gerät).
// =====================================================================
function lauraTexts() {
  const out = [];
  const add = (...t) => out.push(...t);
  const Cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const N = NUM;
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  // Lob, Begrüßung, Karte, Belohnung
  add(...PRAISE);
  add('Hallo!', 'Ich bin Rexi.', 'Wohin reisen wir heute?', 'Was spielen wir hier?');
  WORLDS.forEach((w) => add(w.name + '!'));
  add('Super gemacht!', 'Du bekommst einen Sticker:', 'Und du bist jetzt eine Stufe weiter!', 'Das wird jetzt ein bisschen schwerer.');
  add('Dein Stickerbuch!', 'Noch keine Sticker.', 'Spiel eine Runde, dann bekommst du einen!');
  add('Rexi ist müde.', 'Genug gelernt für heute!', 'Bis morgen!');
  add('Hallo, ich bin die neue Stimme.', 'So schnell spreche ich jetzt.');
  STICKERS.forEach(([, n]) => add(n + '!'));

  // Übungsrunden
  Object.values(HOWTO).forEach((steps) => steps.forEach(([, t]) => add(t)));
  add('Wir üben das erst einmal zusammen.', 'Schau mal, so geht das.', 'Jetzt du!',
    'Fahr mit dem Finger über den Buchstaben.', 'Tippe da, wo die Hand ist.',
    'Du hast es verstanden.', 'Jetzt geht es richtig los!');

  // Buchstaben: Namen, "wie Affe", Wörter
  Object.values(LETTERS).forEach((d) => add(Cap(d.name) + '.'));
  Object.values(LETTERS).forEach((d) => add(d.word + '.', `wie ${d.word}`));
  Object.values(WORD_IDEAS).forEach((list) => list.forEach(([, w]) => add(w + '.')));
  add('Finde alle', 'groß und klein', 'Große Buchstaben oder kleine Buchstaben?', 'Finde das', 'Wir suchen das');
  add('Du hast das ganze ABC gefunden!', 'Wahnsinn!');
  add('Welche Wörter kennst du noch, die so anfangen?', 'Fahr den Buchstaben nach:');
  add('Das fängt auch so an:');
  add('Schau genau hin!', 'Wie viele waren es?', 'Schau nochmal.');
  // Laute hören: Wörter aus ANLAUT_WORDS ("wie" + Wort wird zusammengesetzt)
  add('wie …');
  Object.values(ANLAUT_WORDS).forEach((list) => list.forEach(([, w]) => add(w + '.')));
  add('Womit fängt das Wort an?', 'Hör nochmal genau:');

  // Wörter lesen: Silben einzeln, ganze Wörter
  add('Das ist:');
  add('Welche Stufe spielst du?', 'Stufe geschafft!', 'Die nächste Stufe ist offen!', 'Probier mal die leichtere Stufe.');
  add('Es fehlen noch Wörter.', 'Frag Mama oder Papa.', 'Lies das Wort.', 'Welches Bild passt?', 'Lies nochmal.');
  DEFAULT_WORDS.forEach((line) => {
    const raw = line.replace(/[^A-Za-zÄÖÜäöüß-]/g, '');
    raw.split('-').forEach((s) => add(Cap(s.toLowerCase()) + '.'));
    const w = raw.replace(/-/g, '');
    const spoken = w.charAt(0) + w.slice(1).toLowerCase();
    add(spoken + '!');
  });

  // Zahlen: allein, als Frage, "Es sind drei."
  range(0, 20).forEach((n) => add(Cap(N[n]) + '.', Cap(N[n]) + '?'));
  range(1, 20).forEach((n) => add(`Es ${n === 1 ? 'ist' : 'sind'} ${N[n]}.`));
  add('Wir zählen zusammen.', 'Zähl nochmal.');

  // Wie viele? / Wo sind mehr?
  COUNT_THINGS.forEach(([, pl, sg]) => add(`Wie viele ${pl} sind das?`, `Nur die ${pl} zählen!`, `Tipp ${sg === 'Ei' ? 'jedes' : 'jeden'} ${sg} an.`,
    `Wo sind mehr ${pl}?`, `Wo sind weniger ${pl}?`));
  range(1, 10).forEach((n) => {
    const ist = n === 1 ? 'ist' : 'sind';
    if (n > 1) add(`${Cap(N[n])} ist mehr`);
    if (n < 10) add(`${Cap(N[n])} ist weniger`);
    add(`als ${N[n]}.`);
  });
  add('Hier ist', 'Hier sind', 'Und da ist', 'Und da sind'); // + Zahl: "Hier sind" + "drei"
  add('Wo sind mehr?', 'Wo sind weniger?');

  // Dino füttern (Äpfel)
  const apple = COUNT_THINGS.find((t) => t[0] === '🍎');
  const menge = (n) => (n === 1 ? `ein ${apple[2]}` : `${N[n]} ${apple[1]}`);
  const akk = (n) => (n === 1 ? `einen ${apple[2]}` : menge(n));
  add('Der Dino hat Hunger.', 'Gib ihm den Rest!', 'Mampf!', 'Danke!', 'Gib ihm noch mehr.', 'Das ist zu viel.',
    `Das sind keine ${apple[1]}.`, `Das ist ${menge(1)}.`);
  range(1, 10).forEach((n) => add(`Er möchte ${akk(n)}.`, `${Cap(menge(n))}.`, `Genau ${akk(n)}.`));
  range(1, 8).forEach((n) => add(`Der Dino hat schon ${akk(n)}.`));
  range(2, 12).forEach((n) => add(`Das sind ${menge(n)}.`));

  // Formen
  Object.values(SHAPES).forEach((s) => add(`Finde ${s.den}!`, `Das ist ${s.ein}.`, `Wir suchen ${s.den}.`));
  add('Schau nochmal genau hin.');
  SHAPE_OBJECTS.forEach(([, obj, shape]) => add(`${Cap(obj)}.`, `Welche Form hat ${obj}?`, `${Cap(obj)} ist ${SHAPES[shape].ein}.`));

  // Rechnen
  add('Wie viele sind das zusammen?', 'Wie viele bleiben übrig?', 'Die hat der Dino schon gegessen!',
    'Zähl nochmal, welche noch da sind.', 'Zähl nochmal alle zusammen.');
  range(1, 9).forEach((n) => add(`Der Dino isst ${N[n]} davon.`));
  range(1, 19).forEach((n) => add(`${Cap(N[n])} und`, `${N[n]} sind`));
  range(3, 20).forEach((n) => add(`Da sind ${N[n]}.`, `${Cap(N[n])} weniger`));

  // Schulinsel
  SCHOOL_AUDIO.forEach((x) => add(x));
  add('Zähl mal von vorne.');
  SCHOOL_WORLDS.forEach((w) => add(w.name + '!'));
  Object.values(GRAPHEME_WORDS).forEach((list) => list.forEach(([, w]) => add(w + '.')));

  // Tagesaufgaben und Glitzersticker
  add(...Object.values(DAILY_TEXT));
  SPARKLES.forEach(([, n]) => add(n + '!'));

  // Malen
  add(...Object.values(DRAW_TEXT));
  PICS.forEach((p) => add(`Wir malen ${p.wen}!`, ...p.parts.map((x) => x.say)));

  // doppelte Einträge (gleicher Schlüssel) entfernen
  // Die App sucht Satz für Satz, also auch hier in einzelne Sätze teilen
  const seen = new Set();
  return out.flatMap((t) => Laura.segments(t)).filter((t) => { const k = Laura.key(t); if (!k || seen.has(k)) return false; seen.add(k); return true; });
}
