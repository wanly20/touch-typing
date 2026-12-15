/*
 * Shark Typing: the screens. Logic lives in core.js; settings in config.js.
 *
 * Teacher URLs (as in Buhísimo):
 *   ?unlock=all   open every lesson and step on this device (and show teacher settings)
 *   ?unlock=off   lock them again (strict order, as students see it)
 *   ?teacher=1    show the teacher settings button (speed multiplier, reset)
 *   ?teacher=0    hide it again (also turns unlock off)
 */
(function () {
  "use strict";
  const C = window.TypingCore;
  const { CONFIG, LESSONS } = C;

  /* ---------------- State ---------------- */

  let storage;
  try { storage = window.localStorage; } catch (e) { storage = undefined; }
  const store = C.createStore(storage);
  const settings = () => store.data.settings;
  const progress = () => store.data;
  const save = () => store.save();
  const multiplier = () => C.clampMultiplier(settings().multiplier);
  const target = (i) => C.targetFor(i, multiplier());
  const unlockAll = () => !!settings().unlockAll;
  const rec = (i) => C.lessonRecord(progress(), LESSONS[i].id);

  let reduceMotion = false;
  try {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduceMotion = mq.matches;
    mq.addEventListener && mq.addEventListener("change", (e) => { reduceMotion = e.matches; });
  } catch (e) { /* old browser */ }

  (function applyUrl() {
    let q;
    try { q = new URLSearchParams(location.search); } catch (e) { return; }
    if (!q.has("unlock") && !q.has("teacher")) return;
    const u = (q.get("unlock") || "").toLowerCase(), t = (q.get("teacher") || "").toLowerCase();
    const s = settings();
    if (u === "all" || u === "1" || u === "on") { s.unlockAll = true; s.teacher = true; }
    if (u === "off" || u === "0" || u === "none") s.unlockAll = false;
    if (t === "1" || t === "on" || t === "yes") s.teacher = true;
    if (t === "0" || t === "off" || t === "no") { s.teacher = false; s.unlockAll = false; }
    save();
    try { q.delete("unlock"); q.delete("teacher"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); } catch (e) { /* file:// */ }
  })();

  /* ---------------- Helpers ---------------- */

  const app = document.getElementById("app");
  const srStatus = document.getElementById("sr-status");
  const $ = (sel, el = app) => el.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const now = () => (window.performance && performance.now ? performance.now() : Date.now());
  const say = (msg) => { srStatus.textContent = ""; setTimeout(() => { srStatus.textContent = msg; }, 30); };
  const keyName = (k) => (k === "Shift" ? "Shift" : k === " " ? "Space" : k.length === 1 ? k.toUpperCase() : k);
  const keysText = (L) => (L.keys.length ? L.keys.map(keyName).join("  ") : "A–Z");
  const STEP_NAME = { learn: "Learn", practice: "Practise", gate: "Speed test", shark: "Shark" };

  const ICON = {
    lock: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2.4" fill="none"/></svg>',
    tick: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" stroke="currentColor" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    fin: '<svg viewBox="0 0 40 30" width="34" height="26" aria-hidden="true"><path d="M2 28 C14 24 20 10 24 2 C27 12 30 22 38 28 Z" fill="currentColor"/></svg>',
  };

  let screen = { onKey: null, cleanup: null, name: "" };
  let guardUntil = 0; // ignore keys briefly after a result appears (no accidental button presses)
  function show(name, html, setup) {
    if (screen.cleanup) try { screen.cleanup(); } catch (e) { /* ignore */ }
    screen = { onKey: null, cleanup: null, name };
    app.innerHTML = html;
    app.dataset.screen = name;
    if (setup) setup(screen);
    const f = app.querySelector("[data-autofocus]");
    if (f) f.focus(); else if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    window.scrollTo(0, 0);
  }

  function storageNote() {
    return store.ok ? "" : '<p class="note warn" role="status">This browser can\'t save your progress. It will be lost when you close the tab.</p>';
  }
  function teacherFlags() {
    const bits = [];
    // Only "unlock all" gets a loud flag (it can signal a student skipping ahead).
    // A changed speed multiplier is a discreet adjustment (e.g. a learning plan):
    // it only gets the small mark after the time on "Show my teacher" (discreetMark).
    if (unlockAll()) bits.push('<span class="flag">Teacher unlock is on</span>');
    return bits.join("");
  }
  /** A tiny neutral dot after the time on "Show my teacher" when the speed multiplier isn't x1 (see README). */
  const discreetMark = () => (multiplier() !== 1 ? '<span class="mk" aria-hidden="true">\u00b7</span>' : "");
  const gwBadge = (s) => (s.greatWhite ? `<span class="big">${ICON.fin}${s.greatWhite.wpm}</span><span>Great White badge (WPM)</span>`
    : '<span class="big">–</span><span>Great White badge (optional)</span>');
  const swimTile = (s) => `<span class="big">${s.bestSwim ? s.bestSwim.metres + "<small> m</small>" : "–"}</span><span>longest Keep swimming run</span>`;

  function topbar(active) {
    const b = (id, label, extra = "") => `<button class="nav ${active === id ? "is-active" : ""}" data-go="${id}" ${extra}>${label}</button>`;
    return `<header class="topbar">
      <button class="brand" data-go="home" aria-label="Shark Typing: all lessons">${ICON.fin}<span>Shark Typing</span></button>
      <nav aria-label="Main">
        ${b("home", "Lessons")}${b("progress", "My progress")}${b("teacher-view", "Show my teacher")}
        <button class="nav" data-act="fullscreen" title="Full screen (or press the full-screen key)">Full screen</button>
        ${settings().teacher || unlockAll() ? '<button class="nav nav-teacher" data-act="teacher-settings">Teacher settings</button>' : ""}
      </nav>
    </header>`;
  }

  // Shared clicks for every screen.
  app.addEventListener("click", (e) => {
    const go = e.target.closest("[data-go]");
    if (go) {
      const where = go.dataset.go;
      if (where === "home") return showHome();
      if (where === "progress") return showProgress();
      if (where === "teacher-view") return showTeacherView();
      if (where === "lesson") return showLesson(+go.dataset.i);
    }
    const act = e.target.closest("[data-act]");
    if (!act) return;
    const a = act.dataset.act;
    if (a === "fullscreen") toggleFullscreen();
    if (a === "teacher-settings") openTeacherSettings();
    if (a === "step") startStep(+act.dataset.i, act.dataset.step);
    if (a === "endless" && C.isEndlessOpen(progress(), +act.dataset.i, unlockAll())) showShark(+act.dataset.i, true);
  });

  function toggleFullscreen() {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    } catch (e) { /* not allowed */ }
  }

  /* ---------------- Keyboard picture ---------------- */

  const KB_ROWS = [
    [["`"], ["1"], ["2"], ["3"], ["4"], ["5"], ["6"], ["7"], ["8"], ["9"], ["0"], ["-"], ["="], ["Backspace", 2, "⌫"]],
    [["Tab", 1.5, "Tab"], ["q"], ["w"], ["e"], ["r"], ["t"], ["y"], ["u"], ["i"], ["o"], ["p"], ["["], ["]"], ["\\", 1.5]],
    [["Caps", 1.8, "Caps"], ["a"], ["s"], ["d"], ["f"], ["g"], ["h"], ["j"], ["k"], ["l"], [";"], ["'"], ["Enter", 2.2, "Enter"]],
    [["ShiftLeft", 2.35, "Shift"], ["z"], ["x"], ["c"], ["v"], ["b"], ["n"], ["m"], [","], ["."], ["/"], ["ShiftRight", 2.65, "Shift"]],
    [[" ", 7, "Space"]],
  ];
  const FINGER_ORDER = ["lp", "lr", "lm", "li", "ri", "rm", "rr", "rp", "th"];
  const FINGER_SHORT = { lp: "Little", lr: "Ring", lm: "Middle", li: "Index", ri: "Index", rm: "Middle", rr: "Ring", rp: "Little", th: "Thumbs" };

  function keyboardHtml(i, opts = {}) {
    const known = C.knownKeys(i);
    const fresh = new Set(LESSONS[i].keys);
    const shiftKnown = known.has("Shift");
    const rows = KB_ROWS.map((row) => `<div class="kb-row">${row.map(([k, w = 1, label]) => {
      const isShift = k === "ShiftLeft" || k === "ShiftRight";
      const f = isShift ? (k === "ShiftLeft" ? "lp" : "rp") : C.FINGER[k];
      const isKnown = k === " " || (isShift ? shiftKnown : known.has(k)) || (k === "/" && known.has("?"));
      const isNew = isShift ? fresh.has("Shift") : fresh.has(k) || (k === "/" && fresh.has("?"));
      const shown = label || (k === "/" && known.has("?") ? "?<br>/" : k.length === 1 ? k.toUpperCase() : k);
      const cls = ["key", f ? "f-" + f : "f-none", isKnown ? "known" : "unknown", isNew ? "new" : "", (k === "f" || k === "j") ? "bump" : ""].join(" ");
      return `<div class="${cls}" data-k="${esc(k)}" style="--w:${w}">${shown}</div>`;
    }).join("")}</div>`).join("");
    const legend = FINGER_ORDER.map((f) => `<span class="chip f-${f}">${f === "th" ? "Space: thumbs" : (f[0] === "l" ? "Left " : "Right ") + FINGER_SHORT[f].toLowerCase()}</span>`).join("");
    return `<div class="kb-wrap ${opts.cls || ""}" aria-hidden="true">
      <div class="kb">${rows}</div>
      <div class="legend">${legend}</div>
    </div>`;
  }
  /** Light up the key (and Shift) for the next character. */
  function highlightKey(root, ch) {
    root.querySelectorAll(".key.next").forEach((k) => k.classList.remove("next"));
    if (ch == null) return;
    const base = C.baseKey(ch);
    const el = root.querySelector(`.key[data-k="${CSS.escape(base)}"]`);
    if (el) el.classList.add("next");
    const side = C.shiftSideFor(ch);
    if (side) { const s = root.querySelector(`.key[data-k="Shift${side === "left" ? "Left" : "Right"}"]`); if (s) s.classList.add("next"); }
  }
  function fingerHint(ch) {
    if (ch == null) return "";
    if (ch === " ") return "Space \u2014 either thumb";
    return C.describeKey(ch).replace(": ", " \u2014 ");
  }

  /* ---------------- Home ---------------- */

  function lessonState(i) {
    if (C.isDone(progress(), i)) return "done";
    if (!C.isLessonOpen(progress(), i, unlockAll())) return "locked";
    return i === C.currentLesson(progress()) ? "current" : "open";
  }

  function showHome() {
    const cur = C.currentLesson(progress());
    const sum = C.summary(progress());
    const allDone = sum.done === sum.total;
    const gw = LESSONS.findIndex((L) => L.kind === "greatWhite");
    const next = C.nextStep(progress(), cur);
    const t = target(cur);
    const cards = LESSONS.map((L, i) => {
      const st = lessonState(i);
      const locked = st === "locked";
      const opt = !!L.optional;
      const label = `${opt ? "Optional challenge" : `Lesson ${i + 1}`}: ${L.title}. ${st === "done" ? (opt ? "Badge earned" : "Finished") : locked ? "Locked" : st === "current" ? "Up to here" : "Open"}`;
      return `<li><button class="card is-${st} ${opt ? "is-optional" : ""}" ${locked ? 'disabled aria-disabled="true"' : `data-go="lesson" data-i="${i}"`} aria-label="${esc(label)}">
        <span class="card-n">${opt ? ICON.fin : i + 1}</span>
        <span class="card-keys">${opt ? "Great White" : esc(keysText(L))}</span>
        <span class="card-title">${opt ? "Optional: real sentences" : esc(L.title)}</span>
        <span class="card-state">${st === "done" ? (opt ? "Badge" : ICON.tick) : locked ? ICON.lock : st === "current" ? "Now" : ""}</span>
      </button></li>`;
    }).join("");
    show("home", `${topbar("home")}
      <main class="home">
        <section class="hero">
          <div>
            <h1>${allDone ? "You've finished every lesson!" : `Lesson ${cur + 1}: ${esc(LESSONS[cur].title)}`}</h1>
            <p class="lead">${allDone ? "Keep your speed up: replay any lesson or race the shark again." : `Next: <strong>${STEP_NAME[next]}</strong>${next === "gate" || next === "shark" ? ` (${t.wpm} WPM, ${t.accuracy}% accuracy)` : ""}`}</p>
            ${rec(cur).needsPractice ? '<p class="note">The shark got you last time. Practise once more, then try again.</p>' : ""}
            <button class="btn btn-big" data-go="lesson" data-i="${allDone && gw >= 0 && !sum.greatWhite ? gw : cur}" data-autofocus>${allDone ? (gw >= 0 && !sum.greatWhite ? "Try the Great White challenge" : "Open the last lesson") : "Continue"} <kbd>Enter</kbd></button>
            ${storageNote()}${teacherFlags() ? `<p class="flags">${teacherFlags()}</p>` : ""}
          </div>
          <div class="how">
            <h2>How it works</h2>
            <ol>
              <li><b>Learn</b> the new keys with the keyboard picture.</li>
              <li><b>Practise</b> while the picture fades away.</li>
              <li><b>Speed test</b> on random letters, no picture.</li>
              <li><b>Escape the shark</b> to unlock the next keys.</li>
            </ol>
            <p class="rules">Eyes on the screen, fingers on the home row. Wrong key? Just press the right one.</p>
            <p class="small">Extras, just for fun: <b>Keep swimming</b> after you escape a shark, and the <b>Great White</b> challenge at the end.</p>
          </div>
        </section>
        <h2 class="sr-only">All lessons</h2>
        <ol class="cards">${cards}</ol>
      </main>`, (s) => {
      s.onKey = (e) => { if (e.key === "Enter" && document.activeElement === document.body) { e.preventDefault(); showLesson(allDone && gw >= 0 && !sum.greatWhite ? gw : cur); } };
    });
  }

  /* ---------------- Lesson ---------------- */

  function showLesson(i) {
    if (!C.isLessonOpen(progress(), i, unlockAll())) return showHome();
    const L = LESSONS[i], r = rec(i), t = target(i);
    const next = C.nextStep(progress(), i);
    const gwLesson = C.isGreatWhite(i);
    const steps = C.stepsFor(i).map((step) => {
      const open = C.isStepOpen(progress(), i, step, unlockAll());
      const done = step === "learn" ? r.learned : step === "practice" ? r.practised && !r.needsPractice : step === "gate" ? r.gatePassed : r.done;
      const desc = {
        learn: "New keys with the keyboard picture and finger colours.",
        practice: gwLesson ? "Real sentences to warm up. No keyboard picture." : "Random text. The keyboard picture fades away.",
        gate: gwLesson ? `Real sentences at ${t.wpm} WPM and ${t.accuracy}% accuracy earn the Great White badge.` : `Random text, no picture. ${t.wpm} WPM and ${t.accuracy}% accuracy.`,
        shark: `The shark speeds up as you go. Escape at ${Math.round(t.wpm * CONFIG.shark.wpmFactor)} WPM to unlock the next lesson.`,
      }[step];
      const best = step === "gate" && r.bestGate ? `<span class="best">Best: ${r.bestGate.wpm} WPM, ${r.bestGate.accuracy}%</span>`
        : step === "shark" && r.bestShark ? `<span class="best">Escaped at ${r.bestShark.wpm} WPM</span>` : "";
      return `<li class="step ${done ? "is-done" : ""} ${open ? "" : "is-locked"} ${step === next && !r.done ? "is-next" : ""}">
        <h3>${done ? ICON.tick : open ? "" : ICON.lock} ${STEP_NAME[step]}</h3>
        <p>${desc}</p>${best}
        <button class="btn ${step === next ? "" : "btn-quiet"}" data-act="step" data-i="${i}" data-step="${step}" ${open ? "" : "disabled"} ${step === next && open ? "data-autofocus" : ""}>
          ${step === next && open ? 'Start <kbd>Enter</kbd>' : done ? "Again" : open ? "Start" : "Locked"}</button>
      </li>`;
    }).join("");
    const nextLesson = i + 1 < LESSONS.length && C.isLessonOpen(progress(), i + 1, unlockAll());
    show("lesson", `${topbar("")}
      <main class="lesson">
        <div class="lesson-head">
          <div>
            <p class="kicker">${gwLesson ? "Optional challenge" : `Lesson ${i + 1} of ${C.REQUIRED.length}`}</p>
            <h1>${esc(L.title)}</h1>
            <p class="tip">${esc(L.tip)}</p>
            ${L.keys.length ? `<ul class="keylist">${L.keys.map((k) => `<li><span class="kcap">${esc(keyName(k))}</span> ${esc(C.describeKey(k).replace(/^[^:]*: /, ""))}</li>`).join("")}</ul>` : ""}
            ${r.needsPractice ? '<p class="note">The shark got you! Practise once more, then try the shark again.</p>' : ""}
            ${r.done ? `<p class="note good">${ICON.tick} ${gwLesson ? `Great White badge earned at ${r.bestGate ? r.bestGate.wpm : "?"} WPM!` : "Finished."} ${nextLesson ? `<button class="linkish" data-go="lesson" data-i="${i + 1}">${LESSONS[i + 1].optional ? `Try the ${esc(LESSONS[i + 1].title)} challenge` : `Go to lesson ${i + 2}`}</button>` : ""}</p>` : ""}
          </div>
        </div>
        <ol class="steps ${gwLesson ? "steps-2" : ""}">${steps}</ol>
        ${C.isEndlessOpen(progress(), i, unlockAll()) ? `<div class="endless-row">
          <div><h3>${ICON.fin} Keep swimming <span class="opt">optional</span></h3>
          <p>An endless run: the shark keeps getting faster until it catches you. How far can you swim? Nothing is locked or unlocked here.</p></div>
          ${r.bestSwim ? `<span class="best">Best: ${r.bestSwim.metres} m at ${r.bestSwim.wpm} WPM</span>` : ""}
          <button class="btn btn-quiet" data-act="endless" data-i="${i}">Keep swimming</button>
        </div>` : ""}
        ${gwLesson || r.done ? "" : keyboardHtml(i, { cls: "kb-small" })}
        <p class="hint-line"><kbd>Esc</kbd> back to all lessons</p>
      </main>`, (s) => {
      s.onKey = (e) => {
        if (e.key === "Escape") { e.preventDefault(); showHome(); }
        if (e.key === "Enter" && document.activeElement === document.body) { e.preventDefault(); startStep(i, next); }
      };
    });
  }

  function startStep(i, step) {
    if (!C.isStepOpen(progress(), i, step, unlockAll())) return showLesson(i);
    if (step === "shark") return showShark(i);
    return showTyping(i, step);
  }

  /* ---------------- Typing keys (shared) ---------------- */

  const shiftDown = { left: false, right: false };
  window.addEventListener("keyup", (e) => {
    if (e.code === "ShiftLeft") shiftDown.left = false;
    if (e.code === "ShiftRight") shiftDown.right = false;
  });
  window.addEventListener("blur", () => { shiftDown.left = shiftDown.right = false; });

  /** Was the right Shift used for this character? (true if we can't tell) */
  function shiftOk(ch, e) {
    if (!CONFIG.enforceOppositeShift || !C.needsShift(ch) || !e.shiftKey) return true;
    if (shiftDown.left === shiftDown.right) return true; // both or unknown
    return shiftDown[C.shiftSideFor(ch)];
  }
  function layoutMismatch(e) {
    if (!C.isUsChar(e.key)) return true;
    if (/^Key[A-Z]$/.test(e.code || "") && /^[a-zA-Z]$/.test(e.key)) return e.key.toLowerCase() !== e.code.slice(3).toLowerCase();
    return false;
  }

  /**
   * Turns a keydown into a typed character, or null. Ignores modifiers, key
   * repeat, Backspace/Enter/Tab, non-US characters and Caps Lock (with a warning).
   */
  function typedChar(e, warn) {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      if (/^[vV]$/.test(e.key) || e.key === "Insert") e.preventDefault(); // no pasting
      return null;
    }
    if (["Backspace", "Tab", "Enter", "Delete"].includes(e.key)) {
      e.preventDefault();
      if (e.key === "Backspace" && !e.repeat) warn("No need to delete: a wrong key isn't typed. Just press the right one.");
      return null;
    }
    if (!e.key || e.key.length !== 1) return null; // Shift, CapsLock, arrows, Dead keys…
    e.preventDefault();
    if (e.repeat) return null; // holding a key down doesn't type it again
    if (layoutMismatch(e)) { warn("Your keyboard doesn't seem to be set to US English. Ask your teacher to check it."); return null; }
    if (e.getModifierState && e.getModifierState("CapsLock")) { warn("Caps Lock is on. Turn it off to keep typing."); return null; }
    return e.key;
  }

  /** Builds the text as words of character spans (wraps between words only). */
  function textHtml(text) {
    let html = "", word = "";
    [...text].forEach((ch, n) => {
      if (ch === " ") { if (word) html += `<span class="w">${word}</span>`; word = ""; html += `<span class="c sp" data-n="${n}"> </span>`; }
      else word += `<span class="c" data-n="${n}">${esc(ch)}</span>`;
    });
    if (word) html += `<span class="w">${word}</span>`;
    return html;
  }

  /* ---------------- Learn / Practise / Speed test ---------------- */

  function showTyping(i, step) {
    const L = LESSONS[i], t = target(i);
    const text = C.makeText(i, step);
    const session = C.createSession(text);
    const intro = {
      learn: `Type the letters below. The coloured key shows which finger to use. Start typing when you're ready.`,
      practice: C.isGreatWhite(i) ? `Real sentences to warm up for the Great White.` : `Random text with every key you know. The keyboard picture fades away: keep your eyes on the screen.`,
      gate: `${C.isGreatWhite(i) ? "Real sentences. " : ""}Pass with <b>${t.wpm} WPM</b> and <b>${t.accuracy}% accuracy</b>. No keyboard picture. The clock starts with your first key.`,
    }[step];
    const kbCls = step === "practice" ? "kb-fading" : "";
    const noKb = step === "gate" || C.isGreatWhite(i);

    show("typing", `
      <main class="typing step-${step}">
        <header class="type-head">
          <div><p class="kicker">${L.optional ? "Optional challenge" : `Lesson ${i + 1}`}: ${esc(L.title)}</p><h1>${STEP_NAME[step]}</h1></div>
          <dl class="live" aria-label="Live results">
            <div><dt>Speed</dt><dd id="live-wpm">0 <small>WPM</small></dd></div>
            <div><dt>Accuracy</dt><dd id="live-acc">100<small>%</small></dd></div>
            <div><dt>Time</dt><dd id="live-time">0:00</dd></div>
            ${step === "gate" ? `<div class="goal"><dt>Goal</dt><dd>${t.wpm} <small>WPM</small> · ${t.accuracy}<small>%</small></dd></div>` : ""}
          </dl>
          <button class="btn btn-quiet" tabindex="-1" id="leave">Leave <kbd>Esc</kbd></button>
        </header>
        <p class="intro">${intro}</p>
        <div class="text-box" id="text" data-text="${esc(text)}" aria-label="Text to type">${textHtml(text)}</div>
        <div class="progress-bar" aria-hidden="true"><span id="bar"></span></div>
        <p class="finger-hint" id="hint" aria-live="polite"></p>
        <p class="warn-line" id="warn" role="status"></p>
        ${noKb ? `<p class="no-kb">No keyboard picture${step === "gate" ? " in the speed test" : ""}. Eyes on the screen!</p>` : keyboardHtml(i, { cls: kbCls })}
      </main>`, (s) => {
      const box = $("#text"), kb = $(".kb-wrap"), hint = $("#hint"), warnEl = $("#warn"), bar = $("#bar");
      const spans = [...box.querySelectorAll(".c")];
      let warnTimer = 0, revealTimer = 0;
      const warn = (msg) => { warnEl.textContent = msg; clearTimeout(warnTimer); warnTimer = setTimeout(() => { warnEl.textContent = ""; }, 3500); };

      function paint() {
        const p = session.pos;
        if (p > 0) { spans[p - 1].classList.remove("cur", "bad"); spans[p - 1].classList.add(session.missed.has(p - 1) ? "fixed" : "ok"); }
        if (p < spans.length) {
          const cur = spans[p];
          cur.classList.add("cur");
          cur.classList.toggle("bad", session.errorHere);
          // keep the current line in view in a tall text
          if (cur.offsetTop - box.scrollTop > box.clientHeight - 60) box.scrollTop = cur.offsetTop - 20;
        }
        bar.style.width = `${(p / spans.length) * 100}%`;
        const ch = session.expected();
        if (step === "learn") { hint.textContent = ch == null ? "" : "Next: " + fingerHint(ch); }
        if (kb) {
          highlightKey(kb, ch);
          if (step === "practice") kb.style.setProperty("--fade", String(Math.max(0, 1 - (p / spans.length) * 1.4)));
        }
      }
      function updateLive() {
        const st = session.stats(now());
        $("#live-wpm").innerHTML = `${Math.floor(st.wpm)} <small>WPM</small>`;
        $("#live-acc").innerHTML = `${Math.floor(st.accuracy)}<small>%</small>`;
        const sec = Math.floor(st.ms / 1000);
        $("#live-time").textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
      }
      paint();
      const tick = setInterval(updateLive, 250);
      s.cleanup = () => { clearInterval(tick); clearTimeout(warnTimer); clearTimeout(revealTimer); };
      $("#leave").addEventListener("click", () => showLesson(i));

      s.onKey = (e) => {
        if (e.key === "Escape") { e.preventDefault(); return showLesson(i); }
        const ch = typedChar(e, warn);
        if (ch == null) return;
        const t0 = now();
        const expected = session.expected();
        let res;
        if (ch === expected && !shiftOk(ch, e)) {
          res = session.miss(t0);
          warn(`Use ${C.shiftSideFor(ch) === "left" ? "Left" : "Right"} Shift for ${ch}: the Shift on the other hand.`);
        } else res = session.press(ch, t0);
        if (!res.ok && kb && step === "practice") {
          // A mistake brings the picture back for a moment.
          kb.classList.add("reveal"); clearTimeout(revealTimer);
          revealTimer = setTimeout(() => kb.classList.remove("reveal"), 1200);
        }
        if (!res.ok) { box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake"); }
        paint(); updateLive();
        if (res.done) finishTyping(i, step, session.stats(now()));
      };
    });
  }

  function finishTyping(i, step, st) {
    const t = target(i);
    const out = C.recordResult(progress(), i, step, st, t);
    save();
    const wpmShown = Math.floor(st.wpm), accShown = Math.floor(st.accuracy);
    let title, body, primary, primaryLabel;
    if (step === "gate") {
      if (out.passed && C.isGreatWhite(i)) {
        title = "Great White badge earned!"; body = "Real sentences at top speed. That's serious touch typing. The badge is on your progress screen.";
        primary = () => showHome(); primaryLabel = "All lessons";
      } else if (out.passed) {
        title = "Speed test passed!"; body = "The shark is waiting. It speeds up as you go: keep your pace to the end.";
        primary = () => showShark(i); primaryLabel = "Face the shark";
      } else {
        title = "Not yet";
        body = out.reason === "slow" ? `You need ${t.wpm} WPM. Keep your fingers on the home row and your eyes on the screen.`
          : `You need ${t.accuracy}% accuracy. Slow down a little: accuracy first, then speed.`;
        primary = () => showTyping(i, "gate"); primaryLabel = "Try again";
      }
    } else {
      title = step === "learn" ? "Keys learnt!" : "Practice done!";
      const nxt = C.nextStep(progress(), i);
      body = step === "learn" ? "Now practise them with every key you know." : nxt === "shark" ? "Back to the shark!" : "Ready for the speed test.";
      const goStep = step === "learn" ? "practice" : nxt;
      primary = () => startStep(i, goStep); primaryLabel = STEP_NAME[goStep];
    }
    showResult({ i, title, body, passed: step !== "gate" || out.passed, wpm: wpmShown, acc: accShown, t: step === "gate" ? t : null,
      primary, primaryLabel, again: () => showTyping(i, step), againLabel: step === "gate" && !out.passed ? null : "Do it again" });
  }

  function showResult({ i, title, body, passed, wpm, acc, t, primary, primaryLabel, again, againLabel, eaten, extra, statsHtml }) {
    guardUntil = now() + 700;
    show("result", `
      <main class="result ${passed ? "is-pass" : "is-fail"} ${eaten ? "is-eaten" : ""}">
        <div class="result-card" role="status">
          <h1>${esc(title)}</h1>
          <div class="result-stats">${statsHtml || `
            <div class="${t && wpm < t.wpm ? "miss" : ""}"><span class="big">${wpm}</span><span>WPM${t ? ` <small>(goal ${t.wpm})</small>` : ""}</span></div>
            <div class="${t && acc < t.accuracy ? "miss" : ""}"><span class="big">${acc}%</span><span>accuracy${t ? ` <small>(goal ${t.accuracy}%)</small>` : ""}</span></div>`}
          </div>
          <p>${body}</p>
          <div class="result-actions">
            <button class="btn btn-big" id="primary" data-autofocus>${esc(primaryLabel)} <kbd>Enter</kbd></button>
            ${extra ? `<button class="btn btn-quiet" id="extra">${esc(extra.label)}</button>` : ""}
            ${again && againLabel ? `<button class="btn btn-quiet" id="again">${esc(againLabel)}</button>` : ""}
            <button class="btn btn-quiet" id="back">Lesson ${i + 1} <kbd>Esc</kbd></button>
          </div>
        </div>
      </main>`, (s) => {
      $("#primary").addEventListener("click", primary);
      const a = $("#again"); if (a) a.addEventListener("click", again);
      const x = $("#extra"); if (x) x.addEventListener("click", extra.fn);
      $("#back").addEventListener("click", () => showLesson(i));
      s.onKey = (e) => {
        if (e.key === " ") { e.preventDefault(); return; } // Space never presses a button here
        if (e.key === "Escape") { e.preventDefault(); showLesson(i); }
      };
    });
    say(`${title}. ${wpm} words per minute, ${acc} percent accuracy. ${body}`);
  }

  /* ---------------- Shark ---------------- */

  const SCENE_W = 1200, SWIMMER_X = 1010, SHARK_LEN = 262;
  const sceneSvg = `
    <svg class="scene" viewBox="0 0 ${SCENE_W} 270" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A shark chasing a swimmer">
      <defs>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3fa7d6"/><stop offset="1" stop-color="#0b4f7c"/></linearGradient>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ff"/><stop offset="1" stop-color="#e9f7ff"/></linearGradient>
      </defs>
      <rect width="${SCENE_W}" height="90" fill="url(#sky)"/>
      <circle cx="1120" cy="34" r="22" fill="#ffd166"/>
      <g class="beach"><path d="M1130 92 Q1165 70 1200 66 L1200 92 Z" fill="#f4d58d"/><rect x="1166" y="24" width="4" height="48" fill="#7a5c3e"/><path d="M1170 24 L1196 32 L1170 40 Z" fill="#ef476f"/></g>
      <rect y="88" width="${SCENE_W}" height="182" fill="url(#sea)"/>
      <g class="waves"><path d="M-100 92 q25 -10 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 V100 H-100Z" fill="#7cc8ec"/></g>
      <g class="bubbles-bg" fill="#ffffff55"><circle cx="160" cy="230" r="5"/><circle cx="480" cy="200" r="4"/><circle cx="760" cy="240" r="6"/><circle cx="930" cy="215" r="3"/></g>
      <g id="shark" transform="translate(300,96)">
        <g class="shark-bob">
          <path d="M14 58 L-34 18 L-22 62 L-36 108 L16 72 Z" fill="#5d84a0"/>
          <path d="M108 26 L138 -30 L170 22 Z" fill="#5d84a0"/>
          <path d="M0 60 C40 12 160 2 232 36 C250 45 262 56 262 62 C250 78 200 98 130 100 C70 102 20 88 0 60 Z" fill="#7ea6c2"/>
          <path d="M70 88 C130 102 205 92 252 70 C225 84 150 96 70 88 Z" fill="#eef5f9"/>
          <path d="M120 88 L96 126 L152 96 Z" fill="#5d84a0"/>
          <path d="M168 50 q-6 12 0 24 M178 48 q-6 13 0 26 M188 48 q-6 13 0 26" stroke="#4d7590" stroke-width="3" fill="none" stroke-linecap="round"/>
          <circle cx="218" cy="44" r="9" fill="#fff"/><circle cx="221" cy="45" r="4.5" fill="#15283a"/>
          <path d="M205 31 L230 37" stroke="#15283a" stroke-width="4" stroke-linecap="round"/>
          <g class="mouth-closed"><path d="M204 72 Q232 82 258 64" stroke="#15283a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
            <path d="M214 75 l4 -7 l4 8 M226 77 l4 -7 l4 7 M238 74 l4 -7 l4 6" fill="#fff" stroke="#fff" stroke-width="1"/></g>
          <g class="mouth-open"><path d="M200 66 Q236 112 262 58 Q236 82 200 66 Z" fill="#7a2531"/>
            <path d="M210 70 l5 8 l5 -6 l5 9 l5 -7 l5 9 l5 -8 l5 7" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></g>
        </g>
      </g>
      <g id="swimmer" transform="translate(${SWIMMER_X},104)">
        <g class="swim-bob">
          <g class="splash" fill="#ffffffcc"><circle cx="-104" cy="-4" r="7"/><circle cx="-92" cy="-12" r="5"/><circle cx="-112" cy="6" r="5"/></g>
          <path d="M-58 4 L-98 -4 M-58 12 L-98 18" stroke="#e8b48a" stroke-width="10" stroke-linecap="round"/>
          <ellipse cx="-28" cy="7" rx="38" ry="14" fill="#2b7bd6"/>
          <path class="arm" d="M-6 -2 Q18 -44 50 -14" stroke="#e8b48a" stroke-width="10" fill="none" stroke-linecap="round"/>
          <circle cx="20" cy="-4" r="18" fill="#f2c29b"/>
          <path d="M3 -8 A18 18 0 0 1 37 -9 L37 -3 L3 -3 Z" fill="#e63946"/>
          <rect x="20" y="-5" width="15" height="8" rx="3.5" fill="#9be7ff" stroke="#1d3557" stroke-width="2"/>
          <path class="face-ok" d="M24 8 q5 4 10 0" stroke="#7a3b2e" stroke-width="2.5" fill="none" stroke-linecap="round"/>
          <g class="face-scared"><ellipse cx="29" cy="10" rx="3.5" ry="4.5" fill="#7a3b2e"/><path d="M6 -16 q3 -8 6 0 q-3 4 -6 0Z" fill="#7fd1ff"/></g>
        </g>
      </g>
      <g class="chomp-fx" aria-hidden="true">
        <text x="${SWIMMER_X - 60}" y="62" text-anchor="middle" class="chomp-text">CHOMP!</text>
        <circle cx="${SWIMMER_X - 40}" cy="150" r="10" fill="none" stroke="#fff" stroke-width="3"/>
        <circle cx="${SWIMMER_X - 10}" cy="120" r="7" fill="none" stroke="#fff" stroke-width="3"/>
        <circle cx="${SWIMMER_X - 70}" cy="118" r="5" fill="none" stroke="#fff" stroke-width="3"/>
      </g>
    </svg>`;

  /** A shark round, or with `endless` an optional "Keep swimming" run. */
  function showShark(i, endless = false) {
    const L = LESSONS[i], t = target(i), sc = CONFIG.shark;
    const prompts = endless ? C.makePrompts(i, 12, null) : C.makePrompts(i, null, null, t.wpm);
    const totalChars = prompts.reduce((a, p) => a + p.length + 1, 0);
    const bestSwim = rec(i).bestSwim;
    const shark = C.createShark(t.wpm);
    const needWpm = Math.round(t.wpm * sc.wpmFactor);
    let idx = 0, session = C.createSession(prompts[0]);
    let state = "ready"; // ready | countdown | play | over
    let startedAt = 0, lastFrame = 0, raf = 0, cdTimer = 0, endTimer = 0;
    let chars = 0, correct = 0, errors = 0;

    show("shark", `
      <main class="shark-mode">
        <header class="type-head">
          <div><p class="kicker">${L.optional ? "Optional challenge" : `Lesson ${i + 1}`}: ${esc(L.title)}</p><h1>${endless ? "Keep swimming" : "Shark!"}</h1></div>
          <dl class="live" aria-label="Live results">
            <div><dt>Speed</dt><dd id="live-wpm">0 <small>WPM</small></dd></div>
            <div><dt>Accuracy</dt><dd id="live-acc">100<small>%</small></dd></div>
            ${endless ? `<div><dt>Swum</dt><dd id="live-m">0 <small>m</small></dd></div>
            <div class="goal"><dt>Best</dt><dd>${bestSwim ? bestSwim.metres : 0} <small>m</small></dd></div>`
            : `<div><dt>Word</dt><dd id="live-n">1/${prompts.length}</dd></div>
            <div class="goal"><dt>Goal</dt><dd>${needWpm} <small>WPM</small></dd></div>`}
          </dl>
          <button class="btn btn-quiet" tabindex="-1" id="leave">Leave <kbd>Esc</kbd></button>
        </header>
        <div class="prompt-area">
          <div class="prompt" id="prompt" data-prompt="${esc(prompts[0])}"></div>
          <div class="prompt-next" id="prompt-next"></div>
        </div>
        <div class="scene-wrap">${sceneSvg}
          <div class="overlay" id="overlay">
            <div class="overlay-card">
              ${endless ? `<h2>Keep swimming!</h2>
              <p>Just for fun: the shark keeps getting faster until it catches you. How far can you swim?</p>
              <p>${bestSwim ? `Your best here: <b>${bestSwim.metres} m</b>.` : "1 metre for every correct key."}</p>`
              : `<h2>Escape the shark!</h2>
              <p>Type each word to push the shark back. It speeds up as you go, so keep your pace to the very end.</p>
              <p>Escape at <b>${needWpm} WPM</b> or faster to unlock the next keys.</p>`}
              <p class="press">Press <kbd>Space</kbd> to start</p>
            </div>
          </div>
        </div>
        <div class="meter" aria-hidden="true"><span class="meter-label">Shark distance</span><div class="meter-track"><span id="meter"></span></div></div>
        <p class="warn-line" id="warn" role="status"></p>
      </main>`, (s) => {
      const svg = $(".scene"), sharkEl = $("#shark"), promptEl = $("#prompt"), nextEl = $("#prompt-next"),
        overlay = $("#overlay"), meter = $("#meter"), warnEl = $("#warn");
      let warnTimer = 0;
      const warn = (msg) => { warnEl.textContent = msg; clearTimeout(warnTimer); warnTimer = setTimeout(() => { warnEl.textContent = ""; }, 3000); };
      if (reduceMotion) svg.classList.add("still");

      function drawPrompt() {
        const p = prompts[idx];
        promptEl.dataset.prompt = p;
        promptEl.innerHTML = [...p].map((ch, n) => `<span class="c ${n < session.pos ? "ok" : n === session.pos ? "cur" + (session.errorHere ? " bad" : "") : ""} ${ch === " " ? "sp" : ""}">${ch === " " ? " " : esc(ch)}</span>`).join("");
        nextEl.innerHTML = idx + 1 < prompts.length ? `next: <span>${esc(prompts[idx + 1])}</span>` : "last one!";
        if (endless) $("#live-m").innerHTML = `${correct} <small>m</small>`;
        else $("#live-n").textContent = `${Math.min(idx + 1, prompts.length)}/${prompts.length}`;
      }
      function drawShark() {
        const d = shark.distance;
        const nose = SWIMMER_X - 20 - d * 7.2;
        sharkEl.setAttribute("transform", `translate(${(nose - SHARK_LEN).toFixed(1)},96)`);
        meter.style.width = `${d}%`;
        meter.className = d < 20 ? "danger" : d < 40 ? "close" : "";
        svg.classList.toggle("scared", d < 22);
      }
      const elapsed = () => (state === "play" || state === "over") ? now() - startedAt : 0;
      function updateLive() {
        $("#live-wpm").innerHTML = `${Math.floor(C.wpm(chars, elapsed()))} <small>WPM</small>`;
        $("#live-acc").innerHTML = `${Math.floor(C.accuracy(correct, errors))}<small>%</small>`;
      }
      function frame(ts) {
        if (state !== "play") return;
        const dt = Math.min(100, ts - lastFrame); // a hidden tab doesn't count as shark time
        lastFrame = ts;
        // The shark speeds up: through the round (by text typed) or, endless, over time.
        shark.factor = endless ? C.endlessFactor(elapsed() / 1000) : C.rampFactor(chars / totalChars);
        shark.tick(dt);
        drawShark();
        if (shark.eaten) return end(true);
        raf = requestAnimationFrame(frame);
      }
      function begin() {
        state = "countdown";
        let n = sc.countdownSeconds;
        overlay.innerHTML = `<div class="overlay-card count"><span class="big" id="count">${n}</span></div>`;
        say("Get ready");
        const step = () => {
          n--;
          if (n > 0) { $("#count").textContent = n; cdTimer = setTimeout(step, 700); return; }
          overlay.hidden = true;
          state = "play"; startedAt = now(); lastFrame = performance.now();
          raf = requestAnimationFrame(frame);
          say("Go");
        };
        cdTimer = setTimeout(step, 700);
      }
      function end(eaten) {
        state = "over";
        cancelAnimationFrame(raf);
        const ms = now() - startedAt;
        const result = { wpm: C.wpm(chars, ms), accuracy: C.accuracy(correct, errors), eaten };
        if (endless) {
          const rec2 = C.recordEndless(progress(), i, { metres: correct, wpm: result.wpm, seconds: ms / 1000 });
          save();
          svg.classList.add("eaten");
          const goE = () => showResult({ i, title: rec2.best ? `New best: ${correct} m!` : `Caught after ${correct} m`,
            body: `Your best here: ${rec2.record.metres} m at ${rec2.record.wpm} WPM. Keep swimming is just for fun: nothing is locked or unlocked.`,
            passed: true, wpm: Math.floor(result.wpm), acc: Math.floor(result.accuracy),
            statsHtml: `<div><span class="big">${correct}</span><span>metres</span></div><div><span class="big">${Math.floor(result.wpm)}</span><span>WPM</span></div><div><span class="big">${Math.floor(result.accuracy)}%</span><span>accuracy</span></div>`,
            primary: () => showShark(i, true), primaryLabel: "Swim again" });
          endTimer = setTimeout(goE, reduceMotion ? 900 : 1600);
          return;
        }
        const out = C.recordResult(progress(), i, "shark", result, t);
        save();
        const wpmShown = Math.floor(result.wpm), accShown = Math.floor(result.accuracy);
        const nextOpen = out.passed && i + 1 < LESSONS.length && !LESSONS[i + 1].optional;
        let r;
        if (eaten) r = { title: "Chomp! The shark got you.", body: "Back to the practice pool: one practice round, then try the shark again.",
          primary: () => showTyping(i, "practice"), primaryLabel: "Practise" };
        else if (out.passed) r = { title: "You escaped!", body: nextOpen ? `Lesson ${i + 2} is unlocked: ${LESSONS[i + 1].title}.` : "That was the last lesson. You can touch type the whole keyboard!",
          primary: () => (nextOpen ? showLesson(i + 1) : showHome()), primaryLabel: nextOpen ? `Lesson ${i + 2}` : "All lessons",
          extra: { label: "Keep swimming (just for fun)", fn: () => showShark(i, true) } };
        else r = { title: "You escaped, but only just", body: out.reason === "slow" ? `You need ${needWpm} WPM to unlock the next keys. Try again!` : `You need ${t.accuracy}% accuracy to unlock the next keys. Try again!`,
          primary: () => showShark(i), primaryLabel: "Try again" };
        const go = () => showResult({ i, ...r, passed: out.passed, eaten, wpm: wpmShown, acc: accShown, t: { wpm: needWpm, accuracy: t.accuracy } });
        if (eaten) {
          svg.classList.add("eaten");
          endTimer = setTimeout(go, reduceMotion ? 900 : 1600);
        } else {
          svg.classList.add(out.passed ? "won" : "close-call");
          endTimer = setTimeout(go, reduceMotion ? 500 : 1000);
        }
      }

      drawPrompt(); drawShark();
      const live = setInterval(updateLive, 250);
      s.cleanup = () => { state = "over"; cancelAnimationFrame(raf); clearTimeout(cdTimer); clearTimeout(endTimer); clearTimeout(warnTimer); clearInterval(live); };
      $("#leave").addEventListener("click", () => showLesson(i));

      s.onKey = (e) => {
        if (e.key === "Escape") { e.preventDefault(); return showLesson(i); }
        if (state === "ready") {
          if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) begin(); }
          return;
        }
        if (state !== "play") { if (e.key.length === 1 || e.key === "Enter" || e.key === "Tab") e.preventDefault(); return; }
        const ch = typedChar(e, warn);
        if (ch == null) return;
        const expected = session.expected();
        let res;
        if (ch === expected && !shiftOk(ch, e)) { res = session.miss(now()); warn(`Use ${C.shiftSideFor(ch) === "left" ? "Left" : "Right"} Shift for ${ch}.`); }
        else res = session.press(ch, now());
        if (res.ok) { correct++; chars++; shark.correct(); }
        else { errors++; shark.error(); promptEl.classList.remove("shake"); void promptEl.offsetWidth; promptEl.classList.add("shake"); }
        if (res.done) {
          chars++; shark.correct(); // the space between words
          idx++;
          if (endless && idx + 3 >= prompts.length) prompts.push(...C.makePrompts(i, 10, null));
          if (idx >= prompts.length) { drawShark(); updateLive(); return end(false); }
          session = C.createSession(prompts[idx]);
        }
        drawPrompt(); drawShark(); updateLive();
        if (shark.eaten) end(true);
      };
    });
  }

  /* ---------------- Progress ---------------- */

  function showProgress() {
    const s = C.summary(progress());
    const rows = LESSONS.map((L, i) => {
      const r = progress().lessons[L.id];
      const st = lessonState(i);
      const opt = !!L.optional;
      return `<tr class="is-${st} ${opt ? "is-optional" : ""}">
        <td>${opt ? "–" : i + 1}</td><td>${opt ? `${ICON.fin} <b>${esc(L.title)}</b> (optional)` : `<span class="kcap">${esc(keysText(L))}</span> ${esc(L.title)}`}</td>
        <td>${st === "done" ? `${ICON.tick} ${opt ? "Badge earned" : "Finished"}` : st === "locked" ? "Locked" : r ? STEP_NAME[C.nextStep(progress(), i)] + " next" : "Not started"}</td>
        <td>${r && r.bestGate ? `${r.bestGate.wpm} WPM · ${r.bestGate.accuracy}%` : "–"}</td>
        <td>${r && r.bestShark ? `${r.bestShark.wpm} WPM` : "–"}</td>
        <td>${r && !opt ? `${r.sharkWins || 0} / ${r.eaten || 0}` : "–"}</td>
        <td>${r && r.bestSwim ? `${r.bestSwim.metres} m · ${r.bestSwim.wpm} WPM` : "–"}</td>
      </tr>`;
    }).join("");
    show("progress", `${topbar("progress")}
      <main class="progress">
        <h1>My progress <small>on this computer</small></h1>
        <div class="tiles">
          <div class="tile"><span class="big">${s.done}<small>/${s.total}</small></span><span>lessons finished</span></div>
          <div class="tile"><span class="big">${s.bestWpm}</span><span>best speed test (WPM)</span></div>
          <div class="tile"><span class="big">${s.lastPassed ? s.lastPassed.accuracy + "%" : "–"}</span><span>accuracy in latest speed test passed</span></div>
          <div class="tile"><span class="big">${s.survived}</span><span>shark escapes</span></div>
          <div class="tile"><span class="big">${s.eaten}</span><span>times eaten</span></div>
          <div class="tile">${swimTile(s)}</div>
          <div class="tile ${s.greatWhite ? "is-badge" : ""}">${gwBadge(s)}</div>
        </div>
        <table class="table">
          <thead><tr><th>#</th><th>Lesson</th><th>Status</th><th>Best speed test</th><th>Shark escape</th><th>Escaped / eaten</th><th>Keep swimming best</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <p class="small">Progress is saved only in this browser on this computer. Nothing is sent anywhere. ${storageNote()}</p>
        <button class="btn" data-go="home" data-autofocus>Back to lessons <kbd>Esc</kbd></button>
      </main>`, (sc) => { sc.onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); showHome(); } }; });
  }

  /* ---------------- Show my teacher ---------------- */

  function showTeacherView() {
    const s = C.summary(progress());
    const cur = s.current;
    const d = new Date();
    const when = d.toLocaleString("en-AU", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    const dots = C.REQUIRED.map((i) => LESSONS[i]).map((L, i) => `<span class="dot ${C.isDone(progress(), i) ? "on" : ""}" title="${esc(L.title)}"></span>`).join("");
    show("teacher-view", `
      <main class="teacher-view">
        <p class="kicker">Show my teacher</p>
        <h1>${s.done === s.total ? "All lessons finished" : `Up to lesson ${cur + 1}: ${esc(LESSONS[cur].title)}`}</h1>
        <div class="dots" aria-label="${s.done} of ${s.total} lessons finished">${dots}</div>
        <div class="tiles tiles-big">
          <div class="tile"><span class="big">${s.done}<small>/${s.total}</small></span><span>lessons finished</span></div>
          <div class="tile"><span class="big">${s.lastPassed ? s.lastPassed.wpm : "–"}</span><span>WPM: ${s.lastPassed ? `latest speed test passed (lesson ${s.lastPassed.index + 1})` : "no speed test passed yet"}</span></div>
          <div class="tile"><span class="big">${s.lastPassed ? s.lastPassed.accuracy + "%" : "–"}</span><span>accuracy in that test</span></div>
          <div class="tile"><span class="big">${s.bestWpm || "–"}</span><span>best speed test WPM</span></div>
          <div class="tile"><span class="big">${s.survived}<small> / ${s.eaten}</small></span><span>shark escapes / times eaten</span></div>
          <div class="tile">${swimTile(s)}</div>
          <div class="tile ${s.greatWhite ? "is-badge" : ""}">${gwBadge(s)}</div>
        </div>
        <p class="when">Shown ${esc(when)}${discreetMark()}</p>
        ${teacherFlags() ? `<p class="flags">${teacherFlags()}</p>` : ""}
        <button class="btn" data-go="home" data-autofocus>Done <kbd>Esc</kbd></button>
      </main>`, (sc) => { sc.onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); showHome(); } }; });
  }

  /* ---------------- Teacher settings (?teacher=1) ---------------- */

  const dialog = document.getElementById("teacher-dialog");
  function openTeacherSettings() {
    const sample = [0, LESSONS.findIndex((L) => L.id === "z"), LESSONS.findIndex((L) => L.id === "words"), LESSONS.findIndex((L) => L.id === "n56"), LESSONS.findIndex((L) => L.kind === "greatWhite")];
    const draw = () => {
      const m = multiplier();
      dialog.innerHTML = `<form method="dialog" class="dlg">
        <h2 id="teacher-title">Teacher settings (this device only)</h2>
        <label class="row" for="mult">Speed target multiplier: <output id="mult-out">×${m.toFixed(2)}</output></label>
        <input id="mult" type="range" min="${CONFIG.multiplier.min}" max="${CONFIG.multiplier.max}" step="${CONFIG.multiplier.step}" value="${m}">
        <p class="small">Scales every WPM target on this computer (for a student who needs it, or a slower Chromebook keyboard). Accuracy stays at ${CONFIG.accuracy}%. Defaults for everyone are in <code>js/config.js</code>.</p>
        <table class="table small"><tr><th>Lesson</th><th>Target now</th></tr>
          ${sample.map((i) => `<tr><td>${i + 1}: ${esc(LESSONS[i].title)}</td><td>${target(i).wpm} WPM</td></tr>`).join("")}</table>
        <label class="row check"><input type="checkbox" id="unlock" ${unlockAll() ? "checked" : ""}> Open every lesson and step (same as <code>?unlock=all</code>)</label>
        <div class="dlg-actions">
          <button type="button" class="btn btn-quiet" id="reset">Reset all progress…</button>
          <button type="button" class="btn btn-quiet" id="hide">Hide teacher settings</button>
          <button class="btn" value="close" autofocus>Close</button>
        </div>
      </form>`;
      dialog.querySelector("#mult").addEventListener("input", (e) => {
        settings().multiplier = C.clampMultiplier(e.target.value); save();
        dialog.querySelector("#mult-out").textContent = "×" + multiplier().toFixed(2);
        dialog.querySelectorAll("table td:last-child").forEach((td, n) => { td.textContent = target(sample[n]).wpm + " WPM"; });
      });
      dialog.querySelector("#unlock").addEventListener("change", (e) => { settings().unlockAll = e.target.checked; save(); });
      dialog.querySelector("#hide").addEventListener("click", () => { settings().teacher = false; settings().unlockAll = false; save(); dialog.close(); });
      dialog.querySelector("#reset").addEventListener("click", (e) => {
        const b = e.currentTarget;
        if (b.dataset.sure) { store.resetProgress(); dialog.close(); return; }
        b.dataset.sure = "1"; b.textContent = "Yes, delete all progress on this computer"; b.classList.add("btn-danger");
      });
    };
    draw();
    try { dialog.showModal(); } catch (e) { dialog.setAttribute("open", ""); }
  }
  dialog.addEventListener("close", () => { if (screen.name === "home") showHome(); else if (screen.name === "progress") showProgress(); else if (screen.name === "teacher-view") showTeacherView(); else showHome(); });

  /* ---------------- Global input ---------------- */

  window.addEventListener("keydown", (e) => {
    if (e.code === "ShiftLeft") shiftDown.left = true;
    if (e.code === "ShiftRight") shiftDown.right = true;
    if (dialog.open) return;
    if (now() < guardUntil) { if (e.key !== "Escape") e.preventDefault(); return; }
    if (screen.onKey) screen.onKey(e);
  });
  // No pasting, dropping text or autocomplete: there is no text field to fill.
  ["paste", "drop", "dragover", "beforeinput"].forEach((ev) => document.addEventListener(ev, (e) => { if (!dialog.contains(e.target)) e.preventDefault(); }));

  showHome();
})();
