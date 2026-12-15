// Headless walk-through with playwright-core (no web server: file:// URL).
// Usage: NODE_PATH=<folder with playwright-core> node tests/e2e.cjs [screenshot dir] [chromium path]
"use strict";
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright-core");

const OUT = process.argv[2] || path.join(__dirname, "..", "screenshots");
const EXE = process.argv[3] || "/usr/bin/chromium";
const URL = "file://" + path.resolve(__dirname, "..", "index.html");
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
function check(cond, msg) { if (!cond) { problems.push(msg); console.error("FAIL", msg); } else console.log("ok  ", msg); }

/** Types text like a student: Enter for new lines, and no typing of auto-indents. */
async function typeText(page, text, { delay = 60, errorsAt = [] } = {}) {
  for (let n = 0; n < text.length; n++) {
    const ch = text[n];
    if (ch === " " && n > 0 && /\n *$/.test(text.slice(0, n))) continue; // auto-indent
    if (errorsAt.includes(n)) await page.keyboard.type(ch === "q" ? "w" : "q");
    if (ch === "\n") await page.keyboard.press("Enter"); else await page.keyboard.type(ch);
    await sleep(delay);
  }
}
const shot = (page, name) => page.screenshot({ path: path.join(OUT, "v3_" + name + ".png") });
const screenName = (page) => page.$eval("#app", (a) => a.dataset.screen);
const click = (page, sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
const overflowY = (page) => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const waitResult = async (page) => { await page.waitForFunction(() => document.querySelector("#app").dataset.screen === "result", null, { timeout: 60000 }); await sleep(800); };

/** Goes through a "where do my hands go?" intro, checking each screen, then starts the drill. */
async function passIntro(page, screens) {
  for (let n = 0; n < screens.length; n++) {
    const [title, keys] = screens[n];
    check((await screenName(page)) === "hands" && (await page.textContent("h1")).includes(title), `intro screen ${n + 1}: "${title}"`);
    check((await overflowY(page)) <= 0, `intro screen ${n + 1} fits`);
    await shot(page, `50_intro_${title.slice(0, 22).replace(/\W+/g, "_")}`);
    await typeText(page, keys, { delay: 20 });
  }
  check((await screenName(page)) === "hands" && (await page.isVisible("#start")), "intro waits for Enter before the drill");
  await page.keyboard.press("Enter");
  check((await screenName(page)) === "typing", "Enter starts the drill");
}
const INTRO1 = [["left index finger on F", "f"], ["right index finger on J", "j"], ["small bumps", "fj"], ["space bar with your thumb", " "], ["Now try it", "f j"]];
const INTRO2 = [["Find the bumps", "fj"], ["middle fingers", "dk"], ["start of the home row", "dfjk"]];

/** In the page: which fingers are solid, where their tips are, and whether that matches the next character. */
const readHands = (page) => page.evaluate(() => {
  const C = TypingCore, cur = document.querySelector(".c.cur"), ch = cur.classList.contains("nl") ? "\n" : cur.textContent;
  const side = C.shiftSideFor(ch), base = C.baseKey(ch);
  const want = [[ch === " " ? "rt" : C.fingerFor(ch), ch === "\n" ? "Enter" : base]];
  if (side) want.push(side === "left" ? ["lp", "ShiftLeft"] : ["rp", "ShiftRight"]);
  const on = [...document.querySelectorAll(".h-active.is-on")], bad = [];
  if (on.length !== want.length) bad.push(`${on.length} fingers`);
  if (document.querySelectorAll(".key.next").length !== want.length) bad.push("keys marked");
  for (const [f, k] of want) {
    const g = on.find((e) => e.dataset.f === f), key = document.querySelector(`.key[data-k="${CSS.escape(k)}"]`);
    if (!g || !key.classList.contains("next")) { bad.push(`${f} on ${k}`); continue; }
    const p = g.querySelector(".h-fill"), t = p.getPointAtLength(p.getTotalLength()).matrixTransform(p.getScreenCTM()), r = key.getBoundingClientRect();
    if (!(t.x > r.left && t.x < r.right && t.y > r.top && t.y < r.bottom)) bad.push(`tip of ${f} is off ${k}`);
    if (+getComputedStyle(g).opacity !== 1) bad.push(`${f} not solid`);
  }
  return { ch, bad };
});

async function doTypingStep(page, { delay = 50, errorsAt = [], shotAt = null, shotName = null, wrongKey = true } = {}) {
  const text = await page.$eval("#text", (el) => el.dataset.text);
  if (shotAt) {
    const cut = Math.floor(text.length * shotAt);
    await typeText(page, text.slice(0, cut), { delay, errorsAt });
    if (wrongKey) await page.keyboard.type(text[cut] === "q" ? "w" : "q");
    else await sleep(500);
    await shot(page, shotName);
    await typeText(page, text.slice(cut), { delay });
  } else await typeText(page, text, { delay, errorsAt });
  await waitResult(page);
}

/** Plays a challenge round. idle: do nothing and get caught. */
async function playRound(page, { delay = 40, idle = false, shotName = null, shotAfter = 5, stopAfter = Infinity } = {}) {
  await page.keyboard.press("Space");
  await sleep(2300);
  if (idle) {
    await page.waitForFunction(() => document.querySelector(".scene.eaten"), null, { timeout: 30000 });
    await sleep(700);
    if (shotName) await shot(page, shotName);
  } else {
    let n = 0;
    while ((await screenName(page)) === "game" && n < stopAfter) {
      if (await page.$(".scene.won, .scene.eaten")) break;
      const prompt = await page.$eval("#prompt", (el) => el.dataset.prompt).catch(() => null);
      if (!prompt) break;
      await typeText(page, prompt, { delay });
      n++;
      if (n === shotAfter && shotName) await shot(page, shotName);
    }
    if (n >= stopAfter) return;
    await sleep(250);
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true });
  const errors = [];
  const newPage = async (ctxOpts = {}, init = null) => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, ...ctxOpts });
    if (init) await ctx.addInitScript(init);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(m.text()); });
    page.on("request", (r) => { if (!r.url().startsWith("file:") && !r.url().startsWith("data:")) errors.push("network request: " + r.url()); });
    page.on("requestfailed", (r) => errors.push("failed: " + r.url()));
    return page;
  };

  // ---- Lesson 1 all the way through (Shark) ----
  const page = await newPage();
  await page.goto(URL);
  const font = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('28px "Atkinson Hyperlegible Mono"') && [...document.fonts].some((f) => f.status === "loaded"); });
  check(font, "bundled Atkinson Hyperlegible Mono loads over file://");
  await shot(page, "01_home_first_visit");
  check((await page.$$(".card.is-locked")).length === 32, "32 of 33 lessons locked at the start (incl. Great White)");
  check(await page.$eval(".card.is-locked", (b) => b.disabled), "locked lesson cards are disabled");
  check(await page.$eval("details.how", (d) => d.open), "How it works is open on the first visit");
  check(await page.evaluate(() => [...document.querySelectorAll(".card-title, .card-keys")].every((e) => getComputedStyle(e).textOverflow !== "ellipsis")), "no ellipsis on cards");
  await page.keyboard.press("Enter");
  check((await screenName(page)) === "lesson", "Enter opens lesson 1");
  await shot(page, "02_lesson1");
  check(await page.$eval('[data-step="shark"]', (b) => b.disabled), "challenge locked before the speed test");
  check((await page.$$(".mode-tile")).length === 3, "Challenge step shows three mode tiles");
  check(await page.$eval(".endless-row", (e) => e.classList.contains("is-locked") && getComputedStyle(e).borderStyle === "dashed"), "Endless mode panel is dashed while locked");
  await page.keyboard.press("Enter");
  check(await page.evaluate(() => !/home row|home key/i.test(document.querySelector("#app").textContent)), "lesson 1 intro: no 'home row' yet");
  await page.keyboard.type("k");
  check((await page.textContent("#warn")).includes("That was K. Try F.") && (await page.textContent("h1")).includes("left index"), "intro: a wrong key gets a gentle reminder");
  check((await page.$$(".live")).length === 0, "intro: nothing is scored");
  await passIntro(page, INTRO1);
  check(await page.evaluate(() => !/home row|home key/i.test(document.querySelector("#app").textContent)), "lesson 1 Learn: no 'home row' yet");
  check(await page.$eval("#hint", (e) => !e.hasAttribute("aria-live")), "finger hint is not aria-live");
  check(await page.$eval("#text", (e) => e.getAttribute("role") === "group"), "text has role=group");
  await doTypingStep(page, { shotAt: 0.4, shotName: "03_learn_wrong_key" });
  await shot(page, "04_learn_result");
  await page.keyboard.press("Enter");
  // Practise: a wrong key says what was pressed, and the warning stays until the next correct key.
  const ptext = await page.$eval("#text", (el) => el.dataset.text);
  await typeText(page, ptext.slice(0, 5), { delay: 40 });
  await page.keyboard.type("q");
  await sleep(4000);
  check((await page.textContent("#warn")).includes("You pressed q"), "wrong key: 'You pressed q' stays (4 s later)");
  check(await page.$eval(".c.cur", (e) => e.classList.contains("bad") && getComputedStyle(e).boxShadow.includes("inset")), "error shape: a full inset box, not just colour");
  await page.keyboard.press("Backspace");
  check((await page.textContent("#warn")).includes("Backspace is off. Just press the right key."), "Backspace message");
  await typeText(page, ptext.slice(5, 6), { delay: 40 });
  check((await page.textContent("#warn")) === "", "warning clears on the next correct key");
  await typeText(page, ptext.slice(6, Math.floor(ptext.length * 0.6)), { delay: 35 });
  await sleep(500);
  const op = await page.$eval(".kb-wrap", (k) => getComputedStyle(k).opacity);
  check(+op < 0.5, `keyboard picture fades during practice (opacity ${op})`);
  await shot(page, "05_practice_fading");
  await typeText(page, ptext.slice(Math.floor(ptext.length * 0.6)), { delay: 35 });
  await waitResult(page);
  await page.keyboard.press("Enter"); // -> speed test
  check((await page.$(".hands")) === null, "no hands in the speed test");
  check((await page.$(".kb-wrap")) === null, "no keyboard picture in the speed test");
  check((await page.textContent(".typing h1")).includes("Speed test: no keyboard picture."), "speed test heading");
  check((await page.textContent("#live-wpm")).trim() === "–", "live speed shows – at the start");
  const gateText = await page.$eval("#text", (el) => el.dataset.text);
  await shot(page, "06_gate_start");
  await typeText(page, gateText.slice(0, 40), { delay: 45 });
  await sleep(1200);
  await shot(page, "06b_gate_pace");
  await typeText(page, gateText.slice(40), { delay: 20, errorsAt: Array.from({ length: 40 }, (_, k) => 1 + k * 4) });
  await waitResult(page);
  await shot(page, "07_gate_fail_accuracy");
  check(/Missed it by \d+%/.test(await page.textContent(".result-card h1")), "failed speed test says exactly what was missed");
  check((await page.$$(".goal-line.missed")).length >= 1, "goal line shows ✗ in danger colour");
  await page.keyboard.press("Enter"); // try again
  await doTypingStep(page, { delay: 45 });
  await shot(page, "08_gate_pass");
  check((await page.textContent(".result-card h1")).includes("passed"), "speed test passes at speed with high accuracy");
  check((await page.textContent("#back")).includes("Back to lesson 1"), "result button says 'Back to lesson 1'");
  await page.keyboard.press("Enter"); // -> challenge (Shark is the default)
  check((await screenName(page)) === "game", "pass leads to the challenge");
  check(await page.evaluate(() => document.body.classList.contains("game")), "game mode: navy page");
  await shot(page, "09_shark_ready");
  await playRound(page, { delay: 40, shotName: "10_shark_playing" });
  await shot(page, "10b_shark_escape_anim");
  await waitResult(page);
  await shot(page, "11_shark_escaped");
  check((await page.textContent(".result-card h1")).includes("You escaped"), "fast typing escapes the shark");
  check((await page.textContent(".unlocked")).includes("+1 lesson unlocked"), "escape shows +1 lesson unlocked with key caps");
  check(!!(await page.$("#extra")), "escape result offers the endless run");

  // ---- Endless swim ----
  await page.click("#extra");
  check((await page.textContent(".gb-lesson")).includes("Endless swim"), "Endless swim opens");
  await page.keyboard.press("Space"); await sleep(2300);
  for (let n = 0; n < 6; n++) await typeText(page, await page.$eval("#prompt", (el) => el.dataset.prompt), { delay: 35 });
  await shot(page, "12_endless_swim");
  await page.waitForFunction(() => document.querySelector("#app").dataset.screen === "result", null, { timeout: 40000 });
  await sleep(800);
  await shot(page, "13_endless_result");
  check(/best|Caught/i.test(await page.textContent(".result-card h1")), "endless run ends with a score");
  await page.keyboard.press("Escape");
  check(!!(await page.$(".endless-row .best")), "lesson screen shows the endless best");
  check(await page.$eval(".endless-row", (e) => getComputedStyle(e).borderStyle === "solid"), "Endless mode panel is solid once open");
  await shot(page, "14_lesson1_done");
  await click(page, '.note.good [data-go="lesson"]');
  check((await page.textContent(".lesson h1")).includes("D and K"), "escaping opened lesson 2");

  // ---- Lesson 2: get caught (Shark), then check practice is needed ----
  await page.keyboard.press("Enter"); await passIntro(page, INTRO2); await doTypingStep(page, { delay: 20 });
  await page.keyboard.press("Enter"); await doTypingStep(page, { delay: 20 });
  await page.keyboard.press("Enter"); await doTypingStep(page, { delay: 35 });
  await page.keyboard.press("Enter");
  await playRound(page, { idle: true, shotName: "15_shark_chomp" });
  check(await page.$eval("#prompt-card", (e) => getComputedStyle(e).visibility === "hidden" || getComputedStyle(e).display === "none"), "prompt hidden when the round ends");
  await waitResult(page);
  await shot(page, "16_shark_chomped_result");
  check((await page.textContent(".result-card h1")).includes("CHOMPED"), "idle player: CHOMPED card");
  check(/Distance/.test(await page.textContent(".result-stats")), "caught card shows the distance reached");
  check((await page.textContent(".result-body")).includes("Do one Practise round, then rematch."), "caught copy");
  await page.keyboard.press("Escape");
  check(await page.$eval('[data-step="shark"]', (b) => b.disabled), "after being caught the challenge is locked until practice");
  await click(page, '[data-go="home"]');
  check((await page.$$(".card.is-locked")).length === 31, "lesson 3 still locked after being caught");
  await shot(page, "17_home_returning");
  check(!(await page.$eval("details.how", (d) => d.open)), "How it works is collapsed after the first visit");
  await click(page, '[data-go="progress"]');
  await shot(page, "18_progress");
  check(!/times eaten/.test(await page.textContent(".tiles")), "'times eaten' is not a headline stat on My progress");
  check((await page.$$(".trophy")).length === 1, "trophy wall shows lesson 1's trophy");
  await click(page, '[data-go="teacher-view"]');
  await shot(page, "19_show_my_teacher");
  check((await page.$$(".tiles-big .tile")).length === 8, "Show my teacher: 4+4 tiles, escapes and caught separate");
  check((await page.$$(".dot.is-current")).length === 1, "current lesson dot is ringed");

  // ---- Modes: Scuba and Space (playing, escape, caught, endless) ----
  await page.goto(URL + "?unlock=all");
  for (const [m, key] of [["scuba", "2"], ["space", "3"]]) {
    await click(page, '[data-i="8"][data-go="lesson"]');
    await page.keyboard.press(key);
    check(await page.$eval(`.mode-tile[data-mode="${m}"]`, (b) => b.getAttribute("aria-checked") === "true"), `key ${key} picks ${m}`);
    await click(page, '[data-step="shark"]');
    check(await page.$eval("#stage", (s, m) => s.classList.contains("mode-" + m), m), `${m} stage shown`);
    await shot(page, `20_${m}_ready`);
    await playRound(page, { delay: 45, shotName: `21_${m}_playing`, shotAfter: 4 });
    const plates = await page.$$eval(".plate", (ps) => ps.map((p) => parseFloat(getComputedStyle(p).fontSize)));
    check(plates.every((s) => s >= 28), `${m}: label plates are at least 28px (${plates.join(",")})`);
    await shot(page, `22_${m}_escape_anim`);
    await waitResult(page);
    await shot(page, `23_${m}_escaped`);
    check((await page.$$(".result-card .band svg")).length === 1, `${m}: result card has the mode illustration band`);
    await page.keyboard.press("Escape");
    await click(page, '[data-step="shark"]');
    await playRound(page, { idle: true, shotName: `24_${m}_caught` });
    await waitResult(page);
    await shot(page, `25_${m}_caught_result`);
    await page.keyboard.press("Escape");
    await click(page, '[data-act="endless"]');
    await page.keyboard.press("Space"); await sleep(2300);
    for (let n = 0; n < 4; n++) await typeText(page, await page.$eval("#prompt", (el) => el.dataset.prompt), { delay: 50 });
    await shot(page, `26_${m}_endless`);
    const best = +(await page.textContent("#live-best")), score = +(await page.textContent("#live-m"));
    check(best >= score && score > 0, `${m} endless: Best tile updates live (best ${best}, score ${score})`);
    await page.keyboard.press("Escape");
    await click(page, '[data-go="home"]');
  }
  // ---- Text on objects (default) or card; lockout; mashing ----
  await click(page, '[data-i="0"][data-go="lesson"]');
  await click(page, '.mode-tile[data-mode="space"]');
  check(await page.$eval('.text-on-btn[data-text-on="objects"]', (b) => b.classList.contains("is-on")), "text on objects is the default");
  await click(page, '[data-step="shark"]');
  check(await page.$eval("#prompt-card", (e) => getComputedStyle(e).display === "none"), "objects: the big prompt card is hidden");
  await page.keyboard.press("Space"); await sleep(2300);
  await typeText(page, await page.$eval("#prompt", (el) => el.dataset.prompt), { delay: 60 });
  check(await page.$eval(".carrier.is-next .next-tag", (e) => getComputedStyle(e).display !== "none"), "objects: 'next' tag on the next object");
  const xa = await page.$eval(".carrier.is-active", (e) => e.style.transform);
  await page.keyboard.type((await page.$eval("#prompt", (el) => el.dataset.prompt))[0]);
  await sleep(300);
  check(xa === (await page.$eval(".carrier.is-active", (e) => e.style.transform)), "the active object stays still while it is typed");
  await page.keyboard.type("q");
  await sleep(60);
  check(await page.$eval("#stage", (e) => e.classList.contains("locked")) && (await page.$eval(".stage-tags .jam-tag", (e) => getComputedStyle(e).display !== "none")), "wrong key: lockout shows (Jammed! tag and striped plate)");
  await shot(page, "27a_space_lockout_objects");
  await page.keyboard.press("Tab");
  check(await page.$eval("#prompt-card", (e) => getComputedStyle(e).display !== "none") && (await page.$eval(".carrier .plate", (e) => getComputedStyle(e).display === "none")), "Tab: text moves to the card, object labels hide");
  await page.keyboard.type("q"); await sleep(60);
  check(await page.$eval("#prompt-card", (e) => e.classList.contains("locked")), "card mode: lockout shows on the card");
  await shot(page, "27b_space_lockout_card");
  // Mash keys: caught fast.
  const t0 = Date.now();
  while ((await screenName(page)) === "game" && !(await page.$(".scene.eaten")) && Date.now() - t0 < 20000) { await page.keyboard.type("fj"[Math.floor(Math.random() * 2)]); await sleep(70); }
  check(!!(await page.$(".scene.eaten")) && Date.now() - t0 < 12000, `mashing f and j gets caught (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  await shot(page, "27c_space_mashed_caught");
  await waitResult(page);
  check((await page.textContent(".result-card h1")).includes("Shields down"), "masher: caught result, no pass");
  await page.keyboard.press("Escape");
  await click(page, '[data-step="shark"]');
  check(await page.$eval("#prompt-card", (e) => getComputedStyle(e).display !== "none"), "text-on setting is remembered (card)");
  await page.keyboard.press("Space"); await sleep(2300);
  for (let n = 0; n < 3; n++) await typeText(page, await page.$eval("#prompt", (el) => el.dataset.prompt), { delay: 60 });
  await shot(page, "27d_space_card_mode");
  await page.keyboard.press("Tab"); // back to objects
  await page.keyboard.press("Escape");
  await click(page, '[data-go="home"]');

  // mode choice remembered
  await click(page, '[data-i="8"][data-go="lesson"]');
  check(await page.$eval('.mode-tile[data-mode="space"]', (b) => b.classList.contains("is-on")), "last mode choice is remembered");
  await page.keyboard.press("ArrowRight");
  check(await page.$eval('.mode-tile[data-mode="shark"]', (b) => b.classList.contains("is-on")), "→ cycles the mode");
  // sound toggle (off by default, remembered)
  await click(page, '[data-step="shark"]');
  check((await page.textContent('[data-act="sound"]')).includes("Sound off"), "sound is off by default");
  await click(page, '[data-act="sound"]');
  await page.keyboard.press("Escape");
  await click(page, '[data-step="shark"]');
  check((await page.textContent('[data-act="sound"]')).includes("Sound on"), "sound setting is remembered");
  await click(page, '[data-act="sound"]');
  await page.keyboard.press("Escape");

  // ---- Shift, symbols, code ----
  await click(page, '[data-go="home"]');
  await click(page, '[data-i="15"][data-go="lesson"]');
  await page.keyboard.press("Enter");
  await typeText(page, (await page.$eval("#text", (el) => el.dataset.text)).slice(0, 10), { delay: 30 });
  await shot(page, "27_learn_shift");
  await page.keyboard.press("Escape");
  await click(page, '[data-go="home"]');
  await click(page, '[data-i="23"][data-go="lesson"]');
  await shot(page, "28_lesson_symbols1");
  await click(page, '[data-step="learn"]');
  await typeText(page, (await page.$eval("#text", (el) => el.dataset.text)).slice(0, 6), { delay: 30 });
  await shot(page, "29_learn_symbols1");
  check((await page.textContent("#hint")).startsWith("Next:"), "symbols Learn shows the finger hint");
  await page.keyboard.press("Escape");
  await click(page, '[data-go="home"]');
  await click(page, '[data-i="28"][data-go="lesson"]');
  await click(page, '[data-step="practice"]');
  const enterText = await page.$eval("#text", (el) => el.dataset.text);
  check(enterText.includes("\n"), "Enter lesson practice has new lines");
  await doTypingStep(page, { delay: 25, shotAt: 0.5, shotName: "30_practise_enter", wrongKey: false });
  check((await page.textContent(".result-card h1")).includes("Practice done"), "Enter types new lines");
  await page.keyboard.press("Escape");
  await click(page, '[data-go="home"]');
  await click(page, '[data-i="30"][data-go="lesson"]');
  await shot(page, "31_lesson_code2");
  await click(page, '[data-step="gate"]');
  const codeText = await page.$eval("#text", (el) => el.dataset.text);
  check(/\n {4}\S/.test(codeText) || /:\n/.test(codeText) || codeText.includes("print("), "code speed test is real code");
  await doTypingStep(page, { delay: 30, shotAt: 0.45, shotName: "32_gate_code", wrongKey: false });
  check((await page.textContent(".result-card h1")).includes("passed"), "code speed test passes with auto-indent (indent not typed)");
  await page.keyboard.press("Enter");
  await playRound(page, { delay: 40, shotName: "33_code_challenge", shotAfter: 3 });
  await waitResult(page);
  check((await page.textContent(".result-card h1")).includes("escaped"), "code challenge can be won");
  check(!/python/i.test(await page.textContent("body")), "the language is never named");

  // ---- Great White ----
  await page.goto(URL);
  await click(page, '[data-i="32"][data-go="lesson"]');
  await shot(page, "34_great_white_lesson");
  await click(page, '[data-step="gate"]');
  const gwText = await page.$eval("#text", (el) => el.dataset.text);
  check(/[A-Z]/.test(gwText) && /\./.test(gwText), "Great White uses real sentences");
  await typeText(page, gwText, { delay: 22 });
  await waitResult(page);
  check((await page.textContent(".result-card h1")).includes("Great White"), "fast sentences earn the Great White badge");
  await page.keyboard.press("Enter");
  await shot(page, "35_home_unlock_all");
  await click(page, '[data-go="teacher-view"]');
  check((await page.$$(".flag")).length === 1, "unlock=all keeps its loud flag on Show my teacher");

  // Multiplier: discreet mark only
  await page.goto(URL + "?unlock=off");
  await click(page, '[data-act="teacher-settings"]');
  await page.$eval("#mult", (el) => { el.value = "0.8"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await shot(page, "36_teacher_settings_0.8");
  await page.keyboard.press("Escape");
  await click(page, '[data-go="teacher-view"]');
  check((await page.$$(".flag")).length === 0, "multiplier 0.8: no loud flag on Show my teacher");
  check((await page.$$(".when .mk")).length === 1, "multiplier 0.8: discreet mark after the time");
  check(!/0\.8|×/.test(await page.textContent("#app")), "multiplier value not printed on Show my teacher");
  await shot(page, "37_show_my_teacher_discreet");
  await click(page, '[data-go="home"]');
  check(!/0\.8|×/.test(await page.textContent("#app")), "multiplier value not printed on home");
  await click(page, '[data-act="teacher-settings"]');
  await page.$eval("#mult", (el) => { el.value = "1"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.keyboard.press("Escape");
  await click(page, '[data-go="progress"]');
  await shot(page, "38_progress_full");

  // ---- Short Chromebook window (browser bars) ----
  await page.setViewportSize({ width: 1366, height: 650 });
  await page.goto(URL + "?unlock=all");
  check((await overflowY(page)) <= 0, `home fits 1366x650 incl. the Great White card (overflow ${await overflowY(page)}px)`);
  await shot(page, "40_home_650h");
  await click(page, '[data-i="22"][data-go="lesson"]');
  check((await overflowY(page)) <= 0, `lesson page fits 1366x650 (overflow ${await overflowY(page)}px)`);
  await shot(page, "41_lesson23_650h");
  await page.keyboard.press("Enter");
  check((await overflowY(page)) <= 0, `Learn fits 1366x650 (overflow ${await overflowY(page)}px)`);
  await shot(page, "42_learn_numbers_650h");
  await page.keyboard.press("Escape");
  await click(page, '[data-step="gate"]');
  await shot(page, "43_gate_650h");
  await page.keyboard.press("Escape");
  for (const m of ["shark", "scuba", "space"]) {
    await click(page, `.mode-tile[data-mode="${m}"]`);
    await click(page, '[data-step="shark"]');
    await page.keyboard.press("Space"); await sleep(2400);
    await typeText(page, await page.$eval("#prompt", (el) => el.dataset.prompt), { delay: 40 });
    await shot(page, `44_${m}_650h`);
    check((await overflowY(page)) <= 0, `${m} screen fits 1366x650 (overflow ${await overflowY(page)}px)`);
    await page.keyboard.press("Escape");
  }
  await page.goto(URL + "?unlock=off");

  // ---- Storage that throws ----
  const p2 = await newPage({}, () => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("SecurityError: blocked"); } });
  });
  await p2.goto(URL);
  check((await p2.textContent("body")).includes("can't save your progress"), "blocked storage: app runs and says progress won't be saved");
  await p2.keyboard.press("Enter"); await p2.keyboard.press("Enter");
  await passIntro(p2, INTRO1);
  await doTypingStep(p2, { delay: 15 });
  check((await screenName(p2)) === "result", "blocked storage: a lesson step still works");
  await shot(p2, "45_storage_blocked");

  // ---- Intros: saved progress, replay, lessons 3 to 5 ----
  const withData = (data) => `if (!localStorage.getItem("sharkTyping.v1")) localStorage.setItem("sharkTyping.v1", ${JSON.stringify(JSON.stringify(data))});`;
  const openLesson = async (p, i) => { if (await p.$("#leave")) await p.keyboard.press("Escape"); if ((await screenName(p)) !== "home") await click(p, '[data-go="home"]'); await click(p, `[data-i="${i}"][data-go="lesson"]`); };
  const doneRec = { learned: true, practised: true, gatePassed: true, done: true, bestGate: { wpm: 30, accuracy: 98 }, bestShark: { wpm: 31, target: 20 } };
  const p4 = await newPage({ viewport: { width: 1366, height: 650 } }, withData({ lessons: { fj: doneRec, dk: doneRec }, settings: { seenHow: true } }));
  await p4.goto(URL);
  check((await p4.$$(".card.is-done")).length === 2, "progress saved before the intros still loads");
  await openLesson(p4, 2);
  await click(p4, '[data-step="learn"]');
  check((await screenName(p4)) === "typing", "saved progress: straight to the drill, no intro forced");
  await openLesson(p4, 2);
  check((await p4.textContent(".hands-link")) === "Hands and home row", "lesson 3 has the 'Hands and home row' link");
  await click(p4, ".hands-link");
  check((await p4.textContent(".kicker")).includes("1 of 9"), "replay shows the intros up to this lesson (9 screens)");
  await p4.keyboard.press("ArrowRight");
  check((await p4.textContent("h1")).includes("right index"), "replay: → goes on");
  await p4.keyboard.press("ArrowLeft");
  for (const ch of "fjfj f jfjdkdfjksl") await typeText(p4, ch, { delay: 10 });
  check(await p4.isVisible("#start"), "replay: the whole set can be typed through");
  await p4.keyboard.press("Escape");
  check((await screenName(p4)) === "lesson", "Esc leaves the intro");
  await openLesson(p4, 0);
  check((await p4.textContent(".hands-link")) === "Where do my hands go?", "lesson 1's link is 'Where do my hands go?'");
  await click(p4, ".hands-link");
  check((await p4.textContent(".kicker")).includes("1 of 5"), "lesson 1 replay shows only lesson 1's screens");
  const p5 = await newPage({ viewport: { width: 1366, height: 650 } }, withData({ lessons: {}, settings: { unlockAll: true, handIntros: [] } }));
  await p5.goto(URL);
  for (const [i, scr] of [[2, [["ring fingers", "sl"]]], [3, [["little fingers", "a;"], ["whole home row", "asdfjkl;"]]], [4, [["G and H are between", "gh"]]]]) {
    await openLesson(p5, i);
    await click(p5, '[data-step="learn"]');
    await passIntro(p5, scr);
  }
  await openLesson(p5, 4);
  await click(p5, '[data-step="learn"]');
  check((await screenName(p5)) === "typing", "an intro is shown only once");

  // ---- Hands: every lesson, every key, three screen sizes ----
  for (const viewport of [{ width: 1366, height: 650 }, { width: 1366, height: 768 }, { width: 1920, height: 1000 }]) {
    const size = `${viewport.width}x${viewport.height}`;
    const ph = await newPage({ viewport, reducedMotion: "reduce" }, withData({ lessons: { fj: { learned: true } }, settings: { unlockAll: true } }));
    await ph.goto(URL);
    const seen = new Set(), wrong = new Set();
    let over = 0, lastI = await ph.evaluate(() => TypingCore.LESSONS.length - 2);
    for (let i = 0; i <= lastI; i++) {
      await openLesson(ph, i);
      over = Math.max(over, await overflowY(ph));
      const missing = () => ph.evaluate(([i, seen]) => TypingCore.LESSONS[i].keys.filter((k) => k !== "Shift" && !seen.includes(k)), [i, [...seen]]);
      for (let tries = 0; tries < 4; tries++) {
        if (tries && !(await missing()).length) break;
        await openLesson(ph, i);
        await click(ph, '[data-step="learn"]');
        over = Math.max(over, await overflowY(ph));
        const text = await ph.$eval("#text", (e) => e.dataset.text);
        for (let n = 0; n < text.length - 1; n++) {
          if (text[n] === " " && /\n *$/.test(text.slice(0, n)) && n) continue; // auto-indent
          if (!seen.has(text[n])) { const r = await readHands(ph); if (r.ch !== text[n]) wrong.add(`expected ${text[n]}, read ${r.ch}`); r.bad.forEach((b) => wrong.add(`${r.ch}: ${b}`)); seen.add(text[n]); }
          if (text[n] === "\n") await ph.keyboard.press("Enter"); else await ph.keyboard.type(text[n]);
        }
      }
      for (const k of await missing()) wrong.add(`lesson ${i + 1}: ${k} never came up`);
    }
    check(wrong.size === 0 && seen.size > 55, `${size}: right finger, fingertip on the key, right Shift hand (${seen.size} characters) ${[...wrong].join(" | ")}`);
    check(over <= 0, `${size}: every lesson page and Learn screen fits (overflow ${over}px)`);
    const geo = await ph.evaluate(() => {
      const r = (k) => document.querySelector(`.key[data-k="${CSS.escape(k)}"]`).getBoundingClientRect();
      const rows = [...document.querySelectorAll(".kb-row")].map((e) => [e.firstElementChild.getBoundingClientRect().left, e.lastElementChild.getBoundingClientRect().right]);
      return { l: r(" ").left - r("c").left, r: r(" ").right - r("m").right, rows: rows.map(([a, b]) => Math.max(Math.abs(a - rows[0][0]), Math.abs(b - rows[0][1]))) };
    });
    check(Math.abs(geo.l) <= 2 && Math.abs(geo.r) <= 2, `${size}: space bar runs from C to M (${geo.l.toFixed(1)}, ${geo.r.toFixed(1)} px)`);
    check(geo.rows.length === 5 && geo.rows.every((d) => d <= 2), `${size}: all five rows share the same edges`);
  }

  // ---- Wrapped lines start flush left; the space stays at the end of the line above ----
  for (const viewport of [{ width: 1366, height: 650 }, { width: 1366, height: 768 }, { width: 1920, height: 1000 }]) {
    const pw = await newPage({ viewport, reducedMotion: "reduce" }, withData({ lessons: { fj: { learned: true } }, settings: { unlockAll: true } }));
    await pw.goto(URL);
    let wraps = 0, gaps = 0, indents = 0, marker = null;
    for (const [i, step] of [[0, "learn"], [7, "learn"], [7, "practice"], [14, "gate"], [25, "learn"], [28, "practice"], [31, "gate"], [32, "gate"]]) {
      await openLesson(pw, i);
      await click(pw, `[data-step="${step}"]`);
      const r = await pw.evaluate(() => {
        const cs = [...document.querySelectorAll(".c")], out = { wraps: 0, gaps: 0, indents: 0, at: -1 };
        const left = cs[0].getBoundingClientRect().left;
        cs.forEach((c, n) => {
          if (!n) return;
          const a = cs[n - 1].getBoundingClientRect(), b = c.getBoundingClientRect();
          if (b.left > a.left) return; // same line
          if (cs[n - 1].classList.contains("nl")) { if (c.classList.contains("ind")) out.indents++; return; }
          out.wraps++;
          if (c.classList.contains("sp") || Math.abs(b.left - left) > 2 || !cs[n - 1].classList.contains("sp")) out.gaps++;
          else if (out.at < 0) out.at = n - 1;
        });
        return out;
      });
      wraps += r.wraps; gaps += r.gaps; indents += r.indents;
      if (marker === null && r.at > 0 && step === "learn") {
        const text = await pw.$eval("#text", (e) => e.dataset.text);
        await typeText(pw, text.slice(0, r.at), { delay: 0 });
        marker = await pw.evaluate(() => {
          const c = document.querySelector(".c.cur"), b = c.getBoundingClientRect(), box = document.querySelector(".text-clip").getBoundingClientRect();
          return c.classList.contains("sp") && parseFloat(getComputedStyle(c, "::after").width) > 5 && b.right <= box.right + 1 && b.top >= box.top;
        });
        await shot(pw, `51_wrapped_line_${viewport.width}x${viewport.height}`);
      }
    }
    check(wraps > 0 && gaps === 0, `${viewport.width}x${viewport.height}: wrapped lines start flush left (${wraps} wraps, ${gaps} with a gap)`);
    check(marker === true, `${viewport.width}x${viewport.height}: the space at the end of a wrapped line shows its marker`);
    check(indents > 0, `${viewport.width}x${viewport.height}: code lines keep their indents`);
  }

  // ---- Hands keep up with fast typing, with the animation on; the next space is visible ----
  const pf = await newPage({}, withData({ lessons: { fj: { learned: true } }, settings: { unlockAll: true } }));
  await pf.goto(URL);
  await openLesson(pf, 13);
  await click(pf, '[data-step="practice"]');
  const ft = await pf.$eval("#text", (e) => e.dataset.text);
  let late = 0, spaceSeen = false;
  for (let n = 0; n < 40; n++) {
    const ok = await pf.evaluate(() => { const c = document.querySelector(".c.cur").textContent, on = [...document.querySelectorAll(".h-active.is-on")].map((g) => g.dataset.f).join(); return on === (c === " " ? "rt" : TypingCore.fingerFor(c)); });
    if (!ok) late++;
    if (ft[n] === " ") spaceSeen = await pf.$eval(".c.cur", (e) => { const a = getComputedStyle(e, "::after"); return parseFloat(a.borderBottomWidth) >= 2 && parseFloat(a.width) > 5; });
    await pf.keyboard.type(ft[n]);
  }
  check(late === 0, "hands always show the current key during very fast typing");
  check(spaceSeen, "a space to type next shows a low bracket, not an empty gap");
  check(await pf.$eval(".kb-wrap", (e) => e.querySelector(".hands") && e.getAttribute("aria-hidden") === "true"), "Practise: the hands are in the fading picture and aria-hidden");

  // ---- Reduced motion ----
  const p3 = await newPage({ reducedMotion: "reduce" });
  await p3.goto(URL + "?unlock=all");
  for (const m of ["shark", "space"]) {
    await click(p3, '[data-i="4"][data-go="lesson"]');
    await click(p3, `.mode-tile[data-mode="${m}"]`);
    await click(p3, '[data-step="shark"]');
    await p3.keyboard.press("Space"); await sleep(2300);
    check(await p3.$(".scene.still"), `reduced motion: ${m} scene is still`);
    const x0 = await p3.$eval("#threat, .carrier.is-active", (e) => e.getAttribute("transform") || e.style.transform);
    await sleep(600);
    const x1 = await p3.$eval("#threat, .carrier.is-active", (e) => e.getAttribute("transform") || e.style.transform);
    check(x0 !== x1, `reduced motion: the ${m} threat still moves`);
    await shot(p3, `46_${m}_reduced_motion`);
    await p3.keyboard.press("Escape");
    await click(p3, '[data-go="home"]');
  }

  check(errors.length === 0, "no console errors or network requests" + (errors.length ? ": " + errors.join(" | ") : ""));
  await browser.close();
  console.log(problems.length ? `\n${problems.length} problem(s)` : "\nall e2e checks passed");
  process.exitCode = problems.length ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
