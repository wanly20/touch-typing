# Shark Typing

Touch-typing practice for Year 7 ICT. Students learn the keyboard one or two keys at a
time, then prove they can type them **without looking**: a speed test on random text
and a challenge where something chases them (a shark, or in Space mode a meteor).
New keys only unlock when they win the challenge at the required
speed. That makes hunt-and-peck a dead end. Random text can't be memorised, the
keyboard picture is gone, looking down for every key is too slow, and mashing keys
gets you caught in seconds.

After the letters, Shift, punctuation and numbers come **symbols for code** and three
**Code** lessons where students type short, real programs.

Static site: `index.html`, `css/`, `js/`, `fonts/`. No build step, no server code,
nothing downloaded at runtime. It runs from GitHub Pages or straight from the file
(file:// works, including Chrome Incognito).

## How students use it

1. Open the site and press **Enter** (Continue). Lessons go in order. Locked lessons
   can't be clicked.
2. Each lesson has four steps, which also unlock in order:
   - **Learn**: drills on the new keys. The keyboard picture has two hands on it. The next
     key turns dark, the finger to use goes solid and reaches to it, and a line says the
     same in words. Lessons 1 to 5 start with a short intro on where the hands go (below).
   - **Practise**: random text using every key learnt so far. The keyboard picture
     and the hands fade as they go, and comes back for a moment after a mistake.
   - **Speed test**: random text (mostly made-up words) with **no keyboard picture**.
     It has to be done at the target speed **and** accuracy. The text is new every time.
   - **Challenge**: type about a minute's worth of random strings (later, short garbled
     phrases or lines of code) one at a time. Each correct key pushes the threat back,
     and a wrong key lets it lunge forward. **It speeds up during the round**, so they
     have to keep their pace right to the end. Students pick one of three modes (see
     "Challenge modes" below); passing any mode passes the lesson.
     - **Caught**: they go back to Practise and must finish one practice round before
       a rematch.
     - **Escaped too slowly**: they try again.
     - **Escaped at the target speed**: the next lesson unlocks.
   - **Endless mode** (optional, just for fun): after winning a lesson's challenge, an
     endless run (Endless swim, Endless dive or Hold the line) that keeps getting faster
     until you're caught. The score is 1 point per correct key, and the best run for
     each lesson is kept. It never locks, unlocks or sends anyone back to practise.
3. **Esc** leaves any screen. **Full screen** is in the top bar (or use the Chromebook's
   full-screen key).
4. **Great White** (optional, after the last code lesson): real sentences with
   capitals and punctuation, at 55 WPM and 95% accuracy. It has a practice round and a
   speed test. Passing earns a badge of honour; nothing is locked behind it, and the
   32 lessons count as "all finished" without it.
5. **My progress** has a trophy wall (bronze at the goal, silver at 1.1 times the
   goal, gold at 1.2 times, from the best challenge escape), each lesson's status, best
   speed test, escapes and times caught, and the best endless run. Lessons not started
   yet are folded away. **Show my teacher** is a big-number summary a student can hold
   up (4 + 4 tiles):
   - lessons finished, and a row of dots with the current lesson ringed
   - latest speed test passed (WPM and accuracy) and best speed test
   - challenge escapes and times caught (separate tiles)
   - longest endless run
   - the Great White badge

   It also shows the date and time, so an old screenshot can't be passed off as new.
   It contains no names.

### The order of keys (32 lessons + the optional Great White)

| # | Keys | # | Keys | # | Keys |
|---|------|---|------|---|------|
| 1 | F J (home anchors) | 12 | P V | 23 | 5 6 |
| 2 | D K | 13 | Q X | 24 | Symbols: = + |
| 3 | S L | 14 | Z (alphabet done) | 25 | Symbols: ( ) |
| 4 | A ; (home row done) | 15 | All the letters (real words mixed in) | 26 | Symbols: # " |
| 5 | G H | 16 | Shift (capitals) | 27 | Symbols: - * / |
| 6 | E I | 17 | , . | 28 | Symbols: [ ] : |
| 7 | R U | 18 | ' ? | 29 | Enter (new line), < > |
| 8 | T Y | 19 | 4 7 | 30 | Code 1: variables and print |
| 9 | O N | 20 | 3 8 | 31 | Code 2: lists and if |
| 10 | W M | 21 | 2 9 | 32 | Code 3: for loops |
| 11 | C B | 22 | 1 0 | – | Great White (optional: real sentences) |

