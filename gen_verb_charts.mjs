// Builds output_grammar/Verb Charts.tsv: the full chart of each of the 35
// verbs on the class handout "Lista de verbos conjugados", one paradigm per
// verb and tense. The app's Verb Charts mode walks one verb through every
// tense in CHART_STEPS order.
//
// Forms are derived from the regular endings plus each verb's irregularities
// (VERBS below), not typed out, and then cross-checked against every existing
// deck that teaches the same verb and tense. Two misprints in the handout are
// therefore fixed here: oír preterite vosotros "oístes" (oísteis) and the
// producir vosotros command "prudicid" (producid).
//
// Run: node gen_verb_charts.mjs && node build_flashcards.mjs

import {readFileSync, readdirSync, writeFileSync} from 'node:fs';

// Same labels as gen_conjugation_decks.mjs, so the drill sorts rows the same way.
const PERSONS = [
  'yo (I)',
  'tú (you, informal)',
  'él/ella; Ud. (he/she/it; you, formal)',
  'nosotros/nosotras (we)',
  'vosotros/vosotras (you all, informal)',
  'ellos/ellas; Uds. (they; you, formal)',
];
// None of these start with a subject pronoun the app recognises, so the drill
// keeps them in this order.
const COMMAND_LABELS = ['affirm. tú', 'neg. tú', 'Ud.', "let's (nosotros)", 'affirm. vosotros', 'neg. vosotros', 'Uds.'];
const PARTICIPLE_LABELS = ['present participle (-ndo)', 'past participle'];

// Keep in sync with CHART_STEPS in index.html.
const STEPS = [
  'present', 'imperfect', 'preterite', 'future', 'conditional',
  'present_subjunctive', 'imperfect_subjunctive', 'commands',
  'participles', 'present_perfect', 'past_perfect',
];

const HABER_PRESENT   = ['he', 'has', 'ha', 'hemos', 'habéis', 'han'];
const HABER_IMPERFECT = ['había', 'habías', 'había', 'habíamos', 'habíais', 'habían'];

// ---------- endings ----------
const PRES_END = {
  ar: ['o', 'as', 'a', 'amos', 'áis', 'an'],
  er: ['o', 'es', 'e', 'emos', 'éis', 'en'],
  ir: ['o', 'es', 'e', 'imos', 'ís', 'en'],
};
const IMPF_AR = ['aba', 'abas', 'aba', 'ábamos', 'abais', 'aban'];
const IMPF_ER = ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'];
const PRET_AR = ['é', 'aste', 'ó', 'amos', 'asteis', 'aron'];
const PRET_ER = ['í', 'iste', 'ió', 'imos', 'isteis', 'ieron'];
const PRET_STRONG = ['e', 'iste', 'o', 'imos', 'isteis', 'ieron'];   // anduve, tuve, quise
const FUT_END  = ['é', 'ás', 'á', 'emos', 'éis', 'án'];
const COND_END = ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'];
const SUBJ_AR = ['e', 'es', 'e', 'emos', 'éis', 'en'];
const SUBJ_ER = ['a', 'as', 'a', 'amos', 'áis', 'an'];

const cls  = inf => inf.slice(-2).replace('í', 'i');   // oír, reír -> 'ir'
const stem = inf => inf.slice(0, -2);
// -ar stems keep their sound before e: busqué/busque, llegué, almorcé.
const beforeE = s => s.replace(/c$/, 'qu').replace(/g$/, 'gu').replace(/z$/, 'c');

