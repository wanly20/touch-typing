// Unit tests for js/core.js. Run: node tests/core.test.js
"use strict";
const assert = require("node:assert/strict");
const C = require("../js/core.js");

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("ok  ", name); }
  catch (e) { console.error("FAIL", name, "\n   ", e.message); process.exitCode = 1; }
}

test("lessons add 1-2 keys each (symbols: up to 3) and never repeat a key", () => {
  const seen = new Set();
  for (const L of C.LESSONS) {
    assert.ok(L.keys.length <= (L.kind === "symbols" ? 3 : 2), L.id);
    for (const k of L.keys) { assert.ok(!seen.has(k), `repeat ${k}`); seen.add(k); }
  }
  for (const c of "abcdefghijklmnopqrstuvwxyz") assert.ok(seen.has(c), `missing ${c}`);
  for (const c of "0123456789") assert.ok(seen.has(c), `missing ${c}`);
  for (const c of "=+()#\"-*/[]:<>\n") assert.ok(seen.has(c), `missing symbol ${JSON.stringify(c)}`);
});

test("generated text uses only keys learnt so far (every lesson, every mode)", () => {
  for (let i = 0; i < C.LESSONS.length; i++) {
    const allowed = C.allowedChars(i);
    for (let seed = 1; seed <= 40; seed++) {
      const rng = C.makeRng(seed * 97 + i);
      const texts = [C.makeText(i, "learn", rng), C.makeText(i, "practice", rng), C.makeText(i, "gate", rng), ...C.makePrompts(i, 12, rng)];
      for (const t of texts) {
        for (const ch of t) assert.ok(allowed.has(ch), `lesson ${i + 1} (${C.LESSONS[i].id}) used "${ch}" in "${t}"`);
        const flat = t.replace(/\n +/g, "\n"); // code indents are allowed
        assert.ok(!/^ | $|  | \n|\n\n|^\n|\n$/.test(flat), `bad spacing in lesson ${i + 1}: ${JSON.stringify(t)}`);
      }
    }
  }
});

test("lesson 1 text is only f, j and spaces", () => {
  const t = C.makeText(0, "gate", C.makeRng(5));
  assert.match(t, /^[fj ]+$/);
  assert.ok(t.length >= C.CONFIG.gateChars);
});

test("new keys appear often in practice and gate text", () => {
  for (let i = 1; i < C.LESSONS.length; i++) {
    const fresh = C.LESSONS[i].keys.filter((k) => k.length === 1);
    if (!fresh.length) continue;
    const t = C.makeText(i, "gate", C.makeRng(i), 2000);
    const n = [...t].filter((c) => fresh.includes(c)).length;
    assert.ok(n / t.replace(/ /g, "").length > 0.08, `lesson ${i + 1}: new keys only ${n}`);
  }
});

test("gate text is random: two attempts differ", () => {
  for (let i = 0; i < C.LESSONS.length; i++) {
    assert.notEqual(C.makeText(i, "gate", C.makeRng(1)), C.makeText(i, "gate", C.makeRng(2)));
  }
});

test("letter-lesson speed tests contain no real words", () => {
  const words = new Set(require("../js/words.js"));
  for (let i = 0; i < C.LESSONS.length; i++) {
    if (C.LESSONS[i].kind !== "letters") continue;
    // Pseudo-words may be real words by chance, but realWordShare.gate is 0, so
    // the share must stay small.
    const toks = C.makeText(i, "gate", C.makeRng(9), 3000).split(" ");
    const real = toks.filter((t) => words.has(t.replace(/;$/, ""))).length;
    assert.ok(real / toks.length < 0.12, `lesson ${i + 1}: ${real}/${toks.length} real words`);
  }
});

test("WPM and accuracy maths", () => {
  assert.equal(C.wpm(250, 60000), 50);         // 250 chars in a minute = 50 WPM
  assert.equal(C.wpm(100, 30000), 40);
  assert.equal(C.wpm(0, 1000), 0);
  assert.equal(C.wpm(10, 0), 0);
  assert.equal(C.accuracy(95, 5), 95);
  assert.equal(C.accuracy(0, 0), 100);
});

test("session: wrong key is blocked, counted, and must be fixed", () => {
  const s = C.createSession("fj f");
  assert.deepEqual(s.press("f", 0), { ok: true, done: false });
  assert.equal(s.press("k", 100).ok, false);   // wrong: not typed
  assert.equal(s.pos, 1);
  assert.equal(s.errors, 1);
  s.press("j", 200); s.press(" ", 300);
  assert.equal(s.press("f", 12000).done, true);
  const st = s.stats(99999);
  assert.equal(st.chars, 4);
  assert.equal(st.ms, 12000);
  assert.equal(st.wpm, 4);                      // (4/5) chars per 0.2 min
  assert.equal(st.accuracy, 80);                // 4 right, 1 wrong
  assert.ok(s.missed.has(1));
});

