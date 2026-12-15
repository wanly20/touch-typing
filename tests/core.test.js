// Unit tests for js/core.js. Run: node tests/core.test.js
"use strict";
const assert = require("node:assert/strict");
const C = require("../js/core.js");

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("ok  ", name); }
  catch (e) { console.error("FAIL", name, "\n   ", e.message); process.exitCode = 1; }
}

test("lessons add 1-2 keys each and never repeat a key", () => {
  const seen = new Set();
  for (const L of C.LESSONS) {
    assert.ok(L.keys.length <= 2, L.id);
    for (const k of L.keys) { assert.ok(!seen.has(k), `repeat ${k}`); seen.add(k); }
  }
  for (const c of "abcdefghijklmnopqrstuvwxyz") assert.ok(seen.has(c), `missing ${c}`);
  for (const c of "0123456789") assert.ok(seen.has(c), `missing ${c}`);
});

test("generated text uses only keys learnt so far (every lesson, every mode)", () => {
  for (let i = 0; i < C.LESSONS.length; i++) {
    const allowed = C.allowedChars(i);
    for (let seed = 1; seed <= 40; seed++) {
      const rng = C.makeRng(seed * 97 + i);
      const texts = [C.makeText(i, "learn", rng), C.makeText(i, "practice", rng), C.makeText(i, "gate", rng), ...C.makePrompts(i, 12, rng)];
      for (const t of texts) {
        for (const ch of t) assert.ok(allowed.has(ch), `lesson ${i + 1} (${C.LESSONS[i].id}) used "${ch}" in "${t}"`);
        assert.ok(!/^ | $|  /.test(t), `bad spacing in lesson ${i + 1}: "${t}"`);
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
      assert.ok(at1.prompts >= C.CONFIG.shark.minPrompts);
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

console.log(`\n${passed} tests passed${process.exitCode ? ", some FAILED" : ""}`);
