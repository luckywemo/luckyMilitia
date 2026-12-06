// Texture-leak bisect: counts every THREE texture construction with a stack
// fingerprint, runs a TDM match, prints the callers by frequency.
// node tools/texleak.cjs [url]
const puppeteer = require('puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL0 = process.argv[2] || 'http://localhost:8790';

(async () => {
  const br = await puppeteer.launch({
    executablePath: 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    headless: true, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--window-size=1280,720'],
    defaultViewport: { width: 1280, height: 720 }
  });
  const page = await br.newPage();
  page.on('pageerror', e => console.log('pageerror', String(e).slice(0, 150)));

  await page.evaluateOnNewDocument(`
    window.__texLog = {};
    window.__texHook = function (THREE) {
      ['Texture','CanvasTexture','DataTexture','VideoTexture','CompressedTexture'].forEach(function (k) {
        if (!THREE[k]) return; var O = THREE[k];
        THREE[k] = new Proxy(O, { construct: function (t, a) {
          var o = Reflect.construct(t, a);
          try { var s = (new Error().stack || '').split('\\n').slice(2, 5).join(' < '); window.__texLog[s] = (window.__texLog[s] || 0) + 1; } catch (e) {}
          return o;
        }});
      });
    };
    // hook the instant THREE appears
    var _t;
    Object.defineProperty(window, 'THREE', { configurable: true, get: function () { return _t; },
      set: function (v) { _t = v; if (v && v.Texture) window.__texHook(v); } });
  `);

  await page.goto(URL0 + '/#shot=tdm.yard', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(40000);
  const log = await page.evaluate('window.__texLog');
  const info = await page.evaluate('window.__shotInfo ? __shotInfo().tex : -1');
  console.log('tex now:', info);
  const rows = Object.entries(log).sort((a, b) => b[1] - a[1]).slice(0, 20);
  rows.forEach(r => console.log(String(r[1]).padStart(5), r[0].slice(0, 180)));
  await br.close();
})().catch(e => { console.log('FATAL', String(e).slice(0, 300)); process.exit(1); });
