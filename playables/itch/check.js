// itch.io check: each package unzipped and served on its own origin, played inside a cross-origin iframe
// (itch embeds games from html-classic.itch.zone). Off Playgama the Bridge must fall back to its mock platform:
// no ad buttons, no world board, saves in localStorage, zero console errors. Also renders the 630x500 covers.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = __dirname, WORK = process.argv[2] || '/tmp/itchcheck';
const results = []; const check = (n, ok, d) => { results.push({ n, ok: !!ok, d }); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  — ' + d : '')); };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.png': 'image/png', '.md': 'text/plain', '.svg': 'image/svg+xml' };
function serve(dir) { return new Promise((res) => { const s = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split('?')[0].split('#')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }); s.listen(0, '127.0.0.1', () => res(s)); }); }
async function framed(browser, gameUrl, w, h) {
  const parentDir = fs.mkdtempSync(path.join(WORK, 'parent-')); const parent = await serve(parentDir);
  const ctx = await browser.newContext({ viewport: { width: w + 40, height: h + 40 }, hasTouch: true });
  const page = await ctx.newPage(); const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', (e) => errs.push(String(e)));
  const html = `<!doctype html><body style="margin:20px;background:#333"><iframe id="g" src="${gameUrl}" width="${w}" height="${h}" style="border:0" allow="autoplay; fullscreen"></iframe>`;
  fs.writeFileSync(path.join(parentDir, 'index.html'), html);
  await page.goto('http://127.0.0.1:' + parent.address().port + '/index.html');
  const frame = () => page.frames().find((f) => f.url().startsWith(gameUrl.split('#')[0]));
  await page.waitForFunction(() => true); for (let i = 0; i < 50 && !(frame() && await frame().evaluate(() => !!window.__game).catch(() => false)); i++) await page.waitForTimeout(100);
  return { ctx, page, frame, errs, parent };
}
(async () => {
  fs.rmSync(WORK, { recursive: true, force: true }); fs.mkdirSync(WORK, { recursive: true });
  const docs = path.join(ROOT, '../../docs/itch'), shots = path.join(ROOT, 'shots'); fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  for (const [game, zip] of [['molemash', 'molemash.zip'], ['coloring', 'coloring.zip'], ['sudoku', 'sudoku.zip']]) {
    const dir = path.join(WORK, game); fs.mkdirSync(dir); execSync(`unzip -q ${path.join(docs, zip)} -d ${dir}`);
    const srv = await serve(dir), url = `http://127.0.0.1:${srv.address().port}/index.html#debug`;
    const { ctx, page, frame, errs } = await framed(browser, url, 450, 800);
    const f = frame(); if (!f) { console.log('frames:', page.frames().map((x) => x.url()).join(' , ')); }
    const plat = await f.evaluate(() => window.bridge && window.bridge.platform.id);
    check(`${game}: Bridge runs on its mock platform inside the iframe`, plat === 'mock', plat);
    check(`${game}: no rewarded ads offered`, await f.evaluate(() => !window.bridge.advertisement.isRewardedSupported));
    if (game === 'molemash') {
      check('molemash: opens straight into level 1', await f.evaluate(() => window.__game.state === 1 && window.__game.level === 1));
      const box = await page.locator('#g').boundingBox();
      await page.mouse.click(box.x + 225, box.y + 500); await page.waitForTimeout(300);
      await f.evaluate(() => { window.__game.setScore(17); window.__game.gameOver('hearts'); }); await page.waitForTimeout(800);
      const o = await f.evaluate(() => ({ panel: !document.getElementById('over-panel').classList.contains('hidden'), cont: !document.getElementById('continue-btn').classList.contains('hidden'), world: !document.getElementById('world-title').classList.contains('hidden'), signin: !document.getElementById('signin-btn').classList.contains('hidden'), ls: Object.keys(localStorage).length }));
      check('molemash: results panel without continue-ad, world board or sign-in', o.panel && !o.cont && !o.world && !o.signin, JSON.stringify(o));
      check('molemash: progress saved in localStorage through the Bridge', o.ls > 0, 'keys ' + o.ls);
      await page.screenshot({ path: path.join(shots, 'molemash-iframe-over.png') });
      await page.reload(); await page.waitForTimeout(1500);
      const best = await frame().evaluate(() => window.__game && window.__game.store.progress.best).catch(() => null);
      check('molemash: best score survives a reload', best === 17, String(best));
    } else if (game === 'sudoku') {
      await page.waitForTimeout(500);
      check('sudoku: opens straight into level 1, a 9×9 board (v1.3.0)', await f.evaluate(() => window.__game.state === 1 && window.__game.level === 1 && window.__game.N === 9));
      check('sudoku: no "Hint (ad)" button', await f.evaluate(() => document.getElementById('hint-btn').classList.contains('hidden')));
      // first touch by a real click on an empty cell, then five right numbers through the game's own select/enter
      const box = await page.locator('#g').boundingBox();
      const c0 = await f.evaluate(() => { const g = window.__game; for (let i = 0; i < 81; i++) if (!g.given[i] && !g.cells[i]) return g.cellRect(i); });
      await page.mouse.click(box.x + c0.x, box.y + c0.y); await page.waitForTimeout(300);
      const placed = await f.evaluate(() => { const g = window.__game; let k = 0; for (let i = 0; i < 81 && k < 5; i++) if (!g.given[i] && !g.cells[i]) { g.select(i); g.enter(g.solution[i]); if (g.cells[i] === g.solution[i]) k++; } return { k, mistakes: g.mistakes, sel: g.sel }; });
      check('sudoku: a click selects a cell and numbers go in without a mistake', placed.k === 5 && placed.mistakes === 0, JSON.stringify(placed));
      await page.screenshot({ path: path.join(shots, 'sudoku-iframe-play.png') });
      await f.evaluate(() => { const g = window.__game; for (let i = 0; i < 81; i++) if (!g.given[i] && g.cells[i] !== g.solution[i]) { g.select(i); g.enter(g.solution[i]); } });
      await page.waitForTimeout(1800);
      const s = await f.evaluate(() => ({ won: window.__game.won, cleared: window.__game.store.progress.cleared, cont: !document.getElementById('continue-btn').classList.contains('hidden'), ls: Object.keys(localStorage).length }));
      check('sudoku: level 1 solved, saved in localStorage through the Bridge, no continue-ad', !!s.won && s.cleared >= 1 && !s.cont && s.ls > 0, JSON.stringify(s));
      await page.screenshot({ path: path.join(shots, 'sudoku-iframe-solved.png') });
      await page.reload(); await page.waitForTimeout(1800);
      const lv = await frame().evaluate(() => window.__game && window.__game.level).catch(() => null);
      check('sudoku: after a reload it opens level 2', lv === 2, String(lv));
    } else {
      await page.waitForTimeout(500);
      // v1.7.0 opens straight into a picture (first visit: the first one), so the gallery is one tap away
      check('coloring: opens straight into a picture (v1.7.0)', await f.evaluate(() => !window.__game.home && !!window.__game.cur && window.__game.cur.pic.id === window.__game.PICS[0].id));
      await f.evaluate(() => window.__game.goHome()); await page.waitForTimeout(500);
      check('coloring: gallery shows, no "Unlock now (ad)" button', await f.evaluate(() => window.__game.home && !document.getElementById('unlock-btn')));
      await f.evaluate(() => window.__game.open(window.__game.PICS[0].id)); await page.waitForTimeout(500);
      await f.evaluate(() => { const g = window.__game, rg = g.cur.pic.rg; for (let i = 0; i < 12 && i < rg.length; i++) { g.select(rg[i].c - 1); g.tap(i); } });
      await page.waitForTimeout(900);
      const c = await f.evaluate(() => ({ filled: window.__game.cur.filled.size, boost: !document.getElementById('boost-btn').classList.contains('hidden'), ls: Object.keys(localStorage).length, id: window.__game.cur.pic.id }));
      check('coloring: painting works, no "Fill this color (ad)" button', c.filled > 0 && !c.boost, JSON.stringify(c));
      await page.screenshot({ path: path.join(shots, 'coloring-iframe-play.png') });
      await f.evaluate(() => window.__game.saveStore && window.__game.saveStore(['progress'])); await page.waitForTimeout(500);
      await page.reload(); await page.waitForTimeout(1800);
      const kept = await frame().evaluate((id) => { const s = window.__game.store.progress; return JSON.stringify(s).length; }, c.id).catch(() => 0);
      const filledAfter = await frame().evaluate((id) => { window.__game.open(id); return window.__game.cur.filled.size; }, c.id).catch(() => -1);
      check('coloring: painted pieces survive a reload', filledAfter === c.filled, `${c.filled} → ${filledAfter}`);
    }
    check(`${game}: zero console errors in the itch-style iframe`, errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close();
    // 630x500 itch cover from the game's own cover mode
    const cctx = await browser.newContext({ viewport: { width: 630, height: 500 }, deviceScaleFactor: 2 });
    const cp = await cctx.newPage(); await cp.goto(`http://127.0.0.1:${srv.address().port}/index.html#debug&cover`); await cp.waitForTimeout(1500);
    await cp.screenshot({ path: path.join(shots, game + '-cover-630x500.png'), clip: { x: 0, y: 0, width: 630, height: 500 }, scale: 'css' });
    await cctx.close();
    if (game === 'sudoku') {
      // listing screenshots straight from the itch build (mock platform = what itch players see): docs/itch/sudoku/screenshot-1..5.png
      const out = path.join(docs, 'sudoku'); fs.mkdirSync(out, { recursive: true });
      fs.copyFileSync(path.join(shots, 'sudoku-cover-630x500.png'), path.join(out, 'cover-630x500.png'));
      const base = `http://127.0.0.1:${srv.address().port}/index.html#debug`;
      const fill = (n) => { const g = window.__game; let k = 0, last = -1; for (let i = 0; i < g.N * g.N && k < n; i++) if (!g.given[i] && !g.cells[i]) { g.select(i); g.enter(g.solution[i]); k++; last = i; } return last; };
      const open = async (w, h) => { const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }); const p = await c.newPage(); const e = []; p.on('console', (m) => { if (m.type() === 'error') e.push(m.text()); }); p.on('pageerror', (x) => e.push(String(x))); await p.goto(base); await p.waitForFunction(() => window.__game && window.__game.state === 1, null, { timeout: 15000 }); await p.waitForTimeout(400); return { c, p, e }; };
      let errsS = 0;
      { const { c, p, e } = await open(390, 844); await p.evaluate(fill, 9); await p.evaluate(() => { const g = window.__game; for (let i = 80; i >= 0; i--) if (!g.given[i] && !g.cells[i]) { g.select(i); break; } }); await p.waitForTimeout(500); await p.screenshot({ path: path.join(out, 'screenshot-1.png') });
        await p.evaluate(() => { const g = window.__game; g.toggleNotes(); let k = 0; for (let i = 80; i >= 0 && k < 4; i--) if (!g.given[i] && !g.cells[i]) { g.select(i); g.enter(g.solution[i]); const o = g.solution[i] % 9 + 1; if (!g.clashes || true) g.enter(o); k++; } }); await p.waitForTimeout(400); await p.screenshot({ path: path.join(out, 'screenshot-2.png') });
        await p.evaluate(() => { const g = window.__game; g.toggleNotes(); for (let i = 0; i < 81; i++) if (!g.given[i] && g.cells[i] !== g.solution[i]) { g.select(i); g.enter(g.solution[i]); } }); await p.waitForTimeout(1900); await p.screenshot({ path: path.join(out, 'screenshot-3.png') });
        await p.evaluate(() => window.__game.startSmall(6)); await p.waitForTimeout(500); await p.evaluate(fill, 5); await p.waitForTimeout(400); await p.screenshot({ path: path.join(out, 'screenshot-4.png') }); errsS += e.length; await c.close(); }
      { const { c, p, e } = await open(844, 390); await p.evaluate(fill, 12); await p.waitForTimeout(500); await p.screenshot({ path: path.join(out, 'screenshot-5.png') }); errsS += e.length; await c.close(); }
      check('sudoku: five listing screenshots captured from the itch build, zero console errors', errsS === 0, 'errors ' + errsS);
    }
    srv.close();
  }
  await browser.close();
  const fail = results.filter((r) => !r.ok).length;
  fs.writeFileSync(path.join(ROOT, 'check-report.json'), JSON.stringify({ when: new Date().toISOString(), results }, null, 1));
  console.log(`\n${results.length - fail} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
