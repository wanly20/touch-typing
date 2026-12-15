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

async function typeText(page, text, { delay = 60, errorsAt = [] } = {}) {
  for (let n = 0; n < text.length; n++) {
    if (errorsAt.includes(n)) await page.keyboard.type(text[n] === "q" ? "w" : "q");
    await page.keyboard.type(text[n]);
    await sleep(delay);
  }
}
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name + ".png") });
const screenName = (page) => page.$eval("#app", (a) => a.dataset.screen);

async function doTypingStep(page, { delay = 50, errorsAt = [], shotAt = null, shotName = null, showError = true } = {}) {
  const text = await page.$eval("#text", (el) => el.dataset.text);
  if (shotAt) {
    const cut = Math.floor(text.length * shotAt);
    await typeText(page, text.slice(0, cut), { delay, errorsAt });
    if (showError) await page.keyboard.type("q" === text[cut] ? "w" : "q"); // show an error on screen
    else { await sleep(500); const op = await page.$eval(".kb-wrap", (k) => getComputedStyle(k).opacity); check(+op < 0.5, `keyboard picture fades during practice (opacity ${op})`); }
    await shot(page, shotName);
    await typeText(page, text.slice(cut), { delay });
  } else await typeText(page, text, { delay, errorsAt });
  await page.waitForFunction(() => document.querySelector("#app").dataset.screen === "result");
  await sleep(800); // result screen ignores keys for 0.7 s
}

