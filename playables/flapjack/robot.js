#!/usr/bin/env node
// Flapjack Stand (Playgama build) — headless play robot. Run: node playables/flapjack/robot.js [outDir]
// Real touches at iPhone size for the first visit, the cook cycle and a whole Day 1; an in-page bot (same tapCell
// the finger uses) at fast-forward for Days 2–5; then pause/hidden/help, saved progress, ads, and 14 screen sizes.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = __dirname, OUT = process.argv[2] || path.join(ROOT, 'qa');
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.png': 'image/png', '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.wasm': 'application/wasm' };
function serve() { return new Promise((res) => { const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0].split('#')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }); srv.listen(0, '127.0.0.1', () => res(srv)); }); }
const SIZES = [['phone-360x640', 360, 640], ['phone-390x844', 390, 844], ['phone-430x932', 430, 932], ['land-844x390', 844, 390], ['land-915x412', 915, 412], ['tablet-768x1024', 768, 1024], ['tablet-1024x768', 1024, 768], ['square-640x640', 640, 640], ['iframe-800x450', 800, 450], ['iframe-1280x720', 1280, 720], ['desk-1366x768', 1366, 768], ['desk-1920x1080', 1920, 1080], ['tall-9x21-390x910', 390, 910], ['wide-21x9-910x390', 910, 390]];
const report = { startedAt: new Date().toISOString(), consoleErrors: [], pageErrors: [], externalRequests: [], checks: [], pressed: [], screenshots: [], tuning: {} };
function check(name, ok, detail) { report.checks.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  — ' + detail : '')); }
function pressed(what) { report.pressed.push(what); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let BASE = '';
async function open(browser, w, h, opts = {}) {
  const context = opts.context || await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: !!opts.touch, isMobile: !!opts.touch });
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => report.pageErrors.push(String(e).slice(0, 300)));
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:')) report.externalRequests.push(u); });
  await page.goto(BASE + (opts.hash || '#debug'), { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.G && (window.__game.is3d || location.hash.includes('flat')), null, { timeout: 30000 });
  return { context, page };
}
async function shot(page, name) { await page.screenshot({ path: path.join(OUT, name + '.png') }); report.screenshots.push(name + '.png'); }
const g = (page, fn, arg) => page.evaluate(fn, arg);
const cellXY = (page, i) => g(page, (i) => { const c = __game.L.cells[i]; return { x: c.x, y: c.y }; }, i);
async function touchCell(page, i) { const c = await cellXY(page, i); await page.touchscreen.tap(c.x, c.y); }
async function waitFor(page, fn, arg, ms) { try { await page.waitForFunction(fn, arg, { timeout: ms || 15000, polling: 30 }); return true; } catch (e) { return false; } }
// the in-page bot: 'good' flips and serves inside the window; 'sloppy' reacts late and sometimes forgets a pancake
const BOT = (mode) => {
  const G = __game.G; if (__game.state !== 'play' || G.over || __game.demo) return;
  const late = mode === 'sloppy';
  G.cells.forEach((p, i) => {
    if (!p) { const want = G.cust.reduce((n, c) => n + (c && c.st === 'wait' ? c.need - c.have.length - c.inflight : 0), 0) + 1 - G.spare.length, cooking = G.cells.filter((q) => q && !q.burnt).length;
      if (!G.closing && (late ? Math.random() < 0.4 : cooking < want)) __game.tapCell(i); return; }
    if (p.burnt) { __game.tapCell(i); return; }
    if (p.flip > 0) return;
    const lo = late ? 0.45 + (i % 3) * 0.2 : 0.62;
    if (p.side === 0 && p.a >= lo) __game.tapCell(i);
    else if (p.side === 1 && p.b >= lo) __game.tapCell(i);
  });
  G.cust.forEach((c, i) => { if (c && c.st === 'butter') __game.tapGuest(i); });
};
async function botDay(page, mode, speed) {
  await g(page, ([src, mode, speed]) => { __game.speed = speed; clearInterval(window.__bot); const f = eval('(' + src + ')'); window.__bot = setInterval(() => f(mode), 25); }, [BOT.toString(), mode, speed]);
  const ok = await waitFor(page, () => __game.state === 'check', null, 60000);
  await g(page, () => { clearInterval(window.__bot); __game.speed = 1; });
  return ok ? await g(page, () => JSON.parse(JSON.stringify(__game.result))) : null;
}

