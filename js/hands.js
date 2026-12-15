/*
 * Shark Typing: the hands on the keyboard picture, and the short "where do my
 * hands go?" intros for lessons 1 to 5. Original drawing, no DOM needed to
 * work out the positions (tests/core.test.js loads this file too).
 *
 * All positions are in key widths: x runs along the keyboard, y is the row
 * (0 to 1 is the number row, 2 to 3 the home row, 4 to 5 the space bar).
 */
(function (root, factory) {
  const isNode = typeof module === "object" && module.exports;
  const api = factory(isNode ? require("./core.js") : root.TypingCore);
  if (isNode) module.exports = api;
  else root.TypingHands = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (C) {
  "use strict";

  // [key, width, label]. Widths are a standard US keyboard's: every row is 15 keys wide.
  const KB_ROWS = [
    [["`"], ["1"], ["2"], ["3"], ["4"], ["5"], ["6"], ["7"], ["8"], ["9"], ["0"], ["-"], ["="], ["Backspace", 2, "⌫"]],
    [["Tab", 1.5, "Tab"], ["q"], ["w"], ["e"], ["r"], ["t"], ["y"], ["u"], ["i"], ["o"], ["p"], ["["], ["]"], ["\\", 1.5]],
    [["Search", 1.75, "Search"], ["a"], ["s"], ["d"], ["f"], ["g"], ["h"], ["j"], ["k"], ["l"], [";"], ["'"], ["Enter", 2.25, "Enter"]],
    [["ShiftLeft", 2.25, "Shift"], ["z"], ["x"], ["c"], ["v"], ["b"], ["n"], ["m"], [","], ["."], ["/"], ["ShiftRight", 2.75, "Shift"]],
  ];
  const COLS = 15, DEPTH = 6.75;     // the picture's size, with the hands below the keys

  /** Where each key is: { x, y, w } in key widths. */
  const KEY_BOX = {};
  const placeRow = (row, y) => { let x = 0; for (const [k, w = 1] of row) { KEY_BOX[k] = { x, y, w }; x += w; } };
  KB_ROWS.forEach(placeRow);
  // The bottom row: the space bar runs from the left edge of C to the right edge of M.
  const spaceL = KEY_BOX.c.x, spaceR = KEY_BOX.m.x + KEY_BOX.m.w, side = KEY_BOX.ShiftLeft.w, rest = COLS - spaceR;
  KB_ROWS.push([["CtrlLeft", side, "Ctrl"], ["AltLeft", spaceL - side, "Alt"], [" ", spaceR - spaceL, "Space"], ["AltRight", rest / 2, "Alt"], ["CtrlRight", rest / 2, "Ctrl"]]);
  placeRow(KB_ROWS[4], 4);
  const MODIFIERS = new Set(["Search", "CtrlLeft", "AltLeft", "AltRight", "CtrlRight"]); // drawn faintly, never a key to press

  const GAP = 0.09;       // the space between keys
  const TIP_Y = 0.79;     // fingertips land on the lower part of a key, so the letter stays clear
  // On the widest keys the fingertip lands on the end nearest to the hand.
  const TIP_X = { Enter: 13.3, ShiftLeft: 1.5, ShiftRight: 12.9 };
  const THUMB_X = { lt: 6.0, rt: 7.4 };
  function tipOn(key, finger) {
    const b = KEY_BOX[key];
    const x = key === " " ? THUMB_X[finger] : TIP_X[key] || b.x + (b.w - GAP) / 2;
    return [x, b.y + TIP_Y];
  }

  const LEFT = ["lp", "lr", "lm", "li", "lt"], RIGHT = ["ri", "rm", "rr", "rp", "rt"];
  const FINGERS = [...LEFT, ...RIGHT];
  const HOME_KEY = { ...C.HOME, lt: " ", rt: " " };
  const MID = (homeTipX("a") + homeTipX(";")) / 2;      // the line between the two hands
  function homeTipX(k) { return KEY_BOX[k].x + (1 - GAP) / 2; }
  const mirror = ([x, y]) => [2 * MID - x, y];
  // Left hand (the right hand is its mirror image).
  const KNUCKLE = { p: [2.92, 5.3], r: [3.55, 5.02], m: [4.2, 4.95], i: [4.85, 5.08], t: [4.75, 6.15] };
  const WIDTH = { p: 0.5, r: 0.56, m: 0.58, i: 0.58, t: 0.6 };
  const PALM = [[2.95, 5.4], [3.55, 5.15], [4.2, 5.1], [4.82, 5.25], [4.9, 6.0], [4.65, 6.6], [4.6, 7.4], [3.4, 7.4], [3.35, 6.6], [2.98, 6.0]];
  const base = (f) => (f[0] === "l" ? KNUCKLE[f[1]] : mirror(KNUCKLE[f[1]]));

  const n2 = (v) => Math.round(v * 100); // to drawing units
  const pt = (p) => `${n2(p[0])} ${n2(p[1])}`;
  /** A finger from its knuckle to `tip`, slightly arched. */
  function fingerPath(f, tip) {
    const b = base(f), side = f[0] === "l" ? -1 : 1;
    const bend = f[1] === "t" ? 0.1 : f[1] === "p" ? 0.22 : f[1] === "r" ? 0.12 : f[1] === "m" ? 0.03 : -0.1;
    const c = [(b[0] + tip[0]) / 2 + side * bend, (b[1] + tip[1]) / 2 + (f[1] === "t" ? 0.22 : 0)];
    return `M${pt(b)} Q${pt(c)} ${pt(tip)}`;
  }
  /** A fingernail near the tip, pointing the way the finger points. */
  function nailPath(tip, d) {
    const c = d.match(/-?\d+/g).map(Number).slice(2, 4), t = [n2(tip[0]), n2(tip[1])];
    const len = Math.hypot(t[0] - c[0], t[1] - c[1]) || 1, u = [(t[0] - c[0]) / len, (t[1] - c[1]) / len];
    const at = (k) => `${Math.round(t[0] + u[0] * k)} ${Math.round(t[1] + u[1] * k)}`;
    return `M${at(-2)} L${at(11)}`;
  }
  const homeTip = (f) => tipOn(HOME_KEY[f], f);
  /** An untaught finger: short and relaxed, not touching any key it would use. */
  function relaxedTip(f) {
    const b = base(f), h = homeTip(f), t = f[1] === "t" ? 0.6 : 0.5;
    return [b[0] + (h[0] - b[0]) * t, b[1] + (h[1] - b[1]) * t];
  }

  /** What to press for a character: [{ finger, key, tip }], with the Shift first if it needs one. */
  function pressesFor(ch) {
    if (ch == null) return [];
    const k = C.baseKey(ch), f = C.fingerFor(ch);
    if (!f) return [];
    const key = k === "\n" ? "Enter" : k, finger = f === "th" ? "rt" : f; // either thumb is fine: the right one is drawn
    const out = [{ finger, key, tip: tipOn(key, finger) }];
    const side = C.shiftSideFor(ch);
    if (side) {
      const sf = side === "left" ? "lp" : "rp", sk = side === "left" ? "ShiftLeft" : "ShiftRight";
      out.unshift({ finger: sf, key: sk, tip: tipOn(sk, sf) });
    }
    return out;
  }

  /** Fingers taught by lesson i: lesson 1 index fingers and thumbs, then one pair a lesson. */
  function placedFor(i) {
    const kinds = ["i", "t", ...(i >= 1 ? ["m"] : []), ...(i >= 2 ? ["r"] : []), ...(i >= 3 ? ["p"] : [])];
    return FINGERS.filter((f) => kinds.includes(f[1]));
  }

  /** The drawing. Fingers in `placed` rest on their keys, the others are very faint and relaxed. */
  function svg(placed) {
    const on = new Set(placed);
    // Rounded outline: curves through the middle of each side.
    const palm = (side) => {
      const P = PALM.map((p) => (side === "l" ? p : mirror(p))), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      return `M${pt(mid(P[P.length - 1], P[0]))} ` + P.map((p, k) => `Q${pt(p)} ${pt(mid(p, P[(k + 1) % P.length]))}`).join(" ") + " Z";
    };
    const group = (cls, fingers, palms) => {
      const lines = (c, extra) => palms.map((s) => `<path class="${c} palm" d="${palm(s)}" style="stroke-width:${40 + extra}"/>`).join("")
        + fingers.map((f) => `<path class="${c}" data-rest="${f}" d="${fingerPath(f, on.has(f) ? homeTip(f) : relaxedTip(f))}" style="stroke-width:${n2(WIDTH[f[1]]) + extra}"/>`).join("");
      return `<g class="${cls}">${lines("h-line", 9)}${lines("h-fill", 0)}</g>`;
    };
    const sides = ["l", "r"], has = (s) => FINGERS.every((f) => f[0] !== s || on.has(f)); // the palm is clear once its whole hand is placed
    const active = FINGERS.map((f) => {
      const d = fingerPath(f, homeTip(f)), w = n2(WIDTH[f[1]]);
      return `<g class="h-active" data-f="${f}"><path class="h-line" d="${d}" style="stroke-width:${w + 13}"/><path class="h-fill" d="${d}" style="stroke-width:${w}"/><path class="h-nail" d="${nailPath(homeTip(f), d)}"/></g>`;
    }).join("");
    // The solid finger melts into the hand at its knuckle.
    const fade = (id, c, y0, y1) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${y1}"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`;
    const defs = fade("hf-line", "#12304a", 465, 505) + fade("hf-fill", "#4db3f6", 480, 545) + fade("ht-line", "#12304a", 550, 590) + fade("ht-fill", "#4db3f6", 570, 630)
      + fade("hp-line", "#3c5a73", 440, 480) + fade("hp-fill", "#dfe9f1", 480, 530) + fade("hq-line", "#3c5a73", 515, 555) + fade("hq-fill", "#dfe9f1", 555, 610);
    return `<svg class="hands" viewBox="0 0 ${COLS * 100} ${DEPTH * 100}" aria-hidden="true" focusable="false"><defs>${defs}</defs>
      ${group("h-relaxed", FINGERS.filter((f) => !on.has(f)), sides.filter((s) => !has(s)))}
      ${sides.map((s) => group(`h-placed ${has(s) ? "" : "h-part"}`, FINGERS.filter((f) => f[0] === s && on.has(f)), has(s) ? [s] : [])).join("")}
      ${active}</svg>`;
  }

  /** Make these fingers solid and send them to their keys; all others go home. */
  function setActive(el, presses) {
    const by = new Map(presses.map((p) => [p.finger, p]));
    el.querySelectorAll(".h-active").forEach((g) => {
      const f = g.dataset.f, p = by.get(f);
      const d = fingerPath(f, p ? p.tip : homeTip(f));
      g.querySelectorAll(".h-line, .h-fill").forEach((path) => { if (path.getAttribute("d") !== d) path.setAttribute("d", d); });
      g.querySelector(".h-nail").setAttribute("d", nailPath(p ? p.tip : homeTip(f), d));
      g.classList.toggle("is-on", !!p);
    });
    el.querySelectorAll("[data-rest]").forEach((path) => path.classList.toggle("is-away", by.has(path.dataset.rest)));
  }

  /* ---------------- The intros (lessons 1 to 5) ---------------- */

  // One idea per screen. `keys`: what to press to go on. `placed`: fingers drawn in place
  // (default: everything taught so far). `group`: keys marked together. `text`: use the typing display.
  const INTROS = {
    fj: [
      { say: "Put your left index finger on F.", more: "Your index finger is the one next to your thumb.", keys: "f", placed: ["li"] },
      { say: "Put your right index finger on J.", more: "Keep your left index finger on F.", keys: "j", placed: ["li", "ri"] },
      { say: "Feel the small bumps on F and J.", more: "They help you find your place without looking. Close your eyes. Find the bumps. Press F, then J.", keys: "fj", placed: ["li", "ri"], bumps: true },
      { say: "Press the space bar with your thumb.", more: "Use whichever thumb feels natural. Your index fingers stay on F and J.", keys: " " },
      { say: "Now try it: F, space, J.", more: "The low bracket in the text means press space.", keys: "f j", text: true },
    ],
    dk: [
      { say: "Find the bumps. Index fingers on F and J.", more: "Try it without looking down.", keys: "fj", placed: ["li", "ri", "lt", "rt"], bumps: true },
      { say: "Your middle fingers go right next to them: left on D, right on K.", more: "", keys: "dk" },
      { say: "This is the start of the home row.", more: "Each finger has its own home key. After every key, it comes back home.", keys: "dfjk", group: "dfjk" },
    ],
    sl: [
      { say: "Add your ring fingers: left on S, right on L.", more: "Your other fingers stay on their home keys.", keys: "sl" },
    ],
    "a;": [
      { say: "Add your little fingers: left on A, right on ;", more: "Your other fingers stay on their home keys.", keys: "a;" },
      { say: "That's the whole home row: A S D F and J K L ;", more: "Your fingers start here every time. Press each key, from left to right.", keys: "asdfjkl;", group: "asdfjkl;" },
    ],
    gh: [
      { say: "G and H are between your hands.", more: "Reach with your index finger, then come back home.", keys: "gh" },
    ],
  };
  /** The intro screens of one lesson ("only") or of every lesson up to it ("upTo"), with `lesson` added. */
  function introScreens(i, how) {
    const out = [];
    for (let n = how === "upTo" ? 0 : i; n <= i && n < C.LESSONS.length; n++) {
      for (const s of INTROS[C.LESSONS[n].id] || []) out.push({ placed: placedFor(n), more: "", ...s, lesson: n });
    }
    return out;
  }

  return { KB_ROWS, MODIFIERS, KEY_BOX, GAP, COLS, DEPTH, FINGERS, INTROS, tipOn, homeTip, pressesFor, placedFor, svg, setActive, introScreens };
});