The lessons are in `LESSONS` in `js/config.js`. Each key's finger follows the standard
US chart (6 is a right-index key). Capitals and shifted symbols must use the **Shift on
the other hand**: Right Shift for F and #, Left Shift for J, ( ) + * " : < > ?. Using
the wrong Shift counts as an error (`enforceOppositeShift` in the config).

**Symbols and code (lessons 24 to 32).** The suggested grouping was kept, except that
the comma moved out of Symbols 5 because lesson 17 already teaches it. Symbols 4 and 6
add three keys each. Practice text is little code-like pieces built only from keys
already learnt (`a = 1`, `(b + c) * 4`, `# note`, `"hi"`, `x[2:5]`, `n > 7`), and from
lesson 29 some gaps are new lines (Enter, shown as ↵). The Code lessons are short,
real programs (variables and `print`, lists, `if`/`else` with an indent, `for` loops)
with new variable names and numbers every attempt. The app calls them "Code" and never
names the language. `tests/core.test.js` generates a few hundred snippets and checks
every one with a real parser (`python3 -c "import ast,sys; ast.parse(...)"`).
In the Code challenge each string is one line of code (comments are left out).

**Auto-indent (a decision you can flip).** After Enter, the spaces at the start of an
indented line are typed for the student, and they don't count towards speed. To make
students type the indent themselves, set `code: { autoIndent: false }` in
`js/config.js`.

## Hands and the home row

`js/hands.js` holds the hand drawing (original SVG), the key positions, and the intros.
The home row is built up one finger pair at a time, and each intro plays once, before
that lesson's first Learn drill:

| Lesson | Intro |
|---|---|
| 1 | Index fingers on F and J, the bumps (eyes closed), the space bar, then try "F, space, J" |
| 2 | Find the bumps, add the middle fingers (D, K), the home row starts here |
| 3 | Add the ring fingers (S, L) |
| 4 | Add the little fingers (A, ;), the whole home row |
| 5 | Reach to G and H, then come back home |

Students press the keys to move on. Nothing is scored, and a wrong key only gets a
reminder. Only the fingers taught so far are drawn in place. A link on the Learn card
("Where do my hands go?" in lesson 1, "Hands and home row" after that) replays the intros
up to that lesson, and the arrow keys change screen. Intros already seen are kept in
`settings.handIntros`. Students who had progress before the intros existed aren't made
to watch them. Resetting all progress shows them again.

Either thumb is fine for Space. The picture shows the right one, but the app can't tell
which was used and never marks one as wrong.

## Typing rules

