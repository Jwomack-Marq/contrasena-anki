// Vocab decks for units 19-24, whose material is laid out differently from units
// 1-18: one main list per unit ("Vocabulario N") plus a short "Palabras útiles para
// entender el texto" reading list, instead of Vocab N-1 / N-2.
//
// Two sources, combined row by row:
//   - Text: the ADA page ADA/u{N}/Contrasena_Vocabulario_{N}.html (main list) and the
//     unit PDF (reading list, in READING below). Both spell out every variant
//     ("alejar de / alejarse de / alejar de la familia / ..."), which typing mode can
//     grade: it accepts any one "/"- or ","-separated alternative.
//   - Audio: the show_hide API. Its v2 lesson is the main list, its v1 lesson is the
//     main list plus the reading words, every row with an MP3. Its text uses a compact
//     notation ("alejar(se) de (la familia / los amigos)") that typing mode can't
//     grade, so only its audio and its order are used.
//
// Each pair is checked: the API row's words must all appear in the text row. A pair
// that fails stops the script until it's fixed in FIXES or listed in REVIEWED.
//
// Writes output_full/"Unit N Vocab.tsv" and "Unit N Reading Words.tsv", then replaces
// those decks' rows in output_full/"All Units Vocab.tsv".
//
// Usage:
//   node grab_unit_vocab.mjs                 # all units in UNITS
//   node grab_unit_vocab.mjs --units 19,22   # some of them
//   node grab_unit_vocab.mjs --dry-run       # fetch, match and report; write nothing
//   node grab_unit_vocab.mjs --check-audio   # also HEAD every MP3
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const ADA = 'https://contrasena.s3.us-east-2.amazonaws.com/ADA';
const API = 'https://s3.us-east-2.amazonaws.com/contrasena/interactives/show_hide/data';
const OUT = 'output_full';
const ALL = `${OUT}/All Units Vocab.tsv`;
const HEADER = ['#separator:tab', '#html:false', '#tags column:3'];

// Unit -> show_hide lesson id (probed 2026-12-06; each unit has exactly one).
const UNITS = {
  19: 'u19_19_02', 20: 'u20_20_01', 21: 'u21_21_02',
  22: 'u22_22_01', 23: 'u23_23_02', 24: 'u24_24_01',
};

