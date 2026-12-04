// Headless UI overlay QA at phone viewports:
//   node tools/uishot.cjs <overlay> [W] [H] [out.png]
// overlay: intro|tutdone|end|pause|score|acct|boot|lobby
// Measures whether each card's content fits the viewport (no clipping) and screenshots it.
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const which = process.argv[2] || 'intro';
  const W = parseInt(process.argv[3] || '390', 10);
  const H = parseInt(process.argv[4] || '844', 10);
  const out = process.argv[5] || `C:/Users/H/AppData/Local/Temp/ui_${which}_${W}x${H}.png`;
  const SEL = {
    intro: '#introOverlay', tutdone: '#tutDoneOverlay', end: '#endOverlay',
    pause: '#pauseOverlay', score: '#scoreOverlay', acct: '#acctOverlay',
    boot: '#bootOverlay', lobby: '#startOverlay',
  };
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--hide-scrollbars'],
    defaultViewport: { width: W, height: H, isMobile: true, hasTouch: true }
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + String(e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  await page.goto('http://localhost:8787/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await new Promise(r => setTimeout(r, 4000));
  const rep = await page.evaluate((which, SEL) => {
    const sel = SEL[which];
    // hide every overlay, force-show only the target
    ['#introOverlay', '#tutDoneOverlay', '#endOverlay', '#pauseOverlay', '#scoreOverlay',
      '#acctOverlay', '#bootOverlay', '#startOverlay', '#pmOverlay', '#deathOverlay'].forEach(s => {
      const el = document.querySelector(s); if (el) el.style.display = 'none';
    });
    const el = document.querySelector(sel);
    if (!el) return { err: 'no element ' + sel };
    el.style.display = (which === 'boot' || which === 'lobby') ? 'block' : 'flex';
    // let layout settle via rAF
    return new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => {
      const card = el.querySelector('.introCard,.card,.acctCard,.lobbyShell,#scoreCard,#bootOverlay') || el;
      const cr = card.getBoundingClientRect();
      // find the lowest interactive element inside the card
      let lowest = null, lowY = -1;
      card.querySelectorAll('button,a,input,[class*=Btn]').forEach(b => {
        const r = b.getBoundingClientRect();
        if (r.bottom > lowY && r.height > 0) { lowY = r.bottom; lowest = b.id || b.className || b.textContent.trim().slice(0, 24); }
      });
      // does the card's own scrollable content actually scroll?
      const scroller = card.querySelector('.introBody') || (card.scrollHeight > card.clientHeight ? card : null);
      res({
        cardH: Math.round(cr.height), cardTop: Math.round(cr.top), cardBot: Math.round(cr.bottom),
        vh: window.innerHeight,
        scrollH: card.scrollHeight, clientH: card.clientHeight,
        bodyScrollH: scroller ? scroller.scrollHeight : 0, bodyClientH: scroller ? scroller.clientHeight : 0,
        clipped: cr.bottom > window.innerHeight + 1 || cr.top < -1,
        lowestBtn: lowest, lowestBtnY: Math.round(lowY),
        btnVisible: lowY <= window.innerHeight,
      });
    })));
  }, which, SEL);
  console.log('REP', JSON.stringify(rep));
  if (out !== 'none') await page.screenshot({ path: out });
  if (errs.length) console.log('ERRS', errs.slice(0, 8).join('\n  '));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
