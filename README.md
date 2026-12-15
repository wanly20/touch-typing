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
   - **Shark**: type about 45 seconds' worth of random strings (later, short garbled phrases) as they appear.
     Each correct key pushes the shark back, and a wrong key lets it lunge forward.
     - **Eaten**: they go back to Practise and must finish one practice round before they
       can face the shark again.
     - **Escaped too slowly**: they try again.
     - **Escaped at the target speed**: the next lesson unlocks.
3. **Esc** leaves any screen. **Full screen** is in the top bar (or use the Chromebook's
   full-screen key).
4. **My progress** shows each lesson's status, best speed test, shark escapes and times eaten.
   **Show my teacher** is a big-number summary a student can hold up: lessons finished,
   latest and best speed test, accuracy, escapes and times eaten. It also shows the date
   and time, so an old screenshot can't be passed off as new. It contains no names.

### The order of keys (23 lessons)

| # | Keys | # | Keys | # | Keys |
|---|------|---|------|---|------|
| 1 | F J (home anchors) | 9 | O N | 17 | , . |
| 2 | D K | 10 | W M | 18 | ' ? |
| 3 | S L | 11 | C B | 19 | 4 7 |
| 4 | A ; (home row done) | 12 | P V | 20 | 3 8 |
| 5 | G H | 13 | Q X | 21 | 2 9 |
| 6 | E I | 14 | Z (alphabet done) | 22 | 1 0 |
| 7 | R U | 15 | All the letters (real words mixed in) | 23 | 5 6 |
| 8 | T Y | 16 | Shift (capitals) | | |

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
| Lesson 1 (F J) | **15 WPM** |
| Letter lessons 2–14 | rise in a straight line with the number of letters known |
| Lesson 14 (Z: full alphabet, random pseudo-words) | **27 WPM** |
| Lesson 15 (all letters, half real words) | **30 WPM** |
| Shift and punctuation lessons | **25 WPM** |
| Number lessons | **20 WPM** |

In between, lesson 4 is 18 WPM, lesson 6 is 20, lesson 9 is 23 and lesson 11 is 25.

Why these numbers:

- **Random text removes the shortcuts.** Skilled typists slow down a lot when prose is
  replaced by random letters, because they can no longer type familiar words as chunks
  (Salthouse, 1986). So 27 WPM on random pseudo-words is a much harder bar than 27 WPM
  on sentences, roughly like a typical school "fluent" prose speed.
- **Looking costs time on every key.** Self-taught typists can get fast on familiar
  English. Feit, Weir & Oulasvirta (2016) found that experienced non-touch typists
  could match touch typists, but they looked at their hands about twice as much.
  Familiar words are exactly where that works. On random text with no keyboard picture,
  each key needs a glance down and back. Our estimate is roughly half a second to a
  second per key, which caps a "looker" at about 12–24 WPM. The targets from lesson 9
  onward (23+ WPM) are set above that range.
- **Early lessons are about habits, not speed.** With 2–4 keys, anyone can be fast, so
  15–17 WPM mostly checks that fingers stay on F and J and accuracy stays at 95%. The
  bar rises by about half a WPM per new letter, so it climbs gently.
- **Adults for comparison:** a study of 168,000 online typists averaged about 52 WPM on
  real sentences (Dhakal et al., 2018). Year 7 students typically type well under that.
  30 WPM on half-random text is a high but reachable goal after a term of practice.
- **The shark uses the same target.** At exactly the target speed the shark holds its
  distance (`balance: 1.0`). Slower and it creeps closer: typing at around 80% of the target or slower, or making a
  string of mistakes, usually gets you eaten before the round ends. Escaping only unlocks the next
  lesson if the round's WPM is at least the target (`wpmFactor`).

**These are deliberately high. Watch the first weeks and tune them.**
- To change them for everyone, edit `CONFIG` in `js/config.js`.
- To change them for one student or one Chromebook, use the teacher settings below.

References:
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

If the multiplier isn't ×1.00, or unlock is on, the **Show my teacher** screen and the
home screen say so in red.

These overrides are hidden, not secure: a student who learns the address could use them.
The red flags on the Show my teacher screen are there to catch that.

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
| `js/core.js` | Logic, no DOM: text generator, WPM and accuracy, shark model, unlock rules, storage |
| `js/app.js` | Screens, keyboard picture, shark scene (drawn in SVG, no image files) |
| `tests/core.test.js` | Unit tests: `node tests/core.test.js` |
| `tests/e2e.cjs` | Headless walk-through with screenshots (needs `playwright-core` and Chromium): `NODE_PATH=<folder with playwright-core> node tests/e2e.cjs <screenshot dir>` |
