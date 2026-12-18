# Lirunex XAUUSD MT5 Trading Dashboard Pro

A native MQL5 **manual trading assistant** and multi-timeframe analytical dashboard built specifically for **XAUUSD** on **Lirunex MetaTrader 5 (Standard Account)**.

> **Important Notice**: This Expert Advisor is strictly a **manual trading assistant**. It **never** opens trades automatically. Every order requires an explicit click on `BUY` or `SELL` followed by an explicit click on `CONFIRM` inside the dashboard confirmation bar. No strategy or tool guarantees profits.

---

## 1. Files Included

- `Lirunex_XAUUSD_Dashboard_Pro.mq5` — Complete native MQL5 Expert Advisor source code (no external DLLs).
- `Lirunex_XAUUSD_Dashboard_Pro.ex5` — Compiled MT5 Expert Advisor binary (compiled cleanly with `MetaEditor64.exe`).
- `lirunex_telegram.cfg.example` — Template for secure, file-based Telegram credentials.
- `README.md` — Installation, Lirunex broker configuration, dashboard guide, backtesting, and risk management documentation.

---

## 2. Installation Instructions

1. Open **Lirunex MetaTrader 5**.
2. Click **File -> Open Data Folder**.
3. Navigate to `MQL5\Experts\` (create a subfolder such as `MQL5\Experts\Lirunex\` if desired).
4. Copy `Lirunex_XAUUSD_Dashboard_Pro.mq5` (and optionally `.ex5`) into that folder.
5. *(If compiling manually)* Double-click `Lirunex_XAUUSD_Dashboard_Pro.mq5` to open **MetaEditor**, then press **F7 (Compile)** and confirm `0 errors, 0 warnings`.
6. Back in MetaTrader 5, right-click **Expert Advisors** in the **Navigator** window and click **Refresh**.
7. Open an **XAUUSD** chart (e.g., `M15` or `H1`), then drag **Lirunex_XAUUSD_Dashboard_Pro** onto the chart.
8. In the EA properties dialog:
   - Under **Common**, check **Allow Algo Trading** (required in MT5 so the EA is permitted to send manual button orders via `CTrade`).
   - Click **OK**, and ensure the **Algo Trading** button on the MT5 toolbar is enabled (green).

---

## 3. Lirunex Broker Configuration Instructions

### A. Symbol & Suffix Detection
- Lirunex Standard accounts typically list Gold as `XAUUSD` (or with a broker suffix depending on account server/group).
- Leave `InpBaseSymbol = "XAUUSD"` and `InpSymbolOverride = ""` to automatically detect the chart's XAUUSD symbol or scan Market Watch / broker symbols starting with `XAUUSD`.
- If your Lirunex account uses a custom symbol name, enter it explicitly in `InpSymbolOverride`.
- The EA automatically reads live broker specifications from MT5:
  - `SYMBOL_TRADE_CONTRACT_SIZE`
  - `SYMBOL_VOLUME_MIN`, `SYMBOL_VOLUME_MAX`, `SYMBOL_VOLUME_STEP`
  - `SYMBOL_TRADE_TICK_SIZE`, `SYMBOL_TRADE_TICK_VALUE` / `SYMBOL_TRADE_TICK_VALUE_LOSS`
  - `SYMBOL_TRADE_STOPS_LEVEL`, `SYMBOL_TRADE_FREEZE_LEVEL`
  - `SYMBOL_FILLING_MODE` (auto-configured on `CTrade` via `SetTypeFillingBySymbol`)

### B. Spread & Execution Settings
- `InpMaxSpreadUSD` defaults to `0.60` (`$0.60` quote spread). Using quote-currency USD instead of raw points prevents 10x misconfiguration between 2-digit (`0.01`) and 3-digit (`0.001`) Gold feeds.
- `InpSlippagePoints` defaults to `30` points. Adjust according to your Lirunex execution conditions and volatility.

### C. Optional Telegram Alerts (Secure Setup — No DLLs, No Exposed Tokens)
Bot tokens are **never** hardcoded in `.mq5` or stored in `.set` inputs, and are **never** written to MT5 logs.

1. In MT5, go to **Tools -> Options -> Expert Advisors**.
2. Check **Allow WebRequest for listed URL** and add:
   ```text
   https://api.telegram.org
   ```
3. Copy `lirunex_telegram.cfg.example` to:
   - `<MT5 Data Folder>\MQL5\Files\lirunex_telegram.cfg`
4. Edit `lirunex_telegram.cfg` with your `BOT_TOKEN` and `CHAT_ID`.
5. In the EA Inputs tab, set `InpEnableTelegram = true`.
6. Choose which alerts to receive:
   - `InpTG_SignalAlerts` (BUY / SELL multi-timeframe signal transitions, with `InpSignalCooldownSec` anti-spam)
   - `InpTG_OrderExecuted`
   - `InpTG_OrderRejected`
   - `InpTG_SL_TP_Hit` (via `OnTradeTransaction`)
   - `InpTG_DailySummary` (sent once per day at `InpDailySummaryHourGMT`, default `21:00 GMT`)

---

## 4. Dashboard Usage Guide

The dark-theme panel renders directly in the upper-left corner of your MT5 chart and scales automatically with Windows DPI (`TERMINAL_SCREEN_DPI`). Click `-` / `+` in the top-right header to minimize or expand the panel.

### Panel Sections
1. **Market & Contract Card**:
   - Displays resolved symbol, broker company name, contract size, min/max/step lot sizes, tick size & tick value, live **BID / ASK**, live **Spread** (green when `<= InpMaxSpreadUSD`, red when exceeded), and **Current Trading Session** (Sydney, Tokyo, London, New York, and overlaps in GMT).
2. **Account, Exposure & Today's Stats Card**:
   - Displays **Balance**, **Equity**, **Free Margin**, **Floating P/L**, **Open Positions** (`current / InpMaxOpenPositions`), Telegram config status (`TG: ON`, `TG: OFF`, or `TG: NO CFG`), **Today's Closed Trades** (`Trades`, `Wins/Losses`, `Win Rate %`, `Net P/L`), and **Daily Loss Protection** (`Daily Loss % / InpMaxDailyLossPct`, `ACTIVE` or `LOCKED`, with automatic midnight rollover).
3. **Multi-Timeframe Analysis Matrix (`M5`, `M15`, `M30`, `H1`, `H4`) & Support/Resistance**:
   - Evaluates **closed bar #1** (non-repainting) using **EMA 20 / 50 / 200**, **RSI 14**, **MACD (12, 26, 9)**, and **ATR 14**.
   - **Per-TF Signal Rules**:
     - `BUY`: `Close > EMA200`, `EMA20 > EMA50 > EMA200`, `MACD Main > Signal` (with positive or rising histogram), `RSI 14` within `[50.0, 75.0]`, and `ATR > 0`.
     - `SELL`: `Close < EMA200`, `EMA20 < EMA50 < EMA200`, `MACD Main < Signal` (with negative or falling histogram), `RSI 14` within `[25.0, 50.0]`, and `ATR > 0`.
     - `WAIT`: Whenever full alignment is absent.
   - **Overall Trend & Signal**:
     - `Market Trend` weights `H1` and `H4` double (`BULLISH`, `BEARISH`, or `RANGING`).
     - Overall `Signal` (`BUY`, `SELL`, or `WAIT`) requires at least `InpMinTFConfluence` (default `4` of `5`) confirming timeframes plus `H1` & `H4` trend alignment (`InpRequireHTFAlign = true`).
   - Displays **Last Signal Time**, current **ATR** value on `InpATRTimeframe`, and **Support / Resistance** levels (`InpSRLookback` bars on `InpSRTimeframe`, with optional dotted chart lines via `InpDrawSRLines`).
4. **Risk, News Filter & Pre-Trade Calculator Card**:
   - Live-calculates exact **Lot Size**, **Risk Amount ($ and %)**, **ATR Stop Loss Distance**, **Take Profit Distance**, and **Required Margin**.
   - Displays **USD High-Impact News Filter** status (`CLEAR` or `BLOCKED` within `InpNewsMinsBefore` / `InpNewsMinsAfter` of high-impact USD events via MT5 Economic Calendar; skipped automatically in Strategy Tester).
   - Displays exact safety block reasons (`Daily loss limit hit`, `USD News Filter`, `Spread > Max`, `Max positions reached`, `Risk rejected: MinLot ... > 0.50%`, `Low Free Margin`, etc.).
5. **Manual Trading Controls & 2-Step Confirmation**:
   - Clicking `BUY` or `SELL` validates all risk/safety rules and opens an amber **Confirmation Bar** showing exact **Direction, Lot, Entry Price, SL, TP, Risk $, and Countdown (`15s`)**.
   - Click `CONFIRM BUY` / `CONFIRM SELL` to execute, or `CANCEL` (or wait for timeout) to abort.
   - `CLOSE ALL`, `CLOSE BUY`, and `CLOSE SELL` manage open positions on the target symbol (with confirmation enabled by default via `InpConfirmClose = true`).

---

## 5. Backtesting Instructions

Because **Lirunex XAUUSD MT5 Trading Dashboard Pro** is strictly a **manual trading assistant** (`OnTick()` never sends automated orders), standard non-visual optimization/backtesting will produce 0 trades. To test the dashboard, signal engine, and risk sizing on historical Lirunex data:

1. Open **Strategy Tester** in MetaTrader 5 (`Ctrl + R`).
2. Select **Single** test mode.
3. Choose **Expert**: `Lirunex_XAUUSD_Dashboard_Pro`.
4. Choose **Symbol**: `XAUUSD` (or your Lirunex suffixed symbol) and **Timeframe**: e.g. `M15`.
5. Set **Modeling**: `Every tick` or `Every tick based on real ticks`.
6. **Check "Visual mode with the display of charts, indicators and trades"**.
7. Set your **Deposit** (e.g., `$10,000` Standard account) and **Leverage** matching your Lirunex account.
8. Click **Start**.
9. In the Strategy Tester visual window, adjust playback speed and observe the MTF matrix, ATR SL/TP preview, and spread filter. You can click `BUY`, `SELL`, `CONFIRM`, and `CLOSE` buttons directly on the visual chart to verify lot sizing, SL/TP placement, and risk rejections on historical data. *(Note: Telegram `WebRequest` is automatically skipped in Strategy Tester as MT5 disables network requests during testing.)*

---

## 6. Risk Management & Safety Documentation

- **Fixed Fractional Risk (`InpRiskPercent = 0.50%`)**:
  - Capital base defaults to `Min(Balance, Equity)` (`InpCapitalBase = CAPITAL_MIN_BAL_EQ`) so unrealized drawdowns reduce risk and unrealized profits do not inflate sizing.
- **Exact Tick-Based Lot Sizing**:
  - `SL Distance = Max(ATR(14) * 1.5, BrokerStopsLevel + 1 point)` aligned to `SYMBOL_TRADE_TICK_SIZE`.
  - `Loss Per Lot = (SL Distance / TickSize) * TickValueLoss`.
  - `Raw Lots = (Capital * Risk%) / Loss Per Lot`, floored down (`MathFloor`) to `SYMBOL_VOLUME_STEP`.
- **Strict Minimum Lot Rejection**:
  - If `Raw Lots < SYMBOL_VOLUME_MIN` (for example, on a small account where even `0.01` lot exceeds `0.50%` risk), the EA **never** rounds up to `0.01`. It **rejects** the order and states the exact percentage risk that `MinLot` would incur.
- **Take Profit & Risk/Reward**:
  - Default `InpRiskRewardRatio = 2.0` (`1:2` RR relative to the ATR-derived SL distance).
- **Position & Duplicate Order Controls**:
  - `InpMaxOpenPositions = 1` prevents stacking positions.
  - A single-flight execution lock (`g_isExecuting`), `InpOrderCooldownSec` (`3s`), and single-use confirmation state prevent accidental double-clicks or duplicate orders.
- **No Dangerous Sizing Methods**:
  - Zero martingale, zero grid recovery, zero averaging-down automation, and zero uncontrolled lot multipliers.
- **Pre-Send Broker & Margin Checks**:
  - Checks `TERMINAL_CONNECTED`, `TERMINAL_TRADE_ALLOWED`, `MQL_TRADE_ALLOWED`, `ACCOUNT_TRADE_ALLOWED`, `ACCOUNT_TRADE_EXPERT`, `SYMBOL_TRADE_MODE_FULL`, `InpMaxSpreadUSD`, `OrderCalcMargin` vs `FreeMargin * 1.20`, and `SYMBOL_TRADE_STOPS_LEVEL` / `SYMBOL_TRADE_FREEZE_LEVEL` right before sending.
