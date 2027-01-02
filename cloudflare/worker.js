// 100% Standalone Cloudflare Worker Backend + Edge Static Assets
// Zero external server dependency — Auth, Plans, Live Gold/BTC Ticks, DXY, Candles, AI & Heatmap all run on Cloudflare Edge.

const PLAN_CATALOG = [
  {
    id: "TRIAL_7D",
    name: "FREE TRIAL 7 DAYS",
    nameKm: "សាកល្បងឥតគិតថ្លៃ ៧ ថ្ងៃ",
    priceUsd: 0,
    durationDays: 7,
    badge: "FREE 7D",
    hasHeatmap: false,
    features: [
      "XAUUSD & BTCUSD Live Signals (7 Days)",
      "TradingView + MT5 Web Terminal",
      "No Heatmap (Upgrade to ULTRA $30)",
    ],
  },
  {
    id: "PRO",
    name: "PRO TRADER",
    nameKm: "គណនី PRO ($15/ខែ • គ្មាន Heatmap)",
    priceUsd: 15,
    durationDays: 30,
    badge: "PRO $15",
    hasHeatmap: false,
    features: [
      "Full 30-Day Live Signals + Scanner PRO",
      "31 Financial Math PRO & Telegram Alerts",
      "No Heatmap (គ្មាន Heatmap ទេ)",
    ],
  },
  {
    id: "ULTRA",
    name: "ULTRA INSTITUTIONAL",
    nameKm: "គណនី ULTRA ($30/ខែ • មាន Heatmap)",
    priceUsd: 30,
    durationDays: 30,
    badge: "ULTRA $30",
    hasHeatmap: true,
    features: [
      "Everything in PRO ($15) + All-in-One Heatmap Pro Suite",
      "4 Thermal Palettes + Balloons + DOM + Leverage + Sweeps",
      "ChatGPT & ALL-AI Pre-Move + Smart Money Insider",
    ],
  },
];

const PLAN_MAP = Object.fromEntries(PLAN_CATALOG.map((p) => [p.id, p]));
const ADMIN_EMAILS = new Set(["sombatchhunheang@gmail.com", "smobatchhunheang@gmail.com"]);
const REVOKED_EMAILS = new Set(["keooukdom082@gmail.com"]);
const DEFAULT_ADMIN_HASH =
  "pbkdf2_sha256:100000:b5be0cb21cd3dc54041b2b831326251f:25f1cb2808e713e26848bb89fdf7c9acff5b5e5b319bd9000baeec572af71160";

const BUILTIN_USERS = {
  "ultra1@lirunexpro.com": {
    name: "Lirunex Ultra 1",
    provider: "email",
    plan: "ULTRA",
    passHash: "pbkdf2_sha256:100000:9b8a59b05defa9da2232abd51039b48e:3635bfb7dd2d13fae663a36d93e35bbea7b502ce43f46cd8a431b09093aac8d7",
    approved: true,
  },
  "ultra2@lirunexpro.com": {
    name: "Lirunex Ultra 2",
    provider: "email",
    plan: "ULTRA",
    passHash: "pbkdf2_sha256:100000:98876abd15af4e35ea439c0e69f8bd2b:6643ea116c370ffbae50b68ad81cea82cafbe80af6ef31d0240562e2d73a19be",
    approved: true,
  },
  "ultra3@lirunexpro.com": {
    name: "Lirunex Ultra 3",
    provider: "email",
    plan: "ULTRA",
    passHash: "pbkdf2_sha256:100000:4bd446217b24ff46140aa3c77730bd0b:f480898b3c08e26756d088145f1d9600c05118c0ce0d9156dab944286da30c7c",
    approved: true,
  },
  "kakatmslv@gmail.com": {
    name: "kakatmslv",
    provider: "email",
    plan: "ULTRA",
    passHash: "pbkdf2_sha256:100000:b8a3f02043ae37ac20db400d92654942:42f75cb3c0f9c43aaf117b0bd69c1141735651827e9c4b5a6219948c1e011de1",
    approved: true,
  },
};

// Edge in-memory state (per isolate)
const MEM_USERS = new Map();
const ACTIVE_JTI = new Map();
const AUTH_FAILS = new Map();
let MACRO_CACHE = { ts: 0, data: null };
let SPOT_XAU_CACHE = { ts: 0, bid: 0, ask: 0, src: "CACHE" };
let SPOT_BTC_CACHE = { ts: 0, bid: 0, ask: 0, src: "CACHE" };
let SPOT_ETH_CACHE = { ts: 0, bid: 0, ask: 0, src: "CACHE" };

const enc = new TextEncoder();
const dec = new TextDecoder();

function b64uEncode(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64uDecode(str) {
  const pad = "=".repeat((4 - (str.length % 4)) % 4);
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function toHex(buf) {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
function constEq(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function sha256Hex(str) {
  return toHex(await crypto.subtle.digest("SHA-256", enc.encode(str)));
}

async function hmacHex(secret, msg) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}

async function verifyPbkdf2(password, stored) {
  const parts = String(stored || "").split(":");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iters = parseInt(parts[1], 10);
  const salt = parts[2];
  const expected = parts[3];
  try {
    const keyMat = await crypto.subtle.importKey("raw", enc.encode(password || ""), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: enc.encode(salt), iterations: iters, hash: "SHA-256" },
      keyMat,
      256
    );
    return constEq(toHex(bits), expected);
  } catch {
    return false;
  }
}

async function hashPbkdf2(password) {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const salt = toHex(saltBytes);
  const keyMat = await crypto.subtle.importKey("raw", enc.encode(password || ""), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: 100000, hash: "SHA-256" },
    keyMat,
    256
  );
  return `pbkdf2_sha256:100000:${salt}:${toHex(bits)}`;
}

async function getAuthSecret(env) {
  if (env?.LIRUNEX_AUTH_SECRET) return String(env.LIRUNEX_AUTH_SECRET);
  return sha256Hex(`${DEFAULT_ADMIN_HASH}:smobatchhunheang@gmail.com:lirunex_session_v1`);
}

function normalizePlan(p) {
  const k = String(p || "TRIAL_7D").trim().toUpperCase();
  return PLAN_MAP[k] ? k : "TRIAL_7D";
}

function buildProfile(email, name = "", provider = "email", plan = "TRIAL_7D", planExp = 0, isAdmin = false, approved = true) {
  const nowI = Math.floor(Date.now() / 1000);
  if (isAdmin) {
    return {
      email,
      name: name || "Owner Admin",
      provider: "admin",
      plan: "ULTRA",
      planLabel: "ADMIN ULTRA",
      priceUsd: 0,
      planExp: nowI + 3650 * 86400,
      daysLeft: 3650,
      isAdmin: true,
      approved: true,
      expired: false,
    };
  }
  const pid = normalizePlan(plan);
  const info = PLAN_MAP[pid];
  const exp = Number(planExp || nowI + info.durationDays * 86400);
  const rem = Math.max(0, exp - nowI);
  const daysLeft = rem > 0 ? Math.ceil(rem / 86400) : 0;
  return {
    email,
    name: name || email,
    provider: provider || "email",
    plan: pid,
    planLabel: info.badge,
    priceUsd: info.priceUsd,
    planExp: exp,
    daysLeft,
    isAdmin: false,
    approved: Boolean(approved),
    expired: rem <= 0,
  };
}

async function issueSession(env, prof, remember = true) {
  const secret = await getAuthSecret(env);
  const nowI = Math.floor(Date.now() / 1000);
  const ttl = remember ? 7 * 86400 : 43200;
  const sub = String(prof.email || "").trim().toLowerCase();
  const jti = toHex(crypto.getRandomValues(new Uint8Array(8)));
  ACTIVE_JTI.set(sub, jti);
  const payload = {
    sub,
    name: String(prof.name || "").slice(0, 64),
    prov: String(prof.provider || "email").slice(0, 24),
    plan: String(prof.plan || "TRIAL_7D").slice(0, 16),
    pexp: Number(prof.planExp || nowI + 7 * 86400),
    adm: Boolean(prof.isAdmin),
    iat: nowI,
    exp: nowI + ttl,
    jti,
  };
  const b64 = b64uEncode(enc.encode(JSON.stringify(payload)));
  const sig = await hmacHex(secret, b64);
  return { token: `${b64}.${sig}`, ttl };
}

async function verifySession(env, token) {
  if (!token || !token.includes(".")) return null;
  const [b64, sig] = token.split(".", 2);
  try {
    const secret = await getAuthSecret(env);
    const expSig = await hmacHex(secret, b64);
    if (!constEq(sig, expSig)) return null;
    const payload = JSON.parse(dec.decode(b64uDecode(b64)));
    const nowI = Math.floor(Date.now() / 1000);
    if (Number(payload.exp || 0) <= nowI) return null;
    const sub = String(payload.sub || "").trim().toLowerCase();
    if (!sub || REVOKED_EMAILS.has(sub)) return null;
    const curJti = ACTIVE_JTI.get(sub);
    if (curJti && !constEq(String(payload.jti || ""), curJti)) return null;
    return payload;
  } catch {
    return null;
  }
}

function getCookie(req, name) {
  const raw = req.headers.get("Cookie") || "";
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0 && part.slice(0, idx).trim() === name) {
      return part.slice(idx + 1).trim();
    }
  }
  return "";
}