test("targets: letter ramp 20 -> 26 -> 30 -> 35, other lessons, multiplier clamped", () => {
  const ids = C.LESSONS.map((L) => L.id);
  const at = (id, m) => C.targetFor(ids.indexOf(id), m).wpm;
  assert.equal(at("fj"), 20); assert.equal(at("ei"), 26); assert.equal(at("on"), 30); assert.equal(at("z"), 35);
  assert.equal(at("words"), 45); assert.equal(at("shift"), 32); assert.equal(at("comma-stop"), 32);
  assert.equal(at("n47"), 26); assert.equal(at("great-white"), 55);
  for (let i = 1; i <= ids.indexOf("z"); i++) assert.ok(C.targetFor(i).wpm >= C.targetFor(i - 1).wpm);
  for (let i = 1; i <= ids.indexOf("z"); i++) assert.ok(C.targetFor(i).wpm - C.targetFor(i - 1).wpm <= 2, "smooth ramp");
  assert.equal(at("fj", 2), Math.round(20 * C.CONFIG.multiplier.max));
  assert.equal(at("great-white", 0.8), 44);   // multiplier applies to the Great White too
  assert.equal(at("fj", "nonsense"), 20);
  assert.equal(C.targetFor(0).accuracy, 95);
  // Symbols 20 -> 24 (placeholders to calibrate), code 22.
  assert.equal(at("sym1"), 20); assert.equal(at("sym6"), 24); assert.equal(at("code1"), 22); assert.equal(at("code3"), 22);
  for (let i = ids.indexOf("sym1") + 1; i <= ids.indexOf("sym6"); i++) assert.ok(C.targetFor(i).wpm >= C.targetFor(i - 1).wpm);
});

test("unlock rules: strictly in order, steps in order, eaten means practise again", () => {
  const p = { lessons: {} };
  assert.ok(C.isLessonOpen(p, 0, false));
  assert.ok(!C.isLessonOpen(p, 1, false));
  assert.ok(C.isLessonOpen(p, 5, true));               // ?unlock=all
  assert.ok(!C.isStepOpen(p, 0, "practice", false));
  assert.ok(!C.isStepOpen(p, 0, "shark", false));
  const t = C.targetFor(0);
  C.recordResult(p, 0, "learn", { wpm: 5, accuracy: 80 }, t);
  assert.ok(C.isStepOpen(p, 0, "practice", false));
  assert.ok(!C.isStepOpen(p, 0, "gate", false));
  C.recordResult(p, 0, "practice", { wpm: 5, accuracy: 80 }, t);
  assert.equal(C.recordResult(p, 0, "gate", { wpm: t.wpm - 1, accuracy: 100 }, t).reason, "slow");
  assert.equal(C.recordResult(p, 0, "gate", { wpm: t.wpm + 5, accuracy: t.accuracy - 0.5 }, t).reason, "accuracy");
  assert.ok(!C.isStepOpen(p, 0, "shark", false));
  assert.ok(C.recordResult(p, 0, "gate", { wpm: t.wpm, accuracy: t.accuracy }, t).passed);
  assert.ok(C.isStepOpen(p, 0, "shark", false));
  // Eaten: back to practice, shark closed until then, next lesson still closed.
  assert.equal(C.recordResult(p, 0, "shark", { wpm: 30, accuracy: 100, eaten: true }, t).reason, "eaten");
  assert.ok(!C.isStepOpen(p, 0, "shark", false));
  assert.equal(C.nextStep(p, 0), "practice");
  assert.ok(!C.isLessonOpen(p, 1, false));
  C.recordResult(p, 0, "practice", { wpm: 10, accuracy: 90 }, t);
  assert.ok(C.isStepOpen(p, 0, "shark", false));
  // Survived but too slow: no unlock, no forced practice.
  assert.equal(C.recordResult(p, 0, "shark", { wpm: t.wpm - 2, accuracy: 100, eaten: false }, t).reason, "slow");
  assert.ok(C.isStepOpen(p, 0, "shark", false));
  assert.ok(!C.isLessonOpen(p, 1, false));
  assert.ok(C.recordResult(p, 0, "shark", { wpm: t.wpm + 1, accuracy: 99, eaten: false }, t).passed);
  assert.ok(C.isLessonOpen(p, 1, false));
  assert.ok(!C.isLessonOpen(p, 2, false));
  assert.equal(C.currentLesson(p), 1);
  const s = C.summary(p);
  assert.equal(s.done, 1); assert.equal(s.eaten, 1); assert.equal(s.survived, 1);
});

test("shark basics: idle gets eaten, errors lunge, distance capped, speed factor", () => {
  const t = 20;
  const idle = C.createShark(t); for (let n = 0; n < 100 && !idle.eaten; n++) idle.tick(100);
  assert.ok(idle.eaten);
  const sh = C.createShark(t); const d = sh.distance; sh.error();
  assert.equal(sh.distance, d - C.CONFIG.shark.errorLunge);
  for (let n = 0; n < 1000; n++) sh.correct();
  assert.equal(sh.distance, C.CONFIG.shark.maxDistance);
  const a = C.createShark(t), b = C.createShark(t); b.factor = 1.15; a.tick(1000); b.tick(1000);
  assert.ok(Math.abs((C.CONFIG.shark.startDistance - b.distance) / (C.CONFIG.shark.startDistance - a.distance) - 1.15) < 1e-9);
  assert.equal(C.rampFactor(0), 1); assert.equal(C.rampFactor(1), C.CONFIG.shark.rampTo); assert.equal(C.rampFactor(5), C.CONFIG.shark.rampTo);
  assert.equal(C.endlessFactor(0), 1); assert.ok(C.endlessFactor(120) > C.endlessFactor(60));
});

