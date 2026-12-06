/* Multiplayer relay endpoint for QUICKMATCH.
 *
 *   ''            -> same origin (localhost:8787 dev, LAN, or a full-stack host
 *                    that serves the game AND /ws together — e.g. Docker/Railway)
 *   'wss://…/ws'  -> point the static deploy (Vercel) at a separately hosted relay.
 *                    Example: 'wss://luckymilitia-mp.onrender.com/ws'
 *
 * WebSockets ignore same-origin policy, so the page can live on Vercel while the
 * relay runs on Railway/Render/fly.io — no CORS config needed.
 */
window.LM_WS = 'wss://luckymilitia.onrender.com/ws'; // Render-hosted relay — static deploys (Vercel) reach MP through this