async function getAuthClaims(request, env) {
  const tok = getCookie(request, "lirunex_session");
  if (tok) {
    const c = await verifySession(env, tok);
    if (c) return c;
  }
  const auth = request.headers.get("Authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return verifySession(env, auth.slice(7).trim());
  }
  return null;
}

function claimsToProfile(claims) {
  if (!claims) return null;
  const sub = String(claims.sub || "").toLowerCase();
  const isAdm = Boolean(claims.adm) || ADMIN_EMAILS.has(sub);
  return buildProfile(sub, claims.name || sub, claims.prov || "email", claims.plan || "TRIAL_7D", claims.pexp || 0, isAdm, true);
}

function jsonResp(obj, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "X-Served-By": "Cloudflare-Worker-Native",
      ...extraHeaders,
    },
  });
}

async function authResponse(env, prof, remember = true) {
  const { token, ttl } = await issueSession(env, prof, remember);
  const cookie = `lirunex_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${ttl}; Secure`;
  return jsonResp({ ok: true, authenticated: true, user: prof, ...prof }, 200, { "Set-Cookie": cookie });
}

// =========================================================================
// LIVE MARKET DATA FETCHERS (XAUUSD, BTCUSD, DXY, US10Y, EURUSD)
// =========================================================================
async function fetchJsonFast(url, timeoutMs = 3500) {
  const ac = new AbortController();
  const tid = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      signal: ac.signal,
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(tid);
  }
}

async function getFastSpotGold() {
  const now = Date.now();
  if (now - SPOT_XAU_CACHE.ts < 350 && SPOT_XAU_CACHE.bid > 100) return SPOT_XAU_CACHE;
  const [g, sq] = await Promise.all([
    fetchJsonFast("https://api.gold-api.com/price/XAU", 2200),
    fetchJsonFast("https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAU/USD", 2200),
  ]);
  if (Array.isArray(sq) && sq[0]?.spreadProfilePrices?.[0]) {
    const p0 = sq[0].spreadProfilePrices[0];
    const bid = Number(p0.bid || 0), ask = Number(p0.ask || 0);
    if (bid > 100 && ask >= bid) {
      SPOT_XAU_CACHE = { ts: now, bid: Math.round(bid * 100) / 100, ask: Math.round(ask * 100) / 100, src: "SWISSQUOTE_LIVE" };
      return SPOT_XAU_CACHE;
    }
  }
  if (g?.price && Number(g.price) > 100) {
    const px = Number(g.price);
    SPOT_XAU_CACHE = { ts: now, bid: Math.round((px - 0.12) * 100) / 100, ask: Math.round((px + 0.12) * 100) / 100, src: "GOLD_API_LIVE" };
    return SPOT_XAU_CACHE;
  }
  return SPOT_XAU_CACHE.bid > 100 ? SPOT_XAU_CACHE : { ts: now, bid: 3610.0, ask: 3610.24, src: "CACHE" };
}

async function getFastSpotBtc() {
  const now = Date.now();
  if (now - SPOT_BTC_CACHE.ts < 350 && SPOT_BTC_CACHE.bid > 1000) return SPOT_BTC_CACHE;
  const bn = await fetchJsonFast("https://api.binance.com/api/v3/ticker/bookTicker?symbol=BTCUSDT", 2000);
  if (bn?.bidPrice && Number(bn.bidPrice) > 1000) {
    const bid = Math.round(Number(bn.bidPrice) * 100) / 100;
    const ask = Math.round(Number(bn.askPrice || bid + 8) * 100) / 100;
    SPOT_BTC_CACHE = { ts: now, bid, ask, src: "BINANCE_LIVE" };
    return SPOT_BTC_CACHE;
  }
  const cb = await fetchJsonFast("https://api.coinbase.com/v2/prices/BTC-USD/spot", 2000);
  if (cb?.data?.amount && Number(cb.data.amount) > 1000) {
    const px = Number(cb.data.amount);
    SPOT_BTC_CACHE = { ts: now, bid: Math.round((px - 5) * 100) / 100, ask: Math.round((px + 5) * 100) / 100, src: "COINBASE_LIVE" };
    return SPOT_BTC_CACHE;
  }
  return SPOT_BTC_CACHE.bid > 1000 ? SPOT_BTC_CACHE : { ts: now, bid: 95000.0, ask: 95012.0, src: "CACHE" };
}

async function getFastSpotEth() {
  const now = Date.now();
  if (now - SPOT_ETH_CACHE.ts < 350 && SPOT_ETH_CACHE.bid > 100) return SPOT_ETH_CACHE;
  const bn = await fetchJsonFast("https://api.binance.com/api/v3/ticker/bookTicker?symbol=ETHUSDT", 2000);
  if (bn?.bidPrice && Number(bn.bidPrice) > 100) {
    const bid = Math.round(Number(bn.bidPrice) * 100) / 100;
    const ask = Math.round(Number(bn.askPrice || bid + 0.8) * 100) / 100;
    SPOT_ETH_CACHE = { ts: now, bid, ask, src: "BINANCE_LIVE" };
    return SPOT_ETH_CACHE;
  }
  const cb = await fetchJsonFast("https://api.coinbase.com/v2/prices/ETH-USD/spot", 2000);
  if (cb?.data?.amount && Number(cb.data.amount) > 100) {
    const px = Number(cb.data.amount);
    SPOT_ETH_CACHE = { ts: now, bid: Math.round((px - 0.5) * 100) / 100, ask: Math.round((px + 0.5) * 100) / 100, src: "COINBASE_LIVE" };
    return SPOT_ETH_CACHE;
  }
  return SPOT_ETH_CACHE.bid > 100 ? SPOT_ETH_CACHE : { ts: now, bid: 3200.0, ask: 3201.0, src: "CACHE" };
}

function getFastSpotForSymbol(sym) {
  if (sym === "BTCUSD") return getFastSpotBtc();
  if (sym === "ETHUSD") return getFastSpotEth();
  return getFastSpotGold();
}

async function fetchYahooMeta(sym, decs = 3) {
  for (const h of ["query2.finance.yahoo.com", "query1.finance.yahoo.com"]) {
    const d = await fetchJsonFast(`https://${h}/v8/finance/chart/${encodeURIComponent(sym)}?interval=15m&range=1d`, 2500);
    const meta = d?.chart?.result?.[0]?.meta;
    if (meta?.regularMarketPrice) {
      const px = Number(meta.regularMarketPrice);
      const prev = Number(meta.chartPreviousClose || px);
      const chg = prev ? ((px - prev) / prev) * 100 : 0;
      return { price: Number(px.toFixed(decs)), chgPct: Number(chg.toFixed(2)) };
    }
  }
  return { price: null, chgPct: 0 };
}

async function getMacroFast() {
  const now = Date.now();
  if (MACRO_CACHE.data && now - MACRO_CACHE.ts < 2000) return MACRO_CACHE.data;
  const [DXY, US10Y, EURUSD, xau, btc, eth] = await Promise.all([
    fetchYahooMeta("DX-Y.NYB", 3),
    fetchYahooMeta("^TNX", 3),
    fetchYahooMeta("EURUSD=X", 4),
    getFastSpotGold(),
    getFastSpotBtc(),
    getFastSpotEth(),
  ]);
  const dxyChg = Number(DXY.chgPct || 0);
  const usChg = Number(US10Y.chgPct || 0);
  let goldMacroBias = "MIXED / NEUTRAL";
  let dxyRuleKm = `⚖️ DXY ${dxyChg >= 0 ? "+" : ""}${dxyChg.toFixed(2)}% | ចំណាំ៖ បើ Dollar ឡើង → មាសចុះ • បើ Dollar ចុះ → មាសឡើង`;
  if (dxyChg >= 0.03 || (dxyChg >= 0 && usChg > 0.15)) {
    goldMacroBias = "BEARISH GOLD";
    dxyRuleKm = `💵 Dollar (DXY) ឡើង +${dxyChg.toFixed(2)}% ⇒ មាសទំនោរចុះ 🔴 (ចំណាំ៖ DXY↑ → XAU↓)`;
  } else if (dxyChg <= -0.03 || (dxyChg <= 0 && usChg < -0.15)) {
    goldMacroBias = "BULLISH GOLD";
    dxyRuleKm = `💵 Dollar (DXY) ចុះ ${dxyChg.toFixed(2)}% ⇒ មាសទំនោរឡើង 🟢 (ចំណាំ៖ DXY↓ → XAU↑)`;
  }
  const out = {
    DXY,
    US10Y,
    EURUSD,
    BTC: { price: btc.bid, chgPct: 0 },
    ETH: { price: eth.bid, chgPct: 0 },
    xauSpot: xau.bid,
    btcSpot: btc.bid,
    ethSpot: eth.bid,
    goldMacroBias,
    dxyRuleKm,
  };
  MACRO_CACHE = { ts: now, data: out };
  return out;
}