// Simulates a steady typist through a whole round, with the shark speeding up as the app does.
function steadyRound(i, factor, seed) {
  const t = C.targetFor(i).wpm;
  const ps = C.makePrompts(i, null, C.makeRng(seed), t);
  const chars = ps.reduce((a, p) => a + p.length + 1, 0);
  const sh = C.createShark(t), cps = t * 5 / 60 * factor;
  let typed = 0;
  for (let ms = 0; typed < chars && !sh.eaten; ms += 50) {
    sh.factor = C.rampFactor(typed / chars);
    sh.tick(50);
    while (typed < Math.floor(ms / 1000 * cps)) { sh.correct(); typed++; }
  }
  return { eaten: sh.eaten, at: typed / chars, prompts: ps.length };
}

test("shark ramps up: steady at the target is eaten near the end; 1.1x the target escapes (every lesson)", () => {
  for (let i = 0; i < C.LESSONS.length; i++) {
    if (C.isGreatWhite(i)) continue;
    for (const seed of [3, 11, 29]) {
      const at1 = steadyRound(i, 1.0, i + seed);
      assert.ok(at1.prompts >= (C.LESSONS[i].kind === "code" ? C.CONFIG.shark.minCodeLines : C.CONFIG.shark.minPrompts));
      assert.ok(at1.eaten, `lesson ${i + 1}: steady at target should be eaten`);
      assert.ok(at1.at > 0.7, `lesson ${i + 1}: eaten near the end, not at ${Math.round(at1.at * 100)}%`);
      assert.ok(steadyRound(i, 0.8, i + seed).eaten, `lesson ${i + 1}: 80% eaten`);
      assert.ok(!steadyRound(i, 1.1, i + seed).eaten, `lesson ${i + 1}: 1.1x should escape`);
    }
  }
});

test("Keep swimming: endless shark catches even a fast typist eventually; records best only", () => {
  const t = 30, cps = t * 5 / 60 * 1.3; // a typist at 1.3x target
  const sh = C.createShark(t);
  let typed = 0, ms = 0;
  for (; !sh.eaten && ms < 30 * 60000; ms += 50) {
    sh.factor = C.endlessFactor(ms / 1000);
    sh.tick(50);
    while (typed < Math.floor(ms / 1000 * cps)) { sh.correct(); typed++; }
  }
  assert.ok(sh.eaten, "endless shark always wins in the end");
  assert.ok(ms > 60000, "but a 1.3x typist lasts over a minute");
  const p = { lessons: {} };
  assert.equal(C.recordEndless(p, 0, { metres: 120, wpm: 31, seconds: 40 }).best, true);
  assert.equal(C.recordEndless(p, 0, { metres: 80, wpm: 40, seconds: 20 }).best, false);
  assert.equal(p.lessons.fj.bestSwim.metres, 120);
  assert.ok(!C.isLessonOpen(p, 1, false), "Keep swimming never unlocks anything");
  assert.equal(p.lessons.fj.needsPractice, false, "...and never sends you back to practise");
  assert.ok(!C.isEndlessOpen(p, 0, false), "only after escaping the lesson's shark");
  p.lessons.fj.done = true;
  assert.ok(C.isEndlessOpen(p, 0, false));
  assert.equal(C.summary(p).bestSwim.metres, 120);
});

test("Great White: optional, real sentences, opens after the last lesson, locks nothing", () => {
  const gw = C.LESSONS.findIndex((L) => L.kind === "greatWhite");
  assert.equal(gw, C.LESSONS.length - 1);
  assert.ok(C.LESSONS[gw].optional);
  const text = C.makeText(gw, "gate", C.makeRng(4));
  assert.ok(text.length >= C.CONFIG.greatWhiteChars);
  assert.match(text, /^[A-Z][^]*[.?]$/);
  assert.ok(/[A-Z]/.test(text) && /[.]/.test(text));
  const words = new Set(require("../js/words.js"));
  const p = { lessons: {} };
  for (const i of C.REQUIRED) p.lessons[C.LESSONS[i].id] = { done: true };
  assert.equal(C.summary(p).done, C.summary(p).total, "all required lessons done without the Great White");
  assert.equal(C.summary(p).total, C.LESSONS.length - 1);
  assert.equal(C.currentLesson(p), C.REQUIRED[C.REQUIRED.length - 1]);
  assert.ok(C.isLessonOpen(p, gw, false));
  assert.deepEqual(C.stepsFor(gw), ["practice", "gate"]);
  assert.ok(C.isStepOpen(p, gw, "gate", false));
  assert.ok(!C.isEndlessOpen(p, gw, false));
  const t = C.targetFor(gw);
  assert.equal(C.recordResult(p, gw, "gate", { wpm: 50, accuracy: 99 }, t).passed, false);
  assert.ok(C.recordResult(p, gw, "gate", { wpm: 56, accuracy: 96 }, t).passed);
  assert.equal(C.summary(p).greatWhite.wpm, 56);
  const q = { lessons: {} };
  assert.ok(!C.isLessonOpen(q, gw, false), "locked until the last numbers lesson is done");
  void words;
});

