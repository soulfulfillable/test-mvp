// opens the real Pages address through the session proxy: node qa/live.js → qa/live-390x844.png
const { chromium } = require('playwright'); const path = require('path');
(async () => { const u = new URL(process.env.HTTPS_PROXY || process.env.https_proxy);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'], proxy: { server: u.protocol + '//' + u.host, username: decodeURIComponent(u.username), password: decodeURIComponent(u.password) } });
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, ignoreHTTPSErrors: true })).newPage(); const errs = [], bad = [];
  pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); pg.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  pg.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  await pg.goto('https://soulfulfillable.github.io/test-mvp/sundown-drive/?t=' + Date.now(), { waitUntil: 'load', timeout: 60000 });
  await pg.waitForFunction(() => window.__ready, null, { timeout: 60000 }); await pg.waitForTimeout(5000);
  const st = await pg.evaluate(() => ({ frames: __game.frames, s: __game.car.s, v: __game.car.v }));
  await pg.screenshot({ path: path.join(__dirname, 'live-390x844.png') }); console.log(JSON.stringify(st), 'errors', errs, 'bad', bad); await b.close(); })();