// ---------- the 35 verbs, in handout order ----------
// yo:      present yo form, when only that is irregular (caigo, digo)
// boot:    present stem for yo/tú/él/ellos (piens, duerm, pid, incluy)
// pret:    strong preterite stem (anduv, dij), or the whole tense
// pret3:   -ir stem for preterite él/ellos, the gerund and the subjunctive
//          nosotros/vosotros (pid, durm, sint)
// fut:     irregular future/conditional stem
// subjStem: present subjunctive stem, for the verbs whose yo form doesn't give it
// tu:      irregular affirmative tú command
// ger, pp: irregular present and past participle
// present/impf/subj: the whole tense, where no rule above covers it
const FUI = ['fui', 'fuiste', 'fue', 'fuimos', 'fuisteis', 'fueron'];
const VERBS = [
  // --- regular ---
  {inf: 'hablar'},
  {inf: 'comer'},
  {inf: 'vivir'},
  // --- irregular ---
  {inf: 'andar', pret: 'anduv'},
  {inf: 'caer', yo: 'caigo'},
  {inf: 'dar', present: ['doy', 'das', 'da', 'damos', 'dais', 'dan'],
    pret: ['di', 'diste', 'dio', 'dimos', 'disteis', 'dieron'],
    subj: ['dé', 'des', 'dé', 'demos', 'deis', 'den']},
  {inf: 'decir', yo: 'digo', boot: 'dic', pret: 'dij', fut: 'dir', tu: 'di', ger: 'diciendo', pp: 'dicho'},
  {inf: 'estar', present: ['estoy', 'estás', 'está', 'estamos', 'estáis', 'están'], pret: 'estuv',
    subj: ['esté', 'estés', 'esté', 'estemos', 'estéis', 'estén']},
  {inf: 'haber', present: HABER_PRESENT, pret: 'hub', fut: 'habr', subjStem: 'hay', noCommands: true},
  {inf: 'hacer', yo: 'hago', pret: 'hic', pret3sg: 'hizo', fut: 'har', tu: 'haz', pp: 'hecho'},
  {inf: 'ir', present: ['voy', 'vas', 'va', 'vamos', 'vais', 'van'],
    impf: ['iba', 'ibas', 'iba', 'íbamos', 'ibais', 'iban'],
    pret: FUI, subjStem: 'vay', tu: 've', letUs: 'vamos', ger: 'yendo'},
  {inf: 'oír', present: ['oigo', 'oyes', 'oye', 'oímos', 'oís', 'oyen']},
  {inf: 'poder', boot: 'pued', pret: 'pud', fut: 'podr', ger: 'pudiendo', noCommands: true},
  {inf: 'poner', yo: 'pongo', pret: 'pus', fut: 'pondr', tu: 'pon', pp: 'puesto'},
  {inf: 'querer', boot: 'quier', pret: 'quis', fut: 'querr'},
  {inf: 'saber', yo: 'sé', pret: 'sup', fut: 'sabr', subjStem: 'sep'},
  {inf: 'salir', yo: 'salgo', fut: 'saldr', tu: 'sal'},
  {inf: 'ser', present: ['soy', 'eres', 'es', 'somos', 'sois', 'son'],
    impf: ['era', 'eras', 'era', 'éramos', 'erais', 'eran'],
    pret: FUI, subjStem: 'se', tu: 'sé'},
  {inf: 'tener', yo: 'tengo', boot: 'tien', pret: 'tuv', fut: 'tendr', tu: 'ten'},
  {inf: 'traer', yo: 'traigo', pret: 'traj'},
  {inf: 'venir', yo: 'vengo', boot: 'vien', pret: 'vin', fut: 'vendr', tu: 'ven', ger: 'viniendo'},
  {inf: 'ver', present: ['veo', 'ves', 've', 'vemos', 'veis', 'ven'], impf: IMPF_ER.map(e => 've' + e),
    pret: ['vi', 'viste', 'vio', 'vimos', 'visteis', 'vieron'], pp: 'visto'},
  // --- stem- and spelling-changing ---
  {inf: 'almorzar', boot: 'almuerz'},
  {inf: 'buscar'},
  {inf: 'corregir', yo: 'corrijo', boot: 'corrig', pret3: 'corrig'},
  {inf: 'dormir', boot: 'duerm', pret3: 'durm'},
  {inf: 'incluir', boot: 'incluy'},
  {inf: 'llegar'},
  {inf: 'pedir', boot: 'pid', pret3: 'pid'},
  {inf: 'pensar', boot: 'piens'},
  {inf: 'producir', yo: 'produzco', pret: 'produj'},
  // Both spellings are accepted since the 2010 reform dropped the accent
  // on one-syllable rio and riais; the handout prints rio.
  {inf: 'reír', present: ['río', 'ríes', 'ríe', 'reímos', 'reís', 'ríen'],
    pret: ['reí', 'reíste', 'rio/rió', 'reímos', 'reísteis', 'rieron'],
    subj: ['ría', 'rías', 'ría', 'riamos', 'riáis/riais', 'rían'], ger: 'riendo'},
  {inf: 'seguir', yo: 'sigo', boot: 'sigu', pret3: 'sigu'},
  {inf: 'sentir', boot: 'sient', pret3: 'sint'},
  {inf: 'volver', boot: 'vuelv', pp: 'vuelto'},
];

