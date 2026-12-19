#!/usr/bin/env node
// Sundown Drive — headless test robot. Run: node playables/sundowndrive/robot.js
// Real finger drags at iPhone size (390x844), keyboard + mouse on a desktop page, a 2-minute soak on a manual clock,
// 14 screen sizes, and the "coming round the bend" frame strip. Headless WebGL runs at ~10 fps, so smoothness and
// feel are NOT judged here — only that things respond, stay on screen and never throw.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = __dirname, OUT = path.join(ROOT, 'qa'); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.png': 'image/png', '.glb': 'model/gltf-binary' };
const SIZES = [['phone-360x640', 360, 640], ['phone-375x667', 375, 667], ['phone-390x844', 390, 844], ['phone-430x932', 430, 932], ['land-667x375', 667, 375], ['land-844x390', 844, 390], ['land-932x430', 932, 430], ['tablet-768x1024', 768, 1024], ['tablet-1024x768', 1024, 768], ['square-640x640', 640, 640], ['iframe-800x450', 800, 450], ['iframe-1280x720', 1280, 720], ['desktop-1920x1080', 1920, 1080], ['narrow-320x568', 320, 568]];
const report = { startedAt: new Date().toISOString(), consoleErrors: [], pageErrors: [], externalRequests: [], checks: [], pressed: [], screenshots: [], notChecked: ['frame rate / smoothness on a real phone', 'how the steering feels in the hand', 'how the sounds and music actually sound', 'vibration', 'iOS in-app browser sheet behaviour (only the scroll buffer mechanics are checked)'] };
function check(name, ok, detail) { report.checks.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  — ' + detail : '')); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let BASE = '';
function serve() { return new Promise((res) => { const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(0, () => res(srv)); }); }
async function open(browser, w, h, query, touch) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: !!touch, isMobile: !!touch });
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => report.pageErrors.push(String(e).slice(0, 300)));
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:')) report.externalRequests.push(u); });
  await page.goto(BASE + '/?noblur=1&' + query, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  await page.waitForFunction(() => !__game.splash && !document.getElementById('loading-overlay'), null, { timeout: 20000 });      // the Bridge mock platform's splash is gone
  return { context, page };
}
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, name + '.png') }); report.screenshots.push(name + '.png'); };
const car = (page) => page.evaluate(() => { const c = __game.car; return { s: c.s, d: c.d, v: c.v, target: c.target, slip: c.slip, off: c.off, dist: c.dist }; });
const until = async (page, fn, arg, ms) => { try { await page.waitForFunction(fn, arg, { timeout: ms || 15000, polling: 50 }); return true; } catch (e) { return false; } };
async function drag(cdp, x0, y0, x1, y1, steps, hold) {     // one real finger: down, move in steps, (hold), up
  const pt = (x, y) => [{ x: Math.round(x), y: Math.round(y), id: 1, radiusX: 8, radiusY: 8, force: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x0, y0) });
  for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps) }); await sleep(30); }
  if (hold) await hold();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