- **Wrong key: fix it before moving on.** A wrong key isn't typed. The letter gets a red
  box (a shape, not just a colour), the error counts, and the student presses the
  right key to continue. In Learn and Practise the line under the text says which key
  was pressed. Warnings stay until the next correct key. Backspace does nothing ("Backspace
  is off. Just press the right key."), so there is nothing to delete and no way to type
  ahead past mistakes. Every mistake costs accuracy *and* time.
- **No mashing in the challenge.** After a wrong key, keys are locked for 0.4 s
  (`errorCooldownMs`). A key pressed during the lock is another error (and another
  lunge) and restarts the lock, so mashing keeps you locked while the threat closes
  in. The lock shows on screen in every mode ("Cramp!", "Tangled!", "Jammed!" with a
  striped plate). Also, if fewer than 90% of the last 30 keys were right
  (`rollingAccuracy`, `rollingKeys`), the threat surges at ×1.6 until accuracy
  recovers, endless runs included. Tests check that random or alternating mashers, even
  at 2 to 4 times the target speed, are caught within seconds in every mode and never pass.
- **WPM** = (characters typed ÷ 5) per minute, spaces included, timed from the first key.
  In the challenge the gap between strings counts as a space, and the clock runs from "Go".
  Auto-indent spaces in code don't count.
- **Accuracy** = right keys ÷ all keys pressed (Backspace and ignored keys don't count).
  A fixed mistake still counts as a mistake.
- **Ignored keys**: Shift, Ctrl, Alt, Caps Lock and other modifiers. A key held down
  (auto-repeat) counts once. Characters that aren't on a US keyboard, and letters coming
  from a different keyboard layout, are ignored with a "your keyboard isn't set to US"
  warning. With Caps Lock on, keys are ignored with a warning.
- **No pasting or autocomplete.** There is no text box, and paste and drop are blocked.

## Speed thresholds and why

Everything is in the `CONFIG` object at the top of `js/config.js`:

| Setting | Default |
|---|---|
| Accuracy, every speed test and challenge | **95%** |
| Lesson 1 (F J) | **20 WPM** |
| Lesson 6 (E I) | **26 WPM** |
| Lesson 9 (O N) | **30 WPM** |
| Lesson 14 (Z: full alphabet, random pseudo-words) | **35 WPM** |
| Letter lessons in between | straight lines between those points, by letters known (`letterRamp`) |
| Lesson 15 (all letters, half real words) | **45 WPM** |
| Shift and punctuation lessons | **32 WPM** |
| Number lessons | **26 WPM** |
| Symbols lessons (`symbolRamp`) | **20 → 24 WPM** (placeholder) |
| Code lessons (`codeWpm`) | **22 WPM** (placeholder) |
| Great White (optional, real sentences) | **55 WPM** |
| Challenge (every mode) | starts at the target, ends at **×1.15** the target (`rampTo`) |

**The symbols and code targets are placeholders, to calibrate against Juan's all-out
runs** in the same way the letter targets were: do the lesson flat out, then set the
target at about 83% of that speed.

Every letter lesson: 20, 21, 23, 23, 25, 26, 27, 29, 30, 31, 32, 33, 34, 35 WPM (lessons 1–14).

Why these numbers:

- **Calibrated on a real touch typist.** Juan (a touch typist) escaped the old lesson-14
  shark at 42 WPM and 100% accuracy against a goal of 27, and it felt too easy. The
  targets were raised by about ×1.3, so the full-alphabet target (35) is about 83% of a
  touch typist's 42 WPM on random text. A fluent touch typist passes with a little room
  to spare. Anyone who glances at the keys can't keep up.
- **Made-up words vs random letters.** English-like pseudo-words are typed almost as
  fast as real prose, but truly random letter strings are much slower, because typists
  can't plan them as familiar letter patterns (Shaffer & Hardwick, 1968; Salthouse,
  1986). This app's speed tests use mostly pronounceable made-up words (some random
  clusters). That is close to prose speed, which is why the targets can sit near real
  touch-typing speeds while the text still can't be memorised.
- **Looking costs time on every key.** Self-taught typists can get fast on familiar
  English. Feit, Weir & Oulasvirta (2016) found that experienced non-touch typists could
  match touch typists, but they looked at their hands about twice as much. On new random
  text with no keyboard picture, each key needs a glance down and back. Our estimate is
  roughly half a second to a second per key, which caps a "looker" at about 12–24 WPM.
  Every target from lesson 1 (20 WPM) up is at or above that range.
- **Adults for comparison:** adults average roughly 40–52 WPM on real text (Dhakal et
  al., 2018: about 52 WPM across 168,000 volunteer typists). So 45 WPM on half-real text
  and 55 WPM on sentences (the optional Great White) are adult-typist territory on
  purpose.
- **The shark speeds up.** Each correct key pushes the shark back by the amount that
  exactly matches its *starting* speed at the target WPM (`balance: 1.0`). During the
  round the shark speeds up to ×1.15 the target by the last string (`rampTo`).
  Simulated steady typists, over every lesson:
  - at exactly the target: always eaten, about 85% of the way through
  - at about ×1.03 the target: escapes
  - at ×1.1 the target: always escapes
  - at 80% of the target: eaten well before the end

  Escaping also needs the round's WPM to be at least the target (`wpmFactor`). A round
  is sized to last about 60 seconds at the target speed. An idle swimmer is eaten in
  under 4 seconds, and each wrong key lets the shark lunge.
- **Endless mode:** the threat starts at the target speed and gets 3% faster every
  10 seconds with no cap (`endless.rampPerMinute: 0.18`), so every run ends. A perfect
  typist at ×1.5 the target lasts a few minutes. The Best tile updates live once you
  pass your best.