(async () => {
  const srv = await serve(); BASE = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

  // ===== 1. first visit, iPhone size, real touches =====
  let { context, page } = await open(browser, 390, 844, { touch: true });
  check('first visit: no title screen, the stand is open', await g(page, () => __game.state === 'play' && !!__game.G.cust[0] && __game.G.cust[0].need === 2 && __game.G.cells.length === 4));
  check('first visit: the hand demo is running', await g(page, () => !!__game.demo));
  check('game_ready sent once', await g(page, () => (window.__msgs || []).filter((m) => m === 'game_ready').length === 1));
  await sleep(900); await shot(page, '01-first-screen');
  const seen = { pour: false, flip: false, serve: false, paid: false };
  const t0 = Date.now(); let demoShot = 0;
  while (Date.now() - t0 < 16000 && !(seen.pour && seen.flip && seen.serve && seen.paid)) {
    const s = await g(page, () => ({ demo: !!__game.demo, label: __game.demo && __game.demo.label, cells: __game.G.cells.map((p) => p && p.side), sales: __game.G.sales, clock: __game.G.t, pat: __game.G.cust[0] && __game.G.cust[0].pat / __game.G.cust[0].patMax }));
    if (s.label === 'Pour') seen.pour = true; if (s.label === 'Flip') { seen.flip = true; if (demoShot === 0) { demoShot = 1; await shot(page, '02-demo-flip'); } } if (s.label === 'Serve') seen.serve = true; if (s.sales > 0) seen.paid = true;
    if (s.clock > 0) { check('demo: the day clock stays at zero', false, s.clock); break; }
    await sleep(60);
  }
  check('demo hand pours, flips, serves and the guest pays (same tapCell as the player)', seen.pour && seen.flip && seen.serve && seen.paid, JSON.stringify(seen));
  await shot(page, '03-demo-served');
  // any touch ends the demo and that same touch already cooks
  await touchCell(page, 0); pressed('touch: griddle spot 1 during the demo (takes over + pours)');
  let s = await g(page, () => ({ demo: !!__game.demo, p0: !!__game.G.cells[0], running: __game.G.running, sales: __game.G.sales, seenFlag: __game.store.progress.demo, t: __game.G.t }));
  check('a touch ends the demo at once and the same touch pours', !s.demo && s.p0 && s.running && s.sales === 0, JSON.stringify(s));
  check('gameplay_started sent on the first pour', await g(page, () => (window.__msgs || []).indexOf('gameplay_started') > 0));
  // too soon: nothing happens
  await touchCell(page, 0); pressed('touch: a pancake that is still runny');
  check('tapping a runny pancake does not flip it', await g(page, () => __game.G.cells[0].side === 0 && __game.G.cells[0].flip === 0));
  // flip inside the window, frame strip of the flip
  await waitFor(page, () => __game.G.cells[0].a >= 0.66);
  await g(page, () => { __game.speed = 0.1; });   // slow motion so six frames catch the flip whatever the headless frame rate
  await touchCell(page, 0); pressed('touch: flip in the bubble window');
  const frames = [];
  for (let k = 0; k < 6; k++) { const f = path.join(OUT, 'flip-' + k + '.png'); const c = await cellXY(page, 0); await page.screenshot({ path: f, clip: { x: Math.max(0, c.x - 95), y: Math.max(0, c.y - 150), width: 190, height: 250 } }); frames.push(f); await sleep(45); }
  check('flip: the pancake is in the air, then lands on side two', await waitFor(page, () => __game.G.cells[0].side === 1 && __game.G.cells[0].flip === 0, null, 12000));
  try { require('child_process').execSync('ffmpeg -v error -y ' + frames.map((f) => '-i ' + f).join(' ') + ' -filter_complex hstack=inputs=6 ' + path.join(OUT, '04-flip-strip.png')); report.screenshots.push('04-flip-strip.png'); frames.forEach((f) => fs.unlinkSync(f)); } catch (e) { check('flip strip written', false, e.message.slice(0, 120)); }
  await touchCell(page, 0); pressed('touch: a pancake right after the flip');
  check('tapping right after the flip does not serve it raw', await g(page, () => !!__game.G.cells[0]));
  await g(page, () => { __game.speed = 1; });
  await waitFor(page, () => __game.G.cells[0] && __game.G.cells[0].b >= 0.64);
  await touchCell(page, 0); pressed('touch: serve in the golden window');
  check('serve: the pancake leaves the griddle and reaches the guest', await waitFor(page, () => !__game.G.cells[0] && __game.G.cust.some((c) => c && c.have.length === 1), null, 3000));
  check('both sides in the window counts as cooked just right', await g(page, () => __game.G.perfect === 1));
  // burn one and toss it
  await touchCell(page, 1); pressed('touch: pour on spot 2 (left to burn)');
  await g(page, () => { __game.speed = 5; });
  const burned = await waitFor(page, () => __game.G.cells[1] && __game.G.cells[1].burnt, null, 8000);
  await g(page, () => { __game.speed = 1; });
  check('left alone, a pancake burns', burned);
  await shot(page, '05-burnt');
  const before = await g(page, () => __game.G.sales);
  await touchCell(page, 1); pressed('touch: toss the burnt pancake');
  check('tossing a burnt pancake clears the spot and costs $1', await g(page, (b) => !__game.G.cells[1] && __game.G.burnt === 1 && __game.G.sales === b - 1, before));
  // audio after the first touch
  await sleep(1200);
  const au = await g(page, () => ({ n: __game.bufs.length, bgm: __game.bgmPlaying, ctx: __game.ctxState, audible: __game.audible }));
  check('audio: real files decoded, music playing', au.n >= 16 && au.bgm && au.ctx === 'running', JSON.stringify(au));
  // pause / resume / hidden / help
  await page.locator('#pause-btn').tap(); pressed('touch: pause button');
  const tP = await g(page, () => __game.G.t); await sleep(500);
  check('pause freezes the day', await g(page, (t) => __game.userPaused && __game.frozen && __game.G.t === t, tP));
  await shot(page, '06-paused');
  await page.locator('#resume-btn').tap(); pressed('touch: Back to the griddle');
  check('resume continues', await g(page, () => !__game.userPaused && !__game.frozen));
  await page.locator('#mute-btn').tap(); pressed('touch: sound button (off)');
  check('mute silences everything and is saved', await g(page, () => !__game.audible && __game.store.settings.muted));
  await page.locator('#mute-btn').tap(); pressed('touch: sound button (on)');
  check('unmute brings sound back', await g(page, () => __game.audible && !__game.store.settings.muted));
  const tH = await g(page, () => __game.G.t);
  await page.locator('#help-btn').tap(); pressed('touch: "?" during the day');
  await sleep(700);
  check('"?" replays the demo on the real griddle, the day is set aside', await g(page, () => !!__game.demo && __game.G.forDemo));
  await page.touchscreen.tap(195, 300); pressed('touch: anywhere, to leave the replay');
  check('leaving the replay returns to the same day', await g(page, (t) => !__game.demo && !__game.G.forDemo && __game.G.t >= t && __game.G.t - t < 3, tH));
  await g(page, () => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  check('hidden page: paused and silent', await g(page, () => __game.userPaused && !__game.audible));
  await g(page, () => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.locator('#resume-btn').tap(); pressed('touch: Back to the griddle (after hidden)');

  // ===== 2. the rest of Day 1 in real time with real touches =====
  let taps = 0; const d0 = Date.now(); let midShot = false;
  while (Date.now() - d0 < 120000) {
    const st = await g(page, () => ({ state: __game.state, t: __game.G.t, closing: __game.G.closing, want: __game.G.cust.reduce((n, c) => n + (c && c.st === 'wait' ? c.need - c.have.length - c.inflight : 0), 0) + 1 - __game.G.spare.length, cells: __game.G.cells.map((p) => p ? { side: p.side, a: p.a, b: p.b, flip: p.flip, burnt: p.burnt } : null), butter: __game.G.cust.map((c) => !!c && c.st === 'butter'), glow: __game.G.cust.some((c) => c && c.st === 'wait' && c.need - c.have.length === 1) }));
    if (st.state !== 'play') break;
    for (let i = 0; i < st.cells.length; i++) {
      const p = st.cells[i];
      if (!p) { if (!st.closing && st.cells.filter((q) => q && !q.burnt).length < st.want) { await touchCell(page, i); taps++; st.cells[i] = { side: 0, a: 0, b: 0, flip: 0 }; } continue; }
      if (p.flip > 0) continue;
      if (p.burnt || (p.side === 0 && p.a >= 0.6) || (p.side === 1 && p.b >= 0.6)) { await touchCell(page, i); taps++; }
    }
    if (!midShot && st.t > 24) { midShot = true; await shot(page, '07-day1-busy'); }
    await sleep(40);
  }
  pressed('touch: ' + taps + ' taps on the griddle through Day 1 (pour, flip, serve)');
  let r = await g(page, () => __game.result);
  check('Day 1 ends by itself and the guest check opens', await g(page, () => __game.state === 'check' && !document.getElementById('check-panel').classList.contains('hidden')), JSON.stringify(r));
  check('Day 1 real-touch result: sold pancakes, met the goal', r && r.sold > 5 && r.met, r && ('$' + r.total + ' of $' + r.goal + ', sold ' + r.sold + ', perfect ' + r.perfect + ', burnt ' + r.burnt + ', left ' + r.walked));
  report.tuning.day1_touch = r;
  check('gameplay_stopped sent at the end of the day', await g(page, () => (window.__msgs || []).indexOf('gameplay_stopped') > 0));
  await sleep(2100); await shot(page, '08-guest-check');
  check('guest check shows the totals', await g(page, () => document.getElementById('ck-total').textContent === '$' + __game.result.total && document.getElementById('ck-sales').textContent.replace('-', '') === '$' + Math.abs(__game.result.sales)));
  check('first day of a visit: no interstitial was requested', await g(page, () => __game.sessionDays === 1 && !__game.adOpen));
  // rewarded: double the tips
  const rs = await g(page, () => __game.rewardedSupported());
  if (rs) {
    const tips = r.tips, money = await g(page, () => __game.store.progress.money);
    check('rewarded button names the reward', await g(page, () => /double today's tips \(\+\$\d+\)/.test(document.getElementById('double-btn').textContent) && !document.getElementById('double-btn').classList.contains('hidden')));
    await page.locator('#double-btn').tap(); pressed('touch: Watch an ad, double today\'s tips');
    await g(page, () => { if (__game.rewardPending) { /* the mock platform answers by itself; if not, feed the states */ } });
    await sleep(600);
    if (await g(page, () => __game.rewardPending)) await g(page, () => { __game.onRewardedState('opened'); __game.onRewardedState('rewarded'); __game.onRewardedState('closed'); });
    await sleep(300);
    check('reward only on "rewarded": tips doubled once, till grows by the tips', await g(page, ([t, m]) => __game.result.doubled && __game.result.tips === t * 2 && __game.store.progress.money === m + t && document.getElementById('double-btn').classList.contains('hidden'), [tips, money]));
  } else check('rewarded not offered by this platform: the button stays hidden', await g(page, () => document.getElementById('double-btn').classList.contains('hidden')));
  await page.locator('#check-next').tap(); pressed('touch: Grow the stand');
  check('shop opens with three things to buy', await g(page, () => __game.state === 'shop' && document.querySelectorAll('#items .item').length === 3));
  await shot(page, '09-shop');
  const m0 = await g(page, () => __game.store.progress.money);
  const buyId = m0 >= 60 ? 'grid6' : 'butter';
  await page.locator('#buy-' + buyId).tap(); pressed('touch: buy ' + buyId);
  check('buying takes the money and the stand owns it', await g(page, ([id, m]) => __game.store.progress.own.indexOf(id) >= 0 && __game.store.progress.money < m && document.getElementById('buy-' + id).textContent === 'Yours', [buyId, m0]), buyId + ' from $' + m0);
  check('a thing the till cannot pay for is disabled', await g(page, () => [].every.call(document.querySelectorAll('#items button'), (b) => b.disabled === (b.textContent === 'Yours' || parseInt(b.textContent.slice(1), 10) > __game.store.progress.money))));
  // returning visit: reload in the shop → still in the shop, nothing lost, no demo
  await page.reload(); await page.waitForFunction(() => window.__game && window.__game.G && window.__game.is3d, null, { timeout: 30000 });
  check('reload: progress kept (day 2, purchase, shop still open), no demo', await g(page, (id) => __game.store.progress.day === 2 && __game.store.progress.own.indexOf(id) >= 0 && __game.state === 'shop' && !__game.demo, buyId));
  await page.locator('#open-btn').tap(); pressed('touch: Open Day 2');
  check('Day 2 opens on the griddle' + (buyId === 'grid6' ? ' with six spots' : ''), await g(page, (id) => __game.state === 'play' && __game.G.day === 2 && __game.G.cells.length === (id === 'grid6' ? 6 : 4), buyId));
  await sleep(500); await shot(page, '10-day2');
  await page.reload(); await page.waitForFunction(() => window.__game && window.__game.G && window.__game.is3d, null, { timeout: 30000 });
  check('returning visit: opens straight on Day 2 without the demo', await g(page, () => __game.state === 'play' && __game.G.day === 2 && !__game.demo));

  // ===== 3. Days 2–5 with the in-page bot, buying as money allows =====
  for (let day = 2; day <= 5; day++) {
    await page.touchscreen.tap(195, 300);
    r = await botDay(page, 'good', 6);
    report.tuning['day' + day + '_good'] = r;
    check('Day ' + day + ' (bot): ends, goal met', r && r.met && r.day === day, r && ('$' + r.total + ' of $' + r.goal + ', sold ' + r.sold + ', perfect ' + r.perfect + ', burnt ' + r.burnt + ', left ' + r.walked));
    if (day === 2) check('first day after a reload: still no interstitial', await g(page, () => __game.adsAsked === 0));
    if (day === 3) check('second day of the visit: interstitial asked for when the day ends (not on a button)', await g(page, () => __game.adsAsked === 1));
    await sleep(300);
    await g(page, () => { if (__game.adOpen) __game.adStateChanged('closed'); });
    await page.locator('#check-next').tap({ force: true }); pressed('touch: guest check → next (day ' + day + ')');
    if (day < 5) {
      for (const id of ['grid6', 'syrup', 'butter']) { if (await g(page, (id) => { const b = document.getElementById('buy-' + id); return b && !b.disabled; }, id)) { await page.locator('#buy-' + id).tap(); pressed('touch: buy ' + id); } }
      if (day === 4) await shot(page, '11-shop-later');
      await page.locator('#open-btn').tap(); pressed('touch: Open Day ' + (day + 1));
      if (day === 3) { await g(page, () => { __game.speed = 5; }); await waitFor(page, () => __game.G.cust.some((c) => c && c.butter), null, 20000); await g(page, () => { __game.speed = 1; }); await shot(page, '12-day4-butter-order'); }
    }
  }
  check('all three upgrades were bought along the way', await g(page, () => __game.store.progress.own.length === 3), await g(page, () => __game.store.progress.own.join(',')));
  check('after Day 5 the week card opens (no Day 6)', await g(page, () => __game.state === 'week' && !document.getElementById('week-panel').classList.contains('hidden')));
  await shot(page, '13-week');
  await page.locator('#week-btn').tap(); pressed('touch: Start a new week');
  check('new week: Day 1, empty till, first griddle', await g(page, () => __game.state === 'play' && __game.G.day === 1 && __game.store.progress.money === 0 && __game.G.cells.length === 4 && __game.store.progress.weeks === 1));
  // a day that misses the goal
  await g(page, () => { __game.tapCell(0); __game.endDay(); });
  check('goal missed: the check says so and offers the same day again', await g(page, () => !__game.result.met && /Try Day 1 again/.test(document.getElementById('check-next').textContent) && document.getElementById('stamp').classList.contains('hidden')));
  await sleep(1700); await shot(page, '14-goal-missed');
  await page.locator('#check-next').tap({ force: true }); pressed('touch: Try Day 1 again');
  check('same day opens again', await g(page, () => __game.state === 'play' && __game.G.day === 1 && __game.G.t === 0));
  // butter order by touch + spare plate
  await g(page, () => { __game.store.progress.own.push('butter'); const c = __game.G.cust[0]; c.butter = true; c.need = 1; c.have = []; __game.tapCell(0); __game.speed = 4; });
  await waitFor(page, () => __game.G.cells[0] && __game.G.cells[0].a >= 0.64); await g(page, () => __game.tapCell(0));
  await waitFor(page, () => __game.G.cells[0] && __game.G.cells[0].side === 1 && __game.G.cells[0].b >= 0.64); await g(page, () => { __game.tapCell(0); __game.speed = 1; });
  check('butter order: the full plate waits for butter', await waitFor(page, () => __game.G.cust[0] && __game.G.cust[0].st === 'butter', null, 3000));
  await shot(page, '15-tap-for-butter');
  const cu = await g(page, () => ({ x: __game.L.cust[0].plate.x, y: __game.L.cust[0].plate.y }));
  const sb = await g(page, () => __game.G.sales);
  await page.touchscreen.tap(cu.x, cu.y); pressed('touch: the plate that waits for butter');
  check('tapping the plate adds butter and the guest pays $2 more', await g(page, (b) => __game.G.cust[0].st === 'happy' && __game.G.sales === b + 3 + 2, sb));
  await context.close();

  // ===== 4. tuning data: a careless player, Day 1 and Day 5 (informational) =====
  for (const [day, own] of [[1, []], [5, ['grid6', 'butter', 'syrup']]]) {
    ({ context, page } = await open(browser, 390, 844, { touch: true }));
    await g(page, ([day, own]) => { __game.endDemo(); __game.store.progress.day = day; __game.store.progress.own = own; __game.store.progress.pendingShop = true; __game.showShop(); document.getElementById('open-btn').click(); }, [day, own]);
    r = await botDay(page, 'sloppy', 6);
    report.tuning['day' + day + '_sloppy'] = r;
    console.log('INFO sloppy bot day ' + day + ': ' + (r ? '$' + r.total + ' of $' + r.goal + ' perfect ' + r.perfect + ' burnt ' + r.burnt + ' left ' + r.walked : 'did not finish'));
    await context.close();
  }

  // ===== 5. fourteen screen sizes, four and six spots =====
  for (const [name, w, h] of SIZES) {
    ({ context, page } = await open(browser, w, h, { touch: w < 1000 }));
    await sleep(2600);
    const lay = async () => g(page, () => {
      const L = __game.L, W = innerWidth, H = innerHeight, bad = [];
      const tools = document.getElementById('tools').getBoundingClientRect();
      L.cells.forEach((c, i) => { const R = c.r * 1.3; if (c.x - R < 0 || c.x + R > W || c.y - R < 0 || c.y + R > H) bad.push('spot ' + i + ' off screen'); if (c.x + R > tools.left && c.y - R < tools.bottom && c.x - R < tools.right) bad.push('spot ' + i + ' under the buttons'); if (c.r < 22) bad.push('spot ' + i + ' too small ' + c.r.toFixed(0)); });
      for (let i = 0; i < L.cells.length; i++) for (let j = i + 1; j < L.cells.length; j++) if (Math.hypot((L.cells[i].x - L.cells[j].x) / L.cells[i].rx, (L.cells[i].y - L.cells[j].y) / L.cells[i].ry) < 2.1) bad.push('spots ' + i + '/' + j + ' overlap');
      if (!L.is3d) bad.push('not the 3D view');
      L.cust.forEach((c, i) => { const b = c.bubble; if (b.x - b.w / 2 < 0 || b.x + b.w / 2 > W) bad.push('bubble ' + i + ' off the screen'); if (b.y - b.h / 2 < tools.bottom - 2 && (b.x + b.w / 2 > tools.left || b.x - b.w / 2 < document.getElementById('hud').getBoundingClientRect().right)) bad.push('bubble ' + i + ' under the HUD'); if (b.h < 34) bad.push('bubble ' + i + ' too flat ' + b.h.toFixed(0)); const p = c.plate; if (p.x - p.r < 0 || p.x + p.r > W || p.y < 0 || p.y > H) bad.push('plate ' + i + ' off screen'); if (p.y > L.cells[0].y - L.cells[0].ry) bad.push('plate ' + i + ' on the griddle'); });
      for (const k of ['spare', 'bowl']) { const o = L[k]; if (o && (o.x - o.r * 0.6 < 0 || o.x + o.r * 0.6 > W || o.y + o.r * 0.4 > H || o.y < 0)) bad.push(k + ' off screen'); }
      return { bad, r: Math.round(L.cells[0].r), mode: L.mode, n: L.cells.length, fit: __game.viewInfo && __game.viewInfo.fit };
    });
    let a = await lay();
    await shot(page, 'size-' + name);
    await g(page, () => { __game.endDemo(); __game.store.progress.own = ['grid6', 'butter', 'syrup']; __game.store.progress.pendingShop = true; __game.showShop(); document.getElementById('open-btn').click(); __game.speed = 6; });
    await sleep(700); await g(page, () => { __game.speed = 1; for (let i = 0; i < 6; i++) __game.tapCell(i); });
    await sleep(900);
    let b = await lay();
    await shot(page, 'size6-' + name);
    check('layout ' + name + ' (' + a.mode + ', spot radius ' + a.r + ' / ' + b.r + ')', a.bad.length === 0 && b.bad.length === 0 && a.n === 4 && b.n === 6, a.bad.concat(b.bad).join('; '));
    await context.close();
  }
  // covers
  for (const [name, w, h] of [['cover-800x800', 800, 800], ['cover-1080x1920', 1080, 1920], ['cover-1920x1080', 1920, 1080]]) {
    ({ context, page } = await open(browser, w, h, { hash: '#cover-debug' }));
    await sleep(9000);   // the Bridge splash and the 3D models need time in headless
    fs.mkdirSync(path.join(ROOT, 'covers'), { recursive: true });
    await page.screenshot({ path: path.join(ROOT, 'covers', name + '.png') });
    await context.close();
  }

  check('console errors: 0', report.consoleErrors.length === 0, report.consoleErrors.slice(0, 3).join(' | '));
  check('page errors: 0', report.pageErrors.length === 0, report.pageErrors.slice(0, 3).join(' | '));
  check('no requests outside the archive', report.externalRequests.length === 0, report.externalRequests.slice(0, 3).join(' | '));
  const pass = report.checks.filter((c) => c.ok).length;
  report.summary = pass + '/' + report.checks.length;
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  console.log('\nRESULT ' + report.summary);
  await browser.close(); srv.close();
  process.exit(pass === report.checks.length ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
