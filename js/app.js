/*
 * Shark Typing: the screens. Logic lives in core.js, settings in config.js,
 * the Challenge pictures (Shark, Scuba, Space) in modes.js.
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
  const M = window.TypingModes;
  const H = window.TypingHands;
  const Sound = window.TypingSound;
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
  const textOn = () => (settings().textOn === "card" || settings().textOn === "objects" ? settings().textOn : CONFIG.game.textOn);
  const modeId = () => (CONFIG.game.modes.includes(settings().mode) ? settings().mode : CONFIG.game.defaultMode);
  Sound.set(!!settings().sound);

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
  const keyName = (k) => (k === "Shift" ? "Shift" : k === " " ? "Space" : k === "\n" ? "Enter" : k.length === 1 ? k.toUpperCase() : k);
  const keysText = (L) => (L.kind === "code" ? L.title.split(":")[0] : L.keys.length ? L.keys.map(keyName).join(" ") : "A–Z");
  const cardTitle = (L) => (L.kind === "symbols" ? (L.keys.includes("\n") ? "New line" : "Symbols") : L.kind === "code" ? L.title.split(": ")[1] : L.title);
  const lessonLabel = (i) => (LESSONS[i].optional ? "Optional challenge" : `Lesson ${i + 1}`);
  const STEP_NAME = { learn: "Learn", practice: "Practise", gate: "Speed test", shark: "Challenge" };
  const mmss = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  const ICON = {
    lock: '<svg class="i-lock" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2.4" fill="none"/></svg>',
    tick: '<svg class="i-tick" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" stroke="currentColor" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cross: '<svg class="i-cross" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3.2" fill="none" stroke-linecap="round"/></svg>',
    fin: '<svg class="i-fin" viewBox="0 0 40 30" width="30" height="22" aria-hidden="true"><path d="M2 28 C14 24 20 10 24 2 C27 12 30 22 38 28 Z" fill="currentColor"/></svg>',
    star: '<svg class="i-star" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 2l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8 5.7 21.4l1.5-7.1L1.8 9.4 9 8.6z" fill="currentColor"/></svg>',
    warn: '<svg class="i-warn" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 2L23 21H1z" fill="currentColor"/><path d="M12 9v5M12 17v1" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>',
    search: '<svg class="i-search" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M15 15l6 6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
    sound: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path class="waves-i" d="M15 8.5a5 5 0 0 1 0 7M17.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  };
  const medalSvg = (m, size = 44) => {
    const col = { gold: ["#ffb703", "#e09400"], silver: ["#c9d3e3", "#97a3b8"], bronze: ["#d9915a", "#b06a35"] }[m] || ["#e3ebf2", "#c8d4de"];
    return `<svg class="medal medal-${m || "none"}" viewBox="0 0 48 56" width="${size}" height="${size * 56 / 48}" aria-hidden="true">
      <path d="M12 0 L22 0 L26 18 L16 20 Z" fill="#0e6ba8"/><path d="M36 0 L26 0 L22 18 L32 20 Z" fill="#d62839"/>
      <circle cx="24" cy="36" r="18" fill="${col[1]}"/><circle cx="24" cy="36" r="14" fill="${col[0]}"/>
      ${m ? `<path d="M24 27l2.6 5.4 5.9.7-4.4 4 1.2 5.8L24 40l-5.3 2.9 1.2-5.8-4.4-4 5.9-.7z" fill="#fff" opacity=".85"/>` : ""}</svg>`;
  };
  const MEDAL_NAME = { gold: "Gold", silver: "Silver", bronze: "Bronze" };

  let screen = { onKey: null, cleanup: null, name: "" };
  let guardUntil = 0; // ignore keys briefly after a result appears (no accidental button presses)
  function show(name, html, setup, { game = false } = {}) {
    if (screen.cleanup) try { screen.cleanup(); } catch (e) { /* ignore */ }
    screen = { onKey: null, cleanup: null, name };
    document.body.classList.toggle("game", !!game);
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
    // Only "unlock all" gets a loud flag (it can signal a student skipping ahead).
    // A changed speed multiplier is a discreet adjustment (e.g. a learning plan):
    // it only gets the small mark after the time on "Show my teacher" (discreetMark).
    return unlockAll() ? '<span class="flag">Teacher unlock is on</span>' : "";
  }
  /** A tiny neutral dot after the time on "Show my teacher" when the speed multiplier isn't x1 (see README). */
  const discreetMark = () => (multiplier() !== 1 ? '<span class="mk" aria-hidden="true">·</span>' : "");
  const gwBadge = (s) => (s.greatWhite ? `<span class="big">${ICON.fin}${s.greatWhite.wpm}</span><span>Great White badge (WPM)</span>`
    : '<span class="big">–</span><span>Great White badge (optional)</span>');
  const swimTile = (s) => `<span class="big">${s.bestSwim ? s.bestSwim.metres : "–"}</span><span>longest endless run (correct keys)</span>`;

  function topbar(active) {
    const b = (id, label) => `<button class="nav ${active === id ? "is-active" : ""}" data-go="${id}">${label}</button>`;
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
    if (a === "hands") showHands(+act.dataset.i, true);
    if (a === "step") startStep(+act.dataset.i, act.dataset.step);
    if (a === "endless" && C.isEndlessOpen(progress(), +act.dataset.i, unlockAll())) showGame(+act.dataset.i, true);
    if (a === "sound") toggleSound(act);
  });

  function toggleFullscreen() {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    } catch (e) { /* not allowed */ }
  }
  function toggleSound(btn) {
    settings().sound = !settings().sound; save();
    Sound.set(settings().sound);
    if (btn) { btn.setAttribute("aria-pressed", String(!!settings().sound)); btn.querySelector(".lbl").textContent = settings().sound ? "Sound on" : "Sound off"; }
    if (settings().sound) Sound.tick();
  }
  const soundBtn = () => `<button class="gb-btn" data-act="sound" aria-pressed="${!!settings().sound}" tabindex="-1">${ICON.sound}<span class="lbl">${settings().sound ? "Sound on" : "Sound off"}</span></button>`;

  /* ---------------- Keyboard picture ---------------- */

  const SHIFTED_ON = {}; // base key -> shifted symbol on it
  for (const [sym, base] of Object.entries(C.SHIFTED)) SHIFTED_ON[base] = sym;

  /**
   * The keyboard picture. opts: cls, hands (fingers drawn in place; leave out for no hands),
   * group (keys marked together), plain (don't outline the new keys). Letters sit above the hands, so they stay readable.
   */
  function keyboardHtml(i, opts = {}) {
    const known = C.knownKeys(i);
    const fresh = new Set(opts.plain ? [] : LESSONS[i].keys);
    const group = new Set(opts.group || "");
    const rows = H.KB_ROWS.map((row) => `<div class="kb-row">${row.map(([k, w = 1, label]) => {
      const isShift = k === "ShiftLeft" || k === "ShiftRight";
      const ch = k === "Enter" ? "\n" : isShift ? "Shift" : k;
      const sym = SHIFTED_ON[k];
      const symKnown = sym && known.has(sym);
      const isKnown = k === " " || known.has(ch) || symKnown;
      const isNew = fresh.has(ch) || (sym && fresh.has(sym));
      const name = k === "Search" ? ICON.search : label ? esc(label) : `${symKnown ? `<span class="sym">${esc(sym)}</span>` : ""}<span>${esc(k.toUpperCase())}</span>`;
      const cls = ["key", label ? "wide" : "", H.MODIFIERS.has(k) ? "mod" : isKnown ? "known" : "unknown", isNew ? "new" : "", group.has(k) ? "grouped" : "", (k === "f" || k === "j") ? "bump" : ""].join(" ");
      return `<div class="${cls}" data-k="${esc(k)}" style="--w:${w}"><span class="lab">${name}</span></div>`;
    }).join("")}</div>`).join("");
    return `<div class="kb-wrap ${opts.cls || ""} ${opts.hands ? "with-hands" : ""}" aria-hidden="true">
      <div class="kb"><div class="kb-grid">${rows}${opts.hands ? H.svg(opts.hands) : ""}</div></div>
    </div>`;
  }
  /** Mark the next key (and Shift) and send the right fingers there. */
  function highlightKey(root, ch) {
    root.querySelectorAll(".key.next").forEach((k) => k.classList.remove("next", "next-sym"));
    const presses = H.pressesFor(ch);
    for (const p of presses) {
      const el = root.querySelector(`.key[data-k="${CSS.escape(p.key)}"]`);
      if (el) { el.classList.add("next"); el.classList.toggle("next-sym", ch in C.SHIFTED && p.key === C.baseKey(ch)); }
    }
    H.setActive(root, presses);
  }

    function lessonState(i) {
    if (C.isDone(progress(), i)) return "done";
    if (!C.isLessonOpen(progress(), i, unlockAll())) return "locked";
    return i === C.currentLesson(progress()) ? "current" : "open";
  }
  const stepChips = (i, next, done) => `<ol class="chips" aria-label="Steps in a lesson">${C.STEPS.map((st, n) =>
    `<li class="${!done && st === next ? "is-now" : ""}"><span class="num">${n + 1}</span>${STEP_NAME[st]}</li>`).join("")}</ol>`;

  function showHome() {
    const cur = C.currentLesson(progress());
    const sum = C.summary(progress());
    const allDone = sum.done === sum.total;
    const gw = LESSONS.findIndex((L) => L.kind === "greatWhite");
    const next = C.nextStep(progress(), cur);
    const t = target(cur);
    const goTo = allDone && gw >= 0 && !sum.greatWhite ? gw : cur;
    const firstVisit = !settings().seenHow;
    const cards = LESSONS.map((L, i) => {
      const st = lessonState(i);
      const locked = st === "locked";
      const opt = !!L.optional;
      const medal = C.lessonMedal(progress(), i);
      const label = `${opt ? "Optional challenge" : `Lesson ${i + 1}`}: ${L.title}. ${st === "done" ? (opt ? "Badge earned" : "Finished") + (medal === "gold" ? ", gold star" : "") : locked ? "Locked" : st === "current" ? "Up to here" : "Open"}`;
      const badge = st === "done" ? (medal === "gold" ? `<span class="star" title="Gold: 1.2 times the goal">${ICON.star}</span>` : "") + `<span class="finb">${ICON.fin}</span>`
        : locked ? ICON.lock : st === "current" ? '<span class="now">Now</span>' : "";
      return `<li class="${opt ? "li-opt" : ""}"><button class="card is-${st} ${opt ? "is-optional" : ""}" ${locked ? 'disabled aria-disabled="true"' : `data-go="lesson" data-i="${i}"`} aria-label="${esc(label)}">
        <span class="card-n">${opt ? ICON.fin : i + 1}</span>
        <span class="card-keys">${opt ? "Great White" : esc(keysText(L))}</span>
        <span class="card-title">${opt ? "Optional: real sentences" : esc(cardTitle(L))}</span>
        <span class="card-state">${badge}</span>
      </button></li>`;
    }).join("");
    show("home", `${topbar("home")}
      <main class="home">
        <section class="hero">
          <div class="hero-text">
            <h1>${allDone ? "You've finished every lesson!" : `Lesson ${cur + 1}: ${esc(LESSONS[cur].title)}`}</h1>
            <p class="lead">${allDone ? "Keep your speed up: replay any lesson or race again." : `Next: <strong>${STEP_NAME[next]}</strong>${next === "gate" || next === "shark" ? ` at ${t.wpm} words per minute (WPM) and ${t.accuracy}% accuracy` : ""}`}</p>
          </div>
          ${allDone ? "" : stepChips(cur, next, false)}
          <button class="btn btn-big" data-go="lesson" data-i="${goTo}" data-autofocus>${allDone ? (goTo === gw ? "Try the Great White" : "Open the last lesson") : "Continue"} <kbd>Enter</kbd></button>
        </section>
        ${rec(cur).needsPractice ? '<p class="note">You were caught last time. Do one Practise round, then rematch.</p>' : ""}
        ${storageNote()}${teacherFlags() ? `<p class="flags">${teacherFlags()}</p>` : ""}
        <details class="how" ${firstVisit ? "open" : ""}>
          <summary>How it works</summary>
          <div class="how-body">
            <p><b>Learn</b> the new keys with the keyboard picture. <b>Practise</b> while the picture fades away. Pass the <b>Speed test</b> on random text with no picture. Then win the <b>Challenge</b> (Shark, Scuba or Space) to unlock the next keys.</p>
            <p>Eyes on the screen, not on your hands. Wrong key? Just press the right one. Extras, just for fun: <b>Endless mode</b> after a challenge, and the <b>Great White</b> at the end.</p>
          </div>
        </details>
        <h2 class="sr-only">All lessons</h2>
        <ol class="cards">${cards}</ol>
      </main>`, (s) => {
      if (firstVisit) { settings().seenHow = true; save(); }
      s.onKey = (e) => { if (e.key === "Enter" && document.activeElement === document.body) { e.preventDefault(); showLesson(goTo); } };
    });
  }

  /* ---------------- Lesson ---------------- */

  function modePicker(i, open) {
    const cur = modeId();
    return `<div class="modes" role="radiogroup" aria-label="Challenge mode">${M.list().map((m, n) =>
      `<button type="button" class="mode-tile ${m.id === cur ? "is-on" : ""}" role="radio" aria-checked="${m.id === cur}" data-mode="${m.id}" ${open ? "" : "disabled"} tabindex="${m.id === cur ? 0 : -1}">
        ${m.thumb}<span class="mode-name"><kbd>${n + 1}</kbd> ${esc(m.name)}</span></button>`).join("")}</div>
      <div class="text-on" role="radiogroup" aria-label="Show the text on"><span>Text on:</span>${["objects", "card"].map((v) =>
        `<button type="button" class="text-on-btn ${textOn() === v ? "is-on" : ""}" role="radio" aria-checked="${textOn() === v}" data-text-on="${v}" ${open ? "" : "disabled"}>${v === "objects" ? "Objects" : "Card"}</button>`).join("")}<span class="small-on"><kbd>Tab</kbd> switches during play</span></div>`;
  }

  function showLesson(i) {
    if (!C.isLessonOpen(progress(), i, unlockAll())) return showHome();
    const L = LESSONS[i], r = rec(i), t = target(i);
    const next = C.nextStep(progress(), i);
    const gwLesson = C.isGreatWhite(i);
    const needWpm = Math.round(t.wpm * CONFIG.shark.wpmFactor);
    const nextIsLesson = i + 1 < LESSONS.length;
    const steps = C.stepsFor(i).map((step, n) => {
      const open = C.isStepOpen(progress(), i, step, unlockAll());
      const done = step === "learn" ? r.learned : step === "practice" ? r.practised && !r.needsPractice : step === "gate" ? r.gatePassed : r.done;
      const desc = {
        learn: "The new keys. The hands show which finger to use.",
        practice: gwLesson ? "Real sentences to warm up. No keyboard picture." : "Random text. The keyboard picture fades away.",
        gate: gwLesson ? `Real sentences at ${t.wpm} words per minute (WPM) and ${t.accuracy}% accuracy earn the badge.` : `Random text, no picture. ${t.wpm} words per minute (WPM) and ${t.accuracy}% accuracy.`,
        shark: `It speeds up as you go. Escape at ${needWpm} WPM or faster${nextIsLesson && !LESSONS[i + 1].optional ? ` to unlock lesson ${i + 2}` : ""}.`,
      }[step];
      const best = step === "gate" && r.bestGate ? `<span class="best">Best: ${r.bestGate.wpm} WPM, ${r.bestGate.accuracy}%</span>`
        : step === "shark" && r.bestShark ? `<span class="best">Best escape: ${r.bestShark.wpm} WPM</span>` : "";
      const isNext = step === next && !r.done;
      const btn = `<button class="btn ${step === next ? "" : "btn-quiet"} ${step === "shark" ? "btn-gold" : ""}" data-act="step" data-i="${i}" data-step="${step}" ${open ? "" : "disabled"} ${step === next && open ? "data-autofocus" : ""}>
          ${open ? (step === "shark" ? `Start ${esc(M.get(modeId()).name)}` : done && step !== next ? "Again" : "Start") : `${ICON.lock} Locked`}${step === next && open ? " <kbd>Enter</kbd>" : ""}</button>`;
      return `<li class="step step-${step} ${done ? "is-done" : ""} ${open ? "" : "is-locked"} ${isNext ? "is-next" : ""}">
        <h3><span class="badge">${done ? ICON.tick : gwLesson ? n + 2 : n + 1}</span>${STEP_NAME[step]}</h3>
        <p>${desc}</p>${best}
        ${step === "shark" ? modePicker(i, open) : ""}
        ${btn}
        ${step === "learn" ? `<button class="linkish hands-link" data-act="hands" data-i="${i}">${i === 0 ? "Where do my hands go?" : "Hands and home row"}</button>` : ""}
      </li>`;
    }).join("");
    const endlessOpen = C.isEndlessOpen(progress(), i, unlockAll());
    const mode = M.get(modeId());
    const nextOpen = nextIsLesson && C.isLessonOpen(progress(), i + 1, unlockAll());
    show("lesson", `${topbar("")}
      <main class="lesson">
        <div class="lesson-head">
          <p class="kicker">${gwLesson ? "Optional challenge" : `Lesson ${i + 1} of ${C.REQUIRED.length}`}</p>
          <h1>${esc(L.title)}</h1>
          <p class="tip">${esc(L.tip)}</p>
          ${L.keys.length ? `<ul class="keylist">${L.keys.map((k) => `<li><span class="kcap">${esc(keyName(k))}</span> ${esc(C.describeKey(k, i).replace(/^[^:]*: /, ""))}</li>`).join("")}</ul>` : ""}
          ${r.needsPractice ? '<p class="note">You were caught. Do one Practise round, then rematch.</p>' : ""}
          ${r.done ? `<p class="note good">${ICON.tick} ${gwLesson ? `Great White badge earned at ${r.bestGate ? r.bestGate.wpm : "?"} WPM!` : "Finished."} ${nextOpen ? `<button class="linkish" data-go="lesson" data-i="${i + 1}">${LESSONS[i + 1].optional ? `Try the ${esc(LESSONS[i + 1].title)}` : `Go to lesson ${i + 2}`}</button>` : ""}</p>` : ""}
        </div>
        <ol class="steps ${gwLesson ? "steps-2" : ""}">${steps}</ol>
        ${gwLesson ? "" : `<div class="endless-row ${endlessOpen ? "" : "is-locked"}">
          <div><h3>${endlessOpen ? ICON.fin : ICON.lock} Endless mode <span class="opt">optional</span></h3>
          <p>${endlessOpen ? "Just for fun: it keeps getting faster until you're caught. Nothing is locked or unlocked here." : "Opens after you win this lesson's challenge."}</p></div>
          ${r.bestSwim ? `<span class="best">Best: ${r.bestSwim.metres} at ${r.bestSwim.wpm} WPM</span>` : ""}
          <button class="btn btn-quiet" data-act="endless" data-i="${i}" ${endlessOpen ? "" : "disabled"}>${esc(mode.endlessName)}</button>
        </div>`}
        ${gwLesson || r.done || L.kind === "code" ? "" : keyboardHtml(i, { cls: "kb-small" })}
        <p class="hint-line"><kbd>Esc</kbd> back to all lessons${C.isStepOpen(progress(), i, "shark", unlockAll()) && !gwLesson ? " · <kbd>←</kbd> <kbd>→</kbd> or <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> picks a mode" : ""}</p>
      </main>`, (s) => {
      const tiles = [...app.querySelectorAll(".mode-tile")];
      const pick = (id) => {
        settings().mode = id; save();
        tiles.forEach((b) => { const on = b.dataset.mode === id; b.classList.toggle("is-on", on); b.setAttribute("aria-checked", String(on)); b.tabIndex = on ? 0 : -1; });
        const sb = $('[data-step="shark"]'); if (sb && !sb.disabled) sb.firstChild.textContent = `Start ${M.get(id).name}`;
        const eb = $('[data-act="endless"]'); if (eb) eb.textContent = M.get(id).endlessName;
      };
      tiles.forEach((b) => b.addEventListener("click", () => pick(b.dataset.mode)));
      app.querySelectorAll(".text-on-btn").forEach((b) => b.addEventListener("click", () => {
        settings().textOn = b.dataset.textOn; save();
        app.querySelectorAll(".text-on-btn").forEach((x) => { const on = x === b; x.classList.toggle("is-on", on); x.setAttribute("aria-checked", String(on)); });
      }));
      s.onKey = (e) => {
        if (e.key === "Escape") { e.preventDefault(); return showHome(); }
        if (tiles.length && !tiles[0].disabled) {
          const ids = tiles.map((b) => b.dataset.mode), at = ids.indexOf(modeId());
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); pick(ids[(at + (e.key === "ArrowRight" ? 1 : ids.length - 1)) % ids.length]); return; }
          if (/^[1-9]$/.test(e.key) && ids[+e.key - 1]) { e.preventDefault(); pick(ids[+e.key - 1]); return; }
        }
        if (e.key === "Enter" && (document.activeElement === document.body || document.activeElement.classList.contains("mode-tile"))) { e.preventDefault(); startStep(i, next); }
      };
    });
  }

  function startStep(i, step) {
    if (!C.isStepOpen(progress(), i, step, unlockAll())) return showLesson(i);
    if (step === "shark") return showGame(i, false);
    if (step === "learn" && !rec(i).learned && H.INTROS[LESSONS[i].id] && !C.seenIntros(progress()).includes(LESSONS[i].id)) return showHands(i, false);
    return showTyping(i, step);
  }

  /* ---------------- Typing keys (shared) ---------------- */

  const shiftDown = { left: false, right: false };
  window.addEventListener("keyup", (e) => {
    if (e.code === "ShiftLeft") shiftDown.left = false;
    if (e.code === "ShiftRight") shiftDown.right = false;
    if (capsWarn && e.getModifierState && !e.getModifierState("CapsLock")) capsWarn();
  });
  window.addEventListener("blur", () => { shiftDown.left = shiftDown.right = false; });
  let capsWarn = null; // clears the Caps Lock warning once Caps Lock is off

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
  const shiftMsg = (ch) => `Use ${C.shiftSideFor(ch) === "left" ? "Left" : "Right"} Shift for ${ch}: the Shift on the other hand.`;

  /**
   * A warning line that stays until the next correct key (Caps Lock: until it's off).
   */
  function makeWarn(el) {
    let kind = "";
    const api = {
      set(msg, k = "") { el.innerHTML = msg ? `${ICON.warn} ${esc(msg)}` : ""; kind = k; capsWarn = k === "caps" ? () => api.clear("caps") : capsWarn; },
      clear(only) { if (only && kind !== only) return; if (kind === "caps" && !only) return; el.textContent = ""; kind = ""; },
      get kind() { return kind; },
    };
    return api;
  }

  /**
   * Turns a keydown into a typed character, or null. Ignores modifiers, key
   * repeat, Backspace/Tab, non-US characters and Caps Lock (with a warning).
   * Enter types a new line only where the text has new lines (allowEnter).
   */
  function typedChar(e, warn, allowEnter) {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      if (/^[vV]$/.test(e.key) || e.key === "Insert") e.preventDefault(); // no pasting
      return null;
    }
    const caps = e.getModifierState && e.getModifierState("CapsLock");
    if (!caps && warn.kind === "caps") warn.clear("caps");
    if (e.key === "Enter" && allowEnter) {
      e.preventDefault();
      if (e.repeat) return null;
      return "\n";
    }
    if (["Backspace", "Tab", "Enter", "Delete"].includes(e.key)) {
      e.preventDefault();
      if (e.key === "Backspace" && !e.repeat) warn.set("Backspace is off. Just press the right key.");
      return null;
    }
    if (!e.key || e.key.length !== 1) return null; // Shift, CapsLock, arrows, Dead keys…
    e.preventDefault();
    if (e.repeat) return null; // holding a key down doesn't type it again
    if (layoutMismatch(e)) { warn.set("Your keyboard doesn't seem to be set to US English. Ask your teacher to check it."); return null; }
    if (caps) { warn.set("Caps Lock is on. Turn it off to keep typing.", "caps"); return null; }
    return e.key;
  }
  const pressedName = (ch) => (ch === " " ? "Space" : ch === "\n" ? "Enter" : ch);

  /** Builds the text as words of character spans (wraps between words only). */
  function textHtml(text) {
    let html = "", word = "", lineStart = true;
    [...text].forEach((ch, n) => {
      if (ch === "\n") {
        if (word) html += `<span class="w">${word}</span>`; word = "";
        html += `<span class="c nl" data-n="${n}" aria-label="Enter">↵</span><br>`; lineStart = true; return;
      }
      if (ch === " " && lineStart && CONFIG.code.autoIndent && n > 0) { html += `<span class="c ind" data-n="${n}"> </span>`; return; }
      lineStart = false;
      // The space stays with the word before it, so a wrapped line never starts with a gap.
      if (ch === " ") { html += `<span class="w">${word}<span class="c sp" data-n="${n}"> </span></span><wbr>`; word = ""; }
      else word += `<span class="c" data-n="${n}">${esc(ch)}</span>`;
    });
    if (word) html += `<span class="w">${word}</span>`;
    return html;
  }
  /** Small cosmetic pop for a just-typed letter (not under reduced motion). */
  function pop(el) { if (!el || reduceMotion) return; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
  function streakTag(host, n) {
    if (!host) return;
    const tag = document.createElement("span");
    tag.className = "streak"; tag.textContent = `${n} in a row!`;
    host.appendChild(tag);
    setTimeout(() => tag.remove(), 1400);
  }
  function shake(el) { if (!el || reduceMotion) return; el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); }

  /* ---------------- "Where do my hands go?" (short intros, lessons 1 to 5) ---------------- */

  /** Plays lesson i's intro, then its Learn drill. replay: every intro up to lesson i, with arrow keys to skip. */
  function showHands(i, replay) {
    const screens = H.introScreens(i, replay ? "upTo" : "only");
    const drill = LESSONS[i].keys.length && i < 5 ? `Start the ${LESSONS[i].title} drill` : "Start Learn";
    const finish = () => showTyping(i, "learn");
    const go = (n) => {
      const sc = screens[n], last = n === screens.length - 1;
      const keys = [...sc.keys];
      show("hands", `
        <main class="typing hands-intro">
          <header class="type-head">
            <p class="kicker">${lessonLabel(i)}: where your hands go. ${n + 1} of ${screens.length}</p>
            <button class="btn btn-quiet" tabindex="-1" id="leave">Leave <kbd>Esc</kbd></button>
          </header>
          <div class="hi-zone">
            <h1>${esc(sc.say)}</h1>
            <p class="hi-more">${esc(sc.more)}</p>
            ${sc.text ? `<div class="text-box" id="text" role="group" aria-label="Text to type" data-text="${esc(sc.keys)}">${textHtml(sc.keys)}</div>`
              : `<p class="hi-keys">Press ${keys.map((k) => `<span class="kcap">${esc(keyName(k))}</span>`).join(" ")}</p>`}
            <p class="warn-line" id="warn" role="status"></p>
          </div>
          ${keyboardHtml(sc.lesson, { cls: sc.bumps ? "show-bumps" : "", hands: sc.placed, group: sc.group, plain: true })}
          <div class="hi-foot">${replay ? '<span class="hint-line"><kbd>←</kbd> <kbd>→</kbd> change screen</span>' : ""}<button class="btn" id="start" hidden>${esc(drill)} <kbd>Enter</kbd></button></div>
        </main>`, (s) => {
        const kb = $(".kb-wrap"), warn = makeWarn($("#warn")), marks = [...app.querySelectorAll(sc.text ? ".c" : ".hi-keys .kcap")];
        let pos = 0, ready = false;
        const paint = () => {
          highlightKey(kb, pos < keys.length ? keys[pos] : null);
          marks.forEach((m, k) => {
            m.classList.toggle(sc.text ? "ok" : "is-done", k < pos);
            m.classList.toggle(sc.text ? "cur" : "is-now", k === pos);
            if (k <= pos) m.classList.remove("bad");
          });
        };
        paint();
        say(`${sc.say} ${sc.more}`);
        s.cleanup = () => { capsWarn = null; };
        $("#leave").addEventListener("click", () => showLesson(i));
        $("#start").addEventListener("click", finish);
        s.onKey = (e) => {
          if (e.key === "Escape") { e.preventDefault(); return showLesson(i); }
          if (replay && e.key === "ArrowRight") { e.preventDefault(); return last ? finish() : go(n + 1); }
          if (replay && e.key === "ArrowLeft") { e.preventDefault(); return n ? go(n - 1) : undefined; }
          const ch = typedChar(e, warn, ready);
          if (ch == null) return;
          if (ready) return ch === "\n" ? finish() : undefined;
          // Nothing is scored here: a wrong key only gets a gentle reminder.
          if (ch.toLowerCase() !== keys[pos]) { warn.set(`That was ${keyName(ch)}. Try ${keyName(keys[pos])}.`); return; }
          warn.clear(); Sound.tick(); pos++;
          if (pos < keys.length) return paint();
          if (!last) return go(n + 1);
          paint();
          ready = true;
          const seen = C.seenIntros(progress());
          for (const x of screens) if (!seen.includes(LESSONS[x.lesson].id)) seen.push(LESSONS[x.lesson].id);
          save();
          $("#start").hidden = false;
          say(`Well done. Press Enter: ${drill}.`);
        };
      });
    };
    go(0);
  }

  /* ---------------- Learn / Practise / Speed test ---------------- */

  function showTyping(i, step) {
    const L = LESSONS[i], t = target(i);
    const text = C.makeText(i, step);
    const session = C.createSession(text);
    const hasEnter = text.includes("\n");
    const intro = {
      learn: `Use the finger that's lit up on the hands. ${i === 0 ? "Keep your index fingers on F and J." : i < 4 ? "Each finger stays on its own home key." : "Then bring it back to its home key."}${L.kind === "shift" ? " Capitals use two fingers at once." : ""}`,
      practice: C.isGreatWhite(i) ? "Real sentences to warm up for the Great White." : "Random text with every key you know. The keyboard picture fades away: keep your eyes on the screen.",
      gate: `${C.isGreatWhite(i) ? "Real sentences. " : ""}Pass with <b>${t.wpm} WPM</b> and <b>${t.accuracy}% accuracy</b>. The clock starts with your first key.`,
    }[step] + (hasEnter ? " <b>↵</b> means press Enter." : "") + (L.kind === "code" && CONFIG.code.autoIndent ? " Spaces at the start of a line are typed for you." : "");
    const kbCls = step === "practice" ? "kb-fading" : "";
    const noKb = step === "gate" || C.isGreatWhite(i);
    const heading = step === "gate" ? "Speed test: no keyboard picture." : STEP_NAME[step];

    show("typing", `
      <main class="typing step-${step} ${noKb ? "no-kb-step" : ""}">
        <header class="type-head">
          <div class="th-title"><p class="kicker">${lessonLabel(i)}: ${esc(L.title)}</p><h1>${heading}</h1></div>
          <dl class="live" aria-label="Live results">
            <div><dt>Speed</dt><dd id="live-wpm">–</dd></div>
            <div><dt>Accuracy</dt><dd id="live-acc">–</dd></div>
            <div><dt>Time</dt><dd id="live-time">0:00</dd></div>
            ${step === "gate" ? `<div class="goal"><dt>Goal</dt><dd>${t.wpm} <small>WPM</small> · ${t.accuracy}<small>%</small></dd></div>` : ""}
          </dl>
          <button class="btn btn-quiet" tabindex="-1" id="leave">Leave <kbd>Esc</kbd></button>
        </header>
        <p class="intro">${intro}</p>
        <div class="text-zone">
          <div class="text-box ${L.kind === "code" ? "is-code" : ""}" id="text" role="group" aria-label="Text to type" data-text="${esc(text)}"><div class="text-clip"><div class="text-inner">${textHtml(text)}</div></div></div>
          <div class="tz-tags" aria-hidden="true"></div>
          <p class="warn-line" id="warn" role="status"></p>
          <div class="progress-bar" aria-hidden="true"><span id="bar"></span></div>
          ${step === "gate" ? `<div class="pace" aria-hidden="true"><span class="pace-label">Pace</span><div class="pace-track"><span id="pace"></span><i class="pace-goal" title="goal"></i></div><span class="pace-note">information only</span></div>` : ""}
          <p class="finger-hint" id="hint"></p>
        </div>
        ${noKb ? "" : keyboardHtml(i, { cls: kbCls, hands: H.placedFor(i) })}
      </main>`, (s) => {
      const box = $("#text"), inner = $(".text-inner"), kb = $(".kb-wrap"), hint = $("#hint"), bar = $("#bar"), pace = $("#pace");
      const warn = makeWarn($("#warn"));
      const spans = [...box.querySelectorAll(".c")];
      const byN = new Map(spans.map((sp) => [+sp.dataset.n, sp]));
      let revealTimer = 0, lastLine = -1, streak = 0;

      // Line tops (line boxes can be taller than the line-height).
      let lineTops = null;
      function scrollToLine(cur) {
        {
          // Measured every time: the bundled font can finish loading after the first paint.
          lineTops = [];
          const half = (parseFloat(getComputedStyle(box).lineHeight) || 40) / 2;
          for (const sp of spans) {
            // Letters only: spaces (inline-block) sit higher and the smaller ↵ sits lower on a line.
            if (sp.classList.contains("nl") || sp.classList.contains("sp") || sp.classList.contains("ind")) continue;
            const t = sp.offsetTop;
            if (!lineTops.length || t > lineTops[lineTops.length - 1] + half) lineTops.push(t);
          }
        }
        // Keep the current line on row 1 or 2 of the box; earlier lines slide up.
        let line = 0;
        const half = (parseFloat(getComputedStyle(box).lineHeight) || 40) / 2;
        while (line + 1 < lineTops.length && cur.offsetTop >= lineTops[line + 1] - half) line++;
        lastLine = line;
        inner.style.transform = `translateY(${-(lineTops[Math.max(0, line - 1)] - lineTops[0])}px)`;
      }
      function paint() {
        const p = session.pos;
        for (let n = Math.max(0, p - 12); n < p; n++) {
          const sp = byN.get(n); if (!sp || sp.classList.contains("ok") || sp.classList.contains("fixed")) continue;
          sp.classList.remove("cur", "bad"); sp.classList.add(session.auto.has(n) ? "auto" : session.missed.has(n) ? "fixed" : "ok");
        }
        const cur = byN.get(p);
        if (cur) { cur.classList.add("cur"); cur.classList.toggle("bad", session.errorHere); scrollToLine(cur); }
        bar.style.width = `${(p / text.length) * 100}%`;
        const ch = session.expected();
        if (step === "learn") hint.textContent = C.hintFor(ch, i);
        if (kb) {
          highlightKey(kb, ch);
          if (step === "practice") kb.style.setProperty("--fade", String(Math.max(0, 1 - (p / text.length) * 1.4)));
        }
      }
      function updateLive() {
        const st = session.stats(now());
        $("#live-time").textContent = mmss(st.ms);
        if (st.ms < 3000) return; // "–" for the first 3 seconds, then once a second
        $("#live-wpm").innerHTML = `${Math.floor(st.wpm)} <small>WPM</small>`;
        $("#live-acc").innerHTML = `${Math.floor(st.accuracy)}<small>%</small>`;
        if (pace) { pace.style.width = `${Math.min(100, (st.wpm / (t.wpm * 1.5)) * 100)}%`; pace.classList.toggle("below", st.wpm < t.wpm); }
      }
      paint();
      const tick = setInterval(updateLive, 1000);
      s.cleanup = () => { clearInterval(tick); clearTimeout(revealTimer); capsWarn = null; };
      $("#leave").addEventListener("click", () => showLesson(i));

      s.onKey = (e) => {
        if (e.key === "Escape") { e.preventDefault(); return showLesson(i); }
        const ch = typedChar(e, warn, hasEnter);
        if (ch == null) return;
        const t0 = now();
        const expected = session.expected();
        const before = session.pos;
        let res;
        if (ch === expected && !shiftOk(ch, e)) { res = session.miss(t0); warn.set(shiftMsg(ch)); }
        else res = session.press(ch, t0);
        if (res.ok) {
          warn.clear(); Sound.tick(); streak++;
          if (streak % CONFIG.game.streakEvery === 0) streakTag($(".tz-tags"), streak);
        } else {
          streak = 0; Sound.thud();
          if (ch !== expected && step !== "gate") warn.set(`You pressed ${pressedName(ch)}.`);
          if (kb && step === "practice") {
            // A mistake brings the picture back for a moment.
            kb.classList.add("reveal"); clearTimeout(revealTimer);
            revealTimer = setTimeout(() => kb.classList.remove("reveal"), 1200);
          }
          shake(box);
        }
        paint();
        if (res.ok) pop(byN.get(before));
        if (res.done) { updateLive(); finishTyping(i, step, session.stats(now())); }
      };
    });
  }

  /** "Missed it by 3 WPM" / "Missed it by 1%" / both. */
  function missedBy(st, t) {
    const parts = [];
    if (Math.floor(st.wpm) < t.wpm) parts.push(`${Math.max(1, Math.ceil(t.wpm - st.wpm))} WPM`);
    if (Math.floor(st.accuracy) < t.accuracy) parts.push(`${Math.max(1, Math.ceil(t.accuracy - st.accuracy))}%`);
    return parts.length ? `Missed it by ${parts.join(" and ")}` : "Not yet";
  }

  function finishTyping(i, step, st) {
    const t = target(i);
    const prevBest = rec(i).bestGate;
    const out = C.recordResult(progress(), i, step, st, t);
    save();
    const wpmShown = Math.floor(st.wpm), accShown = Math.floor(st.accuracy);
    let title, body, primary, primaryLabel, ribbon = false;
    if (step === "gate") {
      ribbon = out.passed && !!prevBest && wpmShown > prevBest.wpm;
      if (out.passed && C.isGreatWhite(i)) {
        title = "Great White badge earned!"; body = "Real sentences at top speed. That's serious touch typing. The badge is on your progress screen.";
        primary = () => showHome(); primaryLabel = "All lessons";
      } else if (out.passed) {
        title = "Speed test passed!"; body = "The challenge is next. It speeds up as you go: keep your pace to the end.";
        primary = () => showGame(i, false); primaryLabel = `Start ${M.get(modeId()).name}`;
      } else {
        title = missedBy(st, t);
        body = out.reason === "slow" ? `${i === 0 ? "Keep your index fingers on F and J" : "Keep your fingers on the home row"} and your eyes on the screen. The text is new every time.`
          : "Slow down a little: accuracy first, then speed.";
        primary = () => showTyping(i, "gate"); primaryLabel = "Try again";
      }
    } else {
      title = step === "learn" ? "Keys learnt!" : "Practice done!";
      const nxt = C.nextStep(progress(), i);
      body = step === "learn" ? "Now practise them with every key you know." : nxt === "shark" ? "Rematch time!" : "Ready for the speed test.";
      const goStep = step === "learn" ? "practice" : nxt;
      primary = () => startStep(i, goStep); primaryLabel = goStep === "shark" ? `Start ${M.get(modeId()).name}` : STEP_NAME[goStep];
    }
    showResult({ i, title, body, passed: step !== "gate" || out.passed, wpm: wpmShown, acc: accShown, t: step === "gate" ? t : null, ribbon,
      band: "typing", primary, primaryLabel, again: () => showTyping(i, step), againLabel: step === "gate" && !out.passed ? null : "Do it again" });
  }

  const goalLine = (ok, text) => `<span class="goal-line ${ok ? "met" : "missed"}">${ok ? ICON.tick : ICON.cross} Goal: ${text}</span>`;
  function bandHtml(band) {
    if (band === "typing") return `<div class="band band-typing" aria-hidden="true">${"QWERTYUIOP".split("").map((k) => `<span>${k}</span>`).join("")}</div>`;
    const m = M.get(band);
    return `<div class="band band-${m.id}" aria-hidden="true">${m.thumb.replace("<svg ", '<svg preserveAspectRatio="xMidYMid slice" ')}</div>`;
  }

  function showResult({ i, title, body, passed, wpm, acc, t, primary, primaryLabel, again, againLabel, eaten, extra, statsHtml, band, ribbon, unlocked, game }) {
    guardUntil = now() + 700;
    show("result", `
      <main class="result ${passed ? "is-pass" : "is-fail"} ${eaten ? "is-eaten" : ""}">
        <div class="result-card" role="status">
          ${bandHtml(band || "typing")}
          ${ribbon ? '<span class="ribbon">NEW BEST</span>' : ""}
          <h1>${esc(title)}</h1>
          <div class="result-stats">${statsHtml || `
            <div><span class="big">${wpm}</span><span class="unit">WPM</span>${t ? goalLine(wpm >= t.wpm, `${t.wpm}`) : ""}</div>
            <div><span class="big">${acc}%</span><span class="unit">accuracy</span>${t ? goalLine(acc >= t.accuracy, `${t.accuracy}%`) : ""}</div>`}
          </div>
          ${unlocked || ""}
          <p class="result-body">${body}</p>
          <div class="result-actions">
            <button class="btn btn-big" id="primary" data-autofocus>${esc(primaryLabel)} <kbd>Enter</kbd></button>
            ${extra ? `<button class="btn btn-quiet" id="extra">${esc(extra.label)}</button>` : ""}
            ${again && againLabel ? `<button class="btn btn-quiet" id="again">${esc(againLabel)}</button>` : ""}
            <button class="btn btn-quiet" id="back">Back to ${LESSONS[i].optional ? "the challenge" : `lesson ${i + 1}`} <kbd>Esc</kbd></button>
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
    }, { game: !!game });
    say(`${title}. ${body.replace(/<[^>]+>/g, "")}`);
  }

  /* ---------------- Challenge (Shark / Scuba / Space) ---------------- */

  /** A challenge round, or with `endless` an optional endless run. One model, any picture. */
  function showGame(i, endless = false) {
    const L = LESSONS[i], t = target(i), sc = CONFIG.shark;
    const mode = M.get(modeId());
    const needWpm = Math.round(t.wpm * sc.wpmFactor);
    const prompts = endless ? C.makePrompts(i, 12, null) : C.makePrompts(i, null, null, t.wpm);
    const round = C.createRound({ targetWpm: t.wpm, prompts, endless, more: () => C.makePrompts(i, 10, null) });
    const r0 = rec(i);
    const bestSwim = r0.bestSwim, prevBestShark = r0.bestShark;
    const medal = C.lessonMedal(progress(), i);
    const env = { dt: 0, W: 1200, H: 400, reduced: reduceMotion, lesson: i, lessons: LESSONS.length,
      paint: medal === "gold" ? "gold" : medal === "silver" ? "silver" : "", best: bestSwim ? bestSwim.metres : 0 };

    show("game", `
      <header class="gamebar">
        <span class="gb-brand">${ICON.fin} Shark Typing</span>
        <span class="gb-lesson">${lessonLabel(i)}: ${esc(L.title)} · <b>${esc(endless ? mode.endlessName : mode.name)}</b></span>
        ${soundBtn()}
        <button class="gb-btn" id="leave" tabindex="-1">Leave <kbd>Esc</kbd></button>
      </header>
      <main class="game-main text-${textOn()}" id="game-main">
        <dl class="hud" aria-label="Live results">
          <div><dt>Speed</dt><dd id="live-wpm">0 <small>WPM</small></dd></div>
          <div><dt>Accuracy</dt><dd id="live-acc">100<small>%</small></dd></div>
          ${endless ? `<div><dt>Score</dt><dd id="live-m">0</dd></div><div class="goal"><dt>Best</dt><dd id="live-best">${bestSwim ? bestSwim.metres : 0}</dd></div>`
            : `<div><dt>String</dt><dd id="live-n">1/${prompts.length}</dd></div><div class="goal"><dt>Goal</dt><dd>${needWpm} <small>WPM</small></dd></div>`}
        </dl>
        <div class="prompt-card" id="prompt-card">
          <div class="prompt-wrap"><div class="prompt" id="prompt" role="group" aria-label="Type this" data-prompt="${esc(prompts[0])}"></div><span class="jam-tag" aria-hidden="true">${ICON.warn} ${esc(mode.jam)}</span></div>
          <div class="prompt-next" id="prompt-next"></div>
        </div>
        <p class="warn-line" id="warn" role="status"></p>
        <div class="stage mode-${mode.id}" id="stage">
          <div class="stage-tags" aria-hidden="true"><span class="jam-tag">${ICON.warn} ${esc(mode.jam)} Wait a moment.</span><span class="surge-tag">${ICON.warn} Accuracy under ${CONFIG.shark.rollingAccuracy}%: it's surging!</span></div>
          ${mode.scene(env)}
          <div class="carriers" aria-hidden="true"></div>
          <div class="vignette" aria-hidden="true"></div>
          <div class="tags" aria-hidden="true"></div>
          <div class="gapbar" aria-hidden="true"><span class="gap-mask" id="gap-mask"></span><span class="gap-icon">${ICON.warn}</span></div>
          <div class="overlay" id="overlay">
            <div class="overlay-card">
              <h2>${esc(endless ? mode.endlessName : mode.name)}</h2>
              <p>${esc(endless ? mode.endlessIntro : mode.intro)}</p>
              <p>${endless ? (bestSwim ? `Your best here: <b>${bestSwim.metres}</b>.` : "One point for every correct key.") : `Escape at <b>${needWpm} WPM</b> or faster to unlock the next keys.`}</p>
              <p class="press">Press <kbd>Space</kbd> to start</p>
              <p class="small-on">Text on <b id="text-on-name">${textOn() === "card" ? "the card" : "the objects"}</b>. <kbd>Tab</kbd> switches.</p>
            </div>
          </div>
        </div>
      </main>`, (s) => {
      const stage = $("#stage"), svg = $(".scene"), promptEl = $("#prompt"), nextEl = $("#prompt-next"), overlay = $("#overlay"),
        card = $("#prompt-card"), gapMask = $("#gap-mask"), tags = $(".tags");
      const warn = makeWarn($("#warn"));
      if (reduceMotion) { svg.classList.add("still"); stage.classList.add("still"); }
      let raf = 0, lastTs = 0, cdTimer = 0, endTimer = 0, lastLay = null, lastIdx = -1, lastSeq = 0, ended = false;

      function measure() { const r = stage.getBoundingClientRect(); env.W = r.width || 1200; env.H = r.height || 400; }
      function drawPrompt(snap) {
        const p = snap.active.text;
        if (snap.idx !== lastIdx) {
          lastIdx = snap.idx;
          promptEl.dataset.prompt = p;
          promptEl.innerHTML = [...p].map((ch) => `<span class="c ${ch === " " ? "sp" : ""}">${ch === " " ? " " : esc(ch)}</span>`).join("");
          const fit = Math.min(56, Math.floor((env.W - 80) / Math.max(1, p.length) / 0.62));
          promptEl.style.fontSize = `${Math.max(30, fit)}px`;
          nextEl.innerHTML = snap.next != null ? `next: <span>${esc(snap.next)}</span>` : endless ? "" : "last one!";
          if (endless) $("#live-m").textContent = snap.metres;
          else $("#live-n").textContent = `${Math.min(snap.idx + 1, prompts.length)}/${prompts.length}`;
        }
        const spans = promptEl.children;
        for (let n = 0; n < spans.length; n++) {
          spans[n].classList.toggle("ok", n < snap.active.pos);
          spans[n].classList.toggle("cur", n === snap.active.pos);
          spans[n].classList.toggle("bad", n === snap.active.pos && snap.active.errorHere);
        }
        if (endless) {
          $("#live-m").textContent = snap.metres;
          if (snap.metres > (bestSwim ? bestSwim.metres : 0)) { $("#live-best").textContent = snap.metres; $("#live-best").parentElement.classList.add("beaten"); }
        }
      }
      function drawHud(snap) {
        $("#live-wpm").innerHTML = `${Math.floor(snap.wpm)} <small>WPM</small>`;
        $("#live-acc").innerHTML = `${Math.floor(snap.accuracy)}<small>%</small>`;
      }
      function drawGap(snap) {
        gapMask.style.width = `${(1 - snap.gap) * 100}%`;
        stage.classList.toggle("danger", snap.danger && snap.state !== "over" || (snap.state === "over" && snap.eaten));
        stage.classList.toggle("locked", snap.locked);
        card.classList.toggle("locked", snap.locked);
        stage.classList.toggle("surging", snap.surging);
      }
      function render(dt) {
        measure();
        env.dt = dt; env.reduced = reduceMotion;
        const snap = round.snapshot(now());
        const lay = mode.layout(snap, lastLay, env);
        lastLay = lay;
        mode.paint(stage, snap, lay, env);
        drawPrompt(snap); drawGap(snap);
        for (const e of snap.events) {
          if (e.seq <= lastSeq) continue;
          if (e.type === "correct") Sound.tick();
          if (e.type === "wrong") Sound.thud();
          if (e.type === "streak") { Sound.streak(); streakTag(tags, e.n); }
          if (e.type === "danger") { Sound.danger(); say("Danger: it's close!"); }
        }
        if (snap.events.length) lastSeq = snap.events[snap.events.length - 1].seq;
        return snap;
      }
      function frame(ts) {
        if (round.state !== "play") return;
        const dt = lastTs ? Math.min(100, ts - lastTs) : 16; // a hidden tab doesn't count as time
        lastTs = ts;
        round.frame(dt, now());
        const snap = render(dt);
        if (snap.state === "over") return end();
        raf = requestAnimationFrame(frame);
      }
      function begin() {
        round.countdown();
        let n = sc.countdownSeconds;
        overlay.innerHTML = `<div class="overlay-card count"><span class="big" id="count">${n}</span></div>`;
        say("Get ready");
        const step = () => {
          n--;
          if (n > 0) { $("#count").textContent = n; cdTimer = setTimeout(step, 700); return; }
          overlay.hidden = true;
          round.begin(now()); lastTs = 0;
          raf = requestAnimationFrame(frame);
          say("Go");
        };
        cdTimer = setTimeout(step, 700);
      }
      function end() {
        if (ended) return;
        ended = true;
        cancelAnimationFrame(raf);
        const result = round.result();
        render(0);
        card.classList.add("gone"); warn.set(""); // hide the prompt at the end
        const wpmShown = Math.floor(result.wpm), accShown = Math.floor(result.accuracy);
        if (endless) {
          const rec2 = C.recordEndless(progress(), i, { metres: result.metres, wpm: result.wpm, seconds: result.seconds });
          save();
          Sound.lose();
          const goE = () => showResult({ i, game: true, band: mode.id, ribbon: rec2.best && !!bestSwim,
            title: rec2.best ? `New best: ${result.metres}!` : `Caught after ${result.metres}`,
            body: `Your best here: ${rec2.record.metres} at ${rec2.record.wpm} WPM. Endless mode is just for fun: nothing is locked or unlocked.`,
            passed: true, wpm: wpmShown, acc: accShown,
            statsHtml: `<div><span class="big">${result.metres}</span><span class="unit">${esc(mode.unitLong)}</span></div><div><span class="big">${wpmShown}</span><span class="unit">WPM</span></div><div><span class="big">${accShown}%</span><span class="unit">accuracy</span></div>`,
            primary: () => showGame(i, true), primaryLabel: "Go again" });
          endTimer = setTimeout(goE, reduceMotion ? 900 : 1600);
          return;
        }
        const out = C.recordResult(progress(), i, "shark", result, t);
        save();
        const nextI = i + 1 < LESSONS.length && !LESSONS[i + 1].optional ? i + 1 : -1;
        const tt = { wpm: needWpm, accuracy: t.accuracy };
        let r;
        if (result.eaten) {
          const pct = Math.floor(result.progress * 100);
          r = { title: mode.caughtTitle, body: `${pct >= 50 ? "So close. " : ""}Do one Practise round, then rematch.`,
            statsHtml: `<div><span class="big">${pct}%</span><span class="unit">Distance</span></div><div><span class="big">${wpmShown}</span><span class="unit">WPM</span>${goalLine(wpmShown >= needWpm, String(needWpm))}</div><div><span class="big">${accShown}%</span><span class="unit">accuracy</span></div>`,
            primary: () => showTyping(i, "practice"), primaryLabel: "Practise" };
          Sound.lose();
        } else if (out.passed) {
          const nl = nextI >= 0 ? LESSONS[nextI] : null;
          r = { title: mode.escapeTitle, body: nl ? `Lesson ${nextI + 1} is open: ${esc(nl.title)}.` : "That was the last lesson. You can touch type the whole keyboard!",
            ribbon: !!prevBestShark && wpmShown > prevBestShark.wpm,
            unlocked: nl && !C.isDone(progress(), nextI) ? `<p class="unlocked">+1 lesson unlocked ${nl.keys.length ? nl.keys.map((k) => `<span class="kcap">${esc(keyName(k))}</span>`).join("") : `<span class="kcap">${esc(keysText(nl))}</span>`}</p>` : "",
            primary: () => (nextI >= 0 ? showLesson(nextI) : showHome()), primaryLabel: nextI >= 0 ? `Lesson ${nextI + 1}` : "All lessons",
            extra: { label: `${mode.endlessName} (just for fun)`, fn: () => showGame(i, true) } };
          Sound.win();
        } else {
          r = { title: "You escaped, but too slowly to unlock the next lesson.", body: `${missedBy(result, tt)}. Try again!`,
            primary: () => showGame(i, false), primaryLabel: "Try again" };
        }
        const go = () => showResult({ i, game: true, band: mode.id, ...r, passed: out.passed, eaten: result.eaten, wpm: wpmShown, acc: accShown, t: tt });
        endTimer = setTimeout(go, result.eaten ? (reduceMotion ? 900 : 1600) : (reduceMotion ? 500 : 1100));
      }

      measure();
      render(0);
      const live = setInterval(() => { if (round.state === "play") drawHud(round.snapshot(now())); }, 250);
      s.cleanup = () => { round.stop(now()); cancelAnimationFrame(raf); clearTimeout(cdTimer); clearTimeout(endTimer); clearInterval(live); clearInterval(lockTick); capsWarn = null; };
      $("#leave").addEventListener("click", () => showLesson(i));

      const gameMain = $("#game-main");
      function switchText() {
        settings().textOn = textOn() === "card" ? "objects" : "card"; save();
        gameMain.classList.toggle("text-card", textOn() === "card");
        gameMain.classList.toggle("text-objects", textOn() === "objects");
        const n = $("#text-on-name"); if (n) n.textContent = textOn() === "card" ? "the card" : "the objects";
        measure(); render(0);
        say(`Text on ${textOn() === "card" ? "the card" : "the objects"}`);
      }
      // While locked out the lock shows until it ends, even with no frames (e.g. after the round).
      const lockTick = setInterval(() => { if (round.state === "play") { const sn = round.snapshot(now()); stage.classList.toggle("locked", sn.locked); card.classList.toggle("locked", sn.locked); } }, 100);
      s.onKey = (e) => {
        if (e.key === "Escape") { e.preventDefault(); return showLesson(i); }
        if (e.key === "Tab") { e.preventDefault(); if (!e.repeat) switchText(); return; }
        if (round.state === "ready") {
          if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) begin(); }
          return;
        }
        if (round.state !== "play") { if (e.key.length === 1 || e.key === "Enter" || e.key === "Tab") e.preventDefault(); return; }
        const ch = typedChar(e, warn, false);
        if (ch == null) return;
        const expected = round.session.expected();
        const before = round.session.pos;
        const wrongShift = ch === expected && !shiftOk(ch, e);
        const res = round.type(ch, now(), { wrongShift });
        if (!res) return;
        if (wrongShift) warn.set(shiftMsg(ch));
        else if (res.ok) warn.clear();
        if (!res.ok) shake(promptEl);
        const snap = render(0);
        drawHud(snap);
        if (res.ok && !res.done) pop(promptEl.children[before]);
        if (snap.state === "over") end();
      };
    }, { game: true });
  }

  /* ---------------- Progress ---------------- */

  function showProgress() {
    const s = C.summary(progress());
    const started = [], notStarted = [];
    LESSONS.forEach((L, i) => {
      const r = progress().lessons[L.id];
      const st = lessonState(i);
      const opt = !!L.optional;
      const medal = C.lessonMedal(progress(), i);
      const row = `<tr class="is-${st} ${opt ? "is-optional" : ""}">
        <td>${opt ? "–" : i + 1}</td><td>${opt ? `${ICON.fin} <b>${esc(L.title)}</b> (optional)` : `<span class="kcap">${esc(keysText(L))}</span> ${esc(L.title)}`}</td>
        <td>${st === "done" ? `${ICON.tick} ${opt ? "Badge earned" : "Finished"}${medal ? ` · ${MEDAL_NAME[medal]}` : ""}` : st === "locked" ? `${ICON.lock} Locked` : r ? STEP_NAME[C.nextStep(progress(), i)] + " next" : "Not started"}</td>
        <td>${r && r.bestGate ? `${r.bestGate.wpm} WPM · ${r.bestGate.accuracy}%` : "–"}</td>
        <td>${r && r.bestShark ? `${r.bestShark.wpm} WPM` : "–"}</td>
        <td>${r && !opt ? `${r.sharkWins || 0} / ${r.eaten || 0}` : "–"}</td>
        <td>${r && r.bestSwim ? `${r.bestSwim.metres} · ${r.bestSwim.wpm} WPM` : "–"}</td>
      </tr>`;
      (r ? started : notStarted).push(row);
    });
    const trophies = LESSONS.map((L, i) => {
      const m = C.lessonMedal(progress(), i);
      if (!m) return "";
      return `<li class="trophy t-${m}" title="${MEDAL_NAME[m]}">${medalSvg(m, 34)}<span class="tn">${L.optional ? "GW" : i + 1}</span><span class="tk">${esc(L.optional ? "Great White" : keysText(L))}</span></li>`;
    }).join("");
    const head = `<thead><tr><th>#</th><th>Lesson</th><th>Status</th><th>Best speed test</th><th>Best escape</th><th>Escaped / caught</th><th>Endless best</th></tr></thead>`;
    show("progress", `${topbar("progress")}
      <main class="progress">
        <div class="sticky-head">
          <h1>My progress <small>on this computer</small></h1>
          <div class="tiles">
            <div class="tile"><span class="big">${s.done}<small>/${s.total}</small></span><span>lessons finished</span></div>
            <div class="tile"><span class="big">${s.bestWpm || "–"}</span><span>best speed test (WPM)</span></div>
            <div class="tile"><span class="big">${s.lastPassed ? s.lastPassed.accuracy + "%" : "–"}</span><span>accuracy in latest speed test passed</span></div>
            <div class="tile"><span class="big">${s.survived}</span><span>challenge escapes</span></div>
            <div class="tile">${swimTile(s)}</div>
            <div class="tile ${s.greatWhite ? "is-badge" : ""}">${gwBadge(s)}</div>
          </div>
        </div>
        <section class="wall" aria-label="Trophy wall">
          <h2>Trophy wall <span class="small">Bronze: goal · Silver: 1.1 times the goal · Gold: 1.2 times the goal</span></h2>
          ${trophies ? `<ol class="trophies">${trophies}</ol>` : '<p class="small">Win a challenge to earn your first trophy.</p>'}
        </section>
        <table class="table">${head}<tbody>${started.join("") || '<tr><td colspan="7">Nothing started yet. Press Continue on the lessons page.</td></tr>'}</tbody></table>
        ${notStarted.length ? `<details class="not-started"><summary>${notStarted.length} lessons not started yet</summary><table class="table">${head}<tbody>${notStarted.join("")}</tbody></table></details>` : ""}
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
    const dots = C.REQUIRED.map((i) => `<span class="dot ${C.isDone(progress(), i) ? "on" : ""} ${i === cur && s.done < s.total ? "is-current" : ""}" title="${esc(LESSONS[i].title)}"></span>`).join("");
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
          <div class="tile"><span class="big">${s.survived}</span><span>challenge escapes</span></div>
          <div class="tile"><span class="big">${s.eaten}</span><span>times caught</span></div>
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
    const sample = ["fj", "z", "words", "n56", "sym1", "code1", "great-white"].map((id) => LESSONS.findIndex((L) => L.id === id)).filter((i) => i >= 0);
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

  C.seenIntros(progress()); // progress from before the intros: don't show them by force
  showHome();
})();