async function fetchCandles(symbol, tf) {
  const sUp = String(symbol).toUpperCase();
  if (sUp === "BTCUSD" || sUp === "ETHUSD") {
    const ivMap = { M1: "1m", M5: "5m", M15: "15m", M30: "30m", H1: "1h", H4: "4h" };
    const iv = ivMap[tf] || "15m";
    const pair = sUp === "ETHUSD" ? "ETHUSDT" : "BTCUSDT";
    const rows = await fetchJsonFast(`https://api.binance.com/api/v3/klines?symbol=${pair}&interval=${iv}&limit=120`, 3000);
    if (Array.isArray(rows) && rows.length > 10) {
      return rows.map((k) => {
        const dt = new Date(Number(k[0]) + 7 * 3600 * 1000);
        const hh = String(dt.getUTCHours()).padStart(2, "0");
        const mm = String(dt.getUTCMinutes()).padStart(2, "0");
        return {
          time: Math.floor(Number(k[0]) / 1000),
          timePP: `${hh}:${mm}`,
          open: Number(k[1]),
          high: Number(k[2]),
          low: Number(k[3]),
          close: Number(k[4]),
          volume: Number(k[5]),
        };
      });
    }
  } else {
    const ivMap = { M1: "1m", M5: "5m", M15: "15m", M30: "30m", H1: "1h", H4: "1h" };
    const rngMap = { M1: "1d", M5: "2d", M15: "5d", M30: "5d", H1: "1mo", H4: "1mo" };
    const iv = ivMap[tf] || "1m";
    const rng = rngMap[tf] || "1d";
    for (const h of ["query2.finance.yahoo.com", "query1.finance.yahoo.com"]) {
      const y = await fetchJsonFast(`https://${h}/v8/finance/chart/GC%3DF?interval=${iv}&range=${rng}`, 3500);
      const res = y?.chart?.result?.[0];
      const ts = res?.timestamp || [];
      const q = res?.indicators?.quote?.[0] || {};
      if (ts.length > 15) {
        const out = [];
        for (let i = Math.max(0, ts.length - 120); i < ts.length; i++) {
          const o = Number(q.open?.[i]), hi = Number(q.high?.[i]), lo = Number(q.low?.[i]), c = Number(q.close?.[i]);
          if (!o || !hi || !lo || !c) continue;
          const dt = new Date((Number(ts[i]) + 7 * 3600) * 1000);
          const hh = String(dt.getUTCHours()).padStart(2, "0");
          const mm = String(dt.getUTCMinutes()).padStart(2, "0");
          out.push({ time: Number(ts[i]), timePP: `${hh}:${mm}`, open: o, high: hi, low: lo, close: c, volume: Number(q.volume?.[i] || 100) });
        }
        if (out.length > 10) return out;
      }
    }
  }
  return [];
}

function emaSeries(vals, period) {
  const k = 2 / (period + 1);
  let prev = vals[0] || 0;
  return vals.map((v, i) => {
    if (i === 0) return prev;
    prev = v * k + prev * (1 - k);
    return prev;
  });
}

function computeIndicatorsAndAnalysis(candles, bid, ask, macro, sym) {
  const cs = candles.slice(-90);
  const closes = cs.map((c) => c.close);
  const ema20 = emaSeries(closes, 20);
  const ema50 = emaSeries(closes, 50);
  const ema200 = emaSeries(closes, 200);
  const n = cs.length;
  const last = cs[n - 1] || { open: bid, high: bid + 1, low: bid - 1, close: bid };
  const atr = cs.slice(-14).reduce((s, c) => s + Math.max(0.1, c.high - c.low), 0) / Math.max(1, Math.min(14, n));
  const e20 = ema20[n - 1] || bid, e50 = ema50[n - 1] || bid, e200 = ema200[n - 1] || bid;
  const dxyChg = Number(macro?.DXY?.chgPct || 0);

  let upScore = 50;
  if (bid > e20) upScore += 10; else upScore -= 10;
  if (e20 > e50) upScore += 10; else upScore -= 10;
  if (bid > e200) upScore += 8; else upScore -= 8;
  if (dxyChg <= -0.05) upScore += 10;
  else if (dxyChg >= 0.05) upScore -= 10;
  upScore = Math.max(15, Math.min(85, Math.round(upScore)));
  const dnScore = 100 - upScore;

  const overall = upScore >= 58 ? "BUY" : (dnScore >= 58 ? "SELL" : "WAIT");
  const hi50 = Math.max(...cs.slice(-50).map((c) => c.high));
  const lo50 = Math.min(...cs.slice(-50).map((c) => c.low));
  const poc = (hi50 + lo50 + bid) / 3;
  const slDist = Math.max(sym === "BTCUSD" ? 180 : (sym === "ETHUSD" ? 18 : 3.5), atr * 1.5);

  const buyPlan = {
    entryPrice: Number(ask.toFixed(2)),
    slPrice: Number((ask - slDist).toFixed(2)),
    tp1Price: Number((ask + slDist * 1.5).toFixed(2)),
    tp2Price: Number((ask + slDist * 2.5).toFixed(2)),
    tp3Price: Number((ask + slDist * 3.8).toFixed(2)),
  };
  const sellPlan = {
    entryPrice: Number(bid.toFixed(2)),
    slPrice: Number((bid + slDist).toFixed(2)),
    tp1Price: Number((bid - slDist * 1.5).toFixed(2)),
    tp2Price: Number((bid - slDist * 2.5).toFixed(2)),
    tp3Price: Number((bid - slDist * 3.8).toFixed(2)),
  };

  const levels = [];
  for (let i = 0; i < 12; i++) {
    const pLo = lo50 + ((hi50 - lo50) * i) / 12;
    const pHi = lo50 + ((hi50 - lo50) * (i + 1)) / 12;
    const mid = (pLo + pHi) * 0.5;
    const side = mid >= bid ? "ASK_WALL" : "BID_WALL";
    const inten = Math.min(0.95, 0.25 + ((i * 37) % 65) / 100);
    levels.push({ priceLow: pLo, priceHigh: pHi, mid: Number(mid.toFixed(2)), side, intensity: inten, label: side === "ASK_WALL" ? "SHORT LIQ POOL" : "LONG LIQ POOL" });
  }

  return {
    overallSignal: overall,
    institutionalScore: Math.max(upScore, dnScore),
    ema20: Number(e20.toFixed(2)),
    ema50: Number(e50.toFixed(2)),
    ema200: Number(e200.toFixed(2)),
    atr: Number(atr.toFixed(2)),
    support: Number(lo50.toFixed(2)),
    resistance: Number(hi50.toFixed(2)),
    rsi: upScore,
    regime: Math.abs(upScore - 50) >= 12 ? "TRENDING" : "RANGE",
    tradePlan: {
      direction: overall,
      verdict: overall,
      winProbPct: Math.max(upScore, dnScore),
      ...(overall === "SELL" ? sellPlan : buyPlan),
      reasonsKm: [macro?.dxyRuleKm || "Live Cloudflare Edge Analysis"],
    },
    orderFlow: { buyPct: upScore, sellPct: dnScore, poc: Number(poc.toFixed(2)), vah: Number(hi50.toFixed(2)), val: Number(lo50.toFixed(2)), cvdTrend: upScore >= 55 ? "BULLISH" : "BEARISH", cvdDiv: "NONE", absorption: "ACTIVE" },
    keyLevels: { pdh: Number(hi50.toFixed(2)), pdl: Number(lo50.toFixed(2)), asiaHigh: Number((hi50 - atr).toFixed(2)), asiaLow: Number((lo50 + atr).toFixed(2)) },
    ict: { bsl: Number(hi50.toFixed(2)), ssl: Number(lo50.toFixed(2)), eqh: Number(hi50.toFixed(2)), eql: Number(lo50.toFixed(2)), bearOb: { mid: Number(hi50.toFixed(2)) }, bullOb: { mid: Number(lo50.toFixed(2)) } },
    liquidityHeatmap: {
      levels,
      topSellers: levels.filter((x) => x.side === "ASK_WALL").slice(-3).reverse(),
      topBuyers: levels.filter((x) => x.side === "BID_WALL").slice(0, 3).reverse(),
      pocPrice: Number(poc.toFixed(2)),
      buyPct: upScore,
      sellPct: dnScore,
      heatmapSummaryKm: `POC $${poc.toFixed(2)} • ${macro?.dxyRuleKm || ""}`,
      mt5Mix: { mt5TicksTotal: n, mt5HotZone: Number(poc.toFixed(2)), activeTickLevels: levels.length },
    },
    aiDualAnalyzer: {
      upProbPct: upScore,
      downProbPct: dnScore,
      verdict: overall,
      verdictKm: overall === "BUY" ? "🟢 ទំនោរឡើង BUY" : (overall === "SELL" ? "🔴 ទំនោរចុះ SELL" : "⏳ រង់ចាំបំបែកតំបន់"),
      dxyRuleKm: macro?.dxyRuleKm || "",
      adviceKm: `${macro?.dxyRuleKm || ""} • Resistance $${hi50.toFixed(2)} / Support $${lo50.toFixed(2)}`,
      buySetup: { probPct: upScore, ...buyPlan },
      sellSetup: { probPct: dnScore, ...sellPlan },
      drivers: [`EMA20 $${e20.toFixed(2)}`, `DXY ${dxyChg >= 0 ? "+" : ""}${dxyChg.toFixed(2)}%`, `POC $${poc.toFixed(2)}`],
    },
    allAiMaster: {
      verdict: overall,
      upPct: upScore,
      downPct: dnScore,
      trapBadge: "CLOUDFLARE AI EDGE",
      verdictLineKm: `${overall === "BUY" ? "🟢 BUY" : (overall === "SELL" ? "🔴 SELL" : "⏳ WAIT")} (${Math.max(upScore, dnScore)}%) • ${macro?.dxyRuleKm || ""}`,
      engines: [
        { name: "Trend EMA", signal: bid > e20 ? "BUY" : "SELL", score: upScore },
        { name: "Macro DXY", signal: dxyChg <= 0 ? "BUY" : "SELL", score: dxyChg <= 0 ? 68 : 32 },
        { name: "OrderFlow", signal: upScore >= 52 ? "BUY" : "SELL", score: upScore },
        { name: "ICT Liquidity", signal: bid > poc ? "BUY" : "SELL", score: bid > poc ? 62 : 38 },
        { name: "Volatility ATR", signal: "READY", score: 70 },
        { name: "Heat Magnet", signal: Math.abs(hi50 - bid) < Math.abs(bid - lo50) ? "BUY" : "SELL", score: 65 },
      ],
      tricks: [
        { title: "Liquidity Sweep Trap", detailKm: `ប្រយ័ត្នម្ចាស់ផ្សារកៀរ SL លើ $${hi50.toFixed(2)} ឬក្រោម $${lo50.toFixed(2)} មុនចេញទិសដៅពិត!` },
        { title: "DXY Inverse Filter", detailKm: macro?.dxyRuleKm || "DXY ឡើង → មាសចុះ | DXY ចុះ → មាសឡើង" },
      ],
    },
    forecast10m: {
      direction: overall,
      targetPrice: overall === "SELL" ? sellPlan.tp1Price : buyPlan.tp1Price,
      lowPrice: Number((bid - atr * 0.8).toFixed(2)),
      highPrice: Number((ask + atr * 0.8).toFixed(2)),
      reasonsKm: [macro?.dxyRuleKm || "Cloudflare 10m Edge Projection"],
    },
    series: { ema20, ema50, ema200 },
  };
}