test("storage: works normally, survives throwing/missing/corrupt storage", () => {
  const mem = {}; const good = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  const a = C.createStore(good);
  a.data.lessons.fj = { done: true }; assert.ok(a.save()); assert.ok(a.ok);
  assert.equal(C.createStore(good).data.lessons.fj.done, true);

  const bad = { getItem() { throw new Error("SecurityError"); }, setItem() { throw new Error("QuotaExceeded"); } };
  const b = C.createStore(bad);
  assert.equal(b.ok, false);
  assert.deepEqual(b.data.lessons, {});
  b.data.lessons.fj = { done: true };
  assert.equal(b.save(), false);                  // no throw
  assert.equal(b.data.lessons.fj.done, true);     // still in memory

  const none = C.createStore(undefined);
  assert.equal(none.ok, false); assert.equal(none.save(), false);

  const corrupt = C.createStore({ getItem: () => "{not json", setItem() {} });
  assert.deepEqual(corrupt.data.lessons, {});
  assert.equal(corrupt.data.settings.multiplier, 1);

  const keep = C.createStore(good); keep.data.settings.multiplier = 0.8; keep.resetProgress();
  assert.deepEqual(keep.data.lessons, {}); assert.equal(keep.data.settings.multiplier, 0.8);
});

test("keyboard facts: fingers, shift side, US characters", () => {
  assert.equal(C.fingerFor("f"), "li"); assert.equal(C.fingerFor("J"), "ri");
  assert.equal(C.shiftSideFor("F"), "right"); assert.equal(C.shiftSideFor("J"), "left");
  assert.equal(C.shiftSideFor("?"), "left"); assert.equal(C.shiftSideFor("f"), null);
  assert.ok(C.isUsChar("a") && C.isUsChar("~") && C.isUsChar(" "));
  assert.ok(!C.isUsChar("é") && !C.isUsChar("£") && !C.isUsChar("Shift") && !C.isUsChar("Dead"));
});

/* ---------------- v3: symbols, code, modes ---------------- */

test("order: numbers, then symbols 1-6, then code 1-3, then the optional Great White", () => {
  const ids = C.LESSONS.map((L) => L.id);
  assert.deepEqual(ids.slice(ids.indexOf("n56")), ["n56", "sym1", "sym2", "sym3", "sym4", "sym5", "sym6", "code1", "code2", "code3", "great-white"]);
  assert.equal(C.REQUIRED.length, 32);
  for (const L of C.LESSONS) if (L.kind === "code") assert.ok(!/python/i.test(L.title + L.tip), "never named");
});

test("Enter and symbols: fingers, Shift side, hints", () => {
  assert.equal(C.fingerFor("\n"), "rp"); assert.equal(C.keyLabel("\n"), "Enter");
  assert.equal(C.shiftSideFor("("), "left"); assert.equal(C.shiftSideFor(")"), "left");
  assert.equal(C.shiftSideFor("#"), "right"); assert.equal(C.shiftSideFor("+"), "left");
  assert.equal(C.shiftSideFor('"'), "left"); assert.equal(C.shiftSideFor("*"), "left");
  assert.equal(C.shiftSideFor(":"), "left"); assert.equal(C.shiftSideFor("<"), "left"); assert.equal(C.shiftSideFor(">"), "left");
  assert.equal(C.shiftSideFor("="), null); assert.equal(C.shiftSideFor("["), null);
  assert.equal(C.hintFor("j", 1), "Next: J. Right index finger. It stays on its home key.");
  assert.equal(C.hintFor("\n", 28), "Next: Enter. Right little finger. Stretch right from the ; key, then come back home.");
  // Shift comes first, for capitals and for every shifted symbol.
  assert.equal(C.hintFor("T", 15), "Next: capital T. Hold right Shift with your little finger. Press T with your left index finger.");
  assert.equal(C.hintFor("(", 24), "Next: ( . Hold left Shift with your little finger. Press 9 with your right ring finger.");
  for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ?+()#\"*:<>") {
    assert.match(C.hintFor(ch, 28), new RegExp(`^Next: .+\\. Hold ${C.shiftSideFor(ch)} Shift with your little finger\\. Press .+ with your ${C.FINGER_NAME[C.fingerFor(ch)]}\\.$`), ch);
  }
  assert.equal(C.hintFor(" ", 0), "Next: space. Use your thumb.");
});

/* ---------------- hands and intros ---------------- */

const H = require("../js/hands.js");
const inBox = ([x, y], key) => { const b = H.KEY_BOX[key]; return x > b.x && x < b.x + b.w - H.GAP && y > b.y && y < b.y + 1 - H.GAP; };