// "Palabras útiles para entender el texto" from Contrasena_v8_Student_Resources_Unit_N.pdf,
// in the PDF's order. There is no ADA page for these lists. A one-element array starts
// a section. Unit 23 has no entry: its PDF list repeats the first three sections of its
// main list, which the main deck already holds.
const READING = {
  19: [
    ['LA APARIENCIA DE LAS PERSONAS'],
    ['las botas negras puntiagudas', 'pointed black boots'],
    ['el cabello cortado a cepillo', 'crew cut'],
    ['la larga melena', 'long hair'],
    ['las manos callosas y llenas de cicatrices', 'calloused and scarred hands'],
    ['el vestido desteñido/vistoso', 'faded/attractive dresses'],
    ['LOS CARROS'],
    ['la aleta trasera / la aleta trasera afilada', 'tailfin / sharp tailfin'],
    ['atar / atar la puerta', 'to tie / to tie the door'],
    ['el parachoques de cromo / el parachoques de cromo brillante', 'chrome fender / shiny chrome fender'],
    ['desatar / desatar la soga', 'to untie / to untie the rope'],
    ['el espejo retrovisor', 'rearview mirror'],
    ['petardear', 'to backfire'],
    ['EL ENTORNO'],
    ['el cerro seco y estéril', 'dry and barren hill'],
    ['incrustado en / incrustada en / estar incrustado en / estar incrustada en', 'nestled in / to be nestled in'],
  ],
  20: [
    ['SOBRE AARÓN'],
    ['el gitano / la gitana', 'Roma, Romani (ethnic group)'],
    ['el influyente / la influyente / influenciador / influenciadora / el influyente digital / la influyente digital / influenciador digital / influenciadora digital', 'influencer / digital influencer'],
    ['el youtubero / la youtubera', 'YouTuber'],
    ['SUS OBJETIVOS Y SUEÑOS'],
    ['querer seguir un camino...', 'to want to follow my path...'],
    ['...a la hora de abrir camino', '...when paving the way'],
    ['...a la hora de pensar', '...when thinking'],
    ['...a la hora de trabajar', '...when working'],
    ['tener seguidores', 'to have followers'],
    ['SUS TAREAS DE INFLUENCIADOR'],
    ['ganar dinero / ganarse dinero', 'to earn/make money'],
    ['vivir de / vivir de algo / vivir de esto', 'to make a living by'],
    ['SUS DESAFÍOS'],
    ['el machismo', 'chauvinism'],
    ['el racismo', 'racism'],
  ],
  21: [
    ['LOS PERSONAJES Y LOS ELEMENTOS CENTRALES'],
    ['el cazador / la cazadora', 'hunter'],
    ['el dios, la diosa', 'god, goddess'],
    ['el obsequio', 'gift'],
    ['el yaguareté', 'jaguar (South America)'],
    ['EL ENTORNO'],
    ['las aguas centelleantes', 'sparkling waters'],
    ['la choza', 'hut'],
    ['la copa / la copa del árbol', 'treetop'],
    ['el manto espeso (figurativo)', 'dense vegetation'],
    ['la mata', 'shrub'],
    ['la vivienda', 'dwelling'],
    ['la yerba fina', 'fine grass'],
    ['LOS SUCESOS'],
    ['cosechar', 'to harvest'],
    ['malherido / malherida / estar malherido / estar malherida', 'badly injured / to be badly injured'],
    ['lanzar / lanzar un rugido', 'to emit / to emit a roar'],
    ['premiar / premiar a alguien', 'to reward / to reward someone'],
    ['quedar paralizado / quedar paralizada / quedarse paralizado / quedarse paralizada', 'to become paralyzed'],
    ['recubrir / recubrir el cielo', 'to blanket / to blanket the sky'],
    ['surcar / surcar el aire', 'to fly / to fly through the air'],
  ],
  22: [
    ['EL TELETRABAJO'],
    ['el espacio de trabajo', 'workplace'],
    ['el profesional deslocalizado / la profesional deslocalizada', 'remote worker'],
    ['el trabajo colaborativo', 'collaborative work'],
    ['la ventana de coincidencia', 'matching window (scheduling); same working hours'],
    ['LOS BENEFICIOS'],
    ['compaginar / compaginar la vida personal con la vida profesional', 'to balance / to balance one’s personal and professional lives'],
    ['facilitar la conciliación', 'to promote a positive/harmonious work environment; to help strike a good work/life balance'],
    ['mejorar la motivación', 'to improve motivation'],
    ['tener un modelo productivo', 'to have a productive model'],
    ['LAS DESVENTAJAS'],
    ['el desplazamiento / el desplazamiento en coche privado', 'trip / trip in a private car'],
    ['padecer / padecer el atasco', 'to suffer, to put up with / to suffer, to put up with a traffic jam'],
    ['LOS ASPECTOS CULTURALES'],
    ['la forma de control', 'form of control'],
    ['implementar', 'to implement'],
    ['el modelo de liderazgo / el modelo de liderazgo de equipo', 'model of leadership / model of team leadership'],
    ['prevalecer', 'to prevail'],
  ],
  24: [
    ['PARA HABLAR DE LOS ALIMENTOS'],
    ['amazónico / amazónica', 'Amazonian'],
    ['andino / andina', 'Andean'],
    ['PARA HABLAR DE ALGUNOS PROBLEMAS'],
    ['la gran industria', 'big industry'],
    ['PARA HABLAR DE SOLUCIONES'],
    ['la herramienta infalible', 'infallible tool'],
  ],
};

// Corrections to the ADA text, keyed "unit|wrong Spanish" -> [Spanish, English].
const FIXES = {};

// Pairs whose word check fails for a reason that was looked at and is fine,
// keyed "unit|text Spanish" -> why. Each was checked against the unit PDF, which
// agrees with the ADA text every time.
const REVIEWED = {
  '21|el manto espeso (figurativo)': 'API abbreviates it "(fig.)"',
  '22|tener puntos de conexión / tener puntos de conexión wi-fi': 'API spells it "wifi"; the PDF has "wi-fi"',
  '22|gestionar equipos localizados / gestionar equipos deslocalizados': 'API typo "desocalizados"',
  '22|el trabajador asalariado / la trabajadora asalariada': 'API typo "asalariadoa"',
  '22|la calidad de vida / la mejor calidad de vida / la menor calidad de vida': 'API has "peor"; the PDF has "menor" (both are good Spanish)',
  '23|desencadenar / desencadenar la revolución social': 'API typo "desencadenear"',
  '23|pintar en / pintar en paredes públicas / pintar en casas privadas': 'API typo "pública"',
};