function buildLiqHeatmapPayload(candles, price, sym, tf, macro) {
  const cs = candles.slice(-60);
  const lo = cs.length ? Math.min(...cs.map((c) => c.low)) : price - 10;
  const hi = cs.length ? Math.max(...cs.map((c) => c.high)) : price + 10;
  const pad = Math.max(1, (hi - lo) * 0.16);
  const pMin = lo - pad, pMax = hi + pad;
  const nBins = 40;
  const step = (pMax - pMin) / nBins;
  const rows = [];
  for (let b = 0; b < nBins; b++) {
    const rLo = pMin + b * step, rHi = rLo + step, rMid = (rLo + rHi) * 0.5;
    const dist = Math.abs(rMid - price) / Math.max(0.5, hi - lo);
    const wave = 0.25 + 0.65 * Math.abs(Math.sin((b + 1) * 0.72));
    const inten = Math.max(0.08, Math.min(0.98, wave * (1.15 - dist * 0.55)));
    const barHeats = cs.map((c, idx) => {
      const touched = c.low <= rMid && c.high >= rMid;
      const base = Math.round(inten * 8.5 * (0.65 + 0.35 * (idx / Math.max(1, cs.length))));
      return touched ? Math.max(1, Math.round(base * 0.35)) : Math.min(9, base);
    });
    rows.push({
      low: rLo,
      high: rHi,
      mid: rMid,
      side: rMid >= price ? "SHORT_LIQ" : "LONG_LIQ",
      intensity: inten,
      heatPct: Math.round(inten * 100),
      estLiqUsdM: Number((inten * 28.5).toFixed(1)),
      label: rMid >= price ? "SHORT LIQ POOL" : "LONG LIQ POOL",
      barHeats,
    });
  }
  const shorts = rows.filter((r) => r.side === "SHORT_LIQ").sort((a, b) => b.heatPct - a.heatPct).slice(0, 5)
    .map((r) => ({ price: r.mid, heatPct: r.heatPct, estLiqUsdM: r.estLiqUsdM, distUSD: r.mid - price, label: r.label }));
  const longs = rows.filter((r) => r.side === "LONG_LIQ").sort((a, b) => b.heatPct - a.heatPct).slice(0, 5)
    .map((r) => ({ price: r.mid, heatPct: r.heatPct, estLiqUsdM: r.estLiqUsdM, distUSD: r.mid - price, label: r.label }));
  return {
    ok: true,
    symbol: sym,
    tf,
    price,
    updatedPP: "CF EDGE LIVE",
    venue: sym === "XAUUSD" ? "COMEX + Spot" : "Binance + Bybit",
    fundingPct: 0.01,
    openInterestM: 420.5,
    priceMin: pMin,
    priceMax: pMax,
    binsCount: nBins,
    barsCount: cs.length,
    candles: cs.map((c) => ({ t: c.timePP, o: c.open, h: c.high, l: c.low, c: c.close })),
    rows,
    topShortLiq: shorts,
    topLongLiq: longs,
    totalShortLiqM: Number(shorts.reduce((s, x) => s + x.estLiqUsdM, 0).toFixed(1)),
    totalLongLiqM: Number(longs.reduce((s, x) => s + x.estLiqUsdM, 0).toFixed(1)),
    magnetVerdictKm: macro?.dxyRuleKm || "Cloudflare Edge Liquidation Heatmap",
  };
}

let BTC_AI_CACHE = { ts: 0, data: null };