test("hands: every key in every lesson gets the finger from the map, and the fingertip lands on the key", () => {
  const all = new Set([" "]);
  C.LESSONS.forEach((L, i) => C.allowedChars(i).forEach((ch) => all.add(ch)));
  assert.ok(all.size > 60 && all.has("\n") && all.has("T") && all.has('"'), `${all.size} characters`);
  for (const ch of all) {
    const ps = H.pressesFor(ch), side = C.shiftSideFor(ch), main = ps[ps.length - 1];
    assert.equal(ps.length, side ? 2 : 1, JSON.stringify(ch));
    assert.equal(main.finger, ch === " " ? "rt" : C.fingerFor(ch), JSON.stringify(ch));
    assert.equal(main.key, ch === "\n" ? "Enter" : C.baseKey(ch));
    if (side) {
      assert.deepEqual([ps[0].finger, ps[0].key], side === "left" ? ["lp", "ShiftLeft"] : ["rp", "ShiftRight"]);
      assert.notEqual(ps[0].finger[0], main.finger[0], "Shift is on the other hand");
    }
    for (const p of ps) assert.ok(inBox(p.tip, p.key), `${JSON.stringify(ch)}: ${p.finger} on ${p.key}`);
  }
});

test("keyboard picture: full rows, space bar from C to M, resting fingers on their keys", () => {
  for (const row of H.KB_ROWS) assert.ok(Math.abs(row.reduce((n, [, w = 1]) => n + w, 0) - H.COLS) < 1e-9);
  const k = H.KEY_BOX;
  assert.equal(k[" "].x, k.c.x); assert.equal(k[" "].x + k[" "].w, k.m.x + k.m.w);
  for (const f of H.FINGERS) assert.ok(inBox(H.homeTip(f), f[1] === "t" ? " " : C.HOME[f]), f);
  for (const t of ["lt", "rt"]) { const x = H.homeTip(t)[0]; assert.ok(x > k.v.x && x < k.n.x + 1, "thumbs rest under V to N"); }
});

test("intros: home row builds up one finger pair a lesson, and lesson 1 never mentions it", () => {
  const kinds = (i) => [...new Set(H.placedFor(i).map((f) => f[1]))].sort().join("");
  assert.deepEqual([0, 1, 2, 3, 4].map(kinds), ["it", "imt", "imrt", "imprt", "imprt"]);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((i) => H.introScreens(i, "only").length), [5, 3, 1, 2, 1, 0]);
  assert.equal(H.introScreens(20, "upTo").length, 12);
  const one = H.introScreens(0, "only").map((s) => s.say + s.more).join(" ") + C.LESSONS[0].tip
    + ["f", "j", " "].map((k) => C.hintFor(k, 0) + C.describeKey(k, 0)).join(" ");
  assert.ok(!/home/i.test(one), one);
  for (let i = 0; i < 5; i++) for (const s of H.introScreens(i, "only")) for (const ch of s.keys) assert.ok(C.allowedChars(i).has(ch), `lesson ${i + 1}: ${ch}`);
});

test("intros: old progress counts as seen, new students start with none, reset shows them again", () => {
  const mem = (raw) => { let v = raw ? JSON.stringify(raw) : null; return { getItem: () => v, setItem: (k, x) => { v = x; } }; };
  const old = C.createStore(mem({ lessons: { fj: { learned: true, done: true } }, settings: { seenHow: true } }));
  assert.equal(C.seenIntros(old.data).length, C.LESSONS.length);
  assert.ok(old.data.lessons.fj.done && old.data.settings.seenHow, "saved progress still loads");
  const fresh = C.createStore(mem({ lessons: {}, settings: { seenHow: true } }));
  assert.deepEqual(C.seenIntros(fresh.data), []);
  old.resetProgress();
  assert.deepEqual(C.seenIntros(old.data), []);
});