// ---------- text helpers ----------
const COMBINING = /[̀-ͯ]/g;
const NAMED = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", semi: ';',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', uuml: 'ü', ntilde: 'ñ',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Uuml: 'Ü', Ntilde: 'Ñ',
  iquest: '¿', iexcl: '¡', rarr: '→', mdash: '—', ndash: '–', hellip: '…',
  ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', deg: '°',
};
const decode = (s) => String(s).replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') {
    const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return Number.isNaN(code) ? m : String.fromCodePoint(code);
  }
  return Object.hasOwn(NAMED, e) ? NAMED[e] : m;
});
const stripHtml = (html) => decode(String(html || '')
  .replace(/<br\s*\/?\s*>/gi, ' ')
  .replace(/<[^>]+>/g, ''))
  .replace(/[\t\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().normalize('NFC');
// For ids and tags only: it strips accents.
const tagify = (s) => s.toLowerCase().normalize('NFD').replace(COMBINING, '')
  .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'unknown';

// The words a row is made of, for matching an API row to a text row. Parentheses
// are dropped without a space so "alistar(se)" reads as "alistarse" and
// "(des)penalizar" as "despenalizar"; articles, "o" and the "/a" of "grafitero/a"
// carry no meaning here.
const STOP = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'o', 'a', 'y', 'de', 'del', 'al', 'en']);
const words = (s) => s.toLowerCase().normalize('NFD').replace(COMBINING, '')
  .replace(/[()]/g, '').split(/[^a-z0-9ñ]+/).filter((w) => w && !STOP.has(w));
const missingWords = (api, text) => {
  const have = new Set(words(text));
  return words(api).filter((w) => !have.has(w));
};