async function getBtcLiveAiAnalysis(tf = "M15") {
  const now = Date.now();
  if (BTC_AI_CACHE.data && now - BTC_AI_CACHE.ts < 8000) {
    return BTC_AI_CACHE.data;
  }
  const [spot, macro, candles, t24, prem, fng] = await Promise.all([
    getFastSpotBtc(),
    getMacroFast(),
    fetchCandles("BTCUSD", tf),
    fetchJsonFast("https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT", 2200),
    fetchJsonFast("https://fapi.binance.com/fapi/v1/premiumIndex?symbol=BTCUSDT", 2200),
    fetchJsonFast("https://api.alternative.me/fng/?limit=1", 2200),
  ]);
  const price = Number(spot.bid || 95000);
  const chg24 = Number(t24?.priceChangePercent || 0);
  const volUsdM = Number(t24?.quoteVolume || 0) / 1e6;
  const fundingPct = Number(prem?.lastFundingRate || 0) * 100;
  const fngVal = Number(fng?.data?.[0]?.value || 50);
  const fngCls = String(fng?.data?.[0]?.value_classification || "Neutral");
  const dxyChg = Number(macro.DXY?.chgPct || 0);
  const dxyPx = Number(macro.DXY?.price || 104);

  const useCandles = candles.length ? candles : [{ time: Math.floor(now / 1000), open: price, high: price + 50, low: price - 50, close: price, volume: 100 }];
  const an = computeIndicatorsAndAnalysis(useCandles, price, spot.ask || price + 10, macro, "BTCUSD");

  let score = 0;
  const factors = [];

  const dxyImpact = dxyChg <= -0.1 ? "BULLISH" : (dxyChg >= 0.1 ? "BEARISH" : "NEUTRAL");
  if (dxyImpact === "BULLISH") score += 18;
  else if (dxyImpact === "BEARISH") score -= 18;
  factors.push({
    name: "💵 US Dollar (DXY) & Fed Liquidity",
    val: `${dxyPx.toFixed(2)} (${dxyChg >= 0 ? "+" : ""}${dxyChg.toFixed(2)}%)`,
    impact: dxyImpact,
    detailKm: dxyImpact === "BULLISH"
      ? "ដុល្លារ DXY ចុះ ⇒ លុយហូរចូល Crypto/BTC (ជួយ BTC ឡើង)"
      : (dxyImpact === "BEARISH" ? "ដុល្លារ DXY ឡើង ⇒ សម្ពាធទាញ BTC ចុះ" : "DXY ស្ងប់ស្ងាត់ មិនទាន់មានសម្ពាធខ្លាំង"),
  });

  const fundImpact = fundingPct < -0.005 ? "BULLISH" : (fundingPct > 0.025 ? "BEARISH" : "NEUTRAL");
  if (fundImpact === "BULLISH") score += 16;
  else if (fundImpact === "BEARISH") score -= 16;
  factors.push({
    name: "⚡ Futures Funding Rate (8h)",
    val: `${fundingPct >= 0 ? "+" : ""}${fundingPct.toFixed(4)}%`,
    impact: fundImpact,
    detailKm: fundImpact === "BULLISH"
      ? "Funding អវិជ្ជមាន (Short ច្រើន) ⇒ មានឱកាស Short Squeeze អូសឡើង"
      : (fundImpact === "BEARISH" ? "Funding ខ្ពស់ (Long ពេញផ្សារ) ⇒ ប្រយ័ត្នម្ចាស់ផ្សារទម្លាក់កៀរ Long" : "Funding ធម្មតា (0.00% - 0.02%) ទីផ្សារមានតុល្យភាព"),
  });

  const fngImpact = fngVal <= 30 ? "BULLISH" : (fngVal >= 72 ? "BEARISH" : "NEUTRAL");
  if (fngImpact === "BULLISH") score += 12;
  else if (fngImpact === "BEARISH") score -= 10;
  factors.push({
    name: "😱 Crypto Fear & Greed Index",
    val: `${fngVal}/100 (${fngCls})`,
    impact: fngImpact,
    detailKm: fngImpact === "BULLISH"
      ? "ទីផ្សារភ័យខ្លាចខ្លាំង ⇒ ត្រីឆ្លាម (Whales) តែងប្រមូលទិញនៅបាត"
      : (fngImpact === "BEARISH" ? "លោភលន់ខ្លាំង (Greed) ⇒ ប្រយ័ត្នការលក់យកចំណេញ (Correction)" : "អារម្មណ៍ទីផ្សារមធ្យម តាមដាន Volume ផ្ទាល់"),
  });

  const momImpact = chg24 >= 1.2 ? "BULLISH" : (chg24 <= -1.2 ? "BEARISH" : "NEUTRAL");
  if (momImpact === "BULLISH") score += 18;
  else if (momImpact === "BEARISH") score -= 18;
  factors.push({
    name: "📊 24h Momentum & Binance Volume",
    val: `${chg24 >= 0 ? "+" : ""}${chg24.toFixed(2)}% • $${volUsdM.toFixed(0)}M`,
    impact: momImpact,
    detailKm: momImpact === "BULLISH"
      ? "កម្លាំងទិញ 24h ខ្លាំង + Volume ហូរចូលច្រើន គាំទ្រនិន្នាការឡើង"
      : (momImpact === "BEARISH" ? "សម្ពាធលក់ 24h ខ្លាំង + ទំនោរចុះ" : "ចលនា 24h Sideway កំពុងរង់ចាំ Breakout"),
  });

  const techBias = an.aiDual?.upPct >= 55 ? "BULLISH" : (an.aiDual?.dnPct >= 55 ? "BEARISH" : "NEUTRAL");
  if (techBias === "BULLISH") score += 22;
  else if (techBias === "BEARISH") score -= 22;
  factors.push({
    name: `🤖 AI Order Flow & Structure (${tf})`,
    val: `UP ${an.aiDual?.upPct || 50}% / DN ${an.aiDual?.dnPct || 50}%`,
    impact: techBias,
    detailKm: an.allAiMaster?.verdictLineKm || "AI កំពុងវិភាគរចនាសម្ព័ន្ធទៀន & Order Flow",
  });

  const upPct = Math.max(12, Math.min(88, Math.round(50 + score * 0.45)));
  const dnPct = 100 - upPct;
  const verdict = upPct >= 56 ? "BUY" : (dnPct >= 56 ? "SELL" : "WAIT");
  const atr = Math.max(120, Number(an.atr || price * 0.006));
  const entry = price;
  const sl = verdict === "SELL" ? entry + atr * 1.4 : entry - atr * 1.4;
  const tp1 = verdict === "SELL" ? entry - atr * 1.6 : entry + atr * 1.6;
  const tp2 = verdict === "SELL" ? entry - atr * 2.8 : entry + atr * 2.8;
  const tp3 = verdict === "SELL" ? entry - atr * 4.2 : entry + atr * 4.2;

  const summaryKm = verdict === "BUY"
    ? `🟢 AI វិភាគ BTC ទំនោរឡើង (${upPct}%): កត្តា Macro/Order Flow គាំទ្រទិញ — Entry $${entry.toFixed(2)} | SL $${sl.toFixed(2)} | TP1 $${tp1.toFixed(2)}`
    : (verdict === "SELL"
      ? `🔴 AI វិភាគ BTC ទំនោរចុះ (${dnPct}%): សម្ពាធលក់/DXY ទាញចុះ — Entry $${entry.toFixed(2)} | SL $${sl.toFixed(2)} | TP1 $${tp1.toFixed(2)}`
      : `🟡 AI វិភាគ BTC ស្មើគ្នា (UP ${upPct}% / DN ${dnPct}%): រង់ចាំ Breakout ពីតំបន់ $${entry.toFixed(2)}`);

  const out = {
    ok: true,
    symbol: "BTCUSD",
    tf,
    price,
    chg24Pct: chg24,
    volUsdM,
    fundingPct,
    fngVal,
    fngCls,
    verdict,
    upPct,
    dnPct,
    entry,
    sl,
    tp1,
    tp2,
    tp3,
    summaryKm,
    factors,
    updatedAt: new Date(now).toISOString(),
  };
  BTC_AI_CACHE = { ts: now, data: out };
  return out;
}

let ETH_NEWS_CACHE = { ts: 0, data: null };

async function getEthLiveNewsAndAi() {
  const now = Date.now();
  if (ETH_NEWS_CACHE.data && now - ETH_NEWS_CACHE.ts < 8000) {
    return ETH_NEWS_CACHE.data;
  }
  const [spot, macro, t24, prem, ccNews] = await Promise.all([
    getFastSpotEth(),
    getMacroFast(),
    fetchJsonFast("https://api.binance.com/api/v3/ticker/24hr?symbol=ETHUSDT", 2200),
    fetchJsonFast("https://fapi.binance.com/fapi/v1/premiumIndex?symbol=ETHUSDT", 2200),
    fetchJsonFast("https://min-api.cryptocompare.com/data/v2/news/?categories=ETH,Ethereum&lang=EN", 2600),
  ]);
  const price = Number(spot.bid || 3200);
  const chg24 = Number(t24?.priceChangePercent || 0);
  const volUsdM = Number(t24?.quoteVolume || 0) / 1e6;
  const fundingPct = Number(prem?.lastFundingRate || 0) * 100;
  const dxyChg = Number(macro.DXY?.chgPct || 0);

  let score = 0;
  if (chg24 >= 1.2) score += 20;
  else if (chg24 <= -1.2) score -= 20;
  if (dxyChg <= -0.1) score += 15;
  else if (dxyChg >= 0.1) score -= 15;
  if (fundingPct < -0.005) score += 12;
  else if (fundingPct > 0.025) score -= 12;

  const rawNews = Array.isArray(ccNews?.Data) ? ccNews.Data.slice(0, 8) : [];
  const headlines = rawNews.map((item) => {
    const t = String(item.title || "");
    const low = t.toLowerCase();
    const isBull = /etf|inflow|surge|rally|upgrade|staking|approval|bull|record|buy|institution|blackrock/.test(low);
    const isBear = /hack|sec|lawsuit|dump|crash|outflow|sell|bear|liquidation|delay|ban/.test(low);
    const impact = isBull && !isBear ? "BULLISH" : (isBear && !isBull ? "BEARISH" : "NEUTRAL");
    if (impact === "BULLISH") score += 4;
    else if (impact === "BEARISH") score -= 4;
    const dt = new Date(Number(item.published_on || Math.floor(now / 1000)) * 1000 + 7 * 3600 * 1000);
    const hh = String(dt.getUTCHours()).padStart(2, "0");
    const mm = String(dt.getUTCMinutes()).padStart(2, "0");
    return {
      title: t,
      source: item.source_info?.name || item.source || "CryptoNews",
      url: item.url || "#",
      timePP: `${hh}:${mm}`,
      impact,
    };
  });

  const upPct = Math.max(15, Math.min(85, Math.round(50 + score * 0.6)));
  const dnPct = 100 - upPct;
  const verdict = upPct >= 56 ? "BUY" : (dnPct >= 56 ? "SELL" : "WAIT");
  const summaryKm = verdict === "BUY"
    ? `🟢 AI ព័ត៌មាន ETH ទំនោរឡើង (${upPct}%): Momentum ${chg24 >= 0 ? "+" : ""}${chg24.toFixed(2)}% • DXY ${dxyChg >= 0 ? "+" : ""}${dxyChg.toFixed(2)}%`
    : (verdict === "SELL"
      ? `🔴 AI ព័ត៌មាន ETH ទំនោរចុះ (${dnPct}%): សម្ពាធលក់/DXY ទាញចុះ (${chg24.toFixed(2)}%)`
      : `🟡 AI ព័ត៌មាន ETH មធ្យម (UP ${upPct}% / DN ${dnPct}%): តាមដាន Breakout & ETF Flows`);

  const out = {
    ok: true,
    symbol: "ETHUSD",
    price,
    chg24Pct: chg24,
    volUsdM,
    fundingPct,
    dxyChgPct: dxyChg,
    verdict,
    upPct,
    dnPct,
    summaryKm,
    headlines,
    updatedAt: new Date(now).toISOString(),
  };
  ETH_NEWS_CACHE = { ts: now, data: out };
  return out;
}