// ---------- tenses ----------
function present(v) {
  if (v.present) return v.present;
  const s = stem(v.inf), E = PRES_END[cls(v.inf)], b = v.boot ?? s;
  return [v.yo ?? b + E[0], b + E[1], b + E[2], s + E[3], s + E[4], b + E[5]];
}

const imperfect = v => v.impf ?? (cls(v.inf) === 'ar' ? IMPF_AR : IMPF_ER).map(e => stem(v.inf) + e);

function preterite(v) {
  if (Array.isArray(v.pret)) return v.pret;
  const s = stem(v.inf);
  let f;
  if (v.pret) {                                   // anduve ... anduvieron
    f = PRET_STRONG.map(e => v.pret + e);
    if (v.pret.endsWith('j')) f[5] = v.pret + 'eron';   // dijeron, trajeron
    if (v.pret3sg) f[2] = v.pret3sg;              // hizo
  } else if (cls(v.inf) === 'ar') {
    f = PRET_AR.map(e => s + e);
    f[0] = beforeE(s) + 'é';                      // busqué, llegué, almorcé
  } else if (/[aeo]$/.test(s)) {                  // caí, caíste, cayó (oír too)
    f = [s + 'í', s + 'íste', s + 'yó', s + 'ímos', s + 'ísteis', s + 'yeron'];
  } else if (/u$/.test(s) && !/[gq]u$/.test(s)) { // incluí, incluyó (not seguir)
    f = PRET_ER.map(e => s + e);
    f[2] = s + 'yó'; f[5] = s + 'yeron';
  } else {
    f = PRET_ER.map(e => s + e);
    if (v.pret3) { f[2] = v.pret3 + 'ió'; f[5] = v.pret3 + 'ieron'; }
  }
  return f;
}

const futStem = v => v.fut ?? v.inf.replace('í', 'i');   // oiré, reiré
const future      = v => FUT_END.map(e => futStem(v) + e);
const conditional = v => COND_END.map(e => futStem(v) + e);

// From the yo form (hablo -> hable, digo -> diga). Stem-changing verbs take
// nosotros/vosotros from the infinitive (pensemos), or from the preterite
// stem for -ir verbs (durmamos, pidamos).
function presentSubjunctive(v) {
  if (v.subj) return v.subj;
  const c = cls(v.inf), E = c === 'ar' ? SUBJ_AR : SUBJ_ER;
  let b = v.subjStem ?? present(v)[0].replace(/o$/, '');
  let n = v.subjStem || v.yo || !v.boot ? b : c === 'ir' ? (v.pret3 ?? b) : stem(v.inf);
  if (c === 'ar') { b = beforeE(b); n = beforeE(n); }
  return [b + E[0], b + E[1], b + E[2], n + E[3], n + E[4], b + E[5]];
}

// Preterite ellos minus -ron: hablaron -> hablara, habláramos.
function imperfectSubjunctive(v) {
  const base = preterite(v)[5].replace(/ron$/, '');
  const accented = base.slice(0, -1) + {a: 'á', e: 'é'}[base.slice(-1)];
  return [base + 'ra', base + 'ras', base + 'ra', accented + 'ramos', base + 'rais', base + 'ran'];
}

