// Watch any mode live: node tools/modewatch.cjs <mode>.<map> <secs>
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const mm = process.argv[2] || 'tdm.yard';
  const secs = parseInt(process.argv[3] || '45', 10);
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--window-size=1280,720'],
    defaultViewport: { width: 1280, height: 720 }
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + String(e).slice(0, 200)));
  await page.goto('http://localhost:8787/#shot=' + mm, { waitUntil: 'domcontentloaded', timeout: 90000 });
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) {
    await new Promise(r => setTimeout(r, 3000));
    const s = await page.evaluate(() => window.__shotInfo ? window.__shotInfo() : null).catch(() => null);
    const el = ((Date.now() - t0) / 1000).toFixed(1);
    if (!s) { console.log(el + 's  (no info yet)'); continue; }
    let extra = '';
    if (s.mode === 'tdm' || s.mode === 'kc' || s.mode === 'ffa' || s.mode === 'dom') extra = ' tk=' + s.tk + ' ek=' + s.ek;
    if (s.mode === 'duel' || s.mode === 'gungame') extra = ' k=' + s.kills + ' ek=' + s.ek;
    if (s.mode === 'hardpoint') extra = ' hill=' + s.hpPts + '/' + s.hpRed;
    if (s.mode === 'ctf' && s.ctf) extra = ' caps=' + s.tk + '-' + s.ek + ' carr=' + s.ctf.bc + '/' + s.ctf.rc;
    if (s.mode === 'waves' || s.mode === 'infected' || s.mode === 'ops') extra = ' wave=' + s.wave + ' deaths=' + s.deaths;
    if (s.mode === 'practice') extra = ' hits=' + s.prac;
    if (s.msn) extra += ' msn=' + s.msn.id + '/w' + s.msn.wave + '/s' + s.msn.stage;
    console.log(el + 's  ' + s.state + ' alive=' + s.alive + '/' + s.botsN + ' hp=' + s.hp + ' rsp=' + s.respawn + extra + ' drops=' + (s.drops==null?'?':s.drops) + ' t=' + s.t);
    if (s.state === 'over') break;
  }
  if (errs.length) console.log('ERRS', errs.slice(0, 6).join(' | '));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