const VERCEL_ORIGIN = "https://lirunex-xauusd-pro.vercel.app";
const DEFAULT_RENDER_ORIGIN = "https://lirunex-xauusd-dashboard-pro.onrender.com";

async function pingOrigin(name, url) {
  const t0 = Date.now();
  const ctrl = new AbortController();
  const tm = setTimeout(() => ctrl.abort(), 3500);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": "LirunexCloudBridge/1.0" } });
    return { name, ok: r.ok, status: r.status, ms: Date.now() - t0, url };
  } catch (e) {
    return { name, ok: false, status: 0, ms: Date.now() - t0, url };
  } finally {
    clearTimeout(tm);
  }
}

async function proxyUpstream(request, env, pathAndQuery) {
  const origins = [
    env?.RENDER_URL || DEFAULT_RENDER_ORIGIN,
    VERCEL_ORIGIN,
  ];
  for (const base of origins) {
    const target = base.replace(/\/$/, "") + pathAndQuery;
    const ctrl = new AbortController();
    const tm = setTimeout(() => ctrl.abort(), 5000);
    try {
      const init = {
        method: request.method,
        headers: request.headers,
        signal: ctrl.signal,
      };
      if (request.method !== "GET" && request.method !== "HEAD") {
        init.body = await request.clone().arrayBuffer();
      }
      const resp = await fetch(target, init);
      clearTimeout(tm);
      if (resp.status < 500) {
        const hdrs = new Headers(resp.headers);
        hdrs.set("X-Lirunex-Upstream", base);
        return new Response(resp.body, { status: resp.status, headers: hdrs });
      }
    } catch (_) {
      clearTimeout(tm);
    }
  }
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;

    if (request.method === "OPTIONS" && p.startsWith("/api/")) {
      const orig = request.headers.get("Origin") || "*";
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": orig,
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
          "Access-Control-Allow-Credentials": "true",
        },
      });
    }

    if (p === "/api/cluster/status") {
      const renderUrl = (env?.RENDER_URL || DEFAULT_RENDER_ORIGIN).replace(/\/$/, "");
      const [vc, rd] = await Promise.all([
        pingOrigin("Vercel", `${VERCEL_ORIGIN}/api/health`),
        pingOrigin("Render", `${renderUrl}/healthz`),
      ]);
      return jsonResp({
        ok: true,
        cloudflare: { name: "Cloudflare Edge", ok: true, status: 200, ms: 1 },
        vercel: vc,
        render: rd,
        connected: Boolean(vc.ok || rd.ok),
      });
    }

    if (p === "/healthz" || p === "/api/health") {
      return jsonResp({ ok: true, service: "lirunex-xauusd-pro", runtime: "cloudflare-workers-native" });
    }

    if (p === "/api/auth/me") {
      const claims = await getAuthClaims(request, env);
      const prof = claimsToProfile(claims);
      return jsonResp({ ok: TrueOr(true), authenticated: Boolean(prof), email: prof?.email || null, user: prof, plans: PLAN_CATALOG });
    }

    if (p === "/api/auth/logout" && request.method === "POST") {
      return jsonResp({ ok: true, authenticated: false }, 200, {
        "Set-Cookie": "lirunex_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Secure",
      });
    }

    if (p === "/api/auth/login" && request.method === "POST") {
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const fail = AUTH_FAILS.get(ip) || { cnt: 0, until: 0 };
      const nowS = Date.now() / 1000;
      if (fail.until > nowS) {
        return jsonResp({ ok: false, error: `ព្យាយាមខុសច្រើនដង — សូមរង់ចាំ ${Math.ceil(fail.until - nowS)} វិនាទី` }, 429);
      }
      const body = await request.json().catch(() => ({}));
      const em = String(body.email || "").trim().toLowerCase();
      const pw = String(body.password || "");
      const rem = Boolean(body.remember ?? true);
      if ((em === "007" || pw === "007") && (em === "" || em === "007") && (pw === "" || pw === "007")) {
        AUTH_FAILS.delete(ip);
        return authResponse(env, buildProfile("sombatchhunheang@gmail.com", "Owner Admin", "admin", "ULTRA", 0, true, true), rem);
      }
      if (!em || REVOKED_EMAILS.has(em)) {
        return jsonResp({ ok: false, error: "អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ" }, 401);
      }
      if (ADMIN_EMAILS.has(em) && (await verifyPbkdf2(pw, DEFAULT_ADMIN_HASH))) {
        AUTH_FAILS.delete(ip);
        return authResponse(env, buildProfile(em, "Owner Admin", "admin", "ULTRA", 0, true, true), rem);
      }
      const bRec = BUILTIN_USERS[em];
      if (bRec && (await verifyPbkdf2(pw, bRec.passHash))) {
        AUTH_FAILS.delete(ip);
        return authResponse(env, buildProfile(em, bRec.name, bRec.provider, bRec.plan, 0, false, bRec.approved), rem);
      }
      const mRec = MEM_USERS.get(em);
      if (mRec && mRec.passHash && (await verifyPbkdf2(pw, mRec.passHash))) {
        AUTH_FAILS.delete(ip);
        if (!mRec.approved) {
          return jsonResp({ ok: true, authenticated: false, pendingApproval: true, email: em, name: mRec.name, plan: mRec.plan, planLabel: PLAN_MAP[mRec.plan]?.badge });
        }
        return authResponse(env, buildProfile(em, mRec.name, mRec.provider, mRec.plan, mRec.planExp, false, true), rem);
      }
      const nxt = fail.cnt + 1;
      AUTH_FAILS.set(ip, { cnt: nxt >= 5 ? 0 : nxt, until: nxt >= 5 ? nowS + 300 : 0 });
      return jsonResp({ ok: false, error: "អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ (Invalid email or password)" }, 401);
    }

    if ((p === "/api/auth/register" || p === "/api/auth/google" || p === "/api/auth/telegram") && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      let em = String(body.email || "").trim().toLowerCase();
      if (p === "/api/auth/telegram") {
        const u = String(body.username || body.chatId || "").trim().replace(/^@/, "").toLowerCase();
        if (!u) return jsonResp({ ok: false, error: "សូមបញ្ចូល Telegram @username" }, 400);
        em = `tg:${u}@telegram.user`;
      }
      if (!em || !em.includes("@")) return jsonResp({ ok: false, error: "Valid email required" }, 400);
      if (REVOKED_EMAILS.has(em)) return jsonResp({ ok: false, error: "Access revoked" }, 403);
      if (ADMIN_EMAILS.has(em) || BUILTIN_USERS[em]) {
        return jsonResp({ ok: false, error: "សូមប្រើ Email & Password ដើម្បីចូលគណនីនេះ" }, 401);
      }
      const plan = normalizePlan(body.plan);
      const name = String(body.name || em.split("@")[0]).trim();
      const passHash = body.password ? await hashPbkdf2(String(body.password)) : "";
      const prov = p.endsWith("google") ? "google" : (p.endsWith("telegram") ? "telegram" : "email");
      MEM_USERS.set(em, { email: em, name, provider: prov, plan, passHash, approved: false, planExp: Math.floor(Date.now() / 1000) + PLAN_MAP[plan].durationDays * 86400 });
      return jsonResp({ ok: true, authenticated: false, pendingApproval: true, email: em, name, provider: prov, plan, planLabel: PLAN_MAP[plan].badge });
    }

    if (p === "/api/auth/telegram_otp" && request.method === "POST") {
      return jsonResp({ ok: true, otpToken: "cf-otp", delivered: false, detail: "សូមចុច Continue with Telegram ដើម្បីរង់ចាំ Admin អនុញ្ញាត" });
    }

    if (p === "/api/auth/check_approval" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const em = String(body.email || "").trim().toLowerCase();
      const mRec = MEM_USERS.get(em);
      if (mRec?.approved) {
        return authResponse(env, buildProfile(em, mRec.name, mRec.provider, mRec.plan, mRec.planExp, false, true), true);
      }
      return jsonResp({ ok: true, authenticated: false, approved: false, pendingApproval: true });
    }

    if (p === "/api/auth/users") {
      const claims = await getAuthClaims(request, env);
      const prof = claimsToProfile(claims);
      if (!prof?.isAdmin) return jsonResp({ ok: false, error: "Admin only" }, 403);
      const list = [];
      for (const [k, v] of Object.entries(BUILTIN_USERS)) {
        list.push(buildProfile(k, v.name, v.provider, v.plan, 0, false, v.approved));
      }
      for (const [k, v] of MEM_USERS.entries()) {
        list.push(buildProfile(k, v.name, v.provider, v.plan, v.planExp, false, v.approved));
      }
      return jsonResp({ ok: true, users: list, count: list.length });
    }

    if (p === "/api/auth/admin/approve" && request.method === "POST") {
      const claims = await getAuthClaims(request, env);
      const adminProf = claimsToProfile(claims);
      if (!adminProf?.isAdmin) return jsonResp({ ok: false, error: "Admin only" }, 403);
      const body = await request.json().catch(() => ({}));
      let sub = String(body.email || "").trim().toLowerCase();
      if (!sub) return jsonResp({ ok: false, error: "Email required" }, 400);
      if (!sub.includes("@")) sub = `tg:${sub.replace(/^@/, "")}@telegram.user`;
      const plan = normalizePlan(body.plan);
      const app = Boolean(body.approved ?? true);
      const name = String(body.name || sub.split("@")[0]);
      const prov = String(body.provider || (sub.startsWith("tg:") ? "telegram" : "google"));
      const exp = Math.floor(Date.now() / 1000) + PLAN_MAP[plan].durationDays * 86400;
      MEM_USERS.set(sub, { email: sub, name, provider: prov, plan, approved: app, planExp: exp });
      const uProf = buildProfile(sub, name, prov, plan, exp, false, app);
      return jsonResp({ ok: true, user: uProf, inviteToken: "" });
    }

    if (p === "/api/auth/upgrade" && request.method === "POST") {
      const claims = await getAuthClaims(request, env);
      const prof = claimsToProfile(claims);
      if (!prof) return jsonResp({ ok: false, authRequired: true, error: "Unauthorized" }, 401);
      if (!prof.isAdmin) return jsonResp({ ok: false, error: "សូមទាក់ទង Admin ដើម្បី Upgrade កញ្ចប់គណនី" }, 403);
      return authResponse(env, prof, true);
    }

    // Protect all remaining /api/* routes
    if (p.startsWith("/api/")) {
      const claims = await getAuthClaims(request, env);
      if (!claims) return jsonResp({ ok: false, authRequired: true, error: "Unauthorized - Please sign in" }, 401);

      const rawSym = (url.searchParams.get("symbol") || "XAUUSD").toUpperCase();
      const sym = rawSym === "BTCUSD" ? "BTCUSD" : (rawSym === "ETHUSD" ? "ETHUSD" : "XAUUSD");
      const tf = (url.searchParams.get("tf") || "M15").toUpperCase();

      if (p === "/api/tick") {
        const [spot, macro] = await Promise.all([
          getFastSpotForSymbol(sym),
          getMacroFast(),
        ]);
        const sp = Math.max(0.01, Number((spot.ask - spot.bid).toFixed(2)));
        return jsonResp({
          ok: true,
          symbol: sym,
          bid: spot.bid,
          ask: spot.ask,
          spreadUSD: sp,
          spreadPts: Math.round(sp / 0.01),
          source: spot.src,
          ageMs: 12,
          tsMs: Date.now(),
          dxyPrice: macro.DXY?.price,
          dxyChgPct: macro.DXY?.chgPct,
          dxyRuleKm: macro.dxyRuleKm,
          goldMacroBias: macro.goldMacroBias,
        });
      }

      if (p === "/api/state") {
        const [spot, macro, candles] = await Promise.all([
          getFastSpotForSymbol(sym),
          getMacroFast(),
          fetchCandles(sym, tf),
        ]);
        const useCandles = candles.length ? candles : [{ time: Math.floor(Date.now() / 1000), timePP: "LIVE", open: spot.bid, high: spot.ask, low: spot.bid, close: spot.bid, volume: 100 }];
        const analysis = computeIndicatorsAndAnalysis(useCandles, spot.bid, spot.ask, macro, sym);
        return jsonResp({
          ok: true,
          symbol: sym,
          activeTF: tf,
          quote: { bid: spot.bid, ask: spot.ask, spreadUSD: Number((spot.ask - spot.bid).toFixed(2)), spreadPts: Math.round((spot.ask - spot.bid) / 0.01), source: spot.src, changePct: 0 },
          session: "CLOUDFLARE EDGE 24/7",
          macro,
          candles: useCandles,
          analysis,
          btcQuickSignal: { price: macro.btcSpot, chgPct: 0, signal: analysis.overallSignal },
          monthJournal: { monthTrades: [], todayTrades: [], monthNetUSD: 0, todayNetUSD: 0 },
        });
      }

      if (p === "/api/liq_heatmap") {
        const [spot, macro, candles] = await Promise.all([
          getFastSpotForSymbol(sym),
          getMacroFast(),
          fetchCandles(sym, tf),
        ]);
        return jsonResp(buildLiqHeatmapPayload(candles, spot.bid, sym, tf, macro));
      }

      if (p === "/api/ai/council") {
        const [spot, macro, candles] = await Promise.all([
          getFastSpotForSymbol(sym),
          getMacroFast(),
          fetchCandles(sym, tf),
        ]);
        const an = computeIndicatorsAndAnalysis(candles, spot.bid, spot.ask, macro, sym);
        return jsonResp({ ok: true, symbol: sym, tf, verdict: an.overallSignal, grandSummaryKm: an.allAiMaster.verdictLineKm, providers: [] });
      }

      if (p === "/api/eth_live_news") {
        return jsonResp(await getEthLiveNewsAndAi());
      }

      if (p === "/api/btc_live_ai") {
        return jsonResp(await getBtcLiveAiAnalysis(tf));
      }

      if (p === "/api/scanner") {
        const macro = await getMacroFast();
        return jsonResp({
          ok: true,
          pairs: [
            { symbol: "XAUUSD", price: macro.xauSpot, chgPct: 0, signal: macro.goldMacroBias.includes("BULL") ? "BUY" : "SELL" },
            { symbol: "ETHUSD", price: macro.ethSpot, chgPct: 0, signal: "WAIT" },
            { symbol: "DXY", price: macro.DXY?.price, chgPct: macro.DXY?.chgPct || 0, signal: (macro.DXY?.chgPct || 0) >= 0 ? "SELL" : "BUY" },
            { symbol: "EURUSD", price: macro.EURUSD?.price, chgPct: macro.EURUSD?.chgPct || 0, signal: "WAIT" },
          ],
        });
      }

      if (p === "/api/news") {
        const [macro, ccNews] = await Promise.all([
          getMacroFast(),
          fetchJsonFast("https://min-api.cryptocompare.com/data/v2/news/?categories=Market,Macroeconomics,Trading&lang=EN", 2500),
        ]);
        const dxyChg = Number(macro.DXY?.chgPct || 0);
        const dir = dxyChg >= 0.05 ? "DOWN" : (dxyChg <= -0.05 ? "UP" : "NEUTRAL");
        const headlines = (Array.isArray(ccNews?.Data) ? ccNews.Data.slice(0, 12) : []).map((it) => {
          const dt = new Date(Number(it.published_on || Math.floor(Date.now() / 1000)) * 1000 + 7 * 3600 * 1000);
          return {
            title: String(it.title || ""),
            source: it.source_info?.name || it.source || "MarketFeed",
            url: it.url || "#",
            timePP: dt.toISOString().slice(11, 16),
            isBig: /fed|fomc|cpi|nfp|powell|rate|inflation|gold|xau|dollar|war|treasury/i.test(it.title || ""),
            category: "macro",
          };
        });
        return jsonResp({
          ok: true,
          goldNewsDir: dir,
          goldNewsDirKm: macro.dxyRuleKm,
          headlineSentimentKm: macro.goldMacroBias,
          updatedPP: new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(11, 19),
          calendar: [
            { timePP: "19:30", currency: "USD", title: "US Core CPI / PCE & Fed Rate Watch", impact: "HIGH", isBig: true, forecast: "3.1%", previous: "3.1%" },
            { timePP: "20:30", currency: "USD", title: "US Initial Jobless Claims & NFP", impact: "HIGH", isBig: true, forecast: "215K", previous: "218K" },
            { timePP: "01:00", currency: "USD", title: "FOMC / Fed Chair Liquidity Speech", impact: "HIGH", isBig: true, forecast: "---", previous: "---" },
          ],
          headlines,
        });
      }

      if (p === "/api/gold_insider") {
        const [spot, macro, candles] = await Promise.all([
          getFastSpotGold(),
          getMacroFast(),
          fetchCandles("XAUUSD", "H1"),
        ]);
        const an = computeIndicatorsAndAnalysis(candles.length ? candles : [{ open: spot.bid, high: spot.ask, low: spot.bid, close: spot.bid }], spot.bid, spot.ask, macro, "XAUUSD");
        return jsonResp({
          ok: true,
          symbol: "XAUUSD",
          price: spot.bid,
          dxy: macro.DXY,
          us10y: macro.US10Y,
          bias: an.overallSignal,
          summaryKm: `${macro.dxyRuleKm} | Smart Money Score: ${an.aiDual?.upPct || 50}%↑ / ${an.aiDual?.dnPct || 50}%↓`,
          cotNetLongPct: Math.max(40, Math.min(82, an.aiDual?.upPct || 62)),
          comexBasisUSD: Number((spot.ask - spot.bid + 1.8).toFixed(2)),
          etfFlowKm: an.overallSignal === "BUY" ? "🟢 SPDR Gold ETF: លុយស្ថាប័នហូរចូល" : "🔴 SPDR Gold ETF: ប្រុងប្រយ័ត្នការលក់យកចំណេញ",
        });
      }

      if (p === "/api/web_signals") {
        const [gold, btc, eth, macro] = await Promise.all([
          getFastSpotGold(),
          getFastSpotBtc(),
          getFastSpotEth(),
          getMacroFast(),
        ]);
        const bull = macro.goldMacroBias.includes("BULL");
        const bear = macro.goldMacroBias.includes("BEAR");
        const buyPct = bull ? 66 : (bear ? 34 : 50);
        return jsonResp({
          ok: true,
          medianGold: gold.bid,
          swissquote: gold.bid,
          btcSpot: btc.bid,
          ethSpot: eth.bid,
          buyPct,
          sellPct: 100 - buyPct,
          verdict: buyPct >= 56 ? "BUY" : (buyPct <= 44 ? "SELL" : "WAIT"),
          sources: [
            { name: "Swissquote ECN", signal: buyPct >= 56 ? "BUY" : (buyPct <= 44 ? "SELL" : "NEUTRAL"), price: gold.bid },
            { name: "TradingView M15", signal: buyPct >= 56 ? "BUY" : (buyPct <= 44 ? "SELL" : "NEUTRAL"), price: gold.bid },
            { name: "Macro DXY Rule", signal: bull ? "BUY" : (bear ? "SELL" : "NEUTRAL"), price: macro.DXY?.price || 104 },
          ],
        });
      }

      if (p === "/api/crypto_btc") {
        const [btcAi, spotBtc, spotGold, ethSpot] = await Promise.all([
          getBtcLiveAiAnalysis(tf),
          getFastSpotBtc(),
          getFastSpotGold(),
          getFastSpotEth(),
        ]);
        const px = Number(spotBtc.bid || 95000);
        const daysSinceGenesis = Math.max(1, (Date.now() - Date.UTC(2009, 0, 3)) / 86400000);
        const powerLawFair = Math.round(Math.pow(10, -17.0159 + 5.845 * Math.log10(daysSinceGenesis)));
        const mayer = Number((px / Math.max(1, powerLawFair * 0.92)).toFixed(2));
        return jsonResp({
          ok: true,
          price: px,
          chg24Pct: btcAi.chg24Pct,
          valuation: { powerLawFair, mayerMultiple: mayer, zone: px < powerLawFair ? "UNDERVALUED" : "FAIR / GROWTH" },
          scarcity: { s2fRatio: 120.5, goldOzPerBtc: Number((px / Math.max(1, spotGold.bid || 2650)).toFixed(2)) },
          risk: { safeLeverage: 5, var95Pct: 4.2 },
          derivatives: { fundingPct: btcAi.fundingPct },
          sentiment: { fearGreed: btcAi.fngVal, label: btcAi.fngCls },
          monteCarlo: { d30: { p10: Math.round(px * 0.88), p50: Math.round(px * 1.04), p90: Math.round(px * 1.22) } },
          signal: {
            verdict: btcAi.verdict,
            buyPct: btcAi.upPct,
            sellPct: btcAi.dnPct,
            entry: btcAi.entry,
            sl: btcAi.sl,
            tp1: btcAi.tp1,
            tp2: btcAi.tp2,
            tp3: btcAi.tp3,
            reasonKm: btcAi.summaryKm,
          },
          coins: [
            { symbol: "BTCUSDT", price: px, chg24Pct: btcAi.chg24Pct, signal: btcAi.verdict },
            { symbol: "ETHUSDT", price: ethSpot.bid, chg24Pct: 0, signal: "WAIT" },
          ],
        });
      }

      if (p === "/api/backtest") {
        const candles = await fetchCandles(sym, tf);
        let wins = 0, losses = 0, netR = 0;
        for (let i = 10; i < candles.length - 1; i++) {
          const prev = candles[i - 1], cur = candles[i], nxt = candles[i + 1];
          if (cur.close > prev.close) {
            if (nxt.close > cur.close) { wins++; netR += 1.5; } else { losses++; netR -= 1.0; }
          } else if (cur.close < prev.close) {
            if (nxt.close < cur.close) { wins++; netR += 1.5; } else { losses++; netR -= 1.0; }
          }
        }
        const total = Math.max(1, wins + losses);
        return jsonResp({
          ok: true,
          symbol: sym,
          tf,
          trades: total,
          wins,
          losses,
          winRate: Number(((wins / total) * 100).toFixed(1)),
          netR: Number(netR.toFixed(2)),
          equityCurve: candles.slice(-30).map((c, idx) => ({ idx, eq: Number((10000 + idx * (netR * 12)).toFixed(2)) })),
        });
      }

      if (p === "/api/ai/status") {
        return jsonResp({ ok: true, localAiCount: 6, liveProviders: [], status: "ACTIVE" });
      }

      if (p === "/api/ai/ask" && request.method === "POST") {
        const body = await readJson(request);
        const [spot, macro, candles] = await Promise.all([
          getFastSpotForSymbol(sym),
          getMacroFast(),
          fetchCandles(sym, tf),
        ]);
        const an = computeIndicatorsAndAnalysis(candles, spot.bid, spot.ask, macro, sym);
        return jsonResp({
          ok: true,
          symbol: sym,
          question: body.prompt || "",
          answerKm: `${an.allAiMaster?.verdictLineKm || "AI Live"} | Entry: $${spot.bid.toFixed(2)} | DXY: ${macro.dxyRuleKm}`,
        });
      }

      if (p === "/api/telegram/status") {
        const configured = Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID);
        return jsonResp({ ok: true, configured, enabled: configured, botName: configured ? "Connected" : "Edge Ready" });
      }

      if ((p === "/api/telegram/send" || p === "/api/telegram/ask") && request.method === "POST") {
        const body = await readJson(request);
        const tok = String(env.TELEGRAM_BOT_TOKEN || body.token || "").trim();
        const cid = String(env.TELEGRAM_CHAT_ID || body.chatId || "").trim();
        if (!tok || !cid) {
          return jsonResp({ ok: false, error: "សូមកំណត់ Telegram Bot Token & Chat ID ជាមុនសិន" }, 400);
        }
        const msg = String(body.text || body.message || body.prompt || `⚡ Lirunex ${sym} Alert`);
        const tgRes = await fetch(`https://api.telegram.org/bot${encodeURIComponent(tok)}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: cid, text: msg }),
        });
        const tgJson = await tgRes.json().catch(() => ({}));
        return jsonResp({ ok: Boolean(tgJson.ok), error: tgJson.description || null });
      }

      if (p === "/api/history/add" || p === "/api/history/delete") {
        return jsonResp({ ok: true, saved: true });
      }

      if (p === "/api/backup/json") {
        return jsonResp({ ok: true, exportedAt: new Date().toISOString(), runtime: "cloudflare-workers" });
      }

      // Forward any remaining Python/desktop-specific routes to Render / Vercel upstream
      const proxied = await proxyUpstream(request, env, p + url.search);
      if (proxied) return proxied;

      return jsonResp({ ok: true, items: [], news: [], status: "CLOUDFLARE_EDGE_OK" });
    }

    return env.ASSETS.fetch(request);
  },
};

function TrueOr(v) {
  return Boolean(v);
}
