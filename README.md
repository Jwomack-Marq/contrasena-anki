# Contraseña → Anki / Flashcards

## For classmates

Open **<https://jwomack-marq.github.io/contrasena-anki/>** on your phone or laptop. That's it; no account, nothing to download.

- **How to use:** the app shows a short guide the first time; reopen it any time with **How to use** at the top.
- **Install it like an app** and it works offline. On Android or a computer, tap **Install app** at the top. On an iPhone, open it in Safari, then Share → *Add to Home Screen*. Android users can also download the **[Android app](https://github.com/Jwomack-Marq/contrasena-anki/releases/latest/download/contrasena-flashcards.apk)** (Android asks you to allow the install, since it isn't from the Play Store; new units show up without reinstalling).
- **Sharing it with the class:** [share.html](https://jwomack-marq.github.io/contrasena-anki/share.html) is a page with a QR code and the install steps, made to be projected. **Share app** on a computer opens it.
- **Verb Charts** (top of the Conjugation tab) gives you one of the 35 verbs from the class verb list and has you write its whole chart in order: present, imperfect, preterite, future, conditional, then the subjunctive, commands and perfect tenses. **Options → Verb Charts deck** leaves out the subjunctive, commands, or participles and perfects.
- **✓ Know it** hides cards you've mastered. Wrong answers in Typing and Conjugation modes are remembered, and **★ Cards I've missed** in the section list reviews only those.
- Your hidden cards and misses are saved **on your device only**. To move them to another device, use **Options → Export progress / Import progress**.

---

Tooling around the Contraseña Spanish vocabulary lessons:

- **[grab_all.mjs](grab_all.mjs)** — bulk-downloads lesson data from the Contraseña S3 bucket and writes Anki-compatible TSVs (raw `output_full/u*_*.tsv` + a combined file; see *Deck naming* below).
- **[backfill_audio.mjs](backfill_audio.mjs)** — fills the audio column of the ADA vocab decks (`output_pdfs/`) with Contraseña's real pronunciation MP3s (see *Audio pipeline* below). **Currently dormant** — the decks it fed were retired in the deck cleanup.
- **[bookmarklet.js](bookmarklet.js) / [bulk_bookmarklet.js](bulk_bookmarklet.js) / [install.html](install.html)** — browser bookmarklets for one-off / bulk exports on a Contraseña show_hide page.
- **[index.html](index.html)** — installable flashcard PWA (Spanish drill app) with all current TSVs bundled inline.
- **[build_flashcards.mjs](build_flashcards.mjs)** — re-bundles every `*.tsv` in the repo into `index.html` and stamps a fresh cache version into `service-worker.js`.
- **[build_site.mjs](build_site.mjs)** — copies just the files the live site needs into `_site/` for the Pages deploy (see *Deploying*).
- **[make_icons.mjs](make_icons.mjs)** — renders `icon.svg` to the PNG icons phones need and writes `qr.svg` for [share.html](share.html). The outputs are committed; re-run it only if the icon or URL changes, and on Windows, since the "C" is drawn in Segoe UI.
- **[android/twa-manifest.json](android/twa-manifest.json)** — the Android app's definition (see *Android app*).

## Use the flashcard app

Live site: **<https://jwomack-marq.github.io/contrasena-anki/>**

### Install on Android

1. Open the URL in Chrome.
2. Tap **Install app** at the top of the app (or menu ⋮ → **Install app**).
3. Launch from the home-screen icon. It opens full-screen, works offline once cached.

### Install on iPhone

1. Open the URL in Safari.
2. Share → **Add to Home Screen**. (**Install app** in the app shows these steps.)

### Install on desktop (Chrome / Edge)

1. Open the URL.
2. Click **Install app** at the top of the app, or the install icon in the URL bar.
3. The app opens in its own window. Pin to taskbar / dock if you want.

### Settings and progress persist

Everything lives in `localStorage` on each device; nothing leaves it.

| Key | Holds |
|---|---|
| `contrasena-flashcards:setup-v1` | last-used deck, section, direction, chunk, mode, options |
| `contrasena-flashcards:hidden-v1` | cards/verbs hidden with **✓ Know it** |
| `contrasena-flashcards:stats-v1` | `{miss, streak}` per card that was ever missed; a card counts as *missed* until it is right twice in a row |
| `contrasena-flashcards:help-seen-v1` | the how-to guide was closed |

**How cards are identified.** A card is keyed by lesson + section + Spanish + English (direction-independent); a drill verb by lesson + section. A Verb Charts verb is hidden as a whole (lesson + `verb:` + infinitive), but its misses are kept per tense, so **★ Verbs I've missed** walks only the tenses you got wrong. The key never mentions the deck file, so the combined decks (`All Units Vocab.tsv`, `contrasena_grammar_all.tsv`) share keys with the per-unit decks: hiding a card in one hides it in the other. If a card's text is corrected, its old hidden/missed state no longer applies to it.

Only the first answer to a card in a session is recorded. Without that, looping a set would let a miss clear itself seconds after the answer was shown.

**Options → Export progress** downloads all of this as JSON, and **Import progress** replaces a device's progress with such a file. Imported setup values are whitelisted (`sanitizeSetup`), because they end up inside `querySelector` strings.

## Deck naming

Vocabulary covers **units 1-24**. `output_full/` holds exactly **one** TSV per deck, named
the way it appears in the app: `Unit 3 Vocab 1.tsv`, `Unit 11 Vocab 2.tsv`, plus named
extras (`Unit 2 Classroom Phrases.tsv`, `Unit 4 Pronunciation.tsv`, `Unit 8
Connectors.tsv`, `Unit 13 Time Expressions.tsv`, `Unit 16 Abbreviations.tsv`, `Unit 17
Subjunctive Verbs.tsv`) and the combined `All Units Vocab.tsv`.

Units 19-24 are laid out differently in the textbook: one main list per unit instead of
two, plus a short *Palabras útiles para entender el texto* list for the unit's reading.
So each has `Unit N Vocab.tsv` and `Unit N Reading Words.tsv`. Unit 23 has no reading
deck, because its reading words are already in its main list.

[grab_unit_vocab.mjs](grab_unit_vocab.mjs) builds those 11 decks from two sources, row by
row. The **text** comes from the ADA page, and from the unit PDF for the reading words.
The **audio** comes from the show_hide API. The API's text uses a compact notation,
`alejar(se) de (la familia / los amigos)`, that typing mode can't grade. The ADA text
spells every variant out (`alejar de / alejarse de / …`), and typing mode accepts any one
of them. The script checks that each pair's words match, and refuses to write while a
pair is neither fixed (`FIXES`) nor reviewed (`REVIEWED`).

`Unit 17 Subjunctive Verbs.tsv` is hand-written from the class handout *Usos del
subjuntivo*: every trigger word on it (*dudoso, mandar, ojalá, negar…*), once each,
sectioned by the handout's groups, verbs as infinitives. Its rows are also in `All Units
Vocab.tsv` (after the other Unit 17 rows); edit both together.

Each lesson used to exist three times over — a v1 scrape, a v2 scrape, and a PDF scrape
in `output_pdfs/`. The **v2 scrape won**: the v1 files carried section headings as fake
vocab rows and put digits on the Spanish side of the numbers deck. Unit 3 existed only in
`output_pdfs/`, so it was moved into `output_full/` and kept (its Vocab 1 has no audio).

The unit filter in the app reads the `Contrasena::lessons::` tag inside each file, **not**
the filename, so renaming a deck is safe; the tags still carry the original lesson ids.

Every vocab deck carries real audio except **Unit 3 Vocab 1** and **Unit 16
Abbreviations**, which fall back to browser text-to-speech. **Unit 17 Subjunctive Verbs**
is mostly text-to-speech: only the 10 words with a recording of the identical Spanish in
another unit's deck (*fácil, creer, saber…*) reuse that MP3.

The show_hide API text is occasionally mistyped where the ADA pages are correct (e.g.
`dorado/dorado`, `sencillo/secilla`, `comprometido/compremetida`). Units 14-18 were
diffed word-for-word against the ADA pages on import and eight such typos were repaired.
Re-scraping those units will reintroduce them — re-check before shipping a refresh.
Units 19-24 never take text from the API, so its typos there (five) don't reach the decks.

## Refresh the data

Whenever you want to pull new lessons or fix the bundle:

```bash
node grab_all.mjs --ids output_full/found_ids.txt --out ./output_full   # re-fetch API decks
node grab_unit_vocab.mjs         # units 19-24 vocab (ADA text + API audio); --dry-run to preview
node gen_conjugation_decks.mjs   # regenerate the hand-authored grammar decks
node gen_verb_charts.mjs         # regenerate Verb Charts (cross-checks every other deck)
node build_flashcards.mjs        # bundle TSVs into index.html + stamp service-worker.js
npm test                         # the deploy runs this too, and refuses to publish on failure
git add -A && git commit -m "refresh content" && git push
```

> **Heads-up:** `grab_all.mjs` writes raw `u<unit>_<nn>_<nn>.tsv` names and its own combined
> file. After a re-fetch you must re-apply the friendly names (keeping the `v2` variant of
> each pair, deleting the rest) and rebuild `All Units Vocab.tsv` by concatenating the
> `Unit *.tsv` files — otherwise the app's library shows duplicates again. The unit
> 19-24 ids are commented out in `found_ids.txt` for this reason: `grab_unit_vocab.mjs`
> owns those decks and their rows in `All Units Vocab.tsv`.

## Audio pipeline (dormant)

> **State:** this pipeline no longer runs. It existed to add audio to the ADA decks in
> `output_pdfs/`, and those were deleted as duplicates in the deck cleanup. Both of its
> deck-discovery patterns (`output_pdfs/u<n>_v<n>.tsv` and the `output_full/*v2.tsv`
> groundtruth) now match zero files, so `--build-map` / `--apply` are silent no-ops.
> Nothing is lost: the audio it produced is already written into the surviving decks and
> **[audio_map.txt](audio_map.txt)** still holds every word → MP3 mapping. To revive it you
> would re-run `grab_vocab_html.mjs` (which recreates `output_pdfs/`) and widen the
> groundtruth filename filter in `loadDecks()` to accept the friendly deck names — the
> row tags it joins on are unchanged, only the filenames moved.

How it worked: the ADA vocab pages carry no audio, but Contraseña's pronunciation MP3s live
on S3. `backfill_audio.mjs` maintains **[audio_map.txt](audio_map.txt)** (word → MP3 URL,
with a `source` provenance column) and writes it into the 4th column of `output_pdfs/*.tsv`:

- `groundtruth` rows are copied from the show_hide API decks (`output_full/*v2.tsv`),
  which match the ADA decks row-for-row — every unit except u3 is covered this way.
- `inferred` rows (u3_v2, now **Unit 3 Vocab 2**) come from positional inference over the
  S3 file naming scheme, gated by a strict file-count check plus a size/syllable sanity
  check. **Listen to [audio_review.html](audio_review.html) before trusting newly inferred
  rows** — if a deck sounds wrong, delete its rows from `audio_map.txt` and re-run `--apply`.
- u3_v1 (now **Unit 3 Vocab 1**) has no recoverable recordings (the API lesson is gone and
  the file count is ambiguous); the app speaks those cards with browser text-to-speech
  instead. It is the only deck in the app with no real audio.

```bash
npm run backfill        # rebuild audio_map.txt + audio_review.html (probes S3, uses audio_probe_cache.json)
npm run backfill:apply  # write the map into output_pdfs/*.tsv (idempotent)
```

Cards that still lack a URL fall back to synthesized Spanish speech in the app
(marked with a dotted play button).

### If audio stops working mid-set

Press **⟲ Reset audio** at the bottom of the study screen (or the `A` key). It rebuilds the
audio player and leaves your deck, set, and position untouched — unlike reloading the page,
which reshuffles everything.

The app keeps exactly **one** `<audio>` element and releases it (`removeAttribute('src')` +
`load()`) between cards. That matters: a `new Audio()` per card leaked a media resource
every play, and Android caps how many a tab may hold, so playback died partway through a
set with `MediaError` code 3. If a play does fail, recovery escalates cheapest-first —
rebuild the player and retry, and only if that fails evict the cached MP3 and retry from
the network.

## Verb meanings in the conjugation drill

Each drillable infinitive has an English meaning in the `VERB_GLOSS` table in
[index.html](index.html). In the drill, tap the **meaning?** line under the verb (or press
`M`) to reveal it; it hides again on the next verb. Tick *Conjugation: show verb meaning*
in Options to have every verb start revealed instead.

[test_verb_gloss.mjs](test_verb_gloss.mjs) fails if any verb in `output_grammar/*.tsv`
lacks a gloss, or if a gloss exists for a verb in no deck — so adding or removing a verb
from a deck requires the matching `VERB_GLOSS` edit.

## Hand-authored grammar decks

[gen_conjugation_decks.mjs](gen_conjugation_decks.mjs) writes every grammar deck that isn't scraped. Besides the review drills for units 7, 12, 13 and 16, these:

| Deck | Tab | What it drills |
|---|---|---|
| `grammar_15_participles.tsv` | Grammar | infinitive → past participle: regular, the textbook's irregular list, compounds (*descrito, expuesto*), accented *-ído* |
| `grammar_15_participle_agreement.tsv` | Grammar | participles as adjectives (*las ventanas ___* → *cerradas*) |
| `grammar_15_present_perfect.tsv` / `grammar_15_past_perfect.tsv` | Conjugation | full paradigms (*he hablado*, *había hablado*), built as haber + participle |
| `grammar_15_perfect_in_context.tsv` | Grammar | fill-in sentences mixing both tenses |
| `grammar_17_Subjunctive.tsv` | Conjugation | present subjunctive of all 19 verbs on the textbook's 17-2 page: regular models, the six irregulars (*dé, vaya, sea, haya, esté, sepa*), -car/-gar/-zar spelling changes, stem-changers (-ar/-er and -ir) and irregular-yo verbs; each tagged with its group |
| `grammar_17_Subjunctive_or_Indicative.tsv` | Grammar | from the handout *Usos del subjuntivo*: a trigger phrase with the verb blanked (*ser — No creo que ___ verdad.*) → `subjuntivo / sea`; typing either the mood or the form counts. All 11 indicative triggers, each beside a close subjunctive one (*Creo que* / *No creo que*), plus *ojalá, tal vez, quizá* and three each of wanting and feelings. Forms are derived from the present and subjunctive tables |
| `grammar_19_ser_estar.tsv` | Conjugation | ser and estar in the five tenses of page 19-1 (present, imperfect, preterite, future, conditional), one paradigm per verb and tense |
| `grammar_19_ser_estar_meanings.tsv` | Grammar | 19-1's adjectives that change meaning: *listo — to be ready* → `estar listo / estar lista` |
| `grammar_19_preterite_imperfect_meanings.tsv` | Grammar | 19-2's conocer, saber, poder, querer: *conocer — I met* → `pretérito / conocí`; typing the tense or the form counts |
| `grammar_20_present.tsv` | Conjugation | all 24 verbs in page 20-1's tables, tagged with the page's group (regular, stem change, irregular yo, irregular yo and stem change, irregular) |
| `grammar_20_object_pronouns.tsv` | Grammar | 20-2's direct and indirect object pronouns, and le/les becoming se (*le + lo* → `se lo`) |
| `grammar_21_subjunctive_triggers.tsv` | Grammar | 21-1's table: *dudar — to doubt* → `subjuntivo`, *creer — to believe* → `indicativo` |
| `grammar_21_adverbial_conjunctions.tsv` | Grammar | 21-2's conjunctions, headed by the mood they take: *siempre subjuntivo — unless* → `a menos que` |
| `grammar_22_gustar_verbs.tsv` | Grammar | 22-1's sixteen verbs like gustar: *to bore* → `aburrir` |
| `grammar_22_past_subjunctive.tsv` | Conjugation | past subjunctive, -ra forms only (as the textbook says): trabajar, page 22-2's table, and querer and poder from its polite requests; built from the preterite *ellos* form |
| `grammar_23_comparatives.tsv` | Grammar | 23-1's irregular comparatives (*mejor, peor, mayor, menor*), superlatives, and patterns (*as + adjective + as* → `tan ... como`; typing ignores the dots) |
| `grammar_23_relative_pronouns.tsv` | Grammar | 23-2's relative pronouns with when to use each: *whose* → `cuyo / cuya / cuyos / cuyas` |
| `grammar_24_reflexive_present.tsv` | Conjugation | conectarse, acostarse, despertarse, lavarse with their pronouns (*me acuesto*) |
| `grammar_24_reflexive_verbs.tsv` | Grammar | 24-1's reciprocal verbs, verbs of change, and verbs whose meaning changes (*ir — to go; used reflexively: to leave* → `irse`) |

Two unit 19-24 topics have no list on their page to make cards from, so they have no deck: the uses of *se* (24-2) and adjective clauses (the first half of 21-2).

The generator checks its own output: agreement answers must be the participle with the right ending, and every sentence answer must be a real form of its tense. Labels must read `verb — rest` with one dash, because the app takes the verb from before it. A list card's text after the dash may not start with a subject pronoun (the app would read it as a conjugation row), and its answer may not contain a comma (typing mode splits answers on commas). A section headed by a label instead of a verb (*objeto directo*, *como gustar*) has to be listed in `NOT_A_VERB` in [test_verb_gloss.mjs](test_verb_gloss.mjs).

When one verb appears in several paradigms, the section name carries the tense (`hablar_past_perfect`). The drill shows it as a tag under the infinitive and in the verb list; paradigms still identical after that get the lesson added ("Unit 16 · Grammar 1").

Grammar-tab decks open in **En → Sp**, so you see the clue and type the Spanish.

> **Hand fix to re-apply after a grammar re-scrape:** `grammar_15_2` (and its rows in `contrasena_grammar_all.tsv`) puts haber's present and imperfect in one `haber` section, which the drill interleaved as yo/yo/tú/tú…. They were split by hand into `haber_present` and `haber_imperfect`. Re-running `grab_grammar.mjs` undoes this.
>
> It would also bring back the scraped `grammar_17_2.tsv` (3 models + 6 irregulars), which `grammar_17_Subjunctive.tsv` replaces. Delete it and re-run `gen_conjugation_decks.mjs`, which swaps the 17-2 rows in `contrasena_grammar_all.tsv` for its own.

### Verb Charts

[gen_verb_charts.mjs](gen_verb_charts.mjs) writes `output_grammar/Verb Charts.tsv`: the 35 verbs of the class handout *Lista de verbos conjugados* (3 regular, 19 irregular, 13 stem- or spelling-changing), each as 11 paradigms in lesson `verb_charts`, sectioned `<verb>_<tense>`. The tenses run present, imperfect, preterite, future, conditional, present subjunctive, imperfect subjunctive, commands (7 rows: affirm. tú … Uds.), participles (*-ndo* and past), present perfect, past perfect. haber and poder have no commands, as in the handout.

The forms are **derived, not typed out**: regular endings plus each verb's irregularities (yo form, stem change, strong preterite, future stem, tú command, participles). The generator then compares every form that another deck also teaches (present, preterite, imperfect, future, conditional, both subjunctives, participles, gerunds, tú and formal commands: 1,185 forms) and refuses to write the deck on any disagreement. A new deck with person labels must be added to its `DECK_TENSE` table. A deck holding several tenses (`grammar_15_2`, `grammar_19_ser_estar`) is marked `BY_SECTION` there instead, and each verb's section names its tense (`ser_preterite`). `node gen_verb_charts.mjs --print dar ir` prints charts one line per tense for proofreading.

Two misprints in the handout are corrected: oír preterite vosotros *oístes* → *oísteis*, and the producir vosotros command *prudicid* → *producid*. reír accepts both *rio/rió* and *riais/riáis*.

In the app, a Verb Charts session walks one verb through its tenses (Check, then **Next tense →**), shows a chip per tense, and after the last one a summary for the verb before **Next verb →**. The steps live in `CHART_STEPS` in [index.html](index.html), and [test_progress.mjs](test_progress.mjs) fails if they drift from the generator's `STEPS`. A negative command row accepts the verb with or without its *no*.

## Deploying

Every push to `main` runs [.github/workflows/static.yml](.github/workflows/static.yml): `npm ci`, `npm test`, `node build_site.mjs`, then publish `_site/` to GitHub Pages. A failing test blocks the deploy, so classmates never get a broken build. `npm test` includes `node build_flashcards.mjs --check`, which fails if a TSV changed without `index.html` being rebuilt (the workflow publishes the committed `index.html`; it does not build).

Only the files listed in `SITE_FILES` in [build_site.mjs](build_site.mjs) are published. Before it existed the whole checkout went up, including the `node_modules` that `npm ci` had just installed (~73 MB), and a publish timed out. A new asset has to be added to that list: the script fails if a page, the service worker's `ASSETS` or the manifest's `icons` point at a file that isn't on it.

The repo is public, so Pages and Actions cost nothing here and don't count against the account's Actions minutes.

GitHub Pages publishes within a minute. Pages are fetched network-first, so the next open while online gets the new build. The new service worker then reloads the page once.

## Android app

`contrasena-flashcards.apk` is a [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity): a thin Android shell, built by Google's Bubblewrap, that opens the live site full-screen. It loads the site like Chrome does, so new decks reach it without a rebuild. Progress is shared with Chrome on the same phone and survives uninstalling the app.

- **Build:** Actions → *Build Android app* → Run workflow ([android.yml](.github/workflows/android.yml)). It attaches the APK to a release tagged `android-v<appVersionCode>`. Rebuild only when [android/twa-manifest.json](android/twa-manifest.json) changes, and bump `appVersionCode` first, or phones won't take the update.
- **Signing key:** `C:\Users\3536womackj\contrasena-android-signing\` (deliberately outside the repo; its `README.txt` explains each file). It reaches the workflow as the secrets `ANDROID_KEYSTORE_B64` and `ANDROID_KEYSTORE_PASSWORD`. If the key is lost, a new APK can't update installed copies.
- **Full-screen:** Android only drops the browser address bar if `https://jwomack-marq.github.io/.well-known/assetlinks.json` lists the key's SHA-256 fingerprint. That file has to be at the domain root, so it lives in the separate [jwomack-marq.github.io](https://github.com/Jwomack-Marq/jwomack-marq.github.io) repo, not here.

## Enabling GitHub Pages (one-time)

Repo Settings → Pages → Source: **GitHub Actions**. The workflow above does the rest; the first publish takes about a minute.

## Local testing

```bash
python -m http.server 8000
# open http://localhost:8000
```

Service workers only register on http(s) origins, so double-clicking `index.html` from the filesystem skips PWA features (file is still fully functional otherwise).
