// quick look: node qa/shot.js [w h name seconds query]  → qa/<name>.png  (manual clock; headless WebGL is slow)
const http = require('http'), fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'); const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.png': 'image/png', '.glb': 'model/gltf-binary' };
const [w, h, name, secs, query] = [+(process.argv[2] || 390), +(process.argv[3] || 844), process.argv[4] || 'look', +(process.argv[5] || 3), process.argv[6] || ''];
(async () => {
  const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(0);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const pg = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true })).newPage(); const errs = [];
  pg.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text().slice(0, 300)); }); pg.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
  await pg.goto(`http://127.0.0.1:${srv.address().port}/?manual=1&nosound=1&dpr=1${query}`);
  await pg.waitForFunction(() => window.__ready, null, { timeout: 60000 }).catch((e) => errs.push('never ready'));
  const t0 = Date.now(); await pg.waitForTimeout(+(process.env.WAIT || 0)); const st = await pg.evaluate((s) => { window.__br = __game.bridgeReady; __game.advance(s); const c = __game.car; return { s: c.s, v: c.v, d: c.d, slip: c.slip, aLat: c.aLat, br: window.__br, calls: __game.renderer.info.render.calls, tris: __game.renderer.info.render.triangles }; }, secs).catch((e) => ({ err: String(e) }));
  if (process.env.SCRIPT) console.log(JSON.stringify(await pg.evaluate(process.env.SCRIPT)));
  await pg.screenshot({ path: path.join(__dirname, name + '.png') }); console.log(JSON.stringify(st), 'advance ms', Date.now() - t0, errs.filter((e) => !/ReadPixels/.test(e)));
  await b.close(); srv.close();
})();
