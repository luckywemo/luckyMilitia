// Crash repro: load the live (or local) game, deploy into a TDM match,
// then watch for a tab crash + track JS heap growth.
// node tools/crashprobe.cjs [url]
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL0 = process.argv[2] || 'https://luckymilitia.vercel.app';

(async () => {
  const br = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--window-size=1280,720',
      '--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc'],
    defaultViewport: { width: 1280, height: 720 }
  });
  const page = await br.newPage();
  page.on('error', e => { console.log('!!! PAGE CRASHED:', String(e)); process.exit(2); });
  page.on('pageerror', e => console.log('pageerror:', String(e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error') console.log('console.err:', m.text().slice(0, 160)); });

  await page.goto(URL0 + '/#shot=tdm.yard', { waitUntil: 'domcontentloaded', timeout: 60000 });
  console.log('page loaded — #shot auto-starts a TDM match');
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    if (await page.evaluate('!!window.__shotInfo').catch(() => false)) break;
    await sleep(1000);
  }

  for (let i = 0; i < 24; i++) { // ~4 min of watch
    await sleep(10000);
    const st = await page.evaluate(`(function(){ var s=__shotInfo(); return {s:s.state,bots:s.botsN,alive:s.alive,geo:s.geo,tex:s.tex,tris:s.tris,kills:s.kills,tk:s.tk,ek:s.ek,heap:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):0,lim:performance.memory?Math.round(performance.memory.jsHeapSizeLimit/1048576):0}; })()`).catch(e => ({ err: String(e).slice(0, 120) }));
    console.log(((Date.now() - t0) / 1000 | 0) + 's', JSON.stringify(st));
    if (st.err) { console.log('EVAL FAILED — page likely dead'); break; }
  }
  console.log('DONE — no crash observed');
  await br.close();
})().catch(e => { console.log('FATAL', String(e).slice(0, 300)); process.exit(1); });
