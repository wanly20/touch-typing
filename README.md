# Shark Typing

Touch-typing practice for Year 7 ICT. Students learn the keyboard one or two keys at a
time, then prove they can type them **without looking**: a speed test on random text
and a shark that chases them. New keys only unlock when they escape the shark at the
required speed. That makes hunt-and-peck a dead end. Random letters can't be memorised,
the keyboard picture is gone, and looking down for every key is too slow to keep the
shark away.

Static site: `index.html`, `css/`, `js/`. No build step, no server code, nothing
downloaded at runtime. It runs from GitHub Pages or straight from the file.

## How students use it

1. Open the site and press **Enter** (Continue). Lessons go in order. Locked lessons
   can't be clicked.
2. Each lesson has four steps, which also unlock in order:
   - **Learn**: drills on the new keys. An on-screen keyboard shows each finger's colour,
     the next key lights up, and a line tells them which finger and which way to reach.
   - **Practise**: random text using every key learnt so far. The keyboard picture
     fades as they go, and comes back for a moment after a mistake.
   - **Speed test**: random text (mostly made-up words) with **no keyboard picture**.
     It has to be done at the target speed **and** accuracy. The text is new every time.
   - **Shark**: type about a minute's worth of random strings (later, short garbled
     phrases) as they appear. Each correct key pushes the shark back, and a wrong key
     lets it lunge forward. **The shark speeds up during the round**, so they have to
     keep their pace right to the end.
     - **Eaten**: they go back to Practise and must finish one practice round before they
       can face the shark again.
     - **Escaped too slowly**: they try again.
     - **Escaped at the target speed**: the next lesson unlocks.
   - **Keep swimming** (optional, just for fun): after escaping a lesson's shark, an
     endless run where the shark keeps speeding up until it catches you. The score is
     metres swum (1 metre per correct key), and the best run for each lesson is kept.
     It never locks, unlocks or sends anyone back to practise.
3. **Esc** leaves any screen. **Full screen** is in the top bar (or use the Chromebook's
   full-screen key).
4. **Great White** (optional, after the last numbers lesson): real sentences with
   capitals and punctuation, at 55 WPM and 95% accuracy. It has a practice round and a
   speed test. Passing earns a badge of honour; nothing is locked behind it, and the
   23 lessons count as "all finished" without it.
5. **My progress** shows each lesson's status, best speed test, shark escapes, times
   eaten, and the best Keep swimming run. It also shows the Great White badge.
   **Show my teacher** is a big-number summary a student can hold up:
   - lessons finished
   - latest and best speed test, with accuracy
   - shark escapes and times eaten
   - longest Keep swimming run
   - the Great White badge

   It also shows the date and time, so an old screenshot can't be passed off as new.
   It contains no names.

### The order of keys (23 lessons + the optional Great White)

| # | Keys | # | Keys | # | Keys |
|---|------|---|------|---|------|
| 1 | F J (home anchors) | 9 | O N | 17 | , . |
| 2 | D K | 10 | W M | 18 | ' ? |
| 3 | S L | 11 | C B | 19 | 4 7 |
| 4 | A ; (home row done) | 12 | P V | 20 | 3 8 |
| 5 | G H | 13 | Q X | 21 | 2 9 |
| 6 | E I | 14 | Z (alphabet done) | 22 | 1 0 |
| 7 | R U | 15 | All the letters (real words mixed in) | 23 | 5 6 |
| 8 | T Y | 16 | Shift (capitals) | – | Great White (optional: real sentences) |

The lessons are in `LESSONS` in `js/config.js`. Each key's finger follows the standard
US chart (6 is a right-index key). Capitals must use the **Shift on the other hand**:
Right Shift for F, Left Shift for J. Using the wrong Shift counts as an error
(`enforceOppositeShift` in the config).

## Typing rules

- **Wrong key: fix it before moving on.** A wrong key isn't typed. The letter turns red,
  the error counts, and the student presses the right key to continue. Backspace does
  nothing (a message explains this), so there is nothing to delete and no way to type
  ahead past mistakes. Every mistake costs accuracy *and* time.
- **WPM** = (characters typed ÷ 5) per minute, spaces included, timed from the first key.
  In the shark round the gap between words counts as a space, and the clock runs from "Go".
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
| Accuracy, every speed test and shark round | **95%** |
| Lesson 1 (F J) | **20 WPM** |
| Lesson 6 (E I) | **26 WPM** |
| Lesson 9 (O N) | **30 WPM** |
| Lesson 14 (Z: full alphabet, random pseudo-words) | **35 WPM** |
| Letter lessons in between | straight lines between those points, by letters known (`letterRamp`) |
| Lesson 15 (all letters, half real words) | **45 WPM** |
| Shift and punctuation lessons | **32 WPM** |
| Number lessons | **26 WPM** |
| Great White (optional, real sentences) | **55 WPM** |
| Shark | starts at the target, ends at **×1.15** the target (`rampTo`) |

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
- **Keep swimming:** the shark starts at the target speed and gets 15% faster every
  minute (`endless.rampPerMinute`), so everybody is caught eventually. A typist at ×1.3
  the target lasts a couple of minutes.

**These are deliberately high. Watch the first weeks and tune them.**
- To change them for everyone, edit `CONFIG` in `js/config.js`.
- To change them for one student or one Chromebook, use the teacher settings below.
  The multiplier also scales the shark, Keep swimming and the Great White.

References:
- Shaffer, L. H., & Hardwick, J. (1968). Typing performance as a function of text.
  *Quarterly Journal of Experimental Psychology*, 20(4).
- Salthouse, T. A. (1986). Perceptual, cognitive, and motoric aspects of transcription
  typing. *Psychological Bulletin*, 99(3).
- Feit, A. M., Weir, D., & Oulasvirta, A. (2016). How we type: movement strategies and
  performance in everyday typing. *CHI 2016*.
- Dhakal, V., Feit, A. M., Kristensson, P. O., & Oulasvirta, A. (2018). Observations on
  typing from 136 million keystrokes. *CHI 2018*.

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
  network connections (`connect-src 'none'`).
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
- The app respects **prefers-reduced-motion**: no bobbing, waves or chomp animation.
  The shark still moves, because its position is the game.
- System fonts only. Large monospace text. The layout fits 1366×768, and a Chromebook
  window with browser bars (about 1366×650).

## Files

| File | What it is |
|---|---|
| `js/config.js` | **Thresholds and lesson order**: the only file to edit for tuning |
| `js/words.js` | Common English words, used only once all their letters are known |
| `js/sentences.js` | Sentences and sentence parts for the Great White challenge |
| `js/core.js` | Logic, no DOM: text generator, WPM and accuracy, shark model, unlock rules, storage |
| `js/app.js` | Screens, keyboard picture, shark scene (drawn in SVG, no image files) |
| `tests/core.test.js` | Unit tests: `node tests/core.test.js` |
| `tests/e2e.cjs` | Headless walk-through with screenshots (needs `playwright-core` and Chromium): `NODE_PATH=<folder with playwright-core> node tests/e2e.cjs <screenshot dir>` |