// Negative tú/vosotros and every formal or nosotros command are subjunctive.
function commands(v) {
  const pres = present(v), subj = presentSubjunctive(v);
  const no = f => f.split('/').map(x => 'no ' + x).join('/');
  return [
    v.tu ?? pres[2],
    no(subj[1]),
    subj[2],
    v.letUs ?? subj[3],
    v.inf.slice(0, -1) + 'd',
    no(subj[4]),
    subj[5],
  ];
}

function gerund(v) {
  if (v.ger) return v.ger;
  const s = stem(v.inf), c = cls(v.inf);
  if (c === 'ar') return s + 'ando';
  if (/[aeou]$/.test(s) && !/[gq]u$/.test(s)) return s + 'yendo';   // cayendo, oyendo, incluyendo
  return (c === 'ir' && v.pret3 ? v.pret3 : s) + 'iendo';
}

// -ído after a/e/o: caído, oído, reído, traído (incluido has none).
function pastParticiple(v) {
  if (v.pp) return v.pp;
  const s = stem(v.inf);
  return cls(v.inf) === 'ar' ? s + 'ado' : s + (/[aeo]$/.test(s) ? 'ído' : 'ido');
}

function chart(v) {
  const pp = pastParticiple(v);
  const c = {
    present: present(v),
    imperfect: imperfect(v),
    preterite: preterite(v),
    future: future(v),
    conditional: conditional(v),
    present_subjunctive: presentSubjunctive(v),
    imperfect_subjunctive: imperfectSubjunctive(v),
    commands: v.noCommands ? null : commands(v),
    participles: [gerund(v), pp],
    present_perfect: HABER_PRESENT.map(h => h + ' ' + pp),
    past_perfect: HABER_IMPERFECT.map(h => h + ' ' + pp),
  };
  if (v.noCommands) delete c.commands;
  return c;
}

const CHARTS = VERBS.map(v => [v.inf, chart(v)]);

// ---------- shape checks ----------
const LABELS = {commands: COMMAND_LABELS, participles: PARTICIPLE_LABELS};
for (const [lemma, c] of CHARTS) {
  for (const step of STEPS) {
    const forms = c[step];
    if (!forms) {
      if (step === 'commands' && VERBS.find(v => v.inf === lemma).noCommands) continue;
      throw new Error(`${lemma}: no ${step}`);
    }
    if (forms.length !== (LABELS[step] ?? PERSONS).length) throw new Error(`${lemma} ${step}: ${forms.length} forms`);
    for (const f of forms)
      if (!f || /,|\s\s|undefined/.test(f) || f !== f.trim()) throw new Error(`${lemma} ${step}: bad form "${f}"`);
  }
}

// ---------- cross-check against the other decks ----------
// Every form another deck already teaches must match the chart. Decks are
// classified by tense; a new deck with person labels has to be added here.
// A deck that holds several tenses names the tense in each verb's section
// instead (haber_imperfect, ser_preterite): mark it BY_SECTION.
const BY_SECTION = 'by section';
const DECK_TENSE = {
  grammar_1_1: 'present', grammar_2_1: 'present', grammar_3_2: 'present',
  grammar_4_2: 'present', grammar_5_2: 'present', grammar_7_1: 'present',
  grammar_7_present_irregulars_review: 'present', grammar_20_present: 'present',
  grammar_10_2: 'preterite', grammar_13_preterite_review: 'preterite',
  grammar_12_1: 'imperfect', grammar_12_imperfect_review: 'imperfect',
  grammar_16_1: 'future', grammar_16_future_review: 'future',
  grammar_16_2: 'conditional', grammar_16_conditional_review: 'conditional',
  grammar_17_Subjunctive: 'present_subjunctive', grammar_18_1: 'present_subjunctive',
  grammar_22_past_subjunctive: 'imperfect_subjunctive',
  grammar_15_present_perfect: 'present_perfect', grammar_15_past_perfect: 'past_perfect',
  grammar_15_2: BY_SECTION, grammar_19_ser_estar: BY_SECTION,
};
const norm = s => s.normalize('NFC').toLowerCase().trim();
const alts = s => s.split('/').map(norm).filter(Boolean);
const same = (a, b) => alts(a).some(x => alts(b).includes(x));
const personIndex = label => ['yo', 'tú', 'él', 'nosotr', 'vosotr', 'ellos'].findIndex(p => label.startsWith(p));