// ---------- sources ----------
async function get(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

// Some ADA pages aren't UTF-8; fall back to cp1252.
function asText(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch { return new TextDecoder('windows-1252').decode(buf); }
}

// ADA page: one <table> per section; row 0 is "<Spanish heading> | <English heading>",
// the other rows "<Spanish> | <English>". Consecutive tables with the same heading (unit
// 24 splits one) are one section.
async function adaRows(unit) {
  const html = asText(await get(`${ADA}/u${unit}/Contrasena_Vocabulario_${unit}.html`));
  const rows = [];
  for (const [, table] of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)) {
    const trs = [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)]
      .map(([, tr]) => [...tr.matchAll(/<(t[dh])\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((c) => stripHtml(c[2])))
      .filter((cells) => cells.length);
    if (trs.length < 2 || trs[0].length < 2) continue;
    const section = tagify(trs[0][0]);
    for (const cells of trs.slice(1)) {
      if (cells.length < 2 || !cells[0] || !cells.at(-1)) continue;
      rows.push({ section, spanish: cells[0], english: cells.at(-1) });
    }
  }
  return rows;
}

// show_hide lesson: rows whose cells carry a background colour are section headings
// (v2 uses #7C3483, v1 #8bc53f); the first heading sits in data.headers.
async function apiRows(id) {
  const data = JSON.parse(asText(await get(`${API}/${id}/data.json`)).replace(/^﻿/, ''));
  const first = (data.headers || []).find((c) => c.type !== 'audio' && c.backgroundColor);
  let section = first ? tagify(stripHtml(first.content)) : 'unknown';
  const rows = [];
  for (const row of data.body || []) {
    const cells = row.cells || [];
    const texts = cells.filter((c) => c.type === 'text').sort((a, b) => a.sortOrder - b.sortOrder);
    if (cells.some((c) => c.backgroundColor)) {
      section = tagify(stripHtml((texts[0] || {}).content));
      continue;
    }
    const sp = texts.find((c) => /lang=['"]es['"]/i.test(c.content || '')) || texts[0];
    const en = texts.find((c) => c !== sp);
    const audio = (cells.find((c) => c.type === 'audio' && c.contentSrc) || {}).contentSrc || '';
    rows.push({ section, spanish: stripHtml(sp && sp.content), english: stripHtml(en && en.content), audio });
  }
  return rows;
}

function readingRows(unit) {
  const rows = [];
  let section = 'unknown';
  for (const entry of READING[unit] || []) {
    if (entry.length === 1) section = tagify(entry[0]);
    else rows.push({ section, spanish: entry[0], english: entry[1] });
  }
  return rows;
}

// Pair text rows with API rows in order. Returns the problems found.
function pair(unit, label, text, api) {
  const problems = [];
  if (text.length !== api.length) {
    problems.push(`${label}: ${text.length} text rows vs ${api.length} API rows`);
    return problems;
  }
  text.forEach((t, i) => {
    const fix = FIXES[`${unit}|${t.spanish}`];
    if (fix) [t.spanish, t.english] = fix;
    t.audio = api[i].audio;
    if (!t.audio) problems.push(`${label} #${i + 1} "${t.spanish}": no audio`);
    const miss = missingWords(api[i].spanish, t.spanish);
    if (miss.length && !REVIEWED[`${unit}|${t.spanish}`]) {
      problems.push(`${label} #${i + 1}: words [${miss.join(', ')}] missing\n` +
        `    text: ${t.spanish}  |  ${t.english}\n     api: ${api[i].spanish}  |  ${api[i].english}`);
    }
  });
  return problems;
}

// ---------- main ----------
const { values } = parseArgs({
  options: {
    units: { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
    'check-audio': { type: 'boolean', default: false },
  },
});
const units = values.units
  ? values.units.split(',').map((u) => u.trim())
  : Object.keys(UNITS);
for (const u of units) if (!UNITS[u]) { console.error(`unit ${u} is not in UNITS`); process.exit(1); }

const decks = [];     // { file, lesson, rows }
const problems = [];
for (const unit of units) {
  const id = UNITS[unit];
  const [text, v2, v1] = await Promise.all([adaRows(unit), apiRows(`${id}v2`), apiRows(id)]);

  // The section sequence must agree too: count rows per section, in order.
  const runs = (rows) => rows.reduce((acc, r) => {
    if (acc.length && acc.at(-1).section === r.section) acc.at(-1).n++;
    else acc.push({ section: r.section, n: 1 });
    return acc;
  }, []);
  const a = runs(text), b = runs(v2);
  if (a.map((s) => s.n).join() !== b.map((s) => s.n).join()) {
    problems.push(`unit ${unit}: section sizes differ\n    text: ${a.map((s) => `${s.section}(${s.n})`).join(' ')}\n     api: ${b.map((s) => `${s.section}(${s.n})`).join(' ')}`);
  }
  problems.push(...pair(unit, `Unit ${unit} Vocab`, text, v2));
  decks.push({ file: `Unit ${unit} Vocab.tsv`, lesson: `${id}v2`, rows: text });

  // Reading words: the v1 rows whose recording isn't in v2.
  const inV2 = new Set(v2.map((r) => r.audio));
  const extra = v1.filter((r) => !inV2.has(r.audio));
  const reading = readingRows(unit);
  if (reading.length || extra.length) {
    problems.push(...pair(unit, `Unit ${unit} Reading Words`, reading, extra));
    decks.push({ file: `Unit ${unit} Reading Words.tsv`, lesson: `u${unit}_reading_words`, rows: reading });
  }
}

for (const d of decks) console.log(`${d.file}: ${d.rows.length} cards (${d.lesson})`);

if (values['check-audio']) {
  const urls = decks.flatMap((d) => d.rows.map((r) => r.audio)).filter(Boolean);
  const bad = [];
  for (let i = 0; i < urls.length; i += 20) {
    const codes = await Promise.all(urls.slice(i, i + 20).map((u) => fetch(u, { method: 'HEAD' }).then((r) => r.status, () => 0)));
    codes.forEach((c, j) => { if (c !== 200) bad.push(`${c} ${urls[i + j]}`); });
  }
  if (bad.length) problems.push('MP3s that did not answer 200:\n    ' + bad.join('\n    '));
  else console.log(`audio: all ${urls.length} MP3s answer 200`);
}

if (problems.length) {
  console.error('\n' + problems.join('\n'));
  console.error(`\n${problems.length} problem(s); nothing written. Fix the text in FIXES or list a checked pair in REVIEWED.`);
  process.exit(1);
}
if (values['dry-run']) { console.log('dry run: nothing written'); process.exit(0); }

const line = (lesson, r) => `${r.spanish}\t${r.english}\tContrasena::lessons::${lesson} Contrasena::sections::${r.section}\t${r.audio}`;
for (const d of decks) {
  writeFileSync(`${OUT}/${d.file}`, [...HEADER, ...d.rows.map((r) => line(d.lesson, r))].join('\n') + '\n', 'utf8');
}

// All Units Vocab: drop this script's lessons, then append them in unit order (each
// unit's Vocab, then its Reading Words), read back from the files on disk so a run
// for some units keeps the others.
const ours = new Set(Object.entries(UNITS).flatMap(([u, id]) => [`${id}v2`, `u${u}_reading_words`]));
const lessonOf = (l) => (l.match(/Contrasena::lessons::(\S+)/) || [])[1];
const kept = readFileSync(ALL, 'utf8').split('\n').filter((l) => l && !l.startsWith('#') && !ours.has(lessonOf(l)));
const appended = [];
for (const unit of Object.keys(UNITS).sort((x, y) => x - y)) {
  for (const file of [`Unit ${unit} Vocab.tsv`, `Unit ${unit} Reading Words.tsv`]) {
    let src;
    try { src = readFileSync(`${OUT}/${file}`, 'utf8'); } catch { continue; }
    appended.push(...src.split('\n').filter((l) => l && !l.startsWith('#')));
  }
}
writeFileSync(ALL, [...HEADER, ...kept, ...appended].join('\n') + '\n', 'utf8');
console.log(`${ALL}: ${kept.length + appended.length} cards (${appended.length} from units ${Object.keys(UNITS).join(', ')})`);
