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
      wpmFactor: 1.0,       // escaping unlocks the next lesson only at target x this
      countdownSeconds: 3,
    },

    // "Keep swimming": optional endless run after escaping a lesson's shark.
    // The shark starts at the target speed and keeps getting faster until it
    // catches you. Score = metres swum (1 metre per correct key). Never locks anything.
    endless: { rampPerMinute: 0.15 },

    // Great White: optional final challenge on real sentences.
    greatWhiteChars: 170,

    // Range of the teacher's per-device multiplier (?teacher=1).
    multiplier: { min: 0.5, max: 1.5, step: 0.05 },

    // Capitals: a capital must be typed with the Shift on the OTHER hand
    // (Right Shift for F, Left Shift for J). A wrong-side Shift counts as an error.
    enforceOppositeShift: true,
  };

  // The teaching order. Each lesson adds one or two keys. `kind` picks the
  // speed target and the kind of text. Keys are the characters themselves;
  // "Shift" stands for both Shift keys (capitals).
  const LESSONS = [
    { id: "fj", title: "F and J", keys: ["f", "j"], kind: "letters",
      tip: "Feel for the little bumps on F and J. Your index fingers live there." },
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
      tip: "Hold Shift with the little finger of the OTHER hand: Right Shift for left-hand letters, Left Shift for right-hand letters." },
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
      tip: "Index fingers stretch up and in: F to 5, J to 6. That's the whole keyboard!" },
    { id: "great-white", title: "Great White", keys: [], kind: "greatWhite", optional: true,
      tip: "Optional challenge: real sentences at top speed. Nothing is locked behind it. It's a badge of honour." },
  ];

  const api = { CONFIG, LESSONS };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TypingConfig = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
