/*
 * Code lessons: small, real, correct programs (every one is checked by
 * tests/core.test.js with a real parser). Names and numbers change every time.
 * The app never names the language: the lessons are just called "Code".
 *
 * A snippet is an array of lines. Indented lines start with spaces (CONFIG.code.indent);
 * with CONFIG.code.autoIndent those spaces are typed for the student after Enter.
 *
 * Only keys taught before the code lessons are used: letters, Shift, digits,
 * space, Enter and  , . ' ? = + ( ) # " - * / [ ] : < >
 */
(function (root) {
  "use strict";

  // School-appropriate names. No underscores (_ is not taught).
  const NUMBER_NAMES = ["apples", "pears", "books", "pens", "goals", "points", "lives", "coins", "laps", "steps",
    "stars", "seeds", "shells", "width", "height", "speed", "level", "count", "boxes", "tickets", "cats", "dogs",
    "num1", "num2", "num3", "marks", "runs", "trees", "chairs", "pages"];
  const LISTS = [
    { name: "pets", one: "pet", items: ["cat", "dog", "fish", "bird", "frog", "mouse"] },
    { name: "fruits", one: "fruit", items: ["apple", "pear", "kiwi", "plum", "lime", "mango"] },
    { name: "colours", one: "colour", items: ["red", "blue", "green", "pink", "gold", "grey"] },
    { name: "sports", one: "sport", items: ["netball", "soccer", "tennis", "cricket", "hockey", "golf"] },
    { name: "planets", one: "planet", items: ["mars", "venus", "earth", "saturn", "jupiter"] },
  ];
  const WORDS = ["hello", "shark", "ocean", "robot", "pizza", "rocket", "summer", "tiger", "music", "beach"];
  const MESSAGES = [["big", "small"], ["well done", "keep going"], ["yes", "no"], ["high", "low"], ["fast", "slow"]];
  const COUNT_NAMES = ["i", "n", "k", "x"];

  const pick = (rng, a) => a[Math.floor(rng() * a.length)];
  const int = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  /** n different items from an array. */
  function several(rng, a, n) {
    const pool = a.slice(), out = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return out;
  }
  const quote = (s) => `"${s}"`;

  // Each template: [level it is introduced, function(rng, ind) -> lines]
  const T = [
    // ----- Code 1: variables and print -----
    [1, (r) => {
      const [a, b] = several(r, NUMBER_NAMES, 2);
      const op = pick(r, ["+", "+", "-", "*"]);
      const what = { "+": "", "-": " (take away)", "*": " (times)" }[op];
      return [`# Store two variables then print to the console${what}`, `${a} = ${int(r, 1, 20)}`, `${b} = ${int(r, 1, 9)}`, `print(${a}${op}${b})`];
    }],
    [1, (r) => {
      const v = pick(r, ["score", "points", "coins", "goals"]), n = int(r, 1, 50), m = int(r, 2, 9);
      return ["# Add to a score", `${v} = ${n}`, `${v} = ${v} + ${m}`, `print(${v})`];
    }],
    [1, (r) => {
      const v = pick(r, ["word", "name", "animal", "greeting"]);
      return ["# Store a word and print it", `${v} = ${quote(pick(r, WORDS))}`, `print(${v})`];
    }],
    [1, (r) => {
      const [a, b] = several(r, NUMBER_NAMES, 2);
      return ["# Work out the total", `${a} = ${int(r, 2, 12)}`, `${b} = ${int(r, 2, 12)}`, `total = ${a} * ${b}`, `print(total)`];
    }],
    [1, (r) => {
      const [a, b] = several(r, NUMBER_NAMES, 2);
      return ["# Share them out", `${a} = ${int(r, 2, 9) * 6}`, `${b} = ${pick(r, [2, 3, 6])}`, `print(${a} / ${b})`];
    }],
    // ----- Code 2: lists and if -----
    [2, (r) => {
      const L = pick(r, LISTS), items = several(r, L.items, int(r, 2, 3));
      const k = int(r, 0, items.length - 1);
      return [`# Make a list and print item ${k}`, `${L.name} = [${items.map(quote).join(", ")}]`, `print(${L.name}[${k}])`];
    }],
    [2, (r) => {
      const v = pick(r, ["scores", "ages", "marks", "laps"]);
      return ["# Add two numbers from a list", `${v} = [${int(r, 1, 9)}, ${int(r, 1, 9)}, ${int(r, 1, 9)}]`, `print(${v}[0] + ${v}[2])`];
    }],
    [2, (r) => {
      const L = pick(r, LISTS), items = several(r, L.items, 3);
      return ["# Print the first two items", `${L.name} = [${items.map(quote).join(", ")}]`, `print(${L.name}[0:2])`];
    }],
    [2, (r, ind) => {
      const v = pick(r, ["x", "n", "size", "speed"]), lim = int(r, 3, 8), [yes] = pick(r, MESSAGES);
      return [`# Check if a number is more than ${lim}`, `${v} = ${int(r, 1, 12)}`, `if ${v} > ${lim}:`, `${ind}print(${quote(yes)})`];
    }],
    [2, (r, ind) => {
      const v = pick(r, ["score", "marks", "level", "points"]), lim = int(r, 4, 9), [a, b] = pick(r, MESSAGES);
      return [`${v} = ${int(r, 1, 12)}`, `if ${v} < ${lim}:`, `${ind}print(${quote(a)})`, "else:", `${ind}print(${quote(b)})`];
    }],
    // ----- Code 3: for loops -----
    [3, (r, ind) => {
      const n = int(r, 3, 9), c = pick(r, COUNT_NAMES);
      return [`# Count from 0 to ${n - 1}`, `for ${c} in range(${n}):`, `${ind}print(${c})`];
    }],
    [3, (r, ind) => {
      const L = pick(r, LISTS), items = several(r, L.items, int(r, 2, 3));
      return [`# Print each ${L.one} in the list`, `${L.name} = [${items.map(quote).join(", ")}]`, `for ${L.one} in ${L.name}:`, `${ind}print(${L.one})`];
    }],
    [3, (r, ind) => {
      const n = int(r, 3, 9), c = pick(r, COUNT_NAMES);
      return [`# Add up the numbers 0 to ${n - 1}`, "total = 0", `for ${c} in range(${n}):`, `${ind}total = total + ${c}`, "print(total)"];
    }],
    [3, (r, ind) => {
      const n = int(r, 5, 9), lim = int(r, 1, n - 2), c = pick(r, COUNT_NAMES);
      return [`# Print the numbers bigger than ${lim}`, `for ${c} in range(${n}):`, `${ind}if ${c} > ${lim}:`, `${ind}${ind}print(${c})`];
    }],
    [3, (r, ind) => {
      const n = int(r, 2, 5), w = pick(r, WORDS);
      return [`# Say it ${n} times`, `for i in range(${n}):`, `${ind}print(${quote(w)})`];
    }],
  ];

  /**
   * One snippet for a code lesson at `level` (1-3). New templates for the level
   * come up most often; earlier ones are mixed in for revision.
   */
  function snippet(level, rng, indent = 4) {
    const ind = " ".repeat(indent);
    const fresh = T.filter(([l]) => l === level), old = T.filter(([l]) => l < level);
    const from = old.length && rng() < 0.3 ? old : fresh;
    return pick(rng, from)[1](rng, ind);
  }

  const api = { snippet, TEMPLATES: T.length };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TypingCode = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