(async () => {
  const srv = await serve(); BASE = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

  // ---------- 1. a real finger on a phone-sized page, real clock
  { const { context, page } = await open(browser, 390, 844, 'dpr=1&free=1&nodemo=1', true); const cdp = await context.newCDPSession(page);
    const p0 = await page.evaluate(() => __game.probe());
    check('first screen: already driving, no title screen', (await car(page)).v > 15, 'speed ' + (await car(page)).v.toFixed(1) + ' m/s');
    check('truck loaded with 4 wheels', p0.wheels === 4, p0.wheels);
    check('roadside is populated', p0.inst && p0.inst.cactus > 10 && p0.inst.bush > 50 && p0.poles >= 3 && p0.mesas > 3, JSON.stringify(p0.inst) + ' poles ' + p0.poles + ' mesas ' + p0.mesas);
    check('"Drag to steer" is showing before the first touch', p0.hint);
    check('scroll buffer parked at 120px', p0.scrollTop === 120, p0.scrollTop);
    const f0 = await page.evaluate(() => __game.frames); await sleep(1200); const f1 = await page.evaluate(() => __game.frames);
    check('frames keep coming', f1 > f0 + 2, (f1 - f0) + ' frames in 1.2 s (headless)');
    await shot(page, 'r01-first-screen');
    // drag right
    report.pressed.push('touch drag right 150px');
    await drag(cdp, 120, 600, 270, 600, 8, async () => { const ok = await until(page, () => __game.car.d > 2.2, null, 12000); check('drag right → the truck moves right', ok, 'd=' + (await car(page)).d.toFixed(2)); });
    const p1 = await page.evaluate(() => __game.probe()); check('hint goes away on the first touch', !p1.hint);
    check('sound starts on the first touch (files decoded, loops running)', await until(page, () => __game.audio.on && __game.audio.loops.bgm, null, 15000));
    await sleep(1500); const c1 = await car(page); check('finger lifted → the truck stays where it was put', Math.abs(c1.d - c1.target) < 0.6 && c1.d > 2, 'd=' + c1.d.toFixed(2) + ' target=' + c1.target.toFixed(2));
    await shot(page, 'r02-dragged-right');
    report.pressed.push('touch drag left 300px');
    await drag(cdp, 330, 500, 30, 500, 10, async () => { const ok = await until(page, () => __game.car.d < -2.2, null, 12000); check('drag left → the truck moves left', ok, 'd=' + (await car(page)).d.toFixed(2)); });
    report.pressed.push('touch drag starting on the truck itself, and at the very top of the screen');
    const tTop = (await car(page)).target; await drag(cdp, 195, 120, 260, 120, 5, async () => { await sleep(300); }); const cTop = await car(page); check('grab anywhere: a drag at the top of the screen steers too', cTop.target > tTop + 1.5, 'target ' + tTop.toFixed(2) + ' → ' + cTop.target.toFixed(2));
    // far right, off the tarmac
    report.pressed.push('three long drags right (off the road)');
    for (let i = 0; i < 3; i++) await drag(cdp, 40, 600, 370, 600, 8);
    const lim = await page.evaluate(() => __game.LIMIT); await until(page, (l) => __game.car.d > l - 0.8, lim, 12000); const cOff = await car(page);
    check('cannot leave the roadside: position is clamped', cOff.target <= lim + 1e-6 && cOff.d <= lim + 0.6, 'd=' + cOff.d.toFixed(2) + ' limit=' + lim.toFixed(2));
    check('off the tarmac the truck slows down', await until(page, () => __game.car.v < 24, null, 20000), 'v=' + (await car(page)).v.toFixed(1));
    await shot(page, 'r03-off-road');
    await drag(cdp, 350, 600, 190, 600, 8);
    check('back on the tarmac it picks speed up again', await until(page, () => __game.car.v > 28 && __game.car.off < 0.1, null, 30000), 'v=' + (await car(page)).v.toFixed(1));
    // a sloppy diagonal drag: the finger drifts down 220px while steering
    report.pressed.push('diagonal drag (down 220px while steering left)');
    const before = (await car(page)).target;
    await drag(cdp, 300, 300, 180, 520, 10, async () => { await sleep(200); });
    const after = (await car(page)).target; check('a drag that drifts downward still steers', after < before - 1.5, 'target ' + before.toFixed(2) + ' → ' + after.toFixed(2));
    await sleep(700); const sc = await page.evaluate(() => __game.probe().scrollTop); check('scroll buffer is re-parked after the drag (nothing left to pull the sheet with)', sc === 120, sc);
    // mute button
    report.pressed.push('mute button ×2');
    const mb = await page.locator('#mute').boundingBox(); check('mute button is on screen and finger-sized', mb && mb.x >= 0 && mb.x + mb.width <= 390 && mb.y >= 0 && mb.width >= 40 && mb.height >= 40, mb && JSON.stringify(mb));
    const tBefore = (await car(page)).target; await page.touchscreen.tap(mb.x + mb.width / 2, mb.y + mb.height / 2); await sleep(150);
    check('mute button mutes', await page.evaluate(() => __game.audio.muted && getComputedStyle(document.getElementById('mute-off')).display !== 'none'));
    check('tapping the button does not steer', Math.abs((await car(page)).target - tBefore) < 0.01);
    await page.touchscreen.tap(mb.x + mb.width / 2, mb.y + mb.height / 2); await sleep(150); check('…and unmutes', await page.evaluate(() => !__game.audio.muted));
    // tab hidden
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(300);
    const h0 = await page.evaluate(() => ({ f: __game.frames, s: __game.car.s, st: __game.audio.ctx && __game.audio.ctx.state })); await sleep(900); const h1 = await page.evaluate(() => ({ f: __game.frames, s: __game.car.s }));
    check('hidden tab: the drive and the sound stop', h1.s === h0.s && h0.st === 'suspended', 'audio ' + h0.st);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    check('visible again: it carries on', await until(page, (s) => __game.car.s > s + 5, h1.s, 8000));
    await context.close(); }

  // ---------- 2. desktop: keyboard and mouse
  { const { context, page } = await open(browser, 1280, 720, 'dpr=1&free=1&nodemo=1', false);
    report.pressed.push('ArrowRight held, ArrowLeft held, A / D, mouse move');
    await page.keyboard.down('ArrowRight'); check('ArrowRight steers right', await until(page, () => __game.car.d > 1.5, null, 12000)); await page.keyboard.up('ArrowRight');
    await page.keyboard.down('a'); check('A steers left', await until(page, () => __game.car.d < -1.5, null, 15000)); await page.keyboard.up('a');
    await page.mouse.move(1100, 400); check('mouse right of centre → truck goes right', await until(page, () => __game.car.d > 2, null, 12000));
    await page.mouse.move(200, 400); check('mouse left of centre → truck goes left', await until(page, () => __game.car.d < -2, null, 12000));
    await shot(page, 'r04-desktop'); await context.close(); }

  // ---------- 3. two minutes of hard driving on a manual clock
  { const { context, page } = await open(browser, 390, 844, 'manual=1&nosound=1&dpr=1&free=1&nodemo=1', true);
    const res = await page.evaluate(() => { const g = __game, c = g.car, bad = []; let maxSlip = 0, maxRoll = 0, dustMax = 0, minY = 9, maxY = 0, minX = 9, maxX = 0, wMin = 9, wMax = 0, camLow = 9;
      for (let sec = 0; sec < 120; sec++) { const mode = sec % 20;
        g.advance(1, (t) => { c.target = mode < 8 ? Math.sin((sec + t) * 1.1) * 4 : mode < 12 ? ((sec + t) * 2 % 2 < 1 ? 5.5 : -5.5) : mode < 15 ? 9.9 : 0; c.target = Math.max(-g.LIMIT, Math.min(g.LIMIT, c.target)); maxSlip = Math.max(maxSlip, Math.abs(c.slip)); maxRoll = Math.max(maxRoll, Math.abs(c.roll)); }, sec % 10 === 9);
        const p = g.probe(), r = g.roadAt(c.s); dustMax = Math.max(dustMax, p.dust); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); wMin = Math.min(wMin, p.w); wMax = Math.max(wMax, p.w); camLow = Math.min(camLow, g.camera.position.y - r.y);
        for (const k of ['s', 'd', 'dv', 'v', 'slip', 'roll', 'pitch', 'bounce', 'aLat']) if (!isFinite(c[k])) bad.push(sec + ':' + k);
        if (c.v < 8 || c.v > 41) bad.push(sec + ':speed ' + c.v.toFixed(1)); if (Math.abs(c.d) > g.LIMIT + 0.51) bad.push(sec + ':d ' + c.d.toFixed(2)); }
      g.advance(4, () => { c.target = 0; });
      return { bad, maxSlip, maxRoll, dustMax, minY, maxY, minX, maxX, wMin, wMax, camLow, skids: g.probe().skids, dist: c.dist, endSlip: c.slip, endD: c.d, v: c.v, block: g.probe().block }; });
    check('120 s of weaving, swerving and off-road: no bad numbers, speed and position in range', res.bad.length === 0, res.bad.slice(0, 5).join(', ') || (res.dist / 1609).toFixed(2) + ' mi driven');
    check('hard swerves make the tail slide', res.maxSlip > 0.12, 'max slide ' + res.maxSlip.toFixed(2) + ' rad');
    check('the body leans in corners', res.maxRoll > 0.05, 'max lean ' + (res.maxRoll * 57.3).toFixed(1) + '°');
    check('sliding throws dust and leaves tyre marks', res.dustMax > 5 && res.skids > 5, 'dust ' + res.dustMax + ', mark quads ' + res.skids);
    check('the truck never leaves the screen', res.minX > 0.06 && res.maxX < 0.94 && res.minY > 0.3 && res.maxY < 0.95, `x ${res.minX.toFixed(2)}–${res.maxX.toFixed(2)}, y ${res.minY.toFixed(2)}–${res.maxY.toFixed(2)}`);
    check('camera never dips into the ground', res.camLow > 1.2, 'lowest ' + res.camLow.toFixed(1) + ' m above the road');
    check('straight again → the slide settles and the truck centres', Math.abs(res.endSlip) < 0.02 && Math.abs(res.endD) < 0.5, 'slip ' + res.endSlip.toFixed(3) + ' d ' + res.endD.toFixed(2));
    await shot(page, 'r05-after-soak');
    // ---------- 4. the bend: find the tightest corner ahead, arrive on the outside and turn in
    const where = await page.evaluate(() => { const g = __game, c = g.car; let best = 0, at = 0; for (let s = c.s + 150; s < c.s + 1200; s += 5) { const k = Math.abs(g.kappa(s)); if (k > best) { best = k; at = s; } } g.car.dist = 3000; { let n = 0; while (c.s < at - 95 && n++ < 400) g.advance(0.5, () => { c.target = 0; }, false); } return { at, k: g.kappa(at), radius: 1 / best }; });
    const dir = Math.sign(where.k);
    for (let i = 0; i < 8; i++) { await page.evaluate(([i, dir]) => { const g = __game, c = g.car; g.advance(0.4, (t) => { c.target = i < 2 ? -dir * 3.6 : i < 5 ? dir * 3.8 : dir * 1.2; }); }, [i, dir]); await shot(page, 'wow-' + (i + 1)); }
    check('the bend strip was captured', true, 'radius ' + where.radius.toFixed(0) + ' m, 8 frames wow-1..8.png');
    await context.close(); }

  // ---------- 4b. first visit: the hand shows how, a touch takes over, and it is not shown again
  { const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }); const page = await context.newPage(); const cdp = await context.newCDPSession(page);
    page.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(m.text().slice(0, 300)); }); page.on('pageerror', (e) => report.pageErrors.push(String(e).slice(0, 300)));
    await page.goto(BASE + '/?dpr=1&noblur=1', { waitUntil: 'load' }); await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
    check('behind the platform splash the world waits (nothing is spent on a covered screen)', await page.evaluate(() => __game.splash && !__game.demo.on && __game.car.s < 92), 's=' + (await car(page)).s.toFixed(1));
    await page.waitForFunction(() => !__game.splash && !document.getElementById('loading-overlay'), null, { timeout: 20000 });
    check('first visit: the hand demo is running', await page.evaluate(() => __game.demo.on && document.getElementById('hand').classList.contains('show')));
    check('the hand really steers the truck', await until(page, () => Math.abs(__game.car.d) > 1.2, null, 15000), 'd=' + (await car(page)).d.toFixed(2)); await shot(page, 'r06-hand-demo');
    report.pressed.push('touch during the hand demo');
    await drag(cdp, 200, 600, 260, 600, 4, async () => { await sleep(150); });
    check('a touch ends the demo at once and the finger steers', await page.evaluate(() => !__game.demo.on && !document.getElementById('hand').classList.contains('show') && __game.store.demo === 'v1'));
    await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.__ready, null, { timeout: 60000 }); await page.waitForFunction(() => !__game.splash && !document.getElementById('loading-overlay'), null, { timeout: 20000 }); await sleep(300);
    check('second visit: no demo', await page.evaluate(() => !__game.demo.on));
    report.pressed.push('"?" button'); const hb = await page.locator('#help').boundingBox(); await page.touchscreen.tap(hb.x + hb.width / 2, hb.y + hb.height / 2); await sleep(300);
    check('"?" replays the hand demo', await page.evaluate(() => __game.demo.on)); await context.close(); }

  // ---------- 4c. the game itself on a manual clock: traffic, fuel, the station, the cards
  { const { context, page } = await open(browser, 390, 844, 'manual=1&nosound=1&dpr=1&nodemo=1', true);
    const BOT = () => { const g = __game, c = g.car, L = g.LANE; if (g.run.state !== 'drive') return; const blocked = [-1, 0, 1].map((l) => g.cars.some((o) => Math.abs(o.d - l * L) < 1 && o.s - c.s > -8 && o.s - c.s < 62));
      let cur = Math.round(c.target / L); cur = Math.max(-1, Math.min(1, cur)); let want = cur;
      if (blocked[cur + 1]) { const opts = [-1, 0, 1].filter((l) => !blocked[l + 1]).sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur)); if (opts.length) want = opts[0]; }
      else if (g.run.fuel < 0.75) { const k = g.cans.find((k) => !k.taken && k.s - c.s > 25 && k.s - c.s < 130); if (k) { const l = Math.round(k.d / L); if (!blocked[l + 1]) want = l; } }
      c.target = want * L; };
    const s0 = await page.evaluate(() => ({ cars: __game.cars.length, cans: __game.cans.length, len: __game.run.s1 - __game.run.s0, fuel: __game.run.fuel, tod: __game.tod }));
    check('leg 1 has traffic, fuel cans and a station ahead', s0.cars > 8 && s0.cans >= 3 && s0.len > 1500, `${s0.cars} cars, ${s0.cans} cans, ${(s0.len / 1609).toFixed(1)} mi`);
    const legs = [];
    for (let leg = 1; leg <= 3; leg++) { const r = await page.evaluate((bot) => { const g = __game, f = new Function('return (' + bot + ')')(); let minFuel = 1, n = 0; while (g.run.state !== 'card' && n++ < 3000) { g.advance(0.1, f, false); minFuel = Math.min(minFuel, g.run.fuel); } g.advance(0.02);
        return { state: g.run.state, card: g.run.card, leg: g.run.leg, passed: g.run.passed, close: g.run.close, scrapes: g.run.scrapes, cans: g.run.cans, minFuel, secs: n / 10, title: document.getElementById('card-title').textContent, btn: document.getElementById('card-go').textContent, tod: g.tod, shown: !document.getElementById('card').classList.contains('off') }; }, BOT.toString());
      legs.push(r); await sleep(450); await shot(page, 'r07-leg' + leg + '-card');
      check(`leg ${leg}: a careful driver reaches the gas station`, r.card === 'arrive' && r.shown && r.title === 'Tank filled' && r.btn === 'Keep driving', `${r.secs}s, passed ${r.passed}, close ${r.close}, scrapes ${r.scrapes}, cans ${r.cans}, lowest fuel ${(r.minFuel * 100).toFixed(0)}%`);
      report.pressed.push('"Keep driving" button (leg ' + leg + ')'); await page.locator('#card-go').tap(); await sleep(100);
      const a = await page.evaluate(() => { const g = __game; g.advance(0.2); return { state: g.run.state, leg: g.run.leg, fuel: g.run.fuel, hidden: document.getElementById('card').classList.contains('off') }; });
      check(`"Keep driving" starts leg ${leg + 1} with a full tank`, a.state === 'drive' && a.leg === leg + 1 && a.fuel > 0.98 && a.hidden, JSON.stringify(a)); }
    check('each leg takes about 60–100 s', legs.every((l) => l.secs > 55 && l.secs < 105), legs.map((l) => l.secs + 's').join(', '));
    check('the evening moves on leg by leg (sky time)', legs[0].tod < legs[1].tod && legs[1].tod < legs[2].tod, legs.map((l) => l.tod.toFixed(2)).join(' → '));
    check('fuel matters: the tank gets low without cans', legs.some((l) => l.minFuel < 0.6), legs.map((l) => (l.minFuel * 100).toFixed(0) + '%').join(', '));
    const leave = await page.evaluate((bot) => { const g = __game, f = new Function('return (' + bot + ')')(); g.advance(4, f); return { d: g.car.d, v: g.car.v, wide: g.run.wide }; }, BOT.toString());
    check('pulling out of the station: back on the road and up to speed', Math.abs(leave.d) < 6.5 && leave.v > 20 && !leave.wide, JSON.stringify(leave)); await shot(page, 'r08-leg4-night');
    // close pass
    const cp = await page.evaluate(() => { const g = __game, c = g.car; g.startLeg(1, true); const o = g.cars[0]; g.cars.forEach((x, i) => { if (i) x.s += 5000; }); o.s = c.s + 40; o.d = 0; c.d = c.target = 2.5; c.v = 31; const before = g.run.close; let boost = 0; for (let i = 0; i < 60 && g.run.close === before; i++) g.advance(0.1, null, false); g.advance(0.02); boost = g.run.boost; return { close: g.run.close - before, passed: g.run.passed, boost, pop: document.getElementById('pop').textContent, state: g.run.state }; });
    check('squeezing past 2.5 m from a car counts as a close pass and gives a short push', cp.close === 1 && cp.passed === 1 && cp.boost > 0 && cp.pop === 'Close pass' && cp.state === 'drive', JSON.stringify(cp)); await shot(page, 'r09-close-pass');
    // glancing touch
    const sc = await page.evaluate(() => { const g = __game, c = g.car; g.startLeg(1, true); const o = g.cars[0]; g.cars.forEach((x, i) => { if (i) x.s += 5000; }); o.s = c.s + 1; o.d = 0; c.d = c.target = 3.4; c.v = o.v = 22; g.advance(0.3); const v0 = c.v; g.advance(0.6, () => { c.target = 0.6; }); return { scrapes: g.run.scrapes, v0, v1: c.v, d: c.d, target: c.target, state: g.run.state }; });
    check('rubbing a car sideways: pushed apart, speed lost, the run goes on', sc.scrapes >= 1 && sc.v1 < sc.v0 && sc.d > 1.6 && sc.state === 'drive', JSON.stringify(sc));
    // hard rear-end
    const cr = await page.evaluate(() => { const g = __game, c = g.car; g.startLeg(1, true); const o = g.cars[0]; g.cars.forEach((x, i) => { if (i) x.s += 5000; }); o.s = c.s + 45; o.d = 0; c.d = c.target = 0; c.v = 31; let n = 0; while (g.run.state === 'drive' && n++ < 80) g.advance(0.1, null, false); const st = g.run.state; while (g.run.state !== 'card' && n++ < 200) g.advance(0.1, null, false); g.advance(0.02); return { st, card: g.run.card, title: document.getElementById('card-title').textContent, btn: document.getElementById('card-go').textContent, v: c.v }; });
    check('driving into the back of a car ends the run: "Wrecked" card', cr.st === 'crash' && cr.card === 'crash' && cr.title === 'Wrecked' && cr.btn === 'Try again', JSON.stringify(cr)); await sleep(450); await shot(page, 'r10-wrecked');
    report.pressed.push('"Try again" button'); await page.locator('#card-go').tap(); await sleep(100);
    const ag = await page.evaluate(() => { const g = __game; g.advance(0.5); return { state: g.run.state, leg: g.run.leg, fuel: g.run.fuel, v: g.car.v, d: g.car.d }; });
    check('"Try again" restarts the same leg, straight and rolling', ag.state === 'drive' && ag.leg === 1 && ag.fuel > 0.95 && ag.v > 10 && Math.abs(ag.d) < 0.5, JSON.stringify(ag));
    // running dry
    const em = await page.evaluate(() => { const g = __game, c = g.car; g.startLeg(1, true); g.cars.forEach((x) => { x.s += 9000; }); g.cans.length = 0; g.run.fuel = 0.03; let n = 0, low = false; while (g.run.state !== 'card' && n++ < 400) { g.advance(0.1, null, false); if (document.getElementById('fuel').classList.contains('low')) low = true; } g.advance(0.02); return { card: g.run.card, title: document.getElementById('card-title').textContent, low, secs: n / 10, v: c.v }; });
    check('an empty tank: gauge warns, the truck coasts to a stop, "Out of gas" card', em.card === 'empty' && em.title === 'Out of gas' && em.low && em.v === 0, JSON.stringify(em)); await sleep(450); await shot(page, 'r11-out-of-gas');
    await page.keyboard.press('Enter'); check('Enter on the card works like the button', await page.evaluate(() => __game.run.state === 'drive'));
    // ---- the story: a line at each stop, the same stretch again after a wreck, and the house at the end
    const LINES = ['never come back', 'photo behind the visor', 'whole speech ready', 'Second voicemail', 'never got to finish'];
    for (let n = 1; n <= 4; n++) {
      const r = await page.evaluate((n) => { const g = __game; g.startLeg(n, true); g.cars.forEach((x) => { x.s += 1e6; }); let k = 0; while (g.run.state !== 'card' && k++ < 1500) g.advance(0.1, () => { g.run.fuel = 1; }, false); g.advance(0.02); const t = (id) => document.getElementById(id).textContent; return { state: g.run.state, kind: g.run.card, story: t('card-story'), kicker: t('card-kicker'), title: t('card-title'), tod: g.tod, secs: k / 10 }; }, n);
      check(`story stop ${n}: the card carries its line and counts down to home`, r.state === 'card' && r.kind === 'arrive' && r.story.includes(LINES[n - 1]) && r.kicker.includes(`Stop ${n} of 4`) && /mi to home/.test(r.kicker), JSON.stringify(r)); await sleep(450); await shot(page, 'story-' + n);
      if (n === 2) check('progress is saved at each stop (next visit starts at the following stretch)', await page.evaluate(() => __game.store.leg) === 3);
    }
    { const r = await page.evaluate(() => { const g = __game, c = g.car; g.startLeg(3, true); const o = g.cars[0]; g.cars.forEach((x, i) => { if (i) x.s += 1e6; }); o.s = c.s + 45; o.d = 0; c.d = c.target = 0; c.v = 31; let n = 0; while (g.run.state !== 'card' && n++ < 300) g.advance(0.1, null, false); g.advance(0.02); const card = g.run.card, story = document.getElementById('card-story').textContent; g.cardGo(); g.advance(0.3, null, false); return { card, story, leg: g.run.leg, state: g.run.state, fuel: g.run.fuel }; });
      check('a wreck on stretch 3 starts stretch 3 again, not the whole trip', r.card === 'crash' && r.leg === 3 && r.state === 'drive' && r.fuel > 0.95 && /last stop/.test(r.story), JSON.stringify(r)); }
    { const far = await page.evaluate(() => { const g = __game; g.car.s += 4000; g.advance(0.05, null, false); g.startLeg(5, true); g.cars.forEach((x) => { x.s += 1e6; }); const seen = []; let k = 0; while (g.run.s1 - g.car.s > 1000 && k++ < 900) g.advance(0.1, () => { g.run.fuel = 1; }, false); for (let i = 0; i < 40 && g.run.s1 - g.car.s > 150; i++) { g.advance(0.5, () => { g.run.fuel = 1; }, false); g.advance(0.02, null, false); const v = g.homeNdc(); seen.push(Math.abs(v[0]) < 0.95 && Math.abs(v[1]) < 0.95 && v[3] > 0); } g.advance(0.02); return { left: g.run.s1 - g.car.s, on: seen.filter(Boolean).length, of: seen.length, tod: g.tod, togo: document.querySelector('#dist .tg').textContent }; });
      far.cans = await page.evaluate(() => __game.cans.length); check('last stretch: night, "to home", no fuel cans, and the porch light stays in view above the horizon over the final kilometre', far.tod > 0.9 && far.togo === ' to home' && far.cans === 0 && far.on >= far.of * 0.9, JSON.stringify(far)); }
    await page.evaluate(() => { const g = __game; g.startLeg(5, true); g.car.s = g.run.s1 - 900; g.cars.forEach((x) => { x.s += 1e6; }); g.advance(0.5); }); await shot(page, 'home-1-far');
    await page.evaluate(() => { const g = __game; while (g.run.s1 - g.car.s > 260) g.advance(0.1, () => { g.run.fuel = 1; }, false); g.advance(0.02); }); await shot(page, 'home-2-near');
    const p1 = await page.evaluate(() => { const g = __game; let k = 0; while (g.seq.run < 12 && k++ < 800) g.advance(0.05, () => { g.run.fuel = 1; }, false); g.advance(0.02); return { run: g.seq.run, L: g.seq.L, state: g.run.state, v: g.car.v }; }); await shot(page, 'home-3-running');
    const p2 = await page.evaluate(() => { const g = __game; let k = 0; while (g.seq.hug < 1 && k++ < 600) g.advance(0.05, null, false); g.advance(0.02); const a = g.people.dad.holder.getWorldPosition(new (g.camera.position.constructor)()), b = g.people.son.holder.position; return { hug: g.seq.hug, door: g.seq.door, sonOut: g.people.son.holder.visible, apart: Math.hypot(a.x - b.x, a.z - b.z), pose: [g.people.dad.cur, g.people.son.cur], state: g.run.state }; }); await shot(page, 'home-4-together');
    const hm = await page.evaluate(() => { const g = __game; let k = 0; while (g.run.state !== 'card' && k++ < 400) g.advance(0.1, null, false); g.advance(0.02); const t = (id) => document.getElementById(id).textContent; return { state: g.run.state, hug: g.seq.hug, title: t('card-title'), story: t('card-story'), btn: t('card-go'), kicker: t('card-kicker'), hint: !document.getElementById('hint').classList.contains('off'), leg: g.store.leg }; });
    check('home: he is already running down the drive before the car has stopped', p1.state === 'arrive' && p1.run >= 12 && p1.v > 0, JSON.stringify(p1));
    check('home: the door opens, the driver gets out, the two stand together (under 1 m apart) before any card', p2.state === 'arrive' && p2.door > 0.8 && p2.sonOut && p2.apart < 1 && p2.pose[0] === 'holding-both' && p2.pose[1] === 'holding-both', JSON.stringify(p2));
    check('home: then "Welcome home." — no steering hint on it, and the trip is marked finished', hm.state === 'card' && hm.hug > 2.2 && hm.title === 'Welcome home.' && hm.story.includes(LINES[4]) && hm.btn === 'Drive on' && !hm.hint && hm.leg === 1, JSON.stringify(hm)); await sleep(450); await shot(page, 'home-5-card');
    report.pressed.push('"Drive on" button'); await page.locator('#card-go').tap(); await sleep(100);
    const fr = await page.evaluate(() => { const g = __game; g.advance(8, null, false); g.advance(0.02); return { state: g.run.state, free: g.free, cars: g.cars.length, fuel: g.run.fuel, v: g.car.v, d: g.car.d }; });
    check('"Drive on": the open road afterwards — no traffic, no fuel to watch, back on the tarmac', fr.state === 'drive' && fr.free && fr.cars === 0 && fr.v > 15 && Math.abs(fr.d) < 6, JSON.stringify(fr));
    await context.close(); }

  // ---------- 5. every screen size
  // ---------- roadside of the open stretches, the mile signs, and what a slow phone drops first
  { const { context, page } = await open(browser, 390, 844, 'manual=1&nosound=1&dpr=1&nodemo=1&post=1', true);
    const rs = await page.evaluate(() => { const g = __game; g.cars.forEach((c) => { c.s += 1e6; }); const seen = { rail: 0, fence: 0, refl: 0, boards: 0 }; let k = 0, sign = null; while (g.run.state === 'drive' && k++ < 700) { g.advance(0.1, () => { g.run.fuel = 1; }, false); const sd = g.side; for (const n in seen) seen[n] = Math.max(seen[n], sd[n]); if (!sign && sd.miles[0] && Math.abs(sd.miles[0][0] - (g.car.s - g.run.s0) - 30) < 6) { sign = sd.miles; break; } } g.advance(0.02); return { seen, sign, miles: g.side.miles }; });
    check('open stretches have guardrail, fence, reflector posts and a billboard; two signs count the miles home, the second lower than the first', rs.seen.rail > 20 && rs.seen.fence > 20 && rs.seen.refl > 10 && rs.miles[0] && rs.miles[1] && rs.miles[0][1] < 212 && rs.miles[1][1] < rs.miles[0][1] && rs.miles[1][1] > 164, JSON.stringify(rs)); await shot(page, 'side-1-mile-sign');
    const bb = await page.evaluate(() => { const g = __game; let k = 0; while (!(g.side.boardAhead < 95) && g.run.state === 'drive' && k++ < 900) g.advance(0.1, () => { g.run.fuel = 1; }, false); g.advance(0.02); return g.side; }); await shot(page, 'side-2-billboard'); check('a billboard comes up along the way', bb.boards >= 1, JSON.stringify(bb));
    const q = await page.evaluate(() => __game.slow());
    check('slow phone: the glow pass is dropped first, then resolution and shadows step down', q[0][0] === true && q[0][1] === 0 && q[1][0] === false && q[1][1] === 0 && q[2][1] === 1 && q[4][1] === 3, JSON.stringify(q)); await shot(page, 'side-3-no-post');
    await context.close(); }
  for (const [name, w, h] of SIZES) { if (process.env.ONLY && !name.includes(process.env.ONLY)) continue; const { context, page } = await open(browser, w, h, 'manual=1&nosound=1&dpr=1&nodemo=1', w < 1100);
    const r = await page.evaluate(() => { __game.advance(6, (t) => { __game.car.target = Math.sin(t) * 3; }); const p = __game.probe(), W = innerWidth, H = innerHeight;
      const box = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; }; const sp = box('speed'), di = box('dist'), mu = box('mute');
      const inside = (b) => b.l >= 0 && b.t >= 0 && b.r <= W && b.b <= H; return { p, hud: inside(sp) && inside(di) && inside(mu), overlap: sp.r > di.l - 4, W, H }; });
    check(name + ': truck on screen, sensible size, HUD inside', r.p.x > 0.1 && r.p.x < 0.9 && r.p.y > 0.35 && r.p.y < 0.93 && r.p.w > 0.035 && r.p.w < 0.34 && r.hud && !r.overlap, `truck at ${(r.p.x * 100).toFixed(0)}%,${(r.p.y * 100).toFixed(0)}% width ${(r.p.w * 100).toFixed(0)}% of screen`);
    await shot(page, 'size-' + name);
    const c = await page.evaluate(() => { const g = __game; g.car.s = g.run.s1 - 120; g.car.target = 0; g.car.d = 0; for (let i = 0; i < 400 && g.run.state !== 'card'; i++) g.advance(0.1, null, false); g.advance(1.2); const W = innerWidth, H = innerHeight, b = document.getElementById('card-go').getBoundingClientRect(), t = document.getElementById('card-title').getBoundingClientRect(), p = g.probe(), sh = document.querySelector('.sheet').getBoundingClientRect(), px = p.x * W, py = p.y * H;
      return { state: g.run.state, kind: g.run.card, clear: !(px > sh.left && px < sh.right && py > sh.top && py < sh.bottom), btn: b.left >= 0 && b.right <= W && b.top >= 0 && b.bottom <= H && b.height >= 44, title: t.top >= 0 && t.bottom <= H, x: p.x, y: p.y }; });
    await sleep(450); await shot(page, 'card-' + name);
    check(name + ': arrival card fits, button reachable, truck in view at the pumps and not under the card', c.state === 'card' && c.kind === 'arrive' && c.clear && c.btn && c.title && c.x > 0.08 && c.x < 0.92 && c.y > 0.1 && c.y < 0.9, JSON.stringify(c));
    await context.close(); }

  check('console errors: 0', report.consoleErrors.length === 0, report.consoleErrors.slice(0, 3).join(' | '));
  check('page errors: 0', report.pageErrors.length === 0, report.pageErrors.slice(0, 3).join(' | '));
  check('nothing is fetched from outside the folder', report.externalRequests.length === 0, [...new Set(report.externalRequests)].slice(0, 3).join(' | '));
  const pass = report.checks.filter((c) => c.ok).length; report.summary = pass + '/' + report.checks.length;
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1)); console.log('\n' + report.summary + ' passed → qa/report.json');
  await browser.close(); srv.close(); process.exit(pass === report.checks.length ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
