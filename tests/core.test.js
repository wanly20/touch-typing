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

test("targets rise with letters known; multiplier is clamped", () => {
  const ids = C.LESSONS.map((L) => L.id);
  assert.equal(C.targetFor(0).wpm, C.CONFIG.wpm.first);
  assert.equal(C.targetFor(ids.indexOf("z")).wpm, C.CONFIG.wpm.allLetters);
  assert.equal(C.targetFor(ids.indexOf("words")).wpm, C.CONFIG.wpm.realWords);
  for (let i = 1; i <= ids.indexOf("z"); i++) assert.ok(C.targetFor(i).wpm >= C.targetFor(i - 1).wpm);
  assert.equal(C.targetFor(0, 2).wpm, Math.round(C.CONFIG.wpm.first * C.CONFIG.multiplier.max));
  assert.equal(C.targetFor(0, "nonsense").wpm, C.CONFIG.wpm.first);
  assert.equal(C.targetFor(0).accuracy, C.CONFIG.accuracy);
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

test("shark: at target speed it holds, slower it eats you, errors lunge", () => {
  const target = 20, cps = target * 5 / 60;
  const run = (speedFactor, seconds) => {
    const sh = C.createShark(target);
    let carry = 0;
    for (let t = 0; t < seconds * 10 && !sh.eaten; t++) {
      sh.tick(100);
      carry += cps * speedFactor * 0.1;
      while (carry >= 1) { sh.correct(); carry--; }
    }
    return sh;
  };
  assert.ok(!run(1.0, 60).eaten);
  assert.ok(run(1.0, 60).distance > C.CONFIG.shark.startDistance - 5);
  assert.ok(run(0.7, 60).eaten);
  assert.ok(run(0, 60).eaten);
  const sh = C.createShark(target); const d = sh.distance; sh.error();
  assert.equal(sh.distance, d - C.CONFIG.shark.errorLunge);
  const far = run(2, 60); assert.ok(far.distance <= C.CONFIG.shark.maxDistance);
});

test("shark rounds are sized by time: 80% of target is eaten, target speed survives (every lesson)", () => {
  for (let i = 0; i < C.LESSONS.length; i++) {
    const t = C.targetFor(i).wpm;
    for (const [factor, shouldEat] of [[0.8, true], [1.0, false]]) {
      const ps = C.makePrompts(i, null, C.makeRng(i + 3), t);
      assert.ok(ps.length >= C.CONFIG.shark.minPrompts);
      const chars = ps.reduce((a, p) => a + p.length + 1, 0);
      const sh = C.createShark(t), cps = t * 5 / 60 * factor;
      let typed = 0;
      for (let ms = 0; typed < chars && !sh.eaten; ms += 50) {
        sh.tick(50);
        while (typed < Math.floor(ms / 1000 * cps)) { sh.correct(); typed++; }
      }
      assert.equal(sh.eaten, shouldEat, `lesson ${i + 1} at ${factor * 100}% of ${t} WPM`);
    }
  }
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