**These are deliberately high. Watch the first weeks and tune them.**
- To change them for everyone, edit `CONFIG` in `js/config.js`.
- To change them for one student or one Chromebook, use the teacher settings below.
  The multiplier also scales the challenge, endless runs and the Great White.

References:
- Shaffer, L. H., & Hardwick, J. (1968). Typing performance as a function of text.
  *Quarterly Journal of Experimental Psychology*, 20(4).
- Salthouse, T. A. (1986). Perceptual, cognitive, and motoric aspects of transcription
  typing. *Psychological Bulletin*, 99(3).
- Feit, A. M., Weir, D., & Oulasvirta, A. (2016). How we type: movement strategies and
  performance in everyday typing. *CHI 2016*.
- Dhakal, V., Feit, A. M., Kristensson, P. O., & Oulasvirta, A. (2018). Observations on
  typing from 136 million keystrokes. *CHI 2018*.

## Challenge modes (Shark, Scuba, Space)

Students choose a mode in the Challenge step (tiles with pictures; keys ← → or 1 2 3,
Enter starts; the last choice is remembered on that Chromebook). **The modes are only
pictures.** All three draw the same round model (`createRound` in `js/core.js`): the
same random strings in the same order, the same speed, ramp, lunges, idle catch,
lockout, accuracy surge, pass rules and teacher multiplier. A mode gets a frozen
snapshot of the round and can't change it. There are no power-ups, shields, lives,
slow motion or aiming: one target at a time, in a fixed order. Passing any mode passes
the lesson; being caught in any mode sends the student to Practise.
`tests/core.test.js` runs simulated typists at ×0.8, ×1.0, ×1.03 and ×1.1 the target
through every mode (normal and reduced motion, text on objects or on the card) and
checks the outcomes are identical. Results with the current settings: ×0.8 and ×1.0
are always caught, ×1.03 escapes 20 out of 20, ×1.1 always escapes.

- **Shark**: a swimmer racing a shark to the beach. Caught = "CHOMPED!" (cartoon, the
  swimmer fades away; no gore).
- **Scuba**: a diver with an orange tank, fish carrying the text, a cave gate at the
  end. A wrong key puffs the fish up. Caught = a cartoon "BONK!" and the diver tumbles
  away in bubbles (no teeth near people). The reef gets darker in later lessons.
- **Space**: a ship guarding a dome base. Each right key fires a laser and cracks the
  asteroid carrying the text; a wrong key jams the ship. The threat is a big meteor;
  the shield and the gap bar show how close it is. Ship paints (silver at 1.1 times the
  goal, gold at 1.2 times) are cosmetic only.

**Text on objects or card.** By default the text is on the objects (buoys, fish,
asteroids): the active one has a gold ring, the next one is labelled "next", and only
these two are shown. A student can switch to a big prompt card instead (toggle in the
Challenge step, or **Tab** during play; remembered on that Chromebook). Labels are
opaque plates with 28 px monospace text that never rotate or scale, and the active
label never moves while it is being typed.

**Feedback (cosmetic only).** Letter pop, a "10 in a row!" tag, a shake on a wrong key
(not with reduced motion), a red vignette and a warning icon on the gap bar when the
threat is within 25%, a "NEW BEST" ribbon, an escape burst with "+1 lesson unlocked"
and the next lesson's keys. **Sound** is off by default (toggle in the game bar; made on
the spot with WebAudio, no sound files).

## Teacher overrides

Add these to the address. They change **this browser only**. The address is cleaned
afterwards, so students don't see the setting.

| Address | Effect |
|---|---|
| `…/?unlock=all` | Opens every lesson and step (for demos and checking). Also shows **Teacher settings**. |
| `…/?unlock=off` | Locks them again (strict order). Progress is kept. |
| `…/?teacher=1` | Shows the **Teacher settings** button. |
| `…/?teacher=0` | Hides it again and turns unlock off. |

**Teacher settings** has three tools:
- A **speed multiplier** (×0.50 to ×1.50) for every WPM target on that device, for
  example for a student on a learning plan or a Chromebook with a stiff keyboard.
  Accuracy stays the same.
- An unlock-all switch.
- **Reset all progress**, which needs a second click to confirm.

**What students and classmates can see:**
- **Unlock all** shows a loud red "Teacher unlock is on" flag, on the home screen and on
  Show my teacher. A student who found `?unlock=all` could skip lessons, so this flag
  is meant to be noticed.