async function sharkRound(page, { delay = 45, idle = false, shotName = null } = {}) {
  await page.keyboard.press("Space");
  await sleep(2300);
  if (idle) {
    // Do nothing: the shark should get us.
    await page.waitForFunction(() => document.querySelector(".scene.eaten"), null, { timeout: 30000 });
    await sleep(350);
    if (shotName) await shot(page, shotName);
  } else {
    let n = 0;
    while ((await screenName(page)) === "shark") {
      const prompt = await page.$eval("#prompt", (el) => el.dataset.prompt).catch(() => null);
      if (!prompt || (await page.$(".scene.won, .scene.eaten, .scene.close-call"))) break;
      await typeText(page, prompt, { delay });
      n++;
      if (n === 5 && shotName) await shot(page, shotName);
    }
  }
  await page.waitForFunction(() => document.querySelector("#app").dataset.screen === "result", null, { timeout: 30000 });
  await sleep(800);
}

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true });
  const errors = [];
  const newPage = async (ctxOpts = {}, init = null) => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, ...ctxOpts });
    if (init) await ctx.addInitScript(init);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("request", (r) => { if (!r.url().startsWith("file:") && !r.url().startsWith("data:")) errors.push("network request: " + r.url()); });
    return page;
  };

  // ---- Lesson 1 all the way through ----
  const page = await newPage();
  await page.goto(URL);
  await shot(page, "01_home");
  check((await page.$$(".card.is-locked")).length === 23, "23 of 24 lessons locked at the start (incl. Great White)");
  check(await page.$eval(".card.is-locked", (b) => b.disabled), "locked lesson cards are disabled");
  await page.keyboard.press("Enter");
  check((await screenName(page)) === "lesson", "Enter opens lesson 1");
  await shot(page, "02_lesson1");
  check(await page.$eval('[data-step="shark"]', (b) => b.disabled), "shark step locked before the speed test");
  await page.keyboard.press("Enter");
  check((await screenName(page)) === "typing", "Enter starts Learn");
  await doTypingStep(page, { shotAt: 0.4, shotName: "03_learn" });
  await shot(page, "04_learn_result");
  await page.keyboard.press("Enter");
  await doTypingStep(page, { shotAt: 0.55, shotName: "05_practice_fading", showError: false });
  await page.keyboard.press("Enter"); // -> speed test
  check((await page.$(".kb-wrap")) === null, "no keyboard picture in the speed test");
  // too slow: 1 char per 900ms would take too long; instead fail on accuracy
  const gateText = await page.$eval("#text", (el) => el.dataset.text);
  await shot(page, "06_gate_start");
  await typeText(page, gateText, { delay: 20, errorsAt: [3, 9, 15, 22, 30, 41, 50, 61] });
  await page.waitForFunction(() => document.querySelector("#app").dataset.screen === "result");
  await sleep(800);
  await shot(page, "07_gate_fail_accuracy");
  check((await page.textContent(".result-card h1")).includes("Not yet"), "speed test fails at low accuracy");
  await page.keyboard.press("Enter"); // try again
  await doTypingStep(page, { delay: 45 });
  await shot(page, "08_gate_pass");
  check((await page.textContent(".result-card h1")).includes("passed"), "speed test passes at speed with high accuracy");
  await page.keyboard.press("Enter"); // -> shark
  check((await screenName(page)) === "shark", "pass leads to the shark");
  await shot(page, "09_shark_ready");
  await sharkRound(page, { delay: 40, shotName: "10_shark_playing" });
  await shot(page, "11_shark_escaped");
  check((await page.textContent(".result-card h1")).includes("escaped"), "fast typing escapes the shark");
  await shot(page, "v2_escaped_keep_swimming_offer");
  check(!!(await page.$("#extra")), "escape result offers Keep swimming");

  // ---- v2: Keep swimming (endless) ----
  await page.click("#extra");
  check((await page.textContent(".shark-mode h1")).includes("Keep swimming"), "Keep swimming opens");
  await shot(page, "v2_keep_swimming_ready");
  await page.keyboard.press("Space"); await sleep(2300);
  for (let n = 0; n < 6; n++) await typeText(page, await page.$eval("#prompt", (el) => el.dataset.prompt), { delay: 35 });
  await shot(page, "v2_keep_swimming_playing");
  await page.waitForFunction(() => document.querySelector("#app").dataset.screen === "result", null, { timeout: 40000 });
  await sleep(800);
  await shot(page, "v2_keep_swimming_result");
  check(/m!?$|best/i.test(await page.textContent(".result-card h1")), "Keep swimming ends with metres swum");
  await page.keyboard.press("Escape");
  check(!!(await page.$(".endless-row .best")), "lesson screen shows the Keep swimming best");
  await shot(page, "v2_lesson1_with_keep_swimming");
  await page.click('.note.good [data-go="lesson"]');
  check((await page.textContent(".lesson h1")).includes("D and K"), "escaping opened lesson 2");

  // ---- Lesson 2: get eaten ----
  await page.keyboard.press("Enter"); await doTypingStep(page, { delay: 20 });
  await page.keyboard.press("Enter"); await doTypingStep(page, { delay: 20 });
  await page.keyboard.press("Enter"); await doTypingStep(page, { delay: 35 });
  await page.keyboard.press("Enter");
  await sharkRound(page, { idle: true, shotName: "12_shark_chomp" });
  await shot(page, "13_shark_eaten_result");
  check((await page.textContent(".result-card h1")).includes("Chomp"), "idle player gets eaten");
  await page.keyboard.press("Escape");
  check(await page.$eval('[data-step="shark"]', (b) => b.disabled), "after being eaten the shark is locked until practice");
  await shot(page, "14_lesson2_after_eaten");
  await page.evaluate(() => document.querySelector('[data-go="home"]').click());
  check((await page.$$(".card.is-locked")).length === 22, "lesson 3 still locked after being eaten");
  await page.evaluate(() => document.querySelector('[data-go="progress"]').click());
  await shot(page, "15_progress");
  await page.evaluate(() => document.querySelector('[data-go="teacher-view"]').click());
  await shot(page, "16_show_my_teacher");

  // ---- Teacher URLs ----
  await page.goto(URL + "?teacher=1");
  await page.evaluate(() => document.querySelector('[data-act="teacher-settings"]').click());
  await sleep(200);
  await shot(page, "17_teacher_settings");
  await page.keyboard.press("Escape");
  await page.goto(URL + "?unlock=all");
  check((await page.$$(".card.is-locked")).length === 0, "?unlock=all opens every lesson");
  await shot(page, "18_home_unlock_all");
  await page.evaluate(() => document.querySelector('[data-i="15"][data-go="lesson"]').click());
  await shot(page, "19_lesson16_shift");
  await page.keyboard.press("Enter");
  await typeText(page, (await page.$eval("#text", (el) => el.dataset.text)).slice(0, 10), { delay: 30 });
  await shot(page, "20_learn_shift");

  // ---- v2: Great White ----
  await page.goto(URL);
  await page.evaluate(() => document.querySelector('[data-i="23"][data-go="lesson"]').click());
  await shot(page, "v2_great_white_lesson");
  await page.evaluate(() => document.querySelector('[data-step="gate"]').click());
  const gwText = await page.$eval("#text", (el) => el.dataset.text);
  check(/[A-Z]/.test(gwText) && /\./.test(gwText), "Great White uses real sentences with capitals and full stops");
  await typeText(page, gwText.slice(0, 40), { delay: 25 });
  await shot(page, "v2_great_white_gate");
  await typeText(page, gwText.slice(40), { delay: 25 });
  await page.waitForFunction(() => document.querySelector("#app").dataset.screen === "result");
  await sleep(800);
  await shot(page, "v2_great_white_badge");
  check((await page.textContent(".result-card h1")).includes("Great White"), "fast sentences earn the Great White badge");
  await page.keyboard.press("Enter");
  await shot(page, "v2_home_unlock_all");
  await page.evaluate(() => document.querySelector('[data-go="progress"]').click());
  await shot(page, "v2_progress");
  await page.evaluate(() => document.querySelector('[data-go="teacher-view"]').click());
  check((await page.$$(".flag")).length === 1, "unlock=all keeps its loud flag on Show my teacher");

  // Multiplier: discreet mark only
  await page.goto(URL + "?unlock=off");
  check((await page.$$(".card.is-locked")).length === 21, "?unlock=off locks them again (progress kept; the Great White badge earned in preview stays)");
  await page.evaluate(() => document.querySelector('[data-act="teacher-settings"]').click());
  await page.$eval("#mult", (el) => { el.value = "0.8"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await shot(page, "v2_teacher_settings_0.8");
  await page.keyboard.press("Escape");
  await page.evaluate(() => document.querySelector('[data-go="teacher-view"]').click());
  check((await page.$$(".flag")).length === 0, "multiplier 0.8: no loud flag on Show my teacher");
  check((await page.$$(".when .mk")).length === 1, "multiplier 0.8: discreet mark after the time");
  check(!/0\.8|×/.test(await page.textContent("#app")), "multiplier value not printed on Show my teacher");
  await shot(page, "v2_show_my_teacher_discreet");
  await page.evaluate(() => document.querySelector('[data-go="home"]').click());
  check(!/0\.8|×/.test(await page.textContent("#app")), "multiplier value not printed on home");
  await page.evaluate(() => document.querySelector('[data-act="teacher-settings"]').click());
  await page.$eval("#mult", (el) => { el.value = "1"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.keyboard.press("Escape");

  // ---- Short Chromebook window (browser bars) ----
  await page.setViewportSize({ width: 1366, height: 650 });
  await page.goto(URL + "?unlock=all");
  await page.evaluate(() => document.querySelector('[data-i="22"][data-go="lesson"]').click());
  await shot(page, "21_lesson23_650h");
  await page.keyboard.press("Enter");
  await shot(page, "22_learn_numbers_650h");
  await page.keyboard.press("Escape");
  await page.evaluate(() => document.querySelector('[data-step="shark"]').click());
  await page.keyboard.press("Space"); await sleep(2400);
  await typeText(page, await page.$eval("#prompt", (el) => el.dataset.prompt), { delay: 40 });
  await shot(page, "23_shark_650h");
  const overflow = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  check(overflow <= 0, `shark screen fits in 1366x650 (overflow ${overflow}px)`);
  await page.goto(URL + "?unlock=off");

  // ---- Storage that throws ----
  const p2 = await newPage({}, () => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("SecurityError: blocked"); } });
  });
  await p2.goto(URL);
  check((await p2.textContent("body")).includes("can't save your progress"), "blocked storage: app runs and says progress won't be saved");
  await p2.keyboard.press("Enter"); await p2.keyboard.press("Enter");
  await doTypingStep(p2, { delay: 15 });
  check((await screenName(p2)) === "result", "blocked storage: a lesson step still works");
  await shot(p2, "24_storage_blocked");

  // ---- Reduced motion ----
  const p3 = await newPage({ reducedMotion: "reduce" });
  await p3.goto(URL + "?unlock=all");
  await p3.evaluate(() => document.querySelector('[data-i="4"][data-go="lesson"]').click());
  await p3.evaluate(() => document.querySelector('[data-step="shark"]').click());
  await p3.keyboard.press("Space"); await sleep(2300);
  check(await p3.$(".scene.still"), "reduced motion: shark scene is still");
  await shot(p3, "25_shark_reduced_motion");

  check(errors.length === 0, "no console errors or network requests" + (errors.length ? ": " + errors.join(" | ") : ""));
  await browser.close();
  console.log(problems.length ? `\n${problems.length} problem(s)` : "\nall e2e checks passed");
  process.exitCode = problems.length ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
