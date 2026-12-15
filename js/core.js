/*
 * Shark Typing: the logic, with no DOM. Loaded by index.html as a classic script
 * (window.TypingCore) and by tests/core.test.js through require().
 *
 * - keyboard facts (finger for each key, which Shift, reach descriptions)
 * - targets (speed and accuracy needed for a lesson)
 * - the random text generator (only keys learnt so far)
 * - typing sessions (WPM and accuracy maths, the "fix it before moving on" rule)
 * - the shark model
 * - progress records, unlock rules and storage that never throws
 */
(function (root, factory) {
  const isNode = typeof module === "object" && module.exports;
  const cfg = isNode ? require("./config.js") : root.TypingConfig;
  const words = isNode ? require("./words.js") : root.TypingWords;
  const sentences = isNode ? require("./sentences.js") : root.TypingSentences;
  const code = isNode ? require("./code.js") : root.TypingCode;
  const api = factory(cfg, words, sentences, code);
  if (isNode) module.exports = api;
  else root.TypingCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (TypingConfig, WORDS, SENTENCES, CODE) {
  "use strict";
  const { CONFIG, LESSONS } = TypingConfig;

  /* ---------------- Keyboard facts (US layout) ---------------- */

  // Finger ids: l/r + p(little) r(ring) m(middle) i(index); th = thumbs.
  const FINGER_KEYS = {
    lp: "`1qaz",
    lr: "2wsx",
    lm: "3edc",
    li: "45rtfgvb",
    ri: "67yuhjnm",
    rm: "8ik,",
    rr: "9ol.",
    rp: "0-=p[]\\;'/\n", // "\n" is the Enter key
    th: " ",
  };
  const FINGER = {};
  for (const [f, ks] of Object.entries(FINGER_KEYS)) for (const k of ks) FINGER[k] = f;

  const FINGER_NAME = {
    lp: "left little finger", lr: "left ring finger", lm: "left middle finger", li: "left index finger",
    ri: "right index finger", rm: "right middle finger", rr: "right ring finger", rp: "right little finger",
    th: "thumb",
  };
  const HOME = { lp: "a", lr: "s", lm: "d", li: "f", ri: "j", rm: "k", rr: "l", rp: ";" };

  // Shifted characters on a US keyboard and the key they live on.
  const SHIFTED = { "~": "`", "!": "1", "@": "2", "#": "3", $: "4", "%": "5", "^": "6", "&": "7", "*": "8",
    "(": "9", ")": "0", _: "-", "+": "=", "{": "[", "}": "]", "|": "\\", ":": ";", '"': "'", "<": ",", ">": ".", "?": "/" };

  const ROWS = ["`1234567890-=", "qwertyuiop[]\\", "asdfghjkl;'", "zxcvbnm,./"];

  /** Printable characters that exist on a US keyboard (printable ASCII). */
  function isUsChar(ch) {
    if (typeof ch !== "string" || ch.length !== 1) return false;
    const c = ch.charCodeAt(0);
    return c >= 32 && c <= 126;
  }

  /** The physical (unshifted) key a character is typed on. */
  function baseKey(ch) {
    if (/^[A-Z]$/.test(ch)) return ch.toLowerCase();
    return SHIFTED[ch] || ch;
  }
  const needsShift = (ch) => /^[A-Z]$/.test(ch) || ch in SHIFTED;
  const fingerFor = (ch) => FINGER[baseKey(ch)] || null;
  /** Which Shift a character needs: the one on the other hand ("left" | "right" | null). */
  function shiftSideFor(ch) {
    if (!needsShift(ch)) return null;
    const f = fingerFor(ch);
    return f && f[0] === "l" ? "right" : "left";
  }
  const rowOf = (k) => ROWS.findIndex((r) => r.includes(k));

  const keyLabel = (k) => (k === " " ? "Space" : k === "\n" ? "Enter" : k === ";" ? "; (semicolon)" : k === "'" ? "' (apostrophe)"
    : k === "," ? ", (comma)" : k === "." ? ". (full stop)" : k === "/" ? "/" : k.toUpperCase());

  /** "E: left middle finger, reach up from D" (for the lesson page). Lesson 1 (i = 0) comes before the home row. */
  function describeKey(ch, i) {
    if (ch === "Shift") return "Shift: little finger of the other hand (Right Shift for left-hand letters, Left Shift for right-hand ones)";
    if (ch === " ") return "Space: your thumb";
    const k = baseKey(ch), f = FINGER[k];
    if (!f) return keyLabel(ch);
    const home = HOME[f];
    let reach;
    if (k === home) reach = i === 0 ? "on the small bump" : "home key: rest your finger here";
    else if (k === "\n") reach = "stretch right from ;";
    else {
      const dr = rowOf(k) - rowOf(home);
      const where = dr === -2 ? "reach up two rows from" : dr === -1 ? "reach up from" : dr === 1 ? "reach down from" : "stretch sideways from";
      reach = `${where} ${keyLabel(home).split(" ")[0]}`;
    }
    let text = `${keyLabel(ch)}: ${FINGER_NAME[f]}, ${reach}`;
    if (needsShift(ch)) text += `, holding ${shiftSideFor(ch) === "left" ? "Left" : "Right"} Shift`;
    return text;
  }

  /**
   * "Next: T. Left index finger. Reach up from F, then come back home." (the Learn
   * screen's hint). Capitals and shifted symbols say Shift first. Lesson 1 (i = 0) comes before the home row, so it never says "home".
   */
  function hintFor(ch, i) {
    if (ch == null) return "";
    if (ch === " ") return "Next: space. Use your thumb.";
    const k = baseKey(ch), f = FINGER[k];
    const label = keyLabel(ch);
    if (!f) return `Next: ${label}.`;
    const side = shiftSideFor(ch);
    if (side) { // Shift first, in the order the fingers move
      const isCapital = /^[A-Z]$/.test(ch);
      return `Next: ${isCapital ? `capital ${ch}` : `${ch} `}. Hold ${side} Shift with your little finger. Press ${isCapital ? ch : k === ";" ? "the ; key" : keyLabel(k)} with your ${FINGER_NAME[f]}.`;
    }
    const home = HOME[f], from = home === ";" ? "the ; key" : keyLabel(home);
    const finger = FINGER_NAME[f][0].toUpperCase() + FINGER_NAME[f].slice(1);
    let reach;
    if (k === home) reach = i === 0 ? "" : " It stays on its home key.";
    else {
      const dr = rowOf(k) - rowOf(home);
      const go = k === "\n" ? "Stretch right" : dr === -2 ? "Reach up two rows" : dr === -1 ? "Reach up" : dr === 1 ? "Reach down" : "Stretch sideways";
      reach = ` ${go} from ${from}, then come back home.`;
    }
    return `Next: ${label}. ${finger}.${reach}`;
  }

  /* ---------------- Lessons and targets ---------------- */

  /** Every key known once lesson i is done (lesson i included). */
  function knownKeys(i) {
    const set = new Set();
    for (let j = 0; j <= i && j < LESSONS.length; j++) for (const k of LESSONS[j].keys) set.add(k);
    return set;
  }
  const knownLetters = (i) => [...knownKeys(i)].filter((k) => /^[a-z]$/.test(k));
  const knowsShift = (i) => knownKeys(i).has("Shift");

  /** Every character that may appear in text for lesson i. */
  function allowedChars(i) {
    const set = new Set([" "]);
    const shift = knowsShift(i);
    for (const k of knownKeys(i)) {
      if (k === "Shift") continue;
      set.add(k);
      if (shift && /^[a-z]$/.test(k)) set.add(k.toUpperCase());
    }
    return set;
  }

  function clampMultiplier(m) {
    const { min, max } = CONFIG.multiplier;
    const n = Number(m);
    if (!Number.isFinite(n)) return 1;
    return Math.min(max, Math.max(min, n));
  }

  /** Base speed target for lesson i before the teacher's multiplier. */
  function baseWpm(i) {
    const L = LESSONS[i], w = CONFIG.wpm;
    if (L.wpm) return L.wpm;
    if (L.kind === "symbols") {
      // Straight line from the first to the last symbols lesson (symbolRamp).
      const [[id0, v0], [id1, v1]] = w.symbolRamp;
      const a = LESSONS.findIndex((x) => x.id === id0), b = LESSONS.findIndex((x) => x.id === id1);
      if (b <= a) return v0;
      return v0 + (v1 - v0) * Math.min(1, Math.max(0, (i - a) / (b - a)));
    }
    if (L.kind === "code") return w.codeWpm;
    if (L.kind === "letters") {
      // Straight lines between the letterRamp points, by letters known.
      const pts = w.letterRamp.map(([id, v]) => [knownLetters(LESSONS.findIndex((x) => x.id === id)).length, v]);
      const n = knownLetters(i).length;
      if (n <= pts[0][0]) return pts[0][1];
      for (let k = 1; k < pts.length; k++) {
        const [n0, v0] = pts[k - 1], [n1, v1] = pts[k];
        if (n <= n1) return v0 + (v1 - v0) * (n - n0) / (n1 - n0);
      }
      return pts[pts.length - 1][1];
    }
    return w[L.kind === "words" ? "realWords" : L.kind];
  }

  /** { wpm, accuracy } needed in lesson i's speed test and shark round. */
  function targetFor(i, multiplier = 1) {
    return {
      wpm: Math.max(1, Math.round(baseWpm(i) * clampMultiplier(multiplier))),
      accuracy: LESSONS[i].accuracy || CONFIG.accuracy,
    };
  }

  /* ---------------- Random text ---------------- */

  /** Small seeded random number generator (mulberry32), so tests can repeat. */
  function makeRng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
  const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

  const VOWELS = new Set("aeiouy");

  function letterPicker(i, rng) {
    const all = knownLetters(i);
    const fresh = LESSONS[i].keys.filter((k) => /^[a-z]$/.test(k));
    return function (pool) {
      const p = pool || all;
      const f = fresh.filter((k) => p.includes(k));
      if (f.length && rng() < CONFIG.newKeyShare) return pick(rng, f);
      return pick(rng, p);
    };
  }

  /** A garbled pseudo-word (or random cluster) made only of known letters. */
  function pseudoWord(i, rng, len) {
    const letters = knownLetters(i);
    const pickL = letterPicker(i, rng);
    const vowels = letters.filter((l) => VOWELS.has(l));
    const cons = letters.filter((l) => !VOWELS.has(l));
    let w = "";
    if (vowels.length && cons.length >= 2 && rng() < 0.6) {
      // Sounds almost like a word ("dafel", "kirus") but isn't one.
      let v = rng() < 0.4;
      for (let n = 0; n < len; n++) { w += pickL(v ? vowels : cons); v = !v; }
    } else {
      // A random cluster ("jfdk", "sldf"); never three of the same letter in a row.
      while (w.length < len) {
        const c = pickL();
        if (w.length >= 2 && w[w.length - 1] === c && w[w.length - 2] === c && letters.length > 1) continue;
        w += c;
      }
    }
    return w;
  }

  function realWordsFor(i) {
    const letters = new Set(knownLetters(i));
    return WORDS.filter((w) => [...w].every((c) => letters.has(c)));
  }

  function numberToken(i, rng) {
    const digits = [...knownKeys(i)].filter((k) => /^[0-9]$/.test(k));
    const fresh = LESSONS[i].keys.filter((k) => /^[0-9]$/.test(k));
    let s = "";
    const len = randInt(rng, 1, 4);
    for (let n = 0; n < len; n++) s += fresh.length && rng() < 0.5 ? pick(rng, fresh) : pick(rng, digits);
    return s;
  }

  /* Symbols practice: little code-like pieces ("a = 1", "(b + c)", "# note", "\"hi\"").
     Each pattern lists the symbols it needs; only patterns made of known keys are used. */
  const SYMBOL_PATTERNS = [
    ["=", (g) => `${g.v()} = ${g.n()}`], ["=", (g) => `${g.v()} = ${g.v()}`],
    ["+", (g) => `${g.n()} + ${g.n()}`], ["+", (g) => `${g.v()} + ${g.n()}`], ["=+", (g) => `${g.v()} = ${g.v()} + ${g.n()}`],
    ["()", (g) => `(${g.v()})`], ["()+", (g) => `(${g.v()} + ${g.n()})`], ["()", (g) => `${g.w()}(${g.v()})`], ["()=", (g) => `${g.v()} = (${g.n()})`],
    ["#", (g) => `# ${g.w()} ${g.w()}`], ["#", (g) => `#${g.n()}`],
    ['"', (g) => `"${g.w()}"`], ['"=', (g) => `${g.v()} = "${g.w()}"`], ['"()', (g) => `${g.w()}("${g.w()}")`],
    ["-", (g) => `${g.v()} - ${g.n()}`], ["-", (g) => `-${g.n()}`], ["*", (g) => `${g.n()} * ${g.v()}`],
    ["/", (g) => `${g.v()} / ${g.n()}`], ["*()+", (g) => `(${g.v()} + ${g.n()}) * ${g.n()}`], ["-/", (g) => `${g.n()} / ${g.n()} - ${g.v()}`],
    ["[],", (g) => `[${g.n()}, ${g.n()}]`], ["[]", (g) => `${g.v()}[${g.n()}]`], ['[]",', (g) => `["${g.w()}", "${g.w()}"]`],
    ["[]:", (g) => `${g.v()}[${g.n()}:${g.n()}]`], [":", (g) => `${g.w()}:`],
    ["<", (g) => `${g.v()} < ${g.n()}`], [">", (g) => `${g.v()} > ${g.n()}`], ["<+", (g) => `${g.v()} + ${g.n()} < ${g.n()}`],
  ];
  const SHORT_NAMES = ["a", "b", "c", "x", "y", "n", "k", "total", "score", "num", "size", "cost", "pets", "laps", "speed", "sum", "box", "top", "age"];

  function symbolToken(i, rng) {
    const allowed = allowedChars(i), fresh = new Set(LESSONS[i].keys);
    const shortWords = realWordsFor(i).filter((w) => w.length <= 6);
    const g = {
      v: () => pick(rng, SHORT_NAMES), n: () => String(randInt(rng, 1, 99)),
      w: () => (shortWords.length ? pick(rng, shortWords) : pseudoWord(i, rng, 4)),
    };
    const ok = SYMBOL_PATTERNS.filter(([need]) => [...need].every((c) => allowed.has(c)));
    const weighted = [];
    for (const p of ok) { const n = [...p[0]].some((c) => fresh.has(c)) ? 4 : 1; for (let k = 0; k < n; k++) weighted.push(p); }
    return pick(rng, weighted)[1](g);
  }

  /**
   * One "word" of text for lesson i.
   * mode: "learn" | "practice" | "gate" | "shark"
   */
  function token(i, rng, mode) {
    const L = LESSONS[i], known = knownKeys(i);
    const rws = CONFIG.realWordShare;
    let share = mode === "practice" ? rws.practice
      : L.kind === "letters" ? rws.gate
      : L.kind === "words" ? rws.gateWordsLesson : rws.gateLater;
    if (mode === "shark") share = Math.min(share, 0.25);
    if (L.kind === "symbols" && rng() < 0.7) return symbolToken(i, rng);
    const pool = share > 0 ? realWordsFor(i) : [];

    // Numbers lessons: some tokens are numbers.
    const hasDigits = [...known].some((k) => /^[0-9]$/.test(k));
    if (hasDigits && rng() < (L.kind === "numbers" ? 0.45 : 0.15)) return numberToken(i, rng);

    let w = pool.length >= 10 && rng() < share ? pick(rng, pool) : pseudoWord(i, rng, randInt(rng, knownLetters(i).length < 5 ? 2 : 3, 5));

    if (known.has("Shift") && rng() < (L.kind === "shift" ? 0.45 : 0.15)) w = w[0].toUpperCase() + w.slice(1);
    if (known.has("'") && rng() < (L.id === "apos-q" ? 0.25 : 0.05)) w = w + "'s";
    const ends = [];
    if (known.has(";")) ends.push([";", L.id === "a;" ? 0.15 : 0.03]);
    if (known.has(",")) ends.push([",", L.id === "comma-stop" ? 0.28 : 0.06]);
    if (known.has(".")) ends.push([".", L.id === "comma-stop" ? 0.3 : 0.06]);
    if (known.has("?")) ends.push(["?", L.id === "apos-q" ? 0.3 : 0.04]);
    for (const [mark, p] of ends) if (rng() < p) { w += mark; break; }
    return w;
  }

  /** Short drills for the Learn step: home key + new key + home key, then mixes. */
  function learnText(i, rng, length = CONFIG.learnChars) {
    const L = LESSONS[i];
    const out = [];
    const fresh = L.keys.filter((k) => k !== "Shift");
    for (const k of fresh) {
      if (k === "\n") continue; // Enter is practised as line breaks (see joinText)
      const ch = k === "?" ? "?" : k;
      const home = HOME[FINGER[baseKey(ch)]];
      out.push(ch.repeat(3));
      if (home && home !== ch && (k !== "?" || knownKeys(i).has(";"))) out.push(home + ch + home);
    }
    const pairable = fresh.filter((k) => k !== "\n");
    if (pairable.length >= 2) out.push(pairable[0] + pairable[1], pairable[1] + pairable[0]);
    if (L.kind === "shift") {
      // Capitals from each hand: "Fad", "Jak".
      const letters = knownLetters(i);
      const left = letters.filter((c) => FINGER[c][0] === "l"), right = letters.filter((c) => FINGER[c][0] === "r");
      for (let n = 0; n < 3; n++) { out.push(pick(rng, left).toUpperCase() + pseudoWord(i, rng, 2)); out.push(pick(rng, right).toUpperCase() + pseudoWord(i, rng, 2)); }
    }
    while (out.join(" ").length < length) out.push(pairable.length && rng() < 0.4 ? drillOf(pairable, rng) : token(i, rng, "practice"));
    return joinText(i, out, rng);
  }
  /** Joins words with spaces; once Enter is known, some gaps become new lines. */
  function joinText(i, parts, rng) {
    const p = knownKeys(i).has("\n") ? (LESSONS[i].keys.includes("\n") ? 0.25 : 0.1) : 0;
    if (!p) return parts.join(" ");
    return parts.map((w, n) => (n === 0 ? "" : rng() < p ? "\n" : " ") + w).join("");
  }
  function drillOf(fresh, rng) {
    let w = "";
    const n = randInt(rng, 2, 4);
    for (let j = 0; j < n; j++) w += pick(rng, fresh);
    return w;
  }

  /** Real sentences (Great White), cut down to the keys known if ever used earlier. */
  function sentenceText(i, rng, length) {
    const allowed = allowedChars(i);
    const out = [];
    let len = -1;
    while (len < length) {
      let s = rng() < 0.5 ? pick(rng, SENTENCES.FIXED)
        : `${pick(rng, SENTENCES.WHO)} ${pick(rng, SENTENCES.DID)} ${pick(rng, SENTENCES.WHEN)}.`;
      if (out.length && s === out[out.length - 1]) continue;
      if (!knowsShift(i)) s = s.toLowerCase();
      s = [...s].filter((c) => allowed.has(c)).join("").replace(/ +/g, " ").trim();
      out.push(s);
      len += s.length + 1;
    }
    return out.join(" ");
  }

  /** Random text of about `length` characters for lesson i. */
  function makeText(i, mode, rng, length) {
    rng = rng || makeRng(Date.now() ^ Math.floor(Math.random() * 1e9));
    if (LESSONS[i].kind === "greatWhite") return sentenceText(i, rng, length || (mode === "gate" ? CONFIG.greatWhiteChars : CONFIG.practiceChars));
    if (LESSONS[i].kind === "code") return codeText(i, rng, length || (mode === "gate" ? CONFIG.gateChars : mode === "learn" ? CONFIG.learnChars : CONFIG.practiceChars));
    if (mode === "learn") return learnText(i, rng, length);
    const target = length || (mode === "gate" ? CONFIG.gateChars : CONFIG.practiceChars);
    const parts = [];
    let len = -1; // no space before the first word
    while (len < target) {
      let t = token(i, rng, mode);
      if (parts.length && t === parts[parts.length - 1]) continue; // no immediate repeats
      parts.push(t);
      len += t.length + 1;
    }
    return joinText(i, parts, rng);
  }

  /** Code lessons: whole, valid programs, one after another, about `length` characters. */
  function codeSnippets(i, rng, length) {
    const out = [];
    let len = -1;
    while (len < length) {
      const sn = CODE.snippet(LESSONS[i].level || 1, rng, CONFIG.code.indent);
      if (out.length && sn.join("\n") === out[out.length - 1].join("\n")) continue;
      out.push(sn);
      len += sn.join("\n").length + 1;
    }
    return out;
  }
  const codeText = (i, rng, length) => codeSnippets(i, rng, length).map((sn) => sn.join("\n")).join("\n");

  /**
   * Strings for a shark round: single words, later short garbled phrases.
   * With `count` = null the round is sized by time: enough characters to last
   * CONFIG.shark.roundSeconds at the lesson's target speed.
   */
  function makePrompts(i, count, rng, targetWpm) {
    rng = rng || makeRng(Date.now() ^ Math.floor(Math.random() * 1e9));
    const sc = CONFIG.shark;
    const needChars = count ? Infinity : (targetWpm || targetFor(i).wpm) * 5 / 60 * sc.roundSeconds;
    const out = [];
    let chars = 0;
    if (LESSONS[i].kind === "code") {
      // One line of code per string (comments left out; indents are not typed).
      while (count ? out.length < count : (out.length < sc.minCodeLines || chars < needChars)) {
        for (const line of CODE.snippet(LESSONS[i].level || 1, rng, CONFIG.code.indent)) {
          if (!count && out.length >= sc.minCodeLines && chars >= needChars) break; // ~60 s, like every round
          const p = line.trim();
          if (p.startsWith("#") || (out.length && out[out.length - 1] === p)) continue;
          out.push(p); chars += p.length + 1;
        }
      }
      return count ? out.slice(0, count) : out;
    }
    while (count ? out.length < count : (out.length < sc.minPrompts || chars < needChars)) {
      let p = token(i, rng, "shark");
      if (knownLetters(i).length >= 10 && rng() < 0.3) p += " " + token(i, rng, "shark");
      if (p.length < 2 || (out.length && out[out.length - 1] === p)) continue;
      out.push(p);
      chars += p.length + 1;
    }
    return out;
  }

  /* ---------------- Typing sessions ---------------- */

  function wpm(chars, ms) {
    if (!(ms > 0) || !(chars > 0)) return 0;
    return (chars / 5) / (ms / 60000);
  }
  function accuracy(correct, errors) {
    const total = correct + errors;
    return total ? (correct / total) * 100 : 100;
  }

  /**
   * A typing session. Backspace policy: a wrong key is NOT typed; it counts as
   * an error and the student must press the right key to move on. So there is
   * nothing to delete, and every mistake costs both accuracy and time.
   */
  function createSession(text, opts = {}) {
    const autoIndent = opts.autoIndent ?? CONFIG.code.autoIndent;
    const s = {
      text, pos: 0, correct: 0, errors: 0, start: null, end: null, errorHere: false,
      missed: new Set(), // positions that had at least one error
      auto: new Set(),   // indent spaces typed for the student after Enter (not counted)
      get done() { return this.pos >= this.text.length; },
      expected() { return this.text[this.pos]; },
      press(ch, now) {
        if (this.done) return { ok: false, done: true };
        if (this.start === null) this.start = now;
        if (ch === this.text[this.pos]) {
          this.correct++; this.pos++; this.errorHere = false;
          if (ch === "\n" && autoIndent) while (this.text[this.pos] === " ") this.auto.add(this.pos++);
          if (this.done) this.end = now;
          return { ok: true, done: this.done };
        }
        return this.miss(now);
      },
      miss(now) {
        if (this.start === null) this.start = now;
        this.errors++; this.errorHere = true; this.missed.add(this.pos);
        return { ok: false, done: false };
      },
      stats(now) {
        const ms = this.start === null ? 0 : (this.end ?? now) - this.start;
        const chars = this.pos - this.auto.size;
        return { wpm: wpm(chars, ms), accuracy: accuracy(this.correct, this.errors), ms, chars, errors: this.errors };
      },
    };
    return s;
  }

  /* ---------------- The shark ---------------- */

  /**
   * The shark swims toward the swimmer at `speed` x `factor` units a second.
   * Each correct character pushes it back; at exactly the target speed the push
   * matches the shark's starting speed (factor 1, balance 1.0). The app raises
   * `factor` during a round (rampFactor) or an endless run (endlessFactor).
   * A wrong key lets it lunge. Distance 0 = eaten.
   */
  function createShark(targetWpm, sc = CONFIG.shark) {
    const charsPerSec = Math.max(0.1, targetWpm * 5 / 60);
    return {
      distance: sc.startDistance,
      eaten: false,
      factor: 1,
      push: (sc.speed / charsPerSec) * sc.balance,
      tick(ms) {
        if (this.eaten) return;
        this.distance -= sc.speed * this.factor * ms / 1000;
        if (this.distance <= 0) { this.distance = 0; this.eaten = true; }
      },
      correct(n = 1) {
        if (!this.eaten) this.distance = Math.min(sc.maxDistance, this.distance + this.push * n);
      },
      error() {
        if (this.eaten) return;
        this.distance -= sc.errorLunge;
        if (this.distance <= 0) { this.distance = 0; this.eaten = true; }
      },
    };
  }
  /** Shark speed (x target) at a point in a round: 0 = start, 1 = last string. */
  const rampFactor = (progress) => 1 + (CONFIG.shark.rampTo - 1) * Math.min(1, Math.max(0, progress || 0));
  /** Shark speed (x target) after `seconds` of an endless "Keep swimming" run. */
  const endlessFactor = (seconds) => 1 + CONFIG.endless.rampPerMinute * Math.max(0, seconds) / 60;

  function deepFreeze(o) {
    if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); }
    return o;
  }

  /**
   * ONE model for every Challenge mode (Shark, Scuba, Space) and its endless run.
   * The modes are only pictures of this model: they get frozen snapshots and can't
   * change it. Same strings, speed, ramp, lunges, idle catch and pass rules.
   *
   * opts: { targetWpm, prompts, endless, more() -> more strings for endless }
   * The app calls begin(t), frame(dtMs, t) every animation frame and
   * type(ch, t, { wrongShift }) for each typed character. t is in milliseconds.
   */
  function createRound(opts) {
    const sc = CONFIG.shark, game = CONFIG.game;
    const prompts = opts.prompts.slice();
    const totalChars = prompts.reduce((a, p) => a + p.length + 1, 0);
    const shark = createShark(opts.targetWpm);
    let session = createSession(prompts[0]);
    const m = { state: "ready", idx: 0, chars: 0, correct: 0, errors: 0, streak: 0, startedAt: 0, endedAt: 0, eaten: false, seq: 0, events: [], danger: false,
      lockUntil: -Infinity, recent: [] };
    // Rolling accuracy over the last few keys: under the bar, the threat surges.
    const lowAccuracy = () => {
      if (m.recent.length < sc.rollingMin) return false;
      return (m.recent.filter(Boolean).length / m.recent.length) * 100 < sc.rollingAccuracy;
    };
    const remember = (ok) => { m.recent.push(ok); if (m.recent.length > sc.rollingKeys) m.recent.shift(); };
    const emit = (type, extra) => { m.events.push({ type, seq: ++m.seq, ...extra }); if (m.events.length > 24) m.events.shift(); };
    const elapsed = (t) => (m.state === "play" ? t - m.startedAt : m.state === "over" ? m.endedAt - m.startedAt : 0);
    function after(t) {
      const d = shark.distance < game.dangerAt;
      if (d && !m.danger) emit("danger");
      m.danger = d;
      if (shark.eaten) end(true, t);
    }
    function end(eaten, t) {
      if (m.state === "over") return;
      m.state = "over"; m.endedAt = t; m.eaten = eaten;
      emit(eaten ? "caught" : "escape");
    }
    return {
      get state() { return m.state; },
      get session() { return session; },
      countdown() { if (m.state === "ready") m.state = "countdown"; },
      begin(t) {
        if (m.state !== "ready" && m.state !== "countdown") return;
        m.state = "play"; m.startedAt = t; emit("go");
      },
      frame(dt, t) {
        if (m.state !== "play") return;
        // The shark speeds up: through the round (by text typed) or, endless, over time.
        shark.factor = (opts.endless ? endlessFactor(elapsed(t) / 1000) : rampFactor(m.chars / totalChars)) * (lowAccuracy() ? sc.lowAccuracySurge : 1);
        shark.tick(Math.min(100, Math.max(0, dt))); // a hidden tab doesn't count as shark time
        after(t);
      },
      type(ch, t, { wrongShift = false } = {}) {
        if (m.state !== "play") return null;
        if (t < m.lockUntil) {
          // Locked after a mistake: any key is another error and restarts the lock (no mashing).
          session.miss(t);
          m.errors++; m.streak = 0; shark.error(); remember(false);
          m.lockUntil = t + sc.errorCooldownMs;
          emit("wrong", { pressed: ch, locked: true });
          after(t);
          return { ok: false, done: false, locked: true };
        }
        const res = wrongShift && ch === session.expected() ? session.miss(t) : session.press(ch, t);
        remember(!!res.ok);
        if (!res.ok) m.lockUntil = t + sc.errorCooldownMs;
        if (res.ok) {
          m.correct++; m.chars++; m.streak++; shark.correct(); emit("correct");
          if (m.streak % game.streakEvery === 0) emit("streak", { n: m.streak });
        } else { m.errors++; m.streak = 0; shark.error(); emit("wrong", { pressed: ch }); }
        if (res.done) {
          m.chars++; shark.correct(); // the gap between strings counts as a space
          emit("clear", { index: m.idx });
          m.idx++;
          if (opts.endless && opts.more && m.idx + 3 >= prompts.length) prompts.push(...opts.more());
          if (m.idx >= prompts.length) { end(false, t); return res; }
          session = createSession(prompts[m.idx]);
        }
        after(t);
        return res;
      },
      /** Abandon (Esc): nothing is recorded. */
      stop(t) { if (m.state !== "over") { m.state = "over"; m.endedAt = t; } },
      result() {
        const ms = m.endedAt - m.startedAt;
        return { wpm: wpm(m.chars, ms), accuracy: accuracy(m.correct, m.errors), eaten: m.eaten, metres: m.correct,
          seconds: ms / 1000, progress: Math.min(1, m.chars / totalChars), distance: shark.distance };
      },
      /** A frozen picture of the round for the renderers. */
      snapshot(t) {
        const ms = elapsed(t);
        const vis = [];
        for (let k = Math.max(0, m.idx - 1); k < Math.min(prompts.length, m.idx + 4); k++) vis.push({ k, text: prompts[k], cleared: k < m.idx });
        return deepFreeze({
          state: m.state, endless: !!opts.endless, eaten: m.eaten,
          distance: shark.distance, gap: shark.distance / sc.maxDistance, danger: shark.distance < game.dangerAt,
          factor: shark.factor, progress: opts.endless ? 0 : Math.min(1, m.chars / totalChars),
          idx: m.idx, count: opts.endless ? null : prompts.length, prompts: vis,
          active: { text: prompts[m.idx] ?? "", pos: session.pos, errorHere: session.errorHere },
          locked: m.state === "play" && t < m.lockUntil, surging: m.state === "play" && lowAccuracy(),
          rollingAccuracy: m.recent.length ? (m.recent.filter(Boolean).length / m.recent.length) * 100 : 100,
          next: prompts[m.idx + 1] ?? null,
          chars: m.chars, correct: m.correct, errors: m.errors, streak: m.streak, metres: m.correct, elapsedMs: ms,
          wpm: wpm(m.chars, ms), accuracy: accuracy(m.correct, m.errors), events: m.events.map((e) => ({ ...e })),
        });
      },
    };
  }

  /* ---------------- Trophies (cosmetic) ---------------- */

  /** "gold" | "silver" | "bronze" | null for a { wpm, target } record (speed / goal). */
  function medalFor(entry) {
    if (!entry || !entry.target) return null;
    const r = entry.wpm / entry.target, t = CONFIG.trophies;
    return r >= t.gold ? "gold" : r >= t.silver ? "silver" : r >= t.bronze ? "bronze" : null;
  }
  /** A lesson's trophy: its best challenge escape (Great White: best speed test). */
  function lessonMedal(progress, i) {
    const r = progress.lessons && progress.lessons[LESSONS[i].id];
    if (!r || !r.done) return null;
    return medalFor(isGreatWhiteKind(i) ? r.bestGate : r.bestShark) || "bronze";
  }
  const isGreatWhiteKind = (i) => LESSONS[i] && LESSONS[i].kind === "greatWhite";

  /* ---------------- Progress and unlocking ---------------- */

  const blankLesson = () => ({
    learned: false, practised: false, gatePassed: false, done: false, needsPractice: false,
    gateTries: 0, sharkTries: 0, sharkWins: 0, eaten: 0,
    bestGate: null,  // { wpm, accuracy, target, at }
    bestShark: null, // { wpm, accuracy, target, at }
    bestSwim: null,  // Keep swimming: { metres, wpm, seconds, at }
  });
  function lessonRecord(progress, id) {
    if (!progress.lessons) progress.lessons = {};
    if (!progress.lessons[id]) progress.lessons[id] = blankLesson();
    return { ...blankLesson(), ...progress.lessons[id] };
  }
  const isDone = (progress, i) => !!(progress.lessons && progress.lessons[LESSONS[i].id] && progress.lessons[LESSONS[i].id].done);

  /** Lessons open strictly in order: lesson i needs lesson i-1 finished (shark survived). */
  function isLessonOpen(progress, i, unlockAll) {
    if (i < 0 || i >= LESSONS.length) return false;
    // A lesson already finished stays open (e.g. after new lessons were added before it).
    return !!unlockAll || i === 0 || isDone(progress, i - 1) || isDone(progress, i);
  }
  const REQUIRED = LESSONS.map((L, i) => i).filter((i) => !LESSONS[i].optional);
  const isGreatWhite = (i) => LESSONS[i] && LESSONS[i].kind === "greatWhite";
  /** The first required lesson not yet finished (or the last required one). */
  function currentLesson(progress) {
    for (const i of REQUIRED) if (!isDone(progress, i)) return i;
    return REQUIRED[REQUIRED.length - 1];
  }

  const STEPS = ["learn", "practice", "gate", "shark"];
  /** Great White is only practice + speed test (no shark). */
  const stepsFor = (i) => (isGreatWhite(i) ? ["practice", "gate"] : STEPS);
  /** "Keep swimming" (endless shark) is open after escaping a lesson's shark. Optional. */
  function isEndlessOpen(progress, i, unlockAll) {
    if (isGreatWhite(i) || !isLessonOpen(progress, i, unlockAll)) return false;
    return !!unlockAll || isDone(progress, i);
  }
  /** Steps inside a lesson also open in order. Being eaten means practise again first. */
  function isStepOpen(progress, i, step, unlockAll) {
    if (!isLessonOpen(progress, i, unlockAll)) return false;
    if (unlockAll) return true;
    const r = lessonRecord(progress, LESSONS[i].id);
    if (isGreatWhite(i)) return step === "practice" || step === "gate"; // optional: no order inside
    if (step === "learn") return true;
    if (step === "practice") return r.learned;
    if (step === "gate") return r.practised;
    if (step === "shark") return r.gatePassed && !r.needsPractice;
    return false;
  }
  /** The step a student should do next in lesson i. */
  function nextStep(progress, i) {
    const r = lessonRecord(progress, LESSONS[i].id);
    if (isGreatWhite(i)) return r.practised || r.done ? "gate" : "practice";
    if (!r.learned) return "learn";
    if (!r.practised || r.needsPractice) return "practice";
    if (!r.gatePassed) return "gate";
    return "shark";
  }

  function better(a, b) { return !a || b.wpm > a.wpm || (b.wpm === a.wpm && b.accuracy > a.accuracy); }

  /**
   * Record a finished step. result = { wpm, accuracy } (shark: + eaten).
   * Returns { passed, reason } and updates `progress` in place.
   */
  function recordResult(progress, i, step, result, target, now = Date.now()) {
    const id = LESSONS[i].id;
    const r = lessonRecord(progress, id);
    const entry = { wpm: Math.floor(result.wpm), accuracy: Math.floor(result.accuracy), target: target.wpm, at: now };
    const fast = result.wpm >= target.wpm, accurate = result.accuracy >= target.accuracy;
    let out = { passed: true, reason: "" };
    if (step === "learn") r.learned = true;
    else if (step === "practice") { r.practised = true; r.needsPractice = false; }
    else if (step === "gate") {
      r.gateTries++;
      out = { passed: fast && accurate, reason: !fast ? "slow" : !accurate ? "accuracy" : "" };
      if (out.passed) { r.gatePassed = true; if (isGreatWhite(i)) r.done = true; if (better(r.bestGate, entry)) r.bestGate = entry; }
    } else if (step === "shark") {
      r.sharkTries++;
      if (result.eaten) { r.eaten++; r.needsPractice = true; out = { passed: false, reason: "eaten" }; }
      else {
        const sharkFast = result.wpm >= target.wpm * CONFIG.shark.wpmFactor;
        out = { passed: sharkFast && accurate, reason: !sharkFast ? "slow" : !accurate ? "accuracy" : "" };
        if (out.passed) { r.sharkWins++; r.done = true; if (better(r.bestShark, entry)) r.bestShark = entry; }
      }
    }
    progress.lessons[id] = r;
    return out;
  }

  /** Record a "Keep swimming" run. Never locks or unlocks anything. Returns { best }. */
  function recordEndless(progress, i, result, now = Date.now()) {
    const id = LESSONS[i].id;
    const r = lessonRecord(progress, id);
    const entry = { metres: Math.floor(result.metres), wpm: Math.floor(result.wpm), seconds: Math.floor(result.seconds), at: now };
    const best = !r.bestSwim || entry.metres > r.bestSwim.metres;
    if (best) r.bestSwim = entry;
    progress.lessons[id] = r;
    return { best, record: r.bestSwim };
  }

  /** Numbers for the progress and "show my teacher" screens (required lessons only, plus extras). */
  function summary(progress) {
    let done = 0, bestWpm = 0, lastPassed = null, survived = 0, eaten = 0, bestSwim = null, greatWhite = null;
    LESSONS.forEach((L, i) => {
      const r = progress.lessons && progress.lessons[L.id];
      if (!r) return;
      if (r.bestSwim && (!bestSwim || r.bestSwim.metres > bestSwim.metres)) bestSwim = { index: i, ...r.bestSwim };
      if (L.optional) { if (isGreatWhite(i) && r.done && r.bestGate) greatWhite = { ...r.bestGate }; return; }
      if (r.done) done++;
      survived += r.sharkWins || 0; eaten += r.eaten || 0;
      if (r.bestGate) {
        bestWpm = Math.max(bestWpm, r.bestGate.wpm);
        lastPassed = { index: i, ...r.bestGate };
      }
    });
    return { done, total: REQUIRED.length, current: currentLesson(progress), bestWpm, lastPassed, survived, eaten, bestSwim, greatWhite };
  }

  /* ---------------- Storage (never throws) ---------------- */

  const STORE_KEY = "sharkTyping.v1";
  const defaults = () => ({ lessons: {}, settings: { multiplier: 1, unlockAll: false, teacher: false } });

  /**
   * Progress kept in localStorage. Every access is wrapped: if storage is
   * blocked, full or broken, the app keeps working in memory and `ok` is false.
   */
  function createStore(storage) {
    let ok = true, data = defaults();
    try {
      const raw = storage ? storage.getItem(STORE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") data = { ...defaults(), ...parsed, settings: { ...defaults().settings, ...(parsed.settings || {}) } };
      }
      if (!storage) ok = false;
    } catch (e) { ok = false; data = defaults(); }
    return {
      get data() { return data; },
      get ok() { return ok; },
      save() {
        try { storage.setItem(STORE_KEY, JSON.stringify(data)); ok = true; return true; }
        catch (e) { ok = false; return false; }
      },
      // A fresh start also shows the "where do my hands go?" intros again.
      resetProgress() { data = { ...defaults(), settings: { ...data.settings, handIntros: [] } }; return this.save(); },
    };
  }

  /**
   * Which hand intros this browser has seen: a list of lesson ids in settings.handIntros.
   * Progress saved before the intros existed counts as having seen them all.
   */
  function seenIntros(data) {
    const s = data.settings;
    if (!Array.isArray(s.handIntros)) {
      const started = Object.values(data.lessons || {}).some((r) => r && (r.learned || r.practised || r.gatePassed || r.done));
      s.handIntros = started ? LESSONS.map((L) => L.id) : [];
    }
    return s.handIntros;
  }

  return {
    CONFIG, LESSONS, FINGER, FINGER_NAME, HOME, ROWS, STEPS, STORE_KEY, SHIFTED,
    isUsChar, baseKey, needsShift, fingerFor, shiftSideFor, describeKey, keyLabel, hintFor,
    knownKeys, knownLetters, allowedChars, baseWpm, targetFor, clampMultiplier,
    makeRng, pseudoWord, realWordsFor, makeText, makePrompts,
    wpm, accuracy, createSession, createShark, rampFactor, endlessFactor, createRound, deepFreeze,
    codeSnippets, symbolToken, medalFor, lessonMedal,
    lessonRecord, isDone, isLessonOpen, isStepOpen, currentLesson, nextStep, recordResult, summary,
    REQUIRED, isGreatWhite, stepsFor, isEndlessOpen, recordEndless,
    createStore, seenIntros,
  };
});
