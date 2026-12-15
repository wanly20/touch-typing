/*
 * Shark Typing: everything a teacher might want to tune lives in this file.
 *
 * CONFIG (thresholds, lengths, shark tuning) is the first object below.
 * LESSONS (the order keys are taught in) comes after it.
 *
 * Speeds are in WPM: (characters typed / 5) per minute, spaces included,
 * timed from the first key press. "Accuracy" is the share of key presses that
 * were the right key (a wrong key counts as an error even after it is fixed).
 * See README.md for why these numbers were chosen.
 *
 * A teacher can also scale every speed target on ONE device with the hidden
 * settings panel (open the app with ?teacher=1). That multiplier is stored in
 * the browser, not here; this file is the default for everybody.
 */
(function (root) {
  "use strict";

  const CONFIG = {
    // Accuracy needed to pass every speed test and shark round (percent).
    accuracy: 95,

    // Speed targets (WPM) for the speed test and the shark.
    // Letter lessons follow `letterRamp`: [lesson id, WPM] points, joined by
    // straight lines according to how many letters the student knows.
    // The other lessons use their own target. Tuned so that a touch typist
    // who does about 42 WPM on random text passes the alphabet lesson at
    // about 83% of their speed (see README).
    wpm: {
      letterRamp: [["fj", 20], ["ei", 26], ["on", 30], ["z", 35]],
      realWords: 45,    // "All the letters" lesson: real words mixed with pseudo-words
      shift: 32,        // capitals (Shift) slow everybody down a little
      punctuation: 32,  // , . ' ?
      numbers: 26,      // the number row is the longest reach
      greatWhite: 55,   // optional Great White challenge: real sentences
      // Symbols and code lessons (after the numbers). PLACEHOLDERS: to calibrate
      // against Juan's all-out runs, like the letter targets were. Symbol lessons
      // follow `symbolRamp` (straight line from the first to the last symbols
      // lesson); every code lesson uses `codeWpm`.
      symbolRamp: [["sym1", 20], ["sym6", 24]],
      codeWpm: 22,
    },

    // How long each typing step is (characters, spaces included).
    learnChars: 60,      // "Learn": drills on the new keys, keyboard picture on
    practiceChars: 100,  // "Practise": random text, keyboard picture fades out
    gateChars: 125,      // "Speed test": random text, no keyboard picture

    // Share of letters drawn from the lesson's NEW keys (the rest come from
    // every key learnt so far), so the new keys get real practice.
    newKeyShare: 0.4,

    // Share of real English words (only ones made of known keys) mixed into
    // the random text. Speed tests stay mostly random so they can't be learnt.
    realWordShare: { practice: 0.3, gate: 0, gateWordsLesson: 0.5, gateLater: 0.25 },

    shark: {
      roundSeconds: 60,     // a round has enough strings for this long at the target speed
      minPrompts: 8,        // ...and never fewer strings than this
      minCodeLines: 5,      // code lessons: lines of code are longer, so fewer are needed
      startDistance: 45,    // 0 = eaten, 100 = as far away as it gets
      maxDistance: 100,
      speed: 12,            // distance the shark swims per second at the start (idle: eaten in under 4 s)
      // Each correct key pushes the shark back. `balance` 1.0 means that typing
      // at exactly the target speed matches the shark's STARTING speed.
      balance: 1.0,
      // The shark speeds up during a round: from the target speed at the start
      // to target x rampTo at the last string. Typing steadily at the target
      // gets you eaten near the end; about 1.05x the target or faster escapes.
      rampTo: 1.15,
      errorLunge: 5,        // a wrong key lets the shark lunge this far forward
      // Anti-mashing: after a wrong key, keys are locked for this long. Any key
      // pressed during the lock counts as another error (and lunge) and restarts it.
      errorCooldownMs: 400,
      // Live accuracy: if the last `rollingKeys` keys are under `rollingAccuracy`%
      // right (after at least `rollingMin` keys), the threat surges at x lowAccuracySurge.
      rollingKeys: 30, rollingMin: 10, rollingAccuracy: 90, lowAccuracySurge: 1.6,
      wpmFactor: 1.0,       // escaping unlocks the next lesson only at target x this
      countdownSeconds: 3,
    },

    // Endless mode: optional run after winning a lesson's challenge. The threat
    // starts at the target speed and keeps getting faster until it catches you.
    // Score = 1 point per correct key (distance). Never locks or unlocks anything.
    endless: { rampPerMinute: 0.18 },  // +3% every 10 seconds, no cap: every run ends

    // Great White: optional final challenge on real sentences.
    greatWhiteChars: 170,

    // Code lessons. autoIndent: true means the spaces at the start of an
    // indented line are typed for the student after Enter (they don't count
    // towards speed). Set to false to make students type the indent themselves.
    code: { autoIndent: true, indent: 4 },

    // Game modes for the Challenge step. They are only different pictures of the
    // SAME chase: same text, speed, ramp, lunges and pass rules (see README).
    game: {
      modes: ["shark", "scuba", "space"],
      defaultMode: "shark",
      dangerAt: 25,          // distance (0-100) below which the danger cues show
      streakEvery: 10,       // a "10 in a row" tag every this many correct keys
      labelMaxPxPerSec: 140, // moving text labels never go faster than this (labels stay still while typed)
      textOn: "objects",     // where the text is shown: "objects" (fish, asteroids, buoys) or "card"
      maxCarriers: 3,        // text-carrying fish/asteroids on screen at once
    },

    // Trophies on My progress (best challenge speed / goal). Cosmetic only.
    trophies: { bronze: 1.0, silver: 1.1, gold: 1.2 },

    // Range of the teacher's per-device multiplier (?teacher=1).
    multiplier: { min: 0.5, max: 1.5, step: 0.05 },

    // Capitals: a capital must be typed with the Shift on the OTHER hand
    // (Right Shift for F, Left Shift for J). A wrong-side Shift counts as an error.
    enforceOppositeShift: true,
  };

  // The teaching order. Each lesson adds one or two keys (symbols: up to three). `kind` picks the
  // speed target and the kind of text. Keys are the characters themselves;
  // "Shift" stands for both Shift keys (capitals).
  const LESSONS = [
    { id: "fj", title: "F and J", keys: ["f", "j"], kind: "letters",
      tip: "Left index finger on F, right index finger on J. Feel for the small bumps." },
    { id: "dk", title: "D and K", keys: ["d", "k"], kind: "letters",
      tip: "Middle fingers rest on D and K, right next to your index fingers." },
    { id: "sl", title: "S and L", keys: ["s", "l"], kind: "letters",
      tip: "Ring fingers rest on S and L." },
    { id: "a;", title: "A and ;", keys: ["a", ";"], kind: "letters",
      tip: "Little fingers rest on A and ; (semicolon). That's the whole home row: A S D F and J K L ;" },
    { id: "gh", title: "G and H", keys: ["g", "h"], kind: "letters",
      tip: "Stretch your index fingers sideways to G and H, then come straight back to F and J." },
    { id: "ei", title: "E and I", keys: ["e", "i"], kind: "letters",
      tip: "Middle fingers reach up from D to E and from K to I." },
    { id: "ru", title: "R and U", keys: ["r", "u"], kind: "letters",
      tip: "Index fingers reach up from F to R and from J to U." },
    { id: "ty", title: "T and Y", keys: ["t", "y"], kind: "letters",
      tip: "Index fingers reach up and in: F to T, J to Y." },
    { id: "on", title: "O and N", keys: ["o", "n"], kind: "letters",
      tip: "Right ring finger reaches up from L to O. Right index finger reaches down from J to N." },
    { id: "wm", title: "W and M", keys: ["w", "m"], kind: "letters",
      tip: "Left ring finger reaches up from S to W. Right index finger reaches down from J to M." },
    { id: "cb", title: "C and B", keys: ["c", "b"], kind: "letters",
      tip: "Left middle finger reaches down from D to C. Left index finger reaches down and right from F to B." },
    { id: "pv", title: "P and V", keys: ["p", "v"], kind: "letters",
      tip: "Right little finger reaches up from ; to P. Left index finger reaches down from F to V." },
    { id: "qx", title: "Q and X", keys: ["q", "x"], kind: "letters",
      tip: "Left little finger reaches up from A to Q. Left ring finger reaches down from S to X." },
    { id: "z", title: "Z", keys: ["z"], kind: "letters",
      tip: "Left little finger reaches down from A to Z. That's every letter!" },
    { id: "words", title: "All the letters", keys: [], kind: "words",
      tip: "No new keys: real words mixed with random ones, at a higher speed." },
    { id: "shift", title: "Capitals (Shift)", keys: ["Shift"], kind: "shift",
      tip: "Letter on the left side? Hold the right Shift. Letter on the right side? Hold the left Shift." },
    { id: "comma-stop", title: "Comma and full stop", keys: [",", "."], kind: "punctuation",
      tip: "Right middle finger reaches down from K to the comma. Right ring finger reaches down from L to the full stop." },
    { id: "apos-q", title: "Apostrophe and ?", keys: ["'", "?"], kind: "punctuation",
      tip: "Right little finger reaches right from ; to the apostrophe. For ? hold Left Shift and press / with your right little finger." },
    { id: "n47", title: "Numbers 4 and 7", keys: ["4", "7"], kind: "numbers",
      tip: "Index fingers reach up two rows: F to 4, J to 7." },
    { id: "n38", title: "Numbers 3 and 8", keys: ["3", "8"], kind: "numbers",
      tip: "Middle fingers reach up two rows: D to 3, K to 8." },
    { id: "n29", title: "Numbers 2 and 9", keys: ["2", "9"], kind: "numbers",
      tip: "Ring fingers reach up two rows: S to 2, L to 9." },
    { id: "n10", title: "Numbers 1 and 0", keys: ["1", "0"], kind: "numbers",
      tip: "Little fingers reach up two rows: A to 1, ; to 0." },
    { id: "n56", title: "Numbers 5 and 6", keys: ["5", "6"], kind: "numbers",
      tip: "Index fingers stretch up and in: F to 5, J to 6. That's every number!" },
    // Symbols for code. "\n" is the Enter key (a new line). Shifted symbols use
    // the Shift on the other hand, like capitals.
    { id: "sym1", title: "Symbols: = and +", keys: ["=", "+"], kind: "symbols",
      tip: "Right little finger reaches up two rows from ; to =. For + hold Left Shift and press =." },
    { id: "sym2", title: "Symbols: ( and )", keys: ["(", ")"], kind: "symbols",
      tip: "( is Shift + 9 (right ring finger) and ) is Shift + 0 (right little finger). Hold Left Shift." },
    { id: "sym3", title: "Symbols: # and \"", keys: ["#", '"'], kind: "symbols",
      tip: "# is Shift + 3: left middle finger up two rows, hold Right Shift. \" is Shift + ': right little finger, hold Left Shift." },
    { id: "sym4", title: "Symbols: - * /", keys: ["-", "*", "/"], kind: "symbols",
      tip: "- and / are right little finger: up two rows, or down one, from ;. * is Shift + 8 (right middle finger), hold Left Shift." },
    { id: "sym5", title: "Symbols: [ ] :", keys: ["[", "]", ":"], kind: "symbols",
      tip: "[ and ] are right little finger, up and to the right of ;. : is Shift + ; with Left Shift. (You know the comma already.)" },
    { id: "sym6", title: "Enter, < and >", keys: ["\n", "<", ">"], kind: "symbols",
      tip: "Enter starts a new line: right little finger stretches right from ;. < and > are Shift + comma and Shift + full stop, with Left Shift." },
    // Real, working code. Never labelled with the language name in the app.
    { id: "code1", title: "Code 1: variables", keys: [], kind: "code", level: 1,
      tip: "Real code: store numbers in variables, then print them. Press Enter for a new line." },
    { id: "code2", title: "Code 2: lists and if", keys: [], kind: "code", level: 2,
      tip: "Lists in [ ] and if checks. After Enter the indent (spaces at the start of a line) is typed for you." },
    { id: "code3", title: "Code 3: loops", keys: [], kind: "code", level: 3,
      tip: "for loops that repeat code. The indent is typed for you after Enter." },
    { id: "great-white", title: "Great White", keys: [], kind: "greatWhite", optional: true,
      tip: "Optional challenge: real sentences at top speed. Nothing is locked behind it. It's a badge of honour." },
  ];

  const api = { CONFIG, LESSONS };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TypingConfig = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
