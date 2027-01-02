(() => {
  "use strict";

  const state = {
    activeSymbol: (() => {
      try {
        const s = localStorage.getItem("lirunex_active_sym");
        return s === "BTCUSD" ? "BTCUSD" : (s === "ETHUSD" ? "ETHUSD" : "XAUUSD");
      } catch (_) {
        return "XAUUSD";
      }
    })(),
    activeTF: "M1",
    signalMode: "M1_SCALP",
    chartMode: "split",
    market: null,
    hoverIdx: null,
    lastSignal: "WAIT",
    lastSignalTime: null,
    tvScriptLoaded: false,
    tvLastKey: null,
    tvSymbol: (() => {
      try {
        const s = localStorage.getItem("lirunex_active_sym");
        return s === "BTCUSD" ? "BINANCE:BTCUSDT" : (s === "ETHUSD" ? "BINANCE:ETHUSDT" : "OANDA:XAUUSD");
      } catch (_) {
        return "OANDA:XAUUSD";
      }
    })(),
    scanner: null,
    scanFilter: "ALL",
    viewCount: 80,
    panOffset: 0,
    visibleCount: 80,
    isDraggingChart: false,
    dragStartX: 0,
    dragStartPan: 0,
    chartExpanded: false,
    sidebarHidden: false,

    // Paper Simulator State
    balance: 10000.0,
    dailyStartEquity: 10000.0,
    positions: [],
    history: [],
    nextTicket: 1001,

    // 2-step confirmation
    pending: null,
    confirmTimerId: null,
    confirmExpiresAt: 0,
    marketTimerId: null,
    isFetchingMarket: false,
    replay: {
      active: false,
      playing: false,
      timerId: null,
      barLimit: 160,
    },
    langKm: (() => {
      try {
        return localStorage.getItem("lirunex_lang_km") !== "0";
      } catch (_) {
        return true;
      }
    })(),
    lastNewsData: null,
    newsCatFilter: "ALL",
    histScope: "month",
    mathCatFilter: "ALL",
    mathFull: false,
    cryptoBtc: null,
    btcProFull: false,
    allAiFull: false,
    liqMapFull: false,
    liqMap: null,
    liqSymbol: "XAUUSD",
    liqTf: "M15",
    liqPalette: "viridis",
    liqBalloons: true,
    liqViewBars: null,
    liqPanOffset: 0,
    liqPriceZoom: 1.0,
    liqIsDragging: false,
    liqDragStartX: 0,
    liqDragStartPan: 0,
    lastLiqView: null,
    btcProCatFilter: "ALL",
    prevBid: null,
    prevBtcBid: null,
    smoothBid: null,
    smoothAsk: null,
    tickHistory: [],
    fxEnabled: (() => {
      try {
        return localStorage.getItem("lirunex_fx_on") !== "0";
      } catch (_) {
        return true;
      }
    })(),
    tvHideToolbar: (() => {
      try {
        return localStorage.getItem("lirunex_tv_hidetool") === "1";
      } catch (_) {
        return false;
      }
    })(),
    indicators: (() => {
      const def = { ema: true, bb: true, st: true, vwap: true, ichi: false, pivots: true, rsi: true, macd: true, stoch: false };
      try {
        const raw = JSON.parse(localStorage.getItem("lirunex_indicators_v1") || "null");
        return raw && typeof raw === "object" ? { ...def, ...raw } : def;
      } catch (_) {
        return def;
      }
    })(),
    chartStyle: "candles",
    drawTool: "cursor",
    drawMagnet: false,
    drawings: (() => {
      try {
        const sym = localStorage.getItem("lirunex_active_sym") === "BTCUSD" ? "BTCUSD" : "XAUUSD";
        const key = `lirunex_tv_drawings_v1_${sym}`;
        const raw = JSON.parse(localStorage.getItem(key) || (sym === "XAUUSD" ? localStorage.getItem("lirunex_tv_drawings_v1") : null) || "[]");
        return Array.isArray(raw) ? raw : [];
      } catch (_) {
        return [];
      }
    })(),
    drawDraft: null,
    chartGeom: null,
    hoverY: null,
    authBooted: false,
    authenticated: false,
    authEmail: null,
    bgTimersStarted: false,
  };

  // Global fetch wrapper inside IIFE: auto-lock UI if any API request receives 401
  const _rawFetch = window.fetch.bind(window);
  async function fetch(url, init) {
    const res = await _rawFetch(url, init);
    if (res.status === 401 && String(url).includes("/api/") && !String(url).includes("/api/auth/")) {
      lockAppToLogin("Session expired — សូមចូលម្តងទៀត");
    }
    return res;
  }

  const DEFAULT_OPTIONS = {
    capBase: "MIN",
    slMult: 1.5,
    maxPos: 1,
    dailyLimit: 2.0,
    confSec: 15,
    reqConfirm: true,
    emaFast: 20,
    emaMid: 50,
    emaSlow: 200,
    atrPeriod: 14,
    minConf: 4,
    reqHtf: true,
    trailOn: false,
    trailStart: 1.0,
    trailDist: 1.0,
    bePlus: 0.1,
    partialPct: 50,
    pollMs: 250,
    showEma: true,
    showSr: true,
    showArrows: true,
    showPlan: true,
    showLiq: true,
    alignSpot: true,
    browserNotify: false,
  };

  function savePaperState() {
    try {
      localStorage.setItem(
        "lirunex_paper_state_v2",
        JSON.stringify({
          balance: state.balance,
          dailyStartEquity: state.dailyStartEquity,
          positions: state.positions,
          history: state.history.slice(0, 60),
          nextTicket: state.nextTicket,
        })
      );
    } catch (_) {}
  }

  function loadPaperState() {
    try {
      const raw = localStorage.getItem("lirunex_paper_state_v2");
      if (!raw) return;
      const d = JSON.parse(raw);
      if (typeof d.balance === "number" && d.balance >= 50) state.balance = d.balance;
      if (typeof d.dailyStartEquity === "number" && d.dailyStartEquity >= 50) state.dailyStartEquity = d.dailyStartEquity;
      if (Array.isArray(d.positions)) state.positions = d.positions;
      if (Array.isArray(d.history)) state.history = d.history;
      if (typeof d.nextTicket === "number") state.nextTicket = d.nextTicket;
    } catch (_) {}
  }
  loadPaperState();

  function loadOptions() {
    try {
      const raw = localStorage.getItem("lirunex_full_options_v2");
      if (!raw) return { ...DEFAULT_OPTIONS };
      return { ...DEFAULT_OPTIONS, ...JSON.parse(raw) };
    } catch (_) {
      return { ...DEFAULT_OPTIONS };
    }
  }
  state.options = loadOptions();

  const els = {
    bid: document.getElementById("hdr-bid"),
    ask: document.getElementById("hdr-ask"),
    spread: document.getElementById("hdr-spread"),
    session: document.getElementById("hdr-session"),
    source: document.getElementById("hdr-source"),
    crosshair: document.getElementById("crosshair-readout"),
    chartStage: document.getElementById("chart-stage"),
    tvWrap: document.getElementById("tv-wrap"),
    mt5WebWrap: document.getElementById("mt5-web-wrap"),
    mt5WebIframe: document.getElementById("mt5-web-iframe"),
    btnMt5WebReload: document.getElementById("btn-mt5-web-reload"),
    proWrap: document.getElementById("pro-wrap"),
    canvas: document.getElementById("price-chart"),
    tvContainer: document.getElementById("tv-container"),

    accBalance: document.getElementById("acc-balance"),
    accEquity: document.getElementById("acc-equity"),
    accMargin: document.getElementById("acc-margin"),
    accFloat: document.getElementById("acc-float"),
    accToday: document.getElementById("acc-today"),
    accDailyLoss: document.getElementById("acc-daily-loss"),
    protBadge: document.getElementById("prot-badge"),

    mtfTbody: document.getElementById("mtf-tbody"),
    overallBadge: document.getElementById("overall-signal-badge"),
    mtfTrend: document.getElementById("mtf-trend"),
    mtfAtrLbl: document.getElementById("mtf-atr-lbl"),
    mtfAtr: document.getElementById("mtf-atr"),
    mtfLastSig: document.getElementById("mtf-last-sig"),
    mtfSrLbl: document.getElementById("mtf-sr-lbl"),
    mtfSR: document.getElementById("mtf-sr"),

    sigBiasLabel: document.getElementById("sig-bias-label"),
    sigConfBar: document.getElementById("sig-conf-bar"),
    sigChecklist: document.getElementById("sig-checklist"),
    sigSummary: document.getElementById("sig-summary"),
    btnStageSignal: document.getElementById("btn-stage-signal"),
    chkSigSound: document.getElementById("chk-sig-sound"),
    chkIctOverlay: document.getElementById("chk-ict-overlay"),
    chkHeatmap: document.getElementById("chk-heatmap"),
    chkSessions: document.getElementById("chk-sessions"),
    chkCone: document.getElementById("chk-cone"),
    chkOsc: document.getElementById("chk-osc"),
    chartStyleSel: document.getElementById("chart-style-sel"),

    macSpot: document.getElementById("mac-spot"),
    macBtc: document.getElementById("mac-btc"),
    macBtcWrap: document.getElementById("mac-btc-wrap"),
    macDxy: document.getElementById("mac-dxy"),
    macUs10y: document.getElementById("mac-us10y"),
    macEurusd: document.getElementById("mac-eurusd"),
    macBias: document.getElementById("mac-bias"),
    macUsdNews: document.getElementById("mac-usd-news"),
    clkPp: document.getElementById("clk-pp"),
    clkUtc: document.getElementById("clk-utc"),
    clkNy: document.getElementById("clk-ny"),
    clkMt5: document.getElementById("clk-mt5"),
    kzCountdown: document.getElementById("kz-countdown"),
    btnMt5Sync: document.getElementById("btn-mt5-sync"),

    anTrades: document.getElementById("an-trades"),
    anWr: document.getElementById("an-wr"),
    anPf: document.getElementById("an-pf"),
    anNet: document.getElementById("an-net"),

    ictKzBadge: document.getElementById("ict-kz-badge"),
    ictZone: document.getElementById("ict-zone"),
    ictMss: document.getElementById("ict-mss"),
    ictLiq: document.getElementById("ict-liq"),
    ictSweep: document.getElementById("ict-sweep"),
    ictBullPd: document.getElementById("ict-bull-pd"),
    ictBearPd: document.getElementById("ict-bear-pd"),
    ictPdhl: document.getElementById("ict-pdhl"),
    ictAsia: document.getElementById("ict-asia"),
    ictRegime: document.getElementById("ict-regime"),
    ictPower: document.getElementById("ict-power"),
    ofBiasBadge: document.getElementById("of-bias-badge"),
    ofBuyPct: document.getElementById("of-buy-pct"),
    ofSellPct: document.getElementById("of-sell-pct"),
    ofBarBuy: document.getElementById("of-bar-buy"),
    ofDelta: document.getElementById("of-delta"),
    ofCvdDiv: document.getElementById("of-cvd-div"),
    ofPoc: document.getElementById("of-poc"),
    ofVa: document.getElementById("of-va"),
    ofAbs: document.getElementById("of-abs"),
    ofPos: document.getElementById("of-pos"),
    f10DirBadge: document.getElementById("f10-dir-badge"),
    f10UpPct: document.getElementById("f10-up-pct"),
    f10DnPct: document.getElementById("f10-dn-pct"),
    f10BarUp: document.getElementById("f10-bar-up"),
    f10Target: document.getElementById("f10-target"),
    f10Range: document.getElementById("f10-range"),
    f10Window: document.getElementById("f10-window"),
    f10Hist: document.getElementById("f10-hist"),
    f10Reasons: document.getElementById("f10-reasons"),
    f10Action: document.getElementById("f10-action"),
    btcSigBadge: document.getElementById("btc-sig-badge"),
    btcLivePx: document.getElementById("btc-live-px"),
    btcChgPct: document.getElementById("btc-chg-pct"),
    btcQuantLine: document.getElementById("btc-quant-line"),
    btcEntry: document.getElementById("btc-entry"),
    btcSl: document.getElementById("btc-sl"),
    btcTp1: document.getElementById("btc-tp1"),
    btcTp2: document.getElementById("btc-tp2"),
    btcReason: document.getElementById("btc-reason"),
    btnSwitchBtc: document.getElementById("btn-switch-btc"),
    btnSendBtcTg: document.getElementById("btn-send-btc-tg"),
    qmCallBadge: document.getElementById("qm-call-badge"),
    qmBuyPct: document.getElementById("qm-buy-pct"),
    qmSellPct: document.getElementById("qm-sell-pct"),
    qmBarBuy: document.getElementById("qm-bar-buy"),
    qmBayes: document.getElementById("qm-bayes"),
    qmCosine: document.getElementById("qm-cosine"),
    qmMarkov: document.getElementById("qm-markov"),
    qmKalman: document.getElementById("qm-kalman"),
    qmOu: document.getElementById("qm-ou"),
    qmHurst: document.getElementById("qm-hurst"),
    qmBarrier: document.getElementById("qm-barrier"),
    qmKelly: document.getElementById("qm-kelly"),
    qmDrivers: document.getElementById("qm-drivers"),
    qmExplain: document.getElementById("qm-explain"),
    aiVerdictBadge: document.getElementById("ai-verdict-badge"),
    aiUpPct: document.getElementById("ai-up-pct"),
    aiDnPct: document.getElementById("ai-dn-pct"),
    aiBarUp: document.getElementById("ai-bar-up"),
    aiBuyProb: document.getElementById("ai-buy-prob"),
    aiBuyEntry: document.getElementById("ai-buy-entry"),
    aiBuySl: document.getElementById("ai-buy-sl"),
    aiBuyTp1: document.getElementById("ai-buy-tp1"),
    aiBuyTp2: document.getElementById("ai-buy-tp2"),
    aiBuyTp3: document.getElementById("ai-buy-tp3"),
    aiSellProb: document.getElementById("ai-sell-prob"),
    aiSellEntry: document.getElementById("ai-sell-entry"),
    aiSellSl: document.getElementById("ai-sell-sl"),
    aiSellTp1: document.getElementById("ai-sell-tp1"),
    aiSellTp2: document.getElementById("ai-sell-tp2"),
    aiSellTp3: document.getElementById("ai-sell-tp3"),
    aiFeaturesRow: document.getElementById("ai-features-row"),
    aiDxyRule: document.getElementById("ai-dxy-rule"),
    aiAdviceKm: document.getElementById("ai-advice-km"),
    allAiTrapBadge: document.getElementById("allai-trap-badge"),
    allAiVerdictLine: document.getElementById("allai-verdict-line"),
    allAiVotesRow: document.getElementById("allai-votes-row"),
    allAiTricksList: document.getElementById("allai-tricks-list"),

    inpBalance: document.getElementById("inp-balance"),
    inpRisk: document.getElementById("inp-risk"),
    inpRR: document.getElementById("inp-rr"),
    inpMaxSpread: document.getElementById("inp-max-spread"),
    chkNewsBlock: document.getElementById("chk-news-block"),

    rskLot: document.getElementById("rsk-lot"),
    rskUsd: document.getElementById("rsk-usd"),
    rskSl: document.getElementById("rsk-sl"),
    rskTp: document.getElementById("rsk-tp"),
    rskStatus: document.getElementById("rsk-status"),

    posTbody: document.getElementById("positions-tbody"),
    histTbody: document.getElementById("history-tbody"),
    scannerTbody: document.getElementById("scanner-tbody"),
    tabPosCount: document.getElementById("tab-pos-count"),
    tabScanCount: document.getElementById("tab-scan-count"),
    tabHistCount: document.getElementById("tab-hist-count"),
    scanModePill: document.getElementById("scan-mode-pill"),
    scanUpdated: document.getElementById("scan-updated"),
    tvPaneLabel: document.getElementById("tv-pane-label"),
    btnTvReset: document.getElementById("btn-tv-reset"),
    btnOpenScanner: document.getElementById("btn-open-scanner"),
    btnOpenBacktest: document.getElementById("btn-open-backtest"),
    btnOpenNews: document.getElementById("btn-open-news"),
    btnOpenMath31: document.getElementById("btn-open-math31"),
    btnOpenWebSig: document.getElementById("btn-open-websig"),
    tabMath31: document.getElementById("tab-math31"),
    math31Grid: document.getElementById("math31-grid"),
    wsVerdictBadge: document.getElementById("ws-verdict-badge"),
    wsBuyPct: document.getElementById("ws-buy-pct"),
    wsSellPct: document.getElementById("ws-sell-pct"),
    wsBarBuy: document.getElementById("ws-bar-buy"),
    wsTvTfs: document.getElementById("ws-tv-tfs"),
    wsMedian: document.getElementById("ws-median"),
    wsSwissquote: document.getElementById("ws-swissquote"),
    wsGld: document.getElementById("ws-gld"),
    wsFng: document.getElementById("ws-fng"),
    wsTbody: document.getElementById("websignals-tbody"),
    wsCountPill: document.getElementById("ws-count-pill"),
    tabWsBadge: document.getElementById("tab-ws-badge"),
    wsTabConsensus: document.getElementById("ws-tab-consensus"),
    btnOpenOptions: document.getElementById("btn-open-options"),
    btnOpenTelegram: document.getElementById("btn-open-telegram"),
    btnSendTgSignal: document.getElementById("btn-send-tg-signal"),
    tgBadge: document.getElementById("tg-badge"),
    tgToken: document.getElementById("tg-token"),
    tgChatId: document.getElementById("tg-chat-id"),
    tgCooldown: document.getElementById("tg-cooldown"),
    tgAutoSend: document.getElementById("tg-auto-send"),
    tgStatusMsg: document.getElementById("tg-status-msg"),
    tgBotPill: document.getElementById("tg-bot-pill"),
    tgQaInput: document.getElementById("tg-qa-input"),
    tgQaPreview: document.getElementById("tg-qa-preview"),
    btnMoveBe: document.getElementById("btn-move-be"),
    btnPartialClose: document.getElementById("btn-partial-close"),
    btnTrailTog: document.getElementById("btn-trail-tog"),
    planVerdict: document.getElementById("plan-verdict"),
    planPower: document.getElementById("plan-power"),
    planRegime: document.getElementById("plan-regime"),
    planStructure: document.getElementById("plan-structure"),
    planReason: document.getElementById("plan-reason"),
    planEntry: document.getElementById("plan-entry"),
    planSl: document.getElementById("plan-sl"),
    planTp1: document.getElementById("plan-tp1"),
    planTp2: document.getElementById("plan-tp2"),
    planTp3: document.getElementById("plan-tp3"),
    planCountdown: document.getElementById("plan-countdown"),
    activityLog: document.getElementById("activity-log"),

    modal: document.getElementById("confirm-modal"),
    confTitle: document.getElementById("conf-title"),
    confBody: document.getElementById("conf-body"),
    confTimer: document.getElementById("conf-timer"),
    btnConfYes: document.getElementById("btn-conf-yes"),
    btnConfNo: document.getElementById("btn-conf-no"),
  };

  function playSignalChime(side) {
    if (!els.chkSigSound || !els.chkSigSound.checked) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(side === "BUY" ? 784 : 523, ctx.currentTime);
      osc.frequency.setValueAtTime(side === "BUY" ? 1046 : 392, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } catch (_) {}
  }

  function addLog(msg, kind = "info") {
    const now = new Date().toLocaleTimeString();
    const div = document.createElement("div");
    div.className = `log-entry ${kind}`;
    div.textContent = `[${now}] ${msg}`;
    els.activityLog.prepend(div);
    while (els.activityLog.children.length > 60) {
      els.activityLog.removeChild(els.activityLog.lastChild);
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtMoney(v) {
    const sign = v < 0 ? "-" : "";
    return `${sign}$${Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function calcFloatingPL() {
    if (!state.market) return 0;
    const { bid, ask } = state.market.quote;
    const curSym = state.market.symbol || state.activeSymbol || "XAUUSD";
    let total = 0;
    for (const p of state.positions) {
      if ((p.symbol || "XAUUSD") === curSym) {
        const exitPrice = p.side === "BUY" ? bid : ask;
        const diff = p.side === "BUY" ? exitPrice - p.entry : p.entry - exitPrice;
        const cSize = Number(p.contractSize || state.market.specs?.contractSize || 100.0);
        p.livePL = diff * p.lots * cSize;
      }
      total += Number(p.livePL || 0);
    }
    return total;
  }

  function checkPaperSLTP() {
    if (!state.market || state.positions.length === 0) return;
    const { bid, ask } = state.market.quote;
    const curSym = state.market.symbol || state.activeSymbol || "XAUUSD";
    const atr = Number(state.market.analysis?.atrM15 || 2.0);
    const opt = state.options;
    const kept = [];
    for (const p of state.positions) {
      if ((p.symbol || "XAUUSD") !== curSym) {
        kept.push(p);
        continue;
      }
      const px = p.side === "BUY" ? bid : ask;

      // Optional ATR Trailing Stop for already-open Paper positions
      if (opt.trailOn && atr > 0) {
        const profitDist = p.side === "BUY" ? px - p.entry : p.entry - px;
        if (profitDist >= atr * opt.trailStart) {
          const newSL = p.side === "BUY" ? Math.round((px - atr * opt.trailDist) * 100) / 100 : Math.round((px + atr * opt.trailDist) * 100) / 100;
          if (p.side === "BUY" && newSL > p.sl) p.sl = newSL;
          if (p.side === "SELL" && newSL < p.sl) p.sl = newSL;
        }
      }

      let hitReason = null;
      if (p.side === "BUY") {
        if (px <= p.sl) hitReason = "SL Hit";
        else if (px >= p.tp) hitReason = "TP Hit";
      } else {
        if (px >= p.sl) hitReason = "SL Hit";
        else if (px <= p.tp) hitReason = "TP Hit";
      }
      if (hitReason) {
        const diff = p.side === "BUY" ? px - p.entry : p.entry - px;
        const cSize = Number(p.contractSize || state.market.specs?.contractSize || 100.0);
        const pnl = diff * p.lots * cSize;
        state.balance += pnl;
        state.history.unshift({
          time: new Date().toLocaleTimeString(),
          symbol: p.symbol || curSym,
          side: p.side,
          lots: p.lots,
          entry: p.entry,
          close: px,
          reason: hitReason,
          pnl,
        });
        addLog(`#${p.ticket} ${p.side} ${p.lots.toFixed(2)} closed (${hitReason}) P/L: ${fmtMoney(pnl)}`, pnl >= 0 ? "ok" : "err");
      } else {
        kept.push(p);
      }
    }
    state.positions = kept;
  }

  function computePreTrade() {
    if (!state.market) return { valid: false, reason: "Loading market..." };
    const { bid, ask, spreadUSD } = state.market.quote;
    const m_sym = state.market.symbol || state.activeSymbol || "XAUUSD";
    const { atrM15 } = state.market.analysis;
    const specs = state.market.specs;
    const opt = state.options;

    const floatPL = calcFloatingPL();
    const equity = state.balance + floatPL;
    const dailyLossPct = state.dailyStartEquity > 0 ? ((state.dailyStartEquity - equity) / state.dailyStartEquity) * 100 : 0;

    if (dailyLossPct >= opt.dailyLimit) {
      return { valid: false, reason: `Daily loss limit hit (${dailyLossPct.toFixed(2)}% >= ${opt.dailyLimit.toFixed(2)}%)`, dailyLossPct };
    }
    if (els.chkNewsBlock.checked) {
      return { valid: false, reason: "USD High-Impact News Filter active", dailyLossPct };
    }

    const maxSpreadInput = Math.max(0.05, parseFloat(els.inpMaxSpread.value) || 0.6);
    const maxSpread = (m_sym === "BTCUSD") ? Math.max(45.0, maxSpreadInput * 60) : maxSpreadInput;
    if (spreadUSD > maxSpread) {
      return { valid: false, reason: `Spread $${spreadUSD.toFixed(2)} > Max $${maxSpread.toFixed(2)}`, dailyLossPct };
    }
    if (state.positions.length >= opt.maxPos) {
      return { valid: false, reason: `Max open positions reached (${state.positions.length} / ${opt.maxPos})`, dailyLossPct };
    }

    const riskPct = Math.max(0.05, parseFloat(els.inpRisk.value) || 0.5);
    const rr = Math.max(0.5, parseFloat(els.inpRR.value) || 2.0);
    const capital = opt.capBase === "BAL" ? state.balance : (opt.capBase === "EQ" ? equity : Math.min(state.balance, equity));
    const slDist = Math.max(0.3, Math.round(atrM15 * opt.slMult * 100) / 100);
    const tpDist = Math.round(slDist * rr * 100) / 100;

    const maxRiskUSD = capital * (riskPct / 100.0);
    const lossPerLot = (slDist / specs.tickSize) * specs.tickValue;
    const rawLots = maxRiskUSD / lossPerLot;

    if (rawLots + 1e-9 < specs.minLot) {
      const minLotRiskPct = ((specs.minLot * lossPerLot) / capital) * 100.0;
      return {
        valid: false,
        reason: `Risk rejected: MinLot ${specs.minLot.toFixed(2)} = ${minLotRiskPct.toFixed(2)}% > ${riskPct.toFixed(2)}%`,
        dailyLossPct,
        slDist,
        tpDist,
      };
    }

    const steps = Math.floor((rawLots - specs.minLot + 1e-9) / specs.lotStep);
    const lots = Math.min(specs.maxLot, Math.round((specs.minLot + steps * specs.lotStep) * 100) / 100);
    const riskUSD = lots * lossPerLot;
    const actualRiskPct = (riskUSD / capital) * 100.0;

    if (actualRiskPct > riskPct + 0.02) {
      return { valid: false, reason: `Calculated risk ${actualRiskPct.toFixed(2)}% exceeds limit`, dailyLossPct, slDist, tpDist };
    }

    return {
      valid: true,
      lots,
      riskUSD,
      actualRiskPct,
      slDist,
      tpDist,
      buyEntry: ask,
      buySL: Math.round((ask - slDist) * 100) / 100,
      buyTP: Math.round((ask + tpDist) * 100) / 100,
      sellEntry: bid,
      sellSL: Math.round((bid + slDist) * 100) / 100,
      sellTP: Math.round((bid - tpDist) * 100) / 100,
      dailyLossPct,
    };
  }

  function renderUI() {
    if (!state.market) return;
    const m = state.market;
    const q = m.quote;
    const a = m.analysis;

    // Header
    document.querySelectorAll("#symbol-switch-group .seg-btn").forEach((b) => {
      b.classList.toggle("active", (b.dataset.sym || "XAUUSD") === (m.symbol || state.activeSymbol));
    });
    const isBtcActive = (m.symbol || state.activeSymbol) === "BTCUSD";
    const activeLabelSym = isBtcActive ? "BTCUSD" : "XAUUSD";
    const buyBtnEl = document.getElementById("btn-buy");
    const sellBtnEl = document.getElementById("btn-sell");
    if (buyBtnEl) buyBtnEl.textContent = `BUY ${activeLabelSym}`;
    if (sellBtnEl) sellBtnEl.textContent = `SELL ${activeLabelSym}`;
    const spSym = document.getElementById("spec-sym");
    const spCon = document.getElementById("spec-contract");
    const spMax = document.getElementById("spec-maxlot");
    const spTik = document.getElementById("spec-tick");
    if (spSym) spSym.textContent = isBtcActive ? "BTCUSD (Bitcoin Spot / CFD)" : "XAUUSD (Gold Spot)";
    if (spCon) spCon.textContent = isBtcActive ? "1 BTC / 1.00 lot" : "100 oz / 1.00 lot";
    if (spMax) spMax.textContent = isBtcActive ? "0.01 / 50.00" : "0.01 / 100.00";
    if (spTik) spTik.textContent = isBtcActive ? "0.01 / $0.01" : "0.01 / $1.00";
    if (state.prevBid !== null && q.bid !== state.prevBid) {
      const dirUp = q.bid > state.prevBid;
      const clsFlash = dirUp ? "tick-up-flash" : "tick-down-flash";
      [els.bid, els.ask].forEach((el) => {
        if (!el) return;
        el.classList.remove("tick-up-flash", "tick-down-flash");
        void el.offsetWidth;
        el.classList.add(clsFlash);
      });
    }
    state.prevBid = q.bid;
    els.bid.textContent = q.bid.toFixed(2);
    els.ask.textContent = q.ask.toFixed(2);
    els.spread.textContent = `${q.spreadPts} pts ($${q.spreadUSD.toFixed(2)})`;
    pushMt5TickSample(q.bid, q.ask);
    els.session.textContent = m.session;
    els.source.textContent =
      m.source === "MT5_BRIDGE"
        ? "MT5 LIVE"
        : m.source === "SPOT_BTC_LIVE"
        ? "SPOT BTC LIVE"
        : m.source === "SPOT_XAU_LIVE"
        ? "SPOT XAU LIVE"
        : m.source === "YAHOO_LIVE"
        ? "YAHOO FAST"
        : "OFFLINE SIM";
    els.source.className = `m-val ${m.source === "OFFLINE_SIM" ? "text-amber" : "text-green"}`;
    if (els.btnMt5Sync && m.mt5Sync) {
      const ms = m.mt5Sync;
      if (ms.bridgeConnected) {
        const hrs = ms.brokerOffsetSec != null ? `UTC${ms.brokerOffsetSec >= 0 ? "+" : ""}${(ms.brokerOffsetSec / 3600).toFixed(0)}` : "";
        els.btnMt5Sync.textContent = `MT5: LIVE (${ms.ageMs ?? 0}ms)`;
        els.btnMt5Sync.className = "tf-btn mt5-sync-btn live";
        els.btnMt5Sync.title = `MT5 Connected (${hrs}, drift ${ms.clockDriftSec ?? 0}s, candles ${ms.candlesAgeMs ?? 0}ms)`;
      } else if (ms.terminalRunning) {
        els.btnMt5Sync.textContent = "MT5: ATTACH EA";
        els.btnMt5Sync.className = "tf-btn mt5-sync-btn warn";
        els.btnMt5Sync.title = "MetaTrader 5 is running. Attach Lirunex_XAUUSD_Dashboard_Pro EA to XAUUSD chart to stream live ticks.";
      } else {
        els.btnMt5Sync.textContent = "MT5: OFF • Launch";
        els.btnMt5Sync.className = "tf-btn mt5-sync-btn";
        els.btnMt5Sync.title = ms.spotAligned
          ? `Spot XAU Aligned (${ms.basisOffsetUSD >= 0 ? "+" : ""}${ms.basisOffsetUSD}$ vs GC=F). Click to Launch MT5.`
          : "Click to launch MetaTrader 5 terminal64.exe";
      }
    }

    // Clear Market Analysis & Actionable Trade Plan Banner
    const tp = a.tradePlan;
    if (tp && els.planVerdict) {
      if (els.planVerdict) {
        els.planVerdict.textContent = `${tp.verdict} • ${tp.consensusSummary || `${tp.confidencePct}%`}`;
      }
      const isBuy = tp.verdict.includes("BUY");
      const isSell = tp.verdict.includes("SELL");
      els.planVerdict.className = `badge ${isBuy ? "badge-green badge-pulse-buy" : (isSell ? "badge-red badge-pulse-sell" : "badge-amber")}`;
      if (els.planStructure) els.planStructure.textContent = tp.structure || "---";
      if (els.planPower) {
        const pwr = Number(a.institutionalScore ?? tp.institutionalScore ?? 0);
        els.planPower.textContent = `PWR ${pwr}/100`;
        els.planPower.style.color = pwr >= 70 ? "#22c55e" : (pwr >= 50 ? "#eab308" : "#94a3b8");
      }
      if (els.planRegime && a.regime) {
        const divTag = tp.divergence && tp.divergence !== "NONE" ? ` • ${tp.divergence}` : "";
        els.planRegime.textContent = `${a.regime.regime} (ADX ${a.regime.adx}) • VWAP ${tp.vwap ? tp.vwap.toFixed(2) : "---"}${divTag}`;
        els.planRegime.style.color = a.regime.adx >= 25 ? "#22c55e" : (a.regime.adx < 18 ? "#f59e0b" : "#38bdf8");
      }
      if (els.planReason) {
        const shortTxt = tp.recActionKm || (tp.khmerExplain ? tp.khmerExplain.split("\n")[0] : (tp.reason || ""));
        els.planReason.textContent = shortTxt;
      }
      const setupTag = document.getElementById("plan-setup-tag");
      if (setupTag) {
        setupTag.textContent = `${tp.direction || "WAIT"} • ${tp.setupStatus || "PLAN"}`;
        setupTag.style.color = tp.inEntryZone ? "#22c55e" : "#eab308";
      }
      if (els.planEntry) els.planEntry.textContent = tp.entryPrice ? `${tp.entryPrice.toFixed(2)}` : "---";
      if (els.planSl) els.planSl.textContent = tp.slPrice ? `${tp.slPrice.toFixed(2)}` : "---";
      if (els.planTp1) els.planTp1.textContent = tp.tp1Price ? `${tp.tp1Price.toFixed(2)}` : "---";
      if (els.planTp2) els.planTp2.textContent = tp.tp2Price ? `${tp.tp2Price.toFixed(2)}` : "---";
      if (els.planTp3) els.planTp3.textContent = tp.tp3Price ? `${tp.tp3Price.toFixed(2)}` : "---";
    }
    if (els.planCountdown && m.candleCountdownSec != null) {
      const rem = Math.max(0, Number(m.candleCountdownSec));
      const mm = String(Math.floor(rem / 60)).padStart(2, "0");
      const ss = String(rem % 60).padStart(2, "0");
      els.planCountdown.textContent = `${m.activeTF} Close: ${mm}:${ss}`;
    }

    // Macro Correlations (DXY, US10Y, EURUSD)
    if (m.macro) {
      const fmtMac = (obj, dec) => {
        if (!obj || obj.price === null) return "---";
        const s = obj.chgPct >= 0 ? "+" : "";
        return `${obj.price.toFixed(dec)} (${s}${obj.chgPct.toFixed(2)}%)`;
      };
      if (els.macSpot) {
        els.macSpot.textContent = m.macro.xauSpot != null ? `$${Number(m.macro.xauSpot).toFixed(2)}` : "---";
      }
      if (els.macBtc) {
        const btcObj = m.macro.BTC;
        const btcPx = m.macro.btcSpot ?? btcObj?.price;
        if (btcPx != null) {
          const chg = Number(btcObj?.chgPct ?? 0);
          const s = chg >= 0 ? "+" : "";
          els.macBtc.textContent = `$${Number(btcPx).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${s}${chg.toFixed(2)}%)`;
          els.macBtc.className = chg > 0 ? "text-green" : (chg < 0 ? "text-red" : "text-gold");
        } else {
          els.macBtc.textContent = "---";
        }
      }
      if (els.macDxy) {
        els.macDxy.textContent = fmtMac(m.macro.DXY, 2);
        els.macDxy.className = (m.macro.DXY?.chgPct ?? 0) > 0 ? "text-red" : "text-green";
      }
      if (els.macUs10y) {
        els.macUs10y.textContent = fmtMac(m.macro.US10Y, 3);
        els.macUs10y.className = (m.macro.US10Y?.chgPct ?? 0) > 0 ? "text-red" : "text-green";
      }
      if (els.macEurusd) {
        els.macEurusd.textContent = fmtMac(m.macro.EURUSD, 4);
      }
      if (els.macBias) {
        const dChg = Number(m.macro.DXY?.chgPct ?? 0);
        if (m.macro.goldMacroBias === "BEARISH GOLD") {
          els.macBias.textContent = `DXY↑ +${dChg.toFixed(2)}% → មាសចុះ`;
          els.macBias.className = "text-red";
        } else if (m.macro.goldMacroBias === "BULLISH GOLD") {
          els.macBias.textContent = `DXY↓ ${dChg.toFixed(2)}% → មាសឡើង`;
          els.macBias.className = "text-green";
        } else {
          els.macBias.textContent = "NEUTRAL (DXY↑→XAU↓)";
          els.macBias.className = "text-amber";
        }
      }
    }
    if (m.newsSummary && els.macUsdNews) {
      const ev = m.newsSummary.nextUsdEvent;
      if (ev) {
        const minStr = ev.minsToEvent >= 60 ? `${Math.floor(ev.minsToEvent / 60)}h${ev.minsToEvent % 60}m` : `${ev.minsToEvent}m`;
        const evTitle = state.langKm && ev.titleKm ? ev.titleKm : ev.title;
        const impTxt = state.langKm && ev.impactKm ? ev.impactKm : ev.impact;
        els.macUsdNews.textContent = `${impTxt} ${evTitle} (${minStr})`;
        els.macUsdNews.className = ev.impact === "HIGH" && ev.minsToEvent <= 60 ? "text-red" : "text-amber";
      } else {
        els.macUsdNews.textContent = state.langKm ? (m.newsSummary.headlineSentimentKm || "ធម្មតា") : (m.newsSummary.headlineSentiment || "CALM");
        els.macUsdNews.className = "text-cyan";
      }
      if (els.btnOpenNews) {
        els.btnOpenNews.classList.toggle("warn", Boolean(m.newsSummary.highImpactSoon));
      }
    }

    // Signal tracking
    if (a.overallSignal !== state.lastSignal) {
      if (a.overallSignal !== "WAIT") {
        state.lastSignalTime = new Date().toLocaleTimeString();
        addLog(`New ${state.signalMode} ${a.overallSignal} signal (${a.signalTrading?.confidencePct ?? 0}% confidence)`, a.overallSignal === "BUY" ? "ok" : "err");
        playSignalChime(a.overallSignal);
        if (state.options.browserNotify && "Notification" in window && Notification.permission === "granted") {
          new Notification(`Lirunex ${m.symbol || state.activeSymbol} ${a.overallSignal}`, { body: `${state.signalMode} (${a.signalTrading?.confidencePct ?? 0}% confidence)` });
        }
      }
      state.lastSignal = a.overallSignal;
    }

    // Account & Daily Protection (100% Live MT5 Bridge when connected, else Paper Simulator)
    const bridge = m.mt5Bridge;
    const isMT5Live = Boolean(bridge && m.source === "MT5_BRIDGE");
    const discEl = document.querySelector(".sim-disclaimer");
    if (discEl) {
      discEl.textContent = isMT5Live
        ? `LIVE MT5 SYNC (${bridge.broker || "Lirunex"} #${bridge.login || ""}) — Execute real orders on MT5 panel`
        : "Web Paper Simulator — Live MT5 execution runs in Desktop MT5";
      discEl.className = `sim-disclaimer ${isMT5Live ? "text-green" : ""}`;
    }

    let dispBalance = state.balance;
    let dispEquity = 0;
    let dispMargin = 0;
    let floatPL = 0;
    let dailyLoss = 0;
    let maxDailyLoss = state.options.dailyLimit;
    let locked = false;
    let wins = 0, losses = 0, totalToday = 0, wr = "0";
    let dispPositions = state.positions;
    let dispHistory = state.history;
    let preview = computePreTrade();

    if (isMT5Live) {
      dispBalance = Number(bridge.balance ?? 0);
      dispEquity = Number(bridge.equity ?? 0);
      dispMargin = Number(bridge.freeMargin ?? 0);
      floatPL = Number(bridge.floatingPL ?? 0);
      dailyLoss = Number(bridge.dailyLossPct ?? 0);
      maxDailyLoss = Number(bridge.maxDailyLossPct ?? 2.0);
      locked = Boolean(bridge.dailyLocked);
      if (bridge.today) {
        totalToday = Number(bridge.today.trades ?? 0);
        wins = Number(bridge.today.wins ?? 0);
        losses = Number(bridge.today.losses ?? 0);
        wr = Number(bridge.today.winRate ?? 0).toFixed(0);
      }
      dispPositions = Array.isArray(bridge.positions) ? bridge.positions : [];
      dispHistory = Array.isArray(bridge.closedToday) ? bridge.closedToday : [];
      if (bridge.lastSignalTime && bridge.lastSignalTime !== "None") {
        state.lastSignalTime = bridge.lastSignalTime;
      }
      if (bridge.preview) {
        preview = {
          valid: Boolean(bridge.preview.valid),
          reason: bridge.preview.rejectReason || bridge.statusMsg || "Blocked",
          lots: Number(bridge.preview.lots ?? 0),
          riskUSD: Number(bridge.preview.riskAmount ?? 0),
          actualRiskPct: Number(bridge.preview.actualRiskPct ?? 0),
          slDist: Number(bridge.preview.slDistance ?? 0),
          tpDist: Number(bridge.preview.tpDistance ?? 0),
          dailyLossPct: dailyLoss,
        };
      }
    } else {
      floatPL = calcFloatingPL();
      dispEquity = state.balance + floatPL;
      const usedMargin = state.positions.reduce((s, p) => s + p.lots * 1800, 0);
      dispMargin = Math.max(0, dispEquity - usedMargin);
      dailyLoss = preview.dailyLossPct || 0;
      locked = dailyLoss >= 2.0;
      wins = state.history.filter((h) => h.pnl >= 0).length;
      losses = state.history.length - wins;
      totalToday = state.history.length;
      wr = totalToday ? ((wins / totalToday) * 100).toFixed(0) : "0";
    }

    els.accBalance.textContent = fmtMoney(dispBalance);
    els.accEquity.textContent = fmtMoney(dispEquity);
    els.accMargin.textContent = fmtMoney(dispMargin);
    els.accFloat.textContent = (floatPL >= 0 ? "+" : "") + fmtMoney(floatPL);
    els.accFloat.className = floatPL > 0 ? "text-green" : (floatPL < 0 ? "text-red" : "");

    els.accToday.textContent = `Today: ${totalToday}T (${wins}W/${losses}L) WR: ${wr}%`;
    els.accDailyLoss.textContent = `Daily Loss: ${dailyLoss.toFixed(2)}% / ${maxDailyLoss.toFixed(2)}%`;
    els.protBadge.textContent = locked ? "LOCKED" : "ACTIVE";
    els.protBadge.className = `badge ${locked ? "badge-red" : "badge-green"}`;

    // MTF Matrix
    els.mtfTbody.innerHTML = a.matrix
      .map((row) => {
        const trdCls = row.trend === "BULL" ? "text-green" : (row.trend === "BEAR" ? "text-red" : "text-muted");
        const macdCls = row.macd === "BULL" ? "text-green" : (row.macd === "BEAR" ? "text-red" : "text-muted");
        const sigCls = row.signal === "BUY" ? "text-green" : (row.signal === "SELL" ? "text-red" : "text-amber");
        return `<tr>
          <td><strong>${row.tf}</strong></td>
          <td class="${trdCls}">${row.trend}</td>
          <td>${row.rsi !== null ? row.rsi.toFixed(1) : "--.-"}</td>
          <td class="${macdCls}">${row.macd}</td>
          <td class="${sigCls}"><strong>${row.signal}</strong></td>
        </tr>`;
      })
      .join("");

    els.overallBadge.textContent =
      a.overallSignal === "BUY"
        ? `BUY (${a.bullCount}/6)`
        : a.overallSignal === "SELL"
        ? `SELL (${a.bearCount}/6)`
        : `WAIT (B:${a.bullCount} S:${a.bearCount})`;
    els.overallBadge.className = `badge ${a.overallSignal === "BUY" ? "badge-green" : a.overallSignal === "SELL" ? "badge-red" : "badge-amber"}`;

    els.mtfTrend.textContent = a.overallTrend;
    els.mtfTrend.className = a.overallTrend === "BULLISH" ? "text-green" : (a.overallTrend === "BEARISH" ? "text-red" : "text-muted");
    els.mtfAtrLbl.textContent = `ATR(${state.activeTF}):`;
    els.mtfAtr.textContent = `$${(a.atrActive ?? a.atrM15).toFixed(2)}`;
    els.mtfLastSig.textContent = state.lastSignalTime || "None";
    els.mtfSrLbl.textContent = `S / R (${state.activeTF}):`;
    els.mtfSR.textContent = `${(a.support ?? a.supportM15).toFixed(2)} / ${(a.resistance ?? a.resistanceM15).toFixed(2)}`;

    // Signal Trading Card
    const st = a.signalTrading;
    if (st) {
      els.sigBiasLabel.textContent = `Bias: ${st.dominantBias} (${st.confidencePct}% | B:${st.bullScore}/6 S:${st.bearScore}/6)`;
      els.sigBiasLabel.className = st.dominantBias === "BUY" ? "text-green" : "text-red";
      els.sigConfBar.style.width = `${st.confidencePct}%`;
      els.sigConfBar.style.background =
        st.activeSignal === "BUY" ? "#22c55e" : st.activeSignal === "SELL" ? "#ef4444" : "#f59e0b";
      els.sigChecklist.innerHTML = st.checklist
        .map((c) => `<div class="sig-pill ${c.ok ? "pass" : ""}">${c.ok ? "✓" : "•"} ${c.label}</div>`)
        .join("");
      els.sigSummary.textContent = st.summary;

      if (st.activeSignal !== "WAIT" && preview.valid) {
        els.btnStageSignal.disabled = false;
        els.btnStageSignal.textContent = `PREPARE ${st.activeSignal} (${preview.lots.toFixed(2)} LOT) →`;
        els.btnStageSignal.className = `trade-btn ${st.activeSignal === "BUY" ? "btn-buy" : "btn-sell"}`;
        els.btnStageSignal.dataset.side = st.activeSignal;
      } else {
        els.btnStageSignal.disabled = true;
        els.btnStageSignal.textContent =
          st.activeSignal === "WAIT" ? "WAIT FOR CONFIRMED SIGNAL" : `SIGNAL ${st.activeSignal} BLOCKED BY RISK`;
        els.btnStageSignal.className = "trade-btn btn-signal-wait";
        els.btnStageSignal.dataset.side = "";
      }
    }

    // ICT Smart Money Card
    const ict = a.ict;
    if (ict) {
      els.ictKzBadge.textContent = ict.killzone.name;
      els.ictKzBadge.className = `badge ${ict.killzone.active ? "badge-green" : "badge-amber"}`;

      els.ictZone.textContent = `${ict.zone} (${ict.pctInRange}%)`;
      els.ictZone.className = ict.zone === "DISCOUNT" ? "text-green" : (ict.zone === "PREMIUM" ? "text-red" : "text-amber");

      els.ictMss.textContent = ict.mss.replace("_", " ");
      els.ictMss.className = ict.mss === "BULLISH_MSS" ? "text-green" : (ict.mss === "BEARISH_MSS" ? "text-red" : "text-muted");

      els.ictLiq.textContent = `${ict.bsl.toFixed(2)} / ${ict.ssl.toFixed(2)}`;
      els.ictSweep.textContent = ict.sweep.replace("_", " ");
      els.ictSweep.className = ict.sweep === "SSL_SWEEP" ? "text-green" : (ict.sweep === "BSL_SWEEP" ? "text-red" : "text-muted");

      const bf = ict.bullFvg ? `FVG ${ict.bullFvg.bottom}-${ict.bullFvg.top}` : (ict.bullOb ? `OB ${ict.bullOb.bottom}-${ict.bullOb.top}` : "None");
      const sf = ict.bearFvg ? `FVG ${ict.bearFvg.bottom}-${ict.bearFvg.top}` : (ict.bearOb ? `OB ${ict.bearOb.bottom}-${ict.bearOb.top}` : "None");
      els.ictBullPd.textContent = bf;
      els.ictBullPd.className = ict.bullFvg || ict.bullOb ? "text-green" : "text-muted";
      els.ictBearPd.textContent = sf;
      els.ictBearPd.className = ict.bearFvg || ict.bearOb ? "text-red" : "text-muted";
    }
    const kl = a.keyLevels;
    if (kl) {
      if (els.ictPdhl) els.ictPdhl.textContent = kl.pdh ? `${kl.pdh.toFixed(2)} / ${kl.pdl.toFixed(2)}` : "---";
      if (els.ictAsia) els.ictAsia.textContent = kl.asiaHigh ? `${kl.asiaHigh.toFixed(2)} / ${kl.asiaLow.toFixed(2)}` : "---";
    }
    if (a.regime && els.ictRegime) {
      els.ictRegime.textContent = `${a.regime.regime.split(" ")[0]} (${a.regime.adx})`;
      els.ictRegime.className = a.regime.adx >= 25 ? "text-green" : (a.regime.adx < 18 ? "text-amber" : "");
    }
    if (els.ictPower && a.institutionalScore != null) {
      els.ictPower.textContent = `${a.institutionalScore} / 100`;
      els.ictPower.className = a.institutionalScore >= 70 ? "text-green" : (a.institutionalScore >= 50 ? "text-gold" : "text-red");
    }

    // Order Flow & Volume Profile Card
    const of = a.orderFlow;
    if (of) {
      if (els.ofBiasBadge) {
        els.ofBiasBadge.textContent = of.tapeBias || "BALANCED";
        els.ofBiasBadge.className = `badge ${of.buyPct >= 58 ? "badge-green" : of.sellPct >= 58 ? "badge-red" : "badge-amber"}`;
      }
      if (els.ofBuyPct) els.ofBuyPct.textContent = `BUY ${Number(of.buyPct).toFixed(1)}%`;
      if (els.ofSellPct) els.ofSellPct.textContent = `SELL ${Number(of.sellPct).toFixed(1)}%`;
      if (els.ofBarBuy) els.ofBarBuy.style.width = `${Math.max(5, Math.min(95, Number(of.buyPct || 50)))}%`;
      if (els.ofDelta) {
        const dSign = of.barDelta >= 0 ? "+" : "";
        const cSign = of.cvd >= 0 ? "+" : "";
        els.ofDelta.textContent = `${dSign}${of.barDelta} / ${cSign}${of.cvd} (${of.cvdTrend})`;
        els.ofDelta.className = of.cvdTrend === "BULLISH" ? "text-green" : of.cvdTrend === "BEARISH" ? "text-red" : "text-amber";
      }
      if (els.ofCvdDiv) {
        els.ofCvdDiv.textContent = of.cvdDiv || "NONE";
        els.ofCvdDiv.className = of.cvdDiv.includes("BULL") ? "text-green" : of.cvdDiv.includes("BEAR") ? "text-red" : "text-muted";
      }
      if (els.ofPoc) els.ofPoc.textContent = of.poc ? Number(of.poc).toFixed(2) : "---";
      if (els.ofVa) els.ofVa.textContent = of.vah && of.val ? `${Number(of.vah).toFixed(2)} / ${Number(of.val).toFixed(2)}` : "---";
      if (els.ofAbs) {
        els.ofAbs.textContent = of.absorption || "NONE";
        els.ofAbs.className = of.absorption.includes("BULL") ? "text-green" : of.absorption.includes("BEAR") ? "text-red" : "text-muted";
      }
      if (els.ofPos) els.ofPos.textContent = `${of.vaPos || "---"} (${of.tapeSpeed || 0} t/m)`;
    }

    // TradingView + Pro Chart Heatmap Buyers & Sellers Walls
    const hmData = a.liquidityHeatmap;
    if (hmData) {
      const decHm = 2;
      const sellers = (hmData.topSellers && hmData.topSellers.length)
        ? hmData.topSellers
        : (hmData.levels || []).filter((lv) => lv.side === "ASK_WALL").sort((x, y) => y.intensity - x.intensity).slice(0, 4);
      const buyers = (hmData.topBuyers && hmData.topBuyers.length)
        ? hmData.topBuyers
        : (hmData.levels || []).filter((lv) => lv.side === "BID_WALL").sort((x, y) => y.intensity - x.intensity).slice(0, 4);
      const sellersDesc = [...sellers].sort((x, y) => Number(y.mid) - Number(x.mid));
      const buyersDesc = [...buyers].sort((x, y) => Number(y.mid) - Number(x.mid));

      const tvRatio = document.getElementById("tv-hm-ratio");
      if (tvRatio) {
        const bP = Number(hmData.buyPct ?? (of ? of.buyPct : 50)).toFixed(0);
        const sP = Number(hmData.sellPct ?? (100 - Number(bP))).toFixed(0);
        tvRatio.textContent = `ទិញ ${bP}% | លក់ ${sP}%`;
      }
      const tvSellersEl = document.getElementById("tv-hm-sellers");
      if (tvSellersEl) {
        tvSellersEl.innerHTML = sellersDesc.length
          ? sellersDesc.slice(0, 3).map((s) => {
              const hp = Math.round(Number(s.intensity || 0) * 100);
              return `<div class="tv-hm-row sell">
                <div class="tv-hm-fill" style="width:${Math.max(12, Math.min(100, hp))}%"></div>
                <span>🔴 លក់ <strong>${Number(s.mid).toFixed(decHm)}</strong></span>
                <span>${hp}% • ${escapeHtml(s.label || "ASK")}</span>
              </div>`;
            }).join("")
          : `<div class="muted-small">គ្មានជញ្ជាំងលក់ធំ</div>`;
      }
      const tvMidEl = document.getElementById("tv-hm-mid");
      if (tvMidEl) {
        const pocPx = Number(hmData.pocPrice || (of && of.poc) || q.bid || 0).toFixed(decHm);
        tvMidEl.textContent = `⚡ ${Number(q.bid || 0).toFixed(decHm)} | POC ${pocPx}`;
      }
      const tvBuyersEl = document.getElementById("tv-hm-buyers");
      if (tvBuyersEl) {
        tvBuyersEl.innerHTML = buyersDesc.length
          ? buyersDesc.slice(0, 3).map((b) => {
              const hp = Math.round(Number(b.intensity || 0) * 100);
              return `<div class="tv-hm-row buy">
                <div class="tv-hm-fill" style="width:${Math.max(12, Math.min(100, hp))}%"></div>
                <span>🟢 ទិញ <strong>${Number(b.mid).toFixed(decHm)}</strong></span>
                <span>${hp}% • ${escapeHtml(b.label || "BID")}</span>
              </div>`;
            }).join("")
          : `<div class="muted-small">គ្មានជញ្ជាំងទិញធំ</div>`;
      }

      // Sync same live MT5 + Heatmap walls onto MT5 Server Mix Dock
      const mt5Ratio = document.getElementById("mt5-hm-ratio");
      if (mt5Ratio) {
        const bP = Number(hmData.buyPct ?? (of ? of.buyPct : 50)).toFixed(0);
        const sP = Number(hmData.sellPct ?? (100 - Number(bP))).toFixed(0);
        mt5Ratio.textContent = `${m.mt5Sync?.bridgeConnected ? "MT5 LIVE" : "SPOT MIX"} ${bP}%B/${sP}%S`;
      }
      const mt5Sellers = document.getElementById("mt5-hm-sellers");
      if (mt5Sellers && tvSellersEl) mt5Sellers.innerHTML = tvSellersEl.innerHTML;
      const mt5Mid = document.getElementById("mt5-hm-mid");
      if (mt5Mid && tvMidEl) mt5Mid.textContent = `MT5 ${tvMidEl.textContent}`;
      const mt5Buyers = document.getElementById("mt5-hm-buyers");
      if (mt5Buyers && tvBuyersEl) mt5Buyers.innerHTML = tvBuyersEl.innerHTML;

      const ofHmEl = document.getElementById("of-heatmap-zones");
      if (ofHmEl) {
        const topS = sellersDesc[0];
        const topB = buyersDesc[0];
        ofHmEl.innerHTML =
          `<div style="font-weight:800;color:#fbbf24;">🔥 Heatmap អ្នកទិញ &amp; អ្នកលក់ច្រើន</div>` +
          `<div class="text-red">🔴 លក់ច្រើន: ${topS ? `<strong>${Number(topS.mid).toFixed(decHm)}</strong> (${Math.round(Number(topS.intensity) * 100)}% • ${escapeHtml(topS.label)})` : "---"}</div>` +
          `<div class="text-green">🟢 ទិញច្រើន: ${topB ? `<strong>${Number(topB.mid).toFixed(decHm)}</strong> (${Math.round(Number(topB.intensity) * 100)}% • ${escapeHtml(topB.label)})` : "---"}</div>`;
      }
      renderLiqInlineMini(state.liqMap || buildFallbackLiqFromMarket(m));
      if (state.chartMode === "heatmap-only") renderPureHeatmapOnlyPane();
      if (document.getElementById("tab-liqmap")?.classList.contains("active")) {
        renderAllHeatmapModules(state.liqMap || buildFallbackLiqFromMarket(m));
      }
    }

    // Instant BTCUSD Signal Card (Live Spot + ICT/Quant + Entry/SL/TP1/TP2)
    const bq = m.btcQuickSignal;
    if (bq && els.btcLivePx) {
      const bChg = Number(bq.chgPct || 0);
      const bSign = bChg >= 0 ? "+" : "";
      const btcPxNum = Number(bq.price || 0);
      if (state.prevBtcBid !== null && btcPxNum !== state.prevBtcBid) {
        const bCls = btcPxNum > state.prevBtcBid ? "tick-up-flash" : "tick-down-flash";
        els.btcLivePx.classList.remove("tick-up-flash", "tick-down-flash");
        void els.btcLivePx.offsetWidth;
        els.btcLivePx.classList.add(bCls);
      }
      state.prevBtcBid = btcPxNum;
      els.btcLivePx.textContent = `$${btcPxNum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      if (els.btcChgPct) {
        els.btcChgPct.textContent = `${bSign}${bChg.toFixed(2)}%`;
        els.btcChgPct.className = `muted-small ${bChg >= 0 ? "text-green" : "text-red"}`;
      }
      if (els.btcSigBadge) {
        const vTxt = `${bq.verdict || bq.overallSignal || "WAIT"} • ${bq.winProbPct ?? 50}%`;
        els.btcSigBadge.textContent = vTxt;
        const isBBuy = String(bq.direction || bq.verdict).includes("BUY");
        const isBSell = String(bq.direction || bq.verdict).includes("SELL");
        els.btcSigBadge.className = `badge ${isBBuy ? "badge-green badge-pulse-buy" : (isBSell ? "badge-red badge-pulse-sell" : "badge-amber")}`;
      }
      if (els.btcQuantLine) {
        const qPct = Math.max(Number(bq.bayesBuyPct || 50), Number(bq.bayesSellPct || 50)).toFixed(0);
        const qSide = Number(bq.bayesBuyPct || 50) >= Number(bq.bayesSellPct || 50) ? "BUY" : "SELL";
        els.btcQuantLine.textContent = `${qSide} ${qPct}% • 🎯 ${Number(bq.target10m || bq.price || 0).toFixed(2)}`;
        els.btcQuantLine.className = `mono ${qSide === "BUY" ? "text-green" : "text-red"}`;
      }
      if (els.btcEntry) els.btcEntry.textContent = bq.entryPrice ? `$${Number(bq.entryPrice).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "---";
      if (els.btcSl) els.btcSl.textContent = bq.slPrice ? `$${Number(bq.slPrice).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "---";
      if (els.btcTp1) els.btcTp1.textContent = bq.tp1Price ? `$${Number(bq.tp1Price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "---";
      if (els.btcTp2) {
        const t2 = bq.tp2Price ? `$${Number(bq.tp2Price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "---";
        const t3 = bq.tp3Price ? ` / $${Number(bq.tp3Price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "";
        els.btcTp2.textContent = `${t2}${t3}`;
      }
      if (els.btcReason) {
        const bSide = String(bq.direction || bq.verdict || "WAIT").includes("BUY") ? "BUY" : "SELL";
        els.btcReason.textContent = `${bSide} • Entry ${Number(bq.entryPrice || btcPxNum).toFixed(0)} | SL ${Number(bq.slPrice || 0).toFixed(0)} | TP1 ${Number(bq.tp1Price || 0).toFixed(0)} | TP2 ${Number(bq.tp2Price || 0).toFixed(0)} | TP3 ${Number(bq.tp3Price || 0).toFixed(0)}`;
      }
      if (els.btnSwitchBtc) {
        els.btnSwitchBtc.innerHTML = isBtcActive ? "&#x1FA99; Switch Back to XAUUSD" : "&#x1F4CA; Open BTC Chart &amp; Quant";
      }
    }

    // 8-Model Quant Math + ICT + Order Flow Card
    const qm = a.quantMath;
    if (qm) {
      if (els.qmCallBadge) {
        els.qmCallBadge.textContent = qm.quantCall || "NEUTRAL";
        els.qmCallBadge.className = `badge ${qm.quantSide === "BUY" ? "badge-green" : qm.quantSide === "SELL" ? "badge-red" : "badge-amber"}`;
      }
      if (els.qmBuyPct) els.qmBuyPct.textContent = `BUY ${Number(qm.bayesBuyPct ?? 50).toFixed(1)}%`;
      if (els.qmSellPct) els.qmSellPct.textContent = `SELL ${Number(qm.bayesSellPct ?? 50).toFixed(1)}%`;
      if (els.qmBarBuy) els.qmBarBuy.style.width = `${Math.max(8, Math.min(92, Number(qm.bayesBuyPct ?? 50)))}%`;
      if (els.qmBayes) els.qmBayes.textContent = `BF ${Number(qm.bayesFactor ?? 1).toFixed(2)}x • Sig ${Number(qm.logitBuyPct ?? 50).toFixed(0)}%`;
      if (els.qmCosine) {
        els.qmCosine.textContent = `${Number(qm.cosineAlignPct ?? 0).toFixed(0)}% (${qm.quantSide || "NEUTRAL"})`;
        els.qmCosine.className = Number(qm.cosineAlignPct) >= 35 ? (qm.quantSide === "BUY" ? "text-green" : "text-red") : "text-amber";
      }
      if (els.qmMarkov) els.qmMarkov.textContent = `${qm.markovState || "FLAT"} (${Number(qm.markovBuyPct ?? 50).toFixed(0)}%↑)`;
      if (els.qmKalman) {
        const kv = Number(qm.kalmanVel ?? 0);
        els.qmKalman.textContent = `${Number(qm.kalmanPrice ?? 0).toFixed(2)} (${kv >= 0 ? "+" : ""}${kv.toFixed(2)})`;
      }
      if (els.qmOu) {
        const oz = Number(qm.ouZ ?? 0);
        els.qmOu.textContent = `${Number(qm.ouMu ?? 0).toFixed(2)} (${oz >= 0 ? "+" : ""}${oz.toFixed(2)}σ | ${Number(qm.ouHalfLife ?? 0).toFixed(0)}b)`;
      }
      if (els.qmHurst) els.qmHurst.textContent = `H=${Number(qm.hurst ?? 0.5).toFixed(2)} ${qm.hurstRegime === "TREND PERSIST" ? "TREND" : qm.hurstRegime === "MEAN REVERT" ? "REV" : "MIX"} • E=${Number(qm.entropyNorm ?? 0.9).toFixed(2)}`;
      if (els.qmBarrier) els.qmBarrier.textContent = `${Number(qm.hitTp1ProbPct ?? 50).toFixed(1)}% (σ=${Number(qm.sigmaBar ?? 0).toFixed(2)})`;
      if (els.qmKelly) {
        const evVal = Number(qm.evR ?? 0);
        els.qmKelly.textContent = `${evVal >= 0 ? "+" : ""}${evVal.toFixed(2)}R / ${Number(qm.kellyPct ?? 0).toFixed(2)}%`;
        els.qmKelly.className = evVal > 0 ? "text-green" : "text-amber";
      }
      if (els.qmDrivers && Array.isArray(qm.drivers)) {
        els.qmDrivers.innerHTML = qm.drivers
          .slice(0, 6)
          .map((d) => {
            const cls = d.contrib > 0.08 ? "bull" : d.contrib < -0.08 ? "bear" : "";
            return `<span class="qm-pill ${cls}">${escapeHtml(d.name)} ${d.contrib >= 0 ? "+" : ""}${Number(d.contrib).toFixed(2)}</span>`;
          })
          .join("");
      }
      if (els.qmExplain) {
        els.qmExplain.textContent = state.langKm ? (qm.quantCallKm || qm.quantCall) : `${qm.quantCall} | Kelly ${Number(qm.kellyPct ?? 0).toFixed(2)}%`;
      }
    }

    renderMath31Studio();
    if (m.webSignals) renderWebSignals(m.webSignals);

    // Dual Neural AI Market Analyzer Card (UP vs DOWN Entry/SL/TP1-3)
    const aid = a.aiDual;
    if (aid) {
      if (els.aiVerdictBadge) {
        els.aiVerdictBadge.textContent = `${aid.aiVerdict || "AI"} • ${aid.confidencePct ?? 50}%`;
        els.aiVerdictBadge.className = `badge ${aid.primaryDir === "BUY" ? "badge-green badge-pulse-buy" : "badge-red badge-pulse-sell"}`;
      }
      if (els.aiUpPct) els.aiUpPct.textContent = `🟢 ឡើង ${Number(aid.upProbPct ?? 50).toFixed(1)}%`;
      if (els.aiDnPct) els.aiDnPct.textContent = `🔴 ចុះ ${Number(aid.downProbPct ?? 50).toFixed(1)}%`;
      if (els.aiBarUp) els.aiBarUp.style.width = `${Math.max(10, Math.min(90, Number(aid.upProbPct ?? 50)))}%`;
      const uP = aid.upPlan || {};
      const dP = aid.downPlan || {};
      if (els.aiBuyProb) els.aiBuyProb.textContent = `${Number(uP.probPct ?? aid.upProbPct ?? 50).toFixed(0)}%`;
      if (els.aiBuyEntry) els.aiBuyEntry.textContent = uP.entry ? Number(uP.entry).toFixed(2) : "---";
      if (els.aiBuySl) els.aiBuySl.textContent = uP.sl ? Number(uP.sl).toFixed(2) : "---";
      if (els.aiBuyTp1) els.aiBuyTp1.textContent = uP.tp1 ? Number(uP.tp1).toFixed(2) : "---";
      if (els.aiBuyTp2) els.aiBuyTp2.textContent = uP.tp2 ? Number(uP.tp2).toFixed(2) : "---";
      if (els.aiBuyTp3) els.aiBuyTp3.textContent = uP.tp3 ? Number(uP.tp3).toFixed(2) : "---";
      if (els.aiSellProb) els.aiSellProb.textContent = `${Number(dP.probPct ?? aid.downProbPct ?? 50).toFixed(0)}%`;
      if (els.aiSellEntry) els.aiSellEntry.textContent = dP.entry ? Number(dP.entry).toFixed(2) : "---";
      if (els.aiSellSl) els.aiSellSl.textContent = dP.sl ? Number(dP.sl).toFixed(2) : "---";
      if (els.aiSellTp1) els.aiSellTp1.textContent = dP.tp1 ? Number(dP.tp1).toFixed(2) : "---";
      if (els.aiSellTp2) els.aiSellTp2.textContent = dP.tp2 ? Number(dP.tp2).toFixed(2) : "---";
      if (els.aiSellTp3) els.aiSellTp3.textContent = dP.tp3 ? Number(dP.tp3).toFixed(2) : "---";
      if (els.aiFeaturesRow && Array.isArray(aid.features)) {
        els.aiFeaturesRow.innerHTML = aid.features
          .map((ft) => `<span class="qm-pill ${ft.bias === "UP" ? "bull" : ft.bias === "DOWN" ? "bear" : ""}">${escapeHtml(ft.name)} ${ft.score >= 0 ? "+" : ""}${ft.score}</span>`)
          .join("");
      }
      if (els.aiDxyRule) {
        els.aiDxyRule.textContent = aid.dxyRuleKm || "⚖️ ចំណាំ៖ បើ Dollar (DXY) ឡើង → មាសចុះ • បើ DXY ចុះ → មាសឡើង";
        const dChgAi = Number(aid.dxyChgPct ?? 0);
        els.aiDxyRule.className = `ai-dxy-rule ${dChgAi >= 0.03 ? "bear" : dChgAi <= -0.03 ? "bull" : ""}`;
      }
      if (els.aiAdviceKm) els.aiAdviceKm.textContent = aid.adviceKm || aid.verdictKm || "---";
    }

    const aa = a.allAiMaster;
    if (aa) {
      if (els.allAiTrapBadge) {
        els.allAiTrapBadge.textContent = aa.trapRiskKm || aa.trapRisk || "SCAN";
        els.allAiTrapBadge.className = `badge ${aa.trapRisk === "HIGH" ? "badge-red" : aa.trapRisk === "MEDIUM" ? "badge-amber" : "badge-green"}`;
      }
      if (els.allAiVerdictLine) {
        els.allAiVerdictLine.innerHTML = `${escapeHtml(aa.verdictKm || "---")}<div class="muted-small text-cyan" style="margin-top:2px;">${escapeHtml(aa.preMoveAdviceKm || "")}</div>`;
      }
      if (els.allAiVotesRow && Array.isArray(aa.engines)) {
        els.allAiVotesRow.innerHTML = aa.engines
          .map((eg) => {
            const cls = eg.dir === "BUY" ? "buy" : eg.dir === "SELL" ? "sell" : "";
            const ic = eg.dir === "BUY" ? "🟢" : eg.dir === "SELL" ? "🔴" : "🟡";
            return `<span class="allai-vote-pill ${cls}" title="${escapeHtml(eg.nameKm || eg.name)} (${eg.weightPct || 0}%)">${ic} ${escapeHtml(eg.name)} ${Number(eg.upPct ?? 50).toFixed(0)}%</span>`;
          })
          .join("");
      }
      if (els.allAiTricksList && Array.isArray(aa.tricks)) {
        els.allAiTricksList.innerHTML = aa.tricks
          .map((tr) => {
            const sevCls = tr.severity === "HIGH" ? "high" : tr.severity === "MED" ? "med" : "low";
            return `<div class="allai-trick-item ${sevCls}">
              <div class="allai-trick-title">${escapeHtml(tr.titleKm || "")}</div>
              <div class="allai-trick-detail">${escapeHtml(tr.detailKm || "")}</div>
              <div class="allai-trick-counter">🛡️ វិធីទប់ទល់៖ ${escapeHtml(tr.counterKm || "")}</div>
            </div>`;
          })
          .join("");
      }
      renderAllAiBigStudio(m);
    }

    // 10-Minute Market Forecast Card
    const f10 = a.forecast10m;
    if (f10) {
      if (els.f10DirBadge) {
        els.f10DirBadge.textContent = f10.directionKm || f10.direction || "WAIT";
        els.f10DirBadge.className = `badge ${f10.direction === "UP" ? "badge-green" : f10.direction === "DOWN" ? "badge-red" : "badge-amber"}`;
      }
      if (els.f10UpPct) els.f10UpPct.textContent = `ឡើង ${Number(f10.upProbPct ?? 50).toFixed(1)}%`;
      if (els.f10DnPct) els.f10DnPct.textContent = `ចុះ ${Number(f10.downProbPct ?? 50).toFixed(1)}%`;
      if (els.f10BarUp) els.f10BarUp.style.width = `${Math.max(10, Math.min(90, Number(f10.upProbPct ?? 50)))}%`;
      if (els.f10Target) {
        const mvSign = f10.expectedMoveUSD >= 0 ? "+" : "";
        els.f10Target.textContent = `${Number(f10.target10m || 0).toFixed(2)} (${mvSign}${Number(f10.expectedMoveUSD || 0).toFixed(2)}$)`;
        els.f10Target.className = f10.direction === "UP" ? "text-green" : f10.direction === "DOWN" ? "text-red" : "text-amber";
      }
      if (els.f10Range) els.f10Range.textContent = `${Number(f10.low10m || 0).toFixed(2)} - ${Number(f10.high10m || 0).toFixed(2)}`;
      if (els.f10Window) els.f10Window.textContent = f10.validWindowPP || "---";
      if (els.f10Hist) els.f10Hist.textContent = `${Number(f10.histUpPct || 50).toFixed(0)}%↑ / ${Number(f10.histDownPct || 50).toFixed(0)}%↓ (n=${f10.sampleCount || 0})`;
      if (els.f10Reasons) {
        const rsns = Array.isArray(f10.reasonsKm) ? f10.reasonsKm : [];
        els.f10Reasons.innerHTML = rsns.map((r) => `<div>• ${escapeHtml(r)}</div>`).join("");
      }
      if (els.f10Action) els.f10Action.textContent = f10.actionKm || "---";
    }
    savePaperState();

    // Risk Preview
    if (preview.valid) {
      els.rskLot.textContent = preview.lots.toFixed(2);
      els.rskUsd.textContent = `${fmtMoney(preview.riskUSD)} (${preview.actualRiskPct.toFixed(2)}%)`;
      els.rskSl.textContent = `$${preview.slDist.toFixed(2)}`;
      els.rskTp.textContent = `$${preview.tpDist.toFixed(2)}`;
      els.rskStatus.textContent = "READY — Manual Confirmation Required";
      els.rskStatus.className = "status-banner status-ok";
    } else {
      els.rskLot.textContent = "---";
      els.rskUsd.textContent = "---";
      els.rskSl.textContent = preview.slDist ? `$${preview.slDist.toFixed(2)}` : "---";
      els.rskTp.textContent = preview.tpDist ? `$${preview.tpDist.toFixed(2)}` : "---";
      els.rskStatus.textContent = `BLOCKED: ${preview.reason}`;
      els.rskStatus.className = "status-banner status-err";
    }

    if (els.btnTrailTog) {
      els.btnTrailTog.textContent = `TRAIL: ${state.options.trailOn ? "ON" : "OFF"}`;
      els.btnTrailTog.classList.toggle("text-green", state.options.trailOn);
    }

    // Positions Table
    els.tabPosCount.textContent = String(dispPositions.length);
    if (dispPositions.length === 0) {
      els.posTbody.innerHTML = `<tr><td colspan="8" class="empty-cell">No open positions (0 / ${state.options.maxPos} max)</td></tr>`;
    } else {
      els.posTbody.innerHTML = dispPositions
        .map((p) => {
          const plCls = p.livePL >= 0 ? "text-green" : "text-red";
          const actionCell = isMT5Live
            ? `<span class="muted-small">MT5 Live</span>`
            : `<button class="close-btn" data-close-ticket="${p.ticket}">Close</button>`;
          return `<tr>
            <td>#${p.ticket}</td>
            <td class="${p.side === "BUY" ? "text-green" : "text-red"}"><strong>${p.side}</strong></td>
            <td>${Number(p.lots).toFixed(2)}</td>
            <td>${Number(p.entry).toFixed(2)}</td>
            <td>${Number(p.sl).toFixed(2)}</td>
            <td>${Number(p.tp).toFixed(2)}</td>
            <td class="${plCls}"><strong>${fmtMoney(Number(p.livePL))}</strong></td>
            <td>${actionCell}</td>
          </tr>`;
        })
        .join("");
    }

    // History Table & Analytics (This Calendar Month + MT5 Live Month + Verified Screenshot Journal)
    const mj = m.monthJournal;
    const useMonth = state.histScope === "month" && mj && Array.isArray(mj.entries);
    const activeRows = useMonth ? mj.entries : dispHistory;
    const insightEl = document.getElementById("hist-month-insight");
    if (insightEl) {
      insightEl.textContent = useMonth && mj.playbookInsightKm ? mj.playbookInsightKm : "";
    }
    els.tabHistCount.textContent = String(activeRows.length);

    if (useMonth) {
      if (els.anTrades) els.anTrades.textContent = `${mj.totalTrades} (${mj.wins}W/${mj.losses}L)`;
      if (els.anWr) els.anWr.textContent = `${Number(mj.winRate || 0).toFixed(1)}%`;
      if (els.anPf) {
        const uSign = Number(mj.usdNet || 0) >= 0 ? "+" : "";
        els.anPf.textContent = `${uSign}${Number(mj.usdNet || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`;
        els.anPf.className = Number(mj.usdNet || 0) >= 0 ? "text-green" : "text-red";
      }
      if (els.anNet) {
        const cSign = Number(mj.uscNet || 0) >= 0 ? "+" : "";
        els.anNet.textContent = `${cSign}${Number(mj.uscNet || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USC`;
        els.anNet.className = Number(mj.uscNet || 0) >= 0 ? "text-cyan" : "text-red";
      }
      const fUsdEl = document.getElementById("founder-usd-stat");
      const fUscEl = document.getElementById("founder-usc-stat");
      if (fUsdEl) fUsdEl.textContent = `${Number(mj.usdNet || 0) >= 0 ? "+" : ""}${Number(mj.usdNet || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`;
      if (fUscEl) fUscEl.textContent = `${Number(mj.uscNet || 0) >= 0 ? "+" : ""}${Number(mj.uscNet || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USC`;
    } else {
      const grossWin = dispHistory.filter((x) => Number(x.pnl) > 0).reduce((s, x) => s + Number(x.pnl), 0);
      const grossLoss = Math.abs(dispHistory.filter((x) => Number(x.pnl) < 0).reduce((s, x) => s + Number(x.pnl), 0));
      const netSum = dispHistory.reduce((s, x) => s + Number(x.pnl), 0);
      const hWins = dispHistory.filter((x) => Number(x.pnl) >= 0).length;
      const hWr = dispHistory.length ? (hWins / dispHistory.length) * 100 : 0;
      const pf = grossLoss > 0 ? grossWin / grossLoss : (grossWin > 0 ? 9.99 : 0);
      if (els.anTrades) els.anTrades.textContent = String(dispHistory.length);
      if (els.anWr) els.anWr.textContent = `${hWr.toFixed(1)}%`;
      if (els.anPf) { els.anPf.textContent = pf.toFixed(2); els.anPf.className = ""; }
      if (els.anNet) {
        els.anNet.textContent = (netSum >= 0 ? "+" : "") + fmtMoney(netSum);
        els.anNet.className = netSum > 0 ? "text-green" : (netSum < 0 ? "text-red" : "");
      }
    }

    if (!activeRows || activeRows.length === 0) {
      els.histTbody.innerHTML = `<tr><td colspan="8" class="empty-cell">No closed trades recorded</td></tr>`;
    } else {
      els.histTbody.innerHTML = activeRows
        .map((h) => {
          const pnlNum = Number(h.pnl || 0);
          const cls = pnlNum >= 0 ? "text-green" : "text-red";
          const unit = h.unit || (isMT5Live ? (bridge.currency || "USD") : "USD");
          const entStr = h.entry && Number(h.entry) > 0 ? Number(h.entry).toFixed(2) : "---";
          const clsStr = h.close && Number(h.close) > 0 ? Number(h.close).toFixed(2) : "---";
          const pxTxt = `${entStr} &rarr; ${clsStr}`;
          const symTxt = `${escapeHtml(h.symbol || "XAUUSD")} <span class="muted-small">(${escapeHtml(unit)})</span>`;
          const canDel = useMonth && h.id && h.source !== "MT5_LIVE_MONTH";
          const delBtn = canDel ? `<button class="close-btn text-red" data-del-hist="${escapeHtml(h.id)}" style="padding:1px 6px;">&times;</button>` : "";
          const pnlSign = pnlNum >= 0 ? "+" : "";
          return `<tr>
            <td>${escapeHtml(h.time || "")}</td>
            <td>${symTxt}</td>
            <td class="${h.side === "BUY" ? "text-green" : "text-red"}"><strong>${escapeHtml(h.side || "")}</strong></td>
            <td>${Number(h.lots || 0).toFixed(2)}</td>
            <td>${pxTxt}</td>
            <td>${escapeHtml(h.reason || "")}</td>
            <td class="${cls}"><strong>${pnlSign}${pnlNum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${escapeHtml(unit)}</strong></td>
            <td>${delBtn}</td>
          </tr>`;
        })
        .join("");
    }

    drawChart();
  }

  function saveDrawings() {
    try {
      const key = `lirunex_tv_drawings_v1_${state.activeSymbol || "XAUUSD"}`;
      localStorage.setItem(key, JSON.stringify(state.drawings.slice(-60)));
    } catch (_) {}
  }

  function computeChartIndicators(allCandles) {
    const n = allCandles.length;
    const bbUpper = new Array(n).fill(null);
    const bbMid = new Array(n).fill(null);
    const bbLower = new Array(n).fill(null);
    const stVal = new Array(n).fill(null);
    const stDir = new Array(n).fill(0);
    const vwapArr = new Array(n).fill(null);
    const tenkan = new Array(n).fill(null);
    const kijun = new Array(n).fill(null);
    const spanA = new Array(n).fill(null);
    const spanB = new Array(n).fill(null);
    const stochK = new Array(n).fill(null);
    const stochD = new Array(n).fill(null);

    // Bollinger Bands (20, 2 sigma)
    for (let i = 19; i < n; i++) {
      let sum = 0;
      for (let j = i - 19; j <= i; j++) sum += allCandles[j].close;
      const mean = sum / 20;
      let varSum = 0;
      for (let j = i - 19; j <= i; j++) {
        const d = allCandles[j].close - mean;
        varSum += d * d;
      }
      const sd = Math.sqrt(varSum / 20);
      bbMid[i] = mean;
      bbUpper[i] = mean + 2.0 * sd;
      bbLower[i] = mean - 2.0 * sd;
    }

    // SuperTrend (10, 3.0 ATR)
    const tr = new Array(n).fill(0);
    const atr10 = new Array(n).fill(null);
    for (let i = 0; i < n; i++) {
      const c = allCandles[i];
      const pc = i > 0 ? allCandles[i - 1].close : c.open;
      tr[i] = Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
      if (i === 9) {
        let s = 0;
        for (let j = 0; j <= 9; j++) s += tr[j];
        atr10[i] = s / 10;
      } else if (i > 9) {
        atr10[i] = (atr10[i - 1] * 9 + tr[i]) / 10;
      }
    }
    let upperBandPrev = 0, lowerBandPrev = 0, prevDir = 1;
    for (let i = 10; i < n; i++) {
      const c = allCandles[i];
      const hl2 = (c.high + c.low) / 2;
      const a = atr10[i] || tr[i] || 1;
      let upperB = hl2 + 3.0 * a;
      let lowerB = hl2 - 3.0 * a;
      if (i > 10) {
        const pClose = allCandles[i - 1].close;
        if (upperB < upperBandPrev || pClose > upperBandPrev) upperB = upperB;
        else upperB = upperBandPrev;
        if (lowerB > lowerBandPrev || pClose < lowerBandPrev) lowerB = lowerB;
        else lowerB = lowerBandPrev;
      }
      let dir = prevDir;
      if (dir === -1 && c.close > upperBandPrev) dir = 1;
      else if (dir === 1 && c.close < lowerBandPrev) dir = -1;
      upperBandPrev = upperB;
      lowerBandPrev = lowerB;
      prevDir = dir;
      stDir[i] = dir;
      stVal[i] = dir === 1 ? lowerB : upperB;
    }

    // Session VWAP (rolling UTC-day cumulative typical price * tick volume)
    let cumPV = 0, cumV = 0, lastDay = null;
    for (let i = 0; i < n; i++) {
      const c = allCandles[i];
      const dayKey = c.time ? new Date(c.time * 1000).getUTCDate() : 0;
      if (lastDay !== null && dayKey !== lastDay) {
        cumPV = 0;
        cumV = 0;
      }
      lastDay = dayKey;
      const tp = (c.high + c.low + c.close) / 3;
      const v = Math.max(1, Number(c.volume || c.tickVolume || 10));
      cumPV += tp * v;
      cumV += v;
      vwapArr[i] = cumPV / cumV;
    }

    // Ichimoku Cloud (9, 26, 52)
    const midHL = (idx, len) => {
      if (idx < len - 1) return null;
      let hi = -Infinity, lo = Infinity;
      for (let j = idx - len + 1; j <= idx; j++) {
        hi = Math.max(hi, allCandles[j].high);
        lo = Math.min(lo, allCandles[j].low);
      }
      return (hi + lo) / 2;
    };
    for (let i = 0; i < n; i++) {
      tenkan[i] = midHL(i, 9);
      kijun[i] = midHL(i, 26);
      if (tenkan[i] !== null && kijun[i] !== null) spanA[i] = (tenkan[i] + kijun[i]) / 2;
      spanB[i] = midHL(i, 52);
    }

    // Stochastic (14, 3, 3)
    const rawK = new Array(n).fill(null);
    for (let i = 13; i < n; i++) {
      let hi = -Infinity, lo = Infinity;
      for (let j = i - 13; j <= i; j++) {
        hi = Math.max(hi, allCandles[j].high);
        lo = Math.min(lo, allCandles[j].low);
      }
      const span = hi - lo;
      rawK[i] = span > 0 ? ((allCandles[i].close - lo) / span) * 100 : 50;
    }
    for (let i = 15; i < n; i++) {
      if (rawK[i] !== null && rawK[i - 1] !== null && rawK[i - 2] !== null) {
        stochK[i] = (rawK[i] + rawK[i - 1] + rawK[i - 2]) / 3;
      }
    }
    for (let i = 17; i < n; i++) {
      if (stochK[i] !== null && stochK[i - 1] !== null && stochK[i - 2] !== null) {
        stochD[i] = (stochK[i] + stochK[i - 1] + stochK[i - 2]) / 3;
      }
    }

    // Classic Pivots (PP, R1, S1) from lookback window excluding live tail
    let pp = null, r1 = null, s1 = null;
    if (n >= 16) {
      let hi = -Infinity, lo = Infinity;
      const pEnd = Math.max(8, n - 1);
      const pStart = Math.max(0, pEnd - 48);
      for (let j = pStart; j < pEnd; j++) {
        hi = Math.max(hi, allCandles[j].high);
        lo = Math.min(lo, allCandles[j].low);
      }
      const cl = allCandles[pEnd - 1].close;
      pp = (hi + lo + cl) / 3;
      r1 = 2 * pp - lo;
      s1 = 2 * pp - hi;
    }
    return { bbUpper, bbMid, bbLower, stVal, stDir, vwapArr, tenkan, kijun, spanA, spanB, stochK, stochD, pivots: { pp, r1, s1 } };
  }

  function drawChart() {
    if (state.chartMode === "tradingview" || !state.market) return;
    const canvas = els.canvas;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const tw = Math.max(300, Math.floor(rect.width * dpr));
    const th = Math.max(200, Math.floor(rect.height * dpr));
    if (canvas.width !== tw) canvas.width = tw;
    if (canvas.height !== th) canvas.height = th;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const W = rect.width;
    const H = rect.height;
    const showOsc = Boolean(els.chkOsc && els.chkOsc.checked);
    const showSessions = Boolean(!els.chkSessions || els.chkSessions.checked);
    const showCone = Boolean(!els.chkCone || els.chkCone.checked);
    const padL = 8;
    const padR = W < 620 ? 86 : 108;
    const padT = 10;
    const timeBarH = 18;
    const padB = (showOsc ? Math.max(82, Math.round(H * 0.25)) : 8) + timeBarH;
    const plotW = W - padL - padR;
    const plotH = Math.max(80, H - padT - padB);
    const plotBottom = padT + plotH;

    // Resolve active open positions safely (MT5 Live or Paper Sim)
    const chartPositions =
      state.market?.mt5Bridge && state.market?.source === "MT5_BRIDGE" && Array.isArray(state.market.mt5Bridge.positions)
        ? state.market.mt5Bridge.positions
        : state.positions || [];

    // TradingView Supercharts dark obsidian background (#131722)
    ctx.fillStyle = "#131722";
    ctx.fillRect(0, 0, W, H);

    // Subtle centered Lirunex Au watermark
    ctx.save();
    ctx.translate(padL + plotW * 0.5, padT + plotH * 0.52);
    ctx.fillStyle = "rgba(234, 179, 8, 0.045)";
    ctx.strokeStyle = "rgba(234, 179, 8, 0.08)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -44);
    ctx.lineTo(36, -22);
    ctx.lineTo(36, 22);
    ctx.lineTo(0, 44);
    ctx.lineTo(-36, 22);
    ctx.lineTo(-36, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(234, 179, 8, 0.08)";
    ctx.font = "bold 22px Segoe UI, sans-serif";
    ctx.fillText(state.market.symbol === "BTCUSD" ? "LIRUNEX • ₿TC" : "LIRUNEX • Au", 0, 7);
    ctx.font = "bold 11px Consolas, monospace";
    ctx.fillStyle = "rgba(148, 163, 184, 0.12)";
    ctx.fillText(`${state.market.symbol || "XAUUSD"} • ${state.market.activeTF || "M1"}`, 0, 24);
    ctx.restore();

    const rawCandles = state.market.candles || [];
    const allCandles = state.replay.active ? rawCandles.slice(0, Math.max(25, state.replay.barLimit)) : rawCandles;
    if (allCandles.length < 2) return;

    const indState = state.indicators || {};
    const showIndOverlays = indState.bb || indState.st || indState.vwap || indState.ichi || indState.pivots || indState.stoch;
    const indCalc = showIndOverlays ? computeChartIndicators(allCandles) : null;

    const viewCount = Math.max(18, Math.min(allCandles.length, state.viewCount));
    const maxPan = Math.max(0, allCandles.length - viewCount);
    state.panOffset = Math.max(0, Math.min(maxPan, state.panOffset));
    const endIdx = allCandles.length - state.panOffset;
    const startIdx = Math.max(0, endIdx - viewCount);
    const candles = allCandles.slice(startIdx, endIdx);
    state.visibleCount = candles.length;

    let minP = Infinity;
    let maxP = -Infinity;
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const gi = startIdx + i;
      minP = Math.min(minP, c.low);
      maxP = Math.max(maxP, c.high);
      if (indState.ema !== false && state.options.showEma && c.ema200 !== null && c.ema200 !== undefined && Math.abs(c.ema200 - c.close) < Math.max(25, c.close * 0.015)) {
        minP = Math.min(minP, c.ema200);
        maxP = Math.max(maxP, c.ema200);
      }
      if (indCalc && indState.bb && indCalc.bbUpper[gi] !== null) {
        minP = Math.min(minP, indCalc.bbLower[gi]);
        maxP = Math.max(maxP, indCalc.bbUpper[gi]);
      }
      if (indCalc && indState.st && indCalc.stVal[gi] !== null && Math.abs(indCalc.stVal[gi] - c.close) < Math.max(35, c.close * 0.02)) {
        minP = Math.min(minP, indCalc.stVal[gi]);
        maxP = Math.max(maxP, indCalc.stVal[gi]);
      }
    }
    const f10Draw = state.market.analysis?.forecast10m;
    if (showCone && f10Draw && f10Draw.target10m > 0 && state.panOffset === 0) {
      minP = Math.min(minP, f10Draw.low10m || f10Draw.target10m);
      maxP = Math.max(maxP, f10Draw.high10m || f10Draw.target10m);
    }

    const margin = Math.max(1.2, (maxP - minP) * 0.12);
    minP -= margin;
    maxP += margin;
    const yOf = (p) => padT + ((maxP - p) / (maxP - minP)) * plotH;
    const pOfY = (y) => maxP - ((y - padT) / plotH) * (maxP - minP);

    const projSpace = showCone && f10Draw && f10Draw.target10m > 0 && state.panOffset === 0 ? 76 : 0;
    const stepX = (plotW - projSpace) / candles.length;
    const bodyW = Math.max(2, Math.floor(stepX * 0.68));
    const xOfIdx = (globalIdx) => padL + (globalIdx - startIdx + 0.5) * stepX;

    state.chartGeom = { padL, padR, padT, plotW, plotH, plotBottom, stepX, startIdx, endIdx, minP, maxP, yOf, pOfY, xOfIdx, allCandles, candles };

    // Collect right-axis price tags to de-collide automatically (zero overlapping text!)
    const rightTags = [];
    const pushRightTag = (price, label, bg, fg = "#ffffff", prio = 1) => {
      if (!price || price < minP || price > maxP) return;
      rightTags.push({ y: yOf(price), price, label, bg, fg, prio });
    };

    // Subtle TradingView Grid (#1e222d) + Right Axis Divider
    ctx.strokeStyle = "#1e222d";
    ctx.fillStyle = "#787b86";
    ctx.font = "10px Consolas, monospace";
    ctx.lineWidth = 1;
    const gridRows = 6;
    for (let i = 0; i <= gridRows; i++) {
      const p = minP + ((maxP - minP) * i) / gridRows;
      const y = yOf(p);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      const lblY = Math.max(padT + 9, Math.min(plotBottom - 4, y + 3));
      ctx.fillText(p.toFixed(2), W - padR + 6, lblY);
    }
    const vStep = Math.max(6, Math.round(candles.length / 6));
    for (let i = 0; i < candles.length; i += vStep) {
      const x = padL + (i + 0.5) * stepX;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, plotBottom);
      ctx.stroke();
    }

    // Session Background Bands (Asia / London / NY Killzones like TradingView Sessions)
    if (showSessions) {
      for (let i = 0; i < candles.length; i++) {
        const dtU = new Date((candles[i].time || 0) * 1000);
        const hU = dtU.getUTCHours();
        let sessCol = null;
        if (hU >= 0 && hU < 7) sessCol = "rgba(59, 130, 246, 0.032)";
        else if (hU >= 7 && hU < 12) sessCol = "rgba(245, 158, 11, 0.038)";
        else if (hU >= 12 && hU < 17) sessCol = "rgba(8, 153, 129, 0.045)";
        if (sessCol) {
          ctx.fillStyle = sessCol;
          ctx.fillRect(padL + i * stepX, padT, stepX + 0.6, plotH);
        }
      }
    }

    // Clean Horizontal Line Helper (NO cluttered left-edge text over candles!)
    function drawCleanLevel(price, color, shortLabel, dash = [4, 4], lw = 1, prio = 2, putAxisPill = false) {
      if (!price || price < minP || price > maxP) return;
      const y = yOf(price);
      ctx.save();
      ctx.setLineDash(dash);
      if (state.fxEnabled && dash && dash.length > 0 && prio >= 6) {
        ctx.lineDashOffset = -((Date.now() / 42) % 24);
      }
      ctx.lineWidth = lw;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.restore();
      if (putAxisPill) {
        pushRightTag(price, `${shortLabel} ${price.toFixed(2)}`, color, "#0c1018", prio);
      }
    }

    const sup = state.market.analysis.support ?? state.market.analysis.supportM15;
    const res = state.market.analysis.resistance ?? state.market.analysis.resistanceM15;
    const klDraw = state.market.analysis?.keyLevels;
    const ictDraw = state.market.analysis?.ict;
    const ict = state.market.analysis.ict;
    const ofData = state.market.analysis.orderFlow;

    if (state.options.showSr) {
      drawCleanLevel(sup, "rgba(8, 153, 129, 0.45)", "SUP", [3, 4], 1, 1, false);
      drawCleanLevel(res, "rgba(242, 54, 69, 0.45)", "RES", [3, 4], 1, 1, false);
    }
    if (state.options.showLiq && klDraw) {
      if (klDraw.pdh > 0) drawCleanLevel(klDraw.pdh, "#f97316", "PDH", [5, 4], 1, 3, true);
      if (klDraw.pdl > 0) drawCleanLevel(klDraw.pdl, "#06b6d4", "PDL", [5, 4], 1, 3, true);
      if (klDraw.asiaHigh > 0) drawCleanLevel(klDraw.asiaHigh, "rgba(168, 85, 247, 0.5)", "ASH", [2, 3], 0.9, 1, false);
      if (klDraw.asiaLow > 0) drawCleanLevel(klDraw.asiaLow, "rgba(168, 85, 247, 0.5)", "ASL", [2, 3], 0.9, 1, false);
    }
    if (state.options.showLiq && ictDraw && ictDraw.oteBuyHigh > 0 && ictDraw.oteBuyLow > 0) {
      const yOteTop = Math.max(padT, yOf(ictDraw.oteBuyHigh));
      const yOteBot = Math.min(plotBottom, yOf(ictDraw.oteBuyLow));
      if (yOteBot > yOteTop) {
        ctx.fillStyle = "rgba(168, 85, 247, 0.06)";
        ctx.fillRect(padL, yOteTop, plotW, yOteBot - yOteTop);
      }
    }

    // CoinAnk / Bookmap Thermal Liquidation Heatmap & Heavy Buyer/Seller Walls on Pro Chart
    const hm = state.market.analysis.liquidityHeatmap;
    if (hm && hm.levels && (!els.chkHeatmap || els.chkHeatmap.checked)) {
      const hmLabelYs = [];
      const sortedHm = [...hm.levels].sort((a, b) => Number(b.intensity || 0) - Number(a.intensity || 0));
      for (const lv of hm.levels) {
        const yTop = Math.max(padT, yOf(lv.priceHigh));
        const yBot = Math.min(plotBottom, yOf(lv.priceLow));
        if (yBot <= yTop) continue;
        const inten = Number(lv.intensity || 0);
        const cLeft = inten >= 0.72
          ? (lv.side === "ASK_WALL" ? "rgba(250, 204, 21, 0.08)" : "rgba(34, 211, 238, 0.08)")
          : "rgba(45, 212, 191, 0.03)";
        const cRight = inten >= 0.75
          ? (lv.side === "ASK_WALL" ? "rgba(250, 204, 21, 0.38)" : "rgba(16, 185, 129, 0.38)")
          : (lv.side === "ASK_WALL" ? "rgba(244, 63, 94, 0.24)" : "rgba(56, 189, 248, 0.22)");
        const grad = ctx.createLinearGradient(padL, 0, W - padR, 0);
        grad.addColorStop(0, cLeft);
        grad.addColorStop(0.65, cRight);
        grad.addColorStop(1, cRight);
        ctx.fillStyle = grad;
        ctx.fillRect(padL, yTop, plotW, yBot - yTop);
        const barW = Math.max(8, inten * 90);
        ctx.fillStyle = inten >= 0.75 ? "rgba(250, 204, 21, 0.85)" : (lv.side === "ASK_WALL" ? "rgba(244, 63, 94, 0.72)" : "rgba(16, 185, 129, 0.72)");
        ctx.fillRect(W - padR - barW, yTop + 1, barW, Math.max(2.5, yBot - yTop - 1));
      }
      for (const lv of sortedHm.slice(0, 6)) {
        if (Number(lv.intensity || 0) < 0.50) continue;
        const yMid = (yOf(lv.priceHigh) + yOf(lv.priceLow)) * 0.5;
        if (yMid < padT + 10 || yMid > plotBottom - 10) continue;
        if (hmLabelYs.some((ly) => Math.abs(ly - yMid) < 14)) continue;
        hmLabelYs.push(yMid);
        const pct = Math.round(Number(lv.intensity || 0) * 100);
        const sideKm = lv.side === "ASK_WALL" ? "🔥 SHORT LIQ" : (lv.side === "BID_WALL" ? "💧 LONG LIQ" : "🟡 POC");
        ctx.font = "bold 9.5px Consolas, monospace";
        ctx.fillStyle = lv.side === "ASK_WALL" ? "#fde047" : (lv.side === "BID_WALL" ? "#6ee7b7" : "#38bdf8");
        ctx.fillText(`${sideKm} ${Number(lv.mid).toFixed(2)} (${pct}%)`, W - padR - 216, yMid + 3);
      }
    }

    // ICT Overlays (FVGs, OBs with right-edge non-colliding badges)
    if (ict && els.chkIctOverlay && els.chkIctOverlay.checked) {
      const drawnLabels = [];
      for (const fvg of ict.activeFvgs || []) {
        const localStart = Math.max(0, fvg.startIdx - startIdx);
        if (fvg.startIdx >= endIdx) continue;
        const x1 = padL + localStart * stepX;
        const yTop = Math.max(padT, yOf(fvg.top));
        const yBot = Math.min(plotBottom, yOf(fvg.bottom));
        if (yBot <= yTop) continue;
        ctx.fillStyle = fvg.side === "BULL" ? "rgba(8, 153, 129, 0.13)" : "rgba(242, 54, 69, 0.13)";
        ctx.fillRect(x1, yTop, (W - padR) - x1, Math.max(2, yBot - yTop));
        ctx.strokeStyle = fvg.side === "BULL" ? "rgba(8, 153, 129, 0.42)" : "rgba(242, 54, 69, 0.42)";
        ctx.strokeRect(x1, yTop, (W - padR) - x1, Math.max(2, yBot - yTop));
        if (!drawnLabels.some((ly) => Math.abs(ly - yTop) < 12)) {
          drawnLabels.push(yTop);
          ctx.fillStyle = fvg.side === "BULL" ? "rgba(134, 239, 172, 0.85)" : "rgba(252, 165, 165, 0.85)";
          ctx.font = "9px Consolas, monospace";
          ctx.fillText(`${fvg.side} FVG`, Math.min(W - padR - 54, x1 + 4), yTop + 9);
        }
      }
      for (const ob of [ict.bullOb, ict.bearOb]) {
        if (!ob || ob.startIdx >= endIdx) continue;
        const localStart = Math.max(0, ob.startIdx - startIdx);
        const x1 = padL + localStart * stepX;
        const yTop = Math.max(padT, yOf(ob.top));
        const yBot = Math.min(plotBottom, yOf(ob.bottom));
        if (yBot <= yTop) continue;
        ctx.fillStyle = ob.side === "BULL" ? "rgba(56, 189, 248, 0.11)" : "rgba(245, 158, 11, 0.11)";
        ctx.fillRect(x1, yTop, (W - padR) - x1, Math.max(2, yBot - yTop));
        if (!drawnLabels.some((ly) => Math.abs(ly - yBot) < 12)) {
          drawnLabels.push(yBot);
          ctx.fillStyle = ob.side === "BULL" ? "#38bdf8" : "#f59e0b";
          ctx.font = "9px Consolas, monospace";
          ctx.fillText(`${ob.side} OB`, Math.min(W - padR - 48, x1 + 4), yBot - 3);
        }
      }
      if (ict.equilibrium > 0) drawCleanLevel(ict.equilibrium, "rgba(234, 179, 8, 0.55)", "EQ", [5, 5], 1, 2, true);
      if (ict.bsl > 0) drawCleanLevel(ict.bsl, "#f23645", "BSL", [3, 3], 1, 4, true);
      if (ict.ssl > 0) drawCleanLevel(ict.ssl, "#089981", "SSL", [3, 3], 1, 4, true);
      if (ofData && ofData.poc > 0) drawCleanLevel(ofData.poc, "#ec4899", "POC", [2, 2], 1.1, 3, true);
    }

    // TradingView Built-In Bottom Volume Histogram (15% height inside price pane)
    let maxVol = 1;
    for (const c of candles) maxVol = Math.max(maxVol, Number(c.volume || 0), Math.abs(c.close - c.open) * 100);
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const v = Number(c.volume || 0) || Math.abs(c.close - c.open) * 100;
      const vh = Math.min(plotH * 0.16, (v / maxVol) * plotH * 0.16);
      const cx = padL + i * stepX + stepX / 2;
      ctx.fillStyle = c.close >= c.open ? "rgba(8, 153, 129, 0.24)" : "rgba(242, 54, 69, 0.24)";
      ctx.fillRect(cx - bodyW / 2, plotBottom - vh, bodyW, vh);
    }

    // Price Action Renderer: TradingView Candles / Hollow / Area+Line
    if (state.chartStyle === "area") {
      ctx.save();
      const grad = ctx.createLinearGradient(0, padT, 0, plotBottom);
      grad.addColorStop(0, "rgba(41, 98, 255, 0.34)");
      grad.addColorStop(1, "rgba(41, 98, 255, 0.01)");
      ctx.beginPath();
      for (let i = 0; i < candles.length; i++) {
        const cx = padL + i * stepX + stepX / 2;
        const cy = yOf(candles[i].close);
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      ctx.strokeStyle = "#2962ff";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.lineTo(padL + (candles.length - 0.5) * stepX, plotBottom);
      ctx.lineTo(padL + 0.5 * stepX, plotBottom);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    } else {
      for (let i = 0; i < candles.length; i++) {
        const c = candles[i];
        const cx = padL + i * stepX + stepX / 2;
        const cClose = (i === candles.length - 1 && state.panOffset === 0 && state.smoothBid != null && Math.abs(state.smoothBid - c.close) < 25)
          ? state.smoothBid
          : c.close;
        const bull = cClose >= c.open;
        const clr = bull ? "#089981" : "#f23645";

        ctx.strokeStyle = clr;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, yOf(Math.max(c.high, cClose)));
        ctx.lineTo(cx, yOf(Math.min(c.low, cClose)));
        ctx.stroke();

        const yO = yOf(c.open);
        const yC = yOf(cClose);
        const top = Math.min(yO, yC);
        const bh = Math.max(1.5, Math.abs(yO - yC));
        if (state.chartStyle === "hollow" && bull) {
          ctx.fillStyle = "#131722";
          ctx.fillRect(cx - bodyW / 2, top, bodyW, bh);
          ctx.strokeRect(cx - bodyW / 2, top, bodyW, bh);
        } else {
          ctx.fillStyle = clr;
          ctx.fillRect(cx - bodyW / 2, top, bodyW, bh);
        }

        if (state.options.showArrows && c.signalMarker === "BUY") {
          const bob = state.fxEnabled ? Math.sin(Date.now() / 240 + i) * 2.2 : 0;
          const ay = yOf(c.low) + 12 + bob;
          ctx.fillStyle = "#089981";
          ctx.beginPath();
          ctx.moveTo(cx, ay - 7);
          ctx.lineTo(cx - 4.5, ay);
          ctx.lineTo(cx + 4.5, ay);
          ctx.closePath();
          ctx.fill();
        } else if (state.options.showArrows && c.signalMarker === "SELL") {
          const bob = state.fxEnabled ? Math.sin(Date.now() / 240 + i) * 2.2 : 0;
          const ay = yOf(c.high) - 12 - bob;
          ctx.fillStyle = "#f23645";
          ctx.beginPath();
          ctx.moveTo(cx, ay + 7);
          ctx.lineTo(cx - 4.5, ay);
          ctx.lineTo(cx + 4.5, ay);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Bookmap / Zin Heatmap Glowing Volume & Liquidation Balloons (Buyers vs Sellers)
    function drawZinBalloon(cx, cy, rad, isBuy, textVal) {
      ctx.save();
      const pulse = state.fxEnabled ? 1 + Math.sin(Date.now() / 360 + cx * 0.03) * 0.06 : 1;
      const r = Math.max(4, rad * pulse);
      const rg = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.28, r * 0.1, cx, cy, r);
      if (isBuy) {
        rg.addColorStop(0, "rgba(167, 243, 208, 0.92)");
        rg.addColorStop(0.55, "rgba(16, 185, 129, 0.56)");
        rg.addColorStop(1, "rgba(6, 182, 212, 0.14)");
      } else {
        rg.addColorStop(0, "rgba(254, 205, 211, 0.92)");
        rg.addColorStop(0.55, "rgba(244, 63, 94, 0.56)");
        rg.addColorStop(1, "rgba(245, 158, 11, 0.14)");
      }
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = isBuy ? "rgba(52, 211, 153, 0.88)" : "rgba(251, 113, 133, 0.88)";
      ctx.stroke();
      if (textVal && r >= 10) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 8.5px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(textVal, cx, cy + 3);
        ctx.textAlign = "left";
      }
      ctx.restore();
    }

    const chkBubblesEl = document.getElementById("chk-bubbles");
    if (candles.length >= 6 && (!chkBubblesEl || chkBubblesEl.checked) && (!els.chkHeatmap || els.chkHeatmap.checked)) {
      const avgV = Math.max(1, candles.reduce((s, c) => s + Number(c.volume || 1), 0) / candles.length);
      for (let i = 0; i < candles.length; i++) {
        const c = candles[i];
        const vRatio = Number(c.volume || 1) / avgV;
        const rngC = Math.max(0.05, Number(c.high) - Number(c.low));
        const bodyC = Number(c.close) - Number(c.open);
        const upWick = (Number(c.high) - Math.max(Number(c.open), Number(c.close))) / rngC;
        const dnWick = (Math.min(Number(c.open), Number(c.close)) - Number(c.low)) / rngC;
        const isSpike = vRatio >= 1.22 || upWick >= 0.42 || dnWick >= 0.42;
        if (!isSpike) continue;
        const cx = padL + i * stepX + stepX / 2;
        // Aggressive buyer absorption / lower-wick bounce -> Green Balloon; seller rejection / upper-wick sweep -> Red Balloon
        const isBuyBalloon = dnWick > upWick + 0.12 ? true : (upWick > dnWick + 0.12 ? false : bodyC >= 0);
        const anchorPx = isBuyBalloon
          ? (dnWick >= 0.38 ? Number(c.low) : (Number(c.open) + Number(c.close)) * 0.5)
          : (upWick >= 0.38 ? Number(c.high) : (Number(c.open) + Number(c.close)) * 0.5);
        const cy = Math.max(padT + 10, Math.min(plotBottom - 10, yOf(anchorPx)));
        const rad = Math.max(5.5, Math.min(18, 4.5 + vRatio * 4.4));
        const lbl = rad >= 10.5 ? `${vRatio.toFixed(1)}x` : "";
        drawZinBalloon(cx, cy, rad, isBuyBalloon, lbl);
      }
    }

    // EMAs
    function drawEMA(key, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < candles.length; i++) {
        const val = candles[i][key];
        if (val === null || val === undefined) continue;
        const cx = padL + i * stepX + stepX / 2;
        const cy = yOf(val);
        if (cy < padT - 40 || cy > plotBottom + 40) continue;
        if (!started) {
          ctx.moveTo(cx, cy);
          started = true;
        } else {
          ctx.lineTo(cx, cy);
        }
      }
      ctx.stroke();
    }
    if (state.options.showEma && indState.ema !== false) {
      drawEMA("ema20", "#38bdf8");
      drawEMA("ema50", "#f59e0b");
      drawEMA("ema200", "#eab308");
    }

    // Helper to draw computed full-history series across visible viewport
    function drawSeries(arr, color, lw = 1.2, dash = []) {
      if (!arr) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      if (dash.length) ctx.setLineDash(dash);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < candles.length; i++) {
        const val = arr[startIdx + i];
        if (val === null || val === undefined) continue;
        const cx = padL + i * stepX + stepX / 2;
        const cy = yOf(val);
        if (cy < padT - 40 || cy > plotBottom + 40) continue;
        if (!started) { ctx.moveTo(cx, cy); started = true; }
        else ctx.lineTo(cx, cy);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Ichimoku Cloud (9/26/52)
    if (indCalc && indState.ichi) {
      ctx.save();
      for (let i = 1; i < candles.length; i++) {
        const g0 = startIdx + i - 1, g1 = startIdx + i;
        const a0 = indCalc.spanA[g0], b0 = indCalc.spanB[g0];
        const a1 = indCalc.spanA[g1], b1 = indCalc.spanB[g1];
        if (a0 == null || b0 == null || a1 == null || b1 == null) continue;
        const x0 = padL + (i - 1 + 0.5) * stepX;
        const x1 = padL + (i + 0.5) * stepX;
        ctx.fillStyle = a1 >= b1 ? "rgba(8, 153, 129, 0.12)" : "rgba(242, 54, 69, 0.12)";
        ctx.beginPath();
        ctx.moveTo(x0, Math.max(padT, Math.min(plotBottom, yOf(a0))));
        ctx.lineTo(x1, Math.max(padT, Math.min(plotBottom, yOf(a1))));
        ctx.lineTo(x1, Math.max(padT, Math.min(plotBottom, yOf(b1))));
        ctx.lineTo(x0, Math.max(padT, Math.min(plotBottom, yOf(b0))));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      drawSeries(indCalc.tenkan, "#38bdf8", 1.1);
      drawSeries(indCalc.kijun, "#f43f5e", 1.2);
    }

    // Bollinger Bands (20, 2 sigma)
    if (indCalc && indState.bb) {
      ctx.save();
      ctx.beginPath();
      let started = false;
      const ptsLo = [];
      for (let i = 0; i < candles.length; i++) {
        const gi = startIdx + i;
        const u = indCalc.bbUpper[gi], l = indCalc.bbLower[gi];
        if (u == null || l == null) continue;
        const cx = padL + i * stepX + stepX / 2;
        const yu = Math.max(padT, Math.min(plotBottom, yOf(u)));
        const yl = Math.max(padT, Math.min(plotBottom, yOf(l)));
        if (!started) { ctx.moveTo(cx, yu); started = true; }
        else ctx.lineTo(cx, yu);
        ptsLo.push([cx, yl]);
      }
      for (let i = ptsLo.length - 1; i >= 0; i--) ctx.lineTo(ptsLo[i][0], ptsLo[i][1]);
      ctx.closePath();
      ctx.fillStyle = "rgba(168, 85, 247, 0.065)";
      ctx.fill();
      ctx.restore();
      drawSeries(indCalc.bbUpper, "rgba(168, 85, 247, 0.78)", 1.0, [3, 2]);
      drawSeries(indCalc.bbMid, "rgba(168, 85, 247, 0.45)", 1.0, [2, 3]);
      drawSeries(indCalc.bbLower, "rgba(168, 85, 247, 0.78)", 1.0, [3, 2]);
    }

    // Session VWAP
    if (indCalc && indState.vwap) {
      drawSeries(indCalc.vwapArr, "#fde047", 1.45);
      const lastVw = indCalc.vwapArr[endIdx - 1];
      if (lastVw) pushRightTag(lastVw, `VWAP ${lastVw.toFixed(2)}`, "#eab308", "#0c1018", 4);
    }

    // SuperTrend (10, 3.0 ATR)
    if (indCalc && indState.st) {
      ctx.save();
      ctx.lineWidth = 1.8;
      for (let i = 1; i < candles.length; i++) {
        const g0 = startIdx + i - 1, g1 = startIdx + i;
        const v0 = indCalc.stVal[g0], v1 = indCalc.stVal[g1];
        const d1 = indCalc.stDir[g1];
        if (v0 == null || v1 == null || d1 === 0) continue;
        const x0 = padL + (i - 1 + 0.5) * stepX;
        const x1 = padL + (i + 0.5) * stepX;
        const y0 = yOf(v0), y1 = yOf(v1);
        if (y0 < padT - 30 || y0 > plotBottom + 30 || y1 < padT - 30 || y1 > plotBottom + 30) continue;
        ctx.strokeStyle = d1 === 1 ? "#22c55e" : "#ef4444";
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        if (indCalc.stDir[g0] !== 0 && indCalc.stDir[g0] !== d1) {
          ctx.fillStyle = d1 === 1 ? "#22c55e" : "#ef4444";
          ctx.beginPath();
          ctx.arc(x1, y1, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Classic Pivot Points (PP / R1 / S1)
    if (indCalc && indState.pivots && indCalc.pivots.pp) {
      drawCleanLevel(indCalc.pivots.r1, "rgba(244, 63, 94, 0.55)", "R1", [2, 4], 1, 2, true);
      drawCleanLevel(indCalc.pivots.pp, "rgba(250, 204, 21, 0.55)", "PP", [2, 4], 1, 2, true);
      drawCleanLevel(indCalc.pivots.s1, "rgba(34, 197, 94, 0.55)", "S1", [2, 4], 1, 2, true);
    }

    // Swing Market Structure Labels (HH / HL / LH / LL) - deduped spacing
    if (ict && Array.isArray(ict.swingPoints)) {
      ctx.font = "bold 9px Consolas, monospace";
      let lastSpX = -999;
      for (const sp of ict.swingPoints) {
        const localIdx = sp.startIdx - startIdx;
        if (localIdx < 0 || localIdx >= candles.length) continue;
        const sx = padL + localIdx * stepX + stepX / 2;
        if (Math.abs(sx - lastSpX) < 18) continue;
        lastSpX = sx;
        const sy = Math.max(padT + 28, Math.min(plotBottom - 8, yOf(sp.price) + (sp.side === "H" ? -6 : 11)));
        ctx.fillStyle = sp.type === "HH" || sp.type === "HL" ? "#089981" : "#f23645";
        ctx.fillText(sp.type, sx - 7, sy);
      }
    }

    // Projected ICT Pre-Market Trade Plan (Entry Zone / SL / TP1 / TP2 with crisp Right-Axis Pills!)
    const tp = state.market.analysis?.tradePlan;
    if (state.options.showPlan && tp && chartPositions.length === 0) {
      ctx.save();
      if (tp.entryHigh > tp.entryLow && tp.entryLow > 0) {
        const yETop = Math.max(padT, yOf(tp.entryHigh));
        const yEBot = Math.min(plotBottom, yOf(tp.entryLow));
        if (yEBot > yETop) {
          ctx.fillStyle = "rgba(234, 179, 8, 0.11)";
          ctx.fillRect(padL, yETop, plotW, yEBot - yETop);
        }
      }
      drawCleanLevel(tp.entryPrice, "#eab308", `${tp.direction} ENT`, [], 1.3, 9, true);
      drawCleanLevel(tp.slPrice, "#f23645", "SL", [4, 3], 1.2, 8, true);
      drawCleanLevel(tp.tp1Price, "#089981", `TP1`, [4, 3], 1.1, 7, true);
      drawCleanLevel(tp.tp2Price, "#10b981", `TP2`, [4, 3], 1.0, 6, true);
      drawCleanLevel(tp.tp3Price, "#38bdf8", `TP3`, [3, 3], 0.95, 5, true);
      ctx.restore();
    }

    // Open Positions lines
    for (const p of chartPositions) {
      drawCleanLevel(p.entry, "#2962ff", `${p.side}`, [], 1.5, 10, true);
      if (p.sl > 0) drawCleanLevel(p.sl, "#f23645", "SL", [3, 3], 1.2, 9, true);
      if (p.tp > 0) drawCleanLevel(p.tp, "#089981", "TP", [3, 3], 1.2, 9, true);
    }

    // User TradingView Drawings (Trend, HLine, Fib, Box, Long/Short RR)
    const allShapes = state.drawDraft ? [...state.drawings, state.drawDraft] : state.drawings;
    for (const dr of allShapes) {
      if (dr.tf && dr.tf !== state.activeTF) continue;
      ctx.save();
      if (dr.type === "hline" && dr.p1 >= minP && dr.p1 <= maxP) {
        drawCleanLevel(dr.p1, "#2962ff", "LINE", [6, 3], 1.4, 8, true);
      } else if (dr.type === "trend" && dr.i2 !== undefined) {
        const x1 = xOfIdx(dr.i1), y1 = yOf(dr.p1), x2 = xOfIdx(dr.i2), y2 = yOf(dr.p2);
        ctx.strokeStyle = "#2962ff";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.fillStyle = "#60a5fa";
        ctx.beginPath();
        ctx.arc(x1, y1, 3, 0, Math.PI * 2);
        ctx.arc(x2, y2, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (dr.type === "box" && dr.i2 !== undefined) {
        const x1 = Math.min(xOfIdx(dr.i1), xOfIdx(dr.i2));
        const x2 = Math.max(xOfIdx(dr.i1), xOfIdx(dr.i2));
        const y1 = Math.min(yOf(dr.p1), yOf(dr.p2));
        const y2 = Math.max(yOf(dr.p1), yOf(dr.p2));
        ctx.fillStyle = "rgba(41, 98, 255, 0.14)";
        ctx.strokeStyle = "#2962ff";
        ctx.lineWidth = 1.2;
        ctx.fillRect(x1, y1, Math.max(4, x2 - x1), Math.max(4, y2 - y1));
        ctx.strokeRect(x1, y1, Math.max(4, x2 - x1), Math.max(4, y2 - y1));
      } else if (dr.type === "fib" && dr.i2 !== undefined) {
        const xL = Math.max(padL, Math.min(xOfIdx(dr.i1), xOfIdx(dr.i2)));
        const xR = Math.min(W - padR, Math.max(xOfIdx(dr.i1), xOfIdx(dr.i2)) + 60);
        const dp = dr.p2 - dr.p1;
        const lvls = [
          [0.0, "#787b86", "0"],
          [0.382, "#f59e0b", "0.382"],
          [0.5, "#eab308", "0.5"],
          [0.618, "#089981", "0.618"],
          [0.705, "#38bdf8", "0.705 OTE"],
          [0.786, "#a855f7", "0.786"],
          [1.0, "#787b86", "1"],
        ];
        const y618 = yOf(dr.p1 + dp * 0.618);
        const y786 = yOf(dr.p1 + dp * 0.786);
        ctx.fillStyle = "rgba(56, 189, 248, 0.08)";
        ctx.fillRect(xL, Math.min(y618, y786), Math.max(20, xR - xL), Math.abs(y786 - y618));
        ctx.font = "9px Consolas, monospace";
        for (const [ratio, col, lbl] of lvls) {
          const fp = dr.p1 + dp * ratio;
          const fy = yOf(fp);
          if (fy < padT || fy > plotBottom) continue;
          ctx.strokeStyle = col;
          ctx.lineWidth = ratio === 0.705 ? 1.4 : 0.9;
          ctx.beginPath();
          ctx.moveTo(xL, fy);
          ctx.lineTo(xR, fy);
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.fillText(`${lbl} (${fp.toFixed(2)})`, xL + 4, fy - 2);
        }
      } else if (dr.type === "rr" && dr.i2 !== undefined) {
        const x1 = Math.max(padL, Math.min(xOfIdx(dr.i1), xOfIdx(dr.i2)));
        const x2 = Math.min(W - padR, Math.max(xOfIdx(dr.i1), xOfIdx(dr.i2), x1 + 75));
        const entry = dr.p1;
        const tgt = dr.p2;
        const sl = entry - (tgt - entry) * 0.5;
        const yE = yOf(entry), yT = yOf(tgt), yS = yOf(sl);
        ctx.fillStyle = "rgba(8, 153, 129, 0.18)";
        ctx.fillRect(x1, Math.min(yE, yT), x2 - x1, Math.abs(yT - yE));
        ctx.fillStyle = "rgba(242, 54, 69, 0.18)";
        ctx.fillRect(x1, Math.min(yE, yS), x2 - x1, Math.abs(yS - yE));
        ctx.strokeStyle = "#eab308";
        ctx.beginPath();
        ctx.moveTo(x1, yE);
        ctx.lineTo(x2, yE);
        ctx.stroke();
        ctx.fillStyle = "#fde047";
        ctx.font = "bold 9px Consolas, monospace";
        ctx.fillText(`${tgt >= entry ? "LONG" : "SHORT"} 1:2.0 | Tgt ${tgt.toFixed(2)}`, x1 + 4, yE - 3);
      }
      ctx.restore();
    }

    // +10M Forward Forecast Cone & Target Vector on live Canvas
    const rawLiveBid = Number(state.market.quote?.bid || candles[candles.length - 1].close);
    const liveBid = (state.smoothBid != null && state.panOffset === 0 && rawLiveBid > 0 && Math.abs(state.smoothBid - rawLiveBid) < 25)
      ? state.smoothBid
      : rawLiveBid;
    if (showCone && f10Draw && f10Draw.target10m > 0 && projSpace > 0) {
      const lastCx = padL + (candles.length - 0.5) * stepX;
      const projCx = W - padR - 8;
      const yCur10 = yOf(liveBid);
      const yTgt10 = Math.max(padT + 8, Math.min(plotBottom - 8, yOf(f10Draw.target10m)));
      const yHi10 = Math.max(padT + 4, Math.min(plotBottom - 4, yOf(f10Draw.high10m || f10Draw.target10m)));
      const yLo10 = Math.max(padT + 4, Math.min(plotBottom - 4, yOf(f10Draw.low10m || f10Draw.target10m)));
      const fCol = f10Draw.direction === "UP" ? "#089981" : f10Draw.direction === "DOWN" ? "#f23645" : "#eab308";
      const fFill = f10Draw.direction === "UP" ? "rgba(8, 153, 129, 0.14)" : f10Draw.direction === "DOWN" ? "rgba(242, 54, 69, 0.14)" : "rgba(234, 179, 8, 0.12)";
      const fProb = f10Draw.direction === "UP" ? f10Draw.upProbPct : f10Draw.direction === "DOWN" ? f10Draw.downProbPct : Math.max(f10Draw.upProbPct, f10Draw.downProbPct);

      ctx.save();
      ctx.fillStyle = fFill;
      ctx.beginPath();
      ctx.moveTo(lastCx, yCur10);
      ctx.lineTo(projCx, Math.min(yHi10, yLo10));
      ctx.lineTo(projCx, Math.max(yHi10, yLo10));
      ctx.closePath();
      ctx.fill();
      ctx.setLineDash([4, 3]);
      if (state.fxEnabled) ctx.lineDashOffset = -((Date.now() / 32) % 24);
      ctx.strokeStyle = fCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(lastCx, yCur10);
      ctx.lineTo(projCx, yTgt10);
      ctx.stroke();
      const fPulse = state.fxEnabled ? 3.5 + ((Date.now() % 1100) / 1100) * 5.0 : 3.5;
      if (state.fxEnabled) {
        ctx.beginPath();
        ctx.arc(projCx, yTgt10, fPulse, 0, Math.PI * 2);
        ctx.strokeStyle = fCol;
        ctx.globalAlpha = 0.45 * (1 - ((Date.now() % 1100) / 1100));
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = fCol;
      ctx.beginPath();
      ctx.arc(projCx, yTgt10, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "bold 9px Consolas, monospace";
      ctx.fillText(`+10M ${Number(f10Draw.target10m).toFixed(2)}`, lastCx + 4, Math.max(padT + 14, Math.min(plotBottom - 14, yTgt10 - 5)));
      ctx.fillText(`${f10Draw.direction} ${Number(fProb).toFixed(0)}%`, lastCx + 4, Math.max(padT + 24, Math.min(plotBottom - 4, yTgt10 + 10)));
      ctx.restore();
    }

    // Live MT5 Ask Line + Bid Horizontal Dotted Line + Right Axis Live Price Pill & Bar Countdown
    const rawAsk = Number(state.market.quote?.ask || 0);
    const liveAsk = (state.smoothAsk != null && state.panOffset === 0 && rawAsk > 0 && Math.abs(state.smoothAsk - rawAsk) < 25)
      ? state.smoothAsk
      : rawAsk;
    if (liveAsk > 0 && liveAsk >= minP && liveAsk <= maxP) {
      const ay = yOf(liveAsk);
      ctx.save();
      ctx.setLineDash([2, 3]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(249, 115, 22, 0.85)";
      ctx.beginPath();
      ctx.moveTo(padL, ay);
      ctx.lineTo(W - padR, ay);
      ctx.stroke();
      ctx.restore();
      pushRightTag(liveAsk, `ASK ${liveAsk.toFixed(2)}`, "#f97316", "#0c1018", 92);
    }
    const rem = Math.max(0, Number(state.market.candleCountdownSec ?? 0));
    const mm = String(Math.floor(rem / 60)).padStart(2, "0");
    const ss = String(rem % 60).padStart(2, "0");
    if (liveBid >= minP && liveBid <= maxP) {
      const ly = yOf(liveBid);
      ctx.save();
      ctx.setLineDash([4, 3]);
      if (state.fxEnabled) ctx.lineDashOffset = -((Date.now() / 35) % 21);
      ctx.strokeStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(padL, ly);
      ctx.lineTo(W - padR, ly);
      ctx.stroke();
      // Traveling laser spark along live bid horizontal line
      if (state.fxEnabled) {
        const spanW = Math.max(40, W - padR - padL);
        const laserX = padL + (((Date.now() * 0.22) % spanW));
        const gradLaser = ctx.createLinearGradient(laserX - 38, ly, laserX + 18, ly);
        gradLaser.addColorStop(0, "rgba(56, 189, 248, 0)");
        gradLaser.addColorStop(0.75, "rgba(186, 230, 253, 0.85)");
        gradLaser.addColorStop(1, "rgba(255, 255, 255, 0.98)");
        ctx.setLineDash([]);
        ctx.strokeStyle = gradLaser;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(Math.max(padL, laserX - 38), ly);
        ctx.lineTo(Math.min(W - padR, laserX + 18), ly);
        ctx.stroke();
      }
      ctx.restore();
      // Live Double-Wave Expanding Radar Pulse Dot at Active Candle Head
      if (state.fxEnabled && candles.length > 0 && state.panOffset === 0) {
        const lastCx = padL + (candles.length - 0.5) * stepX;
        const tNow = Date.now();
        const phase1 = (tNow % 1500) / 1500.0;
        const phase2 = ((tNow + 750) % 1500) / 1500.0;
        const isUpLast = candles[candles.length - 1].close >= candles[candles.length - 1].open;
        const pCol = isUpLast ? "8, 153, 129" : "242, 54, 69";
        ctx.save();
        [phase1, phase2].forEach((ph) => {
          const r = 4.0 + ph * 18.0;
          const a = (1.0 - ph) * 0.62;
          ctx.beginPath();
          ctx.arc(lastCx, ly, r, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${pCol}, ${a.toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = `rgba(${pCol}, ${(a * 0.35).toFixed(3)})`;
          ctx.fill();
        });
        ctx.beginPath();
        ctx.arc(lastCx, ly, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = "#38bdf8";
        ctx.fill();
        ctx.restore();
      }
      pushRightTag(liveBid, `${liveBid.toFixed(2)} (${mm}:${ss})`, "#2962ff", "#ffffff", 99);
    }

    // Right Price Axis Divider + Render De-Collided Price Pills!
    ctx.strokeStyle = "#2a2e39";
    ctx.beginPath();
    ctx.moveTo(W - padR, padT);
    ctx.lineTo(W - padR, H - timeBarH);
    ctx.stroke();

    // Sort highest priority first, place non-overlapping pills on right scale
    const placedY = [];
    for (const tg of rightTags.sort((a, b) => b.prio - a.prio)) {
      let ty = Math.max(padT + 8, Math.min(plotBottom - 8, tg.y));
      for (const py of placedY) {
        if (Math.abs(ty - py) < 15) {
          ty = py + (ty >= py ? 15 : -15);
        }
      }
      if (ty < padT + 8 || ty > plotBottom - 8 || placedY.some((py) => Math.abs(ty - py) < 13)) continue;
      placedY.push(ty);
      ctx.fillStyle = tg.bg;
      ctx.fillRect(W - padR + 2, ty - 7, padR - 4, 14);
      ctx.fillStyle = tg.fg;
      ctx.font = "bold 9px Consolas, monospace";
      const maxChars = padR >= 96 ? 17 : 13;
      ctx.fillText(String(tg.label || "").slice(0, maxChars), W - padR + 5, ty + 3);
    }

    // Bottom Time Axis Ticks
    const timeY = plotBottom;
    ctx.fillStyle = "#181c27";
    ctx.fillRect(0, timeY, W, timeBarH);
    ctx.strokeStyle = "#2a2e39";
    ctx.beginPath();
    ctx.moveTo(0, timeY);
    ctx.lineTo(W, timeY);
    ctx.stroke();
    ctx.fillStyle = "#787b86";
    ctx.font = "9px Consolas, monospace";
    for (let i = 0; i < candles.length; i += vStep) {
      const c = candles[i];
      const cx = padL + (i + 0.5) * stepX;
      const dStr = new Date((c.time || 0) * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
      ctx.fillText(dStr, Math.max(padL, cx - 14), timeY + 12);
    }

    // RSI(14) & MACD Histogram Oscillator Sub-Pane
    if (showOsc) {
      const oscTop = timeY + timeBarH + 4;
      const oscH = H - oscTop - 4;
      if (oscH >= 46) {
        ctx.fillStyle = "#161a25";
        ctx.fillRect(padL, oscTop, plotW, oscH);
        ctx.strokeStyle = "#2a2e39";
        ctx.strokeRect(padL, oscTop, plotW, oscH);

        let maxHist = 0.1;
        for (const c of candles) {
          if (c.macdHist !== null && c.macdHist !== undefined) maxHist = Math.max(maxHist, Math.abs(c.macdHist));
        }
        const midY = oscTop + oscH / 2;
        for (let i = 0; i < candles.length; i++) {
          const hVal = candles[i].macdHist;
          if (hVal === null || hVal === undefined) continue;
          const cx = padL + i * stepX + stepX / 2;
          const barH = (hVal / maxHist) * (oscH * 0.42);
          ctx.fillStyle = hVal >= 0 ? "rgba(8, 153, 129, 0.48)" : "rgba(242, 54, 69, 0.48)";
          if (barH >= 0) ctx.fillRect(cx - bodyW / 2, midY - barH, bodyW, barH);
          else ctx.fillRect(cx - bodyW / 2, midY, bodyW, -barH);
        }

        const yRsi = (r) => oscTop + ((100 - r) / 100) * oscH;
        ctx.save();
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = "rgba(120, 123, 134, 0.35)";
        ctx.beginPath();
        ctx.moveTo(padL, yRsi(70));
        ctx.lineTo(padL + plotW, yRsi(70));
        ctx.moveTo(padL, yRsi(30));
        ctx.lineTo(padL + plotW, yRsi(30));
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        let rStarted = false;
        for (let i = 0; i < candles.length; i++) {
          const rv = candles[i].rsi;
          if (rv === null || rv === undefined) continue;
          const cx = padL + i * stepX + stepX / 2;
          const cy = yRsi(rv);
          if (!rStarted) { ctx.moveTo(cx, cy); rStarted = true; }
          else ctx.lineTo(cx, cy);
        }
        ctx.stroke();

        const lastRsi = candles[candles.length - 1]?.rsi;
        if (indCalc && indState.stoch) {
          const drawOscSeries = (arr, col) => {
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            let sOk = false;
            for (let i = 0; i < candles.length; i++) {
              const v = arr[startIdx + i];
              if (v === null || v === undefined) continue;
              const cx = padL + i * stepX + stepX / 2;
              const cy = yRsi(v);
              if (!sOk) { ctx.moveTo(cx, cy); sOk = true; }
              else ctx.lineTo(cx, cy);
            }
            ctx.stroke();
          };
          drawOscSeries(indCalc.stochK, "#facc15");
          drawOscSeries(indCalc.stochD, "#ec4899");
        }
        ctx.fillStyle = "#38bdf8";
        ctx.font = "10px Consolas, monospace";
        const stochTag = indCalc && indState.stoch ? ` | Stoch ${indCalc.stochK[endIdx - 1] != null ? indCalc.stochK[endIdx - 1].toFixed(0) : "--"}` : "";
        ctx.fillText(`RSI(14): ${lastRsi ?? "--"} | MACD${stochTag}`, padL + 6, oscTop + 11);
        ctx.fillStyle = "#787b86";
        ctx.fillText("70", W - padR + 6, yRsi(70) + 3);
        ctx.fillText("30", W - padR + 6, yRsi(30) + 3);
      }
    }

    // TradingView Top-Left Clean Floating Legend HUD
    const refC = (state.hoverIdx !== null && candles[state.hoverIdx]) ? candles[state.hoverIdx] : candles[candles.length - 1];
    const qmHud = state.market.analysis?.quantMath;
    const pctBar = refC.open > 0 ? ((refC.close - refC.open) / refC.open) * 100.0 : 0;
    const isBullC = refC.close >= refC.open;
    const activeIndTags = [];
    if (indState.ema !== false) activeIndTags.push("EMA");
    if (indState.bb) activeIndTags.push("BB");
    if (indState.st) {
      const dLast = indCalc ? indCalc.stDir[endIdx - 1] : 0;
      activeIndTags.push(`ST:${dLast === 1 ? "UP" : dLast === -1 ? "DN" : "-"}`);
    }
    if (indState.vwap) activeIndTags.push("VWAP");
    if (indState.ichi) activeIndTags.push("ICHI");
    if (indState.stoch) activeIndTags.push("STOCH");
    ctx.save();
    ctx.fillStyle = "rgba(19, 23, 34, 0.84)";
    ctx.fillRect(padL + 4, padT + 4, Math.min(plotW - 12, 560), 34);
    ctx.strokeStyle = "rgba(42, 46, 57, 0.9)";
    ctx.strokeRect(padL + 4, padT + 4, Math.min(plotW - 12, 560), 34);
    ctx.font = "bold 11px Consolas, monospace";
    ctx.fillStyle = state.market.symbol === "BTCUSD" ? "#f7931a" : "#eab308";
    ctx.fillText(`${state.market.symbol || "XAUUSD"} · ${state.market.activeTF || "M1"} · LIRUNEX`, padL + 10, padT + 17);
    ctx.fillStyle = isBullC ? "#089981" : "#f23645";
    ctx.font = "10px Consolas, monospace";
    ctx.fillText(`O ${refC.open.toFixed(2)}  H ${refC.high.toFixed(2)}  L ${refC.low.toFixed(2)}  C ${refC.close.toFixed(2)} (${pctBar >= 0 ? "+" : ""}${pctBar.toFixed(2)}%)`, padL + 172, padT + 17);
    ctx.fillStyle = "#868993";
    ctx.fillText(`[${activeIndTags.join("·") || "PA"}] EMA20 ${refC.ema20 ?? "-"} | RSI ${refC.rsi ?? "-"}${qmHud ? ` | Quant ${qmHud.quantSide} ${Math.max(qmHud.bayesBuyPct, qmHud.bayesSellPct).toFixed(0)}%` : ""}`, padL + 10, padT + 31);
    ctx.restore();

    // Crosshair + Time & Price Trackers
    if (state.hoverIdx !== null && state.hoverIdx >= 0 && state.hoverIdx < candles.length) {
      const c = candles[state.hoverIdx];
      const cx = padL + state.hoverIdx * stepX + stepX / 2;
      const cy = state.hoverY !== null ? Math.max(padT, Math.min(plotBottom, state.hoverY)) : yOf(c.close);
      const hoverPrice = pOfY(cy);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = "rgba(209, 212, 220, 0.45)";
      ctx.beginPath();
      ctx.moveTo(cx, padT);
      ctx.lineTo(cx, plotBottom);
      ctx.moveTo(padL, cy);
      ctx.lineTo(W - padR, cy);
      ctx.stroke();
      ctx.restore();

      // Right-axis Crosshair Price Pill
      ctx.fillStyle = "#363a45";
      ctx.fillRect(W - padR + 2, cy - 7, padR - 4, 14);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 9px Consolas, monospace";
      ctx.fillText(hoverPrice.toFixed(2), W - padR + 5, cy + 3);

      // Bottom-axis Crosshair Time Pill
      const tLbl = new Date((c.time || 0) * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
      ctx.fillStyle = "#363a45";
      ctx.fillRect(Math.max(padL, cx - 18), timeY + 1, 36, 15);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(tLbl, Math.max(padL + 3, cx - 14), timeY + 12);

      const dt = new Date(c.time * 1000).toLocaleString();
      els.crosshair.innerHTML =
        `${dt} &nbsp;|&nbsp; O:${c.open.toFixed(2)} H:${c.high.toFixed(2)} L:${c.low.toFixed(2)} C:${c.close.toFixed(2)} &nbsp;|&nbsp; ` +
        `EMA20:${c.ema20 ?? "-"} EMA50:${c.ema50 ?? "-"} EMA200:${c.ema200 ?? "-"} RSI:${c.rsi ?? "-"}`;
    }
  }

  // Confirmation Flow
  function openConfirmation(actionObj) {
    if (state.confirmTimerId) clearInterval(state.confirmTimerId);
    state.pending = actionObj;
    const secs = Math.max(5, Number(state.options.confSec || 15));
    state.confirmExpiresAt = Date.now() + secs * 1000;

    if (actionObj.type === "BUY" || actionObj.type === "SELL") {
      els.confTitle.textContent = `CONFIRM ${actionObj.type} ${actionObj.lots.toFixed(2)} XAUUSD`;
      els.confBody.textContent =
        `Direction: ${actionObj.type} (Paper Simulator)\n` +
        `Entry: ${actionObj.entry.toFixed(2)}\n` +
        `Stop Loss: ${actionObj.sl.toFixed(2)} ($${actionObj.slDist.toFixed(2)})\n` +
        `Take Profit: ${actionObj.tp.toFixed(2)} ($${actionObj.tpDist.toFixed(2)})\n` +
        `Risk: ${fmtMoney(actionObj.riskUSD)} (${actionObj.actualRiskPct.toFixed(2)}%)`;
      els.btnConfYes.textContent = `CONFIRM ${actionObj.type}`;
      els.btnConfYes.className = `trade-btn ${actionObj.type === "BUY" ? "btn-buy" : "btn-sell"}`;
    } else {
      els.confTitle.textContent = `CONFIRM ${actionObj.type.replace("_", " ")}`;
      els.confBody.textContent = `Confirm closing matching open paper position(s) on XAUUSD?`;
      els.btnConfYes.textContent = "CONFIRM CLOSE";
      els.btnConfYes.className = "trade-btn btn-sell";
    }

    els.modal.classList.remove("hidden");
    const updateTimer = () => {
      const left = Math.max(0, Math.ceil((state.confirmExpiresAt - Date.now()) / 1000));
      els.confTimer.textContent = `Expires in ${left}s`;
      if (left <= 0) {
        closeConfirmation();
        addLog("Manual confirmation timed out — order not sent", "warn");
      }
    };
    updateTimer();
    state.confirmTimerId = setInterval(updateTimer, 500);
  }

  function closeConfirmation() {
    if (state.confirmTimerId) clearInterval(state.confirmTimerId);
    state.confirmTimerId = null;
    state.pending = null;
    els.modal.classList.add("hidden");
  }

  function stageOrder(side) {
    const preview = computePreTrade();
    if (!preview.valid) {
      addLog(`Order rejected: ${preview.reason}`, "err");
      renderUI();
      return;
    }
    openConfirmation({
      type: side,
      lots: preview.lots,
      entry: side === "BUY" ? preview.buyEntry : preview.sellEntry,
      sl: side === "BUY" ? preview.buySL : preview.sellSL,
      tp: side === "BUY" ? preview.buyTP : preview.sellTP,
      slDist: preview.slDist,
      tpDist: preview.tpDist,
      riskUSD: preview.riskUSD,
      actualRiskPct: preview.actualRiskPct,
    });
  }

  function stageClose(closeType) {
    const matchCount = state.positions.filter((p) => {
      if (closeType === "CLOSE_ALL") return true;
      if (closeType === "CLOSE_BUY") return p.side === "BUY";
      if (closeType === "CLOSE_SELL") return p.side === "SELL";
      return false;
    }).length;
    if (matchCount === 0) {
      addLog(`No matching open positions for ${closeType.replace("_", " ")}`, "warn");
      return;
    }
    openConfirmation({ type: closeType });
  }

  function executeConfirmed() {
    if (!state.pending) return;
    const act = state.pending;
    closeConfirmation();

    if (act.type === "BUY" || act.type === "SELL") {
      const preview = computePreTrade();
      if (!preview.valid) {
        addLog(`Order aborted at execution: ${preview.reason}`, "err");
        renderUI();
        return;
      }
      const ticket = state.nextTicket++;
      state.positions.push({
        ticket,
        symbol: state.activeSymbol || "XAUUSD",
        contractSize: Number(state.market?.specs?.contractSize || 100.0),
        side: act.type,
        lots: preview.lots,
        entry: act.type === "BUY" ? preview.buyEntry : preview.sellEntry,
        sl: act.type === "BUY" ? preview.buySL : preview.sellSL,
        tp: act.type === "BUY" ? preview.buyTP : preview.sellTP,
        livePL: 0,
      });
      addLog(`Executed #${ticket} ${state.activeSymbol || "XAUUSD"} ${act.type} ${preview.lots.toFixed(2)} @ ${(act.type === "BUY" ? preview.buyEntry : preview.sellEntry).toFixed(2)}`, "ok");
    } else {
      closeMatchingPositions(act.type);
    }
    renderUI();
  }

  function closeMatchingPositions(closeType, specificTicket = null) {
    const { bid, ask } = state.market.quote;
    const curSym = state.market.symbol || state.activeSymbol || "XAUUSD";
    const kept = [];
    for (const p of state.positions) {
      const sameSym = (p.symbol || "XAUUSD") === curSym;
      const match =
        specificTicket !== null
          ? p.ticket === specificTicket && sameSym
          : sameSym && (
              closeType === "CLOSE_ALL" ||
              (closeType === "CLOSE_BUY" && p.side === "BUY") ||
              (closeType === "CLOSE_SELL" && p.side === "SELL")
            );
      if (match) {
        const px = p.side === "BUY" ? bid : ask;
        const diff = p.side === "BUY" ? px - p.entry : p.entry - px;
        const cSize = Number(p.contractSize || state.market.specs?.contractSize || 100.0);
        const pnl = diff * p.lots * cSize;
        state.balance += pnl;
        state.history.unshift({
          time: new Date().toLocaleTimeString(),
          symbol: p.symbol || curSym,
          side: p.side,
          lots: p.lots,
          entry: p.entry,
          close: px,
          reason: "Manual Close",
          pnl,
        });
        addLog(`Closed #${p.ticket} ${p.side} ${p.lots.toFixed(2)} @ ${px.toFixed(2)} P/L: ${fmtMoney(pnl)}`, pnl >= 0 ? "ok" : "err");
      } else {
        kept.push(p);
      }
    }
    state.positions = kept;
  }

  function renderScanner() {
    if (!els.scannerTbody) return;
    const data = state.scanner;
    if (!data || !Array.isArray(data.items)) return;

    const sigCount = data.activeSignals || 0;
    if (els.tabScanCount) {
      els.tabScanCount.textContent = `${sigCount} SIG`;
    }
    if (els.btnOpenScanner) {
      els.btnOpenScanner.textContent = sigCount > 0 ? `Scanner PRO (${sigCount})` : "Scanner PRO";
    }
    if (els.scanModePill) {
      els.scanModePill.textContent = `MODE: ${String(data.signalMode || state.signalMode).replace("_", " ")}`;
    }
    if (els.scanUpdated && data.timestamp) {
      els.scanUpdated.textContent = `Updated ${new Date(data.timestamp).toLocaleTimeString("en-GB", { hour12: false })}`;
    }

    const filtered = data.items.filter((item) => {
      if (state.scanFilter === "SIGNALS") return item.overallSignal === "BUY" || item.overallSignal === "SELL";
      if (state.scanFilter === "HIGH") return Number(item.confidencePct || 0) >= 65;
      if (state.scanFilter === "ICT") return Boolean(item.hasIctSetup);
      return true;
    });

    if (!filtered.length) {
      els.scannerTbody.innerHTML = `<tr><td colspan="13" class="empty-cell">No pairs match filter "${state.scanFilter}" right now.</td></tr>`;
      return;
    }

    const tfCell = (row) => {
      const s = row.signal !== "WAIT" ? row.signal : row.trend;
      const cls = s === "BUY" || s === "BULL" ? "bull" : (s === "SELL" || s === "BEAR" ? "bear" : "flat");
      const label = row.signal !== "WAIT" ? row.signal : (row.trend === "BULL" ? "UP" : (row.trend === "BEAR" ? "DN" : "--"));
      return `<span class="scan-cell ${cls}">${label}</span>`;
    };

    els.scannerTbody.innerHTML = filtered
      .map((item) => {
        const dec = item.digits ?? 2;
        const chg = Number(item.chgPct || 0);
        const chgCls = chg > 0 ? "text-green" : (chg < 0 ? "text-red" : "");
        const sigCls = item.overallSignal === "BUY" ? "badge-green" : (item.overallSignal === "SELL" ? "badge-red" : "badge-amber");
        const spreadTxt = item.spreadPts != null ? `${Number(item.spreadPts).toFixed(0)} pts` : (item.source === "YAHOO_LIVE" ? "LIVE" : "SIM");
        const cells = (item.matrix || []).map((m) => `<td>${tfCell(m)}</td>`).join("");
        const rsiTxt = item.rsiM15 != null ? Number(item.rsiM15).toFixed(1) : "---";
        return `
          <tr>
            <td>
              <div class="scan-pair-name">${item.symbol}</div>
              <div class="scan-pair-sub">${item.mt5Symbol || item.symbol}</div>
            </td>
            <td class="mono">
              <div>${Number(item.price).toFixed(dec)}</div>
              <div class="scan-pair-sub ${chgCls}">${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%</div>
            </td>
            <td class="mono">${spreadTxt}</td>
            ${cells}
            <td class="mono">${rsiTxt}</td>
            <td class="scan-pair-sub">${item.ictSummary || "---"}</td>
            <td><span class="badge ${sigCls}">${item.overallSignal} ${item.confidencePct}%</span></td>
            <td>${(item.symbol === "XAUUSD" || item.symbol === "BTCUSD") ? `<button class="scan-pro-btn" data-pro-sym="${item.symbol}">Pro</button>` : ""}<button class="scan-tv-btn" data-tv-sym="${item.tvSymbol}" data-pair="${item.symbol}">TV Chart</button></td>
          </tr>
        `;
      })
      .join("");
  }

  async function fetchScanner(force = false) {
    try {
      const q = force ? "&force=1" : "";
      const res = await fetch(`/api/scanner?mode=${encodeURIComponent(state.signalMode)}${q}`);
      if (!res.ok) return;
      state.scanner = await res.json();
      renderScanner();
    } catch (_) {}
  }

  function renderLiveTapeDelta() {
    const tape = state.liveTape || [];
    const cvd = Number(state.liveTapeCvd || 0);
    let buyVol = 0, sellVol = 0;
    for (const t of tape) {
      if (t.side === "BUY") buyVol += t.size;
      else sellVol += t.size;
    }
    const totVol = Math.max(1, buyVol + sellVol);
    const buyPct = Math.round((buyVol / totVol) * 100);
    const sellPct = 100 - buyPct;
    const verdictKm = buyPct >= 58
      ? "🟢 Aggressive Buyers វាយលុក Tape (អ្នកទិញខ្លាំង)"
      : (sellPct >= 58 ? "🔴 Aggressive Sellers ទម្លាក់ Tape (អ្នកលក់ខ្លាំង)" : "⚖️ Tape/Delta មានតុល្យភាព (Balanced)");

    const cvdBadge = document.getElementById("hm-tape-cvd-badge");
    if (cvdBadge) {
      cvdBadge.textContent = `CVD: ${cvd >= 0 ? "+" : ""}${cvd} • BUY ${buyPct}%`;
      cvdBadge.className = `badge ${cvd > 0 ? "badge-green" : (cvd < 0 ? "badge-red" : "badge-amber")}`;
    }
    const sumEl = document.getElementById("hm-tape-summary");
    if (sumEl) {
      sumEl.innerHTML = `<span class="${buyPct >= 55 ? "text-green" : (sellPct >= 55 ? "text-red" : "text-amber")}">${verdictKm}</span> • <span class="text-green">+${buyVol}</span> / <span class="text-red">-${sellVol}</span>`;
    }
    const listEl = document.getElementById("hm-tape-list");
    if (listEl) {
      listEl.innerHTML = tape.slice(-14).reverse().map((t) => {
        const isB = t.side === "BUY";
        return `<div style="display:flex;justify-content:space-between;padding:3px 6px;border-radius:4px;background:${isB ? "rgba(16,185,129,0.10)" : "rgba(239,68,68,0.10)"};border-left:2px solid ${isB ? "#10b981" : "#ef4444"};">
          <span class="muted-small">${t.timePP}</span>
          <strong class="${isB ? "text-green" : "text-red"}">${isB ? "🟢 BUY" : "🔴 SELL"} $${t.price.toFixed(2)}</strong>
          <span>${isB ? "+" : "-"}${t.size}</span>
          <span class="text-cyan">CVD ${t.cvd >= 0 ? "+" : ""}${t.cvd}</span>
        </div>`;
      }).join("");
    }
    const sideEl = document.getElementById("of-live-tape-feed");
    if (sideEl) {
      sideEl.innerHTML =
        `<div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:2px;">` +
          `<span class="text-cyan">⚡ TAPE/DELTA</span>` +
          `<span class="${cvd >= 0 ? "text-green" : "text-red"}">CVD ${cvd >= 0 ? "+" : ""}${cvd} (${buyPct}%↑)</span>` +
        `</div>` +
        tape.slice(-4).reverse().map((t) => {
          const isB = t.side === "BUY";
          return `<div style="display:flex;justify-content:space-between;color:${isB ? "#6ee7b7" : "#fca5a5"};">` +
            `<span>${t.timePP}</span><span>${isB ? "BUY" : "SELL"} $${t.price.toFixed(2)}</span><span>${isB ? "+" : "-"}${t.size}</span>` +
          `</div>`;
        }).join("");
    }
  }

  function pushMt5TickSample(bid, ask) {
    if (!bid || bid <= 0) return;
    const b = Number(bid);
    const a = Number(ask || bid);
    const prev = state.tickHistory.length ? state.tickHistory[state.tickHistory.length - 1].b : b;
    state.tickHistory.push({ b, a, ts: Date.now() });
    if (state.tickHistory.length > 56) state.tickHistory.shift();

    if (!state.liveTape) state.liveTape = [];
    if (typeof state.liveTapeCvd !== "number") state.liveTapeCvd = 0;
    const diff = b - prev;
    if (Math.abs(diff) > 0 || state.liveTape.length === 0) {
      const dir = diff >= 0 ? 1 : -1;
      const size = Math.max(1, Math.min(50, Math.round(Math.abs(diff) * (b > 10000 ? 0.5 : 30)) || 1));
      state.liveTapeCvd += dir * size;
      const dt = new Date(Date.now() + 7 * 3600 * 1000);
      const timePP = dt.toISOString().slice(11, 19);
      state.liveTape.push({ timePP, price: b, side: dir > 0 ? "BUY" : "SELL", size, cvd: state.liveTapeCvd });
      if (state.liveTape.length > 30) state.liveTape.shift();
      renderLiveTapeDelta();
    }
    drawMt5MiniTickChart();
  }

  function drawMt5MiniTickChart() {
    const cvs = document.getElementById("mt5-tick-canvas");
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    const W = 126, H = 34;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#090e1a";
    ctx.fillRect(0, 0, W, H);
    const pts = state.tickHistory;
    if (!pts || pts.length < 2) {
      ctx.fillStyle = "#64748b";
      ctx.font = "9px Consolas, monospace";
      ctx.fillText("TICKS...", 38, 20);
      return;
    }
    let lo = Infinity, hi = -Infinity;
    for (const p of pts) {
      if (p.b < lo) lo = p.b;
      if (p.a > hi) hi = p.a;
    }
    const pad = Math.max(0.08, (hi - lo) * 0.22);
    lo -= pad;
    hi += pad;
    const span = Math.max(0.1, hi - lo);
    const xOf = (i) => 4 + (i / (pts.length - 1)) * (W - 12);
    const yOf = (v) => H - 4 - ((v - lo) / span) * (H - 8);

    ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.5);
    ctx.lineTo(W, H * 0.5);
    ctx.stroke();

    ctx.strokeStyle = "rgba(245, 158, 11, 0.72)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    pts.forEach((p, i) => {
      const xx = xOf(i), yy = yOf(p.a);
      if (i === 0) ctx.moveTo(xx, yy);
      else ctx.lineTo(xx, yy);
    });
    ctx.stroke();

    const lastB = pts[pts.length - 1].b;
    const prevB = pts[pts.length - 2].b;
    const up = lastB >= prevB;
    ctx.strokeStyle = up ? "#10b981" : "#f43f5e";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    pts.forEach((p, i) => {
      const xx = xOf(i), yy = yOf(p.b);
      if (i === 0) ctx.moveTo(xx, yy);
      else ctx.lineTo(xx, yy);
    });
    ctx.stroke();

    const hx = xOf(pts.length - 1);
    const hy = yOf(lastB);
    const rPulse = 2.5 + Math.abs(Math.sin(Date.now() / 220)) * 2.5;
    ctx.beginPath();
    ctx.arc(hx, hy, rPulse, 0, Math.PI * 2);
    ctx.fillStyle = up ? "rgba(16, 185, 129, 0.35)" : "rgba(244, 63, 94, 0.35)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = up ? "#34d399" : "#fb7185";
    ctx.fill();
  }

  async function fetchFastTick() {
    if (document.hidden || !state.authenticated || state.isFetchingTick || state.replay.active) return;
    state.isFetchingTick = true;
    const tReq = performance.now();
    try {
      const sym = state.activeSymbol || "XAUUSD";
      const res = await _rawFetch(`/api/tick?symbol=${encodeURIComponent(sym)}`, { cache: "no-store" });
      if (res.status === 401) {
        lockAppToLogin("⚠️ គណនីនេះត្រូវបាន Logout ឬមានឧបករណ៍ផ្សេង Login ចូល (1 Email = 1 Device Only)");
        return;
      }
      if (!res.ok) return;
      const tk = await res.json();
      if (!tk || !tk.ok || !tk.bid) return;
      if (tk.symbol && String(tk.symbol).toUpperCase() !== sym) return;
      if (sym === "XAUUSD" && (Number(tk.bid) < 1000 || Number(tk.bid) > 10000)) return;
      const rtt = Math.max(1, Math.round(performance.now() - tReq));
      const spdPill = document.getElementById("hdr-speed-pill");
      if (spdPill) {
        spdPill.textContent = `⚡ ${tk.source === "MT5_LIVE" ? "MT5" : "LIVE"} ${rtt}ms`;
      }
      if (tk.dxyRuleKm) {
        const dxyEl = document.getElementById("ai-dxy-rule");
        if (dxyEl) dxyEl.textContent = tk.dxyRuleKm;
        const macDxy = document.getElementById("mac-dxy");
        if (macDxy && tk.dxyPrice != null) {
          const dc = Number(tk.dxyChgPct || 0);
          macDxy.textContent = `${Number(tk.dxyPrice).toFixed(3)} (${dc >= 0 ? "+" : ""}${dc.toFixed(2)}%)`;
        }
        const macBias = document.getElementById("mac-bias");
        if (macBias && tk.goldMacroBias) {
          macBias.textContent = tk.goldMacroBias;
          macBias.className = tk.goldMacroBias.includes("BULLISH") ? "text-green" : (tk.goldMacroBias.includes("BEARISH") ? "text-red" : "text-amber");
        }
      }
      if (!state.market || !state.market.quote) return;
      const m = state.market;
      const changed = Number(tk.bid) !== Number(m.quote.bid) || Number(tk.ask) !== Number(m.quote.ask);
      const dirUp = Number(tk.bid) > Number(state.prevBid ?? tk.bid);
      m.quote.bid = Number(tk.bid);
      m.quote.ask = Number(tk.ask);
      m.quote.spreadUSD = Number(tk.spreadUSD || Math.max(0.01, m.quote.ask - m.quote.bid));
      m.quote.spreadPts = Number(tk.spreadPts || Math.round(m.quote.spreadUSD / 0.01));

      if (els.bid) els.bid.textContent = m.quote.bid.toFixed(2);
      if (els.ask) els.ask.textContent = m.quote.ask.toFixed(2);
      if (els.spread) els.spread.textContent = `${m.quote.spreadPts} pts ($${m.quote.spreadUSD.toFixed(2)})`;
      pushMt5TickSample(m.quote.bid, m.quote.ask);
      if (changed) {
        [els.bid, els.ask].forEach((el) => {
          if (!el) return;
          el.classList.remove("tick-up-flash", "tick-down-flash");
          const qBox = el.closest(".quote-box");
          if (qBox) {
            qBox.classList.remove("tick-up", "tick-down");
            qBox.classList.add(dirUp ? "tick-up" : "tick-down");
          }
        });
      }
      state.prevBid = m.quote.bid;

      // Update live forming candle + Floating P/L + Charts immediately like MT5 Terminal!
      if (Array.isArray(m.candles) && m.candles.length) {
        const lastC = m.candles[m.candles.length - 1];
        lastC.close = m.quote.bid;
        if (m.quote.bid > lastC.high) lastC.high = m.quote.bid;
        if (m.quote.bid < lastC.low) lastC.low = m.quote.bid;
      }
      checkPaperSLTP();
      if (changed && state.positions && state.positions.length > 0 && els.posTbody) {
        calcPaperFloatingPL();
        els.posTbody.querySelectorAll("tr").forEach((tr, idx) => {
          const pObj = state.positions[idx];
          const plCell = tr.children[6];
          if (pObj && plCell) {
            plCell.className = pObj.livePL >= 0 ? "text-green" : "text-red";
            plCell.innerHTML = `<strong>${fmtMoney(Number(pObj.livePL))}</strong>`;
          }
        });
      }
      if (changed) {
        if (state.chartMode !== "heatmap-only") drawChart();
        if (state.chartMode === "mt5" || state.chartMode === "mt5-heatmap") drawMt5MiniTickChart();
        if (state.liqMap && (state.liqMap.symbol || "XAUUSD").toUpperCase() === (state.activeSymbol || "XAUUSD").toUpperCase()) {
          state.liqMap.price = m.quote.bid;
          if (Array.isArray(state.liqMap.candles) && state.liqMap.candles.length) {
            const lhc = state.liqMap.candles[state.liqMap.candles.length - 1];
            lhc.c = m.quote.bid;
            if (m.quote.bid > lhc.h) lhc.h = m.quote.bid;
            if (m.quote.bid < lhc.l) lhc.l = m.quote.bid;
          }
          const liqMini = document.getElementById("liq-mini-canvas");
          const liqCard = document.getElementById("liq-inline-card");
          if (liqMini && liqCard && liqCard.offsetParent !== null) {
            drawLiqHeatmapCanvas(state.liqMap, null, liqMini, 205);
          }
          if (document.getElementById("tab-liqmap")?.classList.contains("active")) {
            drawLiqHeatmapCanvas(state.liqMap);
            renderAllHeatmapModules(state.liqMap);
          }
          if (document.getElementById("tab-beaconhm")?.classList.contains("active")) {
            drawBeaconHeatmapCanvas(state.liqMap);
          }
          if (state.chartMode === "heatmap-only") {
            renderPureHeatmapOnlyPane();
            renderAllHeatmapModules(state.liqMap);
          }
          drawTvHeatmapOverlay();
          drawMt5HeatmapOverlay();
        }
      }
    } catch (_) {
    } finally {
      state.isFetchingTick = false;
    }
  }

  async function fetchMarket() {
    if (state.isFetchingMarket || state.replay.active) return;
    state.isFetchingMarket = true;
    try {
      const o = state.options;
      const params = new URLSearchParams({
        symbol: state.activeSymbol || "XAUUSD",
        tf: state.activeTF,
        mode: state.signalMode,
        emaFast: String(o.emaFast),
        emaMid: String(o.emaMid),
        emaSlow: String(o.emaSlow),
        atrPeriod: String(o.atrPeriod),
        minConf: String(o.minConf),
        reqHtf: o.reqHtf ? "1" : "0",
        alignSpot: o.alignSpot ? "1" : "0",
      });
      const res = await fetch(`/api/state?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.market = await res.json();
      checkPaperSLTP();
      renderUI();
    } catch (err) {
      addLog(`Market fetch error: ${err.message}`, "err");
    } finally {
      state.isFetchingMarket = false;
    }
  }

  function tfToTVInterval(tf) {
    const map = { M1: "1", M5: "5", M15: "15", M30: "30", H1: "60", H4: "240" };
    return map[tf] || "1";
  }

  function switchTerminalSymbol(sym, tvSymOverride = null) {
    const uSym = String(sym || "XAUUSD").toUpperCase();
    const clean = uSym === "BTCUSD" ? "BTCUSD" : (uSym === "ETHUSD" ? "ETHUSD" : "XAUUSD");
    state.activeSymbol = clean;
    state.lastSignal = "WAIT";
    state.hoverIdx = null;
    state.panOffset = 0;
    try {
      localStorage.setItem("lirunex_active_sym", clean);
      const raw = JSON.parse(localStorage.getItem(`lirunex_tv_drawings_v1_${clean}`) || (clean === "XAUUSD" ? localStorage.getItem("lirunex_tv_drawings_v1") : null) || "[]");
      state.drawings = Array.isArray(raw) ? raw : [];
    } catch (_) {
      state.drawings = [];
    }
    state.drawDraft = null;
    document.querySelectorAll("#symbol-switch-group .seg-btn").forEach((b) => {
      b.classList.toggle("active", (b.dataset.sym || "XAUUSD") === clean);
    });
    const zonePill = document.getElementById("active-zone-pill");
    if (zonePill) {
      if (clean === "BTCUSD") {
        zonePill.textContent = "₿ BITCOIN ZONE";
        zonePill.className = "badge badge-amber";
      } else if (clean === "ETHUSD") {
        zonePill.textContent = "Ξ ETHEREUM ZONE";
        zonePill.className = "badge badge-cyan";
      } else {
        zonePill.textContent = "🪙 GOLD ZONE";
        zonePill.className = "badge badge-gold";
      }
    }
    const tvTarget = tvSymOverride || (clean === "BTCUSD" ? "BINANCE:BTCUSDT" : (clean === "ETHUSD" ? "BINANCE:ETHUSDT" : "OANDA:XAUUSD"));
    state.tvSymbol = tvTarget;
    if (els.tvPaneLabel) {
      els.tvPaneLabel.textContent = clean === "BTCUSD"
        ? "TRADINGVIEW LIVE BTCUSD (CRYPTO PRO)"
        : (clean === "ETHUSD" ? "TRADINGVIEW LIVE ETHUSD (CRYPTO PRO)" : "TRADINGVIEW LIVE XAUUSD (MARKET PREVIEW)");
    }
    if (els.btnTvReset) {
      els.btnTvReset.classList.toggle("hidden", tvTarget === "OANDA:XAUUSD" || tvTarget === "BINANCE:BTCUSDT" || tvTarget === "BINANCE:ETHUSDT");
    }
    if (state.chartMode !== "canvas") {
      loadTradingViewWidget(state.activeTF);
    }
    if (state.chartMode === "heatmap-only") {
      state.liqSymbol = clean;
      fetchLiqHeatmap(false);
    }
    addLog(`Switched terminal to ${clean} (${tvTarget})`, "ok");
    fetchMarket();
  }

  function switchTradingViewSymbol(tvSym, pairLabel = "XAUUSD") {
    state.tvSymbol = tvSym || "OANDA:XAUUSD";
    const isGold = state.tvSymbol === "OANDA:XAUUSD";
    if (els.tvPaneLabel) {
      els.tvPaneLabel.textContent = isGold
        ? "TRADINGVIEW LIVE XAUUSD (MARKET PREVIEW)"
        : `TRADINGVIEW LIVE ${pairLabel} (SCANNER PREVIEW)`;
    }
    if (els.btnTvReset) {
      els.btnTvReset.classList.toggle("hidden", isGold);
    }
    if (state.chartMode === "canvas") {
      state.chartMode = "split";
      document.querySelectorAll("#chart-mode-group .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === "split"));
      applyChartMode();
    } else {
      loadTradingViewWidget(state.activeTF);
    }
    addLog(`TradingView switched to ${pairLabel} (${state.tvSymbol})`, "info");
  }

  function syncExternalTVLinks() {
    const tvHref = `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(state.tvSymbol || "OANDA:XAUUSD")}`;
    const extA = document.getElementById("lnk-tv-external");
    const modA = document.getElementById("lnk-tvc-open");
    if (extA) extA.href = tvHref;
    if (modA) modA.href = tvHref;
  }

  function getSelectedTVStudies() {
    const ind = state.indicators || {};
    const list = ["Volume@tv-basicstudies"];
    if (ind.ema !== false) list.push("MAExp@tv-basicstudies");
    if (ind.bb) list.push("BB@tv-basicstudies");
    if (ind.st) list.push("SuperTrend@tv-basicstudies");
    if (ind.vwap) list.push("VWAP@tv-basicstudies");
    if (ind.ichi) list.push("IchimokuCloud@tv-basicstudies");
    if (ind.pivots) list.push("PivotPointsStandard@tv-basicstudies");
    if (ind.rsi) list.push("RSI@tv-basicstudies");
    if (ind.macd) list.push("MACD@tv-basicstudies");
    if (ind.stoch) list.push("Stochastic@tv-basicstudies");
    return list;
  }

  function renderTVWidget(interval) {
    syncExternalTVLinks();
    if (!window.TradingView) return;
    const studies = getSelectedTVStudies();
    const key = `${state.tvSymbol}:${interval}:${state.chartMode}:${state.tvHideToolbar ? "1" : "0"}:${studies.join(",")}`;
    if (state.tvLastKey === key && els.tvContainer.childElementCount > 0) return;
    state.tvLastKey = key;
    els.tvContainer.innerHTML = "";
    new window.TradingView.widget({
      autosize: true,
      symbol: state.tvSymbol,
      interval,
      timezone: "Etc/UTC",
      theme: "dark",
      style: "1",
      locale: "en",
      container_id: "tv-container",
      hide_side_toolbar: state.tvHideToolbar,
      allow_symbol_change: true,
      save_image: true,
      toolbar_bg: "#131722",
      enable_publishing: false,
      withdateranges: true,
      details: state.chartMode === "tradingview",
      hotlist: state.chartMode === "tradingview",
      calendar: false,
      studies,
    });
  }

  function loadTradingViewWidget(tf = state.activeTF) {
    const interval = tfToTVInterval(tf);
    if (window.TradingView) {
      renderTVWidget(interval);
      return;
    }
    if (state.tvScriptLoaded) return;
    state.tvScriptLoaded = true;
    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/tv.js";
    script.onload = () => renderTVWidget(tfToTVInterval(state.activeTF));
    script.onerror = () => {
      els.tvContainer.innerHTML = `<div style="padding:24px;color:#94a3b8;font-size:12px;">TradingView external chart unavailable offline. Open <a href="https://www.tradingview.com/chart/?symbol=FX%3AXAUUSD" target="_blank" style="color:#eab308;">TradingView.com</a> or use Pro Chart.</div>`;
    };
    document.head.appendChild(script);
  }

  function applyChartMode() {
    const modeLayout = {
      split: { tv: true, mt5: false, pro: true, hmOnly: false, isSplit: true, isMt5Split: false, isMt5Hm: false },
      "heatmap-only": { tv: false, mt5: false, pro: false, hmOnly: true, isSplit: false, isMt5Split: false, isMt5Hm: false },
      "mt5-heatmap": { tv: false, mt5: true, pro: true, hmOnly: false, isSplit: false, isMt5Split: false, isMt5Hm: true },
      "mt5-split": { tv: false, mt5: true, pro: true, hmOnly: false, isSplit: false, isMt5Split: true, isMt5Hm: false },
      mt5: { tv: false, mt5: true, pro: false, hmOnly: false, isSplit: false, isMt5Split: false, isMt5Hm: false },
      tradingview: { tv: true, mt5: false, pro: false, hmOnly: false, isSplit: false, isMt5Split: false, isMt5Hm: false },
      canvas: { tv: false, mt5: false, pro: true, hmOnly: false, isSplit: false, isMt5Split: false, isMt5Hm: false },
    };
    const cfg = modeLayout[state.chartMode] || modeLayout.split;
    els.chartStage.classList.toggle("mode-split", cfg.isSplit);
    els.chartStage.classList.toggle("mode-mt5-split", cfg.isMt5Split);
    els.chartStage.classList.toggle("mode-mt5-heatmap", cfg.isMt5Hm);
    els.tvWrap.classList.toggle("hidden", !cfg.tv);
    els.proWrap.classList.toggle("hidden", !cfg.pro);
    const hmOnlyWrap = document.getElementById("heatmap-only-wrap");
    if (hmOnlyWrap) hmOnlyWrap.classList.toggle("hidden", !cfg.hmOnly);
    if (els.mt5WebWrap) {
      els.mt5WebWrap.classList.toggle("hidden", !cfg.mt5);
      if (cfg.mt5 && els.mt5WebIframe && !els.mt5WebIframe.getAttribute("src")) {
        els.mt5WebIframe.setAttribute("src", els.mt5WebIframe.dataset.src || "https://web.metatrader.app/terminal?lang=en");
      }
    }
    if (cfg.isMt5Hm) {
      if (els.chkHeatmap) els.chkHeatmap.checked = true;
      const chkBub = document.getElementById("chk-bubbles");
      if (chkBub) chkBub.checked = true;
      const mt5Dock = document.getElementById("mt5-heatmap-dock");
      if (mt5Dock) mt5Dock.classList.remove("hidden");
    }
    if (cfg.tv) loadTradingViewWidget(state.activeTF);
    if (cfg.pro) drawChart();
    if (cfg.hmOnly) {
      renderPureHeatmapOnlyPane();
      fetchLiqHeatmap(false);
    }
  }

  document.getElementById("btn-mt5-hm-tog")?.addEventListener("click", () => {
    const dock = document.getElementById("mt5-heatmap-dock");
    const btn = document.getElementById("btn-mt5-hm-tog");
    if (!dock) return;
    const hideNow = !dock.classList.contains("hidden");
    dock.classList.toggle("hidden", hideNow);
    if (btn) btn.classList.toggle("active", !hideNow);
    state.mt5HmOverlay = !hideNow;
    drawMt5HeatmapOverlay();
  });

  document.getElementById("btn-mt5-cpy-mix")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-mt5-cpy-mix");
    const d = state.liqMap || buildFallbackLiqFromMarket(state.market) || {};
    const bs = calcHeatmapBuySellStats(d);
    const hai = computeHeatmapAiAnalysis(d);
    const sym = (d.symbol || state.activeSymbol || "XAUUSD").toUpperCase();
    const px = Number(d.price || state.market?.quote?.bid || 0);
    const s0 = (d.topShortLiq || [])[0];
    const l0 = (d.topLongLiq || [])[0];
    const txt =
      `🔥 MT5 + HEATMAP MIX (${sym} • ${d.tf || state.activeTF})\n` +
      `⚡ Live Price: $${px.toFixed(2)}\n` +
      `🟢 Buyers: ${bs.buyPct}% ($${bs.buyUsdM.toFixed(1)}M) | 🔴 Sellers: ${bs.sellPct}% ($${bs.sellUsdM.toFixed(1)}M)\n` +
      `🧠 Heatmap AI: ${hai.call} (${hai.call === "SELL" ? hai.dnPct : hai.upPct}%)\n` +
      `🎯 Entry: $${hai.entry.toFixed(2)} | 🛑 SL: $${hai.sl.toFixed(2)}\n` +
      `✅ TP1: $${hai.tp1.toFixed(2)} | TP2: $${hai.tp2.toFixed(2)}\n` +
      `🔴 Sell Wall: ${s0 ? `$${Number(s0.price).toFixed(2)}` : "---"} | 🟢 Buy Wall: ${l0 ? `$${Number(l0.price).toFixed(2)}` : "---"}`;
    try {
      await navigator.clipboard.writeText(txt);
      if (btn) {
        const orig = btn.textContent;
        btn.textContent = "✅ Copied MT5+HM!";
        setTimeout(() => { btn.textContent = orig; }, 1600);
      }
      addLog("Copied MT5 + Heatmap Mix signal to clipboard.", "ok");
    } catch (_) {
      window.prompt("Copy MT5 + Heatmap Mix:", txt);
    }
  });

  if (els.btnMt5WebReload) {
    els.btnMt5WebReload.addEventListener("click", () => {
      if (els.mt5WebIframe) {
        const url = els.mt5WebIframe.dataset.src || "https://web.metatrader.app/terminal?lang=en";
        els.mt5WebIframe.setAttribute("src", url);
        addLog("Reloaded MetaTrader 5 Web Terminal (web.metatrader.app)", "ok");
      }
    });
  }

  // Event Bindings
  document.getElementById("tf-group").addEventListener("click", (e) => {
    const btn = e.target.closest(".tf-btn");
    if (!btn) return;
    document.querySelectorAll("#tf-group .tf-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.activeTF = btn.dataset.tf;
    if (state.chartMode === "split" || state.chartMode === "tradingview") {
      loadTradingViewWidget(state.activeTF);
    }
    if (state.chartMode === "heatmap-only") {
      state.liqTf = state.activeTF;
      fetchLiqHeatmap(false);
    }
    fetchMarket();
  });

  // Month History Scope + Quick Add / Delete Trade Journal Handlers
  document.querySelectorAll("#btn-hist-month, #btn-hist-today").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#btn-hist-month, #btn-hist-today").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.histScope = btn.dataset.hscope === "today" ? "today" : "month";
      renderUI();
    });
  });

  const btnHistAdd = document.getElementById("btn-hist-add");
  if (btnHistAdd) {
    btnHistAdd.addEventListener("click", async () => {
      const sym = (document.getElementById("hist-in-sym")?.value || "XAUUSD").trim().toUpperCase();
      const side = document.getElementById("hist-in-side")?.value || "BUY";
      const lots = parseFloat(document.getElementById("hist-in-lots")?.value || "0") || 0;
      const entry = parseFloat(document.getElementById("hist-in-entry")?.value || "0") || 0;
      const close = parseFloat(document.getElementById("hist-in-close")?.value || "0") || 0;
      const pnl = parseFloat(document.getElementById("hist-in-pnl")?.value || "0") || 0;
      const unit = document.getElementById("hist-in-unit")?.value || "USD";
      const reason = (document.getElementById("hist-in-reason")?.value || "Manual Trade Log").trim();
      try {
        const res = await fetch("/api/history/add", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ symbol: sym, side, lots, entry, close, pnl, unit, reason }),
        });
        const d = await res.json();
        if (d.ok && d.monthJournal && state.market) {
          state.market.monthJournal = d.monthJournal;
          state.histScope = "month";
          renderUI();
          addLog(`Added ${sym} ${side} ${lots.toFixed(2)} (${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)} ${unit}) to Month History`, "ok");
        }
      } catch (err) {
        addLog(`Add history error: ${err.message}`, "err");
      }
    });
  }

  if (els.histTbody) {
    els.histTbody.addEventListener("click", async (e) => {
      const delBtn = e.target.closest("[data-del-hist]");
      if (!delBtn) return;
      const id = delBtn.dataset.delHist;
      try {
        const res = await fetch("/api/history/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
        const d = await res.json();
        if (d.ok && d.monthJournal && state.market) {
          state.market.monthJournal = d.monthJournal;
          renderUI();
          addLog(`Removed entry ${id} from Month History`, "warn");
        }
      } catch (_) {}
    });
  }

  function hasHeatmapAccess() {
    const u = state.authUser;
    if (!u) return true;
    return Boolean(u.isAdmin || u.plan === "ULTRA");
  }

  function promptHeatmapUpgradeModal() {
    addLog("🔒 Heatmap Pro មានតែក្នុងគណនី ULTRA ($30/ខែ) ប៉ុណ្ណោះ — PRO ($15) មិនមាន Heatmap ទេ!", "warn");
    const modal = document.getElementById("plan-modal");
    if (state.authUser) renderUserPlanUI(state.authUser);
    const sumEl = document.getElementById("plan-user-summary");
    if (sumEl) {
      sumEl.innerHTML += `<div style="width:100%;color:#fbbf24;font-weight:800;">🔒 Heatmap Pro (CoinAnk / Bookmap / Balloons / DOM / Sweeps) មានតែក្នុងគណនី ULTRA ($30/ខែ) ប៉ុណ្ណោះ — PRO ($15) មិនមាន Heatmap ទេ!</div>`;
    }
    modal?.classList.remove("hidden");
  }

  document.getElementById("chart-mode-group").addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    const mode = btn.dataset.mode;
    if ((mode === "heatmap-only" || mode === "mt5-heatmap") && !hasHeatmapAccess()) {
      promptHeatmapUpgradeModal();
      return;
    }
    document.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.chartMode = mode;
    applyChartMode();
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.tab === "liqmap" && !hasHeatmapAccess()) {
        promptHeatmapUpgradeModal();
        return;
      }
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-pane").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    });
  });

  const btnOpenFounder = document.getElementById("btn-open-founder");
  if (btnOpenFounder) {
    btnOpenFounder.addEventListener("click", () => {
      const fTabBtn = document.querySelector('.tab-btn[data-tab="founder"]');
      if (fTabBtn) {
        fTabBtn.click();
        fTabBtn.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
  }

  els.canvas.addEventListener("wheel", (e) => {
    if (!state.market || !state.market.candles.length) return;
    e.preventDefault();
    const total = state.market.candles.length;
    const step = Math.max(4, Math.round(state.viewCount * 0.14));
    state.viewCount = e.deltaY < 0
      ? Math.max(18, state.viewCount - step)
      : Math.min(total, state.viewCount + step);
    drawChart();
  }, { passive: false });

  function panChartByDeltaPx(clientX) {
    if (!state.market || !state.market.candles.length) return;
    const rect = els.canvas.getBoundingClientRect();
    const plotW = Math.max(100, rect.width - 12 - 68);
    const dx = clientX - state.dragStartX;
    const barsPerPx = state.visibleCount / plotW;
    const deltaBars = Math.round(dx * barsPerPx);
    const maxPan = Math.max(0, state.market.candles.length - state.visibleCount);
    state.panOffset = Math.max(0, Math.min(maxPan, state.dragStartPan + deltaBars));
    drawChart();
  }

  function canvasPointToCoord(clientX, clientY) {
    const g = state.chartGeom;
    if (!g) return null;
    const rect = els.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = Math.max(g.padT, Math.min(g.plotBottom, clientY - rect.top));
    const localIdx = Math.max(0, Math.min(g.candles.length - 1, Math.floor((x - g.padL) / Math.max(2, g.stepX))));
    const globalIdx = g.startIdx + localIdx;
    let price = g.pOfY(y);
    if (state.drawMagnet && g.candles[localIdx]) {
      const c = g.candles[localIdx];
      const ohlc = [c.high, c.low, c.open, c.close];
      price = ohlc.reduce((best, cur) => (Math.abs(cur - price) < Math.abs(best - price) ? cur : best), ohlc[0]);
    }
    return { globalIdx, price: Math.round(price * 100) / 100 };
  }

  document.querySelectorAll("#tv-draw-bar [data-dtool]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#tv-draw-bar [data-dtool]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.drawTool = btn.dataset.dtool || "cursor";
      state.drawDraft = null;
      els.canvas.style.cursor = state.drawTool === "cursor" ? "grab" : "crosshair";
      drawChart();
    });
  });

  document.getElementById("btn-tool-magnet")?.addEventListener("click", (e) => {
    state.drawMagnet = !state.drawMagnet;
    e.currentTarget.classList.toggle("active", state.drawMagnet);
  });
  document.getElementById("btn-tool-undo")?.addEventListener("click", () => {
    if (state.drawDraft) {
      state.drawDraft = null;
    } else {
      state.drawings.pop();
      saveDrawings();
    }
    drawChart();
  });
  document.getElementById("btn-tool-clear")?.addEventListener("click", () => {
    state.drawings = [];
    state.drawDraft = null;
    saveDrawings();
    drawChart();
  });

  els.canvas.addEventListener("mousedown", (e) => {
    if (state.drawTool === "cursor") {
      state.isDraggingChart = true;
      state.dragStartX = e.clientX;
      state.dragStartPan = state.panOffset;
      return;
    }
    const pt = canvasPointToCoord(e.clientX, e.clientY);
    if (!pt) return;
    if (state.drawTool === "hline") {
      state.drawings.push({ type: "hline", p1: pt.price, tf: state.activeTF });
      saveDrawings();
      drawChart();
      return;
    }
    if (!state.drawDraft) {
      state.drawDraft = { type: state.drawTool, i1: pt.globalIdx, p1: pt.price, i2: pt.globalIdx, p2: pt.price, tf: state.activeTF };
    } else {
      state.drawDraft.i2 = pt.globalIdx;
      state.drawDraft.p2 = pt.price;
      state.drawings.push(state.drawDraft);
      state.drawDraft = null;
      saveDrawings();
    }
    drawChart();
  });

  window.addEventListener("mouseup", () => {
    state.isDraggingChart = false;
  });

  els.canvas.addEventListener("mousemove", (e) => {
    if (!state.market || !state.market.candles.length) return;
    const rect = els.canvas.getBoundingClientRect();
    state.hoverY = e.clientY - rect.top;
    if (state.isDraggingChart && state.drawTool === "cursor") {
      panChartByDeltaPx(e.clientX);
      return;
    }
    if (state.drawDraft) {
      const pt = canvasPointToCoord(e.clientX, e.clientY);
      if (pt) {
        state.drawDraft.i2 = pt.globalIdx;
        state.drawDraft.p2 = pt.price;
      }
    }
    const g = state.chartGeom;
    const x = e.clientX - rect.left;
    const pW = g ? g.stepX * state.visibleCount : Math.max(100, rect.width - 86);
    const pL = g ? g.padL : 8;
    const idx = Math.floor(((x - pL) / pW) * state.visibleCount);
    state.hoverIdx = Math.max(0, Math.min(state.visibleCount - 1, idx));
    drawChart();
  });

  els.canvas.addEventListener("touchstart", (e) => {
    if (e.touches && e.touches.length === 1) {
      state.isDraggingChart = true;
      state.dragStartX = e.touches[0].clientX;
      state.dragStartPan = state.panOffset;
    }
  }, { passive: true });

  els.canvas.addEventListener("touchmove", (e) => {
    if (state.isDraggingChart && e.touches && e.touches.length === 1) {
      panChartByDeltaPx(e.touches[0].clientX);
    }
  }, { passive: true });

  window.addEventListener("touchend", () => {
    state.isDraggingChart = false;
  });

  // Mobile Bottom Navigation Bar (Phone App Style)
  const mobileMoreSheet = document.getElementById("mobile-more-sheet");
  const closeMobileMore = () => mobileMoreSheet?.classList.add("hidden");
  document.getElementById("btn-mobile-more-close")?.addEventListener("click", closeMobileMore);

  document.querySelectorAll("#mobile-dock [data-mjump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.mjump;
      document.querySelectorAll("#mobile-dock .mnav-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      if (target === "more") {
        mobileMoreSheet?.classList.toggle("hidden");
        return;
      }
      closeMobileMore();
      if (target === "overview") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (target === "terminal") {
        els.chartStage?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (target === "generate") {
        const aiBox = document.getElementById("ai-analyzer-card") || document.getElementById("hm-ai-box") || document.getElementById("btn-stage-signal");
        aiBox?.scrollIntoView({ behavior: "smooth", block: "center" });
        if (typeof fetchAllData === "function") fetchAllData();
      } else if (target === "signals") {
        const sBtn = document.querySelector('.tab-btn[data-tab="scanner"]');
        if (sBtn) sBtn.click();
        document.querySelector(".ledger-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (target === "trades") {
        const pBtn = document.querySelector('.tab-btn[data-tab="positions"]');
        if (pBtn) pBtn.click();
        document.querySelector(".ledger-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  document.querySelectorAll("#mobile-more-sheet [data-mmore]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const act = btn.dataset.mmore;
      closeMobileMore();
      if (act === "heatmap") document.getElementById("btn-open-liqmap")?.click();
      else if (act === "beaconhm") document.getElementById("btn-open-beaconhm")?.click();
      else if (act === "itcof") document.getElementById("btn-open-itcof")?.click();
      else if (act === "allai") document.getElementById("btn-focus-ai")?.click();
      else if (act === "math31") document.getElementById("btn-open-math31")?.click();
      else if (act === "news") document.getElementById("btn-open-news")?.click();
      else if (act === "mt5") {
        document.querySelector('#chart-mode-group [data-mode="mt5"]')?.click();
        els.chartStage?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (act === "plan") document.getElementById("btn-user-plan")?.click();
    });
  });

  window.addEventListener("resize", () => {
    drawChart();
  });

  els.canvas.addEventListener("dblclick", () => {
    state.viewCount = 80;
    state.panOffset = 0;
    drawChart();
  });

  els.canvas.addEventListener("mouseleave", () => {
    state.hoverIdx = null;
    state.hoverY = null;
    drawChart();
  });

  document.getElementById("btn-zoom-in").addEventListener("click", () => {
    state.viewCount = Math.max(18, Math.round(state.viewCount * 0.75));
    drawChart();
  });

  document.getElementById("btn-zoom-out").addEventListener("click", () => {
    const total = state.market?.candles?.length || 160;
    state.viewCount = Math.min(total, Math.round(state.viewCount * 1.3));
    drawChart();
  });

  document.getElementById("btn-zoom-reset").addEventListener("click", () => {
    state.viewCount = 80;
    state.panOffset = 0;
    drawChart();
  });

  const btnExpand = document.getElementById("btn-expand-chart");
  btnExpand.addEventListener("click", () => {
    state.chartExpanded = !state.chartExpanded;
    els.chartStage.classList.toggle("expanded", state.chartExpanded);
    if (!state.chartExpanded) els.chartStage.style.height = "";
    btnExpand.classList.toggle("active", state.chartExpanded);
    setTimeout(drawChart, 40);
  });

  const btnSidebar = document.getElementById("btn-toggle-sidebar");
  btnSidebar.addEventListener("click", () => {
    state.sidebarHidden = !state.sidebarHidden;
    document.querySelector(".workspace").classList.toggle("sidebar-hidden", state.sidebarHidden);
    btnSidebar.textContent = state.sidebarHidden ? "Show Panel" : "Hide Panel";
    btnSidebar.classList.toggle("active", state.sidebarHidden);
    setTimeout(drawChart, 40);
  });

  // Vertical Drag Resizer for Chart Stage
  const resizer = document.getElementById("chart-resizer");
  let resizing = false;
  let resizeStartY = 0;
  let resizeStartH = 460;
  resizer.addEventListener("mousedown", (e) => {
    resizing = true;
    resizeStartY = e.clientY;
    resizeStartH = els.chartStage.getBoundingClientRect().height;
    els.chartStage.classList.remove("expanded");
    state.chartExpanded = false;
    btnExpand.classList.remove("active");
    e.preventDefault();
  });
  window.addEventListener("mousemove", (e) => {
    if (!resizing) return;
    const newH = Math.max(260, Math.min(860, resizeStartH + (e.clientY - resizeStartY)));
    els.chartStage.style.height = `${Math.round(newH)}px`;
    drawChart();
  });
  window.addEventListener("mouseup", () => {
    if (resizing) {
      resizing = false;
      drawChart();
    }
  });

  els.inpBalance.addEventListener("change", () => {
    const v = parseFloat(els.inpBalance.value);
    if (v >= 50) {
      state.balance = v;
      state.dailyStartEquity = v;
      renderUI();
    }
  });
  [els.inpRisk, els.inpRR, els.inpMaxSpread, els.chkNewsBlock].forEach((el) => {
    el.addEventListener("input", renderUI);
  });
  if (els.chkIctOverlay) {
    els.chkIctOverlay.addEventListener("change", drawChart);
  }
  if (els.chkSessions) {
    els.chkSessions.addEventListener("change", drawChart);
  }
  if (els.chkCone) {
    els.chkCone.addEventListener("change", drawChart);
  }
  if (els.chkOsc) {
    els.chkOsc.addEventListener("change", drawChart);
  }
  if (els.chartStyleSel) {
    els.chartStyleSel.addEventListener("change", () => {
      state.chartStyle = els.chartStyleSel.value || "candles";
      drawChart();
    });
  }

  function updateClocksAndKillzone() {
    const now = new Date();
    const fmt = (tz) => now.toLocaleTimeString("en-GB", { timeZone: tz, hour12: false });
    if (els.clkPp) els.clkPp.textContent = fmt("Asia/Phnom_Penh");
    if (els.clkUtc) els.clkUtc.textContent = fmt("UTC");
    if (els.clkNy) els.clkNy.textContent = fmt("America/New_York");
    if (els.clkMt5) {
      const ms = state.market && state.market.mt5Sync;
      if (ms && ms.bridgeConnected && ms.brokerOffsetSec != null) {
        const srv = new Date(now.getTime() + ms.brokerOffsetSec * 1000);
        const srvStr = srv.toLocaleTimeString("en-GB", { timeZone: "UTC", hour12: false });
        const offH = Math.round(ms.brokerOffsetSec / 3600);
        els.clkMt5.textContent = `${srvStr} (UTC${offH >= 0 ? "+" : ""}${offH})`;
        els.clkMt5.className = "text-green";
      } else if (ms && ms.terminalRunning) {
        els.clkMt5.textContent = "Attach EA";
        els.clkMt5.className = "text-amber";
      } else if (ms && ms.spotAligned) {
        els.clkMt5.textContent = "Spot XAU Sync";
        els.clkMt5.className = "text-cyan";
      } else {
        els.clkMt5.textContent = "Offline";
        els.clkMt5.className = "text-muted";
      }
    }

    const utcMins = now.getUTCHours() * 60 + now.getUTCMinutes();
    const windows = [
      { name: "Asian KZ", start: 0, end: 240 },
      { name: "London Open KZ", start: 420, end: 600 },
      { name: "NY AM KZ", start: 720, end: 900 },
      { name: "London Close", start: 900, end: 1020 },
      { name: "NY PM KZ", start: 1080, end: 1200 },
    ];
    let text = "";
    for (const w of windows) {
      if (utcMins >= w.start && utcMins < w.end) {
        const left = w.end - utcMins;
        text = `IN ${w.name} (${Math.floor(left / 60)}h ${left % 60}m left)`;
        break;
      }
      if (utcMins < w.start) {
        const wait = w.start - utcMins;
        text = `Next: ${w.name} in ${Math.floor(wait / 60)}h ${wait % 60}m`;
        break;
      }
    }
    if (!text) {
      const wait = 1440 - utcMins;
      text = `Next: Asian KZ in ${Math.floor(wait / 60)}h ${wait % 60}m`;
    }
    if (els.kzCountdown) els.kzCountdown.textContent = text;
  }

  // Keyboard Shortcuts (B=Buy, S=Sell, Esc=Cancel, 1-6=M1..H4)
  window.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "Escape" && !els.modal.classList.contains("hidden")) {
      closeConfirmation();
      addLog("Order cancelled via Esc", "warn");
    } else if (e.key === "Escape" && state.allAiFull) {
      toggleAllAiFullscreen(false);
    } else if (e.key === "Escape" && state.liqMapFull) {
      toggleLiqMapFullscreen(false);
    } else if (e.key === "Escape" && state.btcProFull) {
      toggleBtcProFullscreen(false);
    } else if (e.key === "Escape" && state.mathFull) {
      toggleMath31Fullscreen(false);
    } else if (e.key.toLowerCase() === "b") {
      stageOrder("BUY");
    } else if (e.key.toLowerCase() === "s") {
      stageOrder("SELL");
    } else if (["1", "2", "3", "4", "5", "6"].includes(e.key)) {
      const tfMap = ["M1", "M5", "M15", "M30", "H1", "H4"];
      const targetTf = tfMap[parseInt(e.key, 10) - 1];
      const btn = document.querySelector(`#tf-group .tf-btn[data-tf="${targetTf}"]`);
      if (btn) btn.click();
    }
  });

  document.getElementById("signal-mode-group").addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    document.querySelectorAll("#signal-mode-group .seg-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.signalMode = btn.dataset.sigmode;
    fetchMarket();
    fetchScanner(true);
  });

  function recalcMath31Inputs() {
    const m31 = state.market?.analysis?.math31;
    if (!m31) return;
    const gu = m31.goldUnits || {};
    const bc = m31.baseCalc || {};
    const cap = Math.max(10, parseFloat(document.getElementById("m31-in-cap")?.value || "10000") || 10000);
    const lot = Math.max(0.01, parseFloat(document.getElementById("m31-in-lot")?.value || "0.10") || 0.10);
    const commPerLot = Math.max(0, parseFloat(document.getElementById("m31-in-comm")?.value || "7") || 0);
    const taxPct = Math.max(0, parseFloat(document.getElementById("m31-in-tax")?.value || "5") || 0);
    const usdKhr = Math.max(3000, parseFloat(document.getElementById("m31-in-khr")?.value || "4050") || 4050);
    const months = Math.max(1, parseInt(document.getElementById("m31-in-months")?.value || "12", 10) || 12);

    const isBtc = (state.market?.symbol || state.activeSymbol) === "BTCUSD";
    const ozUsd = Number(gu.usdPerOz || state.market?.quote?.bid || 0);
    const damUsd = Number(gu.usdPerDamloeng || ozUsd);
    const chiUsd = Number(gu.usdPerChi || ozUsd);

    const setTxtId = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
    };
    setTxtId("m31-oz", `$${ozUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
    setTxtId("m31-dam-usd", isBtc ? "BTC Mode" : `$${damUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
    setTxtId("m31-dam-khr", isBtc ? `${Math.round(ozUsd * usdKhr).toLocaleString()} ៛` : `${Math.round(damUsd * usdKhr).toLocaleString()} ៛`);
    setTxtId("m31-chi-khr", isBtc ? "---" : `${Math.round(chiUsd * usdKhr).toLocaleString()} ៛`);

    const csize = Number(bc.contractSize || 100);
    const entry = Number(bc.entry || ozUsd);
    const sl = Number(bc.sl || entry);
    const tp1 = Number(bc.tp1 || entry);
    const tpDist = Math.abs(tp1 - entry);
    const slDist = Math.max(0.01, Math.abs(entry - sl));
    const spreadUSD = Number(bc.spreadUSD || 0.24);

    const gross = tpDist * lot * csize;
    const slRisk = slDist * lot * csize;
    const spreadCost = spreadUSD * lot * csize;
    const commCost = commPerLot * lot;
    const taxCost = Math.max(0, gross) * (taxPct / 100.0);
    const totalFees = spreadCost + commCost + taxCost;
    const netProfit = gross - totalFees;
    const netKhr = netProfit * usdKhr;
    const marginUsed = Math.max(1, (entry * lot * csize) / 100.0);
    const roi = (netProfit / marginUsed) * 100.0;
    const bepMove = spreadUSD + (commCost / Math.max(1, lot * csize));
    const evR = Math.max(-0.5, Number(bc.evR || 0.15));
    const monRate = Math.max(0.01, Math.min(0.25, Math.abs(evR) * 0.12));
    const fv = cap * Math.pow(1.0 + monRate, months);

    setTxtId("m31-c-gross", `+$${gross.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
    setTxtId("m31-c-sl", `-$${slRisk.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
    setTxtId("m31-c-fees", `$${totalFees.toFixed(2)}`);
    const netEl = document.getElementById("m31-c-net");
    if (netEl) {
      netEl.textContent = `${netProfit >= 0 ? "+" : ""}$${netProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      netEl.className = netProfit >= 0 ? "text-green" : "text-red";
    }
    setTxtId("m31-c-net-khr", `${netProfit >= 0 ? "+" : ""}${Math.round(netKhr).toLocaleString()} ៛`);
    setTxtId("m31-c-roi", `${roi >= 0 ? "+" : ""}${roi.toFixed(2)}%`);
    setTxtId("m31-c-bep", `+$${bepMove.toFixed(2)}`);
    setTxtId("m31-c-fv", `$${Math.round(fv).toLocaleString()}`);
    setTxtId("m31-univ-np", `${netProfit >= 0 ? "+" : ""}$${netProfit.toFixed(2)} (${lot.toFixed(2)}L)`);
    const vEl = document.getElementById("m31-verdict");
    if (vEl) {
      const vd = state.market?.analysis?.tradePlan?.verdict || "WAIT";
      vEl.textContent = `${vd} (${bc.winProbPct ?? 50}%)`;
      vEl.className = vd.includes("BUY") ? "text-green" : (vd.includes("SELL") ? "text-red" : "text-amber");
    }
  }

  function renderMath31Studio() {
    recalcMath31Inputs();
    const grid = els.math31Grid;
    if (!grid) return;
    const chs = state.market?.analysis?.math31?.chapters;
    if (!Array.isArray(chs) || !chs.length) return;
    const filtered = state.mathCatFilter === "ALL" ? chs : chs.filter((c) => c.cat === state.mathCatFilter);
    grid.innerHTML = filtered
      .map((ch) => {
        const rowsHtml = (ch.metrics || [])
          .map((r) => `<div class="m31-row"><span>${escapeHtml(r.k)}</span><strong>${escapeHtml(r.v)}</strong></div>`)
          .join("");
        return `
          <div class="m31-card">
            <div class="m31-card-hdr">
              <div class="m31-card-title">${escapeHtml(ch.titleKm)}</div>
              <span class="m31-ch-badge">ជំពូក ${Number(ch.id)}</span>
            </div>
            <div class="m31-formula">${escapeHtml(ch.formula)}</div>
            <div class="m31-rows">${rowsHtml}</div>
            <div class="m31-sum">${escapeHtml(ch.summaryKm)}</div>
          </div>
        `;
      })
      .join("");
  }

  function toggleMath31Fullscreen(forceOn = null) {
    if (!els.tabMath31) return;
    state.mathFull = forceOn !== null ? Boolean(forceOn) : !state.mathFull;
    els.tabMath31.classList.toggle("math31-fullscreen", state.mathFull);
    document.body.classList.toggle("m31-fs-active", state.mathFull);
    const expBtn = document.getElementById("btn-m31-expand");
    const clsBtn = document.getElementById("btn-m31-close");
    if (expBtn) expBtn.textContent = state.mathFull ? "🗗 បង្រួមវិញ" : "⛶ ពង្រីកផ្ទាំងធំ";
    if (clsBtn) clsBtn.classList.toggle("hidden", !state.mathFull);
  }

  if (els.btnOpenScanner) {
    els.btnOpenScanner.addEventListener("click", () => {
      const tabBtn = document.querySelector('.tab-btn[data-tab="scanner"]');
      if (tabBtn) tabBtn.click();
      document.querySelector(".ledger-panel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      fetchScanner(false);
    });
  }
  if (els.btnOpenBacktest) {
    els.btnOpenBacktest.addEventListener("click", () => {
      const tabBtn = document.querySelector('.tab-btn[data-tab="backtest"]');
      if (tabBtn) tabBtn.click();
      document.querySelector(".ledger-panel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }
  function recalcBtcCryptoCalc() {
    const cb = state.cryptoBtc;
    const btcPx = Number(cb?.btcPrice || state.market?.btcQuickSignal?.price || state.market?.macro?.btcSpot || 90000);
    const cap = Math.max(10, parseFloat(document.getElementById("bp-in-cap")?.value || "1000") || 1000);
    const side = document.getElementById("bp-in-side")?.value === "SELL" ? "SELL" : "BUY";
    const lev = Math.max(1, Math.min(50, parseFloat(document.getElementById("bp-in-lev")?.value || "5") || 5));
    const slPct = Math.max(0.1, parseFloat(document.getElementById("bp-in-slpct")?.value || "2") || 2);
    const tpPct = Math.max(0.2, parseFloat(document.getElementById("bp-in-tppct")?.value || "5") || 5);
    const dca = Math.max(10, parseFloat(document.getElementById("bp-in-dca")?.value || "200") || 200);
    const months = Math.max(1, parseInt(document.getElementById("bp-in-months")?.value || "12", 10) || 12);
    const usdKhr = Math.max(3000, parseFloat(document.getElementById("bp-in-khr")?.value || "4050") || 4050);

    const posUsd = cap * lev;
    const btcQty = btcPx > 0 ? posUsd / btcPx : 0;
    const sats = Math.round(btcQty * 100_000_000);
    const liqDist = 0.90 / lev;
    const liqPx = side === "BUY" ? btcPx * Math.max(0.01, 1.0 - liqDist) : btcPx * (1.0 + liqDist);
    const riskUsd = posUsd * (slPct / 100.0);
    const feeUsd = posUsd * 0.001; // 0.05% open + 0.05% close est
    const grossTp = posUsd * (tpPct / 100.0);
    const netTp = grossTp - feeUsd;
    const rMonthly = 0.18 / 12.0; // +18%/yr baseline compound illustration
    const dcaFv = dca * ((Math.pow(1 + rMonthly, months) - 1) / rMonthly);

    const setEl = (id, txt, cls) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = txt;
      if (cls) el.className = cls;
    };
    setEl("bp-c-btc", `${btcQty.toFixed(4)} BTC ($${posUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })})`, "text-gold");
    setEl("bp-c-sats", `${sats.toLocaleString()} Sats`, "text-cyan");
    setEl("bp-c-liq", `$${liqPx.toLocaleString(undefined, { maximumFractionDigits: 2 })}`, "text-red");
    setEl("bp-c-risk", `-$${riskUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}`, "text-red");
    setEl("bp-c-tp", `${netTp >= 0 ? "+" : "-"}$${Math.abs(netTp).toLocaleString(undefined, { maximumFractionDigits: 2 })}`, netTp >= 0 ? "text-green" : "text-red");
    setEl("bp-c-khr", `${Math.round(netTp * usdKhr).toLocaleString()} ៛`, "text-cyan");
    setEl("bp-c-dca", `$${Math.round(dcaFv).toLocaleString()} (${(btcPx > 0 ? dcaFv / btcPx : 0).toFixed(3)} BTC)`, "text-gold");
  }

  function drawBtcMonteCarloCanvas(cb) {
    const cv = document.getElementById("bp-mc-canvas");
    if (!cv || !cb) return;
    const rect = cv.parentElement?.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const W = Math.max(340, Math.floor((rect?.width || 880) - 24));
    const H = 170;
    cv.width = Math.floor(W * dpr);
    cv.height = Math.floor(H * dpr);
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#090e18";
    ctx.fillRect(0, 0, W, H);

    const btcPx = Number(cb.btcPrice || 90000);
    const mc = cb.monteCarlo || {};
    const d7 = mc.d7 || { bear10: btcPx * 0.94, median50: btcPx * 1.01, bull90: btcPx * 1.08 };
    const d30 = mc.d30 || { bear10: btcPx * 0.85, median50: btcPx * 1.03, bull90: btcPx * 1.22 };
    const d90 = mc.d90 || { bear10: btcPx * 0.72, median50: btcPx * 1.08, bull90: btcPx * 1.48 };
    const vl = cb.valuation || {};

    const pts = [
      { lbl: "NOW", lo: btcPx, med: btcPx, hi: btcPx },
      { lbl: "+7D", lo: Number(d7.bear10), med: Number(d7.median50), hi: Number(d7.bull90) },
      { lbl: "+30D", lo: Number(d30.bear10), med: Number(d30.median50), hi: Number(d30.bull90) },
      { lbl: "+90D", lo: Number(d90.bear10), med: Number(d90.median50), hi: Number(d90.bull90) },
    ];
    let minP = Infinity, maxP = -Infinity;
    for (const p of pts) {
      minP = Math.min(minP, p.lo);
      maxP = Math.max(maxP, p.hi);
    }
    const padP = Math.max(1000, (maxP - minP) * 0.14);
    minP -= padP;
    maxP += padP;

    const leftW = W >= 620 ? Math.floor(W * 0.60) : W - 16;
    const pL = 14, pR = 58, pT = 18, pB = 22;
    const plotW = Math.max(140, leftW - pL - pR);
    const plotH = H - pT - pB;
    const xAt = (idx) => pL + (idx / 3) * plotW;
    const yAt = (val) => pT + ((maxP - val) / (maxP - minP)) * plotH;

    // Subtle Grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
    ctx.lineWidth = 1;
    for (let g = 0; g <= 3; g++) {
      const gy = pT + (g / 3) * plotH;
      ctx.beginPath();
      ctx.moveTo(pL, gy);
      ctx.lineTo(pL + plotW, gy);
      ctx.stroke();
    }

    // Monte Carlo Shaded Fan Polygon (10th% to 90th%)
    ctx.save();
    ctx.beginPath();
    pts.forEach((p, idx) => {
      const x = xAt(idx), y = yAt(p.hi);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    for (let idx = pts.length - 1; idx >= 0; idx--) {
      ctx.lineTo(xAt(idx), yAt(pts[idx].lo));
    }
    ctx.closePath();
    const fanGrad = ctx.createLinearGradient(pL, pT, pL + plotW, pT + plotH);
    fanGrad.addColorStop(0, "rgba(247, 147, 26, 0.25)");
    fanGrad.addColorStop(1, "rgba(56, 189, 248, 0.16)");
    ctx.fillStyle = fanGrad;
    ctx.fill();
    ctx.restore();

    const drawPath = (key, col, dash = []) => {
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = key === "med" ? 2.2 : 1.4;
      if (dash.length) ctx.setLineDash(dash);
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const x = xAt(idx), y = yAt(p[key]);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    };
    drawPath("hi", "#22c55e", [4, 3]);
    drawPath("lo", "#ef4444", [4, 3]);
    drawPath("med", "#fbbf24", []);

    ctx.font = "bold 9px Consolas, monospace";
    pts.forEach((p, idx) => {
      const x = xAt(idx);
      ctx.fillStyle = "#94a3b8";
      ctx.textAlign = "center";
      ctx.fillText(p.lbl, x, H - 6);
      if (idx > 0) {
        ctx.fillStyle = "#22c55e";
        ctx.beginPath();
        ctx.arc(x, yAt(p.hi), 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.arc(x, yAt(p.med), 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(x, yAt(p.lo), 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.textAlign = "left";
    ctx.fillStyle = "#22c55e";
    ctx.fillText(`+$${Math.round(d90.bull90 / 1000)}k`, xAt(3) + 6, yAt(d90.bull90) + 3);
    ctx.fillStyle = "#fbbf24";
    ctx.fillText(`$${Math.round(d90.median50 / 1000)}k`, xAt(3) + 6, yAt(d90.median50) + 3);
    ctx.fillStyle = "#ef4444";
    ctx.fillText(`$${Math.round(d90.bear10 / 1000)}k`, xAt(3) + 6, yAt(d90.bear10) + 3);

    // Right Panel (Power-Law Corridor + Gold-BTC Risk Parity) on Wide Viewports
    if (W >= 620) {
      const rx = leftW + 14;
      const rw = W - rx - 14;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
      ctx.beginPath();
      ctx.moveTo(leftW + 2, 12);
      ctx.lineTo(leftW + 2, H - 12);
      ctx.stroke();

      const plFloor = Number(vl.powerLawFloor || btcPx * 0.5);
      const plFair = Number(vl.powerLawFair || btcPx);
      const plTop = Number(vl.powerLawTop || btcPx * 2.5);
      const spanLog = Math.max(0.1, Math.log(plTop) - Math.log(Math.max(1, plFloor)));
      const posFrac = Math.max(0.02, Math.min(0.98, (Math.log(Math.max(1, btcPx)) - Math.log(Math.max(1, plFloor))) / spanLog));
      const fairFrac = Math.max(0.05, Math.min(0.95, (Math.log(Math.max(1, plFair)) - Math.log(Math.max(1, plFloor))) / spanLog));

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "bold 10px Segoe UI, sans-serif";
      ctx.fillText("POWER-LAW CORRIDOR (Floor → Fair → Top)", rx, 24);

      const barY = 38, barH = 14;
      const gPl = ctx.createLinearGradient(rx, barY, rx + rw, barY);
      gPl.addColorStop(0, "#22c55e");
      gPl.addColorStop(0.5, "#38bdf8");
      gPl.addColorStop(1, "#ef4444");
      ctx.fillStyle = gPl;
      ctx.fillRect(rx, barY, rw, barH);

      // Fair marker
      const fx = rx + fairFrac * rw;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(fx - 1, barY - 4, 2, barH + 8);
      // Current BTC diamond marker
      const bx = rx + posFrac * rw;
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.moveTo(bx, barY - 6);
      ctx.lineTo(bx + 5, barY + barH / 2);
      ctx.lineTo(bx, barY + barH + 6);
      ctx.lineTo(bx - 5, barY + barH / 2);
      ctx.closePath();
      ctx.fill();

      ctx.font = "9px Consolas, monospace";
      ctx.fillStyle = "#86efac";
      ctx.fillText(`Floor $${Math.round(plFloor / 1000)}k`, rx, 66);
      ctx.fillStyle = "#38bdf8";
      ctx.fillText(`Fair $${Math.round(plFair / 1000)}k`, Math.max(rx + 60, fx - 24), 66);
      ctx.fillStyle = "#fca5a5";
      ctx.textAlign = "right";
      ctx.fillText(`Top $${Math.round(plTop / 1000)}k`, rx + rw, 66);
      ctx.textAlign = "left";

      // Risk Parity Portfolio Allocation Bar (Gold vs BTC)
      const rpXau = Number(mc.riskParityXauPct ?? 72);
      const rpBtc = Number(mc.riskParityBtcPct ?? 28);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "bold 10px Segoe UI, sans-serif";
      ctx.fillText(`RISK-PARITY PORTFOLIO (ρ = ${Number(mc.corrXauBtc ?? 0).toFixed(2)})`, rx, 98);

      const rpY = 110, rpH = 16;
      const xauW = (rpXau / 100) * rw;
      ctx.fillStyle = "#eab308";
      ctx.fillRect(rx, rpY, xauW, rpH);
      ctx.fillStyle = "#f7931a";
      ctx.fillRect(rx + xauW, rpY, rw - xauW, rpH);
      ctx.fillStyle = "#0b0f17";
      ctx.font = "bold 10px Consolas, monospace";
      if (xauW > 46) ctx.fillText(`🥇 XAU ${rpXau.toFixed(0)}%`, rx + 6, rpY + 12);
      if (rw - xauW > 46) ctx.fillText(`₿ BTC ${rpBtc.toFixed(0)}%`, rx + xauW + 6, rpY + 12);

      const metaEl = document.getElementById("bp-viz-meta");
      if (metaEl) {
        metaEl.textContent = `30D P(+10%) = ${d30.probUp10Pct ?? "--"}% | Fair ${vl.powerLawDevPct >= 0 ? "+" : ""}${vl.powerLawDevPct ?? 0}% | Mix ${rpXau}% XAU / ${rpBtc}% BTC`;
      }
    }
  }

  function renderCryptoBtcStudio(cb) {
    if (!cb) return;
    state.cryptoBtc = cb;
    const khrRate = parseFloat(document.getElementById("bp-in-khr")?.value || "4050") || 4050;
    const vl = cb.valuation || {};
    const sc = cb.scarcity || {};
    const rk = cb.risk || {};
    const sg = cb.signal || {};
    const dv = cb.derivatives || {};
    const mc = cb.monteCarlo || {};
    const mc30 = mc.d30 || {};
    const mem = cb.mempool;
    const setEl = (id, txt, cls) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = txt;
      if (cls) el.className = cls;
    };
    setEl("bp-live-px", `$${Number(cb.btcPrice || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })} • ${Math.round(Number(cb.btcPrice || 0) * khrRate / 1e6).toLocaleString()}M ៛`, "text-gold");
    setEl("bp-pl-fair", `$${Number(vl.powerLawFair || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })} (${vl.powerLawDevPct >= 0 ? "+" : ""}${vl.powerLawDevPct ?? 0}%)`, (vl.powerLawDevPct ?? 0) <= 0 ? "text-green" : "text-amber");
    const domStr = dv.btcDomPct ? ` • Dom ${dv.btcDomPct}%` : "";
    setEl("bp-mayer-s2f", `${vl.mayerMultiple ?? 1}x • S2F ${sc.s2fRatio ?? 120}x${domStr}`, "text-amber");
    setEl("bp-vol-lev", `Fund ${Number(dv.fundingRatePct ?? 0.01).toFixed(3)}% • VaR -${rk.var95Pct ?? 2}% • ≤${rk.maxSafeLeverage ?? 5}x`, "text-red");
    setEl("bp-mc-summary", `Med $${Number(mc30.median50 || cb.btcPrice).toLocaleString(undefined, { maximumFractionDigits: 0 })} • Mix ${mc.riskParityXauPct ?? 72}/${mc.riskParityBtcPct ?? 28}%`, "text-cyan");
    setEl("bp-gold-mem", `${cb.btcInGoldOz ?? 0} oz Au • ${mem ? mem.fastestFee + " sat/vB" : "Mempool Est."}`, "text-gold");
    const sigStr = `${sg.direction || sg.overallSignal || "WAIT"} • E:${Number(sg.entry || 0).toFixed(0)} SL:${Number(sg.sl || 0).toFixed(0)} TP1:${Number(sg.tp1 || 0).toFixed(0)} TP2:${Number(sg.tp2 || 0).toFixed(0)} TP3:${Number(sg.tp3 || 0).toFixed(0)}`;
    setEl("bp-signal-verdict", sigStr, String(sg.direction || "").includes("BUY") ? "text-green" : "text-red");

    recalcBtcCryptoCalc();
    drawBtcMonteCarloCanvas(cb);

    const grid = document.getElementById("btcpro-cards-grid");
    if (grid && Array.isArray(cb.cards)) {
      const cat = state.btcProCatFilter || "ALL";
      const list = cat === "ALL" ? cb.cards : cb.cards.filter((c) => c.cat === cat);
      const totCnt = cb.cards.length;
      grid.innerHTML = list
        .map((c) => {
          const rows = (c.metrics || []).map((m) => `<div class="m31-row"><span>${escapeHtml(m.k)}</span><strong>${escapeHtml(m.v)}</strong></div>`).join("");
          return `<article class="m31-card">
            <div class="m31-card-hdr">
              <div class="m31-card-title">${escapeHtml(c.titleKm)}</div>
              <span class="m31-ch-badge">BTC ${c.id}/${totCnt}</span>
            </div>
            <div class="m31-formula">${escapeHtml(c.formula)}</div>
            <div class="m31-rows">${rows}</div>
            <div class="m31-sum">${escapeHtml(c.summaryKm)}</div>
          </article>`;
        })
        .join("");
    }

    const tbody = document.getElementById("btcpro-coins-tbody");
    if (tbody) {
      const coins = cb.coins || [];
      tbody.innerHTML = coins.length
        ? coins
            .map((cn) => {
              const chgCls = cn.chgPct >= 0 ? "text-green" : "text-red";
              const chgSign = cn.chgPct >= 0 ? "+" : "";
              const isBtc = String(cn.symbol).startsWith("BTC");
              return `<tr>
                <td><strong>${escapeHtml(cn.symbol)}</strong></td>
                <td>$${Number(cn.price).toLocaleString(undefined, { maximumFractionDigits: 4 })}</td>
                <td class="${chgCls}">${chgSign}${Number(cn.chgPct).toFixed(2)}%</td>
                <td>${cn.mcapB ? "$" + cn.mcapB + "B" : "---"}</td>
                <td>${wsCellSpan(cn.tf15)}</td>
                <td>${wsCellSpan(cn.tf60)}</td>
                <td>${wsCellSpan(cn.tf240)}</td>
                <td>${cn.rsi != null ? cn.rsi : "--"}</td>
                <td>${cn.adx != null ? cn.adx : "--"}</td>
                <td><span class="badge ${wsSignalCls(cn.signal)}">${escapeHtml(cn.signal)}</span></td>
                <td>${isBtc ? `<button class="scan-pro-btn" data-bp-pro="1">Pro</button>` : ""}<button class="scan-tv-btn" data-bp-tv="${escapeHtml(cn.tvSymbol)}" data-bp-lbl="${escapeHtml(cn.symbol)}">TV</button></td>
              </tr>`;
            })
            .join("")
        : '<tr><td colspan="11" class="empty-cell">No Crypto Scanner rows available</td></tr>';
    }
  }

  function renderBtcLiveAi(d) {
    if (!d) return;
    const up = Number(d.upPct || 50);
    const dn = Number(d.dnPct || 50);
    const badge = document.getElementById("bp-ai-verdict-badge");
    if (badge) {
      badge.textContent = d.verdict === "BUY" ? `🟢 BUY ${up}%` : (d.verdict === "SELL" ? `🔴 SELL ${dn}%` : `🟡 WAIT (${up}%/${dn}%)`);
      badge.className = `badge ${d.verdict === "BUY" ? "badge-green" : (d.verdict === "SELL" ? "badge-red" : "badge-amber")}`;
    }
    const upEl = document.getElementById("bp-ai-up-pct");
    const dnEl = document.getElementById("bp-ai-dn-pct");
    const barEl = document.getElementById("bp-ai-bar-up");
    if (upEl) upEl.textContent = `🟢 ឡើង ${up}%`;
    if (dnEl) dnEl.textContent = `🔴 ចុះ ${dn}%`;
    if (barEl) barEl.style.width = `${up}%`;
    const sumEl = document.getElementById("bp-ai-summary");
    if (sumEl) sumEl.textContent = d.summaryKm || "---";
    const facEl = document.getElementById("bp-ai-factors");
    if (facEl && Array.isArray(d.factors)) {
      facEl.innerHTML = d.factors.map((f) => {
        const cls = f.impact === "BULLISH" ? "text-green" : (f.impact === "BEARISH" ? "text-red" : "text-amber");
        const tag = f.impact === "BULLISH" ? "▲ ជួយឡើង" : (f.impact === "BEARISH" ? "▼ ទាញចុះ" : "• មធ្យម");
        return `<div style="background:#0b1120;border:1px solid rgba(56,189,248,0.22);border-radius:6px;padding:7px 9px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:700;">
            <span>${escapeHtml(f.name)}</span>
            <span class="${cls}">${tag}</span>
          </div>
          <div class="mono" style="font-size:11px;color:#e2e8f0;margin:2px 0;">${escapeHtml(f.val)}</div>
          <div style="font-size:10.5px;color:#94a3b8;line-height:1.35;">${escapeHtml(f.detailKm)}</div>
        </div>`;
      }).join("");
    }
    const sideCat = document.getElementById("btc-ai-catalysts");
    if (sideCat && Array.isArray(d.factors)) {
      const top2 = d.factors.slice(0, 3).map((f) => {
        const ic = f.impact === "BULLISH" ? "🟢" : (f.impact === "BEARISH" ? "🔴" : "🟡");
        return `${ic} ${f.name.replace(/^[^\w\u1780-\u17FF]+/, "")}: ${f.val}`;
      }).join(" • ");
      sideCat.textContent = `🧠 AI Live: ${top2}`;
    }
  }

  function buildLocalFallbackBtcAi() {
    const cb = state.cryptoBtc || {};
    const m = state.market || {};
    const macro = m.macro || {};
    const dxyPx = Number(macro.DXY?.price || 104);
    const dxyChg = Number(macro.DXY?.chgPct || 0);
    const fund = Number(cb.derivatives?.fundingPct || 0);
    const fng = Number(cb.sentiment?.fearGreed || 50);
    const sg = cb.signal || {};
    const buyPct = Number(sg.buyPct || 50);
    const dxyImp = dxyChg <= -0.1 ? "BULLISH" : (dxyChg >= 0.1 ? "BEARISH" : "NEUTRAL");
    const fndImp = fund < -0.005 ? "BULLISH" : (fund > 0.025 ? "BEARISH" : "NEUTRAL");
    const fngImp = fng <= 30 ? "BULLISH" : (fng >= 72 ? "BEARISH" : "NEUTRAL");
    return {
      ok: true,
      verdict: buyPct >= 56 ? "BUY" : (buyPct <= 44 ? "SELL" : "WAIT"),
      upPct: buyPct,
      dnPct: 100 - buyPct,
      summaryKm: sg.reasonKm || `🤖 AI Live BTC: UP ${buyPct}% / DOWN ${100 - buyPct}%`,
      factors: [
        { name: "💵 US Dollar (DXY)", val: `${dxyPx.toFixed(2)} (${dxyChg >= 0 ? "+" : ""}${dxyChg.toFixed(2)}%)`, impact: dxyImp, detailKm: dxyImp === "BULLISH" ? "ដុល្លារចុះ ជួយ BTC ឡើង" : (dxyImp === "BEARISH" ? "ដុល្លារឡើង ទាញ BTC ចុះ" : "DXY ស្ងប់ស្ងាត់") },
        { name: "⚡ Funding Rate (8h)", val: `${fund >= 0 ? "+" : ""}${fund.toFixed(4)}%`, impact: fndImp, detailKm: fndImp === "BULLISH" ? "Short ច្រើន អាច Squeeze ឡើង" : (fndImp === "BEARISH" ? "Long ច្រើន ប្រយ័ត្នទម្លាក់កៀរ" : "Funding ធម្មតា") },
        { name: "😱 Fear & Greed", val: `${fng}/100`, impact: fngImp, detailKm: fngImp === "BULLISH" ? "ភ័យខ្លាចខ្លាំង ឱកាសប្រមូលទិញ" : (fngImp === "BEARISH" ? "លោភលន់ខ្លាំង ប្រយ័ត្នចុះវិញ" : "អារម្មណ៍ផ្សារមធ្យម") },
      ],
    };
  }

  async function fetchBtcLiveAi(force = false) {
    try {
      const res = await fetch(`/api/btc_live_ai?tf=${encodeURIComponent(state.activeTF)}&force=${force ? 1 : 0}`);
      if (res.ok) {
        const d = await res.json();
        if (d && Array.isArray(d.factors) && d.factors.length) {
          renderBtcLiveAi(d);
          return;
        }
      }
    } catch (_) {}
    renderBtcLiveAi(buildLocalFallbackBtcAi());
  }

  async function fetchCryptoBtcAnalytics(force = false) {
    try {
      const res = await fetch(`/api/crypto_btc?tf=${encodeURIComponent(state.activeTF)}&mode=${encodeURIComponent(state.signalMode)}&force=${force ? 1 : 0}`);
      if (!res.ok) return;
      const data = await res.json();
      renderCryptoBtcStudio(data);
    } catch (_) {}
    fetchBtcLiveAi(force);
  }

  function toggleBtcProFullscreen(forceVal) {
    state.btcProFull = typeof forceVal === "boolean" ? forceVal : !state.btcProFull;
    const pane = document.getElementById("tab-btcpro");
    if (pane) pane.classList.toggle("math31-fullscreen", state.btcProFull);
    document.body.classList.toggle("btcpro-fs-active", state.btcProFull);
    const btnExp = document.getElementById("btn-btcpro-expand");
    if (btnExp) btnExp.textContent = state.btcProFull ? "🗗 Normal Size" : "⛶ Full Screen";
  }

  function toggleAllAiFullscreen(forceVal) {
    state.allAiFull = typeof forceVal === "boolean" ? forceVal : !state.allAiFull;
    const pane = document.getElementById("tab-allai");
    if (pane) pane.classList.toggle("math31-fullscreen", state.allAiFull);
    document.body.classList.toggle("allai-fs-active", state.allAiFull);
    const btnExp = document.getElementById("btn-allai-big-expand");
    if (btnExp) btnExp.textContent = state.allAiFull ? "🗗 Normal Size" : "⛶ Full Screen";
  }

  function openAllAiBigStudio() {
    const tabBtn = document.querySelector('.tab-btn[data-tab="allai"]');
    if (tabBtn) tabBtn.click();
    toggleAllAiFullscreen(true);
    if (state.market) renderAllAiBigStudio(state.market);
    fetchAiCouncil(false);
  }

  function renderAllAiBigStudio(payload) {
    if (!payload || !payload.analysis || !payload.analysis.allAiMaster) return;
    const a = payload.analysis;
    const q = payload.quote || {};
    const aa = a.allAiMaster;
    const aid = a.aiDual || {};
    const kl = a.keyLevels || {};
    const ict = a.ict || {};
    const of = a.orderFlow || {};
    const qm = a.quantMath || {};
    const mac = payload.macro || {};
    const newsSum = payload.newsSummary || {};
    const setT = (id, txt, cls = null) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = txt;
      if (cls) el.className = cls;
    };

    const dec = 2;
    const sym = payload.symbol || "XAUUSD";
    setT("aa-big-price", `${sym} [${payload.activeTF || "M15"}] • $${Number(q.bid || 0).toFixed(dec)}`);
    setT("aa-big-verdict", aa.verdictKm || "---", aa.preMoveDir === "BUY" ? "text-green" : "text-red");
    setT("aa-big-votes", `🟢 BUY ${aa.buyEngines}/${aa.totalEngines}  vs  🔴 SELL ${aa.sellEngines}/${aa.totalEngines} (Conf ${aa.confidencePct}%)`);
    setT("aa-big-trap-risk", aa.trapRiskKm || aa.trapRisk || "---", aa.trapRisk === "HIGH" ? "text-red" : aa.trapRisk === "MEDIUM" ? "text-amber" : "text-green");
    const dxyObj = mac.DXY || {};
    setT("aa-big-dxy", `DXY ${dxyObj.price ?? "---"} (${Number(dxyObj.chgPct ?? 0) >= 0 ? "+" : ""}${Number(dxyObj.chgPct ?? 0).toFixed(2)}%) • ${aid.dxyChgPct >= 0.03 ? "🔴 មាសទំនោរចុះ" : (aid.dxyChgPct <= -0.03 ? "🟢 មាសទំនោរឡើង" : "⚖️ តាមដាន DXY")}`);

    const pm = aa.preMovePlan || {};
    setT(
      "aa-big-plan",
      `${pm.side || "BUY"} | Entry ${Number(pm.entry || q.bid || 0).toFixed(dec)} | SL ${Number(pm.sl || 0).toFixed(dec)} | TP1 ${Number(pm.tp1 || 0).toFixed(dec)} | TP2 ${Number(pm.tp2 || 0).toFixed(dec)} | TP3 ${Number(pm.tp3 || 0).toFixed(dec)}`,
      pm.side === "BUY" ? "text-green" : "text-red"
    );

    const upPct = Number(aa.upProbPct ?? 50);
    const dnPct = Number(aa.downProbPct ?? 50);
    setT("aa-big-up-lbl", `🟢 ឡើង UP ${upPct.toFixed(1)}%`);
    setT("aa-big-dn-lbl", `🔴 ចុះ DOWN ${dnPct.toFixed(1)}%`);
    const barEl = document.getElementById("aa-big-bar-up");
    if (barEl) barEl.style.width = `${Math.max(10, Math.min(90, upPct))}%`;
    setT("aa-big-conf-pill", `CONFIDENCE ${aa.confidencePct ?? 50}%`, `badge ${aa.preMoveDir === "BUY" ? "badge-green" : "badge-red"}`);
    setT("aa-big-levels-pill", `PDH ${Number(kl.pdh || 0).toFixed(dec)} | PDL ${Number(kl.pdl || 0).toFixed(dec)} | BSL ${Number(ict.bsl || 0).toFixed(dec)} | SSL ${Number(ict.ssl || 0).toFixed(dec)}`);
    setT("aa-big-trick-count", `${aa.trickCount ?? 0} ACTIVE TRAPS`, `badge ${aa.trapRisk === "HIGH" ? "badge-red" : aa.trapRisk === "MEDIUM" ? "badge-amber" : "badge-green"}`);

    const engGrid = document.getElementById("aa-big-engines-grid");
    if (engGrid && Array.isArray(aa.engines)) {
      engGrid.innerHTML = aa.engines
        .map((eg) => {
          const dCls = eg.dir === "BUY" ? "buy" : eg.dir === "SELL" ? "sell" : "";
          const badgeCls = eg.dir === "BUY" ? "badge-green" : eg.dir === "SELL" ? "badge-red" : "badge-amber";
          const u = Number(eg.upPct ?? 50);
          return `<div class="allai-engine-card ${dCls}">
            <div class="allai-eng-top">
              <span>${escapeHtml(eg.name)}</span>
              <span class="badge ${badgeCls}">${escapeHtml(eg.dir)} ${u.toFixed(0)}%</span>
            </div>
            <div class="allai-eng-sub">${escapeHtml(eg.nameKm || "")} (${eg.weightPct || 0}% w)</div>
            <div class="allai-eng-bar"><div class="allai-eng-bar-fill" style="width:${Math.max(8, Math.min(92, u))}%"></div></div>
            <div class="allai-eng-sub font-mono">🟢 ${u.toFixed(1)}% ↑  |  🔴 ${Number(eg.downPct ?? 50).toFixed(1)}% ↓</div>
          </div>`;
        })
        .join("");
    }

    const dualMat = document.getElementById("aa-big-dual-matrix");
    if (dualMat) {
      const uP = aid.upPlan || {};
      const dP = aid.downPlan || {};
      dualMat.innerHTML = `
        <div class="ai-scen ai-scen-buy">
          <div class="ai-scen-hdr">&#x1F7E2; គម្រោងឡើង (BUY) <strong>${Number(uP.probPct ?? aid.upProbPct ?? 50).toFixed(1)}%</strong></div>
          <div class="ai-kv"><span>Entry:</span><strong>${Number(uP.entry || 0).toFixed(dec)}</strong></div>
          <div class="ai-kv"><span>SL:</span><strong class="text-red">${Number(uP.sl || 0).toFixed(dec)}</strong></div>
          <div class="ai-kv"><span>TP1:</span><strong class="text-green">${Number(uP.tp1 || 0).toFixed(dec)}</strong></div>
          <div class="ai-kv"><span>TP2:</span><strong class="text-green">${Number(uP.tp2 || 0).toFixed(dec)}</strong></div>
          <div class="ai-kv"><span>TP3:</span><strong class="text-cyan">${Number(uP.tp3 || 0).toFixed(dec)}</strong></div>
        </div>
        <div class="ai-scen ai-scen-sell">
          <div class="ai-scen-hdr">&#x1F534; គម្រោងចុះ (SELL) <strong>${Number(dP.probPct ?? aid.downProbPct ?? 50).toFixed(1)}%</strong></div>
          <div class="ai-kv"><span>Entry:</span><strong>${Number(dP.entry || 0).toFixed(dec)}</strong></div>
          <div class="ai-kv"><span>SL:</span><strong class="text-red">${Number(dP.sl || 0).toFixed(dec)}</strong></div>
          <div class="ai-kv"><span>TP1:</span><strong class="text-green">${Number(dP.tp1 || 0).toFixed(dec)}</strong></div>
          <div class="ai-kv"><span>TP2:</span><strong class="text-green">${Number(dP.tp2 || 0).toFixed(dec)}</strong></div>
          <div class="ai-kv"><span>TP3:</span><strong class="text-cyan">${Number(dP.tp3 || 0).toFixed(dec)}</strong></div>
        </div>`;
    }

    const trkGrid = document.getElementById("aa-big-tricks-grid");
    if (trkGrid && Array.isArray(aa.tricks)) {
      trkGrid.innerHTML = aa.tricks
        .map((tr) => {
          const sevCls = tr.severity === "HIGH" ? "high" : tr.severity === "MED" ? "med" : "low";
          const bCls = tr.severity === "HIGH" ? "badge-red" : tr.severity === "MED" ? "badge-amber" : "badge-green";
          return `<div class="allai-big-trick-card ${sevCls}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong style="font-size:12px;color:#f8fafc;">${escapeHtml(tr.titleKm || "")}</strong>
              <span class="badge ${bCls}">${escapeHtml(tr.severity || "INFO")} • ${escapeHtml(tr.bias || "")}</span>
            </div>
            <div style="font-size:11.5px;color:#cbd5e1;">${escapeHtml(tr.detailKm || "")}</div>
            <div style="font-size:11.5px;color:#6ee7b7;font-weight:700;">🛡️ វិធីទប់ទល់៖ ${escapeHtml(tr.counterKm || "")}</div>
          </div>`;
        })
        .join("");
    }

    const pbEl = document.getElementById("aa-big-playbook");
    if (pbEl) {
      const ids = new Set((aa.tricks || []).map((t) => t.id));
      const rules = [
        {
          on: ids.has("SWEEP_BULL_TRAP") || ids.has("SWEEP_BEAR_TRAP"),
          title: "1️⃣ Liquidity Sweep (PDH/PDL/Asia)",
          desc: `Sweep: ${ict.sweep || "NONE"} | Key: ${kl.keySweep || "NONE"}`,
        },
        {
          on: ids.has("CVD_STEALTH_SELL") || ids.has("CVD_STEALTH_BUY"),
          title: "2️⃣ CVD Stealth Divergence",
          desc: `Buy ${Number(of.buyPct ?? 50).toFixed(0)}% | Div: ${of.cvdDiv || "NONE"} | Abs: ${of.absorption || "NONE"}`,
        },
        {
          on: ids.has("DXY_LAG_TRAP") || ids.has("DXY_BULL_LAG"),
          title: "3️⃣ DXY Snap Catch-Up Lag",
          desc: `DXY: ${Number(dxyObj.chgPct ?? 0) >= 0 ? "+" : ""}${Number(dxyObj.chgPct ?? 0).toFixed(2)}% (DXY↑ → មាស↓)`,
        },
        {
          on: ids.has("PRE_NEWS_WHIPSAW"),
          title: "4️⃣ Pre-News Dual Whipsaw",
          desc: newsSum.highImpactSoon ? `⚠️ ព័ត៌មានធំជិតដល់: ${(newsSum.nextUsdEvent || {}).titleKm || "USD High Impact"}` : "គ្មានព័ត៌មានធំកៀក (<60ន)",
        },
        {
          on: ids.has("ROUND_MAGNET"),
          title: "5️⃣ $25/$50 Magnet & Z-Score",
          desc: `OU Z=${Number(qm.ouZ ?? 0) >= 0 ? "+" : ""}${Number(qm.ouZ ?? 0).toFixed(2)}σ | RSI Overextension Watch`,
        },
        {
          on: aa.trapRisk === "HIGH",
          title: "6️⃣ វិធានការការពារ SL ស្វ័យប្រវត្តិ",
          desc: "កុំដាក់ SL លើលេខគត់/Wick និងរង់ចាំទៀន M5 បិទបញ្ជាក់មុនចូលលេង",
        },
      ];
      pbEl.innerHTML = rules
        .map((r) => `<div class="allai-pb-item ${r.on ? "active" : ""}">
          <div style="font-weight:800;color:${r.on ? "#fda4af" : "#e2e8f0"};">${r.on ? "🚨 " : "⚪ "}${escapeHtml(r.title)}</div>
          <div class="muted-small" style="margin-top:2px;">${escapeHtml(r.desc)}</div>
        </div>`)
        .join("");
    }
  }

  document.getElementById("btn-focus-ai")?.addEventListener("click", openAllAiBigStudio);
  document.getElementById("btn-allai-big-open")?.addEventListener("click", openAllAiBigStudio);
  document.getElementById("btn-allai-big-expand")?.addEventListener("click", () => toggleAllAiFullscreen());
  document.getElementById("btn-allai-big-close")?.addEventListener("click", () => toggleAllAiFullscreen(false));
  document.getElementById("btn-allai-big-refresh")?.addEventListener("click", async () => {
    await fetchMarket();
    if (state.market) renderAllAiBigStudio(state.market);
    await fetchAiCouncil(true);
    addLog("Refreshed ChatGPT + ALL-AI Super Council & Gold Tricks", "ok");
  });

  function renderAiKeyStatusBadges(ks) {
    if (!ks || !Array.isArray(ks.providers)) return;
    const sumEl = document.getElementById("ai-keys-status-txt");
    if (sumEl) {
      sumEl.textContent = `${ks.configuredCount || 0}/${ks.totalProviders || 5} Live LLM Keys Active`;
    }
    ks.providers.forEach((p) => {
      const st = document.getElementById(`st-key-${p.id}`);
      if (st) {
        st.textContent = p.configured ? `🟢 ${p.maskedKey || "SET"}` : "⚪ Not Set";
        st.style.color = p.configured ? "#6ee7b7" : "#94a3b8";
      }
      const modInp = document.getElementById(`inp-mod-${p.id}`);
      if (modInp && p.model && !modInp.value) modInp.value = p.model;
    });
  }

  function renderAiCouncil(data) {
    if (!data || !data.grandVerdict) return;
    state.aiCouncil = data;
    if (data.publicKeyStatus) renderAiKeyStatusBadges(data.publicKeyStatus);
    const gv = data.grandVerdict;
    const badge = document.getElementById("aa-council-badge");
    if (badge) {
      badge.textContent = `${gv.liveAiCount || 0} LIVE + ${gv.builtInCount || 6} AI • ${gv.direction || "WAIT"} (${gv.confidencePct || 50}%)`;
      badge.className = `badge ${gv.direction === "BUY" ? "badge-green" : gv.direction === "SELL" ? "badge-red" : "badge-amber"}`;
    }
    const grandEl = document.getElementById("aa-council-grand");
    if (grandEl) {
      grandEl.innerHTML =
        `<div style="font-weight:800;color:${gv.direction === "BUY" ? "#6ee7b7" : "#fda4af"};">${escapeHtml(gv.verdictKm || "---")}</div>` +
        `<div class="font-mono" style="margin-top:3px;color:#fde047;font-weight:700;">🎯 Entry ${Number(gv.entry || 0).toFixed(2)} | 🛑 SL ${Number(gv.sl || 0).toFixed(2)} | ✅ TP1 ${Number(gv.tp1 || 0).toFixed(2)} | TP2 ${Number(gv.tp2 || 0).toFixed(2)} | TP3 ${Number(gv.tp3 || 0).toFixed(2)}</div>` +
        (gv.trickWarningKm ? `<div style="margin-top:3px;color:#fda4af;">🪤 ${escapeHtml(gv.trickWarningKm)}</div>` : "") +
        `<div style="margin-top:5px;color:#e2e8f0;">${escapeHtml(gv.answerKm || "")}</div>`;
    }
    const cardsEl = document.getElementById("aa-council-cards");
    if (cardsEl && Array.isArray(data.providers)) {
      cardsEl.innerHTML = data.providers
        .map((p) => {
          const isLive = Boolean(p.live);
          const cls = isLive ? (p.direction === "BUY" ? "live-buy" : p.direction === "SELL" ? "live-sell" : "") : "";
          const stBadge = isLive
            ? `<span class="badge ${p.direction === "BUY" ? "badge-green" : p.direction === "SELL" ? "badge-red" : "badge-amber"}">🟢 ${escapeHtml(p.direction)} ${Number(p.upProb ?? 50).toFixed(0)}%</span>`
            : `<span class="badge badge-amber">${p.status === "ERROR" ? "⚠️ ERR" : "⚙️ KEY"}</span>`;
          const lvLine = isLive && p.entry > 0
            ? `<div class="font-mono text-gold" style="font-size:10px;">E:${Number(p.entry).toFixed(2)} SL:${Number(p.sl).toFixed(2)} TP1:${Number(p.tp1).toFixed(2)}</div>`
            : "";
          return `<div class="aa-llm-card ${cls}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
              <strong style="color:#f8fafc;">${escapeHtml(p.name)}</strong>
              ${stBadge}
            </div>
            <div class="muted-small">${escapeHtml(p.model || "")}${p.latencyMs ? ` • ${p.latencyMs}ms` : ""}</div>
            ${lvLine}
            <div style="color:#cbd5e1;line-height:1.35;">${escapeHtml(p.reasonKm || "")}</div>
          </div>`;
        })
        .join("");
    }
  }

  async function fetchAiCouncil(force = false, customQ = "", sendTg = false) {
    const sym = state.activeSymbol || "XAUUSD";
    const tf = state.activeTF || "M15";
    const mode = state.signalMode || "ICT_SMC";
    const badge = document.getElementById("aa-council-badge");
    if (badge && (force || customQ)) badge.textContent = "ASKING ALL AI...";
    try {
      let res;
      if (customQ || sendTg) {
        res = await fetch("/api/ai/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ symbol: sym, tf, mode, question: customQ, force: true, sendToTelegram: sendTg }),
        });
      } else {
        res = await fetch(`/api/ai/council?symbol=${encodeURIComponent(sym)}&tf=${encodeURIComponent(tf)}&mode=${encodeURIComponent(mode)}&force=${force ? 1 : 0}`, { cache: "no-store" });
      }
      if (!res.ok) return null;
      const d = await res.json();
      if (d && d.ok) renderAiCouncil(d);
      return d;
    } catch (_) {
      return null;
    }
  }

  document.getElementById("btn-ai-keys-toggle")?.addEventListener("click", async () => {
    const drw = document.getElementById("ai-keys-drawer");
    if (drw) drw.classList.toggle("hidden");
    try {
      const r = await fetch("/api/ai/status", { cache: "no-store" });
      if (r.ok) renderAiKeyStatusBadges(await r.json());
    } catch (_) {}
  });
  document.getElementById("btn-ai-keys-save")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-ai-keys-save");
    if (btn) btn.disabled = true;
    const payload = {
      openaiKey: document.getElementById("inp-key-openai")?.value || "",
      openaiModel: document.getElementById("inp-mod-openai")?.value || "gpt-4o-mini",
      geminiKey: document.getElementById("inp-key-gemini")?.value || "",
      geminiModel: document.getElementById("inp-mod-gemini")?.value || "gemini-2.5-flash",
      deepseekKey: document.getElementById("inp-key-deepseek")?.value || "",
      deepseekModel: document.getElementById("inp-mod-deepseek")?.value || "deepseek-chat",
      anthropicKey: document.getElementById("inp-key-anthropic")?.value || "",
      anthropicModel: document.getElementById("inp-mod-anthropic")?.value || "claude-3-5-sonnet-latest",
      xaiKey: document.getElementById("inp-key-xai")?.value || "",
      xaiModel: document.getElementById("inp-mod-xai")?.value || "grok-3-mini",
    };
    try {
      const res = await fetch("/api/ai/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        renderAiKeyStatusBadges(await res.json());
        ["openai", "gemini", "deepseek", "anthropic", "xai"].forEach((id) => {
          const el = document.getElementById(`inp-key-${id}`);
          if (el) el.value = "";
        });
        document.getElementById("ai-keys-drawer")?.classList.add("hidden");
        addLog("Saved ChatGPT & Multi-AI API Keys! Running Council...", "ok");
        await fetchAiCouncil(true, document.getElementById("ai-ask-input")?.value || "");
      }
    } catch (_) {}
    if (btn) btn.disabled = false;
  });
  document.getElementById("btn-ai-ask-run")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-ai-ask-run");
    const q = (document.getElementById("ai-ask-input")?.value || "").trim();
    if (btn) btn.disabled = true;
    await fetchAiCouncil(true, q, false);
    if (btn) btn.disabled = false;
  });
  document.getElementById("ai-ask-input")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      document.getElementById("btn-ai-ask-run")?.click();
    }
  });
  document.getElementById("btn-ai-council-tg")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-ai-council-tg");
    const q = (document.getElementById("ai-ask-input")?.value || "").trim();
    if (btn) btn.disabled = true;
    const d = await fetchAiCouncil(true, q, true);
    addLog(d && d.tgSent ? "Sent ChatGPT + All-AI Council to Telegram!" : (d?.tgDetail || "Telegram send failed"), d && d.tgSent ? "ok" : "err");
    if (btn) btn.disabled = false;
  });
  document.querySelector('.tab-btn[data-tab="allai"]')?.addEventListener("click", () => {
    if (!state.aiCouncil) fetchAiCouncil(false);
  });

  function toggleLiqMapFullscreen(forceVal) {
    state.liqMapFull = typeof forceVal === "boolean" ? forceVal : !state.liqMapFull;
    const pane = document.getElementById("tab-liqmap");
    if (pane) pane.classList.toggle("math31-fullscreen", state.liqMapFull);
    document.body.classList.toggle("liqmap-fs-active", state.liqMapFull);
    const btnExp = document.getElementById("btn-liq-expand");
    if (btnExp) btnExp.textContent = state.liqMapFull ? "🗗 Normal Size" : "⛶ Full Screen";
    if (state.liqMap) setTimeout(() => drawLiqHeatmapCanvas(state.liqMap), 30);
  }

  function _liqHeatColor(norm, pal) {
    const t = Math.max(0, Math.min(1, norm));
    if (pal === "bookmap") {
      // Bookmap Thermal: Deep Navy -> Electric Cyan -> Amber -> Orange -> Hot White-Yellow
      if (t < 0.25) {
        const k = t / 0.25;
        return `rgba(${Math.round(6 + k * 8)}, ${Math.round(18 + k * 56)}, ${Math.round(46 + k * 90)}, 0.90)`;
      }
      if (t < 0.52) {
        const k = (t - 0.25) / 0.27;
        return `rgba(${Math.round(14 + k * 140)}, ${Math.round(74 + k * 110)}, ${Math.round(136 + k * 50)}, 0.94)`;
      }
      if (t < 0.78) {
        const k = (t - 0.52) / 0.26;
        return `rgba(${Math.round(154 + k * 96)}, ${Math.round(184 - k * 34)}, ${Math.round(186 - k * 150)}, 0.97)`;
      }
      const k = (t - 0.78) / 0.22;
      return `rgba(255, ${Math.round(150 + k * 100)}, ${Math.round(36 + k * 175)}, 1)`;
    }
    if (pal === "inferno") {
      // Inferno Fire: Obsidian -> Dark Crimson -> Fiery Orange -> Blazing Gold -> White
      if (t < 0.25) {
        const k = t / 0.25;
        return `rgba(${Math.round(16 + k * 75)}, ${Math.round(5 + k * 12)}, ${Math.round(18 + k * 35)}, 0.90)`;
      }
      if (t < 0.55) {
        const k = (t - 0.25) / 0.30;
        return `rgba(${Math.round(91 + k * 135)}, ${Math.round(17 + k * 42)}, ${Math.round(53 - k * 25)}, 0.94)`;
      }
      if (t < 0.82) {
        const k = (t - 0.55) / 0.27;
        return `rgba(${Math.round(226 + k * 28)}, ${Math.round(59 + k * 120)}, ${Math.round(28 + k * 18)}, 0.97)`;
      }
      const k = (t - 0.82) / 0.18;
      return `rgba(255, ${Math.round(179 + k * 72)}, ${Math.round(46 + k * 170)}, 1)`;
    }
    if (pal === "plasma") {
      // Deep Indigo -> Purple -> Magenta -> Orange -> Bright Gold
      if (t < 0.25) return `rgba(${Math.round(14 + t * 220)}, ${Math.round(6 + t * 40)}, ${Math.round(45 + t * 280)}, ${0.75 + t * 0.25})`;
      if (t < 0.55) {
        const k = (t - 0.25) / 0.3;
        return `rgba(${Math.round(69 + k * 145)}, ${Math.round(16 + k * 25)}, ${Math.round(115 - k * 15)}, 0.92)`;
      }
      if (t < 0.8) {
        const k = (t - 0.55) / 0.25;
        return `rgba(${Math.round(214 + k * 36)}, ${Math.round(41 + k * 100)}, ${Math.round(100 - k * 80)}, 0.95)`;
      }
      const k = (t - 0.8) / 0.2;
      return `rgba(253, ${Math.round(141 + k * 90)}, ${Math.round(20 + k * 65)}, 0.98)`;
    }
    // CoinAnk Viridis: Deep Purple -> Blue -> Teal -> Green -> Luminous Yellow
    if (t < 0.2) {
      const k = t / 0.2;
      return `rgba(${Math.round(20 + k * 22)}, ${Math.round(8 + k * 28)}, ${Math.round(52 + k * 64)}, 0.88)`;
    }
    if (t < 0.45) {
      const k = (t - 0.2) / 0.25;
      return `rgba(${Math.round(42 - k * 10)}, ${Math.round(36 + k * 76)}, ${Math.round(116 + k * 32)}, 0.92)`;
    }
    if (t < 0.7) {
      const k = (t - 0.45) / 0.25;
      return `rgba(${Math.round(32 - k * 10)}, ${Math.round(112 + k * 84)}, ${Math.round(148 - k * 38)}, 0.95)`;
    }
    if (t < 0.88) {
      const k = (t - 0.7) / 0.18;
      return `rgba(${Math.round(22 + k * 150)}, ${Math.round(196 + k * 32)}, ${Math.round(110 - k * 65)}, 0.97)`;
    }
    const k = (t - 0.88) / 0.12;
    return `rgba(${Math.round(172 + k * 82)}, ${Math.round(228 + k * 16)}, ${Math.round(45 + k * 30)}, 1)`;
  }

  function buildFallbackLiqFromMarket(m) {
    if (!m || !m.candles || m.candles.length < 10 || !m.analysis) return null;
    const cs = m.candles.slice(-60);
    const hm = m.analysis.liquidityHeatmap || {};
    const lvls = hm.levels || [];
    const bid = Number(m.quote?.bid || cs[cs.length - 1].close || 0);
    const lo = Math.min(...cs.map((c) => Number(c.low)));
    const hi = Math.max(...cs.map((c) => Number(c.high)));
    const pMin = lo - Math.max(1, (hi - lo) * 0.14);
    const pMax = hi + Math.max(1, (hi - lo) * 0.14);
    const nBins = 28;
    const step = (pMax - pMin) / nBins;
    const rows = [];
    for (let bi = 0; bi < nBins; bi++) {
      const rLo = pMin + bi * step, rHi = rLo + step, rMid = (rLo + rHi) * 0.5;
      const match = lvls.find((lv) => rMid >= lv.priceLow && rMid <= lv.priceHigh);
      const baseInten = match ? Number(match.intensity || 0.2) : 0.12;
      const barHeats = cs.map((c, j) => {
        if (j > 0 && Number(c.low) <= rMid && Number(c.high) >= rMid) return Math.round(baseInten * 3);
        return Math.min(9, Math.round(baseInten * 9));
      });
      rows.push({
        low: rLo, high: rHi, mid: rMid,
        side: rMid >= bid ? "SHORT_LIQ" : "LONG_LIQ",
        intensity: baseInten,
        heatPct: Math.round(baseInten * 100),
        estLiqUsdM: Number((baseInten * 24).toFixed(1)),
        label: match ? match.label : (rMid >= bid ? "SHORT LIQ" : "LONG LIQ"),
        barHeats,
      });
    }
    return {
      ok: true, symbol: m.symbol || "XAUUSD", tf: m.activeTF || "M15", price: bid,
      updatedPP: "LIVE", venue: "Liquidity Proxy", fundingPct: 0,
      priceMin: pMin, priceMax: pMax, binsCount: nBins, barsCount: cs.length,
      candles: cs.map((c) => ({ t: (c.timePP || "").slice(-5), o: Number(c.open), h: Number(c.high), l: Number(c.low), c: Number(c.close) })),
      rows,
      topShortLiq: hm.askWall ? [{ price: hm.askWall.mid, heatPct: Math.round(hm.askWall.intensity * 100), estLiqUsdM: 22.0, distUSD: hm.askWall.mid - bid, label: hm.askWall.label }] : [],
      topLongLiq: hm.bidWall ? [{ price: hm.bidWall.mid, heatPct: Math.round(hm.bidWall.intensity * 100), estLiqUsdM: 22.0, distUSD: hm.bidWall.mid - bid, label: hm.bidWall.label }] : [],
      totalShortLiqM: 50, totalLongLiqM: 50,
      magnetVerdictKm: hm.heatmapSummaryKm || hm.summary || "Live Liquidation Heatmap",
    };
  }

  function calcHeatmapBuySellStats(d) {
    const of = state.market?.analysis?.orderFlow || {};
    const ofBuy = Number(of.buyPressurePct);
    const longM = Math.max(0.1, Number(d?.totalLongLiqM || 0));
    const shortM = Math.max(0.1, Number(d?.totalShortLiqM || 0));
    const liqBuyPct = (longM / (longM + shortM)) * 100;
    const rawBuy = Number.isFinite(ofBuy) && ofBuy > 0 ? (ofBuy * 0.62 + liqBuyPct * 0.38) : liqBuyPct;
    const buyPct = Math.max(5, Math.min(95, Math.round(rawBuy)));
    const sellPct = 100 - buyPct;
    const verdictKm = buyPct >= 56
      ? "🟢 អ្នកទិញច្រើនជាង (BUYERS DOMINATE)"
      : (sellPct >= 56 ? "🔴 អ្នកលក់ច្រើនជាង (SELLERS DOMINATE)" : "⚖️ ស្មើគ្នា (BALANCED)");
    return { buyPct, sellPct, buyUsdM: longM, sellUsdM: shortM, verdictKm };
  }

  function computeHeatmapAiAnalysis(d) {
    const bs = calcHeatmapBuySellStats(d);
    const price = Number(d?.price || 0);
    const s0 = (d?.topShortLiq || [])[0];
    const l0 = (d?.topLongLiq || [])[0];
    const sPx = Number(s0?.price || 0);
    const lPx = Number(l0?.price || 0);
    const sM = Number(s0?.estLiqUsdM || bs.sellUsdM || 0);
    const lM = Number(l0?.estLiqUsdM || bs.buyUsdM || 0);
    const sDist = sPx > 0 && price > 0 ? Math.abs(sPx - price) : 9999;
    const lDist = lPx > 0 && price > 0 ? Math.abs(price - lPx) : 9999;

    // 1) Orderbook Buy/Sell Liquidity Balance
    let aiScore = (bs.buyPct - 50) * 0.7;

    // 2) Live Candle Momentum Flow (last 8 bars)
    const bars = Array.isArray(d?.candles) ? d.candles.slice(-8) : [];
    let bullBars = 0, bearBars = 0, netBody = 0, avgRng = 0;
    for (const b of bars) {
      const o = Number(b?.o || 0), c = Number(b?.c || 0), h = Number(b?.h || 0), l = Number(b?.l || 0);
      if (c >= o) bullBars++; else bearBars++;
      netBody += (c - o);
      avgRng += Math.max(0.01, h - l);
    }
    if (bars.length > 0) {
      const barRatio = (bullBars - bearBars) / bars.length;
      const momRatio = avgRng > 0 ? Math.max(-1, Math.min(1, netBody / avgRng)) : 0;
      aiScore += barRatio * 14 + momRatio * 12;
    }

    // 3) Live Tick & Tape/Delta Flow
    const tick = computeTickHeatmapSetup(d);
    const tickPct = Number(tick?.pct ?? 50);
    if ((tick?.totalTicks || 0) >= 3) aiScore += (tickPct - 50) * 0.45;

    const tape = (state.liveTape || []).slice(0, 30);
    let tapeBuy = 0, tapeSell = 0;
    for (const t of tape) {
      const sz = Number(t?.size || 1);
      if (t?.side === "BUY") tapeBuy += sz; else tapeSell += sz;
    }
    const tapeTot = tapeBuy + tapeSell;
    const tapePct = tapeTot > 0 ? Math.round((tapeBuy / tapeTot) * 100) : 50;
    if (tapeTot > 0) aiScore += (tapePct - 50) * 0.35;

    // 4) Order Flow Pressure
    const ofPct = Number(state.market?.analysis?.orderFlow?.buyPressurePct);
    if (Number.isFinite(ofPct)) aiScore += (ofPct - 50) * 0.3;

    // 5) Macro DXY Inverse Flow (Gold XAUUSD: DXY↑ -> XAU↓, DXY↓ -> XAU↑)
    const dxyChg = Number(state.market?.macro?.DXY?.chgPct);
    const isGold = state.activeSymbol !== "ETHUSD" && state.activeSymbol !== "BTCUSD";
    if (isGold && Number.isFinite(dxyChg) && Math.abs(dxyChg) >= 0.03) {
      const dxyImpact = Math.min(14, Math.abs(dxyChg) * 22);
      aiScore += dxyChg > 0 ? -dxyImpact : dxyImpact;
    }

    // 6) Liquidity Magnet Weight (secondary to live flow)
    if (sPx > 0 && lPx > 0) {
      if (sM > lM * 1.12 || sDist < lDist * 0.85) aiScore += 10;
      else if (lM > sM * 1.12 || lDist < sDist * 0.85) aiScore -= 10;
    }

    const upPct = Math.max(10, Math.min(90, Math.round(50 + aiScore * 0.65)));
    const dnPct = 100 - upPct;
    const call = upPct >= 56 ? "BUY" : (dnPct >= 56 ? "SELL" : "WAIT");

    const step = price > 10000 ? Math.max(220, price * 0.004) : Math.max(4.0, price * 0.0018);
    const entry = price;
    const sl = call === "SELL"
      ? (sPx > entry ? sPx + step * 0.35 : entry + step * 1.2)
      : (lPx > 0 && lPx < entry ? lPx - step * 0.35 : entry - step * 1.2);
    const tp1 = call === "SELL"
      ? (lPx > 0 && lPx < entry ? lPx : entry - step * 1.5)
      : (sPx > entry ? sPx : entry + step * 1.5);
    const tp2 = call === "SELL" ? tp1 - step * 1.2 : tp1 + step * 1.2;

    const dxyTag = isGold && Number.isFinite(dxyChg) ? ` • DXY ${dxyChg >= 0 ? "+" : ""}${dxyChg.toFixed(2)}%` : "";
    const flowTag = `🕯️${bullBars}↑/${bearBars}↓ • ⚡Tick ${tickPct}% • Tape ${tapePct}%${dxyTag}`;

    const targetStr = call === "SELL"
      ? `$${tp1.toFixed(2)} (Long Liq $${lM.toFixed(1)}M)`
      : `$${tp1.toFixed(2)} (Short Liq $${sM.toFixed(1)}M)`;
    const trapKm = call === "BUY"
      ? `លំហូរឡើង (${flowTag}) — ប្រយ័ត្នកៀរក្រោម $${(lPx || entry - step).toFixed(2)} មុនឡើងកៀរ Short $${(sPx || tp1).toFixed(2)}`
      : (call === "SELL"
        ? `លំហូរចុះ (${flowTag}) — ប្រយ័ត្នកៀរលើ $${(sPx || entry + step).toFixed(2)} មុនទម្លាក់កៀរ Long $${(lPx || tp1).toFixed(2)}`
        : `លំហូរស្មើ (${flowTag}) — រវាង Short $${(sPx || entry + step).toFixed(2)} និង Long $${(lPx || entry - step).toFixed(2)}`);
    const summaryKm = call === "BUY"
      ? `🧠 HEATMAP AI (តាមលំហូរ): 🟢 BUY (${upPct}%) — មេដែកទាញឡើងទៅ ${targetStr}`
      : (call === "SELL"
        ? `🧠 HEATMAP AI (តាមលំហូរ): 🔴 SELL (${dnPct}%) — មេដែកទាញចុះទៅ ${targetStr}`
        : `🧠 HEATMAP AI (តាមលំហូរ): 🟡 WAIT (UP ${upPct}% / DN ${dnPct}%) — រង់ចាំ Breakout ច្បាស់`);
    return { call, upPct, dnPct, entry, sl, tp1, tp2, targetStr, trapKm, summaryKm, flowTag };
  }

  function computeTickHeatmapSetup(d) {
    const pts = state.tickHistory || [];
    let buyT = 0, sellT = 0;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].b > pts[i - 1].b) buyT++;
      else if (pts[i].b < pts[i - 1].b) sellT++;
    }
    const tot = Math.max(1, buyT + sellT);
    const pct = Math.round((buyT / tot) * 100);
    const call = pct >= 58 ? "BUY" : (pct <= 42 ? "SELL" : "WAIT");
    const price = Number(d?.price || pts[pts.length - 1]?.b || 0);
    const step = price > 10000 ? Math.max(120, price * 0.0022) : Math.max(2.2, price * 0.001);
    const entry = price;
    const sl = call === "SELL" ? entry + step : entry - step;
    const tp1 = call === "SELL" ? entry - step * 1.6 : entry + step * 1.6;
    const labelKm = `⚡ Tick ${call} (${call === "SELL" ? 100 - pct : pct}% • ↑${buyT}/↓${sellT}) | Entry $${entry.toFixed(2)} | SL $${sl.toFixed(2)} | TP1 $${tp1.toFixed(2)}`;
    return { call, buyTicks: buyT, sellTicks: sellT, totalTicks: pts.length, pct, entry, sl, tp1, labelKm };
  }

  function renderLiqInlineMini(d) {
    const miniCanvas = document.getElementById("liq-mini-canvas");
    if (!miniCanvas || !d || !Array.isArray(d.rows) || !Array.isArray(d.candles)) return;
    drawLiqHeatmapCanvas(d, null, miniCanvas, 205);
    const badge = document.getElementById("liq-mini-badge");
    if (badge) badge.textContent = `${d.symbol || "XAUUSD"} • ${d.tf || "M15"}`;
    const sumEl = document.getElementById("liq-mini-summary");
    if (sumEl) {
      const s0 = (d.topShortLiq || [])[0];
      const l0 = (d.topLongLiq || [])[0];
      const bs = calcHeatmapBuySellStats(d);
      sumEl.innerHTML =
        `<div style="font-weight:700;margin-bottom:2px;">` +
          `<span class="text-green">🟢 អ្នកទិញ ${bs.buyPct}%</span> • ` +
          `<span class="text-red">🔴 អ្នកលក់ ${bs.sellPct}%</span>` +
        `</div>` +
        `<div class="text-red">🔴 អ្នកលក់ (លើ): ${s0 ? `<strong>$${Number(s0.price).toFixed(2)}</strong> (~$${Number(s0.estLiqUsdM).toFixed(1)}M)` : "---"}</div>` +
        `<div class="text-green">🟢 អ្នកទិញ (ក្រោម): ${l0 ? `<strong>$${Number(l0.price).toFixed(2)}</strong> (~$${Number(l0.estLiqUsdM).toFixed(1)}M)` : "---"}</div>`;
    }
  }

  function drawLiqHeatmapCanvas(d, hoverPt = null, targetCanvas = null, fixedH = 460) {
    const canvas = targetCanvas || document.getElementById("liqmap-canvas");
    if (!canvas || !d || !Array.isArray(d.rows) || !Array.isArray(d.candles)) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const isDynamic = fixedH === null;
    const W = Math.max(240, Math.floor(rect.width - (fixedH !== null && fixedH < 300 ? 6 : (isDynamic ? 2 : 12))));
    const H = isDynamic ? Math.max(260, Math.floor(canvas.getBoundingClientRect().height || rect.height - 32)) : fixedH;
    const tw = Math.floor(W * dpr), th = Math.floor(H * dpr);
    if (canvas.width !== tw) canvas.width = tw;
    if (canvas.height !== th) canvas.height = th;
    if (!isDynamic) {
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isMini = H < 280;
    const pal = state.liqPalette || "viridis";
    const padL = isMini ? 16 : 32;
    const padR = isMini ? 62 : 114;
    const padT = isMini ? 10 : 16;
    const padB = isMini ? 16 : 24;
    const plotW = Math.max(80, W - padL - padR);
    const plotH = Math.max(60, H - padT - padB);
    const rawPMin = Number(d.priceMin);
    const rawPMax = Number(d.priceMax);
    const allCandles = d.candles || [];
    const totalBars = Math.max(1, allCandles.length);
    const visBars = isMini ? totalBars : Math.max(16, Math.min(totalBars, Number(state.liqViewBars || totalBars)));
    const maxPan = Math.max(0, totalBars - visBars);
    const pan = isMini ? 0 : Math.max(0, Math.min(maxPan, Number(state.liqPanOffset || 0)));
    const endIdx = totalBars - pan;
    const startIdx = Math.max(0, endIdx - visBars);
    const candles = allCandles.slice(startIdx, endIdx);
    const pZoom = isMini ? 1.0 : Math.max(0.55, Math.min(3.5, Number(state.liqPriceZoom || 1.0)));
    const rawSpan = Math.max(0.5, rawPMax - rawPMin);
    const visCenter = candles.length
      ? (Math.max(...candles.map((c) => Number(c.h))) + Math.min(...candles.map((c) => Number(c.l)))) * 0.5
      : (rawPMin + rawPMax) * 0.5;
    const rawCur = Number(d.price || visCenter);
    const lastClose = candles.length ? Number(candles[candles.length - 1].c || visCenter) : visCenter;
    const curPrice = (!Number.isFinite(rawCur) || rawCur <= 0 || rawCur > rawPMax * 1.25 || rawCur < rawPMin * 0.75)
      ? lastClose
      : rawCur;
    const pCenter = pZoom > 1.05 ? (curPrice * 0.55 + visCenter * 0.45) : (rawPMin + rawPMax) * 0.5;
    const halfSpan = (rawSpan * 0.5) / pZoom;
    const pMin = pZoom === 1.0 ? rawPMin : (pCenter - halfSpan);
    const pMax = pZoom === 1.0 ? rawPMax : (pCenter + halfSpan);
    if (!isMini) state.lastLiqView = { pMin, pMax };
    const pSpan = Math.max(0.5, pMax - pMin);
    const nBars = Math.max(1, candles.length);
    const cellW = plotW / nBars;

    const cacheKey = `${d.symbol}|${d.tf}|${pal}|${state.liqBalloons !== false ? 1 : 0}|${startIdx}:${endIdx}|${pZoom.toFixed(2)}|${tw}x${th}|${d.updatedPP || ""}`;
    if (!canvas._hmBaseCvs) canvas._hmBaseCvs = document.createElement("canvas");
    const baseCvs = canvas._hmBaseCvs;
    if (canvas._hmBaseKey === cacheKey && baseCvs.width === tw && baseCvs.height === th) {
      ctx.drawImage(baseCvs, 0, 0, W, H);
    } else {
      if (baseCvs.width !== tw) baseCvs.width = tw;
      if (baseCvs.height !== th) baseCvs.height = th;
      const bctx = baseCvs.getContext("2d");
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const yOf = (px) => padT + ((pMax - px) / pSpan) * plotH;
      const rows = d.rows;

      const bgMap = { plasma: "#04030c", bookmap: "#03060c", inferno: "#060306", viridis: "#04060e" };
      bctx.fillStyle = bgMap[pal] || "#04060e";
      bctx.fillRect(0, 0, W, H);

      const cbGrad = bctx.createLinearGradient(0, padT, 0, padT + plotH);
      for (let s = 0; s <= 10; s++) {
        cbGrad.addColorStop(s / 10, _liqHeatColor(1 - s / 10, pal));
      }
      bctx.fillStyle = cbGrad;
      bctx.fillRect(isMini ? 4 : 8, padT, isMini ? 6 : 9, plotH);
      if (!isMini) {
        bctx.fillStyle = "#64748b";
        bctx.font = "9px Consolas, monospace";
        bctx.fillText("HIGH", 3, padT + 8);
        bctx.fillText("LOW", 5, padT + plotH - 2);
      }

      bctx.save();
      bctx.beginPath();
      bctx.rect(padL, padT, plotW, plotH);
      bctx.clip();

      bctx.save();
      for (const r of rows) {
        const yTop = yOf(r.high);
        const yBot = yOf(r.low);
        if (yBot < padT || yTop > padT + plotH) continue;
        const ch = Math.max(2, yBot - yTop);
        const bh = r.barHeats || [];
        for (let i = 0; i < nBars; i++) {
          const hv = Number(bh[startIdx + i] || 0);
          if (hv <= 1.2) continue;
          const hPrev = i > 0 ? Number(bh[startIdx + i - 1] || hv) : hv;
          const smoothNorm = Math.min(1, Math.pow((hv * 0.74 + hPrev * 0.26) / 9.0, 1.15));
          bctx.fillStyle = _liqHeatColor(smoothNorm, pal);
          bctx.fillRect(padL + i * cellW - 0.5, yTop - 0.5, cellW + 1.2, ch + 1.0);
        }
      }
      bctx.restore();

      if (!isMini) {
        for (const r of rows) {
          const inten = Number(r.intensity || 0);
          if (inten < 0.45) continue;
          const yMid = Math.round(yOf(r.mid)) + 0.5;
          if (yMid < padT || yMid > padT + plotH) continue;
          const bh = r.barHeats || [];
          for (let i = 0; i < nBars; i++) {
            const hv = Number(bh[startIdx + i] || 0);
            if (hv < 5) continue;
            bctx.fillStyle = r.side === "SHORT_LIQ"
              ? `rgba(254, 240, 138, ${Math.min(0.65, hv / 14)})`
              : `rgba(103, 232, 249, ${Math.min(0.65, hv / 14)})`;
            bctx.fillRect(padL + i * cellW, yMid, cellW + 0.5, 1.2);
          }
        }
      }

      bctx.strokeStyle = "rgba(148, 163, 184, 0.065)";
      bctx.lineWidth = 1;
      for (let k = 0; k <= 6; k++) {
        const yy = Math.round(padT + (plotH * k) / 6) + 0.5;
        bctx.beginPath();
        bctx.moveTo(padL, yy);
        bctx.lineTo(padL + plotW, yy);
        bctx.stroke();
      }
      for (let i = 0; i < nBars; i += Math.max(6, Math.floor(nBars / 7))) {
        const vx = Math.round(padL + (i + 0.5) * cellW) + 0.5;
        bctx.beginPath();
        bctx.moveTo(vx, padT);
        bctx.lineTo(vx, padT + plotH);
        bctx.stroke();
      }

      const bodyW = Math.max(2, Math.min(10, cellW * 0.56));
      for (let i = 0; i < nBars; i++) {
        const c = candles[i];
        const cx = Math.round(padL + (i + 0.5) * cellW) + 0.5;
        const yo = yOf(c.o), yc = yOf(c.c), yh = yOf(c.h), yl = yOf(c.l);
        const bull = c.c >= c.o;
        bctx.strokeStyle = bull ? "#26a69a" : "#ef5350";
        bctx.lineWidth = 1.15;
        bctx.beginPath();
        bctx.moveTo(cx, yh);
        bctx.lineTo(cx, yl);
        bctx.stroke();
        const topB = Math.min(yo, yc);
        const bh = Math.max(1.5, Math.abs(yc - yo));
        bctx.fillStyle = bull ? "#26a69a" : "#ef5350";
        bctx.fillRect(cx - bodyW * 0.5, topB, bodyW, bh);
      }

      if (state.liqBalloons !== false) {
        for (let i = 0; i < nBars; i++) {
          const c = candles[i];
          const cx = padL + (i + 0.5) * cellW;
          const rng = Math.max(0.05, c.h - c.l);
          const body = c.c - c.o;
          const upW = (c.h - Math.max(c.o, c.c)) / rng;
          const dnW = (Math.min(c.o, c.c) - c.l) / rng;
          let peakH = 0;
          for (const r of rows) {
            if (c.l <= r.high && c.h >= r.low) {
              peakH = Math.max(peakH, Number((r.barHeats || [])[startIdx + i] || 0));
            }
          }
          if (peakH >= 4.5 || upW >= 0.45 || dnW >= 0.45 || (i > 0 && rng >= pSpan * 0.09)) {
            const isBuyB = dnW > upW + 0.12 ? true : (upW > dnW + 0.12 ? false : body >= 0);
            const cy = Math.max(padT + 8, Math.min(padT + plotH - 8, yOf(isBuyB ? (dnW >= 0.36 ? c.l : c.c) : (upW >= 0.36 ? c.h : c.c))));
            const maxR = isMini ? 6.5 : 11;
            const rSize = Math.max(isMini ? 3.0 : 4.2, Math.min(maxR, (isMini ? 2.2 : 3.2) + peakH * (isMini ? 0.45 : 0.8)));
            bctx.fillStyle = isBuyB ? "rgba(38, 166, 154, 0.36)" : "rgba(239, 83, 80, 0.36)";
            bctx.beginPath();
            bctx.arc(cx, cy, rSize, 0, Math.PI * 2);
            bctx.fill();
            bctx.strokeStyle = isBuyB ? "rgba(52, 211, 153, 0.92)" : "rgba(251, 113, 133, 0.92)";
            bctx.lineWidth = 1.1;
            bctx.stroke();
            if (!isMini && rSize >= 6.5) {
              bctx.fillStyle = isBuyB ? "#a7f3d0" : "#fecdd3";
              bctx.font = "bold 8px Consolas, monospace";
              bctx.textAlign = "center";
              bctx.textBaseline = "middle";
              bctx.fillText(isBuyB ? "B" : "S", cx, cy);
              bctx.textAlign = "left";
              bctx.textBaseline = "alphabetic";
            }
          }
        }
      }
      bctx.restore();

      bctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
      bctx.lineWidth = 1;
      bctx.beginPath();
      bctx.moveTo(padL + plotW + 0.5, padT);
      bctx.lineTo(padL + plotW + 0.5, padT + plotH);
      bctx.stroke();

      for (let k = 0; k <= 6; k++) {
        const yy = padT + (plotH * k) / 6;
        const pxLbl = pMax - (pSpan * k) / 6;
        bctx.fillStyle = "#64748b";
        bctx.font = isMini ? "9px Consolas, monospace" : "10px Consolas, monospace";
        bctx.fillText(pxLbl.toFixed(2), W - padR + (isMini ? 15 : 46), yy + 3);
      }
      for (let i = 0; i < nBars; i++) {
        if (i % Math.max(6, Math.floor(nBars / 7)) === 0) {
          const cx = padL + (i + 0.5) * cellW;
          bctx.fillStyle = "#64748b";
          bctx.font = "9.5px Consolas, monospace";
          let tLbl = String(candles[i].t || "");
          if (/^\d{5,}$/.test(tLbl)) {
            const ep = Number(candles[i].time || 0);
            tLbl = ep > 1e8 ? new Date((ep + 7 * 3600) * 1000).toISOString().slice(11, 16) : "";
          }
          bctx.fillText(tLbl, cx - 12, H - 7);
        }
      }

      const histX = padL + plotW + 2;
      const histMaxW = isMini ? 11 : 38;
      for (const r of rows) {
        const yTop = yOf(r.high);
        const yBot = yOf(r.low);
        if (yBot < padT || yTop > padT + plotH) continue;
        const inten = Number(r.intensity || 0);
        if (inten < 0.08) continue;
        const bw = Math.max(2, inten * histMaxW);
        const isSellSide = Number(r.mid) > curPrice;
        bctx.fillStyle = isSellSide ? "rgba(239, 68, 68, 0.82)" : "rgba(16, 185, 129, 0.82)";
        bctx.fillRect(histX, yTop + 0.5, bw, Math.max(1.5, yBot - yTop - 0.5));
      }
      if (!isMini) {
        bctx.fillStyle = "#fca5a5";
        bctx.font = "bold 8.5px Consolas, monospace";
        bctx.fillText("SELL", histX + 2, padT + 9);
        bctx.fillStyle = "#6ee7b7";
        bctx.fillText("BUY", histX + 2, padT + plotH - 3);
      }

      const markTarget = (clObj, color, prefix) => {
        if (!clObj) return;
        const yy = yOf(clObj.price);
        if (yy < padT + 8 || yy > H - padB - 8) return;
        bctx.setLineDash([2, 4]);
        bctx.strokeStyle = color;
        bctx.globalAlpha = 0.78;
        bctx.lineWidth = 1.1;
        bctx.beginPath();
        bctx.moveTo(padL, yy);
        bctx.lineTo(padL + plotW, yy);
        bctx.stroke();
        bctx.globalAlpha = 1;
        bctx.setLineDash([]);
        if (!isMini) {
          const lbl = `${prefix} ${Number(clObj.price).toFixed(2)} ($${Number(clObj.estLiqUsdM).toFixed(1)}M)`;
          const tw = bctx.measureText(lbl).width + 10;
          bctx.fillStyle = "rgba(7, 10, 20, 0.86)";
          bctx.fillRect(padL + plotW - tw - 6, yy - 14, tw, 14);
          bctx.fillStyle = color;
          bctx.font = "bold 9.5px Consolas, monospace";
          bctx.fillText(lbl, padL + plotW - tw - 1, yy - 3);
        }
      };
      markTarget((d.topShortLiq || [])[0], "#f87171", "🔴 អ្នកលក់ SELLERS");
      markTarget((d.topLongLiq || [])[0], "#34d399", "🟢 អ្នកទិញ BUYERS");

      canvas._hmBaseKey = cacheKey;
      ctx.drawImage(baseCvs, 0, 0, W, H);
    }

    // Real-Time Live Forming Candle + Bookmap/CoinAnk Live Price Line & Dot (0.2ms overlay)
    {
      const yOfLive = (px) => padT + ((pMax - px) / pSpan) * plotH;
      const lastC = candles[nBars - 1];
      if (lastC && pan === 0) {
        const cx = Math.round(padL + (nBars - 0.5) * cellW) + 0.5;
        const bodyW = Math.max(2, Math.min(10, cellW * 0.56));
        const yo = yOfLive(lastC.o), yc = yOfLive(curPrice), yh = yOfLive(Math.max(lastC.h, curPrice)), yl = yOfLive(Math.min(lastC.l, curPrice));
        const bull = curPrice >= lastC.o;
        ctx.strokeStyle = bull ? "#26a69a" : "#ef5350";
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(cx, yh);
        ctx.lineTo(cx, yl);
        ctx.stroke();
        ctx.fillStyle = bull ? "#26a69a" : "#ef5350";
        ctx.fillRect(cx - bodyW * 0.5, Math.min(yo, yc), bodyW, Math.max(1.5, Math.abs(yc - yo)));
      }
      const yCur = Math.max(padT + 8, Math.min(padT + plotH - 8, yOfLive(curPrice)));
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.9)";
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(padL, yCur);
      ctx.lineTo(padL + plotW, yCur);
      ctx.stroke();
      ctx.setLineDash([]);
      if (pan === 0) {
        const liveX = padL + (nBars - 0.5) * cellW;
        if (state.liqBalloons !== false && lastC) {
          const isBuyLive = curPrice >= lastC.o;
          const liveR = isMini ? 5.5 : 9.5;
          ctx.fillStyle = isBuyLive ? "rgba(16, 185, 129, 0.34)" : "rgba(239, 68, 68, 0.34)";
          ctx.beginPath();
          ctx.arc(liveX, yCur, liveR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isBuyLive ? "rgba(52, 211, 153, 0.95)" : "rgba(251, 113, 133, 0.95)";
          ctx.lineWidth = 1.3;
          ctx.stroke();
          if (!isMini) {
            ctx.fillStyle = isBuyLive ? "#a7f3d0" : "#fecdd3";
            ctx.font = "bold 8.5px Consolas, monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(isBuyLive ? "B" : "S", liveX, yCur);
            ctx.textAlign = "left";
            ctx.textBaseline = "alphabetic";
          }
        }
        ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
        ctx.beginPath();
        ctx.arc(liveX, yCur, isMini ? 4.0 : 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.arc(liveX, yCur, isMini ? 2.0 : 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
        ctx.fillStyle = "#0284c7";
        ctx.fillRect(W - padR + (isMini ? 10 : 42), yCur - 8, isMini ? 48 : 66, 16);
        ctx.fillStyle = "#ffffff";
        ctx.font = isMini ? "bold 9px Consolas, monospace" : "bold 10px Consolas, monospace";
        ctx.fillText(curPrice.toFixed(2), W - padR + (isMini ? 12 : 45), yCur + 3);

      // 🎯 Pre-Move Beacon Target Marker on Live Heatmap
      if (!isMini && pan === 0 && state.hmBeaconMode !== false) {
        const haiB = computeHeatmapAiAnalysis(d);
        const yB = Math.max(padT + 14, Math.min(padT + plotH - 14, yOfLive(haiB.tp1)));
        const bx = padL + (nBars - 0.5) * cellW;
        const bClr = haiB.call === "SELL" ? "#f87171" : "#34d399";
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = bClr;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx, yCur);
        ctx.lineTo(padL + plotW - 6, yB);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = bClr;
        ctx.fillRect(padL + plotW - 8, Math.min(yCur, yB), 4, Math.max(6, Math.abs(yB - yCur)));
        ctx.beginPath();
        ctx.arc(padL + plotW - 6, yB, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(7,11,22,0.88)";
        ctx.fillRect(padL + plotW - 122, yB - 16, 112, 14);
        ctx.fillStyle = bClr;
        ctx.font = "bold 9px Consolas, sans-serif";
        ctx.fillText(`🎯 បង្គោល $${haiB.tp1.toFixed(2)}`, padL + plotW - 118, yB - 6);
        ctx.restore();
      }

      // Clear Real-Time BUY vs SELL Pressure HUD on Heatmap
      if (!isMini) {
        const bs = calcHeatmapBuySellStats(d);
        const hudX = padL + 8, hudY = padT + 6, hudW = Math.min(350, plotW - 16), hudH = 38;
        ctx.fillStyle = "rgba(7, 11, 22, 0.88)";
        ctx.fillRect(hudX, hudY, hudW, hudH);
        ctx.strokeStyle = bs.buyPct >= 56 ? "rgba(16, 185, 129, 0.65)" : (bs.sellPct >= 56 ? "rgba(239, 68, 68, 0.65)" : "rgba(148, 163, 184, 0.4)");
        ctx.lineWidth = 1;
        ctx.strokeRect(hudX, hudY, hudW, hudH);
        ctx.font = "bold 10px Consolas, sans-serif";
        ctx.fillStyle = "#34d399";
        ctx.fillText(`🟢 BUY: ${bs.buyPct}% ($${bs.buyUsdM.toFixed(1)}M)`, hudX + 8, hudY + 13);
        ctx.fillStyle = "#f87171";
        ctx.fillText(`🔴 SELL: ${bs.sellPct}% ($${bs.sellUsdM.toFixed(1)}M)`, hudX + 148, hudY + 13);
        ctx.font = "bold 9.5px Consolas, sans-serif";
        ctx.fillStyle = "#fde68a";
        ctx.fillText(bs.verdictKm, hudX + 8, hudY + 26);
        const barW = hudW - 16, barY = hudY + 31;
        const buyW = Math.round((barW * bs.buyPct) / 100);
        ctx.fillStyle = "#10b981";
        ctx.fillRect(hudX + 8, barY, buyW, 4);
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(hudX + 8 + buyW, barY, barW - buyW, 4);

        const hai = computeHeatmapAiAnalysis(d);
        const aiY = hudY + hudH + 4;
        ctx.fillStyle = "rgba(7, 11, 22, 0.86)";
        ctx.fillRect(hudX, aiY, hudW, 18);
        ctx.strokeStyle = hai.call === "BUY" ? "rgba(16, 185, 129, 0.65)" : (hai.call === "SELL" ? "rgba(239, 68, 68, 0.65)" : "rgba(250, 204, 21, 0.55)");
        ctx.strokeRect(hudX, aiY, hudW, 18);
        ctx.font = "bold 9.5px Consolas, sans-serif";
        ctx.fillStyle = hai.call === "BUY" ? "#34d399" : (hai.call === "SELL" ? "#f87171" : "#fde047");
        ctx.fillText(`🧠 AI: ${hai.call} (${hai.call === "SELL" ? hai.dnPct : hai.upPct}%) → TP1 $${hai.tp1.toFixed(2)} | SL $${hai.sl.toFixed(2)}`, hudX + 8, aiY + 12);

        // ⚡ Real-Time Tick Heatmap Strip & Setup Overlay
        if (state.tickHeatmapMode !== false) {
          const ts = computeTickHeatmapSetup(d);
          const pts = state.tickHistory || [];
          const twBox = Math.min(230, plotW - 16), thBox = 42;
          const txBox = padL + 8, tyBox = padT + plotH - thBox - 6;
          ctx.fillStyle = "rgba(7, 11, 22, 0.88)";
          ctx.fillRect(txBox, tyBox, twBox, thBox);
          ctx.strokeStyle = ts.call === "BUY" ? "rgba(16, 185, 129, 0.6)" : (ts.call === "SELL" ? "rgba(239, 68, 68, 0.6)" : "rgba(56, 189, 248, 0.45)");
          ctx.lineWidth = 1;
          ctx.strokeRect(txBox, tyBox, twBox, thBox);
          ctx.font = "bold 9px Consolas, sans-serif";
          ctx.fillStyle = ts.call === "BUY" ? "#34d399" : (ts.call === "SELL" ? "#f87171" : "#38bdf8");
          ctx.fillText(`⚡ TICK SETUP: ${ts.call} (↑${ts.buyTicks}/↓${ts.sellTicks}) → $${ts.tp1.toFixed(2)}`, txBox + 6, tyBox + 12);
          if (pts.length >= 2) {
            let lo = Infinity, hi = -Infinity;
            for (const p of pts) { if (p.b < lo) lo = p.b; if (p.b > hi) hi = p.b; }
            const sp = Math.max(0.05, hi - lo);
            ctx.beginPath();
            for (let i = 0; i < pts.length; i++) {
              const pxX = txBox + 6 + (i / (pts.length - 1)) * (twBox - 12);
              const pxY = tyBox + thBox - 6 - ((pts[i].b - lo) / sp) * (thBox - 20);
              if (i === 0) ctx.moveTo(pxX, pxY);
              else ctx.lineTo(pxX, pxY);
            }
            ctx.strokeStyle = "#38bdf8";
            ctx.lineWidth = 1.25;
            ctx.stroke();
          }
        }
      }
    }

    // Hover Crosshair + Real Price/Time Axis Readout Pills (Bookmap / TradingView style)
    if (hoverPt && hoverPt.x >= padL && hoverPt.x <= padL + plotW && hoverPt.y >= padT && hoverPt.y <= padT + plotH) {
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = "rgba(226, 232, 240, 0.48)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, hoverPt.y);
      ctx.lineTo(padL + plotW, hoverPt.y);
      ctx.moveTo(hoverPt.x, padT);
      ctx.lineTo(hoverPt.x, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!isMini) {
        const hPx = pMax - ((hoverPt.y - padT) / plotH) * pSpan;
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(W - padR + 42, hoverPt.y - 8, 66, 16);
        ctx.strokeStyle = "#475569";
        ctx.strokeRect(W - padR + 42, hoverPt.y - 8, 66, 16);
        ctx.fillStyle = "#f8fafc";
        ctx.font = "bold 10px Consolas, monospace";
        ctx.fillText(hPx.toFixed(2), W - padR + 45, hoverPt.y + 3);
        const hBar = Math.max(0, Math.min(nBars - 1, Math.floor((hoverPt.x - padL) / cellW)));
        const hTime = candles[hBar]?.t || "";
        if (hTime) {
          ctx.fillStyle = "#1e293b";
          ctx.fillRect(hoverPt.x - 20, H - padB + 2, 40, 15);
          ctx.fillStyle = "#f8fafc";
          ctx.font = "9.5px Consolas, monospace";
          ctx.fillText(hTime, hoverPt.x - 14, H - padB + 12);
        }
      }
    }
  }

  function renderPureHeatmapOnlyPane(hoverPt = null) {
    const cvs = document.getElementById("hm-only-canvas");
    if (!cvs || state.chartMode !== "heatmap-only") return;
    const d = state.liqMap || buildFallbackLiqFromMarket(state.market);
    if (!d) return;
    drawLiqHeatmapCanvas(d, hoverPt, cvs, null);
    const bar = document.getElementById("hm-only-bar");
    if (bar) {
      const s0 = (d.topShortLiq || [])[0];
      const l0 = (d.topLongLiq || [])[0];
      const bs = calcHeatmapBuySellStats(d);
      const hai = computeHeatmapAiAnalysis(d);
      const ts = computeTickHeatmapSetup(d);
      bar.innerHTML =
        `<span class="${ts.call === "BUY" ? "text-green" : (ts.call === "SELL" ? "text-red" : "text-cyan")}" style="font-weight:800;">⚡ Tick: ${ts.call} (↑${ts.buyTicks}/↓${ts.sellTicks})</span>` +
        `<span class="${hai.call === "BUY" ? "text-green" : (hai.call === "SELL" ? "text-red" : "text-amber")}" style="font-weight:800;">🧠 AI: ${hai.call} (${hai.call === "SELL" ? hai.dnPct : hai.upPct}%) → $${hai.tp1.toFixed(2)}</span>` +
        `<span class="text-green" style="font-weight:800;">🟢 BUY: ${bs.buyPct}% ($${bs.buyUsdM.toFixed(1)}M)</span>` +
        `<span class="text-red" style="font-weight:800;">🔴 SELL: ${bs.sellPct}% ($${bs.sellUsdM.toFixed(1)}M)</span>` +
        `<span class="text-gold" style="font-weight:700;">${bs.verdictKm}</span>` +
        `<span class="text-red">🔴 Sell Wall: ${s0 ? `$${Number(s0.price).toFixed(2)} ($${Number(s0.estLiqUsdM).toFixed(1)}M)` : "---"}</span>` +
        `<span class="text-cyan">⚡ ${escapeHtml(d.symbol || "XAUUSD")} [${escapeHtml(d.tf || state.activeTF)}] $${Number(d.price || 0).toFixed(2)}</span>` +
        `<span class="text-green">🟢 Buy Wall: ${l0 ? `$${Number(l0.price).toFixed(2)} ($${Number(l0.estLiqUsdM).toFixed(1)}M)` : "---"}</span>`;
    }
  }

  function renderAllHeatmapModules(d) {
    const hai = computeHeatmapAiAnalysis(d || state.liqMap || {});
    const hmAiBadge = document.getElementById("hm-ai-badge");
    if (hmAiBadge) {
      hmAiBadge.textContent = hai.call === "BUY" ? `🟢 BUY ${hai.upPct}%` : (hai.call === "SELL" ? `🔴 SELL ${hai.dnPct}%` : `🟡 WAIT (${hai.upPct}%/${hai.dnPct}%)`);
      hmAiBadge.className = `badge ${hai.call === "BUY" ? "badge-green" : (hai.call === "SELL" ? "badge-red" : "badge-amber")}`;
    }
    const setHmAi = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    setHmAi("hm-ai-summary", hai.summaryKm);
    setHmAi("hm-ai-entry", `$${hai.entry.toFixed(2)}`);
    setHmAi("hm-ai-sl", `$${hai.sl.toFixed(2)}`);
    setHmAi("hm-ai-tp1", `$${hai.tp1.toFixed(2)}`);
    setHmAi("hm-ai-tp2", `$${hai.tp2.toFixed(2)}`);
    setHmAi("hm-ai-trap", hai.trapKm);
    const ts = computeTickHeatmapSetup(d || state.liqMap || {});
    setHmAi("hm-tick-setup-row", ts.labelKm);

    const m = state.market || {};
    const q = m.quote || {};
    const a = m.analysis || {};
    const hm = a.liquidityHeatmap || {};
    const of = a.orderFlow || {};
    const kl = a.keyLevels || {};
    const ict = a.ict || {};
    const macro = m.macro || {};
    const price = Number(d?.price || q.bid || 0);
    const ask = Number(q.ask || price);
    const spread = Math.max(0, ask - Number(q.bid || price));
    const dec = 2;

    // 1. LIVE DOM ORDERBOOK DEPTH LADDER
    const domEl = document.getElementById("hm-dom-ladder");
    const domBadge = document.getElementById("hm-dom-imb-badge");
    if (domEl) {
      const lvls = Array.isArray(hm.levels) ? hm.levels : [];
      const asks = (hm.topSellers && hm.topSellers.length ? hm.topSellers : lvls.filter((x) => x.side === "ASK_WALL" || Number(x.mid) > price))
        .slice().sort((x, y) => Number(y.mid) - Number(x.mid)).slice(0, 4);
      const bids = (hm.topBuyers && hm.topBuyers.length ? hm.topBuyers : lvls.filter((x) => x.side === "BID_WALL" || Number(x.mid) <= price))
        .slice().sort((x, y) => Number(y.mid) - Number(x.mid)).slice(0, 4);
      const buyPct = Math.round(Number(hm.buyPct ?? of.buyPct ?? 50));
      const sellPct = Math.max(0, 100 - buyPct);
      if (domBadge) {
        domBadge.textContent = `BUY ${buyPct}% / SELL ${sellPct}%`;
        domBadge.className = `badge ${buyPct >= 55 ? "badge-green" : (sellPct >= 55 ? "badge-red" : "badge-amber")}`;
      }
      const askHtml = asks.length
        ? asks.map((w) => {
            const pct = Math.min(100, Math.max(12, Math.round(Number(w.intensity || 0.3) * 100)));
            const dist = Number(w.mid) - price;
            return `<div class="hm-dom-row ask"><div class="hm-dom-fill" style="width:${pct}%"></div><span class="text-red">🔴 $${Number(w.mid).toFixed(dec)} (+$${Math.abs(dist).toFixed(dec)})</span><span>${pct}% • ${escapeHtml(w.label || "ASK WALL")}</span></div>`;
          }).join("")
        : `<div class="muted-small">គ្មានជញ្ជាំងលក់ធំៗ</div>`;
      const bidHtml = bids.length
        ? bids.map((w) => {
            const pct = Math.min(100, Math.max(12, Math.round(Number(w.intensity || 0.3) * 100)));
            const dist = price - Number(w.mid);
            return `<div class="hm-dom-row bid"><div class="hm-dom-fill" style="width:${pct}%"></div><span class="text-green">🟢 $${Number(w.mid).toFixed(dec)} (-$${Math.abs(dist).toFixed(dec)})</span><span>${pct}% • ${escapeHtml(w.label || "BID WALL")}</span></div>`;
          }).join("")
        : `<div class="muted-small">គ្មានជញ្ជាំងទិញធំៗ</div>`;
      const pocPx = Number(hm.pocPrice || of.poc || price);
      domEl.innerHTML =
        askHtml +
        `<div class="hm-dom-mid"><span>⚡ LIVE $${price.toFixed(dec)}</span><span class="text-cyan">Spread $${spread.toFixed(2)} | POC $${pocPx.toFixed(dec)}</span></div>` +
        bidHtml +
        `<div class="hm-imb-bar" title="Buy ${buyPct}% vs Sell ${sellPct}%"><div class="hm-imb-buy" style="width:${buyPct}%"></div><div class="hm-imb-sell" style="width:${sellPct}%"></div></div>`;
    }

    // 2. LEVERAGE LIQUIDATION TIERS (100x / 50x / 25x / 20x / 10x)
    const levEl = document.getElementById("hm-lev-tiers");
    const levBadge = document.getElementById("hm-lev-price-badge");
    if (levEl && price > 0) {
      if (levBadge) levBadge.textContent = `${d?.symbol || state.liqSymbol || "XAUUSD"} $${price.toFixed(dec)}`;
      const tiers = [
        { lev: 100, pct: 0.009, risk: "🔥 EXTREME" },
        { lev: 50, pct: 0.018, risk: "🔴 HIGH" },
        { lev: 25, pct: 0.036, risk: "🟠 MED" },
        { lev: 20, pct: 0.045, risk: "🟡 WATCH" },
        { lev: 10, pct: 0.090, risk: "🟢 SWING" },
      ];
      levEl.innerHTML =
        `<div class="hm-lev-row hdr"><span>LEV</span><span>🔴 SHORT LIQ (លើ)</span><span>🟢 LONG LIQ (ក្រោម)</span><span>DISTANCE</span></div>` +
        tiers.map((t) => {
          const sPx = price * (1 + t.pct);
          const lPx = price * (1 - t.pct);
          const dUsd = price * t.pct;
          return `<div class="hm-lev-row">
            <span><span class="hm-lev-pill">${t.lev}x</span></span>
            <span class="text-red"><strong>$${sPx.toFixed(dec)}</strong> (+$${dUsd.toFixed(1)})</span>
            <span class="text-green"><strong>$${lPx.toFixed(dec)}</strong> (-$${dUsd.toFixed(1)})</span>
            <span class="text-gold">${(t.pct * 100).toFixed(1)}% ${t.risk}</span>
          </div>`;
        }).join("");
    }

    // 3. VOLUME PROFILE + CVD DELTA + MT5 SERVER TICK FOOTPRINT
    const vpEl = document.getElementById("hm-vp-delta");
    const vpBadge = document.getElementById("hm-vp-badge");
    if (vpEl) {
      const poc = Number(of.poc || hm.pocPrice || price);
      const vah = Number(of.vah || 0);
      const val = Number(of.val || 0);
      const bPct = Number(of.buyPct ?? hm.buyPct ?? 50).toFixed(0);
      const sPct = Number(of.sellPct ?? hm.sellPct ?? 50).toFixed(0);
      const cvdTrend = of.cvdTrend || "NEUTRAL";
      const cvdDiv = of.cvdDiv || "NONE";
      const absTxt = of.absorption || "NONE";
      const mt5 = hm.mt5Mix || {};
      const mt5Ticks = Number(mt5.mt5TicksTotal || (state.tickHistory || []).length || 0);
      const mt5Hot = mt5.mt5HotZone ? `$${Number(mt5.mt5HotZone).toFixed(dec)}` : `$${poc.toFixed(dec)}`;
      const mt5Act = Number(mt5.activeTickLevels || 0);
      if (vpBadge) {
        vpBadge.textContent = `MT5 ${mt5Ticks} TICKS`;
        vpBadge.className = `badge ${String(cvdTrend).includes("BULL") ? "badge-green" : (String(cvdTrend).includes("BEAR") ? "badge-red" : "badge-amber")}`;
      }
      vpEl.innerHTML =
        `<div class="hm-vp-grid">
          <div class="hm-vp-cell"><span>POC (Volume Magnet)</span><strong class="text-gold">$${poc.toFixed(dec)}</strong></div>
          <div class="hm-vp-cell"><span>VAH / VAL (70% Value)</span><strong class="text-cyan">${vah > 0 ? `$${vah.toFixed(1)} / $${val.toFixed(1)}` : "---"}</strong></div>
          <div class="hm-vp-cell"><span>Buy / Sell Pressure</span><strong class="${Number(bPct) >= 52 ? "text-green" : "text-red"}">${bPct}% / ${sPct}%</strong></div>
          <div class="hm-vp-cell"><span>CVD Delta Trend</span><strong>${escapeHtml(String(cvdTrend))}</strong></div>
          <div class="hm-vp-cell"><span>CVD Divergence</span><strong class="text-amber">${escapeHtml(String(cvdDiv))}</strong></div>
          <div class="hm-vp-cell"><span>Whale Absorption</span><strong class="text-cyan">${escapeHtml(String(absTxt))}</strong></div>
        </div>
        <div class="hm-mt5-strip">
          <strong>🖥️ MT5 Server Tick Footprint:</strong> Hot Node <strong class="text-gold">${mt5Hot}</strong> • Active Levels: <strong>${mt5Act}</strong> • Streamed Ticks: <strong class="text-cyan">${mt5Ticks}</strong><br>
          <span class="muted-small">${escapeHtml(hm.heatmapSummaryKm || d?.magnetVerdictKm || "Live Order Flow + MT5 Footprint Active")}</span>
        </div>`;
    }

    // 4. GOLD-MACRO CORRELATION HEATMAP MATRIX
    const corrEl = document.getElementById("hm-corr-matrix");
    const corrBadge = document.getElementById("hm-corr-badge");
    if (corrEl) {
      const scanPairs = Array.isArray(state.scanner?.pairs) ? state.scanner.pairs : [];
      const findScan = (sym) => scanPairs.find((p) => String(p.symbol || "").toUpperCase().includes(sym));
      const xag = findScan("XAG") || {};
      const btcQ = m.btcQuickSignal || {};
      const items = [
        { name: "XAUUSD", corr: "+1.00", px: price, chg: Number(q.changePct ?? macro.xauSpot?.chgPct ?? 0), inv: false },
        { name: "DXY (USD)", corr: "-0.82", px: Number(macro.DXY?.price || 0), chg: Number(macro.DXY?.chgPct || 0), inv: true },
        { name: "US10Y Yield", corr: "-0.68", px: Number(macro.US10Y?.price || 0), chg: Number(macro.US10Y?.chgPct || 0), inv: true },
        { name: "EURUSD", corr: "+0.74", px: Number(macro.EURUSD?.price || 0), chg: Number(macro.EURUSD?.chgPct || 0), inv: false },
        { name: "XAGUSD Silver", corr: "+0.88", px: Number(xag.price || 0), chg: Number(xag.chgPct || 0), inv: false },
        { name: "BTCUSD Crypto", corr: "+0.35", px: Number(btcQ.price || macro.BTC?.price || 0), chg: Number(btcQ.chgPct ?? macro.BTC?.chgPct ?? 0), inv: false },
      ];
      let bullGoldVotes = 0;
      let bearGoldVotes = 0;
      corrEl.innerHTML = items.map((it) => {
        const goldBull = it.inv ? it.chg < -0.04 : it.chg > 0.04;
        const goldBear = it.inv ? it.chg > 0.04 : it.chg < -0.04;
        if (goldBull) bullGoldVotes++;
        if (goldBear) bearGoldVotes++;
        const cls = goldBull ? "bull" : (goldBear ? "bear" : "flat");
        const impKm = goldBull ? "🟢 ជួយមាសឡើង" : (goldBear ? "🔴 ទាញមាសចុះ" : "🟡 នៅទ្រឹង");
        const pxStr = it.px > 0 ? (it.px > 500 ? `$${it.px.toFixed(1)}` : it.px.toFixed(it.px < 10 ? 4 : 2)) : "---";
        return `<div class="hm-corr-tile ${cls}">
          <div class="hm-corr-top"><span>${it.name}</span><span>r=${it.corr}</span></div>
          <div class="hm-corr-px">${pxStr} <span class="${it.chg >= 0 ? "text-green" : "text-red"}">(${it.chg >= 0 ? "+" : ""}${it.chg.toFixed(2)}%)</span></div>
          <div class="hm-corr-imp">${impKm}</div>
        </div>`;
      }).join("");
      if (corrBadge) {
        corrBadge.textContent = bullGoldVotes > bearGoldVotes ? `GOLD TAILWIND (${bullGoldVotes}/6)` : (bearGoldVotes > bullGoldVotes ? `GOLD HEADWIND (${bearGoldVotes}/6)` : "MIXED MACRO");
        corrBadge.className = `badge ${bullGoldVotes > bearGoldVotes ? "badge-green" : (bearGoldVotes > bullGoldVotes ? "badge-red" : "badge-amber")}`;
      }
    }

    // 5. SESSION & ICT STRUCTURE LIQUIDITY SWEEP HEATMAP
    const swEl = document.getElementById("hm-sweep-grid");
    const swBadge = document.getElementById("hm-sweep-badge");
    if (swEl && price > 0) {
      const rawLvls = [
        { tag: "PDH", desc: "Prev Day High", px: Number(kl.pdh || 0), side: "ABOVE" },
        { tag: "PDL", desc: "Prev Day Low", px: Number(kl.pdl || 0), side: "BELOW" },
        { tag: "ASIA HIGH", desc: "Asia Session High", px: Number(kl.asiaHigh || 0), side: "ABOVE" },
        { tag: "ASIA LOW", desc: "Asia Session Low", px: Number(kl.asiaLow || 0), side: "BELOW" },
        { tag: "BSL", desc: "Buy-Side Liq", px: Number(ict.bsl || 0), side: "ABOVE" },
        { tag: "SSL", desc: "Sell-Side Liq", px: Number(ict.ssl || 0), side: "BELOW" },
        { tag: "EQH", desc: "Equal Highs", px: Number(ict.eqh || 0), side: "ABOVE" },
        { tag: "EQL", desc: "Equal Lows", px: Number(ict.eql || 0), side: "BELOW" },
        { tag: "BEAR OB", desc: "Supply Block", px: Number(ict.bearOb?.mid || ict.bearOb?.low || 0), side: "ABOVE" },
        { tag: "BULL OB", desc: "Demand Block", px: Number(ict.bullOb?.mid || ict.bullOb?.high || 0), side: "BELOW" },
      ].filter((x) => x.px > 0);
      rawLvls.sort((x, y) => Math.abs(x.px - price) - Math.abs(y.px - price));
      const hotThresh = price > 10000 ? 180 : 6.0;
      const nearThresh = price > 10000 ? 450 : 15.0;
      let hotCnt = 0;
      swEl.innerHTML = rawLvls.length
        ? rawLvls.map((lv) => {
            const diff = lv.px - price;
            const ad = Math.abs(diff);
            const cls = ad <= hotThresh ? "hot" : (ad <= nearThresh ? "near" : "far");
            if (cls === "hot") hotCnt++;
            const riskTxt = cls === "hot" ? "🔥 HOT SWEEP" : (cls === "near" ? "⚡ NEAR" : "FAR");
            return `<div class="hm-sweep-tile ${cls}">
              <div class="hm-sweep-hdr"><span>${lv.tag}</span><span>${riskTxt}</span></div>
              <div class="hm-sweep-px">$${lv.px.toFixed(dec)}</div>
              <div class="hm-sweep-dist">${diff >= 0 ? "▲ +$" : "▼ -$"}${ad.toFixed(dec)} • ${lv.desc}</div>
            </div>`;
          }).join("")
        : `<div class="muted-small">កំពុងគណនា Session &amp; ICT Liquidity Sweep Levels...</div>`;
      if (swBadge) {
        swBadge.textContent = hotCnt > 0 ? `🔥 ${hotCnt} HOT TARGETS` : `${rawLvls.length} POOLS TRACKED`;
        swBadge.className = `badge ${hotCnt > 0 ? "badge-red" : "badge-cyan"}`;
      }
    }
  }

  function renderLiqHeatmapStudio(d) {
    if (!d || !d.ok) return;
    if (!state.liqMapBySymbol) state.liqMapBySymbol = {};
    const hmSym = (d.symbol || state.liqSymbol || "XAUUSD").toUpperCase();
    state.liqMapBySymbol[hmSym] = d;
    state.liqMap = d;
    const hmTitle = document.querySelector("#tab-liqmap .m31-title");
    if (hmTitle) {
      if (hmSym === "BTCUSD") {
        hmTitle.innerHTML = "&#x20BF; BITCOIN (BTCUSD) LIQUIDATION HEATMAP PRO (Separate BTC Zone)";
        hmTitle.style.color = "#fb923c";
      } else if (hmSym === "ETHUSD") {
        hmTitle.innerHTML = "&#x039E; ETHEREUM (ETHUSD) LIQUIDATION HEATMAP PRO (Separate ETH Zone)";
        hmTitle.style.color = "#38bdf8";
      } else {
        hmTitle.innerHTML = "&#x1F525; GOLD USD (XAUUSD) LIQUIDATION HEATMAP PRO (Separate Gold Zone)";
        hmTitle.style.color = "#fde047";
      }
    }
    const setT = (id, txt, cls = null) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = txt;
      if (cls) el.className = cls;
    };
    const dec = 2;
    setT("liq-kpi-price", `${d.symbol} [${d.tf}] • $${Number(d.price || 0).toFixed(dec)} (${d.updatedPP})`);
    const s0 = (d.topShortLiq || [])[0];
    const l0 = (d.topLongLiq || [])[0];
    setT("liq-kpi-short", s0 ? `$${Number(s0.price).toFixed(dec)} (${s0.heatPct}% • ~$${Number(s0.estLiqUsdM).toFixed(1)}M)` : "---");
    setT("liq-kpi-long", l0 ? `$${Number(l0.price).toFixed(dec)} (${l0.heatPct}% • ~$${Number(l0.estLiqUsdM).toFixed(1)}M)` : "---");
    setT("liq-kpi-venue", `${d.venue || "COMEX"} | Fund ${Number(d.fundingPct || 0) >= 0 ? "+" : ""}${Number(d.fundingPct || 0).toFixed(4)}%`);
    setT("liq-kpi-verdict", d.magnetVerdictKm || "---");
    setT("liq-short-total", `$${Number(d.totalShortLiqM || 0).toFixed(1)}M Pool`);
    setT("liq-long-total", `$${Number(d.totalLongLiqM || 0).toFixed(1)}M Pool`);

    const sList = document.getElementById("liq-short-list");
    if (sList) {
      sList.innerHTML = (d.topShortLiq || []).length
        ? d.topShortLiq.map((x) => `<div class="liq-cluster-row short">
            <div class="liq-cluster-fill" style="width:${Math.max(12, x.heatPct)}%"></div>
            <span>🔴 <strong>$${Number(x.price).toFixed(dec)}</strong> (+$${Math.abs(Number(x.distUSD)).toFixed(dec)})</span>
            <span>${x.heatPct}% • ~$${Number(x.estLiqUsdM).toFixed(1)}M • ${escapeHtml(x.label)}</span>
          </div>`).join("")
        : `<div class="muted-small">គ្មាន Short Liquidation ធំៗ</div>`;
    }
    const lList = document.getElementById("liq-long-list");
    if (lList) {
      lList.innerHTML = (d.topLongLiq || []).length
        ? d.topLongLiq.map((x) => `<div class="liq-cluster-row long">
            <div class="liq-cluster-fill" style="width:${Math.max(12, x.heatPct)}%"></div>
            <span>🟢 <strong>$${Number(x.price).toFixed(dec)}</strong> (-$${Math.abs(Number(x.distUSD)).toFixed(dec)})</span>
            <span>${x.heatPct}% • ~$${Number(x.estLiqUsdM).toFixed(1)}M • ${escapeHtml(x.label)}</span>
          </div>`).join("")
        : `<div class="muted-small">គ្មាន Long Liquidation ធំៗ</div>`;
    }
    const isLiqTab = document.getElementById("tab-liqmap")?.classList.contains("active");
    const isHmOnly = state.chartMode === "heatmap-only";
    const inlineCard = document.getElementById("liq-inline-card");
    if (isLiqTab) drawLiqHeatmapCanvas(d);
    if (inlineCard && inlineCard.offsetParent !== null) renderLiqInlineMini(d);
    if (isHmOnly) renderPureHeatmapOnlyPane();
    if (isLiqTab || isHmOnly) renderAllHeatmapModules(d);
    if (document.getElementById("tab-beaconhm")?.classList.contains("active")) drawBeaconHeatmapCanvas(d);
    if (document.getElementById("tab-itcof")?.classList.contains("active")) renderItcOrderFlowStudio();
    drawTvHeatmapOverlay();
    drawMt5HeatmapOverlay();
  }

  function drawBeaconHeatmapCanvas(d) {
    const cvs = document.getElementById("beacon-hm-canvas");
    if (!cvs) return;
    const data = d || state.liqMap || buildFallbackLiqFromMarket(state.market);
    if (!data || !Array.isArray(data.rows) || !Array.isArray(data.candles)) return;
    const rect = cvs.parentElement.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(300, Math.floor(rect.width - 8));
    const H = 440;
    const tw = Math.floor(W * dpr), th = Math.floor(H * dpr);
    if (cvs.width !== tw) cvs.width = tw;
    if (cvs.height !== th) cvs.height = th;
    cvs.style.width = `${W}px`;
    cvs.style.height = `${H}px`;
    const ctx = cvs.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padL = 22, padR = 78, padT = 20, padB = 26;
    const plotW = Math.max(120, W - padL - padR);
    const plotH = Math.max(120, H - padT - padB);
    const histW = Math.floor(plotW * 0.68);
    const futW = plotW - histW;
    const nowX = padL + histW;

    const candles = data.candles.slice(-50);
    const nBars = Math.max(1, candles.length);
    const rawPMin = Number(data.priceMin || 0);
    const rawPMax = Number(data.priceMax || 0);
    const lastC = candles[nBars - 1] || { o: 3650, h: 3660, l: 3640, c: 3650 };
    const rawCur = Number(data.price || lastC.c);
    const curPrice = (!Number.isFinite(rawCur) || rawCur <= 0 || rawCur > rawPMax * 1.25 || rawCur < rawPMin * 0.75) ? Number(lastC.c) : rawCur;
    const hai = computeHeatmapAiAnalysis({ ...data, price: curPrice });
    const bs = calcHeatmapBuySellStats(data);
    const pMin = Math.min(rawPMin, hai.sl, hai.tp1, hai.tp2) - 2;
    const pMax = Math.max(rawPMax, hai.sl, hai.tp1, hai.tp2) + 2;
    const pSpan = Math.max(1, pMax - pMin);
    const yOf = (px) => padT + ((pMax - px) / pSpan) * plotH;

    // Update KPI cards & summary
    const setT = (id, txt, cls) => { const el = document.getElementById(id); if (el) { el.textContent = txt; if (cls) el.className = cls; } };
    const dirPct = hai.call === "SELL" ? hai.dnPct : hai.upPct;
    setT("bh-dir", `${hai.call === "BUY" ? "🟢 ឡើង BUY" : (hai.call === "SELL" ? "🔴 ចុះ SELL" : "🟡 WAIT")} (${dirPct}%)`, hai.call === "BUY" ? "text-green" : (hai.call === "SELL" ? "text-red" : "text-amber"));
    setT("bh-tp", `$${hai.tp1.toFixed(2)} / $${hai.tp2.toFixed(2)}`);
    setT("bh-sl", `$${hai.sl.toFixed(2)}`);
    setT("bh-bs", `BUY ${bs.buyPct}% | SELL ${bs.sellPct}% (${hai.flowTag || ""})`);
    setT("beacon-hm-summary", `${hai.summaryKm} • ${hai.trapKm}`);

    ctx.fillStyle = "#060b16";
    ctx.fillRect(0, 0, W, H);

    // Subtle Future Projection Zone background
    ctx.fillStyle = "rgba(56, 189, 248, 0.045)";
    ctx.fillRect(nowX, padT, futW, plotH);

    // Thermal bands across history + projection
    for (const r of data.rows) {
      const yTop = yOf(r.high), yBot = yOf(r.low);
      if (yBot < padT || yTop > padT + plotH) continue;
      const inten = Number(r.intensity || 0);
      if (inten < 0.18) continue;
      const isSell = Number(r.mid) > curPrice;
      ctx.fillStyle = isSell
        ? `rgba(239, 68, 68, ${Math.min(0.28, inten * 0.3)})`
        : `rgba(16, 185, 129, ${Math.min(0.28, inten * 0.3)})`;
      ctx.fillRect(padL, yTop, plotW, Math.max(2, yBot - yTop));
    }

    // Candles in history zone
    const cellW = histW / nBars;
    const bodyW = Math.max(2, Math.min(8, cellW * 0.55));
    for (let i = 0; i < nBars; i++) {
      const c = candles[i];
      const cx = padL + (i + 0.5) * cellW;
      const bull = Number(c.c) >= Number(c.o);
      ctx.strokeStyle = bull ? "#10b981" : "#ef4444";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx, yOf(c.h));
      ctx.lineTo(cx, yOf(c.l));
      ctx.stroke();
      ctx.fillStyle = bull ? "#10b981" : "#ef4444";
      ctx.fillRect(cx - bodyW * 0.5, Math.min(yOf(c.o), yOf(c.c)), bodyW, Math.max(1.5, Math.abs(yOf(c.c) - yOf(c.o))));
    }

    // NOW divider
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
    ctx.beginPath();
    ctx.moveTo(nowX, padT);
    ctx.lineTo(nowX, padT + plotH);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 9.5px Consolas, sans-serif";
    ctx.fillText("NOW → បង្គោលមុនផ្សារដើរ (PRE-MOVE)", nowX + 8, padT + 14);

    // Draw 3 Beacon Pillars in Future Zone
    const yCur = yOf(curPrice);
    const yTp1 = yOf(hai.tp1);
    const yTp2 = yOf(hai.tp2);
    const ySl = yOf(hai.sl);
    const p1X = nowX + futW * 0.52;
    const p2X = nowX + futW * 0.84;

    // SL / Trap Beacon
    ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
    ctx.fillRect(nowX + 12, Math.min(yCur, ySl), 14, Math.max(8, Math.abs(ySl - yCur)));
    ctx.strokeStyle = "#ef4444";
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(nowX, ySl);
    ctx.lineTo(padL + plotW, ySl);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#fca5a5";
    ctx.fillText(`🛑 SL/អន្ទាក់ $${hai.sl.toFixed(2)}`, nowX + 30, ySl - 4);

    // Primary Target Beacon Pillar (TP1 & TP2)
    const tClr = hai.call === "SELL" ? "#ef4444" : "#10b981";
    ctx.fillStyle = hai.call === "SELL" ? "rgba(239, 68, 68, 0.28)" : "rgba(16, 185, 129, 0.28)";
    ctx.fillRect(p1X - 9, Math.min(yCur, yTp1), 18, Math.max(10, Math.abs(yTp1 - yCur)));
    ctx.fillRect(p2X - 7, Math.min(yTp1, yTp2), 14, Math.max(10, Math.abs(yTp2 - yTp1)));

    // Projected Pre-Move Path: NOW -> slight sweep -> TP1 Beacon -> TP2 Beacon
    const sweepY = yCur + (hai.call === "SELL" ? -12 : 12);
    ctx.strokeStyle = tClr;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(nowX, yCur);
    ctx.lineTo(nowX + futW * 0.18, sweepY);
    ctx.lineTo(p1X, yTp1);
    ctx.lineTo(p2X, yTp2);
    ctx.stroke();

    // Glowing Beacon Target Circles + Labels
    [
      { x: p1X, y: yTp1, lbl: `🎯 បង្គោល TP1 $${hai.tp1.toFixed(2)} (${dirPct}%)` },
      { x: p2X, y: yTp2, lbl: `🚀 TP2 $${hai.tp2.toFixed(2)}` },
    ].forEach((pt) => {
      ctx.fillStyle = tClr;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(7,11,22,0.88)";
      const twLbl = ctx.measureText(pt.lbl).width + 10;
      ctx.fillRect(Math.min(padL + plotW - twLbl, pt.x - twLbl * 0.5), pt.y - 20, twLbl, 14);
      ctx.fillStyle = hai.call === "SELL" ? "#fecdd3" : "#a7f3d0";
      ctx.fillText(pt.lbl, Math.min(padL + plotW - twLbl, pt.x - twLbl * 0.5) + 5, pt.y - 9);
    });

    // Right price axis
    for (let k = 0; k <= 6; k++) {
      const yy = padT + (plotH * k) / 6;
      const pxL = pMax - (pSpan * k) / 6;
      ctx.fillStyle = "#64748b";
      ctx.font = "10px Consolas, monospace";
      ctx.fillText(pxL.toFixed(2), padL + plotW + 8, yy + 3);
    }
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(padL + plotW + 4, yCur - 8, 68, 16);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.fillText(curPrice.toFixed(2), padL + plotW + 8, yCur + 3);
  }

  function drawHeatmapOverlayOnCanvas(cvs, enabledFlag) {
    if (!cvs) return;
    if (enabledFlag === false) {
      cvs.style.display = "none";
      return;
    }
    const parent = cvs.parentElement;
    if (!parent || parent.classList.contains("hidden") || parent.offsetParent === null) return;
    cvs.style.display = "block";
    const d = state.liqMap || buildFallbackLiqFromMarket(state.market);
    if (!d || !Array.isArray(d.rows)) return;
    const rect = cvs.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.floor(rect.width), H = Math.floor(rect.height);
    const tw = Math.floor(W * dpr), th = Math.floor(H * dpr);
    if (cvs.width !== tw) cvs.width = tw;
    if (cvs.height !== th) cvs.height = th;
    const ctx = cvs.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const pMin = Number(d.priceMin || 0);
    const pMax = Number(d.priceMax || 0);
    const pSpan = Math.max(0.5, pMax - pMin);
    const curPrice = Number(d.price || (pMin + pMax) * 0.5);
    const yOf = (px) => 16 + ((pMax - px) / pSpan) * Math.max(40, H - 44);

    const rightMargin = 62;
    const plotW = Math.max(60, W - rightMargin);
    for (const r of d.rows) {
      const inten = Number(r.intensity || 0);
      if (inten < 0.28) continue;
      const yTop = yOf(r.high);
      const yBot = yOf(r.low);
      if (yBot < 10 || yTop > H - 24) continue;
      const ch = Math.max(2, yBot - yTop);
      const isSell = Number(r.mid) > curPrice;
      ctx.fillStyle = isSell
        ? `rgba(245, 158, 11, ${Math.min(0.24, inten * 0.26)})`
        : `rgba(16, 185, 129, ${Math.min(0.24, inten * 0.26)})`;
      ctx.fillRect(0, yTop, plotW, ch);
      const bw = Math.max(3, inten * 42);
      ctx.fillStyle = isSell ? "rgba(239, 68, 68, 0.72)" : "rgba(16, 185, 129, 0.72)";
      ctx.fillRect(plotW - bw, yTop, bw, ch);
    }

    const showBalloons = state.liqBalloons !== false && (!els.chkBubbles || els.chkBubbles.checked);
    const tvCandles = Array.isArray(d.candles) ? d.candles.slice(-48) : [];
    if (showBalloons && tvCandles.length) {
      const nTv = tvCandles.length;
      const tvCellW = (plotW - 56) / Math.max(1, nTv);
      for (let i = 0; i < nTv; i++) {
        const c = tvCandles[i];
        const cx = 48 + (i + 0.5) * tvCellW;
        const rng = Math.max(0.05, Number(c.h) - Number(c.l));
        const body = Number(c.c) - Number(c.o);
        const upW = (Number(c.h) - Math.max(Number(c.o), Number(c.c))) / rng;
        const dnW = (Math.min(Number(c.o), Number(c.c)) - Number(c.l)) / rng;
        if (i === nTv - 1 || upW >= 0.44 || dnW >= 0.44 || rng >= pSpan * 0.085) {
          const isBuyB = dnW > upW + 0.1 ? true : (upW > dnW + 0.1 ? false : body >= 0);
          const cy = Math.max(20, Math.min(H - 28, yOf(i === nTv - 1 ? curPrice : (isBuyB ? c.l : c.h))));
          const rSize = i === nTv - 1 ? 9.0 : Math.max(5.0, Math.min(9.5, 4.5 + (rng / pSpan) * 28));
          ctx.fillStyle = isBuyB ? "rgba(16, 185, 129, 0.34)" : "rgba(239, 68, 68, 0.34)";
          ctx.beginPath();
          ctx.arc(cx, cy, rSize, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isBuyB ? "rgba(52, 211, 153, 0.92)" : "rgba(251, 113, 133, 0.92)";
          ctx.lineWidth = 1.15;
          ctx.stroke();
          ctx.fillStyle = isBuyB ? "#a7f3d0" : "#fecdd3";
          ctx.font = "bold 8px Consolas, monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(isBuyB ? "B" : "S", cx, cy);
          ctx.textAlign = "left";
          ctx.textBaseline = "alphabetic";
        }
      }
    }

    const bs = calcHeatmapBuySellStats(d);
    const hai = computeHeatmapAiAnalysis(d);
    const pillW = Math.min(320, plotW - 16);
    ctx.fillStyle = "rgba(7, 11, 22, 0.82)";
    ctx.fillRect(52, 8, pillW, 30);
    ctx.strokeStyle = hai.call === "BUY" ? "rgba(16, 185, 129, 0.65)" : (hai.call === "SELL" ? "rgba(239, 68, 68, 0.65)" : "rgba(250, 204, 21, 0.5)");
    ctx.lineWidth = 1;
    ctx.strokeRect(52, 8, pillW, 30);
    ctx.font = "bold 9.5px Consolas, sans-serif";
    ctx.fillStyle = "#34d399";
    ctx.fillText(`🟢 BUY ${bs.buyPct}%`, 58, 20);
    ctx.fillStyle = "#f87171";
    ctx.fillText(`🔴 SELL ${bs.sellPct}%`, 128, 20);
    ctx.fillStyle = hai.call === "BUY" ? "#34d399" : (hai.call === "SELL" ? "#f87171" : "#fde047");
    ctx.fillText(`🧠 AI: ${hai.call} → $${hai.tp1.toFixed(2)}`, 204, 20);
    const barW = pillW - 12, buyW = Math.round((barW * bs.buyPct) / 100);
    ctx.fillStyle = "#10b981";
    ctx.fillRect(58, 26, buyW, 3);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(58 + buyW, 26, barW - buyW, 3);
  }

  function drawTvHeatmapOverlay() {
    drawHeatmapOverlayOnCanvas(document.getElementById("tv-heatmap-overlay"), state.tvHmOverlay);
  }

  function drawMt5HeatmapOverlay() {
    drawHeatmapOverlayOnCanvas(document.getElementById("mt5-heatmap-overlay"), state.mt5HmOverlay);
  }

  async function fetchLiqHeatmap(force = false) {
    try {
      const url = `/api/liq_heatmap?symbol=${encodeURIComponent(state.liqSymbol || "XAUUSD")}&tf=${encodeURIComponent(state.liqTf || "M15")}&force=${force ? 1 : 0}`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return null;
      const d = await res.json();
      if (d && d.ok) renderLiqHeatmapStudio(d);
      return d;
    } catch (_) {
      return null;
    }
  }

  async function checkMultiCloudCluster(showLog = false) {
    const pill = document.getElementById("cloud-cluster-pill");
    try {
      const res = await fetch("/api/cluster/status");
      if (!res.ok) return;
      const d = await res.json();
      if (!d || !d.ok) return;
      const vc = d.vercel?.ok ? "VC✓" : "VC•";
      const rd = d.render?.ok ? "RD✓" : "RD•";
      if (pill) {
        pill.textContent = `☁️ CF✓ ${vc} ${rd}`;
        pill.title = `Cloudflare Edge: 1ms | Vercel: ${d.vercel?.ok ? d.vercel.ms + "ms" : "Standby"} | Render: ${d.render?.ok ? d.render.ms + "ms" : "Standby"}`;
      }
      if (showLog) {
        addLog(`Multi-Cloud Sync: CF (1ms) | Vercel (${d.vercel?.ok ? d.vercel.ms + "ms" : "Standby"}) | Render (${d.render?.ok ? d.render.ms + "ms" : "Standby"})`, "ok");
      }
    } catch (_) {}
  }
  document.getElementById("cloud-cluster-pill")?.addEventListener("click", () => checkMultiCloudCluster(true));

  function openLiqMapStudio(symOverride) {
    if (!hasHeatmapAccess()) {
      promptHeatmapUpgradeModal();
      return;
    }
    const rawSym = typeof symOverride === "string" && symOverride ? symOverride.toUpperCase() : (state.liqSymbol || "XAUUSD");
    const targetSym = rawSym === "ETHUSD" ? "ETHUSD" : "XAUUSD";
    state.liqSymbol = targetSym;
    document.querySelectorAll("#liq-sym-group [data-lsym]").forEach((b) => b.classList.toggle("active", b.dataset.lsym === state.liqSymbol));
    syncOriginalHeatmapLinks();
    const tabBtn = document.querySelector('.tab-btn[data-tab="liqmap"]');
    if (tabBtn) tabBtn.click();
    toggleLiqMapFullscreen(true);
    if (state.liqMapBySymbol && state.liqMapBySymbol[targetSym]) {
      renderLiqHeatmapStudio(state.liqMapBySymbol[targetSym]);
    }
    fetchLiqHeatmap(false);
  }

  function renderItcOrderFlowStudio() {
    const m = state.market;
    if (!m || !m.analysis) return;
    const a = m.analysis;
    const ict = a.ict || {};
    const of = a.orderFlow || {};
    const kl = a.keyLevels || {};
    const candles = Array.isArray(m.candles) ? m.candles.slice(-45) : [];
    const curPrice = Number(m.price || candles[candles.length - 1]?.c || 0);

    const setT = (id, txt, cls) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = txt;
      if (cls) el.className = cls;
    };

    const hai = computeHeatmapAiAnalysis(state.liqMap || buildFallbackLiqFromMarket(m));
    const buyPct = Number(of.buyPct ?? 50);
    const sellPct = Number(of.sellPct ?? 50);
    const bullFvgTxt = ict.bullFvg ? `${Number(ict.bullFvg.bottom).toFixed(2)} - ${Number(ict.bullFvg.top).toFixed(2)}` : (ict.bullOb ? `OB ${Number(ict.bullOb.bottom).toFixed(2)}-${Number(ict.bullOb.top).toFixed(2)}` : "None");
    const bearFvgTxt = ict.bearFvg ? `${Number(ict.bearFvg.bottom).toFixed(2)} - ${Number(ict.bearFvg.top).toFixed(2)}` : (ict.bearOb ? `OB ${Number(ict.bearOb.bottom).toFixed(2)}-${Number(ict.bearOb.top).toFixed(2)}` : "None");

    const dirPct = hai.call === "SELL" ? hai.dnPct : hai.upPct;
    setT("itcof-call", `${hai.call === "BUY" ? "🟢 BUY" : (hai.call === "SELL" ? "🔴 SELL" : "🟡 WAIT")} (${dirPct}%)`, hai.call === "BUY" ? "text-green" : (hai.call === "SELL" ? "text-red" : "text-amber"));
    setT("itcof-ict", `${(ict.mss || "---").replace("_", " ")} • ${ict.zone || "---"} (${ict.pctInRange ?? "--"}%)`, ict.mss === "BULLISH_MSS" ? "text-green" : (ict.mss === "BEARISH_MSS" ? "text-red" : "text-cyan"));
    const dSign = Number(of.barDelta || 0) >= 0 ? "+" : "";
    const cSign = Number(of.cvd || 0) >= 0 ? "+" : "";
    setT("itcof-of", `BUY ${buyPct.toFixed(0)}% / SELL ${sellPct.toFixed(0)}% • CVD ${cSign}${of.cvd ?? 0} (${of.cvdTrend || "---"})`, buyPct >= 55 ? "text-green" : (sellPct >= 55 ? "text-red" : "text-amber"));
    setT("itcof-levels", `BSL ${Number(ict.bsl || 0).toFixed(2)} | SSL ${Number(ict.ssl || 0).toFixed(2)} | POC ${Number(of.poc || 0).toFixed(2)}`);
    setT("itcof-summary", `${hai.summaryKm} • ${hai.flowTag || ""}`);

    const ictEl = document.getElementById("itcof-ict-details");
    if (ictEl) {
      ictEl.innerHTML = [
        `<div><b>Killzone:</b> ${ict.killzone?.name || "---"} (${ict.killzone?.active ? "ACTIVE" : "OFF"})</div>`,
        `<div><b>Sweep:</b> ${(ict.sweep || "NONE").replace("_", " ")} | <b>Score:</b> ${a.institutionalScore ?? "--"}/100</div>`,
        `<div><b>Bull FVG / OB:</b> <span class="text-green">${bullFvgTxt}</span></div>`,
        `<div><b>Bear FVG / OB:</b> <span class="text-red">${bearFvgTxt}</span></div>`,
        `<div><b>PDH / PDL:</b> ${kl.pdh ? `${Number(kl.pdh).toFixed(2)} / ${Number(kl.pdl).toFixed(2)}` : "---"} | <b>Asia:</b> ${kl.asiaHigh ? `${Number(kl.asiaHigh).toFixed(2)} / ${Number(kl.asiaLow).toFixed(2)}` : "---"}</div>`
      ].join("");
    }
    const ofEl = document.getElementById("itcof-of-details");
    if (ofEl) {
      ofEl.innerHTML = [
        `<div><b>Tape Bias:</b> ${of.tapeBias || "BALANCED"} | <b>Speed:</b> ${of.tapeSpeed || 0} t/m</div>`,
        `<div><b>Bar Delta / CVD:</b> ${dSign}${of.barDelta ?? 0} / ${cSign}${of.cvd ?? 0} | <b>Div:</b> ${of.cvdDiv || "NONE"}</div>`,
        `<div><b>Absorption:</b> ${of.absorption || "NONE"} | <b>VA Pos:</b> ${of.vaPos || "---"}</div>`,
        `<div><b>POC:</b> ${of.poc ? Number(of.poc).toFixed(2) : "---"} | <b>VAH / VAL:</b> ${of.vah && of.val ? `${Number(of.vah).toFixed(2)} / ${Number(of.val).toFixed(2)}` : "---"}</div>`,
        `<div><b>Live Tick Flow:</b> ${hai.flowTag || "---"}</div>`
      ].join("");
    }

    const cvs = document.getElementById("itcof-canvas");
    if (!cvs || !candles.length) return;
    const rect = cvs.parentElement.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(300, Math.floor(rect.width - 8));
    const H = 360;
    const tw = Math.floor(W * dpr), th = Math.floor(H * dpr);
    if (cvs.width !== tw) cvs.width = tw;
    if (cvs.height !== th) cvs.height = th;
    cvs.style.width = `${W}px`;
    cvs.style.height = `${H}px`;
    const ctx = cvs.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padL = 16, padR = 76, padT = 18, padB = 24;
    const plotW = Math.max(120, W - padL - padR);
    const plotH = Math.max(120, H - padT - padB);
    let pMin = Infinity, pMax = -Infinity;
    for (const c of candles) {
      if (c.l < pMin) pMin = c.l;
      if (c.h > pMax) pMax = c.h;
    }
    for (const lv of [ict.bsl, ict.ssl, of.poc, of.vah, of.val]) {
      const n = Number(lv);
      if (Number.isFinite(n) && n > 0 && Math.abs(n - curPrice) < curPrice * 0.08) {
        if (n < pMin) pMin = n;
        if (n > pMax) pMax = n;
      }
    }
    if (!Number.isFinite(pMin) || pMax <= pMin) { pMin = curPrice - 5; pMax = curPrice + 5; }
    const padP = Math.max(0.5, (pMax - pMin) * 0.08);
    pMin -= padP; pMax += padP;
    const yOf = (px) => padT + ((pMax - px) / (pMax - pMin)) * plotH;

    ctx.fillStyle = "#060b16";
    ctx.fillRect(0, 0, W, H);

    // Draw FVG zones across chart
    for (const fvg of ict.activeFvgs || []) {
      const yTop = yOf(fvg.top), yBot = yOf(fvg.bottom);
      if (yBot < padT || yTop > padT + plotH) continue;
      ctx.fillStyle = fvg.side === "BULL" ? "rgba(16, 185, 129, 0.16)" : "rgba(239, 68, 68, 0.16)";
      ctx.fillRect(padL, yTop, plotW, Math.max(3, yBot - yTop));
      ctx.fillStyle = fvg.side === "BULL" ? "#6ee7b7" : "#fca5a5";
      ctx.font = "bold 10px Inter, sans-serif";
      ctx.fillText(`${fvg.side} FVG`, padL + 6, Math.max(padT + 10, yTop + 11));
    }

    // Draw horizontal ICT & Volume Profile levels
    const drawLv = (px, color, label, dashed) => {
      const n = Number(px);
      if (!Number.isFinite(n) || n <= 0) return;
      const y = yOf(n);
      if (y < padT || y > padT + plotH) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      if (dashed) ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = color;
      ctx.font = "bold 10px Inter, sans-serif";
      ctx.fillText(`${label} ${n.toFixed(2)}`, padL + plotW + 4, y + 3);
    };
    drawLv(ict.bsl, "#f87171", "BSL", true);
    drawLv(ict.ssl, "#34d399", "SSL", true);
    drawLv(of.poc, "#fbbf24", "POC", false);
    drawLv(of.vah, "#38bdf8", "VAH", true);
    drawLv(of.val, "#38bdf8", "VAL", true);

    // Draw candles
    const cellW = plotW / Math.max(1, candles.length);
    const bodyW = Math.max(2, Math.min(9, cellW * 0.56));
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const cx = padL + (i + 0.5) * cellW;
      const bull = Number(c.c) >= Number(c.o);
      ctx.strokeStyle = bull ? "#10b981" : "#ef4444";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, yOf(c.h));
      ctx.lineTo(cx, yOf(c.l));
      ctx.stroke();
      ctx.fillStyle = bull ? "#10b981" : "#ef4444";
      ctx.fillRect(cx - bodyW * 0.5, Math.min(yOf(c.o), yOf(c.c)), bodyW, Math.max(1.5, Math.abs(yOf(c.c) - yOf(c.o))));
    }

    // Current price line
    if (curPrice > 0) drawLv(curPrice, "#e2e8f0", "NOW", false);
  }

  function openItcOrderFlowStudio() {
    const tabBtn = document.querySelector('.tab-btn[data-tab="itcof"]');
    if (tabBtn) tabBtn.click();
    const pane = document.getElementById("tab-itcof");
    if (pane) pane.classList.add("math31-fullscreen");
    renderItcOrderFlowStudio();
  }
  document.getElementById("btn-open-itcof")?.addEventListener("click", openItcOrderFlowStudio);
  document.querySelector('.tab-btn[data-tab="itcof"]')?.addEventListener("click", () => {
    setTimeout(renderItcOrderFlowStudio, 30);
  });
  document.getElementById("btn-itcof-refresh")?.addEventListener("click", renderItcOrderFlowStudio);
  document.getElementById("btn-itcof-expand")?.addEventListener("click", () => {
    const pane = document.getElementById("tab-itcof");
    if (pane) pane.classList.toggle("math31-fullscreen");
    renderItcOrderFlowStudio();
  });
  document.getElementById("btn-itcof-close")?.addEventListener("click", () => {
    const pane = document.getElementById("tab-itcof");
    if (pane) pane.classList.remove("math31-fullscreen");
  });

  function openBeaconHeatmapStudio() {
    const tabBtn = document.querySelector('.tab-btn[data-tab="beaconhm"]');
    if (tabBtn) tabBtn.click();
    const pane = document.getElementById("tab-beaconhm");
    if (pane) pane.classList.add("math31-fullscreen");
    drawBeaconHeatmapCanvas(state.liqMap);
    fetchLiqHeatmap(false);
  }
  document.getElementById("btn-open-beaconhm")?.addEventListener("click", openBeaconHeatmapStudio);
  document.getElementById("btn-beaconhm-refresh")?.addEventListener("click", () => fetchLiqHeatmap(true));
  document.getElementById("btn-beaconhm-expand")?.addEventListener("click", () => {
    const pane = document.getElementById("tab-beaconhm");
    if (pane) pane.classList.toggle("math31-fullscreen");
    drawBeaconHeatmapCanvas(state.liqMap);
  });
  document.getElementById("btn-beaconhm-close")?.addEventListener("click", () => {
    const pane = document.getElementById("tab-beaconhm");
    if (pane) pane.classList.remove("math31-fullscreen");
  });
  document.getElementById("btn-hm1-beacon")?.addEventListener("click", () => {
    state.hmBeaconMode = state.hmBeaconMode === false ? true : false;
    const btn = document.getElementById("btn-hm1-beacon");
    if (btn) {
      btn.classList.toggle("active", state.hmBeaconMode !== false);
      btn.textContent = state.hmBeaconMode !== false ? "🎯 បង្គោលមុន: ON" : "🎯 បង្គោលមុន: OFF";
    }
    if (state.chartMode === "heatmap-only") renderPureHeatmapOnlyPane();
  });
  document.getElementById("btn-open-liqmap")?.addEventListener("click", () => openLiqMapStudio("XAUUSD"));
  document.getElementById("btn-liq-mini-full")?.addEventListener("click", () => openLiqMapStudio());
  document.getElementById("liq-mini-canvas")?.addEventListener("click", () => openLiqMapStudio());
  document.getElementById("btn-tv-hm-studio")?.addEventListener("click", () => openLiqMapStudio());
  document.querySelector('.tab-btn[data-tab="liqmap"]')?.addEventListener("click", () => {
    fetchLiqHeatmap(false);
  });
  document.getElementById("btn-liq-refresh")?.addEventListener("click", () => fetchLiqHeatmap(true));
  document.getElementById("btn-liq-expand")?.addEventListener("click", () => toggleLiqMapFullscreen());
  document.getElementById("btn-liq-close")?.addEventListener("click", () => toggleLiqMapFullscreen(false));
  document.getElementById("liq-sym-group")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-lsym]");
    if (!btn) return;
    document.querySelectorAll("#liq-sym-group [data-lsym]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.liqSymbol = btn.dataset.lsym || "XAUUSD";
    syncOriginalHeatmapLinks();
    fetchLiqHeatmap(false);
  });
  document.getElementById("liq-tf-group")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-ltf]");
    if (!btn) return;
    document.querySelectorAll("#liq-tf-group [data-ltf]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.liqTf = btn.dataset.ltf || "M15";
    fetchLiqHeatmap(false);
  });
  function syncHeatmapPaletteAndBalloonUI() {
    const palNames = { viridis: "Viridis", plasma: "Plasma", bookmap: "Bookmap", inferno: "Inferno" };
    document.querySelectorAll("#liq-pal-group [data-lpal]").forEach((b) => {
      b.classList.toggle("active", b.dataset.lpal === state.liqPalette);
    });
    const b1 = document.getElementById("btn-hm1-pal");
    if (b1) b1.textContent = `🎨 ${palNames[state.liqPalette] || "Viridis"}`;
    const on = state.liqBalloons !== false;
    const bub1 = document.getElementById("btn-hm1-bub");
    if (bub1) {
      bub1.textContent = on ? "🎈 បាឡុង: ON" : "🎈 បាឡុង: OFF";
      bub1.classList.toggle("active", on);
    }
    const bub2 = document.getElementById("btn-liq-bub-tog");
    if (bub2) {
      bub2.textContent = on ? "🎈 Balloons: ON" : "🎈 Balloons: OFF";
      bub2.className = `close-btn ${on ? "text-green" : "text-muted"}`;
    }
  }

  document.getElementById("liq-pal-group")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-lpal]");
    if (!btn) return;
    state.liqPalette = btn.dataset.lpal || "viridis";
    syncHeatmapPaletteAndBalloonUI();
    if (state.liqMap) drawLiqHeatmapCanvas(state.liqMap);
    renderPureHeatmapOnlyPane();
  });
  document.getElementById("btn-liq-bub-tog")?.addEventListener("click", () => {
    state.liqBalloons = !(state.liqBalloons !== false);
    syncHeatmapPaletteAndBalloonUI();
    if (state.liqMap) drawLiqHeatmapCanvas(state.liqMap);
    renderPureHeatmapOnlyPane();
  });
  document.getElementById("btn-liq-tg")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-liq-tg");
    if (btn) btn.disabled = true;
    try {
      const qAsk = `/liq ${state.liqSymbol === "BTCUSD" ? "btc " : ""}${(state.liqTf || "M15").toLowerCase()}`;
      const res = await fetch("/api/telegram/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: qAsk, sendToTelegram: true }),
      });
      const d = await res.json().catch(() => ({}));
      addLog(d.ok ? "Sent Gold Liquidation Heatmap to Telegram!" : (d.error || "Telegram send failed"), d.ok ? "ok" : "err");
    } catch (_) {}
    if (btn) btn.disabled = false;
  });

  function zoomLiqHeatmap(dir) {
    const d = state.liqMap || buildFallbackLiqFromMarket(state.market);
    const total = Math.max(16, (d?.candles || []).length || 60);
    if (dir === 0) {
      state.liqViewBars = null;
      state.liqPanOffset = 0;
      state.liqPriceZoom = 1.0;
    } else if (dir > 0) {
      const curBars = Number(state.liqViewBars || total);
      state.liqViewBars = Math.max(16, Math.round(curBars * 0.78));
      state.liqPriceZoom = Math.min(3.5, Number(state.liqPriceZoom || 1.0) * 1.14);
    } else {
      const curBars = Number(state.liqViewBars || total);
      const nxt = Math.min(total, Math.round(curBars * 1.25));
      state.liqViewBars = nxt >= total ? null : nxt;
      state.liqPriceZoom = Math.max(0.65, Number(state.liqPriceZoom || 1.0) / 1.14);
    }
    if (state.liqMap) drawLiqHeatmapCanvas(state.liqMap);
    renderPureHeatmapOnlyPane();
  }

  function bindHeatmapZoomPan(cvsEl, tipEl, getD, redrawFn) {
    if (!cvsEl) return;
    cvsEl.addEventListener("wheel", (e) => {
      e.preventDefault();
      zoomLiqHeatmap(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
    cvsEl.addEventListener("mousedown", (e) => {
      state.liqIsDragging = true;
      state.liqDragStartX = e.clientX;
      state.liqDragStartPan = Number(state.liqPanOffset || 0);
    });
    window.addEventListener("mouseup", () => {
      state.liqIsDragging = false;
    });
    cvsEl.addEventListener("mousemove", (e) => {
      const d = getD();
      if (!d || !Array.isArray(d.rows)) return;
      const rect = cvsEl.getBoundingClientRect();
      if (state.liqIsDragging) {
        const total = Math.max(1, (d.candles || []).length);
        const vis = Math.max(16, Math.min(total, Number(state.liqViewBars || total)));
        const plotW = Math.max(80, rect.width - 146);
        const deltaBars = Math.round(((e.clientX - state.liqDragStartX) / plotW) * vis);
        state.liqPanOffset = Math.max(0, Math.min(total - vis, state.liqDragStartPan + deltaBars));
        redrawFn(null);
        if (tipEl) tipEl.classList.add("hidden");
        return;
      }
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      redrawFn({ x, y });
      const padT = 18, padB = 26, H = Math.max(260, rect.height);
      const plotH = H - padT - padB;
      const pMin = Number(state.lastLiqView?.pMin ?? d.priceMin);
      const pMax = Number(state.lastLiqView?.pMax ?? d.priceMax);
      const px = pMax - ((y - padT) / plotH) * (pMax - pMin);
      const row = d.rows.find((r) => px >= r.low && px <= r.high);
      if (tipEl && row && y >= padT && y <= padT + plotH) {
        tipEl.classList.remove("hidden");
        tipEl.style.left = `${Math.min(rect.width - 210, Math.max(40, x + 12))}px`;
        tipEl.style.top = `${Math.max(8, y - 34)}px`;
        const sLbl = row.side === "SHORT_LIQ" ? "🔴 SHORT LIQ (លើ)" : "🟢 LONG LIQ (ក្រោម)";
        tipEl.innerHTML = `<strong>${sLbl}</strong><br>$${Number(row.mid).toFixed(2)} | Heat ${row.heatPct}% (~$${Number(row.estLiqUsdM).toFixed(1)}M)<br>${escapeHtml(row.label)}`;
      } else if (tipEl) {
        tipEl.classList.add("hidden");
      }
    });
    cvsEl.addEventListener("mouseleave", () => {
      if (tipEl) tipEl.classList.add("hidden");
      redrawFn(null);
    });
  }

  const liqCanvasEl = document.getElementById("liqmap-canvas");
  const liqTipEl = document.getElementById("liqmap-tooltip");
  bindHeatmapZoomPan(liqCanvasEl, liqTipEl, () => state.liqMap, (pt) => { if (state.liqMap) drawLiqHeatmapCanvas(state.liqMap, pt); });
  window.addEventListener("resize", () => {
    if (state.liqMap && document.getElementById("tab-liqmap")?.classList.contains("active")) {
      drawLiqHeatmapCanvas(state.liqMap);
    }
    if (state.chartMode === "heatmap-only") renderPureHeatmapOnlyPane();
  });

  const hmOnlyCvs = document.getElementById("hm-only-canvas");
  const hmOnlyTip = document.getElementById("hm-only-tooltip");
  bindHeatmapZoomPan(hmOnlyCvs, hmOnlyTip, () => state.liqMap || buildFallbackLiqFromMarket(state.market), (pt) => renderPureHeatmapOnlyPane(pt));
  document.getElementById("btn-hm1-zin")?.addEventListener("click", () => zoomLiqHeatmap(1));
  document.getElementById("btn-hm1-zout")?.addEventListener("click", () => zoomLiqHeatmap(-1));
  document.getElementById("btn-hm1-zreset")?.addEventListener("click", () => zoomLiqHeatmap(0));
  document.getElementById("btn-liq-zin")?.addEventListener("click", () => zoomLiqHeatmap(1));
  document.getElementById("btn-liq-zout")?.addEventListener("click", () => zoomLiqHeatmap(-1));
  document.getElementById("btn-liq-zreset")?.addEventListener("click", () => zoomLiqHeatmap(0));
  document.getElementById("btn-hm1-tall")?.addEventListener("click", (e) => {
    const wrap = document.getElementById("heatmap-only-wrap");
    if (!wrap) return;
    const isTall = wrap.classList.toggle("hm-tall");
    e.currentTarget.classList.toggle("active", isTall);
    e.currentTarget.textContent = isTall ? "🗗 បង្រួម" : "⛶ ពង្រីក";
    renderPureHeatmapOnlyPane();
  });
  document.getElementById("btn-hm1-pal")?.addEventListener("click", () => {
    const order = ["viridis", "plasma", "bookmap", "inferno"];
    const idx = order.indexOf(state.liqPalette || "viridis");
    state.liqPalette = order[(idx + 1) % order.length];
    syncHeatmapPaletteAndBalloonUI();
    renderPureHeatmapOnlyPane();
    if (state.liqMap) drawLiqHeatmapCanvas(state.liqMap);
  });
  document.getElementById("btn-hm1-bub")?.addEventListener("click", () => {
    state.liqBalloons = !(state.liqBalloons !== false);
    syncHeatmapPaletteAndBalloonUI();
    renderPureHeatmapOnlyPane();
    if (state.liqMap) drawLiqHeatmapCanvas(state.liqMap);
  });
  document.getElementById("btn-hm1-refresh")?.addEventListener("click", () => fetchLiqHeatmap(true));
  document.getElementById("btn-tv-hm-overlay")?.addEventListener("click", () => {
    state.tvHmOverlay = state.tvHmOverlay === false ? true : false;
    const btn = document.getElementById("btn-tv-hm-overlay");
    if (btn) {
      btn.classList.toggle("active", state.tvHmOverlay !== false);
      btn.textContent = state.tvHmOverlay !== false ? "🔥 Heatmap TV: ON" : "🔥 Heatmap TV: OFF";
    }
    drawTvHeatmapOverlay();
  });
  function toggleTickHeatmapMode() {
    state.tickHeatmapMode = state.tickHeatmapMode === false ? true : false;
    const on = state.tickHeatmapMode !== false;
    const b1 = document.getElementById("btn-hm1-tick");
    const b2 = document.getElementById("btn-liq-tick-tog");
    if (b1) { b1.classList.toggle("active", on); b1.textContent = on ? "⚡ Tick Setup: ON" : "⚡ Tick Setup: OFF"; }
    if (b2) { b2.classList.toggle("active", on); b2.textContent = on ? "⚡ Tick Setup: ON" : "⚡ Tick Setup: OFF"; }
    if (state.liqMap) drawLiqHeatmapCanvas(state.liqMap);
    if (state.chartMode === "heatmap-only") renderPureHeatmapOnlyPane();
  }
  document.getElementById("btn-hm1-tick")?.addEventListener("click", toggleTickHeatmapMode);
  document.getElementById("btn-liq-tick-tog")?.addEventListener("click", toggleTickHeatmapMode);
  document.getElementById("btn-hm1-full")?.addEventListener("click", openLiqMapStudio);
  function getCoinAnkOriginalUrl() {
    const sym = (state.liqSymbol || state.activeSymbol || "XAUUSD").toUpperCase();
    const pair = sym === "ETHUSD" ? "ETHUSDT" : "XAUUSDT";
    return `https://coinank.com/liqHeatMap/Binance/${pair}`;
  }
  function syncOriginalHeatmapLinks() {
    const url = getCoinAnkOriginalUrl();
    const ext1 = document.getElementById("btn-hm1-orig-ext");
    const ext2 = document.getElementById("btn-liq-orig-ext");
    if (ext1) ext1.href = url;
    if (ext2) ext2.href = url;
    const f1 = document.getElementById("hm-orig-iframe");
    if (f1 && !document.getElementById("hm-orig-frame-wrap")?.classList.contains("hidden") && f1.src !== url) f1.src = url;
    const f2 = document.getElementById("liq-orig-iframe");
    if (f2 && !f2.classList.contains("hidden") && f2.src !== url) f2.src = url;
  }
  document.getElementById("btn-hm1-orig")?.addEventListener("click", () => {
    const btn = document.getElementById("btn-hm1-orig");
    const cvs = document.getElementById("hm-only-canvas");
    const wrap = document.getElementById("hm-orig-frame-wrap");
    const ifr = document.getElementById("hm-orig-iframe");
    if (!wrap || !cvs || !ifr) return;
    const showOrig = wrap.classList.contains("hidden");
    wrap.classList.toggle("hidden", !showOrig);
    wrap.style.display = showOrig ? "flex" : "none";
    cvs.classList.toggle("hidden", showOrig);
    if (btn) {
      btn.classList.toggle("active", showOrig);
      btn.textContent = showOrig ? "🔥 Pro Heatmap" : "🌐 Original Live";
    }
    if (showOrig) {
      const url = getCoinAnkOriginalUrl();
      if (ifr.src !== url) ifr.src = url;
      syncOriginalHeatmapLinks();
    } else {
      renderPureHeatmapOnlyPane();
    }
  });
  document.getElementById("btn-liq-orig-toggle")?.addEventListener("click", () => {
    const btn = document.getElementById("btn-liq-orig-toggle");
    const cvs = document.getElementById("liqmap-canvas");
    const ifr = document.getElementById("liq-orig-iframe");
    if (!ifr || !cvs) return;
    const showOrig = ifr.classList.contains("hidden");
    ifr.classList.toggle("hidden", !showOrig);
    cvs.classList.toggle("hidden", showOrig);
    if (btn) {
      btn.classList.toggle("active", showOrig);
      btn.textContent = showOrig ? "🔥 Pro Heatmap" : "🌐 Original Live";
    }
    if (showOrig) {
      const url = getCoinAnkOriginalUrl();
      if (ifr.src !== url) ifr.src = url;
      syncOriginalHeatmapLinks();
    } else if (state.liqMap) {
      drawLiqHeatmapCanvas(state.liqMap);
    }
  });
  document.getElementById("btn-allai-big-buy")?.addEventListener("click", () => {
    toggleAllAiFullscreen(false);
    stageOrder("BUY");
  });
  document.getElementById("btn-allai-big-sell")?.addEventListener("click", () => {
    toggleAllAiFullscreen(false);
    stageOrder("SELL");
  });
  document.getElementById("btn-allai-big-tg")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-allai-big-tg");
    if (btn) btn.disabled = true;
    try {
      const symAsk = state.activeSymbol === "BTCUSD" ? "/allai btc" : "/allai";
      const res = await fetch("/api/telegram/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: symAsk, sendToTelegram: true }),
      });
      const d = await res.json().catch(() => ({}));
      addLog(d.ok ? "Sent ALL-AI Pre-Move + Gold Tricks to Telegram!" : (d.error || "Telegram send failed"), d.ok ? "ok" : "err");
    } catch (_) {}
    if (btn) btn.disabled = false;
  });
  document.getElementById("btn-ai-stage-buy")?.addEventListener("click", () => stageOrder("BUY"));
  document.getElementById("btn-ai-stage-sell")?.addEventListener("click", () => stageOrder("SELL"));
  document.getElementById("btn-ai-send-tg")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-ai-send-tg");
    if (btn) btn.disabled = true;
    try {
      const symAsk = state.activeSymbol === "BTCUSD" ? "/ai btc" : "/ai";
      const res = await fetch("/api/telegram/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: symAsk, sendToTelegram: true }),
      });
      const d = await res.json().catch(() => ({}));
      addLog(d.ok ? "Sent AI Dual UP/DOWN Signal to Telegram!" : (d.error || "Telegram send failed"), d.ok ? "ok" : "err");
    } catch (_) {}
    if (btn) btn.disabled = false;
  });
  document.getElementById("btn-allai-tg")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-allai-tg");
    if (btn) btn.disabled = true;
    try {
      const symAsk = state.activeSymbol === "BTCUSD" ? "/allai btc" : "/allai";
      const res = await fetch("/api/telegram/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: symAsk, sendToTelegram: true }),
      });
      const d = await res.json().catch(() => ({}));
      addLog(d.ok ? "Sent ALL-AI Pre-Move + Gold Tricks to Telegram!" : (d.error || "Telegram send failed"), d.ok ? "ok" : "err");
    } catch (_) {}
    if (btn) btn.disabled = false;
  });

  document.getElementById("btn-open-btcstudio")?.addEventListener("click", () => {
    const tabBtn = document.querySelector('.tab-btn[data-tab="btcpro"]');
    if (tabBtn) tabBtn.click();
    toggleBtcProFullscreen(true);
    fetchCryptoBtcAnalytics(true);
  });
  document.getElementById("btn-btc-open-studio")?.addEventListener("click", () => {
    const tabBtn = document.querySelector('.tab-btn[data-tab="btcpro"]');
    if (tabBtn) tabBtn.click();
    toggleBtcProFullscreen(true);
    fetchCryptoBtcAnalytics(true);
  });
  document.getElementById("btn-btcpro-tg")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-btcpro-tg");
    if (btn) btn.disabled = true;
    try {
      const res = await fetch("/api/telegram/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: "/btcmath", sendToTelegram: true }),
      });
      const d = await res.json().catch(() => ({}));
      addLog(d.ok ? "Sent Crypto BTC 12-Math Report to Telegram!" : (d.error || "Telegram send failed"), d.ok ? "ok" : "err");
    } catch (_) {}
    if (btn) btn.disabled = false;
  });
  document.getElementById("btcpro-filter-group")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-bpcat]");
    if (!btn) return;
    document.querySelectorAll("#btcpro-filter-group .seg-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.btcProCatFilter = btn.dataset.bpcat || "ALL";
    if (state.cryptoBtc) renderCryptoBtcStudio(state.cryptoBtc);
  });
  document.querySelectorAll("[data-bppreset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = btn.dataset.bppreset;
      const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(v); };
      if (p === "safe") { setV("bp-in-lev", 2); setV("bp-in-slpct", 2.0); setV("bp-in-tppct", 6.0); }
      else if (p === "bal") { setV("bp-in-lev", 5); setV("bp-in-slpct", 2.0); setV("bp-in-tppct", 5.0); }
      else if (p === "sniper") { setV("bp-in-lev", 10); setV("bp-in-slpct", 1.2); setV("bp-in-tppct", 4.0); }
      recalcBtcCryptoCalc();
    });
  });
  document.getElementById("btn-bp-ai-refresh")?.addEventListener("click", () => fetchBtcLiveAi(true));
  document.getElementById("btn-btcpro-refresh")?.addEventListener("click", () => fetchCryptoBtcAnalytics(true));
  document.getElementById("btn-btcpro-chart")?.addEventListener("click", () => {
    toggleBtcProFullscreen(false);
    switchTerminalSymbol("BTCUSD");
  });
  document.getElementById("btn-btcpro-expand")?.addEventListener("click", () => toggleBtcProFullscreen());
  document.getElementById("btn-btcpro-close")?.addEventListener("click", () => toggleBtcProFullscreen(false));
  ["bp-in-cap", "bp-in-side", "bp-in-lev", "bp-in-slpct", "bp-in-tppct", "bp-in-dca", "bp-in-months", "bp-in-khr"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", recalcBtcCryptoCalc);
    document.getElementById(id)?.addEventListener("change", recalcBtcCryptoCalc);
  });
  document.getElementById("btcpro-coins-tbody")?.addEventListener("click", (e) => {
    const proBtn = e.target.closest("[data-bp-pro]");
    if (proBtn) {
      toggleBtcProFullscreen(false);
      switchTerminalSymbol("BTCUSD");
      return;
    }
    const tvBtn = e.target.closest("[data-bp-tv]");
    if (tvBtn) {
      toggleBtcProFullscreen(false);
      switchTradingViewSymbol(tvBtn.dataset.bpTv, tvBtn.dataset.bpLbl || "CRYPTO");
    }
  });

  if (els.btnOpenMath31) {
    els.btnOpenMath31.addEventListener("click", () => {
      const tabBtn = document.querySelector('.tab-btn[data-tab="math31"]');
      if (tabBtn) tabBtn.click();
      toggleMath31Fullscreen(true);
      renderMath31Studio();
    });
  }
  document.getElementById("btn-m31-expand")?.addEventListener("click", () => toggleMath31Fullscreen());
  document.getElementById("btn-m31-close")?.addEventListener("click", () => toggleMath31Fullscreen(false));
  document.getElementById("m31-filter-group")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-mcat]");
    if (!btn) return;
    document.querySelectorAll("#m31-filter-group .seg-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.mathCatFilter = btn.dataset.mcat || "ALL";
    renderMath31Studio();
  });
  ["m31-in-cap", "m31-in-lot", "m31-in-comm", "m31-in-tax", "m31-in-khr", "m31-in-months"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", recalcMath31Inputs);
  });

  function wsSignalCls(sig) {
    const u = String(sig || "").toUpperCase();
    if (u.includes("STRONG BUY")) return "badge-green";
    if (u.includes("BUY")) return "badge-green";
    if (u.includes("STRONG SELL")) return "badge-red";
    if (u.includes("SELL")) return "badge-red";
    return "badge-amber";
  }

  function wsCellSpan(sig) {
    const u = String(sig || "---").toUpperCase();
    const cls = u.includes("BUY") ? "ws-sb" : (u.includes("SELL") ? "ws-ss" : "ws-n");
    const shortLbl = u.replace("STRONG BUY", "S.BUY").replace("STRONG SELL", "S.SELL").replace("NEUTRAL", "NEUT");
    return `<span class="${cls}"><strong>${escapeHtml(shortLbl)}</strong></span>`;
  }

  function renderWebSignals(ws) {
    if (!ws) return;
    const verdict = ws.consensusVerdict || "NEUTRAL";
    if (els.wsVerdictBadge) {
      els.wsVerdictBadge.textContent = `${verdict} (${ws.sourceCount || 0})`;
      els.wsVerdictBadge.className = `badge ${wsSignalCls(verdict)}`;
    }
    if (els.tabWsBadge) {
      els.tabWsBadge.textContent = verdict.replace("NEUTRAL / MIXED", "MIX").replace("STRONG ", "S.");
    }
    if (els.wsBuyPct) els.wsBuyPct.textContent = `BUY ${Number(ws.buyPct ?? 50).toFixed(0)}% (${ws.buyVotes ?? 0})`;
    if (els.wsSellPct) els.wsSellPct.textContent = `SELL ${Number(ws.sellPct ?? 50).toFixed(0)}% (${ws.sellVotes ?? 0})`;
    if (els.wsBarBuy) els.wsBarBuy.style.width = `${Math.max(8, Math.min(92, Number(ws.buyPct ?? 50)))}%`;

    const oanda = (ws.tvGold || []).find((x) => x.source === "OANDA:XAUUSD") || (ws.tvGold || [])[0];
    if (els.wsTvTfs && oanda && oanda.tfs) {
      const tfKeys = ["M1", "M5", "M15", "H1", "H4"];
      els.wsTvTfs.innerHTML = tfKeys
        .map((k) => {
          const val = String(oanda.tfs[k] || "NEUTRAL");
          const cls = val.includes("BUY") ? "ws-sb" : (val.includes("SELL") ? "ws-ss" : "ws-n");
          const shortV = val.replace("STRONG BUY", "S.BUY").replace("STRONG SELL", "S.SELL").replace("NEUTRAL", "NEUT");
          return `<div class="ws-tf-cell"><span>TV ${k}</span><strong class="${cls}">${escapeHtml(shortV)}</strong></div>`;
        })
        .join("");
    }
    if (els.wsMedian) els.wsMedian.textContent = ws.medianWebGoldPrice ? `$${Number(ws.medianWebGoldPrice).toFixed(2)}` : "---";
    if (els.wsSwissquote) {
      const sq = ws.swissquote;
      els.wsSwissquote.textContent = sq ? `${Number(sq.bid).toFixed(2)}/${Number(sq.ask).toFixed(2)} ($${Number(sq.spreadUSD).toFixed(2)})` : "---";
    }
    if (els.wsGld) {
      const g = ws.gldEtf;
      els.wsGld.textContent = g ? `$${Number(g.price).toFixed(2)} (${g.chgPct >= 0 ? "+" : ""}${Number(g.chgPct).toFixed(2)}%)` : "---";
      els.wsGld.className = g && g.chgPct > 0 ? "text-green" : (g && g.chgPct < 0 ? "text-red" : "");
    }
    if (els.wsFng) {
      const f = ws.fearAndGreed;
      els.wsFng.textContent = f ? `${f.value} (${f.label})` : "---";
      els.wsFng.className = f && f.value <= 25 ? "text-red" : (f && f.value >= 70 ? "text-green" : "text-amber");
    }
    if (els.wsCountPill) {
      els.wsCountPill.textContent = `${ws.sourceCount || 0} EXTERNAL SOURCES LIVE`;
      els.wsCountPill.className = "badge badge-green";
    }
    if (els.wsTabConsensus) {
      els.wsTabConsensus.textContent = `Consensus: ${verdict} • Buy ${ws.buyPct ?? 50}% vs Sell ${ws.sellPct ?? 50}% • Median Gold $${ws.medianWebGoldPrice ?? "---"}`;
    }
    if (els.wsTbody && Array.isArray(ws.allRows)) {
      els.wsTbody.innerHTML = ws.allRows
        .map((r) => {
          const pxTxt = r.price != null ? `$${Number(r.price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "---";
          const chg = Number(r.chgPct || 0);
          const chgCls = chg > 0 ? "text-green" : (chg < 0 ? "text-red" : "text-muted");
          const chgTxt = r.price != null ? `${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%` : "---";
          const tfs = r.tfs || {};
          const rsiAdx = (r.rsi != null || r.adx != null) ? `${r.rsi ?? "--"} / ${r.adx ?? "--"}` : "---";
          return `
            <tr>
              <td><strong>${escapeHtml(r.website || "---")}</strong></td>
              <td><div>${escapeHtml(r.source || "---")}</div><div class="scan-pair-sub">${escapeHtml(r.asset || "")}</div></td>
              <td class="mono"><div>${pxTxt}</div><div class="scan-pair-sub ${chgCls}">${chgTxt}</div></td>
              <td>${wsCellSpan(r.maSignal)}</td>
              <td>${wsCellSpan(r.oscSignal)}</td>
              <td>${wsCellSpan(tfs.M1)}</td>
              <td>${wsCellSpan(tfs.M5)}</td>
              <td>${wsCellSpan(tfs.M15)}</td>
              <td>${wsCellSpan(tfs.H1)}</td>
              <td>${wsCellSpan(tfs.H4)}</td>
              <td class="mono">${escapeHtml(rsiAdx)}</td>
              <td><span class="badge ${wsSignalCls(r.signal)}">${escapeHtml(r.signal || "---")}</span></td>
            </tr>
          `;
        })
        .join("");
    }
  }

  async function fetchWebSignals(force = false) {
    try {
      const q = force ? "?force=1" : "";
      const res = await fetch(`/api/web_signals${q}`);
      if (!res.ok) return;
      const d = await res.json();
      renderWebSignals(d);
    } catch (_) {}
  }

  const openWebSigTab = () => {
    const tabBtn = document.querySelector('.tab-btn[data-tab="websignals"]');
    if (tabBtn) tabBtn.click();
    document.querySelector(".ledger-panel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    fetchWebSignals(false);
  };
  els.btnOpenWebSig?.addEventListener("click", openWebSigTab);
  document.getElementById("btn-ws-open-tab")?.addEventListener("click", openWebSigTab);
  document.getElementById("btn-ws-refresh")?.addEventListener("click", () => {
    const b = document.getElementById("btn-ws-refresh");
    if (b) b.textContent = "កំពុងទាញ...";
    fetchWebSignals(true).finally(() => {
      if (b) b.innerHTML = "&#x21bb; ទាញទិន្នន័យ Web ថ្មី";
    });
  });

  async function fetchEthLiveNews(force = false) {
    const badge = document.getElementById("eth-news-badge");
    const metEl = document.getElementById("eth-news-metrics");
    const listEl = document.getElementById("eth-news-list");
    if (!metEl || !listEl) return;
    let d = null;
    try {
      const res = await fetch(`/api/eth_live_news?force=${force ? 1 : 0}`);
      if (res.ok) {
        const j = await res.json();
        if (j && j.symbol === "ETHUSD" && Array.isArray(j.headlines)) d = j;
      }
    } catch (_) {}
    if (!d) {
      try {
        const [tRes, nRes] = await Promise.all([
          fetch("https://api.binance.com/api/v3/ticker/24hr?symbol=ETHUSDT"),
          fetch("https://min-api.cryptocompare.com/data/v2/news/?categories=ETH,Ethereum&lang=EN"),
        ]);
        const t24 = tRes.ok ? await tRes.json() : {};
        const cc = nRes.ok ? await nRes.json() : {};
        const px = Number(t24.lastPrice || state.market?.macro?.ethSpot || 3200);
        const chg = Number(t24.priceChangePercent || 0);
        const volM = Number(t24.quoteVolume || 0) / 1e6;
        d = {
          price: px,
          chg24Pct: chg,
          volUsdM: volM,
          fundingPct: 0,
          verdict: chg >= 1 ? "BUY" : (chg <= -1 ? "SELL" : "WAIT"),
          upPct: chg >= 1 ? 62 : (chg <= -1 ? 38 : 50),
          dnPct: chg >= 1 ? 38 : (chg <= -1 ? 62 : 50),
          summaryKm: `⚡ ETH Live $${px.toFixed(2)} (${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%) • Vol $${volM.toFixed(0)}M`,
          headlines: (cc.Data || []).slice(0, 8).map((it) => ({
            title: it.title || "",
            source: it.source_info?.name || it.source || "CryptoNews",
            url: it.url || "#",
            timePP: new Date((it.published_on || 0) * 1000).toTimeString().slice(0, 5),
            impact: "NEUTRAL",
          })),
        };
      } catch (_) {}
    }
    if (!d) return;
    if (badge) {
      badge.textContent = d.verdict === "BUY" ? `🟢 BULL ${d.upPct}%` : (d.verdict === "SELL" ? `🔴 BEAR ${d.dnPct}%` : `🟡 NEUTRAL`);
      badge.className = `badge ${d.verdict === "BUY" ? "badge-green" : (d.verdict === "SELL" ? "badge-red" : "badge-amber")}`;
    }
    metEl.innerHTML =
      `<span class="text-gold">Ξ ETH $${Number(d.price || 0).toFixed(2)}</span> • ` +
      `<span class="${Number(d.chg24Pct) >= 0 ? "text-green" : "text-red"}">${Number(d.chg24Pct) >= 0 ? "+" : ""}${Number(d.chg24Pct || 0).toFixed(2)}%</span> • ` +
      `<span class="text-cyan">Vol $${Number(d.volUsdM || 0).toFixed(0)}M</span> • ` +
      `<span>Fund ${Number(d.fundingPct || 0) >= 0 ? "+" : ""}${Number(d.fundingPct || 0).toFixed(4)}%</span> • ` +
      `<span class="text-amber">${escapeHtml(d.summaryKm || "")}</span>`;
    listEl.innerHTML = (d.headlines || []).length
      ? d.headlines.map((h) => {
          const ic = h.impact === "BULLISH" ? "🟢" : (h.impact === "BEARISH" ? "🔴" : "🟡");
          return `<a href="${escapeHtml(h.url)}" target="_blank" rel="noopener noreferrer" style="display:block;text-decoration:none;background:#0b1120;border:1px solid rgba(56,189,248,0.22);border-radius:6px;padding:6px 8px;color:#e2e8f0;">
            <div style="font-size:10.5px;font-weight:700;line-height:1.35;">${ic} ${escapeHtml(h.title)}</div>
            <div style="font-size:9.5px;color:#94a3b8;margin-top:3px;">${escapeHtml(h.source)} • ${escapeHtml(h.timePP || "")} (PP +07)</div>
          </a>`;
        }).join("")
      : `<div class="muted-small">គ្មានព័ត៌មាន ETH ថ្មីៗ</div>`;
  }

  document.getElementById("btn-eth-news-refresh")?.addEventListener("click", () => fetchEthLiveNews(true));
  if (els.btnOpenNews) {
    els.btnOpenNews.addEventListener("click", () => {
      const tabBtn = document.querySelector('.tab-btn[data-tab="news"]');
      if (tabBtn) tabBtn.click();
      document.querySelector(".ledger-panel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      fetchUsGoldNews(false);
      fetchEthLiveNews(false);
    });
  }
  els.chkHeatmap?.addEventListener("change", drawChart);
  document.getElementById("chk-bubbles")?.addEventListener("change", drawChart);

  if (els.btnTvReset) {
    els.btnTvReset.addEventListener("click", () => switchTradingViewSymbol("OANDA:XAUUSD", "XAUUSD"));
  }

  const scanFilterGrp = document.getElementById("scan-filter-group");
  if (scanFilterGrp) {
    scanFilterGrp.addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      scanFilterGrp.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.scanFilter = btn.dataset.sfilter || "ALL";
      renderScanner();
    });
  }

  const btnScanNow = document.getElementById("btn-scan-now");
  if (btnScanNow) {
    btnScanNow.addEventListener("click", () => {
      btnScanNow.textContent = "Scanning...";
      fetchScanner(true).finally(() => {
        btnScanNow.textContent = "Scan Now";
      });
    });
  }

  if (els.scannerTbody) {
    els.scannerTbody.addEventListener("click", (e) => {
      const proBtn = e.target.closest("[data-pro-sym]");
      if (proBtn) {
        switchTerminalSymbol(proBtn.dataset.proSym);
        return;
      }
      const btn = e.target.closest("[data-tv-sym]");
      if (!btn) return;
      switchTradingViewSymbol(btn.dataset.tvSym, btn.dataset.pair || btn.dataset.tvSym);
    });
  }

  document.getElementById("symbol-switch-group")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-sym]");
    if (!btn) return;
    switchTerminalSymbol(btn.dataset.sym);
  });
  els.macBtcWrap?.addEventListener("click", () => switchTerminalSymbol("BTCUSD"));
  els.btnSwitchBtc?.addEventListener("click", () => {
    switchTerminalSymbol(state.activeSymbol === "BTCUSD" ? "XAUUSD" : "BTCUSD");
  });
  els.btnSendBtcTg?.addEventListener("click", () => sendTelegramAction("signal", "BTCUSD"));

  els.btnStageSignal.addEventListener("click", () => {
    const side = els.btnStageSignal.dataset.side;
    if (side === "BUY" || side === "SELL") {
      stageOrder(side);
    }
  });

  document.getElementById("btn-buy").addEventListener("click", () => stageOrder("BUY"));
  document.getElementById("btn-sell").addEventListener("click", () => stageOrder("SELL"));
  document.getElementById("btn-close-all").addEventListener("click", () => stageClose("CLOSE_ALL"));
  document.getElementById("btn-close-buy").addEventListener("click", () => stageClose("CLOSE_BUY"));
  document.getElementById("btn-close-sell").addEventListener("click", () => stageClose("CLOSE_SELL"));
  document.getElementById("btn-refresh").addEventListener("click", fetchMarket);

  els.btnConfYes.addEventListener("click", executeConfirmed);
  els.btnConfNo.addEventListener("click", () => {
    closeConfirmation();
    addLog("Order cancelled by user", "warn");
  });

  els.posTbody.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-close-ticket]");
    if (!btn) return;
    const ticket = parseInt(btn.dataset.closeTicket, 10);
    closeMatchingPositions("SINGLE", ticket);
    renderUI();
  });

  function moveBreakevenPaper() {
    if (!state.market || !state.positions.length) {
      addLog("No open paper positions to move to Breakeven", "warn");
      return;
    }
    const { bid, ask } = state.market.quote;
    const lock = Math.max(0, Number(state.options.bePlus || 0));
    let moved = 0;
    for (const p of state.positions) {
      const px = p.side === "BUY" ? bid : ask;
      if (p.side === "BUY" && px > p.entry + lock && p.sl < p.entry + lock) {
        p.sl = Math.round((p.entry + lock) * 100) / 100;
        moved++;
      } else if (p.side === "SELL" && px < p.entry - lock && p.sl > p.entry - lock) {
        p.sl = Math.round((p.entry - lock) * 100) / 100;
        moved++;
      }
    }
    addLog(moved ? `Moved SL to Breakeven (+$${lock.toFixed(2)}) on ${moved} position(s)` : "No position in enough profit for Breakeven yet", moved ? "ok" : "warn");
    renderUI();
  }

  function partialClosePaper() {
    if (!state.market || !state.positions.length) {
      addLog("No open paper positions to partially close", "warn");
      return;
    }
    const { bid, ask } = state.market.quote;
    const pct = Math.max(10, Math.min(90, Number(state.options.partialPct || 50))) / 100.0;
    let count = 0;
    for (const p of state.positions) {
      const closeLots = Math.floor(p.lots * pct * 100) / 100;
      if (closeLots < 0.01 || p.lots - closeLots < 0.01) continue;
      const px = p.side === "BUY" ? bid : ask;
      const diff = p.side === "BUY" ? px - p.entry : p.entry - px;
      const pnl = diff * closeLots * 100.0;
      p.lots = Math.round((p.lots - closeLots) * 100) / 100;
      state.balance += pnl;
      state.history.unshift({
        time: new Date().toLocaleTimeString(),
        side: p.side,
        lots: closeLots,
        entry: p.entry,
        close: px,
        reason: `Partial ${Math.round(pct * 100)}%`,
        pnl,
      });
      count++;
      addLog(`Partial closed #${p.ticket} ${closeLots.toFixed(2)} lots @ ${px.toFixed(2)} P/L: ${fmtMoney(pnl)}`, pnl >= 0 ? "ok" : "err");
    }
    if (!count) addLog("Position lot size too small for partial close (min 0.02)", "warn");
    renderUI();
  }

  if (els.btnOpenOptions) {
    els.btnOpenOptions.addEventListener("click", () => {
      const tabBtn = document.querySelector('.tab-btn[data-tab="options"]');
      if (tabBtn) tabBtn.click();
      document.querySelector(".ledger-panel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  if (els.btnMoveBe) els.btnMoveBe.addEventListener("click", moveBreakevenPaper);
  if (els.btnPartialClose) els.btnPartialClose.addEventListener("click", partialClosePaper);
  if (els.btnTrailTog) {
    els.btnTrailTog.addEventListener("click", () => {
      state.options.trailOn = !state.options.trailOn;
      saveAndSyncOptions();
      addLog(`Paper ATR Trailing Stop ${state.options.trailOn ? "ENABLED" : "DISABLED"}`, "info");
      renderUI();
    });
  }

  const OPTION_BINDINGS = [
    ["opt-cap-base", "capBase", "str"],
    ["opt-sl-mult", "slMult", "num"],
    ["opt-max-pos", "maxPos", "int"],
    ["opt-daily-limit", "dailyLimit", "num"],
    ["opt-conf-sec", "confSec", "int"],
    ["opt-req-confirm", "reqConfirm", "bool"],
    ["opt-ema-fast", "emaFast", "int"],
    ["opt-ema-mid", "emaMid", "int"],
    ["opt-ema-slow", "emaSlow", "int"],
    ["opt-atr-period", "atrPeriod", "int"],
    ["opt-min-conf", "minConf", "int"],
    ["opt-req-htf", "reqHtf", "bool"],
    ["opt-trail-on", "trailOn", "bool"],
    ["opt-trail-start", "trailStart", "num"],
    ["opt-trail-dist", "trailDist", "num"],
    ["opt-be-plus", "bePlus", "num"],
    ["opt-partial-pct", "partialPct", "num"],
    ["opt-poll-ms", "pollMs", "int"],
    ["opt-show-ema", "showEma", "bool"],
    ["opt-show-sr", "showSr", "bool"],
    ["opt-show-arrows", "showArrows", "bool"],
    ["opt-show-plan", "showPlan", "bool"],
    ["opt-show-liq", "showLiq", "bool"],
    ["opt-align-spot", "alignSpot", "bool"],
    ["opt-browser-notify", "browserNotify", "bool"],
  ];

  if (els.btnMt5Sync) {
    els.btnMt5Sync.addEventListener("click", async () => {
      try {
        els.btnMt5Sync.textContent = "MT5: STARTING...";
        const res = await fetch("/api/mt5/launch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        const d = await res.json();
        addLog(d.detail || "MT5 launch checked.", d.ok ? "ok" : "err");
        await fetchMarket();
      } catch (err) {
        addLog(`MT5 launch error: ${err.message}`, "err");
      }
    });
  }

  document.querySelectorAll("[data-preset-risk]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (els.inpRisk) {
        els.inpRisk.value = btn.dataset.presetRisk;
        renderUI();
      }
    });
  });
  document.querySelectorAll("[data-preset-rr]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (els.inpRR) {
        els.inpRR.value = btn.dataset.presetRr;
        renderUI();
      }
    });
  });

  function applyOptionsToDom() {
    for (const [id, key, kind] of OPTION_BINDINGS) {
      const el = document.getElementById(id);
      if (!el) continue;
      if (kind === "bool") el.checked = Boolean(state.options[key]);
      else el.value = String(state.options[key]);
    }
  }

  function saveAndSyncOptions() {
    applyOptionsToDom();
    try {
      localStorage.setItem("lirunex_full_options_v2", JSON.stringify(state.options));
    } catch (_) {}
  }

  function restartMarketTimer() {
    if (state.marketTimerId) clearInterval(state.marketTimerId);
    if (state.fastTickTimerId) clearInterval(state.fastTickTimerId);
    const baseMs = Number(state.options.pollMs || 250);
    const tickMs = Math.max(200, Math.min(1000, baseMs <= 1000 ? 250 : baseMs));
    const deepMs = Math.max(900, Math.min(10000, baseMs < 800 ? 1000 : baseMs));
    state.fastTickTimerId = setInterval(fetchFastTick, tickMs);
    state.marketTimerId = setInterval(fetchMarket, deepMs);
  }

  applyOptionsToDom();
  for (const [id, key, kind] of OPTION_BINDINGS) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.addEventListener("change", () => {
      if (kind === "bool") {
        state.options[key] = Boolean(el.checked);
        if (key === "browserNotify" && el.checked && "Notification" in window && Notification.permission === "default") {
          Notification.requestPermission();
        }
      } else if (kind === "int") {
        state.options[key] = parseInt(el.value, 10) || DEFAULT_OPTIONS[key];
      } else if (kind === "num") {
        state.options[key] = parseFloat(el.value) || DEFAULT_OPTIONS[key];
      } else {
        state.options[key] = el.value;
      }
      try {
        localStorage.setItem("lirunex_full_options_v2", JSON.stringify(state.options));
      } catch (_) {}
      if (key === "pollMs") restartMarketTimer();
      fetchMarket();
      renderUI();
    });
  }

  const btnExportCsv = document.getElementById("btn-export-csv");
  if (btnExportCsv) {
    btnExportCsv.addEventListener("click", () => {
      const rows = [["Time", "Side", "Lots", "Entry", "Close", "Reason", "NetPL"]];
      for (const h of state.history) {
        rows.push([h.time, h.side, h.lots, h.entry ?? "", h.close, h.reason, Number(h.pnl).toFixed(2)]);
      }
      const csv = rows.map((r) => r.join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `lirunex_xauusd_history_${Date.now()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      addLog(`Exported ${state.history.length} closed trades to CSV`, "ok");
    });
  }

  // Cloud Save, ZIP Project Snapshot & JSON Restore Handlers
  const btnCloudTop = document.getElementById("btn-cloud-save-top");
  if (btnCloudTop) {
    btnCloudTop.addEventListener("click", () => {
      const optTabBtn = document.querySelector('.tab-btn[data-tab="options"]');
      if (optTabBtn) optTabBtn.click();
      const box = document.getElementById("cloud-backup-box");
      if (box) box.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  const btnCloudZip = document.getElementById("btn-cloud-zip");
  const cloudStatusEl = document.getElementById("cloud-backup-status");
  if (btnCloudZip) {
    btnCloudZip.addEventListener("click", () => {
      const a = document.createElement("a");
      a.href = "/api/backup/zip";
      a.download = `Lirunex_XAUUSD_Pro_Backup_${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (cloudStatusEl) cloudStatusEl.textContent = `Downloaded Full Clean ZIP Backup @ ${new Date().toLocaleTimeString()}`;
      addLog("Cloud Save: Downloaded clean Full Project ZIP Backup", "ok");
    });
  }

  const btnCloudJson = document.getElementById("btn-cloud-json");
  if (btnCloudJson) {
    btnCloudJson.addEventListener("click", async () => {
      try {
        const res = await fetch("/api/backup/json", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            options: state.options,
            paperState: { balance: state.balance, dailyStartEquity: state.dailyStartEquity, positions: state.positions, history: state.history, nextTicket: state.nextTicket },
          }),
        });
        const d = await res.json();
        if (d.ok && d.bundle) {
          const blob = new Blob([JSON.stringify(d.bundle, null, 2)], { type: "application/json;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `Lirunex_XAUUSD_CloudState_${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
          if (cloudStatusEl) cloudStatusEl.textContent = `Exported Cloud JSON State (${(d.bundle.monthHistory || []).length} month records) @ ${new Date().toLocaleTimeString()}`;
          addLog("Cloud Save: Exported Cloud JSON State", "ok");
        }
      } catch (err) {
        addLog(`Cloud JSON export error: ${err.message}`, "err");
      }
    });
  }

  const btnCloudRestore = document.getElementById("btn-cloud-restore");
  const inpCloudRestore = document.getElementById("inp-cloud-restore");
  if (btnCloudRestore && inpCloudRestore) {
    btnCloudRestore.addEventListener("click", () => inpCloudRestore.click());
    inpCloudRestore.addEventListener("change", async () => {
      const f = inpCloudRestore.files?.[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        if (parsed.options && typeof parsed.options === "object") {
          state.options = { ...DEFAULT_OPTIONS, ...parsed.options };
          saveAndSyncOptions();
        }
        if (parsed.paperState && typeof parsed.paperState === "object") {
          if (typeof parsed.paperState.balance === "number") state.balance = parsed.paperState.balance;
          if (typeof parsed.paperState.dailyStartEquity === "number") state.dailyStartEquity = parsed.paperState.dailyStartEquity;
          if (Array.isArray(parsed.paperState.positions)) state.positions = parsed.paperState.positions;
          if (Array.isArray(parsed.paperState.history)) state.history = parsed.paperState.history;
          savePaperState();
        }
        if (Array.isArray(parsed.monthHistory)) {
          const res = await fetch("/api/backup/restore", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ monthHistory: parsed.monthHistory }),
          });
          const rj = await res.json();
          if (rj.ok && rj.monthJournal && state.market) {
            state.market.monthJournal = rj.monthJournal;
          }
        }
        renderUI();
        if (cloudStatusEl) cloudStatusEl.textContent = `Restored Cloud Backup successfully @ ${new Date().toLocaleTimeString()}`;
        addLog("Cloud Restore: Restored Month History & Settings", "ok");
      } catch (err) {
        addLog(`Cloud Restore error: ${err.message}`, "err");
      } finally {
        inpCloudRestore.value = "";
      }
    });
  }

  const btnResetPaper = document.getElementById("btn-reset-paper");
  if (btnResetPaper) {
    btnResetPaper.addEventListener("click", () => {
      const cap = Math.max(50, parseFloat(els.inpBalance.value) || 10000);
      state.balance = cap;
      state.dailyStartEquity = cap;
      state.positions = [];
      state.history = [];
      addLog(`Paper Simulator reset to ${fmtMoney(cap)}`, "warn");
      renderUI();
    });
  }

  const btnResetOpts = document.getElementById("btn-reset-options");
  if (btnResetOpts) {
    btnResetOpts.addEventListener("click", () => {
      state.options = { ...DEFAULT_OPTIONS };
      saveAndSyncOptions();
      restartMarketTimer();
      fetchMarket();
      addLog("All Full Options PRO reset to Lirunex Safe Defaults", "warn");
      renderUI();
    });
  }

  async function fetchTelegramStatus() {
    try {
      const res = await fetch("/api/telegram/status");
      if (!res.ok) return;
      renderTelegramStatus(await res.json());
    } catch (_) {}
  }

  function renderTelegramStatus(st) {
    if (!st) return;
    if (els.btnOpenTelegram) {
      const lbl = !st.configured ? "TG: OFF" : (st.autoEnabled ? "TG: AUTO" : "TG: READY");
      els.btnOpenTelegram.textContent = lbl;
      els.btnOpenTelegram.style.borderColor = st.configured ? (st.autoEnabled ? "#22c55e" : "#eab308") : "";
      els.btnOpenTelegram.style.color = st.configured ? (st.autoEnabled ? "#22c55e" : "#eab308") : "";
    }
    if (els.tgBadge) {
      els.tgBadge.textContent = !st.configured ? "NOT CONFIGURED" : (st.autoEnabled ? "AUTO LIVE" : `READY (${st.source})`);
      els.tgBadge.className = `badge ${!st.configured ? "badge-amber" : "badge-green"}`;
    }
    if (els.tgBotPill) {
      const cnt = st.commandsHandled || 0;
      els.tgBotPill.textContent = st.botListening ? `BOT 24/7 Q&A (${cnt})` : "BOT: OFF";
      els.tgBotPill.className = `badge ${st.botListening ? "badge-green" : "badge-amber"}`;
    }
    if (els.tgToken && st.maskedToken) {
      els.tgToken.placeholder = `Saved (${st.maskedToken}) — enter new token to replace`;
    }
    if (els.tgChatId && st.chatId && !els.tgChatId.matches(":focus")) {
      els.tgChatId.value = st.chatId;
    }
    if (els.tgCooldown && st.cooldownSec && !els.tgCooldown.matches(":focus")) {
      els.tgCooldown.value = String(st.cooldownSec);
    }
    if (els.tgAutoSend) {
      els.tgAutoSend.checked = Boolean(st.autoEnabled);
    }
    if (els.tgStatusMsg) {
      if (st.lastError) {
        els.tgStatusMsg.textContent = `Error: ${st.lastError}`;
        els.tgStatusMsg.className = "muted-small text-red";
      } else if (st.lastSentAt) {
        els.tgStatusMsg.textContent = `Last Telegram delivery: ${st.lastSentAt}`;
        els.tgStatusMsg.className = "muted-small text-green";
      } else if (st.configured) {
        els.tgStatusMsg.textContent = `Configured via ${st.source}. Ready to send signals.`;
        els.tgStatusMsg.className = "muted-small text-green";
      } else if (st.tokenSaved) {
        els.tgStatusMsg.textContent = "Bot Token saved! Send /start to your bot in Telegram, then click Auto-Detect Chat ID.";
        els.tgStatusMsg.className = "muted-small text-amber";
      }
    }
  }

  async function saveTelegramConfig() {
    try {
      const body = {
        botToken: els.tgToken ? els.tgToken.value.trim() : "",
        chatId: els.tgChatId ? els.tgChatId.value.trim() : "",
        autoEnabled: els.tgAutoSend ? els.tgAutoSend.checked : false,
        cooldownSec: els.tgCooldown ? parseInt(els.tgCooldown.value, 10) || 10 : 10,
      };
      const res = await fetch("/api/telegram/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (els.tgToken) els.tgToken.value = "";
      renderTelegramStatus(data);
      addLog(data.configured ? "Telegram configuration saved securely to lirunex_telegram.cfg" : "Telegram settings updated (enter Token & Chat ID to activate)", data.configured ? "ok" : "warn");
    } catch (err) {
      addLog(`Failed saving Telegram config: ${err.message}`, "err");
    }
  }

  async function sendTelegramAction(kind, symOverride = null) {
    try {
      if (els.tgStatusMsg) {
        els.tgStatusMsg.textContent = "Sending to Telegram...";
        els.tgStatusMsg.className = "muted-small";
      }
      const res = await fetch("/api/telegram/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, tf: state.activeTF, mode: state.signalMode, symbol: symOverride || state.activeSymbol || "XAUUSD" }),
      });
      const data = await res.json();
      if (data.status) renderTelegramStatus(data.status);
      addLog(data.ok ? `Telegram ${kind.toUpperCase()} sent: ${data.detail}` : `Telegram ${kind.toUpperCase()} failed: ${data.detail}`, data.ok ? "ok" : "err");
    } catch (err) {
      addLog(`Telegram request error: ${err.message}`, "err");
    }
  }

  async function detectTelegramChatId() {
    try {
      if (els.tgStatusMsg) {
        els.tgStatusMsg.textContent = "Checking Telegram updates for Chat ID...";
        els.tgStatusMsg.className = "muted-small";
      }
      const res = await fetch("/api/telegram/detect_chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ botToken: els.tgToken ? els.tgToken.value.trim() : "" }),
      });
      const data = await res.json();
      if (data.status) renderTelegramStatus(data.status);
      if (els.tgStatusMsg) {
        els.tgStatusMsg.textContent = data.detail;
        els.tgStatusMsg.className = `muted-small ${data.ok ? "text-green" : "text-amber"}`;
      }
      addLog(data.detail, data.ok ? "ok" : "warn");
    } catch (err) {
      addLog(`Auto-Detect error: ${err.message}`, "err");
    }
  }

  if (els.btnOpenTelegram) {
    els.btnOpenTelegram.addEventListener("click", () => {
      const tabBtn = document.querySelector('.tab-btn[data-tab="options"]');
      if (tabBtn) tabBtn.click();
      document.querySelector(".opt-box-full")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }
  document.getElementById("btn-tg-save")?.addEventListener("click", saveTelegramConfig);
  document.getElementById("btn-tg-detect")?.addEventListener("click", detectTelegramChatId);
  document.getElementById("btn-tg-test")?.addEventListener("click", () => sendTelegramAction("test"));
  document.getElementById("btn-tg-signal")?.addEventListener("click", () => sendTelegramAction("signal"));
  document.getElementById("btn-tg-chart")?.addEventListener("click", () => sendTelegramAction("chart"));
  document.getElementById("btn-send-tg-chart")?.addEventListener("click", () => sendTelegramAction("chart"));
  document.getElementById("btn-tg-scanner")?.addEventListener("click", () => sendTelegramAction("scanner"));
  els.btnSendTgSignal?.addEventListener("click", () => sendTelegramAction("signal"));
  els.tgAutoSend?.addEventListener("change", saveTelegramConfig);

  async function askSignalBot(sendToTelegram = false) {
    try {
      const question = (els.tgQaInput ? els.tgQaInput.value.trim() : "") || "/signal";
      const res = await fetch("/api/telegram/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, sendToTelegram }),
      });
      const data = await res.json();
      if (els.tgQaPreview && data.reply) {
        els.tgQaPreview.textContent = data.reply;
        els.tgQaPreview.classList.remove("hidden");
      }
      if (data.status) renderTelegramStatus(data.status);
      if (sendToTelegram) {
        addLog(data.sent ? `Bot reply sent to Telegram (${data.detail})` : `Bot TG send skipped: ${data.detail}`, data.sent ? "ok" : "warn");
      }
    } catch (err) {
      addLog(`Ask Bot error: ${err.message}`, "err");
    }
  }

  document.getElementById("btn-tg-ask")?.addEventListener("click", () => askSignalBot(false));
  document.getElementById("btn-tg-ask-send")?.addEventListener("click", () => askSignalBot(true));
  els.tgQaInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") askSignalBot(false);
  });

  // Backtest PRO & Market Replay PRO (StrategyTune Engine)
  function drawBacktestEquity(curve) {
    const cv = document.getElementById("bt-equity-canvas");
    if (!cv || !Array.isArray(curve) || curve.length < 2) return;
    const rect = cv.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.max(220, Math.floor((rect.width - 12) * dpr));
    cv.height = Math.floor(120 * dpr);
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = rect.width - 12;
    const H = 120;
    ctx.fillStyle = "#0b0f17";
    ctx.fillRect(0, 0, W, H);
    const vals = curve.map((p) => Number(p.equity));
    const minE = Math.min(...vals);
    const maxE = Math.max(...vals);
    const span = Math.max(10, maxE - minE);
    const netPos = vals[vals.length - 1] >= vals[0];
    ctx.strokeStyle = netPos ? "#22c55e" : "#ef4444";
    ctx.lineWidth = 2;
    ctx.beginPath();
    curve.forEach((pt, idx) => {
      const x = 8 + (idx / Math.max(1, curve.length - 1)) * (W - 16);
      const y = 10 + ((maxE - pt.equity) / span) * (H - 22);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.fillStyle = "#94a3b8";
    ctx.font = "10px Consolas, monospace";
    ctx.fillText(`Peak: $${maxE.toFixed(2)} | Min: $${minE.toFixed(2)}`, 8, 12);
  }

  async function runBacktestPRO() {
    const stEl = document.getElementById("bt-status");
    const btn = document.getElementById("btn-run-bt");
    try {
      if (btn) btn.disabled = true;
      if (stEl) stEl.textContent = "Running Zero-Lookahead Backtest...";
      const payload = {
        tf: document.getElementById("bt-tf")?.value || "M15",
        mode: document.getElementById("bt-mode")?.value || "ICT_SMC",
        slMult: parseFloat(document.getElementById("bt-sl-mult")?.value || "1.5"),
        rr: parseFloat(document.getElementById("bt-rr")?.value || "2.0"),
        riskPct: parseFloat(document.getElementById("bt-risk")?.value || "0.5"),
        capital: state.balance || 10000,
        symbol: state.activeSymbol || "XAUUSD",
      };
      const res = await fetch("/api/backtest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (!d.ok) {
        if (stEl) stEl.textContent = d.error || "Backtest failed";
        return;
      }
      document.getElementById("bt-trades").textContent = `${d.totalTrades} (${d.wins}W/${d.losses}L)`;
      const wrEl = document.getElementById("bt-wr");
      if (wrEl) { wrEl.textContent = `${d.winRate}%`; wrEl.className = d.winRate >= 50 ? "text-green" : "text-amber"; }
      const pfEl = document.getElementById("bt-pf");
      if (pfEl) { pfEl.textContent = String(d.profitFactor); pfEl.className = d.profitFactor >= 1.3 ? "text-green" : "text-red"; }
      document.getElementById("bt-dd").textContent = `${d.maxDrawdownPct}%`;
      const netEl = document.getElementById("bt-net");
      if (netEl) { netEl.textContent = `${d.netPnl >= 0 ? "+" : ""}$${d.netPnl.toFixed(2)}`; netEl.className = d.netPnl >= 0 ? "text-green" : "text-red"; }
      document.getElementById("bt-eq").textContent = `$${Number(d.finalEquity).toLocaleString()}`;
      if (stEl) stEl.textContent = `${d.tf} ${d.mode}: Tested ${d.barsTested} bars (${d.source})`;
      drawBacktestEquity(d.equityCurve);
      const tbody = document.getElementById("bt-tbody");
      if (tbody) {
        tbody.innerHTML = d.trades.length
          ? d.trades
              .map(
                (t) => `<tr>
                  <td>${t.entryTime}</td><td>${t.exitTime}</td>
                  <td class="${t.side === "BUY" ? "text-green" : "text-red"}"><strong>${t.side}</strong></td>
                  <td>${t.entry.toFixed(2)}</td><td>${t.result}</td>
                  <td class="${t.rMult >= 0 ? "text-green" : "text-red"}">${t.rMult >= 0 ? "+" : ""}${t.rMult}R</td>
                  <td class="${t.pnl >= 0 ? "text-green" : "text-red"}">${t.pnl >= 0 ? "+" : ""}$${t.pnl.toFixed(2)}</td>
                </tr>`
              )
              .join("")
          : '<tr><td colspan="7" class="empty-cell">No signals triggered in window</td></tr>';
      }
    } catch (err) {
      if (stEl) stEl.textContent = `Backtest error: ${err.message}`;
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function updateReplayUI() {
    const scrub = document.getElementById("rp-scrub");
    const st = document.getElementById("rp-status");
    const total = state.market?.candles?.length || 160;
    if (scrub) {
      scrub.max = String(total);
      scrub.value = String(Math.min(total, state.replay.barLimit));
    }
    if (st) {
      if (!state.replay.active) {
        st.textContent = "LIVE MODE";
        st.className = "muted-small text-green";
      } else {
        const curC = state.market?.candles?.[Math.min(total - 1, state.replay.barLimit - 1)];
        const pxTxt = curC ? `@ ${Number(curC.close).toFixed(2)}` : "";
        st.textContent = `REPLAY ${state.replay.barLimit}/${total} ${pxTxt}`;
        st.className = "muted-small text-amber";
      }
    }
    drawChart();
  }

  function stopReplayPlay() {
    state.replay.playing = false;
    if (state.replay.timerId) {
      clearInterval(state.replay.timerId);
      state.replay.timerId = null;
    }
    const pBtn = document.getElementById("btn-rp-play");
    if (pBtn) pBtn.textContent = "▶ Play";
  }

  document.getElementById("btn-run-bt")?.addEventListener("click", runBacktestPRO);
  document.getElementById("btn-rp-rewind")?.addEventListener("click", () => {
    stopReplayPlay();
    const total = state.market?.candles?.length || 160;
    state.replay.active = true;
    state.replay.barLimit = Math.max(30, total - 40);
    updateReplayUI();
  });
  document.getElementById("btn-rp-step")?.addEventListener("click", () => {
    const total = state.market?.candles?.length || 160;
    if (!state.replay.active) {
      state.replay.active = true;
      state.replay.barLimit = Math.max(30, total - 25);
    } else if (state.replay.barLimit < total) {
      state.replay.barLimit += 1;
    }
    updateReplayUI();
  });
  document.getElementById("btn-rp-play")?.addEventListener("click", () => {
    const total = state.market?.candles?.length || 160;
    if (state.replay.playing) {
      stopReplayPlay();
      return;
    }
    if (!state.replay.active || state.replay.barLimit >= total) {
      state.replay.active = true;
      state.replay.barLimit = Math.max(30, total - 40);
    }
    state.replay.playing = true;
    const pBtn = document.getElementById("btn-rp-play");
    if (pBtn) pBtn.textContent = "⏸ Pause";
    const spd = parseInt(document.getElementById("rp-speed")?.value || "450", 10) || 450;
    state.replay.timerId = setInterval(() => {
      const mx = state.market?.candles?.length || 160;
      if (state.replay.barLimit >= mx) {
        stopReplayPlay();
        return;
      }
      state.replay.barLimit += 1;
      updateReplayUI();
    }, spd);
  });
  document.getElementById("rp-scrub")?.addEventListener("input", (e) => {
    stopReplayPlay();
    state.replay.active = true;
    state.replay.barLimit = parseInt(e.target.value, 10) || 60;
    updateReplayUI();
  });
  document.getElementById("btn-rp-live")?.addEventListener("click", () => {
    stopReplayPlay();
    state.replay.active = false;
    state.replay.barLimit = state.market?.candles?.length || 160;
    updateReplayUI();
    fetchMarket();
  });

  // USA Gold News & USD Calendar Hub (with Khmer Translation Toggle)
  function applyLanguageUI() {
    const km = state.langKm;
    const langBtn = document.getElementById("btn-lang-km");
    if (langBtn) {
      langBtn.textContent = km ? "ភាសា: ខ្មែរ" : "Lang: EN";
      langBtn.classList.toggle("live", km);
    }
    const setTxt = (sel, kmTxt, enTxt) => {
      const el = document.querySelector(sel);
      if (el) el.textContent = km ? kmTxt : enTxt;
    };
    setTxt("#btn-open-scanner", "ស្កេនគ្រប់គូ", "Scanner PRO");
    setTxt("#btn-open-backtest", "តេស្ត / Replay", "Replay / Test");
    setTxt("#btn-open-news", "📰 ព័ត៌មានធំមាស", "Big Gold News");
    setTxt("#btn-open-options", "ការកំណត់ PRO", "Options PRO");
    setTxt('.tab-btn[data-tab="backtest"]', "តេស្តយុទ្ធសាស្ត្រ / Replay", "Backtest / Replay PRO");
    setTxt("#btn-run-bt", "ដំណើរការតេស្ត Backtest", "Run Zero-Lookahead Backtest");
    setTxt("#btn-news-refresh", "ទាញព័ត៌មានថ្មី", "Refresh News");
    if (state.lastNewsData) renderUsGoldNews(state.lastNewsData);
    if (state.market) renderUI();
  }

  document.getElementById("btn-lang-km")?.addEventListener("click", () => {
    state.langKm = !state.langKm;
    try { localStorage.setItem("lirunex_lang_km", state.langKm ? "1" : "0"); } catch (_) {}
    applyLanguageUI();
  });

  function renderUsGoldNews(d) {
    if (!d) return;
    state.lastNewsData = d;
    const km = state.langKm;
    const sentEl = document.getElementById("news-sentiment-pill");
    const updEl = document.getElementById("news-updated");
    const tabCnt = document.getElementById("tab-news-count");
    const digestEl = document.getElementById("news-digest-box");
    const bannerEl = document.getElementById("news-gold-banner");
    const bannerVerdictEl = document.getElementById("news-gold-verdict");
    const bannerSubEl = document.getElementById("news-gold-sub");
    const calScope = document.getElementById("news-cal-scope")?.value || "BIG";
    const bigOnly = Boolean(document.getElementById("chk-news-big")?.checked ?? true);
    const searchQ = (document.getElementById("news-search")?.value || "").trim().toLowerCase();

    const bigCalCount = (d.calendar || []).filter((e) => e.isBig || e.impact === "HIGH").length;
    const bigHlCount = (d.headlines || []).filter((h) => h.isBig).length;
    if (bannerEl && bannerVerdictEl) {
      const gDir = d.goldNewsDir || "NEUTRAL";
      bannerEl.className = `news-gold-banner ${gDir === "UP" ? "up" : gDir === "DOWN" ? "down" : ""}`;
      bannerVerdictEl.textContent = d.goldNewsDirKm || d.headlineSentimentKm || "🟡 មាសរេចុះឡើង / រង់ចាំព័ត៌មានធំ";
      bannerVerdictEl.className = gDir === "UP" ? "text-green" : gDir === "DOWN" ? "text-red" : "text-gold";
      if (bannerSubEl) {
        const lat = d.latestActualEvent;
        bannerSubEl.textContent = lat
          ? `ចេញចុងក្រោយ៖ ${lat.titleKm || lat.title} (${lat.actual} vs Fcst ${lat.forecast}) → ${lat.goldImpactKm || ""}`
          : "ចំណាំ៖ បើលេខ USD អន់ជាងព្យាករណ៍ ឬ DXY ចុះ ⇒ 🟢 មាសឡើង | បើ USD ខ្លាំង ឬ DXY ឡើង ⇒ 🔴 មាសចុះ";
      }
    }
    if (sentEl) {
      const sLbl = d.goldNewsDirKm || (km ? (d.headlineSentimentKm || d.headlineSentiment) : (d.headlineSentiment || "MIXED"));
      sentEl.textContent = `${sLbl} (ដំណឹង ${d.bullCount || 0}🟢/${d.bearCount || 0}🔴 • លេខUSD ${d.calBullCount || 0}🟢/${d.calBearCount || 0}🔴)`;
      sentEl.className = `badge ${d.goldNewsDir === "UP" || String(d.headlineSentiment).includes("BULL") ? "badge-green" : (d.goldNewsDir === "DOWN" || String(d.headlineSentiment).includes("BEAR")) ? "badge-red" : "badge-amber"}`;
    }
    if (updEl) updEl.textContent = km ? `អាប់ដេតម៉ោង ${d.updatedAt || ""}` : `Updated ${d.updatedAt || ""}`;
    if (tabCnt) tabCnt.textContent = `${bigHlCount}📰 / ${bigCalCount}📅`;
    if (digestEl) {
      if (km && d.newsDigestKm) {
        digestEl.textContent = d.newsDigestKm;
      } else {
        const nxt = d.nextUsdEvent;
        digestEl.textContent = `Loaded ${(d.headlines || []).length} live headlines & ${(d.calendar || []).length} global calendar events (${d.bullCount || 0} Bull / ${d.bearCount || 0} Bear)` + (nxt ? ` • Next: ${nxt.flag || "🇺🇸"} ${nxt.title} (${nxt.timePP} +07)` : "");
      }
    }

    const tbody = document.getElementById("news-cal-tbody");
    if (tbody) {
      const rawCal = d.calendar || [];
      const upcomingCal = rawCal.filter((e) => e.minsToEvent >= -180);
      const recentActCal = rawCal.filter((e) => e.minsToEvent < -180 && e.actual && e.actual !== "-").slice(-16).reverse();
      const orderedCal = upcomingCal.concat(recentActCal);
      const scopedCal = orderedCal.filter((e) => {
        if (calScope === "USD" && e.country !== "USD") return false;
        if (calScope === "BIG" && !e.isBig) return false;
        if (bigOnly && !e.isBig) return false;
        if (searchQ) {
          const hay = `${e.title || ""} ${e.titleKm || ""} ${e.country || ""}`.toLowerCase();
          if (!hay.includes(searchQ)) return false;
        }
        return true;
      });
      const showEvs = scopedCal.length ? scopedCal.slice(0, 60) : (bigOnly ? [] : orderedCal.slice(0, 30));
      tbody.innerHTML = showEvs.length
        ? showEvs
            .map((e) => {
              const impCls = e.impact === "HIGH" ? "imp-high" : e.impact === "MEDIUM" ? "imp-med" : "imp-low";
              const mins = Number(e.minsToEvent);
              const hasActual = e.actual && e.actual !== "-";
              const stTxt = hasActual
                ? (km ? `ចេញ: ${e.actual}` : `ACT: ${e.actual}`)
                : mins < 0
                ? (km ? "ចេញរួច" : "RELEASED")
                : mins < 60
                ? (km ? `សល់ ${mins}ន` : `IN ${mins}m`)
                : mins < 1440
                ? (km ? `សល់ ${Math.floor(mins / 60)}ម៉ ${mins % 60}ន` : `IN ${Math.floor(mins / 60)}h ${mins % 60}m`)
                : (km ? `សល់ ${Math.floor(mins / 1440)} ថ្ងៃ` : `IN ${Math.floor(mins / 1440)}d`);
              const evTitle = km && e.titleKm && e.titleKm !== e.title ? `${e.titleKm} <span class="muted-small">(${e.title})</span>` : e.title;
              const impLabel = km && e.impactKm ? e.impactKm : e.impact;
              const stCls = hasActual ? "text-cyan" : (mins >= 0 && mins <= 60 && e.impact === "HIGH" ? "text-red" : "muted-small");
              const gDir = e.goldDir || "UPCOMING";
              const gBadgeCls = gDir === "UP" ? "badge-green" : gDir === "DOWN" ? "badge-red" : "badge-amber";
              const gLabel = e.goldImpactKm || e.goldGuideKm || "តាម DXY";
              return `<tr>
                <td class="mono">${e.timePP}</td>
                <td class="${impCls}">${e.flag || ""} ${e.country || "USD"} • ${impLabel}</td>
                <td>${evTitle}</td>
                <td class="mono"><strong class="${hasActual ? "text-gold" : ""}">${e.actual || "-"}</strong> / ${e.forecast || "-"} / ${e.previous || "-"}</td>
                <td><span class="badge ${gBadgeCls}">${escapeHtml(gLabel)}</span></td>
                <td class="mono ${stCls}"><strong>${stTxt}</strong></td>
              </tr>`;
            })
            .join("")
        : `<tr><td colspan="6" class="empty-cell">${km ? "គ្មានទិន្នន័យព័ត៌មានធំត្រូវនឹងការស្វែងរកទេ" : "No matching economic events"}</td></tr>`;
    }

    const feedEl = document.getElementById("news-headlines");
    if (feedEl) {
      const allHls = d.headlines || [];
      const hls = allHls.filter((h) => {
        if (bigOnly && !h.isBig) return false;
        if (state.newsCatFilter !== "ALL" && h.category !== state.newsCatFilter) return false;
        if (searchQ) {
          const hay = `${h.title || ""} ${h.titleKm || ""} ${h.source || ""} ${h.tagKm || ""}`.toLowerCase();
          if (!hay.includes(searchQ)) return false;
        }
        return true;
      });
      feedEl.innerHTML = hls.length
        ? hls
            .map((h) => {
              const sCls = h.sentiment.includes("BULL") ? "text-green" : h.sentiment.includes("BEAR") ? "text-red" : "text-amber";
              const hlMain = km && h.titleKm ? h.titleKm : h.title;
              const hlSub = km && h.titleKm && h.titleKm !== h.title ? `<div class="muted-small">${h.title}</div>` : "";
              const sTxt = km && h.sentimentKm ? h.sentimentKm : h.sentiment;
              const tagTxt = h.tagKm ? `<span class="badge badge-amber" style="margin-right:6px;">${h.tagKm}</span>` : "";
              return `<div class="news-item">
                <div>${tagTxt}<a href="${h.link || "#"}" target="_blank" rel="noopener noreferrer">${hlMain}</a></div>
                ${hlSub}
                <div class="news-meta">
                  <span>${h.source || "US News"} &bull; ${h.ageKm || h.publishedPP || h.published || ""}</span>
                  <strong class="${sCls}">${sTxt}</strong>
                </div>
              </div>`;
            })
            .join("")
        : `<div class="empty-cell">${km ? "គ្មានព័ត៌មានក្នុងប្រភេទនេះទេ — សាកចុច ទាំងអស់ (ALL)" : "No matching headlines in this filter"}</div>`;
    }
  }

  function renderGoldInsiderIntel(gi) {
    if (!gi) return;
    const verdEl = document.getElementById("gi-verdict-line");
    const updEl = document.getElementById("gi-updated");
    const grid = document.getElementById("gi-cards-grid");
    if (verdEl) {
      verdEl.textContent = `${gi.goldInsiderDirKm || "---"} • Spot $${Number(gi.spotXau || 0).toFixed(2)} vs COMEX $${Number(gi.comexBid || 0).toFixed(2)} (Basis ${gi.basisUSD >= 0 ? "+" : ""}${Number(gi.basisUSD || 0).toFixed(2)}$)`;
      verdEl.className = gi.goldInsiderDir === "UP" ? "text-green" : gi.goldInsiderDir === "DOWN" ? "text-red" : "text-gold";
    }
    if (updEl) updEl.textContent = gi.updatedPP || "";
    if (grid && Array.isArray(gi.cards)) {
      grid.innerHTML = gi.cards
        .map((c) => {
          const b = String(c.bias || "NEUTRAL").toLowerCase();
          const stCls = b === "up" ? "text-green" : b === "down" ? "text-red" : "text-amber";
          return `<div class="gi-card ${b}">
            <div class="gi-card-title">${escapeHtml(c.title)}</div>
            <div class="gi-card-status ${stCls}">${escapeHtml(c.statusKm)}</div>
            <div class="gi-card-detail">${escapeHtml(c.detailKm)}</div>
          </div>`;
        })
        .join("");
    }
  }

  async function fetchGoldInsiderIntel(force = false) {
    try {
      const res = await fetch(`/api/gold_insider${force ? "?force=1" : ""}`);
      if (!res.ok) return;
      renderGoldInsiderIntel(await res.json());
    } catch (_) {}
  }

  document.getElementById("btn-open-insider")?.addEventListener("click", () => {
    const tabBtn = document.querySelector('.tab-btn[data-tab="news"]');
    if (tabBtn) tabBtn.click();
    fetchGoldInsiderIntel(true);
    fetchUsGoldNews(false);
    const box = document.getElementById("gold-insider-box");
    if (box) box.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  document.getElementById("btn-gi-refresh")?.addEventListener("click", () => fetchGoldInsiderIntel(true));
  document.getElementById("btn-gi-tg")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-gi-tg");
    if (btn) btn.disabled = true;
    try {
      const res = await fetch("/api/telegram/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: "/insider", sendToTelegram: true }),
      });
      const d = await res.json().catch(() => ({}));
      addLog(d.ok ? "Sent Gold Institutional Smart Money Desk to Telegram!" : (d.error || "Telegram send failed"), d.ok ? "ok" : "err");
    } catch (_) {}
    if (btn) btn.disabled = false;
  });

  async function fetchUsGoldNews(force = false) {
    try {
      const res = await fetch(`/api/news${force ? "?force=1" : ""}`);
      if (!res.ok) return;
      renderUsGoldNews(await res.json());
    } catch (_) {}
  }
  document.getElementById("btn-news-refresh")?.addEventListener("click", () => fetchUsGoldNews(true));
  document.getElementById("btn-news-tg")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-news-tg");
    if (btn) btn.disabled = true;
    try {
      const res = await fetch("/api/telegram/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: "/news", sendToTelegram: true }),
      });
      const d = await res.json().catch(() => ({}));
      addLog(d.ok ? "Sent Gold UP/DOWN News Digest to Telegram!" : (d.error || "Telegram send failed"), d.ok ? "ok" : "err");
    } catch (_) {}
    if (btn) btn.disabled = false;
  });
  document.getElementById("chk-news-big")?.addEventListener("change", () => {
    if (state.lastNewsData) renderUsGoldNews(state.lastNewsData);
  });
  document.getElementById("news-cal-scope")?.addEventListener("change", () => {
    if (state.lastNewsData) renderUsGoldNews(state.lastNewsData);
  });
  document.getElementById("news-search")?.addEventListener("input", () => {
    if (state.lastNewsData) renderUsGoldNews(state.lastNewsData);
  });
  document.querySelectorAll("#news-cat-group [data-ncat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#news-cat-group [data-ncat]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.newsCatFilter = btn.dataset.ncat || "ALL";
      if (state.lastNewsData) renderUsGoldNews(state.lastNewsData);
    });
  });

  window.addEventListener("resize", drawChart);

  function lockAppToLogin(msg = "") {
    state.authenticated = false;
    state.authEmail = null;
    state.authUser = null;
    document.body.classList.remove("ultra-focus-mode");
    if (state.marketTimerId) {
      clearInterval(state.marketTimerId);
      state.marketTimerId = null;
    }
    if (state.fastTickTimerId) {
      clearInterval(state.fastTickTimerId);
      state.fastTickTimerId = null;
    }
    const appShell = document.getElementById("app-shell");
    const gate = document.getElementById("auth-gate");
    const errEl = document.getElementById("auth-error");
    if (appShell) appShell.classList.add("hidden");
    if (gate) gate.classList.remove("hidden");
    if (errEl) {
      if (msg) {
        errEl.textContent = msg;
        errEl.classList.remove("hidden");
      } else {
        errEl.classList.add("hidden");
      }
    }
  }

  function showAuthError(msg) {
    const errEl = document.getElementById("auth-error");
    if (!errEl) return;
    if (msg) {
      errEl.textContent = msg;
      errEl.classList.remove("hidden");
    } else {
      errEl.classList.add("hidden");
    }
  }

  function renderUserPlanUI(user) {
    if (!user) return;
    state.authUser = user;
    const planBtn = document.getElementById("btn-user-plan");
    if (planBtn) {
      const ico = user.isAdmin || user.plan === "ULTRA" ? "👑" : (user.plan === "PRO" ? "⚡" : "🆓");
      const dStr = user.isAdmin ? "∞" : `${Number(user.daysLeft || 0)}d`;
      planBtn.textContent = `${ico} ${user.planLabel || user.plan || "TRIAL"} (${dStr})`;
    }
    const sumEl = document.getElementById("plan-user-summary");
    if (sumEl) {
      const provBadge = String(user.provider || "email").toUpperCase();
      sumEl.innerHTML =
        `<div><strong>${escapeHtml(user.name || user.email)}</strong> (${escapeHtml(user.email)}) • <span class="badge badge-cyan">${escapeHtml(provBadge)}</span></div>` +
        `<div>Active Plan: <strong class="text-gold">${escapeHtml(user.planLabel || user.plan)}</strong> • Remaining: <strong class="text-green">${user.isAdmin ? "Lifetime" : `${user.daysLeft} days`}</strong></div>`;
    }
    document.querySelectorAll("#plan-modal [data-pcard]").forEach((card) => {
      card.classList.toggle("active-plan", card.dataset.pcard === user.plan);
    });
    document.querySelectorAll("#plan-modal [data-upplan]").forEach((btn) => {
      const p = btn.dataset.upplan;
      const isCur = p === user.plan && !user.isAdmin;
      btn.disabled = isCur;
      if (p === "TRIAL_7D") btn.textContent = isCur ? "✅ Active (7-Day Trial)" : "Activate 7-Day Free Trial";
      if (p === "PRO") btn.textContent = isCur ? "✅ Active (PRO $15/mo)" : "Upgrade to PRO ($15/mo)";
      if (p === "ULTRA") btn.textContent = isCur ? "✅ Active (ULTRA $30/mo)" : "Upgrade to ULTRA ($30/mo)";
    });
    const allowHm = Boolean(user.isAdmin || user.plan === "ULTRA");
    const liqInline = document.getElementById("liq-inline-card");
    if (liqInline) liqInline.classList.toggle("hidden", !allowHm);
    if (!allowHm && els.chkHeatmap) {
      els.chkHeatmap.checked = false;
      if (state.chartMode === "heatmap-only" || state.chartMode === "mt5-heatmap") {
        state.chartMode = "split";
        applyChartMode();
      }
    }
    const isUltraFocus = Boolean(!user.isAdmin && user.plan === "ULTRA");
    document.body.classList.toggle("ultra-focus-mode", isUltraFocus);
    if (isUltraFocus) {
      state.chartMode = "heatmap-only";
      applyChartMode();
      const aiTabBtn = document.querySelector('.tab-btn[data-tab="allai"]');
      if (aiTabBtn && !aiTabBtn.classList.contains("active")) {
        const curAct = document.querySelector(".tab-btn.active")?.dataset.tab;
        if (curAct !== "allai" && curAct !== "liqmap") aiTabBtn.click();
      }
    }
  }

  async function adminApproveUser(email, name, provider, plan, approved, copyLink = false) {
    try {
      const res = await _rawFetch("/api/auth/admin/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name, provider, plan, approved }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.ok) {
        if (copyLink && d.inviteToken) {
          const link = `${window.location.origin}/?invite=${encodeURIComponent(d.inviteToken)}`;
          await copyTextSafe(link);
          addLog(`✅ Approved ${d.user?.name || email} (${d.user?.planLabel}) & copied 1-click login link!`, "ok");
        } else {
          addLog(`${approved ? "✅ Approved" : "⛔ Blocked"} ${d.user?.name || email} (${d.user?.planLabel || plan})`, approved ? "ok" : "warn");
        }
        loadAdminUsersIfOwner();
      } else {
        addLog(d.error || "Admin action failed", "err");
      }
    } catch (e) {
      addLog(`Admin approve error: ${e.message}`, "err");
    }
  }

  async function loadAdminUsersIfOwner() {
    const box = document.getElementById("plan-admin-users");
    if (!box) return;
    if (!state.authUser?.isAdmin) {
      box.classList.add("hidden");
      return;
    }
    try {
      const res = await _rawFetch("/api/auth/users");
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.ok && Array.isArray(d.users)) {
        box.classList.remove("hidden");
        const addBar = `<div style="font-weight:800;color:#fde047;">👥 ADMIN: អនុញ្ញាតឲ User ចូល (${d.users.length} Users)</div>
          <div class="admin-add-row">
            <input id="adm-add-sub" type="text" placeholder="Gmail ឬ @telegram user..." />
            <select id="adm-add-plan">
              <option value="TRIAL_7D">FREE 7D ($0)</option>
              <option value="PRO">PRO ($15 • No Heatmap)</option>
              <option value="ULTRA" selected>ULTRA ($30 • Heatmap)</option>
            </select>
            <button type="button" id="btn-adm-add-approve" class="adm-btn ok">&#x2705; អនុញ្ញាតឲចូល &amp; Copy Link</button>
          </div>`;
        const rows = d.users.length
          ? d.users.map((u) => {
              const pend = !u.approved;
              const stBadge = pend ? `<span class="badge badge-amber">⏳ PENDING</span>` : `<span class="badge badge-green">✅ ACTIVE</span>`;
              return `<div class="admin-user-row ${pend ? "pending" : ""}">
                <div>
                  ${stBadge} <strong>${escapeHtml(u.name)}</strong> (${escapeHtml(u.email)}) &bull; <span class="text-cyan">${escapeHtml(u.provider)}</span> &bull; <strong class="text-gold">${escapeHtml(u.planLabel)}</strong>
                </div>
                <div class="admin-user-btns">
                  <button type="button" class="adm-btn ok" data-admact="approve" data-uemail="${escapeHtml(u.email)}" data-uname="${escapeHtml(u.name)}" data-uprov="${escapeHtml(u.provider)}" data-uplan="${escapeHtml(u.plan)}">&#x2705; អនុញ្ញាតចូល</button>
                  <button type="button" class="adm-btn pro" data-admact="pro" data-uemail="${escapeHtml(u.email)}" data-uname="${escapeHtml(u.name)}" data-uprov="${escapeHtml(u.provider)}">PRO $15</button>
                  <button type="button" class="adm-btn ultra" data-admact="ultra" data-uemail="${escapeHtml(u.email)}" data-uname="${escapeHtml(u.name)}" data-uprov="${escapeHtml(u.provider)}">ULTRA $30</button>
                  <button type="button" class="adm-btn" data-admact="link" data-uemail="${escapeHtml(u.email)}" data-uname="${escapeHtml(u.name)}" data-uprov="${escapeHtml(u.provider)}" data-uplan="${escapeHtml(u.plan)}">&#x1F517; Copy Link</button>
                  <button type="button" class="adm-btn ban" data-admact="ban" data-uemail="${escapeHtml(u.email)}" data-uname="${escapeHtml(u.name)}" data-uprov="${escapeHtml(u.provider)}" data-uplan="${escapeHtml(u.plan)}">&#x26D4; បិទ</button>
                </div>
              </div>`;
            }).join("")
          : `<div class="muted-small">មិនទាន់មាន User ចុះឈ្មោះថ្មីទេ — អាចបញ្ចូល Gmail ឬ @telegram ខាងលើដើម្បីបើកសិទ្ធិភ្លាម!</div>`;
        box.innerHTML = addBar + rows;
        document.getElementById("btn-adm-add-approve")?.addEventListener("click", () => {
          const sub = (document.getElementById("adm-add-sub")?.value || "").trim();
          const pl = document.getElementById("adm-add-plan")?.value || "ULTRA";
          if (!sub) return;
          const prov = sub.includes("@") && !sub.startsWith("@") ? "google" : "telegram";
          adminApproveUser(sub, sub.replace(/^@/, ""), prov, pl, true, true);
        });
        box.querySelectorAll("[data-admact]").forEach((b) => {
          b.addEventListener("click", () => {
            const act = b.dataset.admact;
            const em = b.dataset.uemail;
            const nm = b.dataset.uname;
            const pv = b.dataset.uprov;
            const pl = b.dataset.uplan || "TRIAL_7D";
            if (act === "approve") adminApproveUser(em, nm, pv, pl, true, false);
            else if (act === "pro") adminApproveUser(em, nm, pv, "PRO", true, false);
            else if (act === "ultra") adminApproveUser(em, nm, pv, "ULTRA", true, false);
            else if (act === "link") adminApproveUser(em, nm, pv, pl, true, true);
            else if (act === "ban") adminApproveUser(em, nm, pv, pl, false, false);
          });
        });
      }
    } catch (_) {}
  }

  function unlockAppAndStart(email, userObj = null) {
    state.authenticated = true;
    state.authEmail = email || userObj?.email || "Authorized";
    const gate = document.getElementById("auth-gate");
    const appShell = document.getElementById("app-shell");
    const logoutBtn = document.getElementById("btn-logout");
    showAuthError("");
    if (gate) gate.classList.add("hidden");
    if (appShell) appShell.classList.remove("hidden");
    if (logoutBtn && state.authEmail) logoutBtn.title = `Signed in as ${state.authEmail} — Click to Lock / Sign Out`;
    if (userObj) renderUserPlanUI(userObj);

    applyLanguageUI();
    applyChartMode();
    setTimeout(drawChart, 60);
    fetchMarket();
    fetchScanner(false);
    fetchUsGoldNews(false);
    fetchEthLiveNews(false);
    fetchGoldInsiderIntel(false);
    checkMultiCloudCluster(false);
    fetchTelegramStatus();
    fetchLiqHeatmap(false);
    restartMarketTimer();

    if (!state.authBooted) {
      state.authBooted = true;
      addLog(`Authenticated session started (${state.authEmail} • ${userObj?.planLabel || "ACTIVE"}).`, "ok");
      updateClocksAndKillzone();
      setInterval(updateClocksAndKillzone, 1000);
      setInterval(() => {
        if (state.authenticated) {
          fetchScanner(false);
          fetchLiqHeatmap(false);
        }
      }, 15000);
      setInterval(() => {
        if (!document.hidden && state.authenticated && (state.chartMode === "heatmap-only" || document.getElementById("tab-liqmap")?.classList.contains("active"))) {
          fetchLiqHeatmap(false);
        }
      }, 4000);
      setInterval(() => {
        if (!document.hidden && state.authenticated) {
          fetchUsGoldNews(false);
          fetchEthLiveNews(false);
          fetchGoldInsiderIntel(false);
        }
      }, 60000);
      setInterval(() => {
        const newsPane = document.getElementById("tab-news");
        if (!document.hidden && state.authenticated && ((newsPane && newsPane.classList.contains("active")) || state.activeSymbol === "ETHUSD")) {
          fetchEthLiveNews(false);
        }
      }, 20000);
      setInterval(() => { if (state.authenticated) fetchTelegramStatus(); }, 10000);
    }
  }

  state.authMode = "login";
  state.selectedPlan = "TRIAL_7D";
  state.tgOtpToken = "";

  function syncAuthModeUI() {
    const isReg = state.authMode === "register";
    document.querySelectorAll("#auth-mode-tabs [data-amode]").forEach((b) => {
      b.classList.toggle("active", b.dataset.amode === state.authMode);
    });
    document.getElementById("auth-name-wrap")?.classList.toggle("hidden", !isReg);
    const subBtn = document.getElementById("btn-auth-submit");
    if (subBtn) {
      const pLbl = state.selectedPlan === "ULTRA" ? "ULTRA $30" : (state.selectedPlan === "PRO" ? "PRO $15" : "FREE 7 DAYS");
      subBtn.textContent = isReg ? `🚀 REGISTER (${pLbl})` : "🔓 UNLOCK DASHBOARD / ចូលប្រើប្រាស់";
    }
  }

  document.getElementById("auth-mode-tabs")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-amode]");
    if (!btn) return;
    state.authMode = btn.dataset.amode === "register" ? "register" : "login";
    showAuthError("");
    syncAuthModeUI();
  });

  document.getElementById("auth-plan-picker")?.addEventListener("click", (e) => {
    const card = e.target.closest("[data-aplan]");
    if (!card) return;
    document.querySelectorAll("#auth-plan-picker [data-aplan]").forEach((c) => c.classList.remove("active"));
    card.classList.add("active");
    state.selectedPlan = card.dataset.aplan || "TRIAL_7D";
    syncAuthModeUI();
  });

  document.getElementById("btn-auth-google")?.addEventListener("click", () => {
    state.authMode = "register";
    syncAuthModeUI();
    document.getElementById("auth-tg-box")?.classList.add("hidden");
    document.getElementById("auth-google-box")?.classList.toggle("hidden");
    document.getElementById("auth-g-email")?.focus();
  });

  document.getElementById("btn-auth-telegram")?.addEventListener("click", () => {
    state.authMode = "register";
    syncAuthModeUI();
    document.getElementById("auth-google-box")?.classList.add("hidden");
    document.getElementById("auth-tg-box")?.classList.toggle("hidden");
    document.getElementById("auth-tg-user")?.focus();
  });

  document.querySelectorAll("[data-close-oauth]").forEach((b) => {
    b.addEventListener("click", () => {
      document.getElementById("auth-google-box")?.classList.add("hidden");
      document.getElementById("auth-tg-box")?.classList.add("hidden");
    });
  });

  state.pendingEmail = "";
  state.pendingTimerId = null;

  function stopPendingPoll() {
    if (state.pendingTimerId) {
      clearInterval(state.pendingTimerId);
      state.pendingTimerId = null;
    }
  }

  async function checkPendingApprovalOnce() {
    if (!state.pendingEmail) return;
    try {
      const res = await _rawFetch("/api/auth/check_approval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: state.pendingEmail }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.authenticated) {
        stopPendingPoll();
        document.getElementById("auth-pending-box")?.classList.add("hidden");
        unlockAppAndStart(d.email, d.user || d);
      }
    } catch (_) {}
  }

  function handleAuthSuccessOrPending(d) {
    if (d && d.pendingApproval) {
      state.pendingEmail = d.email || "";
      const pBox = document.getElementById("auth-pending-box");
      const pInfo = document.getElementById("auth-pending-info");
      if (pInfo) {
        pInfo.innerHTML = `👤 <strong>${escapeHtml(d.name || d.email)}</strong> (${escapeHtml(d.email)}) • កញ្ចប់: <strong class="text-gold">${escapeHtml(d.planLabel || d.plan)}</strong><br>សូមរង់ចាំ Admin ចុច <strong>✅ អនុញ្ញាតចូល</strong> (ប្រព័ន្ធនឹងបើកចូលដោយស្វ័យប្រវត្តិ)។`;
      }
      pBox?.classList.remove("hidden");
      stopPendingPoll();
      state.pendingTimerId = setInterval(checkPendingApprovalOnce, 4000);
      return;
    }
    stopPendingPoll();
    document.getElementById("auth-pending-box")?.classList.add("hidden");
    unlockAppAndStart(d.email, d.user || d);
  }

  document.getElementById("btn-check-approval")?.addEventListener("click", checkPendingApprovalOnce);
  document.getElementById("btn-pending-back")?.addEventListener("click", () => {
    stopPendingPoll();
    state.pendingEmail = "";
    document.getElementById("auth-pending-box")?.classList.add("hidden");
  });

  document.getElementById("btn-g-submit")?.addEventListener("click", async () => {
    const email = (document.getElementById("auth-g-email")?.value || "").trim();
    const name = (document.getElementById("auth-g-name")?.value || "").trim();
    const remEl = document.getElementById("auth-remember");
    showAuthError("");
    try {
      const res = await _rawFetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name, plan: state.selectedPlan, remember: Boolean(remEl?.checked ?? true) }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.ok) {
        document.getElementById("auth-google-box")?.classList.add("hidden");
        handleAuthSuccessOrPending(d);
      } else {
        showAuthError(d.error || "Google registration failed");
      }
    } catch (_) {
      showAuthError("មិនអាចភ្ជាប់ទៅ Server បានទេ");
    }
  });

  document.getElementById("btn-tg-send-otp")?.addEventListener("click", async () => {
    const username = (document.getElementById("auth-tg-user")?.value || "").trim();
    const chatId = (document.getElementById("auth-tg-chatid")?.value || "").trim();
    showAuthError("");
    try {
      const res = await _rawFetch("/api/auth/telegram_otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, chatId }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.ok) {
        state.tgOtpToken = d.otpToken || "";
        document.getElementById("auth-tg-otp-row")?.classList.remove("hidden");
        const otpInp = document.getElementById("auth-tg-otp");
        if (otpInp && d.demoCode && !d.delivered) otpInp.value = d.demoCode;
        showAuthError(d.delivered ? "✅ បានផ្ញើកូដ ៦ ខ្ទង់ទៅ Telegram!" : `🔐 Verification Code Ready (${d.demoCode || "Entered"})`);
      } else {
        showAuthError(d.error || "Failed sending Telegram OTP");
      }
    } catch (_) {
      showAuthError("មិនអាចផ្ញើ Telegram OTP បានទេ");
    }
  });

  document.getElementById("btn-tg-oauth-submit")?.addEventListener("click", async () => {
    const username = (document.getElementById("auth-tg-user")?.value || "").trim();
    const chatId = (document.getElementById("auth-tg-chatid")?.value || "").trim();
    const otpCode = (document.getElementById("auth-tg-otp")?.value || "").trim();
    const remEl = document.getElementById("auth-remember");
    showAuthError("");
    try {
      const res = await _rawFetch("/api/auth/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          chatId,
          otpToken: state.tgOtpToken,
          otpCode,
          plan: state.selectedPlan,
          remember: Boolean(remEl?.checked ?? true),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.ok) {
        document.getElementById("auth-tg-box")?.classList.add("hidden");
        handleAuthSuccessOrPending(d);
      } else {
        showAuthError(d.error || "Telegram registration failed");
      }
    } catch (_) {
      showAuthError("មិនអាចភ្ជាប់ទៅ Server បានទេ");
    }
  });

  document.getElementById("btn-auth-eye")?.addEventListener("click", () => {
    const inp = document.getElementById("auth-pass");
    if (!inp) return;
    inp.type = inp.type === "password" ? "text" : "password";
  });

  document.getElementById("auth-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const emailEl = document.getElementById("auth-email");
    const passEl = document.getElementById("auth-pass");
    const nameEl = document.getElementById("auth-name");
    const remEl = document.getElementById("auth-remember");
    const subBtn = document.getElementById("btn-auth-submit");
    if (!emailEl || !passEl) return;
    if (subBtn) subBtn.disabled = true;
    showAuthError("");
    const isReg = state.authMode === "register";
    const rawEm = emailEl.value.trim();
    const rawPw = passEl.value.trim();
    const isPin007 = !isReg && ((rawEm === "007" && (!rawPw || rawPw === "007")) || (rawPw === "007" && (!rawEm || rawEm === "007")));
    try {
      const res = await _rawFetch(isReg ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: isPin007 ? "007" : rawEm,
          password: isPin007 ? "007" : passEl.value,
          name: nameEl ? nameEl.value.trim() : "",
          plan: state.selectedPlan,
          remember: Boolean(remEl?.checked ?? true),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.ok) {
        passEl.value = "";
        handleAuthSuccessOrPending(d);
      } else {
        showAuthError(d.error || "អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ!");
      }
    } catch (_) {
      showAuthError("មិនអាចភ្ជាប់ទៅ Server បានទេ — សូមព្យាយាមម្តងទៀត");
    } finally {
      if (subBtn) subBtn.disabled = false;
    }
  });

  const planModal = document.getElementById("plan-modal");
  document.getElementById("btn-user-plan")?.addEventListener("click", () => {
    if (state.authUser) renderUserPlanUI(state.authUser);
    loadAdminUsersIfOwner();
    planModal?.classList.remove("hidden");
  });
  document.getElementById("btn-plan-close")?.addEventListener("click", () => planModal?.classList.add("hidden"));
  document.getElementById("btn-plan-done")?.addEventListener("click", () => planModal?.classList.add("hidden"));
  planModal?.addEventListener("click", (e) => {
    if (e.target === planModal) planModal.classList.add("hidden");
  });
  document.querySelectorAll("#plan-modal [data-upplan]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const targetPlan = btn.dataset.upplan || "PRO";
      btn.disabled = true;
      try {
        const res = await _rawFetch("/api/auth/upgrade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ plan: targetPlan }),
        });
        const d = await res.json().catch(() => ({}));
        if (res.ok && d.ok && (d.user || d.plan)) {
          renderUserPlanUI(d.user || d);
          addLog(`Membership updated to ${d.planLabel || targetPlan}!`, "ok");
        }
      } catch (_) {}
      btn.disabled = false;
    });
  });

  document.getElementById("btn-logout")?.addEventListener("click", async () => {
    try {
      await _rawFetch("/api/auth/logout", { method: "POST" });
    } catch (_) {}
    lockAppToLogin("");
  });

  (async function checkInitialAuth() {
    try {
      const params = new URLSearchParams(window.location.search || "");
      const inv = (params.get("invite") || "").trim();
      if (inv) {
        const rr = await _rawFetch("/api/auth/redeem", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ invite: inv }),
        });
        const rd = await rr.json().catch(() => ({}));
        if (rr.ok && rd.ok && rd.authenticated) {
          try {
            window.history.replaceState({}, document.title, window.location.pathname);
          } catch (_) {}
          unlockAppAndStart(rd.email, rd.user || rd);
          return;
        }
      }
      const res = await _rawFetch("/api/auth/me");
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.authenticated) {
        unlockAppAndStart(d.email, d.user || null);
        return;
      }
    } catch (_) {}
    lockAppToLogin("");
    document.getElementById("auth-email")?.focus();
  })();

  const fxBtn = document.getElementById("btn-toggle-fx");
  function syncFxBtn() {
    document.body.classList.toggle("fx-off", !state.fxEnabled);
    if (fxBtn) {
      fxBtn.textContent = state.fxEnabled ? "✨ FX: ON" : "✨ FX: OFF";
      fxBtn.classList.toggle("live", state.fxEnabled);
    }
  }
  syncFxBtn();
  fxBtn?.addEventListener("click", () => {
    state.fxEnabled = !state.fxEnabled;
    try { localStorage.setItem("lirunex_fx_on", state.fxEnabled ? "1" : "0"); } catch (_) {}
    syncFxBtn();
    drawChart();
  });

  // =========================================================================
  // INDICATORS PRO MODAL & TRADINGVIEW COPY / PINE SCRIPT v5 GENERATOR
  // =========================================================================
  const indModal = document.getElementById("ind-pro-modal");
  const indBadge = document.getElementById("ind-count-badge");
  function syncIndUI() {
    const ind = state.indicators || {};
    const cnt = Object.values(ind).filter(Boolean).length;
    if (indBadge) indBadge.textContent = String(cnt);
    document.querySelectorAll("#ind-pro-modal [data-ind]").forEach((chk) => {
      const k = chk.dataset.ind;
      chk.checked = Boolean(ind[k]);
    });
    const tbBtn = document.getElementById("btn-tv-toolbar-tog");
    if (tbBtn) tbBtn.textContent = state.tvHideToolbar ? "🔧 Show TV Tools" : "🔧 TV Tools: ON";
  }
  syncIndUI();

  function saveIndicatorsAndRefresh() {
    try { localStorage.setItem("lirunex_indicators_v1", JSON.stringify(state.indicators)); } catch (_) {}
    if (els.chkOsc && typeof state.indicators.rsi === "boolean") {
      els.chkOsc.checked = Boolean(state.indicators.rsi || state.indicators.macd || state.indicators.stoch);
    }
    syncIndUI();
    drawChart();
    if (state.chartMode !== "canvas" && state.chartMode !== "mt5") {
      state.tvLastKey = null;
      loadTradingViewWidget(state.activeTF);
    }
    addLog(`Indicators updated (${Object.keys(state.indicators).filter((k) => state.indicators[k]).join(", ") || "Price Action"})`, "ok");
  }

  document.getElementById("btn-indicators-pro")?.addEventListener("click", () => {
    syncIndUI();
    indModal?.classList.remove("hidden");
  });
  document.getElementById("btn-ind-close")?.addEventListener("click", () => indModal?.classList.add("hidden"));
  indModal?.addEventListener("click", (e) => {
    if (e.target === indModal) indModal.classList.add("hidden");
  });
  document.querySelectorAll("#ind-pro-modal [data-indpreset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = btn.dataset.indpreset;
      if (p === "scalp") state.indicators = { ema: true, bb: true, st: true, vwap: true, ichi: false, pivots: true, rsi: true, macd: true, stoch: true };
      else if (p === "ict") state.indicators = { ema: true, bb: false, st: false, vwap: true, ichi: false, pivots: true, rsi: true, macd: true, stoch: false };
      else if (p === "all") state.indicators = { ema: true, bb: true, st: true, vwap: true, ichi: true, pivots: true, rsi: true, macd: true, stoch: true };
      else state.indicators = { ema: false, bb: false, st: false, vwap: false, ichi: false, pivots: false, rsi: false, macd: false, stoch: false };
      syncIndUI();
    });
  });
  document.getElementById("btn-ind-apply")?.addEventListener("click", () => {
    document.querySelectorAll("#ind-pro-modal [data-ind]").forEach((chk) => {
      state.indicators[chk.dataset.ind] = Boolean(chk.checked);
    });
    indModal?.classList.add("hidden");
    saveIndicatorsAndRefresh();
  });

  document.getElementById("btn-tv-toolbar-tog")?.addEventListener("click", () => {
    state.tvHideToolbar = !state.tvHideToolbar;
    try { localStorage.setItem("lirunex_tv_hidetool", state.tvHideToolbar ? "1" : "0"); } catch (_) {}
    syncIndUI();
    state.tvLastKey = null;
    loadTradingViewWidget(state.activeTF);
  });

  async function copyTextSafe(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  function buildTradingViewSignalCopy() {
    const m = state.market || {};
    const q = m.quote || {};
    const a = m.analysis || {};
    const tp = a.tradePlan || {};
    const sym = m.symbol || state.activeSymbol || "XAUUSD";
    const icon = sym === "BTCUSD" ? "₿" : "🥇";
    const side = tp.direction || a.overallSignal || "WAIT";
    const sideIcon = String(side).includes("BUY") ? "🟢 BUY" : (String(side).includes("SELL") ? "🔴 SELL" : "⏳ WAIT");
    return [
      `${icon} ${sym} [${state.activeTF}] — ${sideIcon} (${tp.winProbPct ?? a.institutionalScore ?? 50}%)`,
      `💰 Price: ${Number(q.bid || 0).toFixed(2)}`,
      `🎯 Entry: ${tp.entryPrice ? Number(tp.entryPrice).toFixed(2) : "---"}`,
      `🛑 SL: ${tp.slPrice ? Number(tp.slPrice).toFixed(2) : "---"}`,
      `✅ TP1: ${tp.tp1Price ? Number(tp.tp1Price).toFixed(2) : "---"}`,
      `✅ TP2: ${tp.tp2Price ? Number(tp.tp2Price).toFixed(2) : "---"}`,
      `✅ TP3: ${tp.tp3Price ? Number(tp.tp3Price).toFixed(2) : "---"}`,
    ].join("\n");
  }

  function buildPineScriptV5() {
    const m = state.market || {};
    const a = m.analysis || {};
    const tp = a.tradePlan || {};
    const hm = a.liquidityHeatmap || {};
    const of = a.orderFlow || {};
    const sym = m.symbol || state.activeSymbol || "XAUUSD";
    const entry = Number(tp.entryPrice || m.quote?.bid || 0).toFixed(2);
    const sl = Number(tp.slPrice || 0).toFixed(2);
    const tp1 = Number(tp.tp1Price || 0).toFixed(2);
    const tp2 = Number(tp.tp2Price || 0).toFixed(2);
    const tp3 = Number(tp.tp3Price || 0).toFixed(2);
    const pocPx = Number(hm.pocPrice || of.poc || m.quote?.bid || 0).toFixed(2);
    const sellWalls = (hm.topSellers || (hm.levels || []).filter((x) => x.side === "ASK_WALL")).slice(0, 2);
    const buyWalls = (hm.topBuyers || (hm.levels || []).filter((x) => x.side === "BID_WALL")).slice(0, 2);
    const s1 = Number((sellWalls[0] || {}).mid || 0).toFixed(2);
    const s2 = Number((sellWalls[1] || {}).mid || 0).toFixed(2);
    const b1 = Number((buyWalls[0] || {}).mid || 0).toFixed(2);
    const b2 = Number((buyWalls[1] || {}).mid || 0).toFixed(2);
    const stMult = "3.0";
    return [
      `//@version=5`,
      `indicator("Lirunex ${sym} PRO + Buyers/Sellers Heatmap", overlay=true)`,
      ``,
      `// --- Live Trade Plan Levels (${sym} ${state.activeTF}: ${tp.verdict || a.overallSignal || "WAIT"}) ---`,
      `showPlan = input.bool(true, "Show Lirunex Entry/SL/TP")`,
      `showHeatmap = input.bool(true, "Show Buyers/Sellers Heatmap Walls")`,
      `hline(showPlan and ${entry} > 0 ? ${entry} : na, "Lirunex Entry", color=color.new(color.yellow, 10), linestyle=hline.style_solid, linewidth=2)`,
      `hline(showPlan and ${sl} > 0 ? ${sl} : na, "Lirunex SL", color=color.new(color.red, 10), linestyle=hline.style_dashed)`,
      `hline(showPlan and ${tp1} > 0 ? ${tp1} : na, "Lirunex TP1", color=color.new(color.green, 10), linestyle=hline.style_dashed)`,
      `hline(showPlan and ${tp2} > 0 ? ${tp2} : na, "Lirunex TP2", color=color.new(color.teal, 15), linestyle=hline.style_dotted)`,
      `hline(showPlan and ${tp3} > 0 ? ${tp3} : na, "Lirunex TP3", color=color.new(color.aqua, 15), linestyle=hline.style_dotted)`,
      ``,
      `// --- Buyers & Sellers Liquidity Heatmap Walls (Bookmap Style) ---`,
      `hline(showHeatmap and ${s1} > 0 ? ${s1} : na, "SELLERS WALL 1 (Heavy Ask)", color=color.new(#f43f5e, 15), linestyle=hline.style_solid, linewidth=3)`,
      `hline(showHeatmap and ${s2} > 0 ? ${s2} : na, "SELLERS WALL 2 (Ask Liq)", color=color.new(#f59e0b, 25), linestyle=hline.style_dashed, linewidth=2)`,
      `hline(showHeatmap and ${pocPx} > 0 ? ${pocPx} : na, "POC Volume Magnet", color=color.new(#38bdf8, 20), linestyle=hline.style_dotted, linewidth=2)`,
      `hline(showHeatmap and ${b1} > 0 ? ${b1} : na, "BUYERS WALL 1 (Heavy Bid)", color=color.new(#10b981, 15), linestyle=hline.style_solid, linewidth=3)`,
      `hline(showHeatmap and ${b2} > 0 ? ${b2} : na, "BUYERS WALL 2 (Bid Liq)", color=color.new(#22d3ee, 25), linestyle=hline.style_dashed, linewidth=2)`,
      ``,
      `// --- EMA Ribbon (20 / 50 / 200) ---`,
      `plot(ta.ema(close, 20), "EMA 20", color=color.new(#38bdf8, 0), linewidth=1)`,
      `plot(ta.ema(close, 50), "EMA 50", color=color.new(#f59e0b, 0), linewidth=1)`,
      `plot(ta.ema(close, 200), "EMA 200", color=color.new(#eab308, 0), linewidth=2)`,
      ``,
      `// --- Bollinger Bands (20, 2.0) ---`,
      `[bbMid, bbUp, bbDn] = ta.bb(close, 20, 2.0)`,
      `pUp = plot(bbUp, "BB Upper", color=color.new(#a855f7, 35))`,
      `pDn = plot(bbDn, "BB Lower", color=color.new(#a855f7, 35))`,
      `fill(pUp, pDn, color=color.new(#a855f7, 92))`,
      ``,
      `// --- SuperTrend (10, ${stMult}) & Session VWAP ---`,
      `[stLine, stDir] = ta.supertrend(${stMult}, 10)`,
      `plot(stLine, "SuperTrend", color=stDir < 0 ? color.lime : color.red, linewidth=2)`,
      `plot(ta.vwap(hlc3), "VWAP", color=color.new(#fde047, 15), linewidth=2)`,
      ``,
      `// --- Bookmap Whale Volume Balloons (Green Buyers / Red Sellers) ---`,
      `avgVol = ta.sma(volume, 20)`,
      `whaleBuyBalloon = volume > avgVol * 1.4 and close >= open`,
      `whaleSellBalloon = volume > avgVol * 1.4 and close < open`,
      `plotshape(showHeatmap and whaleBuyBalloon, "Buyer Balloon", shape.circle, location.belowbar, color=color.new(#10b981, 20), size=size.normal)`,
      `plotshape(showHeatmap and whaleSellBalloon, "Seller Balloon", shape.circle, location.abovebar, color=color.new(#f43f5e, 20), size=size.normal)`,
    ].join("\n");
  }

  document.getElementById("btn-tv-heatmap-tog")?.addEventListener("click", () => {
    const dock = document.getElementById("tv-heatmap-dock");
    const btn = document.getElementById("btn-tv-heatmap-tog");
    if (!dock) return;
    const hideNow = !dock.classList.contains("hidden");
    dock.classList.toggle("hidden", hideNow);
    if (btn) btn.classList.toggle("active", !hideNow);
    state.mt5HmOverlay = !hideNow;
    drawMt5HeatmapOverlay();
  });

  document.getElementById("btn-mt5-cpy-mix")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-mt5-cpy-mix");
    const d = state.liqMap || buildFallbackLiqFromMarket(state.market) || {};
    const bs = calcHeatmapBuySellStats(d);
    const hai = computeHeatmapAiAnalysis(d);
    const sym = (d.symbol || state.activeSymbol || "XAUUSD").toUpperCase();
    const px = Number(d.price || state.market?.quote?.bid || 0);
    const s0 = (d.topShortLiq || [])[0];
    const l0 = (d.topLongLiq || [])[0];
    const txt =
      `🔥 MT5 + HEATMAP MIX (${sym} • ${d.tf || state.activeTF})\n` +
      `⚡ Live Price: $${px.toFixed(2)}\n` +
      `🟢 Buyers: ${bs.buyPct}% ($${bs.buyUsdM.toFixed(1)}M) | 🔴 Sellers: ${bs.sellPct}% ($${bs.sellUsdM.toFixed(1)}M)\n` +
      `🧠 Heatmap AI: ${hai.call} (${hai.call === "SELL" ? hai.dnPct : hai.upPct}%)\n` +
      `🎯 Entry: $${hai.entry.toFixed(2)} | 🛑 SL: $${hai.sl.toFixed(2)}\n` +
      `✅ TP1: $${hai.tp1.toFixed(2)} | TP2: $${hai.tp2.toFixed(2)}\n` +
      `🔴 Sell Wall: ${s0 ? `$${Number(s0.price).toFixed(2)}` : "---"} | 🟢 Buy Wall: ${l0 ? `$${Number(l0.price).toFixed(2)}` : "---"}`;
    try {
      await navigator.clipboard.writeText(txt);
      if (btn) {
        const orig = btn.textContent;
        btn.textContent = "✅ Copied MT5+HM!";
        setTimeout(() => { btn.textContent = orig; }, 1600);
      }
      addLog("Copied MT5 + Heatmap Mix signal to clipboard.", "ok");
    } catch (_) {
      window.prompt("Copy MT5 + Heatmap Mix:", txt);
    }
  });

  const tvCopyModal = document.getElementById("tv-copy-modal");
  const tvCopyText = document.getElementById("tv-copy-text");
  const tvCopyStatus = document.getElementById("tv-copy-status");
  async function openTvCopyModal(mode = "signal") {
    syncExternalTVLinks();
    const content = mode === "pine" ? buildPineScriptV5() : buildTradingViewSignalCopy();
    if (tvCopyText) tvCopyText.value = content;
    tvCopyModal?.classList.remove("hidden");
    const ok = await copyTextSafe(content);
    if (tvCopyStatus) {
      tvCopyStatus.textContent = ok
        ? `✅ Copied ${mode === "pine" ? "Pine Script v5" : "TradingView Signal"} to clipboard!`
        : "Select text above and press Ctrl+C to copy.";
    }
    if (ok) addLog(`Copied ${mode === "pine" ? "TradingView Pine Script v5" : "TradingView Signal Setup"}`, "ok");
  }

  document.getElementById("btn-copy-tv")?.addEventListener("click", () => openTvCopyModal("signal"));
  document.getElementById("btn-tv-copy-sig")?.addEventListener("click", () => openTvCopyModal("signal"));
  document.getElementById("btn-tv-copy-pine")?.addEventListener("click", () => openTvCopyModal("pine"));
  document.getElementById("btn-tvc-copy-sig")?.addEventListener("click", () => openTvCopyModal("signal"));
  document.getElementById("btn-tvc-copy-pine")?.addEventListener("click", () => openTvCopyModal("pine"));
  document.getElementById("btn-tvc-copy-now")?.addEventListener("click", async () => {
    const ok = await copyTextSafe(tvCopyText?.value || "");
    if (tvCopyStatus) tvCopyStatus.textContent = ok ? "✅ Copied to clipboard!" : "Please copy manually (Ctrl+C).";
  });
  document.getElementById("btn-tvc-close")?.addEventListener("click", () => tvCopyModal?.classList.add("hidden"));
  tvCopyModal?.addEventListener("click", (e) => {
    if (e.target === tvCopyModal) tvCopyModal.classList.add("hidden");
  });

  // Smooth ~30fps Canvas Live Pulse & Spring Bid/Ask Glide Loop
  let _lastAnimTs = 0;
  function _animPulseTick(ts) {
    if (state.market && state.market.quote) {
      const tb = Number(state.market.quote.bid || 0);
      const ta = Number(state.market.quote.ask || tb);
      if (tb > 0) {
        state.smoothBid = (state.smoothBid == null || Math.abs(tb - state.smoothBid) > 30)
          ? tb
          : state.smoothBid + (tb - state.smoothBid) * 0.35;
        state.smoothAsk = (state.smoothAsk == null || Math.abs(ta - state.smoothAsk) > 30)
          ? ta
          : state.smoothAsk + (ta - state.smoothAsk) * 0.35;
      }
    }
    if (
      state.fxEnabled &&
      !document.hidden &&
      state.market &&
      state.chartMode !== "tradingview" &&
      state.chartMode !== "mt5" &&
      !state.isDraggingChart &&
      !state.drawDraft &&
      state.panOffset === 0 &&
      ts - _lastAnimTs >= 180
    ) {
      _lastAnimTs = ts;
      if (state.chartMode !== "heatmap-only") drawChart();
      if (state.chartMode === "mt5" || state.chartMode === "mt5-heatmap") drawMt5MiniTickChart();
    }
    window.requestAnimationFrame(_animPulseTick);
  }
  if (!window.matchMedia || !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.requestAnimationFrame(_animPulseTick);
  }
})();
