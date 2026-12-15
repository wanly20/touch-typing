/*
 * Challenge modes: Shark, Scuba and Space. They are RENDERERS ONLY.
 *
 * Every mode draws the same round model (core.js createRound). A mode gets a
 * frozen snapshot of the round and can't change it: no power-ups, shields,
 * lives, slow-motion or aiming. The student always types from the fixed prompt
 * card; fish and asteroids only carry a copy of the text, in a fixed order.
 *
 *   layout(snap, prev, env) -> display state   (pure, runs in Node for tests)
 *   paint(stage, snap, lay, env)               (DOM only, in the browser)
 *
 * env = { dt (ms), W, H (stage size in px), reduced (prefers-reduced-motion),
 *         lesson, lessons, paint ("" | "silver" | "gold": cosmetic ship paint) }
 * All art is original inline SVG: no image files, no outlines.
 */
(function (root, factory) {
  const isNode = typeof module === "object" && module.exports;
  const cfg = isNode ? require("./config.js") : root.TypingConfig;
  const api = factory(cfg.CONFIG);
  if (isNode) module.exports = api;
  else root.TypingModes = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (CONFIG) {
  "use strict";
  const VW = 1200, VH = 400;           // scene viewBox (preserveAspectRatio slice)
  const CHAR_PX = 17.5, PLATE_PAD = 26; // label plates: 28px mono text
  const GAP_PX = 56;                    // space between carriers in the lane

  /** How the 1200x400 scene maps onto a W x H stage (slice: fills, crops the edges). */
  function view(W, H) {
    const s = Math.max(W / VW, H / VH);
    return { s, ox: (W - VW * s) / 2, oy: (H - VH * s) / 2 };
  }
  const plateW = (text) => text.length * CHAR_PX + PLATE_PAD;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /**
   * Text carriers (buoys, fish, asteroids). Pure. Only the active string and
   * the next one are shown, in two rows that take turns: the next string waits
   * in the other row, so when it becomes active it is already in place.
   * Labels never move while they can be read (a cleared one loses its label
   * at once and only the creature darts away). Long strings are nudged left
   * so the whole plate stays on screen.
   * anchorX: left edge of the plates (scene units); rows: [y, y] (scene units).
   */
  function laneLayout(snap, prev, env, anchorX, rows) {
    const v = view(env.W, env.H);
    const out = [];
    for (const p of snap.prompts) {
      if (p.cleared || p.k > snap.idx + 1 || out.length >= CONFIG.game.maxCarriers) continue;
      const w = plateW(p.text);
      const x = Math.max(12, Math.min(v.ox + anchorX * v.s, env.W - w - 16));
      out.push({ k: p.k, text: p.text, x, y: v.oy + rows[p.k % 2] * v.s, w, active: p.k === snap.idx, next: p.k === snap.idx + 1 });
    }
    return { carriers: out };
  }

  /* ---------------- Shared art ---------------- */

  function sharkArt(kind) {
    const body = kind === "scuba" ? "#8aa3b5" : "#7ea6c2", dark = kind === "scuba" ? "#667f92" : "#5d84a0";
    const teeth = kind === "shark"; // no teeth near the diver: cartoon bonk only
    return `<g class="shark-art">
      <g class="tail"><path d="M14 58 L-34 16 L-22 62 L-38 110 L16 72 Z" fill="${dark}"/></g>
      <path d="M108 26 L140 -30 L170 22 Z" fill="${dark}"/>
      <path d="M0 60 C40 12 160 2 232 36 C250 45 262 56 262 62 C250 78 200 98 130 100 C70 102 20 88 0 60 Z" fill="${body}"/>
      <path d="M70 88 C130 102 205 92 252 70 C225 86 150 98 70 88 Z" fill="#eef5f9"/>
      <path d="M120 88 L94 128 L152 96 Z" fill="${dark}"/>
      <path d="M166 48 q-7 13 0 26 l3 0 q-6 -13 0 -26 Z M178 46 q-7 14 0 28 l3 0 q-6 -14 0 -28 Z M190 46 q-7 14 0 28 l3 0 q-6 -14 0 -28 Z" fill="${dark}"/>
      <circle cx="218" cy="44" r="9" fill="#fff"/><circle class="pupil" cx="221" cy="45" r="4.5" fill="#15283a"/>
      <path class="brow" d="M203 30 L231 35 L230 40 L202 35 Z" fill="#15283a"/>
      <g class="mouth-closed"><path d="M204 71 Q232 82 258 63 L259 67 Q232 87 204 75 Z" fill="#15283a"/>
        ${teeth ? '<path d="M214 76 l4 -6 l4 7 Z M226 78 l4 -6 l4 6 Z M238 75 l4 -6 l4 5 Z" fill="#fff"/>' : ""}</g>
      <g class="mouth-open"><path d="M200 66 Q236 114 262 58 Q236 84 200 66 Z" fill="#7a2531"/>
        ${teeth ? '<path d="M210 70 l5 8 l5 -6 l5 9 l5 -7 l5 9 l5 -8 l5 7 L245 80 Z" fill="#fff"/>' : ""}</g>
      <path class="mouth-sulk" d="M206 80 Q230 66 256 76 L255 80 Q230 72 207 84 Z" fill="#15283a"/>
    </g>`;
  }
  function bubbles(n, seed, x0, x1, y0, y1) {
    let s = seed, out = "";
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let k = 0; k < n; k++) {
      const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), rad = 2 + r() * 5;
      out += `<circle class="bub" style="animation-delay:-${(r() * 6).toFixed(2)}s" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${rad.toFixed(1)}"/>`;
    }
    return out;
  }
  const rays = (fill) => `<g class="rays" fill="${fill}"><path d="M150 60 L230 60 L120 400 L-20 400 Z"/><path d="M520 60 L570 60 L560 400 L420 400 Z"/><path d="M860 60 L930 60 L1060 400 L900 400 Z"/></g>`;
  const farReef = (fill) => `<g class="far" opacity="0.4" fill="${fill}">
      <path d="M-20 400 L-20 330 Q40 290 80 320 Q120 270 170 310 Q210 280 260 318 Q330 270 380 322 L380 400 Z"/>
      <path d="M560 400 L560 340 Q610 300 650 330 Q700 286 760 326 Q820 300 860 336 L860 400 Z"/>
      <path d="M1180 400 L1180 330 Q1240 290 1280 320 Q1320 270 1370 310 Q1410 280 1460 318 L1460 400 Z"/>
    </g>`;
  const rail = () => `<g class="rail" aria-hidden="true">
      <rect x="80" y="${VH - 22}" width="1040" height="4" rx="2" fill="#ffffff55"/>
      ${[25, 50, 75].map((p) => `<g><rect x="${80 + 10.4 * p - 1.5}" y="${VH - 30}" width="3" height="18" fill="#ffffffaa"/><text x="${80 + 10.4 * p}" y="${VH - 34}" text-anchor="middle" class="rail-t">${p}%</text></g>`).join("")}
      <circle class="rail-dot" cx="80" cy="${VH - 20}" r="8" fill="#ffb703"/>
    </g>`;
  const burst = (cx, cy) => `<g class="burst" transform="translate(${cx},${cy})">${Array.from({ length: 12 }, (_, k) => {
    const a = (k / 12) * Math.PI * 2;
    return `<circle cx="${(Math.cos(a) * 18).toFixed(1)}" cy="${(Math.sin(a) * 18).toFixed(1)}" r="6" fill="${["#ffb703", "#7bdff2", "#b9fbc0", "#ff8fab"][k % 4]}" style="--dx:${(Math.cos(a) * 90).toFixed(0)}px;--dy:${(Math.sin(a) * 90).toFixed(0)}px"/>`;
  }).join("")}</g>`;

  /* Fish and asteroid carriers (HTML, so the text plate never scales or rotates). */
  const fishSvg = (hue) => `<svg class="creature fish" viewBox="0 0 90 56" width="90" height="56" aria-hidden="true">
      <g class="fish-body"><path d="M60 28 L88 8 L82 28 L88 48 Z" fill="${hue[1]}"/>
      <ellipse cx="38" cy="28" rx="34" ry="20" fill="${hue[0]}"/><path d="M30 10 Q40 0 52 10 Z" fill="${hue[1]}"/>
      <circle cx="18" cy="23" r="6" fill="#fff"/><circle cx="16.5" cy="23" r="3" fill="#15283a"/>
      <g class="spikes" fill="${hue[1]}"><path d="M38 2 l4 -8 l4 8 Z M38 54 l4 8 l4 -8 Z M8 12 l-7 -5 l9 0 Z M8 44 l-7 5 l9 0 Z M64 14 l6 -6 l0 9 Z"/></g></g></svg>`;
  const FISH = [["#ff9f6b", "#e76f51"], ["#ffd166", "#f4a261"], ["#90e0ef", "#48a9c5"], ["#ff8fab", "#e5687f"], ["#b9fbc0", "#6cc58a"]];
  const asteroidSvg = (n) => `<svg class="creature rock" viewBox="0 0 96 76" width="72" height="57" aria-hidden="true">
      <g class="rock-body"><path d="M14 18 L40 4 L74 8 L92 32 L84 62 L52 74 L18 66 L4 42 Z" fill="${["#8d84a6", "#9a8f7e", "#7f8aa3"][n % 3]}"/>
      <path d="M14 18 L40 4 L52 22 L30 34 Z" fill="#ffffff22"/><path d="M84 62 L52 74 L56 52 L92 32 Z" fill="#00000022"/>
      <circle cx="58" cy="30" r="7" fill="#00000026"/><circle cx="30" cy="52" r="5" fill="#00000026"/>
      <g class="cracks" fill="none" stroke="#231c3a" stroke-width="3" stroke-linecap="round">
        <path class="ck ck1" d="M44 12 L50 28 L44 38"/><path class="ck ck2" d="M50 28 L66 40 L78 38"/>
        <path class="ck ck3" d="M44 38 L36 56 L40 66"/><path class="ck ck4" d="M66 40 L64 58"/></g></g>
      <g class="shards">${[0, 1, 2, 3, 4, 5].map((k) => `<path d="M48 38 l${10 - k * 3} -12 l12 ${k * 2} Z" fill="#8d84a6" style="--a:${k * 60}deg"/>`).join("")}</g></svg>`;

  const buoySvg = (n) => `<svg class="creature buoy-c" viewBox="0 0 70 48" width="70" height="48" aria-hidden="true">
      <g class="buoy-body"><ellipse cx="35" cy="34" rx="30" ry="10" fill="#ffffff55"/><path d="M12 30 Q35 4 58 30 Z" fill="${["#ff6b35", "#ffd166", "#ef476f"][n % 3]}"/><rect x="12" y="24" width="46" height="7" fill="#fff"/></g></svg>`;
  function carrierHtml(mode, c) {
    const creature = mode === "space" ? asteroidSvg(c.k) : mode === "shark" ? buoySvg(c.k) : fishSvg(FISH[c.k % FISH.length]);
    return `<div class="carrier" data-k="${c.k}"><span class="next-tag">next</span><div class="plate" style="width:${c.w}px">${[...c.text].map((ch) => `<span>${ch === " " ? "&nbsp;" : esc(ch)}</span>`).join("")}</div>${creature}</div>`;
  }

  /** DOM: place carriers and mark typed letters. Shared by Scuba and Space. */
  function paintLane(stage, mode, snap, lay, env) {
    const layer = stage.querySelector(".carriers");
    const keep = new Set(lay.carriers.map((c) => String(c.k)));
    for (const el of [...layer.children]) {
      if (keep.has(el.dataset.k) || el.classList.contains("leaving")) continue;
      if (+el.dataset.k >= snap.idx) { el.remove(); continue; } // not cleared, just out of view
      // Cleared: the label goes at once; the creature darts away or shatters.
      el.classList.add("leaving");
      const plate = el.querySelector(".plate"); if (plate) plate.remove();
      setTimeout(() => el.remove(), env.reduced ? 0 : 520);
    }
    for (const c of lay.carriers) {
      let el = layer.querySelector(`.carrier[data-k="${c.k}"]:not(.leaving)`);
      if (!el) { layer.insertAdjacentHTML("beforeend", carrierHtml(mode, c)); el = layer.lastElementChild; }
      el.style.transform = `translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px)`;
      el.classList.toggle("is-active", c.active);
      el.classList.toggle("is-next", c.next);
      if (c.active) {
        const spans = el.querySelectorAll(".plate span");
        spans.forEach((s, n) => { s.className = n < snap.active.pos ? "t" : n === snap.active.pos ? "cur" : ""; });
        if (mode === "space") {
          const share = c.text.length ? snap.active.pos / c.text.length : 0;
          el.querySelectorAll(".ck").forEach((ck, n) => ck.classList.toggle("on", share > n / 4));
        }
      }
    }
  }
  /** New events since the last paint (renderer-local memory of what it has drawn). */
  function freshEvents(stage, snap) {
    const last = +(stage.dataset.seq || 0);
    const ev = snap.events.filter((e) => e.seq > last);
    if (snap.events.length) stage.dataset.seq = String(snap.events[snap.events.length - 1].seq);
    return ev;
  }
  function flash(el, cls, ms) {
    if (!el) return;
    el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls);
    clearTimeout(el["_t" + cls]); el["_t" + cls] = setTimeout(() => el.classList.remove(cls), ms);
  }
  const depth = (env) => Math.min(0.45, 0.05 + 0.4 * (env.lesson || 0) / Math.max(1, (env.lessons || 1) - 1));

  /* ---------------- Shark ---------------- */

  const SWIM_X = 930, SHARK_LEN = 262, SWIM_Y = 300;
  const shark = {
    id: "shark", name: "Shark", endlessName: "Endless swim", unit: "m", unitLong: "metres swum",
    caughtTitle: "CHOMPED!", escapeTitle: "You escaped!", hasCarriers: true, jam: "Cramp!",
    intro: "Type the text on each buoy to push the shark back. It speeds up as you go, so keep your pace to the very end.",
    endlessIntro: "Just for fun: the shark keeps getting faster until it catches you. How far can you swim?",
    thumb: `<svg viewBox="0 0 120 72" aria-hidden="true"><rect width="120" height="72" rx="10" fill="#2f8fc4"/><rect width="120" height="16" fill="#bfe6ff"/>
      <path d="M8 44 C20 30 50 28 66 38 C58 50 30 54 8 44 Z" fill="#7ea6c2"/><path d="M34 32 L40 20 L46 32 Z" fill="#5d84a0"/><path d="M8 44 L0 34 L2 52 Z" fill="#5d84a0"/>
      <circle cx="98" cy="40" r="7" fill="#f2c29b"/><path d="M91 37 A7 7 0 0 1 105 37 Z" fill="#e63946"/><ellipse cx="86" cy="43" rx="10" ry="4" fill="#2b7bd6"/></svg>`,
    scene(env) {
      return `<svg class="scene" viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A shark chasing a swimmer towards the beach">
        <defs><linearGradient id="sea-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3aa3d4"/><stop offset="1" stop-color="#0b4f7c"/></linearGradient>
          <linearGradient id="sky-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ff"/><stop offset="1" stop-color="#e9f7ff"/></linearGradient></defs>
        <rect width="${VW}" height="72" fill="url(#sky-g)"/><circle cx="1090" cy="40" r="20" fill="#ffd166"/>
        <rect y="66" width="${VW}" height="${VH - 66}" fill="url(#sea-g)"/>
        <g class="waves"><path d="M-100 70 ${"q25 -10 50 0 t50 0 ".repeat(15)} V82 H-100Z" fill="#7cc8ec"/></g>
        ${rays("#ffffff10")}${farReef("#0F5F8F")}
        <g class="bubbles" fill="#ffffff40">${bubbles(14, 7, 0, 1200, 120, 380)}</g>
        <g id="finish"><path d="M0 400 L0 120 Q60 74 140 70 L300 70 L300 400 Z" fill="#f4d58d"/><path d="M0 400 L0 170 Q50 140 120 150 L300 150 L300 400 Z" fill="#e9c46a"/>
          <rect x="120" y="26" width="5" height="50" fill="#7a5c3e"/><path d="M125 26 L156 35 L125 44 Z" fill="#ef476f"/>
          <path d="M190 70 q20 -40 40 0 Z" fill="#2a9d8f"/><rect x="208" y="58" width="4" height="40" fill="#7a5c3e"/></g>
        <g id="buoy" class="buoy" opacity="0"><rect x="-3" y="-60" width="6" height="40" fill="#ddd"/><path d="M-18 -20 Q0 -40 18 -20 L14 0 L-14 0 Z" fill="#ff6b35"/><rect x="-16" y="-14" width="32" height="6" fill="#fff"/><text x="0" y="-66" text-anchor="middle" class="buoy-t">Best</text></g>
        <g id="threat" transform="translate(300,${SWIM_Y - 60})"><g class="threat-inner"><g class="bob">${sharkArt("shark")}</g></g></g>
        <g id="player" transform="translate(${SWIM_X},${SWIM_Y})"><g class="player-inner"><g class="bob fast">
          <g class="splash" fill="#ffffffcc"><circle cx="-110" cy="-2" r="7"/><circle cx="-98" cy="-12" r="5"/><circle cx="-118" cy="8" r="5"/></g>
          <g class="kick-a"><path d="M-58 2 L-100 -10 M-58 12 L-98 22" stroke="#e8b48a" stroke-width="10" stroke-linecap="round"/></g>
          <g class="kick-b"><path d="M-58 2 L-100 4 M-58 12 L-100 8" stroke="#e8b48a" stroke-width="10" stroke-linecap="round"/></g>
          <ellipse cx="-28" cy="7" rx="38" ry="14" fill="#2b7bd6"/>
          <path class="arm" d="M-6 -2 Q18 -44 50 -14" stroke="#e8b48a" stroke-width="10" fill="none" stroke-linecap="round"/>
          <circle cx="20" cy="-4" r="18" fill="#f2c29b"/><path d="M3 -8 A18 18 0 0 1 37 -9 L37 -3 L3 -3 Z" fill="#e63946"/>
          <rect x="21" y="-5" width="14" height="8" rx="3.5" fill="#9be7ff"/>
          <path class="face-ok" d="M24 7 q5 5 10 0 l0 2 q-5 5 -10 0 Z" fill="#7a3b2e"/>
          <g class="face-scared"><ellipse cx="29" cy="10" rx="3.5" ry="4.5" fill="#7a3b2e"/><path d="M6 -16 q3 -8 6 0 q-3 4 -6 0Z" fill="#7fd1ff"/></g>
        </g></g></g>
        <g id="hitfx" class="hitfx" opacity="0"><text class="chomp-t" x="0" y="0" text-anchor="middle">CHOMP!</text></g>
        ${burst(SWIM_X, SWIM_Y - 20)}${rail()}
      </svg>`;
    },
    layout(snap, prev, env) {
      return { ...laneLayout(snap, prev, env, 400, [112, 212]), threatX: SWIM_X - 20 - snap.distance * 7.2 - SHARK_LEN, progress: snap.progress };
    },
    paint(stage, snap, lay, env) {
      const svg = stage.querySelector(".scene");
      svg.querySelector("#threat").setAttribute("transform", `translate(${lay.threatX.toFixed(1)},${SWIM_Y - 60})`);
      svg.querySelector("#finish").setAttribute("transform", `translate(${(VW - 300 * snap.progress).toFixed(1)},0)`);
      svg.querySelector(".rail-dot").setAttribute("cx", (80 + 1040 * snap.progress).toFixed(1));
      svg.querySelector(".rail").style.display = snap.endless ? "none" : "";
      const buoy = svg.querySelector("#buoy");
      if (snap.endless && env.best > 0) {
        const ahead = env.best - snap.metres; // buoy floats in as you near your best
        const x = SWIM_X + ahead * 9;
        buoy.setAttribute("transform", `translate(${x.toFixed(1)},${SWIM_Y - 10})`);
        buoy.setAttribute("opacity", x < VW + 40 && x > -40 ? "1" : "0");
      }
      svg.classList.toggle("scared", snap.distance < CONFIG.game.dangerAt);
      paintLane(stage, "shark", snap, lay, env);
      for (const e of freshEvents(stage, snap)) {
        if (e.type === "wrong") flash(svg.querySelector("#threat"), "lunge", 200);
        if (e.type === "caught") {
          const fx = svg.querySelector("#hitfx");
          fx.setAttribute("transform", `translate(${(lay.threatX + 236).toFixed(0)},${SWIM_Y - 70})`);
          svg.classList.add("eaten");
        }
        if (e.type === "escape") svg.classList.add("won");
      }
    },
  };

  /* ---------------- Scuba ---------------- */

  const DIVER_X = 560, DIVER_Y = 305, FISH_Y = 112;
  const scuba = {
    id: "scuba", name: "Scuba", endlessName: "Endless dive", unit: "m", unitLong: "metres dived",
    caughtTitle: "BONK! Caught.", escapeTitle: "You made it to the cave!", hasCarriers: true, jam: "Tangled!",
    intro: "Type the text on each fish, one at a time. Clear each one to kick away from the shark.",
    endlessIntro: "Just for fun: the shark keeps getting faster until it catches you. How deep can you dive?",
    thumb: `<svg viewBox="0 0 120 72" aria-hidden="true"><rect width="120" height="72" rx="10" fill="#0f7c86"/><path d="M0 72 L0 60 Q20 50 36 60 Q56 48 76 60 Q96 52 120 58 L120 72 Z" fill="#0F5F8F" opacity=".6"/>
      <rect x="70" y="32" width="22" height="7" rx="3.5" fill="#f77f00"/><ellipse cx="80" cy="42" rx="16" ry="6" fill="#1d3557"/><circle cx="99" cy="40" r="6" fill="#f2c29b"/><rect x="99" y="36" width="7" height="5" rx="2" fill="#9be7ff"/>
      <path d="M40 18 L52 10 L50 18 L52 26 Z" fill="#e76f51"/><ellipse cx="34" cy="18" rx="10" ry="7" fill="#ff9f6b"/><rect x="20" y="4" width="30" height="8" rx="2" fill="#f5f7fa"/>
      <path d="M2 46 C10 38 26 38 34 44 C26 52 10 52 2 46 Z" fill="#8aa3b5"/></svg>`,
    scene(env) {
      const dark = depth(env);
      return `<svg class="scene" viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A diver escaping a shark through a reef">
        <defs><linearGradient id="reef-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b9aa0"/><stop offset="1" stop-color="#064150"/></linearGradient></defs>
        <rect width="${VW}" height="${VH}" fill="url(#reef-g)"/>
        ${rays("#ffffff0d")}${farReef("#0F5F8F")}
        <g class="weed">${[60, 300, 470, 760, 1010, 1150].map((x, n) => `<path class="sway" style="animation-delay:-${n * 0.7}s;transform-origin:${x}px 400px" d="M${x} 400 q-14 -40 0 -80 q14 -40 0 -80 l8 0 q14 40 0 80 q-14 40 0 80 Z" fill="${n % 2 ? "#2a9d8f" : "#38b000"}" opacity="0.75"/>`).join("")}</g>
        <g class="coral"><path d="M200 400 q-10 -40 10 -50 q-6 -24 16 -28 q20 4 14 28 q20 10 10 50 Z" fill="#ff8fab"/><path d="M880 400 q0 -30 20 -36 q4 -22 24 -20 q18 6 10 26 q22 10 14 30 Z" fill="#ffb4a2"/>
          <circle cx="660" cy="392" r="20" fill="#f4a261"/><circle cx="690" cy="396" r="14" fill="#e76f51"/></g>
        <g class="bubbles" fill="#ffffff38">${bubbles(16, 11, 0, 1200, 140, 390)}</g>
        <g id="finish"><path d="M0 400 L0 40 Q90 0 220 30 Q300 60 300 120 L300 400 Z" fill="#3d405b"/><path d="M40 400 L40 190 Q100 130 170 170 Q210 200 210 260 L210 400 Z" fill="#11131f"/>
          <path d="M40 190 Q100 130 170 170" fill="none" stroke="#ffb703" stroke-width="6" stroke-dasharray="10 10"/></g>
        <g id="threat" transform="translate(100,${DIVER_Y - 60})"><g class="threat-inner"><g class="bob">${sharkArt("scuba")}</g></g></g>
        <g id="player" transform="translate(${DIVER_X},${DIVER_Y})"><g class="player-inner"><g class="bob fast">
          <g class="kick-a"><path d="M-62 2 L-96 -10 M-62 12 L-96 20" stroke="#1d3557" stroke-width="10" stroke-linecap="round"/><path d="M-96 -10 l-22 -10 l4 18 Z M-96 20 l-22 2 l12 14 Z" fill="#ffd166"/></g>
          <g class="kick-b"><path d="M-62 2 L-98 2 M-62 12 L-98 12" stroke="#1d3557" stroke-width="10" stroke-linecap="round"/><path d="M-98 2 l-22 -8 l2 14 Z M-98 12 l-22 2 l6 12 Z" fill="#ffd166"/></g>
          <rect x="-66" y="-30" width="66" height="18" rx="9" fill="#f77f00"/><rect x="-6" y="-27" width="8" height="12" rx="2" fill="#adb5bd"/>
          <ellipse cx="-24" cy="4" rx="44" ry="15" fill="#1d3557"/><rect x="-50" y="0" width="50" height="5" fill="#2ec4b6"/>
          <path d="M-4 0 Q18 22 40 14" stroke="#1d3557" stroke-width="9" fill="none" stroke-linecap="round"/>
          <circle cx="30" cy="-6" r="16" fill="#f2c29b"/><path d="M14 -6 A16 16 0 0 1 46 -9 L46 -14 Q30 -30 14 -14 Z" fill="#1d3557"/>
          <rect x="30" y="-13" width="17" height="11" rx="4" fill="#9be7ff"/><circle cx="46" cy="4" r="4" fill="#495057"/>
          <g class="diver-bubbles" fill="#ffffff88"><circle class="db" cx="52" cy="-12" r="4"/><circle class="db d2" cx="56" cy="-24" r="3"/><circle class="db d3" cx="50" cy="-34" r="2.5"/></g>
        </g></g></g>
        <g id="hitfx" class="hitfx" opacity="0"><g fill="#ffd166"><path d="M0 -40 L10 -12 L40 -12 L16 4 L26 32 L0 14 L-26 32 L-16 4 L-40 -12 L-10 -12 Z"/></g><text class="chomp-t" x="0" y="-52" text-anchor="middle">BONK!</text></g>
        <rect class="depth" width="${VW}" height="${VH}" fill="#021820" opacity="${dark.toFixed(2)}" pointer-events="none"/>
        ${burst(DIVER_X, DIVER_Y - 20)}${rail()}
      </svg>`;
    },
    layout(snap, prev, env) {
      const lane = laneLayout(snap, prev, env, DIVER_X + 60, [FISH_Y, FISH_Y + 102]);
      return { ...lane, threatX: DIVER_X - 30 - snap.distance * 4.4 - SHARK_LEN, progress: snap.progress };
    },
    paint(stage, snap, lay, env) {
      const svg = stage.querySelector(".scene");
      svg.querySelector("#threat").setAttribute("transform", `translate(${lay.threatX.toFixed(1)},${DIVER_Y - 60})`);
      svg.querySelector("#finish").setAttribute("transform", `translate(${(VW - 300 * snap.progress).toFixed(1)},0)`);
      svg.querySelector(".rail-dot").setAttribute("cx", (80 + 1040 * snap.progress).toFixed(1));
      svg.querySelector(".rail").style.display = snap.endless ? "none" : "";
      svg.classList.toggle("scared", snap.distance < CONFIG.game.dangerAt);
      paintLane(stage, "scuba", snap, lay, env);
      for (const e of freshEvents(stage, snap)) {
        if (e.type === "wrong") { flash(stage.querySelector(".carrier.is-active"), "puff", 420); flash(svg.querySelector("#threat"), "lunge", 200); }
        if (e.type === "clear") flash(svg.querySelector("#player"), "boost", 360);
        if (e.type === "caught") {
          svg.querySelector("#hitfx").setAttribute("transform", `translate(${DIVER_X - 20},${DIVER_Y - 30})`);
          svg.classList.add("eaten");
        }
        if (e.type === "escape") svg.classList.add("won");
      }
    },
  };

  /* ---------------- Space ---------------- */

  const SHIELD_X = 300, SHIP_X = 236, LANE_Y = 196, RANGE = 7.4, METEOR_Y = 318;
  const space = {
    id: "space", name: "Space", endlessName: "Hold the line", unit: "pts", unitLong: "points",
    caughtTitle: "Shields down!", escapeTitle: "Base safe!", hasCarriers: true, jam: "Jammed!",
    intro: "Type the text on each asteroid to blast it. Every right key fires the laser and pushes the big meteor back from the base.",
    endlessIntro: "Just for fun: the asteroids keep coming faster until one gets through. How long can you hold the line?",
    thumb: `<svg viewBox="0 0 120 72" aria-hidden="true"><defs><linearGradient id="th-sp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1d4a"/><stop offset="1" stop-color="#4a2a7a"/></linearGradient></defs>
      <rect width="120" height="72" rx="10" fill="url(#th-sp)"/><circle cx="20" cy="12" r="1.5" fill="#dfe6ff"/><circle cx="70" cy="8" r="1.2" fill="#dfe6ff"/><circle cx="104" cy="20" r="1.5" fill="#dfe6ff"/>
      <path d="M0 72 L0 60 Q30 52 60 62 L60 72 Z" fill="#2b1d50"/><path d="M6 60 A18 16 0 0 1 42 60 Z" fill="#8fd3ff" opacity=".6"/>
      <path d="M40 40 L60 34 L56 40 L60 46 Z" fill="#5fa8d3"/><path d="M60 40 L96 40" stroke="#ff70a6" stroke-width="2"/>
      <path d="M92 30 L104 26 L114 34 L110 48 L96 50 L88 40 Z" fill="#8d84a6"/><rect x="84" y="14" width="30" height="8" rx="2" fill="#f5f7fa"/></svg>`,
    scene(env) {
      let s = 3, stars = "";
      const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
      for (let k = 0; k < 70; k++) stars += `<circle class="${k % 5 ? "" : "tw"}" style="animation-delay:-${(r() * 4).toFixed(1)}s" cx="${(r() * VW).toFixed(0)}" cy="${(r() * 330).toFixed(0)}" r="${(0.8 + r() * 1.8).toFixed(1)}" fill="#dfe6ff" opacity="${(0.35 + r() * 0.5).toFixed(2)}"/>`;
      const paint = env.paint === "gold" ? ["#ffb703", "#e09400"] : env.paint === "silver" ? ["#c9d3e3", "#97a3b8"] : ["#5fa8d3", "#3f86b4"];
      return `<svg class="scene" viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A ship defending a dome base from asteroids">
        <defs><linearGradient id="space-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1d4a"/><stop offset="1" stop-color="#3b1f6e"/></linearGradient></defs>
        <rect width="${VW}" height="${VH}" fill="url(#space-g)"/>
        <g class="far">${stars}</g>
        <circle cx="980" cy="330" r="120" fill="#5a3d8a" opacity="0.35"/><circle cx="1040" cy="300" r="30" fill="#ffffff10"/>
        <path d="M-20 400 L-20 318 Q120 290 260 314 Q330 326 380 340 L380 400 Z" fill="#2b1d50"/>
        <g class="base"><rect x="40" y="300" width="180" height="26" rx="6" fill="#4a4e8c"/><path d="M50 302 A80 70 0 0 1 210 302 Z" fill="#8fd3ff" opacity="0.45"/>
          <rect x="96" y="262" width="20" height="40" fill="#6c72b8"/><rect x="132" y="276" width="34" height="26" fill="#5c62a8"/><rect x="146" y="232" width="4" height="36" fill="#adb5bd"/><circle cx="148" cy="230" r="5" fill="#ff70a6"/></g>
        <path id="shield" d="M${SHIELD_X - 18} 120 Q${SHIELD_X + 30} 220 ${SHIELD_X - 18} 330 Q${SHIELD_X + 6} 220 ${SHIELD_X - 18} 120 Z" fill="#7bdff2"/>
        <g id="threat" transform="translate(900,${METEOR_Y})"><g class="threat-inner"><g class="bob">
          <path d="M40 -6 L190 -30 L180 -8 L230 -4 L182 8 L196 30 L40 8 Z" fill="#ff9f1c" opacity="0.35"/>
          <path d="M-46 -10 L-20 -44 L22 -46 L50 -16 L46 24 L10 46 L-34 38 Z" fill="#6e6688"/><path d="M-46 -10 L-20 -44 L4 -20 L-22 0 Z" fill="#ffffff1f"/>
          <circle cx="12" cy="-8" r="10" fill="#00000030"/><circle cx="-18" cy="22" r="7" fill="#00000030"/>
          <circle class="pupil" cx="-24" cy="-12" r="6" fill="#ffd166"/><path class="brow" d="M-34 -24 L-14 -20 L-15 -16 L-35 -20 Z" fill="#231c3a"/>
          <g class="mouth-closed"><path d="M-36 14 Q-24 6 -10 14 L-11 17 Q-24 10 -35 18 Z" fill="#231c3a"/></g><g class="mouth-open"></g><path class="mouth-sulk" d="M-36 12 Q-24 20 -10 12 L-11 16 Q-24 24 -35 16 Z" fill="#231c3a"/>
        </g></g></g>
        <line id="laser" x1="${SHIP_X + 50}" y1="${LANE_Y + 66}" x2="900" y2="${LANE_Y + 66}" stroke="#ff70a6" stroke-width="5" stroke-linecap="round" opacity="0"/>
        <g id="player" transform="translate(${SHIP_X},${LANE_Y + 66})"><g class="player-inner"><g class="bob">
          <path class="flame" d="M-34 -6 L-58 0 L-34 6 Z" fill="#ffb703"/>
          <path d="M-34 -16 L52 0 L-34 16 L-22 0 Z" fill="${paint[0]}"/><path d="M-34 -16 L52 0 L-22 0 Z" fill="#ffffff30"/>
          <path d="M-34 16 L52 0 L-22 0 Z" fill="${paint[1]}"/><path d="M-6 -24 L14 -4 L-10 -4 Z M-6 24 L14 4 L-10 4 Z" fill="${paint[1]}"/>
          <path d="M6 -5 L26 0 L6 5 Z" fill="#bde0fe"/></g></g></g>
        <g id="hitfx" class="hitfx" opacity="0"><circle r="60" fill="#ffb703" opacity="0.5"/><circle r="34" fill="#fff4d6" opacity="0.8"/><text class="chomp-t" x="0" y="-70" text-anchor="middle">BOOM!</text></g>
        ${burst(SHIP_X, LANE_Y + 40)}${rail()}
      </svg>`;
    },
    layout(snap, prev, env) {
      // The meteor is the threat (its distance is the round's gap); the text asteroids stay still.
      return { ...laneLayout(snap, prev, env, 470, [112, 224]), threatX: SHIELD_X + 50 + snap.distance * RANGE, progress: snap.progress };
    },
    paint(stage, snap, lay, env) {
      const svg = stage.querySelector(".scene"), v = view(env.W, env.H);
      svg.querySelector("#shield").setAttribute("opacity", (0.15 + 0.6 * snap.gap).toFixed(2));
      svg.querySelector("#threat").setAttribute("transform", `translate(${lay.threatX.toFixed(1)},${METEOR_Y})`);
      svg.querySelector(".rail-dot").setAttribute("cx", (80 + 1040 * snap.progress).toFixed(1));
      svg.querySelector(".rail").style.display = snap.endless ? "none" : "";
      paintLane(stage, "space", snap, lay, env);
      const act = lay.carriers.find((c) => c.active);
      for (const e of freshEvents(stage, snap)) {
        if (e.type === "correct" && act) {
          const laser = svg.querySelector("#laser");
          laser.setAttribute("x2", ((act.x - v.ox) / v.s + 30).toFixed(0));
          laser.setAttribute("y2", ((act.y - v.oy) / v.s - 6).toFixed(0));
          flash(laser, "fire", 120);
        }
        if (e.type === "wrong") { flash(svg.querySelector("#player"), "jam", 300); flash(svg.querySelector("#threat"), "lunge", 200); }
        if (e.type === "caught") {
          svg.querySelector("#hitfx").setAttribute("transform", `translate(${SHIELD_X + 30},${METEOR_Y - 20})`);
          svg.classList.add("eaten");
        }
        if (e.type === "escape") svg.classList.add("won");
      }
    },
  };

  const MODES = { shark, scuba, space };
  const list = () => CONFIG.game.modes.map((id) => MODES[id]).filter(Boolean);
  const get = (id) => MODES[id] || MODES[CONFIG.game.defaultMode] || shark;
  return { MODES, list, get, view, plateW, laneLayout };
});