test("student-facing text: no colour or 'ring' for what's next, and 'index finger' everywhere", () => {
  const fs = require("node:fs"), path = require("node:path");
  for (const f of ["js/app.js", "js/config.js", "js/core.js", "js/hands.js", "README.md"]) {
    const src = fs.readFileSync(path.join(__dirname, "..", f), "utf8");
    assert.ok(!/yellow|colou?red key|finger colour|finger's colour|pointer finger|colour shows/i.test(src), f);
  }
  for (const ch of "abcdefghijklmnopqrstuvwxyz0123456789") assert.ok(!/\bring\b(?! finger)/i.test(C.hintFor(ch, 22)));
});

test("symbols practice is code-like and uses the new symbols", () => {
  const sym1 = C.LESSONS.findIndex((L) => L.id === "sym1"), sym6 = C.LESSONS.findIndex((L) => L.id === "sym6");
  const t1 = C.makeText(sym1, "gate", C.makeRng(3), 600);
  assert.ok(/[a-z]+ = \d+/.test(t1) && /\+/.test(t1), t1);
  const t6 = C.makeText(sym6, "practice", C.makeRng(3), 600);
  assert.ok(t6.includes("\n") && /[<>]/.test(t6), "Enter lesson has new lines");
  assert.ok(!C.makeText(sym1, "gate", C.makeRng(3), 600).includes("\n"), "no new lines before Enter is taught");
});

const { spawnSync } = require("node:child_process");
function parsePython(src) {
  const r = spawnSync("python3", ["-c", "import ast,sys; ast.parse(sys.stdin.read())"], { input: src, encoding: "utf8" });
  if (r.error) throw r.error;
  return r.status === 0 ? null : r.stderr.trim().split("\n").pop();
}

test("code lessons: every generated snippet is valid code (checked by a real parser)", () => {
  const codeIs = C.LESSONS.map((L, i) => (L.kind === "code" ? i : -1)).filter((i) => i >= 0);
  assert.equal(codeIs.length, 3);
  const seen = new Set();
  // Many snippets in one parser call per lesson: each is wrapped so an error names it.
  for (const i of codeIs) {
    for (let seed = 1; seed <= 300; seed++) {
      for (const sn of C.codeSnippets(i, C.makeRng(seed * 7 + i), 1)) {
        const src = sn.join("\n") + "\n";
        seen.add(src);
      }
    }
  }
  const all = [...seen];
  const batch = all.map((src, n) => `def _s${n}():\n` + src.split("\n").map((l) => (l ? "    " + l : l)).join("\n") + "    pass\n").join("\n");
  assert.equal(parsePython(batch), null, "batch failed to parse");
  for (const src of all.slice(0, 120)) assert.equal(parsePython(src), null, src); // and a sample on their own
  assert.ok(all.length > 150, `variety: ${all.length} different snippets`);
  // Whole practice and speed-test texts parse too, and use only taught keys.
  for (const i of codeIs) for (const mode of ["learn", "practice", "gate"]) for (let seed = 1; seed <= 15; seed++) {
    const t = C.makeText(i, mode, C.makeRng(seed));
    assert.equal(parsePython(t + "\n"), null, t);
  }
});

test("code lessons: the example from the brief, random names, comments only in typing steps", () => {
  const c1 = C.LESSONS.findIndex((L) => L.id === "code1");
  let found = false;
  for (let seed = 1; seed < 200 && !found; seed++) found = C.makeText(c1, "practice", C.makeRng(seed)).includes("# Store two variables then print to the console\n");
  assert.ok(found);
  const a = C.makeText(c1, "gate", C.makeRng(1)), b = C.makeText(c1, "gate", C.makeRng(2));
  assert.notEqual(a, b);
  const c3 = C.LESSONS.findIndex((L) => L.id === "code3");
  const ps = C.makePrompts(c3, null, C.makeRng(4), 22);
  assert.ok(ps.every((p) => !p.startsWith("#") && p === p.trim()), "challenge strings: one line each, no comments, no indent");
  assert.ok(ps.some((p) => p.startsWith("for ")));
});

test("auto-indent: after Enter the leading spaces are typed for you and don't count", () => {
  const s = C.createSession("if x:\n    y", { autoIndent: true });
  for (const ch of "if x:\n") s.press(ch, 0);
  assert.equal(s.expected(), "y", "jumped over the indent");
  assert.equal(s.press("y", 6000).done, true);
  const st = s.stats(6000);
  assert.equal(st.chars, 7); // 11 characters minus 4 automatic spaces
  const manual = C.createSession("if x:\n    y", { autoIndent: false });
  for (const ch of "if x:\n") manual.press(ch, 0);
  assert.equal(manual.expected(), " ", "with autoIndent off the student types the spaces");
});

const M = require("../js/modes.js");

/** Drives the ONE round model with a steady typist, optionally drawing every frame through a mode adapter. */
function modelRound(i, factor, seed, mode, opts = {}) {
  const t = C.targetFor(i).wpm;
  const prompts = C.makePrompts(i, null, C.makeRng(seed), t);
  const round = C.createRound({ targetWpm: t, prompts });
  const cps = t * 5 / 60 * factor, dt = 50;
  // The typist's key times: one key per 1/cps, plus a "reading the next string" pause where the space would be.
  round.begin(0);
  let k = 0, ms = 0, lay = null, maxSpeed = 0, maxVisible = 0;
  const env = { W: 1300, H: 400, reduced: !!opts.reduced, textOn: opts.textOn || "objects", lesson: i, lessons: C.LESSONS.length };
  while (round.state === "play" && ms < 10 * 60000) {
    ms += dt;
    round.frame(dt, ms);
    while (round.state === "play" && k < Math.floor(ms / 1000 * cps)) {
      const s = round.session;
      if (s.pos < s.text.length) round.type(s.expected(), ms);
      k++;
      if (round.session !== s) k++; // next string: the gap costs one key's time
    }
    if (mode) {
      const snap = round.snapshot(ms);
      const next = M.get(mode).layout(snap, lay, { ...env, dt });
      if (lay) for (const c of next.carriers) {
        const was = lay.carriers.find((x) => x.k === c.k);
        if (was) maxSpeed = Math.max(maxSpeed, Math.abs(c.x - was.x) / (dt / 1000));
      }
      maxVisible = Math.max(maxVisible, next.carriers.length);
      lay = next;
    }
  }
  const r = round.result();
  return { eaten: r.eaten, chars: Math.round(r.progress * 1e6), wpm: r.wpm.toFixed(6), acc: r.accuracy, maxSpeed, maxVisible };
}

test("modes are renderers only: identical outcomes through every mode adapter, text on objects or card (x0.8, x1.0, x1.03, x1.1)", () => {
  const lessons = [0, 4, 13, 14, 15, 22, 23, 28, 29, 31];
  const tally = { 0.8: 0, 1: 0, 1.03: 0, 1.1: 0 }, runs = { 0.8: 0, 1: 0, 1.03: 0, 1.1: 0 };
  for (const i of lessons) for (const f of [0.8, 1.0, 1.03, 1.1]) for (const seed of [5, 17]) {
    const base = modelRound(i, f, i * 31 + seed, null);
    for (const m of ["shark", "scuba", "space"]) for (const reduced of [false, true]) for (const textOn of ["objects", "card"]) {
      const via = modelRound(i, f, i * 31 + seed, m, { reduced, textOn });
      assert.deepEqual({ ...via, maxSpeed: 0, maxVisible: 0 }, { ...base, maxSpeed: 0, maxVisible: 0 }, `lesson ${i + 1} x${f} ${m}`);
      if (!reduced) assert.ok(via.maxSpeed <= C.CONFIG.game.labelMaxPxPerSec + 1e-6, `${m}: labels moved at ${via.maxSpeed.toFixed(0)} px/s`);
      assert.ok(via.maxVisible <= C.CONFIG.game.maxCarriers, `${m}: ${via.maxVisible} carriers visible`);
    }
    runs[f]++; if (!base.eaten) tally[f]++;
    if (f === 0.8) assert.ok(base.eaten, `lesson ${i + 1}: x0.8 is caught`);
    if (f === 1.0) assert.ok(base.eaten, `lesson ${i + 1}: steady at the target is caught`);
    if (f === 1.1) assert.ok(!base.eaten, `lesson ${i + 1}: x1.1 escapes`);
  }
  console.log("      escapes by speed:", Object.keys(runs).map((f) => `x${f}: ${tally[f]}/${runs[f]}`).join(", "));
});

test("round model: snapshots are frozen (a renderer can't change the game), idle is caught, wrong key lunges", () => {
  const round = C.createRound({ targetWpm: 20, prompts: ["fj", "jf", "ff"] });
  round.begin(0);
  const snap = round.snapshot(0);
  assert.throws(() => { "use strict"; snap.distance = 100; });
  assert.throws(() => { "use strict"; snap.active.pos = 2; });
  assert.throws(() => { "use strict"; snap.prompts.push({}); });
  const d0 = round.snapshot(0).distance;
  round.type("k", 10);
  assert.equal(round.snapshot(10).distance, d0 - C.CONFIG.shark.errorLunge);
  let t = 10;
  while (round.state === "play" && t < 10000) { t += 50; round.frame(50, t); }
  assert.equal(round.result().eaten, true);
  assert.ok(t < 5000, "idle swimmer is caught in under 5 s");
  for (const m of M.list()) assert.ok(typeof m.layout === "function" && typeof m.paint === "function" && m.thumb && m.endlessName);
  assert.deepEqual(M.list().map((m) => m.endlessName), ["Endless swim", "Endless dive", "Hold the line"]);
});

/** A key-masher: random keys from the lesson (or two keys alternating), steady at `speed` x the target. */
function mashRound(i, mode, { endless = false, style = "random", speed = 2, seed = 1 } = {}) {
  const t = C.targetFor(i).wpm, rng = C.makeRng(seed);
  const keys = [...C.allowedChars(i)].filter((c) => c !== "\n");
  const two = C.LESSONS[i].keys.filter((k) => k.length === 1 && k !== "\n").concat(keys).slice(0, 2);
  const round = C.createRound({ targetWpm: t, prompts: endless ? C.makePrompts(i, 12, rng) : C.makePrompts(i, null, rng, t), endless, more: () => C.makePrompts(i, 10, rng) });
  const gap = 1000 / (t * 5 / 60 * speed), dt = 25;
  round.begin(0);
  let ms = 0, next = gap, n = 0, lay = null;
  while (round.state === "play" && ms < 5 * 60000) {
    ms += dt; round.frame(dt, ms);
    while (round.state === "play" && ms >= next) {
      const ch = style === "alternate" ? two[n++ % 2] : keys[Math.floor(rng() * keys.length)];
      round.type(ch, ms); next += gap;
    }
    if (mode) lay = M.get(mode).layout(round.snapshot(ms), lay, { W: 1300, H: 420, dt, reduced: false });
  }
  return { ...round.result(), ms };
}

test("anti-mashing: random or alternating key mashers are caught quickly and never pass (every mode, endless too)", () => {
  const lessons = [0, 1, 4, 13, 15, 23, 29];
  let worst = 0;
  for (const i of lessons) for (const style of ["random", "alternate"]) for (const speed of [1, 2, 4]) for (const endless of [false, true]) {
    const base = mashRound(i, null, { endless, style, speed, seed: i + 3 });
    for (const m of ["shark", "scuba", "space"]) {
      const via = mashRound(i, m, { endless, style, speed, seed: i + 3 });
      assert.equal(via.ms, base.ms, `lesson ${i + 1} ${style} x${speed} ${m}: same outcome through the renderer`);
    }
    assert.ok(base.eaten, `lesson ${i + 1}: ${style} masher at x${speed} ${endless ? "(endless)" : ""} is caught`);
    assert.ok(base.ms < 15000, `lesson ${i + 1}: ${style} x${speed} caught quickly (${(base.ms / 1000).toFixed(1)} s)`);
    worst = Math.max(worst, base.ms);
    if (!endless) {
      const p = { lessons: {} };
      assert.equal(C.recordResult(p, i, "shark", base, C.targetFor(i)).passed, false, "a masher never passes");
    }
  }
  console.log(`      slowest masher caught after ${(worst / 1000).toFixed(1)} s`);
});

test("lockout: a wrong key locks input; keys during the lock are errors and restart it", () => {
  const round = C.createRound({ targetWpm: 20, prompts: ["fjfj", "jjff", "ffjj"] });
  round.begin(0);
  const cool = C.CONFIG.shark.errorCooldownMs;
  assert.equal(round.type("k", 100).ok, false);
  assert.ok(round.snapshot(100 + cool - 1).locked);
  const d = round.snapshot(150).distance;
  const r = round.type("f", 150); // the right key, but still locked
  assert.equal(r.ok, false); assert.equal(r.locked, true);
  assert.equal(round.snapshot(150).distance, d - C.CONFIG.shark.errorLunge, "a locked key still lunges");
  assert.ok(round.snapshot(150 + cool - 1).locked, "the lock restarted");
  assert.ok(!round.snapshot(150 + cool + 1).locked);
  assert.equal(round.type("f", 150 + cool + 1).ok, true);
  assert.equal(round.snapshot(600).errors, 2);
});

test("live accuracy: under 90% over the last keys makes the threat surge, in endless too", () => {
  for (const endless of [false, true]) {
    const round = C.createRound({ targetWpm: 20, prompts: Array(20).fill("fjfjfj"), endless, more: () => Array(10).fill("fjfj") });
    round.begin(0);
    let t = 0;
    for (let n = 0; n < 12; n++) { t += 500; round.type(round.session.expected(), t); }
    round.frame(10, t);
    assert.ok(!round.snapshot(t).surging);
    const f0 = round.snapshot(t).factor;
    t += 500; round.type("k", t); t += 500; round.type("k", t);
    t += 500; round.frame(10, t);
    assert.ok(round.snapshot(t).surging, "2 wrong in 14 keys is under 90%");
    assert.ok(Math.abs(round.snapshot(t).factor / f0 - C.CONFIG.shark.lowAccuracySurge) < 0.05);
  }
});

test("endless keeps speeding up: +3% every 10 s with no cap, so every run ends", () => {
  assert.ok(Math.abs(C.endlessFactor(10) - 1.03) < 1e-9);
  assert.ok(C.endlessFactor(600) > 2);
  // A perfect typist at 1.5x the target is still caught.
  const t = 30, cps = t * 5 / 60 * 1.5;
  const round = C.createRound({ targetWpm: t, prompts: C.makePrompts(10, 12, C.makeRng(2)), endless: true, more: () => C.makePrompts(10, 10, C.makeRng(3)) });
  round.begin(0);
  let ms = 0, k = 0;
  while (round.state === "play" && ms < 30 * 60000) { ms += 50; round.frame(50, ms); while (round.state === "play" && k < Math.floor(ms / 1000 * cps)) { round.type(round.session.expected(), ms); k++; } }
  assert.ok(round.result().eaten && ms > 60000, `caught after ${(ms / 1000).toFixed(0)} s`);
});

test("trophies: bronze at the goal, silver at 1.1x, gold at 1.2x", () => {
  assert.equal(C.medalFor({ wpm: 20, target: 20 }), "bronze");
  assert.equal(C.medalFor({ wpm: 22, target: 20 }), "silver");
  assert.equal(C.medalFor({ wpm: 24, target: 20 }), "gold");
  assert.equal(C.medalFor({ wpm: 19, target: 20 }), null);
  const p = { lessons: { fj: { done: true, bestShark: { wpm: 25, target: 20 } } } };
  assert.equal(C.lessonMedal(p, 0), "gold");
  assert.equal(C.lessonMedal(p, 1), null);
});

test("student-facing text has no em dashes or spaced en dashes", () => {
  const fs = require("node:fs"), path = require("node:path");
  for (const f of ["js/app.js", "js/config.js", "js/core.js", "js/hands.js", "js/modes.js", "js/code.js", "js/sentences.js", "index.html"]) {
    const src = fs.readFileSync(path.join(__dirname, "..", f), "utf8");
    const strings = src.match(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g) || [];
    for (const s of strings) assert.ok(!/\u2014| \u2013 /.test(s), `${f}: ${s.slice(0, 80)}`);
  }
});

console.log(`\n${passed} tests passed${process.exitCode ? ", some FAILED" : ""}`);