- **A changed speed multiplier** (up or down) is a discreet adjustment, for example for
  a student on a learning plan. It is never printed on student screens. The only sign
  is a **tiny dot (·) right after the time** on the Show my teacher screen
  ("Shown Tue, 15 Dec, 11:44 am·"). A teacher who knows to look will see it; classmates
  won't notice it. The student's goals on screen are the adjusted ones. To check the
  value, open Teacher settings (`?teacher=1`).

These overrides are hidden, not secure: a student who learns the address could use them.
The unlock flag and the dot are there to catch that.

## Privacy

- **No data leaves the browser.** There are no accounts, names, analytics or network
  requests. No fonts or scripts come from other sites. A Content-Security-Policy blocks
  network connections (`connect-src 'none'`) and only allows the bundled font
  (`font-src 'self'`).
- Progress (which lessons are done, best speeds, settings) is kept only in this
  browser's `localStorage`, under the key `sharkTyping.v1`. Clearing site data, or
  using another Chromebook, starts again.
- If storage is blocked, the app still works but forgets progress when the tab closes,
  and it says so on screen.
- **Show my teacher** only shows numbers on the screen. Nothing is sent anywhere.
- This repo is public. Never add student names, results or other private material.

## Accessibility

- Everything works from the keyboard: Enter starts, Esc goes back, and Tab moves
  between buttons. On result screens Space does nothing, so a stray space after the
  last letter can't press a button.
- The app respects **prefers-reduced-motion**: no bobbing, waves, pops, shakes or
  glides. Only the threat still moves, because its position is the game.
- Focus ring: a dark outline with a gold halo on every button.
- The finger to use is shown by position, not by colour: it goes solid and its tip lands
  on the key, while the other fingers stay faint. The hint under the text says it in words.
  The drawing is hidden from screen readers. With reduced motion the finger switches
  without moving. The next space in the text shows a low bracket, not an empty gap.
- The text box keeps the current line on row 1 or 2 (no jumping), word gaps are wide,
  ligatures are off, and labels are in sentence case (no all caps).
- Large monospace text in **Atkinson Hyperlegible Mono** (see "Font" below), with the
  system monospace fonts as a fallback. The layout fits 1366×768, and a Chromebook
  window with browser bars (about 1366×650).

## Font

The typing text uses **Atkinson Hyperlegible Mono** by the Braille Institute, designed
to tell similar characters apart (0 O, l 1 I). It is bundled in `fonts/` (one variable
WOFF2 file covering regular and bold, about 26 KB) with its licence, `fonts/OFL.txt`
(SIL Open Font License 1.1, which allows bundling it in this public repo).
Source: the google/fonts repository,
`https://github.com/google/fonts/tree/main/ofl/atkinsonhyperlegiblemono`
(`AtkinsonHyperlegibleMono[wght].ttf`, converted to WOFF2 with `woff2_compress`).
Upstream project: `https://github.com/googlefonts/atkinson-hyperlegible-next-mono`.
If it ever fails to load, the app falls back to Cousine (on ChromeOS) or the system
monospace font.

## Files

| File | What it is |
|---|---|
| `js/config.js` | **Thresholds and lesson order**: the only file to edit for tuning |
| `js/words.js` | Common English words, used only once all their letters are known |
| `js/sentences.js` | Sentences and sentence parts for the Great White challenge |
| `js/code.js` | Code lessons: templates for short, valid programs |
| `js/core.js` | Logic, no DOM: text generator, WPM and accuracy, the round model (every mode), unlock rules, trophies, storage |
| `js/modes.js` | The three challenge pictures (Shark, Scuba, Space), drawn in SVG; renderers only |
| `js/sound.js` | Optional sound effects (WebAudio, off by default) |
| `js/app.js` | Screens and keyboard picture |
| `fonts/` | Atkinson Hyperlegible Mono (WOFF2) and its licence |
| `tests/core.test.js` | Unit tests: `node tests/core.test.js` |
| `tests/e2e.cjs` | Headless walk-through with screenshots (needs `playwright-core` and Chromium): `NODE_PATH=<folder with playwright-core> node tests/e2e.cjs <screenshot dir>` |