const byLemma = new Map(CHARTS);
const problems = [];
let compared = 0;
const check = (where, lemma, step, slot, theirs) => {
  const ours = byLemma.get(lemma)[step]?.[slot];
  compared++;
  if (!ours || !same(ours, theirs)) problems.push(`${where}: ${lemma} ${step}[${slot}] deck "${theirs}" vs chart "${ours}"`);
};
for (const file of readdirSync('output_grammar')) {
  const lesson = file.replace(/\.tsv$/, '');
  if (!file.endsWith('.tsv') || file === 'Verb Charts.tsv' || lesson === 'contrasena_grammar_all') continue;
  for (const line of readFileSync('output_grammar/' + file, 'utf8').split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    const [spanish, label, tags = ''] = line.split('\t');
    const [head, rest] = label.split(' — ');
    const lemma = norm(head.replace(/^-\w+ verbs /i, ''));
    if (!byLemma.has(lemma) || rest === undefined) continue;
    const section = (tags.match(/sections::(\S+)/) || [])[1] || '';
    let m;
    if (rest.startsWith('present participle')) check(file, lemma, 'participles', 0, spanish);
    else if (rest.startsWith('past participle')) check(file, lemma, 'participles', 1, spanish);
    else if (rest === 'tú command (affirmative)') check(file, lemma, 'commands', 0, spanish);
    else if (rest.startsWith('future & conditional stem')) check(file, lemma, 'future', 0, spanish.replace(/-$/, '') + 'é');
    else if ((m = spanish.match(/^Ud\. (.+) Uds\. (.+)$/))) {      // Ud. tenga Uds. tengan
      const neg = /negative/.test(rest) ? s => s.replace(/^no /, '') : s => s;
      check(file, lemma, 'commands', 2, neg(m[1]));
      check(file, lemma, 'commands', 6, neg(m[2]));
    } else if (personIndex(rest) >= 0) {
      let tense = DECK_TENSE[lesson];
      if (tense === BY_SECTION) tense = section.startsWith(lemma + '_') ? section.slice(lemma.length + 1) : undefined;
      if (!tense) { problems.push(`${file}: deck isn't in DECK_TENSE, or section ${section} names no tense`); continue; }
      if (!STEPS.includes(tense)) { problems.push(`${file}: section ${section} names no chart tense`); continue; }
      check(file, lemma, tense, personIndex(rest), spanish);
    }
  }
}
if (problems.length) {
  console.error([...new Set(problems)].join('\n'));
  process.exit(1);
}

// ---------- output ----------
const out = ['#separator:tab', '#html:false', '#tags column:3'];
for (const [lemma, c] of CHARTS)
  for (const step of STEPS)
    (c[step] ?? []).forEach((f, i) => out.push(
      `${f}\t${lemma} — ${(LABELS[step] ?? PERSONS)[i]}\tContrasena::lessons::verb_charts Contrasena::sections::${lemma}_${step}\t`));
writeFileSync('output_grammar/Verb Charts.tsv', out.join('\n') + '\n', 'utf8');
console.log(`verb charts: ${CHARTS.length} verbs, ${out.length - 3} cards; ${compared} forms match other decks`);

// node gen_verb_charts.mjs --print dar ir  -> one line per tense, for proofreading
const printIdx = process.argv.indexOf('--print');
if (printIdx >= 0) {
  const want = process.argv.slice(printIdx + 1);
  for (const [lemma, c] of CHARTS) {
    if (want.length && !want.includes(lemma)) continue;
    console.log('\n' + lemma);
    for (const step of STEPS) if (c[step]) console.log(`  ${step.padEnd(22)} ${c[step].join(', ')}`);
  }
}
