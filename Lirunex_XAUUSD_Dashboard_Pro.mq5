//+------------------------------------------------------------------+
//|                                Lirunex_XAUUSD_Dashboard_Pro.mq5  |
//|                    Lirunex MT5 Manual Trading Dashboard PRO V2   |
//|                                                                  |
//|  IMPORTANT: Strict Manual Trading Assistant.                     |
//|  This Expert Advisor NEVER opens trades automatically.           |
//|  All orders require explicit user button interaction and         |
//|  manual confirmation before execution.                           |
//+------------------------------------------------------------------+
#property copyright "Lirunex XAUUSD MT5 Trading Dashboard Pro V2"
#property version   "2.00"
#property description "Professional Manual XAUUSD Trading Dashboard PRO V2 for Lirunex MT5."
#property description "MTF EMA/RSI/MACD/ATR, Support/Resistance, Daily Loss Protection, USD News Filter, Strict Risk & Telegram Alerts."

#include <Trade\Trade.mqh>
#include <Trade\PositionInfo.mqh>
#include <Trade\SymbolInfo.mqh>
#include <Trade\AccountInfo.mqh>
#include <Trade\DealInfo.mqh>

//+------------------------------------------------------------------+
//| Enumerations                                                     |
//+------------------------------------------------------------------+
enum ENUM_SIGNAL_STATE
{
   SIGNAL_WAIT = 0,
   SIGNAL_BUY  = 1,
   SIGNAL_SELL = -1
};

enum ENUM_TREND_STATE
{
   TREND_NEUTRAL = 0,
   TREND_BULLISH = 1,
   TREND_BEARISH = -1
};

enum ENUM_CAPITAL_BASE
{
   CAPITAL_MIN_BAL_EQ = 0, // Min(Balance, Equity) [Safest]
   CAPITAL_BALANCE    = 1, // Account Balance
   CAPITAL_EQUITY     = 2  // Account Equity
};

enum ENUM_SIGNAL_MODE
{
   SIGNAL_MODE_M1_SCALP   = 0, // M1 Scalp (Base M1 + M5 Filter)
   SIGNAL_MODE_MTF_STRICT = 1, // MTF Strict (4/6 TFs + H1/H4 Align)
   SIGNAL_MODE_ICT_SMC    = 2  // ICT / SMC (Killzone, Sweep, MSS, FVG/OB)
};

enum ENUM_PENDING_ACTION
{
   ACTION_NONE          = 0,
   ACTION_BUY           = 1,
   ACTION_SELL          = 2,
   ACTION_CLOSE_ALL     = 3,
   ACTION_CLOSE_BUY     = 4,
   ACTION_CLOSE_SELL    = 5,
   ACTION_PARTIAL_CLOSE = 6
};

//+------------------------------------------------------------------+
//| Input Parameters                                                 |
//+------------------------------------------------------------------+
input group "=== 1. Broker & Symbol Configuration ==="
input string            InpBaseSymbol         = "XAUUSD";  // Base Instrument Name
input string            InpSymbolOverride     = "";        // Exact Symbol Override (blank = auto-detect suffix)
input ulong             InpMagicNumber        = 20261201;  // EA Magic Number
input int               InpSlippagePoints     = 30;        // Max Slippage (Points)

input group "=== 2. Risk Management (Strict) ==="
input double            InpRiskPercent        = 0.50;      // Risk Per Trade (%)
input ENUM_CAPITAL_BASE InpCapitalBase        = CAPITAL_MIN_BAL_EQ; // Risk Calculation Base
input int               InpMaxOpenPositions   = 1;         // Max Open Positions Allowed
input bool              InpCountAllSymbolPos  = true;      // Count All Manual/EA Positions on Symbol
input ENUM_TIMEFRAMES   InpATRTimeframe       = PERIOD_M1; // Timeframe for ATR Stop Loss (Base M1)
input int               InpATRPeriod          = 14;        // ATR Period
input double            InpATRMultiplierSL    = 1.50;      // Stop Loss Multiplier (x ATR)
input double            InpRiskRewardRatio    = 2.00;      // Take Profit Risk/Reward Ratio (1:X)
input double            InpMaxSpreadUSD       = 0.60;      // Max Allowed Spread in Quote USD (e.g. $0.60)
input double            InpMinFreeMarginBuf   = 1.20;      // Free Margin Safety Buffer Multiplier (1.20 = 120%)

input group "=== 3. Daily Loss Protection ==="
input bool              InpEnableDailyProt    = true;      // Enable Daily Loss Protection
input double            InpMaxDailyLossPct    = 2.00;      // Max Daily Drawdown Limit (%)

input group "=== 4. High-Impact USD News Filter ==="
input bool              InpEnableNewsFilter   = true;      // Enable High-Impact USD News Filter
input int               InpNewsMinsBefore     = 30;        // Block New Trades Minutes Before News
input int               InpNewsMinsAfter      = 30;        // Block New Trades Minutes After News
input bool              InpNewsFailSafeBlock  = true;      // Fail-Safe Block if Live Calendar Unavailable

input group "=== 5. Support & Resistance Levels ==="
input int               InpSRLookback         = 50;        // Lookback Bars for S/R
input ENUM_TIMEFRAMES   InpSRTimeframe        = PERIOD_M1; // Timeframe for S/R (Base M1)
input bool              InpDrawSRLines        = true;      // Draw S/R Horizontal Lines on Chart

input group "=== 5B. ICT / Smart Money Concepts ==="
input ENUM_TIMEFRAMES   InpICTTimeframe       = PERIOD_M1; // Timeframe for ICT Engine (Base M1)
input int               InpICTRangeBars       = 50;        // Dealing Range Lookback Bars
input bool              InpICTDrawOverlays    = true;      // Draw FVG Boxes & Equilibrium 50% on Chart

input group "=== 6. Technical Analysis Settings ==="
input int               InpEMA_Fast           = 20;        // Fast EMA Period
input int               InpEMA_Mid            = 50;        // Medium EMA Period
input int               InpEMA_Slow           = 200;       // Slow Trend EMA Period
input int               InpRSI_Period         = 14;        // RSI Period
input double            InpRSI_BullMin        = 50.0;      // RSI Bullish Minimum
input double            InpRSI_BullMax        = 75.0;      // RSI Bullish Maximum (Avoid Overbought)
input double            InpRSI_BearMax        = 50.0;      // RSI Bearish Maximum
input double            InpRSI_BearMin        = 25.0;      // RSI Bearish Minimum (Avoid Oversold)
input int               InpMACD_Fast          = 12;        // MACD Fast EMA
input int               InpMACD_Slow          = 26;        // MACD Slow EMA
input int               InpMACD_Signal        = 9;         // MACD Signal SMA
input ENUM_SIGNAL_MODE  InpSignalMode         = SIGNAL_MODE_M1_SCALP; // Signal Trading Mode
input int               InpMinTFConfluence    = 4;         // Min Confirming Timeframes (out of 6) for BUY/SELL
input bool              InpRequireHTFAlign    = true;      // Require H1 & H4 Trend Alignment

input group "=== 7. Safety & Confirmation ==="
input int               InpConfirmTimeoutSec  = 15;        // Manual Confirmation Timeout (Seconds)
input bool              InpConfirmClose       = true;      // Require Confirmation for Close Buttons
input int               InpOrderCooldownSec   = 3;         // Anti-Duplicate Order Cooldown (Seconds)

input group "=== 8. Dashboard Appearance & Local Alerts ==="
input int               InpPanelX             = 14;        // Panel X Offset (px)
input int               InpPanelY             = 24;        // Panel Y Offset (px)
input int               InpFontSizeBase       = 8;         // Base Font Size
input bool              InpSoundAlert         = true;      // Play Local Sound on New BUY/SELL Signal
input bool              InpPopupAlert         = false;     // Show MT5 Popup Alert on New BUY/SELL Signal
input bool              InpEnableWebBridge    = true;      // Export Live MT5 Snapshot for Web Dashboard

input group "=== 9. Optional Telegram Notifications (Secure File Config) ==="
input bool              InpEnableTelegram     = false;     // Enable Telegram Alerts (Reads Token from Config File)
input string            InpTelegramCfgFile    = "lirunex_telegram.cfg"; // Config File in MQL5\Files\
input bool              InpTelegramCommonDir  = false;     // Read Config from Common Terminal Files Folder
input bool              InpTG_SignalAlerts    = true;      // Send BUY/SELL Signal Alerts
input bool              InpTG_OrderExecuted   = true;      // Send Order Executed Alerts
input bool              InpTG_OrderRejected   = true;      // Send Order Rejected Alerts
input bool              InpTG_SL_TP_Hit       = true;      // Send Stop Loss / Take Profit Hit Alerts
input bool              InpTG_DailySummary    = true;      // Send Daily Trading Summary
input int               InpDailySummaryHourGMT= 21;        // Daily Summary Hour (GMT 0-23)
input int               InpSignalCooldownSec  = 300;       // Signal Alert Anti-Spam Cooldown (Seconds)

input group "=== 10. Multi-Pair Market Scanner PRO ==="
input bool              InpEnableScanner      = true;      // Show Multi-Pair Market Scanner PRO Panel
input string            InpScannerSymbols     = "XAUUSD,EURUSD,GBPUSD,USDJPY,XAGUSD"; // Scanner Base Pairs
input ENUM_TIMEFRAMES   InpScannerTF          = PERIOD_M15;// Scanner Primary Timeframe
input int               InpScannerRefreshSec  = 5;         // Scanner Refresh Interval (Seconds)

input group "=== 11. Position Management PRO (Full Options) ==="
input bool              InpEnableTrailingStop = false;     // Enable ATR Trailing Stop on Open Trades
input double            InpTrailStartATR      = 1.00;      // Trailing Activation Profit (x ATR)
input double            InpTrailDistATR       = 1.00;      // Trailing Stop Distance (x ATR)
input double            InpBreakEvenPlusUSD   = 0.10;      // Breakeven SL Lock Offset (+USD Profit)
input double            InpPartialClosePct    = 50.0;      // Partial Close Percentage (%)

//+------------------------------------------------------------------+
//| Constants & Structures                                           |
//+------------------------------------------------------------------+
#define TF_COUNT 6

const ENUM_TIMEFRAMES g_timeframes[TF_COUNT] =
{
   PERIOD_M1,
   PERIOD_M5,
   PERIOD_M15,
   PERIOD_M30,
   PERIOD_H1,
   PERIOD_H4
};

const string g_tfLabels[TF_COUNT] = {"M1", "M5", "M15", "M30", "H1", "H4"};

struct STimeframeAnalysis
{
   ENUM_TIMEFRAMES   tf;
   string            label;
   int               hEmaFast;
   int               hEmaMid;
   int               hEmaSlow;
   int               hRsi;
   int               hMacd;
   int               hAtr;
   bool              dataReady;
   double            close1;
   double            emaFast1;
   double            emaMid1;
   double            emaSlow1;
   double            rsi1;
   double            macdMain1;
   double            macdSig1;
   double            macdHist1;
   double            macdHist2;
   double            atr1;
   ENUM_TREND_STATE  trend;
   ENUM_TREND_STATE  macdState;
   ENUM_SIGNAL_STATE signal;
};

struct SContractSpecs
{
   double   contractSize;
   double   minLot;
   double   maxLot;
   double   lotStep;
   double   tickSize;
   double   tickValue;
   double   tickValueLoss;
   double   point;
   int      digits;
   long     stopsLevel;
   long     freezeLevel;
   long     tradeMode;
};

struct STradePreview
{
   bool     valid;
   string   rejectReason;
   double   bid;
   double   ask;
   double   spreadUSD;
   double   spreadPts;
   double   atrValue;
   double   slDistance;
   double   tpDistance;
   double   lots;
   double   riskAmount;
   double   actualRiskPct;
   double   requiredMargin;
   double   buySL;
   double   buyTP;
   double   sellSL;
   double   sellTP;
};

struct STodayStats
{
   int      trades;
   int      wins;
   int      losses;
   double   winRate;
   double   netProfit;
};

//+------------------------------------------------------------------+
//| Global Variables                                                 |
//+------------------------------------------------------------------+
CTrade            g_trade;
CPositionInfo     g_pos;
CSymbolInfo       g_sym;
CAccountInfo      g_acc;

string            g_symbol            = "";
string            g_objPrefix         = "LXDP2_";
double            g_scale             = 1.0;
bool              g_panelMinimized    = false;
bool              g_ictOverlaysOn     = true;
bool              g_soundAlertsOn     = true;
bool              g_scannerVisible    = true;
bool              g_trailingOn        = false;
datetime          g_lastBridgeExport  = 0;
ulong             g_lastBridgeMs      = 0;
datetime          g_lastCandlesExport = 0;
ulong             g_lastCandlesMs     = 0;
datetime          g_lastScanUpdate    = 0;
double            g_ofPrevBid         = 0.0;
datetime          g_ofBarTime         = 0;
long              g_ofBuyTicks        = 0;
long              g_ofSellTicks       = 0;
long              g_ofCvd             = 0;

#define SCAN_MAX 5
struct SScanItem
{
   string            baseName;
   string            resolvedSymbol;
   int               digits;
   bool              available;
   int               hEma20;
   int               hEma50;
   int               hRsi;
   int               hH1Ema20;
   int               hH1Ema50;
   double            bid;
   double            spreadPts;
   double            rsi;
   ENUM_TREND_STATE  trendTF;
   ENUM_TREND_STATE  trendH1;
   ENUM_SIGNAL_STATE signal;
   int               confPct;
};
SScanItem         g_scan[SCAN_MAX];
int               g_scanCount         = 0;

struct SICTAnalysis
{
   string   killzone;
   bool     kzActive;
   string   zone;
   double   pctInRange;
   double   equilibrium;
   double   bsl;
   double   ssl;
   string   sweep;
   string   mss;
   bool     hasBullFvg;
   double   bullFvgTop;
   double   bullFvgBot;
   datetime bullFvgTime;
   bool     hasBearFvg;
   double   bearFvgTop;
   double   bearFvgBot;
   datetime bearFvgTime;
   bool     hasBullOb;
   double   bullObTop;
   double   bullObBot;
   bool     hasBearOb;
   double   bearObTop;
   double   bearObBot;
};

STimeframeAnalysis g_tfData[TF_COUNT];
SContractSpecs     g_specs;
STradePreview      g_preview;
STodayStats        g_todayStats;
SICTAnalysis       g_ict;

ENUM_SIGNAL_MODE   g_signalMode       = SIGNAL_MODE_M1_SCALP;
ENUM_TREND_STATE   g_overallTrend     = TREND_NEUTRAL;
ENUM_SIGNAL_STATE  g_overallSignal    = SIGNAL_WAIT;
ENUM_SIGNAL_STATE  g_lastAlertSignal  = SIGNAL_WAIT;
bool               g_signalSeeded     = false;
int                g_bullTFs          = 0;
int                g_bearTFs          = 0;
int                g_signalConfPct    = 0;
datetime           g_lastSignalTime   = 0;
datetime           g_lastTGSignalTime = 0;

// Support & Resistance
double             g_supportLevel     = 0.0;
double             g_resistanceLevel  = 0.0;

// Daily Loss Protection
string             g_dailyGVKey       = "";
double             g_dailyStartEquity = 0.0;
double             g_dailyLossPct     = 0.0;
bool               g_dailyLocked      = false;

// News Filter Cache (throttled to avoid log spam)
bool               g_newsBlocked      = false;
string             g_newsStatusText   = "CLEAR";
datetime           g_lastNewsCheck    = 0;
string             g_lastLoggedNews   = "";

// Confirmation & Execution Safety
ENUM_PENDING_ACTION g_pendingAction   = ACTION_NONE;
datetime            g_pendingExpires  = 0;
double              g_pendingLots     = 0.0;
double              g_pendingPrice    = 0.0;
double              g_pendingSL       = 0.0;
double              g_pendingTP       = 0.0;
double              g_pendingRiskUSD  = 0.0;

bool               g_isExecuting      = false;
datetime           g_lastOrderTime    = 0;
string             g_lastStatusMsg    = "READY - Manual Confirmation Required";
color              g_lastStatusColor  = C'148,163,184';

// Telegram Secure State
string             g_tgBotToken       = "";
string             g_tgChatId         = "";
bool               g_tgConfigured     = false;
int                g_lastSummaryDay   = -1;

// Theme Colors (Modern Dark Pro)
const color CLR_BG_PANEL    = C'17,21,30';
const color CLR_BG_CARD     = C'25,31,44';
const color CLR_BG_HEADER   = C'21,26,38';
const color CLR_BORDER      = C'46,56,76';
const color CLR_GOLD        = C'234,179,8';
const color CLR_TEXT_MAIN   = C'236,240,245';
const color CLR_TEXT_MUTED  = C'148,163,184';
const color CLR_GREEN       = C'34,197,94';
const color CLR_GREEN_BTN   = C'21,128,61';
const color CLR_RED         = C'239,68,68';
const color CLR_RED_BTN     = C'185,28,28';
const color CLR_AMBER       = C'245,158,11';
const color CLR_SLATE_BTN   = C'51,65,85';
const color CLR_BLUE_ACCENT = C'59,130,246';

//+------------------------------------------------------------------+
//| Helper: Scale Pixels for DPI                                     |
//+------------------------------------------------------------------+
int S(const int px)
{
   return (int)MathRound(px * g_scale);
}

//+------------------------------------------------------------------+
//| Helper: Short Timeframe String                                   |
//+------------------------------------------------------------------+
string TimeframeToShortStr(const ENUM_TIMEFRAMES tf)
{
   string s = EnumToString(tf);
   StringReplace(s, "PERIOD_", "");
   return s;
}

//+------------------------------------------------------------------+
//| Helper: Determine Volume Decimal Precision from Lot Step         |
//+------------------------------------------------------------------+
int VolumeDigits(const double step)
{
   int d = 0;
   double s = step;
   while(d < 8 && MathAbs(s - MathRound(s)) > 1e-8)
   {
      s *= 10.0;
      d++;
   }
   return d;
}

//+------------------------------------------------------------------+
//| Helper: Align Price to Broker Tick Size & Digits                 |
//+------------------------------------------------------------------+
double NormalizePriceToTick(const double price)
{
   if(g_specs.tickSize <= 0.0)
      return NormalizeDouble(price, g_specs.digits);
   double aligned = MathRound(price / g_specs.tickSize) * g_specs.tickSize;
   return NormalizeDouble(aligned, g_specs.digits);
}

//+------------------------------------------------------------------+
//| Helper: Resolve Lirunex Symbol (with Suffix Support)             |
//+------------------------------------------------------------------+
string ResolveTargetSymbol()
{
   if(StringLen(InpSymbolOverride) > 0)
   {
      if(SymbolSelect(InpSymbolOverride, true))
         return InpSymbolOverride;
   }

   string baseUpper = InpBaseSymbol;
   StringToUpper(baseUpper);

   string chartUpper = _Symbol;
   StringToUpper(chartUpper);
   if(StringFind(chartUpper, baseUpper) >= 0)
      return _Symbol;

   for(int pass = 0; pass < 2; pass++)
   {
      bool selectedOnly = (pass == 0);
      int total = SymbolsTotal(selectedOnly);
      for(int i = 0; i < total; i++)
      {
         string candidate = SymbolName(i, selectedOnly);
         string candUpper = candidate;
         StringToUpper(candUpper);
         if(StringFind(candUpper, baseUpper) == 0)
         {
            if(SymbolSelect(candidate, true))
               return candidate;
         }
      }
   }
   return _Symbol;
}

//+------------------------------------------------------------------+
//| Helper: Read Contract Specifications                             |
//+------------------------------------------------------------------+
bool RefreshContractSpecs()
{
   if(!g_sym.Name(g_symbol))
      return false;

   g_sym.Refresh();
   g_specs.contractSize  = SymbolInfoDouble(g_symbol, SYMBOL_TRADE_CONTRACT_SIZE);
   g_specs.minLot        = SymbolInfoDouble(g_symbol, SYMBOL_VOLUME_MIN);
   g_specs.maxLot        = SymbolInfoDouble(g_symbol, SYMBOL_VOLUME_MAX);
   g_specs.lotStep       = SymbolInfoDouble(g_symbol, SYMBOL_VOLUME_STEP);
   g_specs.tickSize      = SymbolInfoDouble(g_symbol, SYMBOL_TRADE_TICK_SIZE);
   g_specs.tickValue     = SymbolInfoDouble(g_symbol, SYMBOL_TRADE_TICK_VALUE);
   g_specs.tickValueLoss = SymbolInfoDouble(g_symbol, SYMBOL_TRADE_TICK_VALUE_LOSS);
   if(g_specs.tickValueLoss <= 0.0)
      g_specs.tickValueLoss = g_specs.tickValue;

   g_specs.point         = SymbolInfoDouble(g_symbol, SYMBOL_POINT);
   g_specs.digits        = (int)SymbolInfoInteger(g_symbol, SYMBOL_DIGITS);
   g_specs.stopsLevel    = SymbolInfoInteger(g_symbol, SYMBOL_TRADE_STOPS_LEVEL);
   g_specs.freezeLevel   = SymbolInfoInteger(g_symbol, SYMBOL_TRADE_FREEZE_LEVEL);
   g_specs.tradeMode     = SymbolInfoInteger(g_symbol, SYMBOL_TRADE_MODE);

   return (g_specs.point > 0.0 && g_specs.tickSize > 0.0 && g_specs.lotStep > 0.0);
}

//+------------------------------------------------------------------+
//| Daily Loss Protection (With Automatic Midnight Rollover)         |
//+------------------------------------------------------------------+
string BuildDailyGVKey()
{
   MqlDateTime dt;
   TimeToStruct(TimeCurrent(), dt);
   return StringFormat("LXDP2_EQ_%I64d_%I64u_%04d%02d%02d",
                       AccountInfoInteger(ACCOUNT_LOGIN), InpMagicNumber,
                       dt.year, dt.mon, dt.day);
}

void UpdateDailyProtection()
{
   string key = BuildDailyGVKey();
   if(key != g_dailyGVKey)
   {
      g_dailyGVKey = key;
      if(GlobalVariableCheck(g_dailyGVKey))
         g_dailyStartEquity = GlobalVariableGet(g_dailyGVKey);
      else
      {
         g_dailyStartEquity = g_acc.Equity();
         if(g_dailyStartEquity > 0.0)
            GlobalVariableSet(g_dailyGVKey, g_dailyStartEquity);
      }
   }

   double equity = g_acc.Equity();
   if(g_dailyStartEquity > 0.0)
      g_dailyLossPct = ((g_dailyStartEquity - equity) / g_dailyStartEquity) * 100.0;
   else
      g_dailyLossPct = 0.0;

   g_dailyLocked = (InpEnableDailyProt && g_dailyLossPct >= InpMaxDailyLossPct);
}

//+------------------------------------------------------------------+
//| USD High-Impact News Filter (Throttled & Tester-Aware)           |
//+------------------------------------------------------------------+
void RefreshNewsFilter(const bool forceCheck = false)
{
   if(!InpEnableNewsFilter)
   {
      g_newsBlocked    = false;
      g_newsStatusText = "DISABLED";
      return;
   }

   if(MQLInfoInteger(MQL_TESTER))
   {
      g_newsBlocked    = false;
      g_newsStatusText = "TESTER (N/A)";
      return;
   }

   datetime nowUtc = TimeTradeServer();
   if(nowUtc <= 0)
      nowUtc = TimeCurrent();

   if(!forceCheck && (nowUtc - g_lastNewsCheck) < 30)
      return;

   g_lastNewsCheck = nowUtc;

   MqlCalendarValue values[];
   ResetLastError();
   int count = CalendarValueHistory(values,
                                    nowUtc - InpNewsMinsAfter * 60,
                                    nowUtc + InpNewsMinsBefore * 60,
                                    NULL,
                                    "USD");
   if(count < 0)
   {
      g_newsBlocked    = InpNewsFailSafeBlock;
      g_newsStatusText = InpNewsFailSafeBlock ? "BLOCKED (No Calendar)" : "CAL UNAVAIL";
      if(g_lastLoggedNews != g_newsStatusText)
      {
         Print("[Lirunex Pro V2] Economic calendar unavailable (err=", GetLastError(), ").");
         g_lastLoggedNews = g_newsStatusText;
      }
      return;
   }

   for(int i = 0; i < count; i++)
   {
      MqlCalendarEvent ev;
      if(!CalendarEventById(values[i].event_id, ev))
         continue;

      if(ev.importance == CALENDAR_IMPORTANCE_HIGH)
      {
         datetime evTime = values[i].time;
         if(evTime >= nowUtc - InpNewsMinsAfter * 60 &&
            evTime <= nowUtc + InpNewsMinsBefore * 60)
         {
            g_newsBlocked = true;
            string evName = ev.name;
            if(StringLen(evName) > 22)
               evName = StringSubstr(evName, 0, 22) + "..";
            g_newsStatusText = "BLOCKED: " + evName;
            if(g_lastLoggedNews != g_newsStatusText)
            {
               Print("[Lirunex Pro V2] High-impact USD news window active: ", ev.name);
               g_lastLoggedNews = g_newsStatusText;
            }
            return;
         }
      }
   }

   g_newsBlocked    = false;
   g_newsStatusText = "CLEAR";
   g_lastLoggedNews = "";
}

//+------------------------------------------------------------------+
//| Helper: Load Secure Telegram Config (Never Hardcoded or Logged)  |
//+------------------------------------------------------------------+
void LoadTelegramConfig()
{
   g_tgBotToken   = "";
   g_tgChatId     = "";
   g_tgConfigured = false;

   if(!InpEnableTelegram || StringLen(InpTelegramCfgFile) == 0)
      return;

   int flags = FILE_READ | FILE_TXT | FILE_ANSI;
   if(InpTelegramCommonDir)
      flags |= FILE_COMMON;

   if(!FileIsExist(InpTelegramCfgFile, InpTelegramCommonDir ? FILE_COMMON : 0))
   {
      Print("Telegram enabled, but config file not found in MQL5\\Files\\", InpTelegramCfgFile);
      return;
   }

   int handle = FileOpen(InpTelegramCfgFile, flags);
   if(handle == INVALID_HANDLE)
   {
      Print("Unable to open Telegram config file. Error: ", GetLastError());
      return;
   }

   while(!FileIsEnding(handle))
   {
      string line = FileReadString(handle);
      StringTrimLeft(line);
      StringTrimRight(line);
      if(StringLen(line) == 0 || StringSubstr(line, 0, 1) == "#")
         continue;

      int eqPos = StringFind(line, "=");
      if(eqPos <= 0)
         continue;

      string key = StringSubstr(line, 0, eqPos);
      string val = StringSubstr(line, eqPos + 1);
      StringTrimLeft(key);
      StringTrimRight(key);
      StringTrimLeft(val);
      StringTrimRight(val);
      StringToUpper(key);

      if(key == "BOT_TOKEN")
         g_tgBotToken = val;
      else if(key == "CHAT_ID")
         g_tgChatId = val;
   }
   FileClose(handle);

   if(StringLen(g_tgBotToken) > 10 &&
      StringLen(g_tgChatId) > 0 &&
      StringFind(g_tgBotToken, "YOUR_") < 0 &&
      StringFind(g_tgChatId, "YOUR_") < 0)
   {
      g_tgConfigured = true;
      Print("Telegram configuration loaded securely from config file.");
   }
   else
   {
      g_tgBotToken = "";
      g_tgChatId   = "";
      Print("Telegram config file contains placeholder or incomplete credentials; alerts disabled.");
   }
}

//+------------------------------------------------------------------+
//| Helper: JSON Escape for Telegram Payload                         |
//+------------------------------------------------------------------+
string EscapeJson(const string text)
{
   string out = text;
   StringReplace(out, "\\", "\\\\");
   StringReplace(out, "\"", "\\\"");
   StringReplace(out, "\r", "");
   StringReplace(out, "\n", "\\n");
   return out;
}

//+------------------------------------------------------------------+
//| Helper: Send Telegram Alert (Never Exposes Token in Logs)        |
//+------------------------------------------------------------------+
void SendTelegramMessage(const string message)
{
   if(!InpEnableTelegram || !g_tgConfigured)
      return;

   if(MQLInfoInteger(MQL_TESTER))
      return;

   string url     = "https://api.telegram.org/bot" + g_tgBotToken + "/sendMessage";
   string headers = "Content-Type: application/json\r\n";

   string chatIds[];
   int count = StringSplit(g_tgChatId, ',', chatIds);
   if(count <= 0)
      return;

   for(int i = 0; i < count; i++)
   {
      string cid = chatIds[i];
      StringTrimLeft(cid);
      StringTrimRight(cid);
      if(StringLen(cid) == 0 || StringFind(cid, "YOUR_") >= 0)
         continue;

      string payload = "{\"chat_id\":\"" + EscapeJson(cid) +
                       "\",\"text\":\"" + EscapeJson(message) + "\"}";

      char postData[];
      int bytes = StringToCharArray(payload, postData, 0, WHOLE_ARRAY, CP_UTF8);
      if(bytes > 0)
         ArrayResize(postData, bytes - 1);

      char   resultData[];
      string resultHeaders = "";

      ResetLastError();
      int res = WebRequest("POST", url, headers, 4000, postData, resultData, resultHeaders);
      if(res == -1)
      {
         int err = GetLastError();
         if(err == 4014)
            Print("Telegram alert blocked: Add https://api.telegram.org to MT5 Allowed WebRequest URLs.");
         else
            Print("Telegram WebRequest failed. Error code: ", err);
      }
      else if(res != 200)
      {
         Print("Telegram API returned HTTP status: ", res);
      }
   }
}

//+------------------------------------------------------------------+
//| Indicator Initialization & Cleanup                               |
//+------------------------------------------------------------------+
bool InitIndicators()
{
   for(int i = 0; i < TF_COUNT; i++)
   {
      g_tfData[i].tf        = g_timeframes[i];
      g_tfData[i].label     = g_tfLabels[i];
      g_tfData[i].dataReady = false;
      g_tfData[i].trend     = TREND_NEUTRAL;
      g_tfData[i].macdState = TREND_NEUTRAL;
      g_tfData[i].signal    = SIGNAL_WAIT;

      g_tfData[i].hEmaFast  = iMA(g_symbol, g_tfData[i].tf, InpEMA_Fast, 0, MODE_EMA, PRICE_CLOSE);
      g_tfData[i].hEmaMid   = iMA(g_symbol, g_tfData[i].tf, InpEMA_Mid,  0, MODE_EMA, PRICE_CLOSE);
      g_tfData[i].hEmaSlow  = iMA(g_symbol, g_tfData[i].tf, InpEMA_Slow, 0, MODE_EMA, PRICE_CLOSE);
      g_tfData[i].hRsi      = iRSI(g_symbol, g_tfData[i].tf, InpRSI_Period, PRICE_CLOSE);
      g_tfData[i].hMacd     = iMACD(g_symbol, g_tfData[i].tf, InpMACD_Fast, InpMACD_Slow, InpMACD_Signal, PRICE_CLOSE);
      g_tfData[i].hAtr      = iATR(g_symbol, g_tfData[i].tf, InpATRPeriod);

      if(g_tfData[i].hEmaFast == INVALID_HANDLE ||
         g_tfData[i].hEmaMid  == INVALID_HANDLE ||
         g_tfData[i].hEmaSlow == INVALID_HANDLE ||
         g_tfData[i].hRsi     == INVALID_HANDLE ||
         g_tfData[i].hMacd    == INVALID_HANDLE ||
         g_tfData[i].hAtr     == INVALID_HANDLE)
      {
         Print("Failed to create indicator handle on ", g_symbol, " ", g_tfData[i].label, ". Error: ", GetLastError());
         return false;
      }
   }
   return true;
}

void ReleaseIndicators()
{
   for(int i = 0; i < TF_COUNT; i++)
   {
      if(g_tfData[i].hEmaFast != INVALID_HANDLE) { IndicatorRelease(g_tfData[i].hEmaFast); g_tfData[i].hEmaFast = INVALID_HANDLE; }
      if(g_tfData[i].hEmaMid  != INVALID_HANDLE) { IndicatorRelease(g_tfData[i].hEmaMid);  g_tfData[i].hEmaMid  = INVALID_HANDLE; }
      if(g_tfData[i].hEmaSlow != INVALID_HANDLE) { IndicatorRelease(g_tfData[i].hEmaSlow); g_tfData[i].hEmaSlow = INVALID_HANDLE; }
      if(g_tfData[i].hRsi     != INVALID_HANDLE) { IndicatorRelease(g_tfData[i].hRsi);     g_tfData[i].hRsi     = INVALID_HANDLE; }
      if(g_tfData[i].hMacd    != INVALID_HANDLE) { IndicatorRelease(g_tfData[i].hMacd);    g_tfData[i].hMacd    = INVALID_HANDLE; }
      if(g_tfData[i].hAtr     != INVALID_HANDLE) { IndicatorRelease(g_tfData[i].hAtr);     g_tfData[i].hAtr     = INVALID_HANDLE; }
   }
}

string ResolveScannerPairSymbol(const string baseSym)
{
   string upper = baseSym;
   StringToUpper(upper);
   StringTrimLeft(upper);
   StringTrimRight(upper);
   if(StringLen(upper) == 0) return "";
   if(StringFind(g_symbol, upper) == 0)
      return g_symbol;

   string suffix = "";
   if(StringLen(g_symbol) > 6 && StringFind(g_symbol, "XAUUSD") == 0)
      suffix = StringSubstr(g_symbol, 6);

   if(StringLen(suffix) > 0)
   {
      string candidate = upper + suffix;
      if(SymbolSelect(candidate, true))
         return candidate;
   }
   if(SymbolSelect(upper, true))
      return upper;

   int total = SymbolsTotal(false);
   for(int i = 0; i < total; i++)
   {
      string s = SymbolName(i, false);
      string su = s;
      StringToUpper(su);
      if(StringFind(su, upper) == 0)
      {
         SymbolSelect(s, true);
         return s;
      }
   }
   return upper;
}

void ReleaseScanner()
{
   for(int i = 0; i < SCAN_MAX; i++)
   {
      if(g_scan[i].hEma20   != INVALID_HANDLE) { IndicatorRelease(g_scan[i].hEma20);   g_scan[i].hEma20   = INVALID_HANDLE; }
      if(g_scan[i].hEma50   != INVALID_HANDLE) { IndicatorRelease(g_scan[i].hEma50);   g_scan[i].hEma50   = INVALID_HANDLE; }
      if(g_scan[i].hRsi     != INVALID_HANDLE) { IndicatorRelease(g_scan[i].hRsi);     g_scan[i].hRsi     = INVALID_HANDLE; }
      if(g_scan[i].hH1Ema20 != INVALID_HANDLE) { IndicatorRelease(g_scan[i].hH1Ema20); g_scan[i].hH1Ema20 = INVALID_HANDLE; }
      if(g_scan[i].hH1Ema50 != INVALID_HANDLE) { IndicatorRelease(g_scan[i].hH1Ema50); g_scan[i].hH1Ema50 = INVALID_HANDLE; }
      g_scan[i].available = false;
   }
   g_scanCount = 0;
}

void InitScanner()
{
   ReleaseScanner();
   string parts[];
   int cnt = StringSplit(InpScannerSymbols, ',', parts);
   if(cnt <= 0) return;

   for(int i = 0; i < cnt && g_scanCount < SCAN_MAX; i++)
   {
      string b = parts[i];
      StringTrimLeft(b);
      StringTrimRight(b);
      StringToUpper(b);
      if(StringLen(b) == 0) continue;

      int idx = g_scanCount++;
      g_scan[idx].baseName       = b;
      g_scan[idx].resolvedSymbol = ResolveScannerPairSymbol(b);
      g_scan[idx].available      = SymbolSelect(g_scan[idx].resolvedSymbol, true);
      g_scan[idx].digits         = (int)SymbolInfoInteger(g_scan[idx].resolvedSymbol, SYMBOL_DIGITS);
      if(g_scan[idx].digits <= 0) g_scan[idx].digits = 2;
      g_scan[idx].hEma20         = INVALID_HANDLE;
      g_scan[idx].hEma50         = INVALID_HANDLE;
      g_scan[idx].hRsi           = INVALID_HANDLE;
      g_scan[idx].hH1Ema20       = INVALID_HANDLE;
      g_scan[idx].hH1Ema50       = INVALID_HANDLE;
      g_scan[idx].bid            = 0.0;
      g_scan[idx].spreadPts      = 0.0;
      g_scan[idx].rsi            = 50.0;
      g_scan[idx].trendTF        = TREND_NEUTRAL;
      g_scan[idx].trendH1        = TREND_NEUTRAL;
      g_scan[idx].signal         = SIGNAL_WAIT;
      g_scan[idx].confPct        = 0;

      if(g_scan[idx].available && g_scan[idx].resolvedSymbol != g_symbol)
      {
         g_scan[idx].hEma20   = iMA(g_scan[idx].resolvedSymbol, InpScannerTF, InpEMA_Fast, 0, MODE_EMA, PRICE_CLOSE);
         g_scan[idx].hEma50   = iMA(g_scan[idx].resolvedSymbol, InpScannerTF, InpEMA_Mid,  0, MODE_EMA, PRICE_CLOSE);
         g_scan[idx].hRsi     = iRSI(g_scan[idx].resolvedSymbol, InpScannerTF, InpRSI_Period, PRICE_CLOSE);
         g_scan[idx].hH1Ema20 = iMA(g_scan[idx].resolvedSymbol, PERIOD_H1, InpEMA_Fast, 0, MODE_EMA, PRICE_CLOSE);
         g_scan[idx].hH1Ema50 = iMA(g_scan[idx].resolvedSymbol, PERIOD_H1, InpEMA_Mid,  0, MODE_EMA, PRICE_CLOSE);
      }
   }
}

void UpdateScanner(const bool force = false)
{
   datetime now = TimeLocal();
   if(!force && (now - g_lastScanUpdate) < MathMax(1, InpScannerRefreshSec))
      return;
   g_lastScanUpdate = now;

   for(int i = 0; i < g_scanCount; i++)
   {
      string sym = g_scan[i].resolvedSymbol;
      if(sym == g_symbol)
      {
         g_scan[i].available = true;
         g_scan[i].digits    = g_specs.digits;
         g_scan[i].bid       = g_preview.bid;
         g_scan[i].spreadPts = g_preview.spreadPts;
         g_scan[i].rsi       = g_tfData[2].dataReady ? g_tfData[2].rsi1 : 50.0;
         g_scan[i].trendTF   = g_tfData[2].dataReady ? g_tfData[2].trend : TREND_NEUTRAL;
         g_scan[i].trendH1   = g_tfData[4].dataReady ? g_tfData[4].trend : TREND_NEUTRAL;
         g_scan[i].signal    = g_overallSignal;
         g_scan[i].confPct   = g_signalConfPct;
         continue;
      }

      if(!g_scan[i].available) continue;
      g_scan[i].bid       = SymbolInfoDouble(sym, SYMBOL_BID);
      g_scan[i].spreadPts = (double)SymbolInfoInteger(sym, SYMBOL_SPREAD);

      double e20[], e50[], rsiArr[], h1e20[], h1e50[];
      if(!CopyBarValues(g_scan[i].hEma20, 0, 1, 1, e20) ||
         !CopyBarValues(g_scan[i].hEma50, 0, 1, 1, e50) ||
         !CopyBarValues(g_scan[i].hRsi,   0, 1, 1, rsiArr) ||
         !CopyBarValues(g_scan[i].hH1Ema20, 0, 1, 1, h1e20) ||
         !CopyBarValues(g_scan[i].hH1Ema50, 0, 1, 1, h1e50))
         continue;

      double c1 = iClose(sym, InpScannerTF, 1);
      g_scan[i].rsi = rsiArr[0];
      g_scan[i].trendTF = (c1 > e20[0] && e20[0] > e50[0]) ? TREND_BULLISH :
                          ((c1 < e20[0] && e20[0] < e50[0]) ? TREND_BEARISH : TREND_NEUTRAL);
      g_scan[i].trendH1 = (h1e20[0] > h1e50[0]) ? TREND_BULLISH :
                          ((h1e20[0] < h1e50[0]) ? TREND_BEARISH : TREND_NEUTRAL);

      int bullPts = 0, bearPts = 0;
      if(g_scan[i].trendTF == TREND_BULLISH) bullPts += 2;
      else if(g_scan[i].trendTF == TREND_BEARISH) bearPts += 2;
      if(g_scan[i].trendH1 == TREND_BULLISH) bullPts += 2;
      else if(g_scan[i].trendH1 == TREND_BEARISH) bearPts += 2;
      if(g_scan[i].rsi >= 52.0 && g_scan[i].rsi <= 74.0) bullPts += 2;
      else if(g_scan[i].rsi <= 48.0 && g_scan[i].rsi >= 26.0) bearPts += 2;

      g_scan[i].confPct = (int)MathRound((MathMax(bullPts, bearPts) / 6.0) * 100.0);
      if(bullPts == 6)      g_scan[i].signal = SIGNAL_BUY;
      else if(bearPts == 6) g_scan[i].signal = SIGNAL_SELL;
      else                  g_scan[i].signal = SIGNAL_WAIT;
   }
}

//+------------------------------------------------------------------+
//| Helper: Safe Single-Buffer Read at Closed Bars                   |
//+------------------------------------------------------------------+
bool CopyBarValues(const int handle, const int bufferIdx, const int startBar, const int count, double &outArr[])
{
   if(handle == INVALID_HANDLE)
      return false;
   if(BarsCalculated(handle) < startBar + count + 2)
      return false;
   ArraySetAsSeries(outArr, true);
   int copied = CopyBuffer(handle, bufferIdx, startBar, count, outArr);
   return (copied == count);
}

//+------------------------------------------------------------------+
//| Support & Resistance Calculator                                  |
//+------------------------------------------------------------------+
void UpdateSupportResistance()
{
   if(Bars(g_symbol, InpSRTimeframe) < InpSRLookback + 2)
      return;

   int lowIdx  = iLowest(g_symbol, InpSRTimeframe, MODE_LOW, InpSRLookback, 1);
   int highIdx = iHighest(g_symbol, InpSRTimeframe, MODE_HIGH, InpSRLookback, 1);

   if(lowIdx >= 0)
      g_supportLevel = iLow(g_symbol, InpSRTimeframe, lowIdx);
   if(highIdx >= 0)
      g_resistanceLevel = iHigh(g_symbol, InpSRTimeframe, highIdx);

   if(InpDrawSRLines && g_symbol == _Symbol)
   {
      string supName = g_objPrefix + "LINE_SUP";
      string resName = g_objPrefix + "LINE_RES";

      if(g_supportLevel > 0.0)
      {
         if(ObjectFind(0, supName) < 0)
            ObjectCreate(0, supName, OBJ_HLINE, 0, 0, g_supportLevel);
         ObjectSetDouble(0, supName, OBJPROP_PRICE, g_supportLevel);
         ObjectSetInteger(0, supName, OBJPROP_COLOR, CLR_GREEN);
         ObjectSetInteger(0, supName, OBJPROP_STYLE, STYLE_DOT);
         ObjectSetInteger(0, supName, OBJPROP_WIDTH, 1);
         ObjectSetInteger(0, supName, OBJPROP_BACK, true);
         ObjectSetInteger(0, supName, OBJPROP_SELECTABLE, false);
         ObjectSetString(0, supName, OBJPROP_TOOLTIP, "Support (" + TimeframeToShortStr(InpSRTimeframe) + ")");
      }

      if(g_resistanceLevel > 0.0)
      {
         if(ObjectFind(0, resName) < 0)
            ObjectCreate(0, resName, OBJ_HLINE, 0, 0, g_resistanceLevel);
         ObjectSetDouble(0, resName, OBJPROP_PRICE, g_resistanceLevel);
         ObjectSetInteger(0, resName, OBJPROP_COLOR, CLR_RED);
         ObjectSetInteger(0, resName, OBJPROP_STYLE, STYLE_DOT);
         ObjectSetInteger(0, resName, OBJPROP_WIDTH, 1);
         ObjectSetInteger(0, resName, OBJPROP_BACK, true);
         ObjectSetInteger(0, resName, OBJPROP_SELECTABLE, false);
         ObjectSetString(0, resName, OBJPROP_TOOLTIP, "Resistance (" + TimeframeToShortStr(InpSRTimeframe) + ")");
      }
   }
}

//+------------------------------------------------------------------+
//| ICT / Smart Money Concepts Engine                                |
//+------------------------------------------------------------------+
string GetICTKillzone(bool &isActive)
{
   MqlDateTime gmt;
   TimeGMT(gmt);
   int h = gmt.hour;
   isActive = true;
   if(h >= 0  && h < 4)  return "ASIAN KZ";
   if(h >= 7  && h < 10) return "LONDON KZ";
   if(h >= 12 && h < 15) return "NY AM KZ";
   if(h >= 15 && h < 17) return "LDN CLOSE";
   if(h >= 18 && h < 20) return "NY PM KZ";
   isActive = false;
   return "OFF-KZ";
}

void DrawICTHLine(const string name, const double price, const color clr, const ENUM_LINE_STYLE style, const string tooltip)
{
   string full = g_objPrefix + name;
   if(ObjectFind(0, full) < 0)
      ObjectCreate(0, full, OBJ_HLINE, 0, 0, price);
   ObjectSetDouble(0, full, OBJPROP_PRICE, price);
   ObjectSetInteger(0, full, OBJPROP_COLOR, clr);
   ObjectSetInteger(0, full, OBJPROP_STYLE, style);
   ObjectSetInteger(0, full, OBJPROP_BACK, true);
   ObjectSetInteger(0, full, OBJPROP_SELECTABLE, false);
   ObjectSetString(0, full, OBJPROP_TOOLTIP, tooltip);
}

void DrawICTRect(const string name, const datetime t1, const double p1, const datetime t2, const double p2, const color clr)
{
   string full = g_objPrefix + name;
   if(ObjectFind(0, full) < 0)
      ObjectCreate(0, full, OBJ_RECTANGLE, 0, t1, p1, t2, p2);
   ObjectSetInteger(0, full, OBJPROP_TIME, 0, t1);
   ObjectSetDouble(0,  full, OBJPROP_PRICE, 0, p1);
   ObjectSetInteger(0, full, OBJPROP_TIME, 1, t2);
   ObjectSetDouble(0,  full, OBJPROP_PRICE, 1, p2);
   ObjectSetInteger(0, full, OBJPROP_COLOR, clr);
   ObjectSetInteger(0, full, OBJPROP_FILL, true);
   ObjectSetInteger(0, full, OBJPROP_BACK, true);
   ObjectSetInteger(0, full, OBJPROP_SELECTABLE, false);
}

void UpdateICTAnalysis()
{
   ZeroMemory(g_ict);
   g_ict.killzone = GetICTKillzone(g_ict.kzActive);
   g_ict.zone     = "EQUILIBRIUM";
   g_ict.sweep    = "NONE";
   g_ict.mss      = "NEUTRAL";

   int needed = MathMax(120, InpICTRangeBars + 10);
   if(Bars(g_symbol, InpICTTimeframe) < needed)
      return;

   MqlRates rates[];
   ArraySetAsSeries(rates, true); // index 1 = last closed candle
   int copied = CopyRates(g_symbol, InpICTTimeframe, 0, needed, rates);
   if(copied < needed)
      return;

   double lastClose = rates[1].close;

   // 1. Dealing Range (Premium / Equilibrium / Discount)
   double dHigh = rates[1].high;
   double dLow  = rates[1].low;
   for(int i = 2; i <= InpICTRangeBars; i++)
   {
      if(rates[i].high > dHigh) dHigh = rates[i].high;
      if(rates[i].low  < dLow)  dLow  = rates[i].low;
   }
   double eq  = (dHigh + dLow) * 0.5;
   double rng = MathMax(g_specs.point, dHigh - dLow);
   g_ict.equilibrium = NormalizePriceToTick(eq);
   g_ict.pctInRange  = ((lastClose - dLow) / rng) * 100.0;
   if(lastClose > eq)      g_ict.zone = "PREMIUM";
   else if(lastClose < eq) g_ict.zone = "DISCOUNT";

   // 2. Swing High/Low (5-bar fractals) -> BSL / SSL
   double latestSH = 0.0, latestSL = 0.0;
   int shBar = -1, slBar = -1;
   for(int i = 3; i < needed - 3; i++)
   {
      if(latestSH == 0.0 &&
         rates[i].high > rates[i+1].high && rates[i].high >= rates[i+2].high &&
         rates[i].high > rates[i-1].high && rates[i].high >= rates[i-2].high)
      {
         latestSH = rates[i].high;
         shBar = i;
      }
      if(latestSL == 0.0 &&
         rates[i].low < rates[i+1].low && rates[i].low <= rates[i+2].low &&
         rates[i].low < rates[i-1].low && rates[i].low <= rates[i-2].low)
      {
         latestSL = rates[i].low;
         slBar = i;
      }
      if(latestSH > 0.0 && latestSL > 0.0)
         break;
   }
   if(latestSH <= 0.0) latestSH = dHigh;
   if(latestSL <= 0.0) latestSL = dLow;
   g_ict.bsl = latestSH;
   g_ict.ssl = latestSL;

   // 3. Liquidity Sweep (last 8 closed bars)
   for(int i = 1; i <= 8; i++)
   {
      if(rates[i].low < latestSL && rates[i].close > latestSL)
      {
         g_ict.sweep = "SSL_SWEEP";
         break;
      }
      if(rates[i].high > latestSH && rates[i].close < latestSH)
      {
         g_ict.sweep = "BSL_SWEEP";
         break;
      }
   }

   // 4. Market Structure Shift (MSS)
   if(shBar > 1 && lastClose > latestSH)
      g_ict.mss = "BULLISH_MSS";
   else if(slBar > 1 && lastClose < latestSL)
      g_ict.mss = "BEARISH_MSS";
   else
   {
      for(int i = 1; i <= 15; i++)
      {
         if(shBar > i && rates[i].close > latestSH) { g_ict.mss = "BULLISH_MSS"; break; }
         if(slBar > i && rates[i].close < latestSL) { g_ict.mss = "BEARISH_MSS"; break; }
      }
   }

   // 5. Nearest Unfilled Fair Value Gaps & Order Blocks
   double minGap = MathMax(g_specs.point * 10.0, 0.15);
   for(int i = 1; i < needed - 3; i++)
   {
      // Bullish FVG: bar[i].low > bar[i+2].high (older is i+2, newer is i)
      if(!g_ict.hasBullFvg && (rates[i].low - rates[i+2].high) >= minGap)
      {
         double top = rates[i].low;
         double bot = rates[i+2].high;
         bool filled = false;
         for(int j = 1; j < i; j++)
            if(rates[j].low <= bot) { filled = true; break; }
         if(!filled)
         {
            g_ict.hasBullFvg  = true;
            g_ict.bullFvgTop  = top;
            g_ict.bullFvgBot  = bot;
            g_ict.bullFvgTime = rates[i+2].time;
         }
      }

      // Bearish FVG: bar[i].high < bar[i+2].low
      if(!g_ict.hasBearFvg && (rates[i+2].low - rates[i].high) >= minGap)
      {
         double top = rates[i+2].low;
         double bot = rates[i].high;
         bool filled = false;
         for(int j = 1; j < i; j++)
            if(rates[j].high >= top) { filled = true; break; }
         if(!filled)
         {
            g_ict.hasBearFvg  = true;
            g_ict.bearFvgTop  = top;
            g_ict.bearFvgBot  = bot;
            g_ict.bearFvgTime = rates[i+2].time;
         }
      }

      // Bullish OB: bearish bar[i+2] before bullish FVG
      if(!g_ict.hasBullOb && (rates[i].low - rates[i+2].high) >= minGap && rates[i+2].close < rates[i+2].open)
      {
         bool broken = false;
         for(int j = 1; j < i; j++)
            if(rates[j].close < rates[i+2].low) { broken = true; break; }
         if(!broken)
         {
            g_ict.hasBullOb = true;
            g_ict.bullObTop = MathMax(rates[i+2].open, rates[i+2].high);
            g_ict.bullObBot = rates[i+2].low;
         }
      }

      // Bearish OB: bullish bar[i+2] before bearish FVG
      if(!g_ict.hasBearOb && (rates[i+2].low - rates[i].high) >= minGap && rates[i+2].close > rates[i+2].open)
      {
         bool broken = false;
         for(int j = 1; j < i; j++)
            if(rates[j].close > rates[i+2].high) { broken = true; break; }
         if(!broken)
         {
            g_ict.hasBearOb = true;
            g_ict.bearObTop = rates[i+2].high;
            g_ict.bearObBot = MathMin(rates[i+2].open, rates[i+2].low);
         }
      }

      if(g_ict.hasBullFvg && g_ict.hasBearFvg && g_ict.hasBullOb && g_ict.hasBearOb)
         break;
   }

   // 6. Optional Chart Overlays (Equilibrium 50%, BSL/SSL, FVG & OB Zones)
   if(g_ictOverlaysOn && g_symbol == _Symbol)
   {
      datetime tEnd = rates[0].time + PeriodSeconds(InpICTTimeframe) * 12;
      string eqName = g_objPrefix + "ICT_EQ50";
      if(ObjectFind(0, eqName) < 0)
         ObjectCreate(0, eqName, OBJ_HLINE, 0, 0, g_ict.equilibrium);
      ObjectSetDouble(0, eqName, OBJPROP_PRICE, g_ict.equilibrium);
      ObjectSetInteger(0, eqName, OBJPROP_COLOR, CLR_GOLD);
      ObjectSetInteger(0, eqName, OBJPROP_STYLE, STYLE_DASH);
      ObjectSetInteger(0, eqName, OBJPROP_BACK, true);
      ObjectSetInteger(0, eqName, OBJPROP_SELECTABLE, false);
      ObjectSetString(0, eqName, OBJPROP_TOOLTIP, "ICT Equilibrium 50%");

      string bslName = g_objPrefix + "ICT_BSL";
      if(ObjectFind(0, bslName) < 0)
         ObjectCreate(0, bslName, OBJ_HLINE, 0, 0, g_ict.bsl);
      ObjectSetDouble(0, bslName, OBJPROP_PRICE, g_ict.bsl);
      ObjectSetInteger(0, bslName, OBJPROP_COLOR, C'248,113,113');
      ObjectSetInteger(0, bslName, OBJPROP_STYLE, STYLE_DASHDOT);
      ObjectSetInteger(0, bslName, OBJPROP_BACK, true);
      ObjectSetInteger(0, bslName, OBJPROP_SELECTABLE, false);
      ObjectSetString(0, bslName, OBJPROP_TOOLTIP, "ICT BSL (Buy-Side Liquidity)");

      string sslName = g_objPrefix + "ICT_SSL";
      if(ObjectFind(0, sslName) < 0)
         ObjectCreate(0, sslName, OBJ_HLINE, 0, 0, g_ict.ssl);
      ObjectSetDouble(0, sslName, OBJPROP_PRICE, g_ict.ssl);
      ObjectSetInteger(0, sslName, OBJPROP_COLOR, C'74,222,128');
      ObjectSetInteger(0, sslName, OBJPROP_STYLE, STYLE_DASHDOT);
      ObjectSetInteger(0, sslName, OBJPROP_BACK, true);
      ObjectSetInteger(0, sslName, OBJPROP_SELECTABLE, false);
      ObjectSetString(0, sslName, OBJPROP_TOOLTIP, "ICT SSL (Sell-Side Liquidity)");

      if(g_ict.hasBullFvg)
         DrawICTRect("ICT_BFVG", g_ict.bullFvgTime, g_ict.bullFvgTop, tEnd, g_ict.bullFvgBot, C'20,70,40');
      else
         ObjectDelete(0, g_objPrefix + "ICT_BFVG");

      if(g_ict.hasBearFvg)
         DrawICTRect("ICT_SFVG", g_ict.bearFvgTime, g_ict.bearFvgTop, tEnd, g_ict.bearFvgBot, C'85,25,25');
      else
         ObjectDelete(0, g_objPrefix + "ICT_SFVG");

      datetime obStart = rates[MathMin(copied - 1, 20)].time;
      if(g_ict.hasBullOb)
         DrawICTRect("ICT_BOB", obStart, g_ict.bullObTop, tEnd, g_ict.bullObBot, C'22,58,92');
      else
         ObjectDelete(0, g_objPrefix + "ICT_BOB");

      if(g_ict.hasBearOb)
         DrawICTRect("ICT_SOB", obStart, g_ict.bearObTop, tEnd, g_ict.bearObBot, C'92,58,18');
      else
         ObjectDelete(0, g_objPrefix + "ICT_SOB");

      double pdh = iHigh(g_symbol, PERIOD_D1, 1);
      double pdl = iLow(g_symbol, PERIOD_D1, 1);
      double dOpen = iOpen(g_symbol, PERIOD_D1, 0);
      if(pdh > 0.0) DrawICTHLine("ICT_PDH", pdh, C'249,115,22', STYLE_DOT, "Previous Day High (PDH)");
      if(pdl > 0.0) DrawICTHLine("ICT_PDL", pdl, C'6,182,212',  STYLE_DOT, "Previous Day Low (PDL)");
      if(dOpen > 0.0) DrawICTHLine("ICT_DOPEN", dOpen, C'148,163,184', STYLE_DOT, "Daily Open");

      // ICT Pre-Market Plan (Entry / SL / TP1 / TP2) drawn on chart
      double atrUse = (g_preview.atrValue > 0.0) ? g_preview.atrValue : 2.50;
      double buf = MathMax(0.45, atrUse * 0.35);
      double minR = MathMax(0.80, atrUse * 0.90);
      double maxR = MathMax(5.00, atrUse * 2.80);
      bool planBuy = (g_overallSignal == SIGNAL_BUY || (g_overallSignal == SIGNAL_WAIT && (g_ict.zone == "DISCOUNT" || g_bullTFs >= g_bearTFs)));
      double pEnt = 0.0, pSL = 0.0, pTP1 = 0.0, pTP2 = 0.0;
      string entLbl = "LIVE";

      if(planBuy)
      {
         double askPx = SymbolInfoDouble(g_symbol, SYMBOL_ASK);
         if(g_ict.hasBullFvg)      { pEnt = MathMin(askPx, (g_ict.bullFvgTop + g_ict.bullFvgBot) * 0.5); entLbl = "BULL FVG CE"; }
         else if(g_ict.hasBullOb)  { pEnt = MathMin(askPx, (g_ict.bullObTop  + g_ict.bullObBot)  * 0.5); entLbl = "BULL OB MID"; }
         else                      { pEnt = askPx; }
         double structLow = (g_ict.hasBullOb && g_ict.bullObBot < pEnt) ? g_ict.bullObBot : g_ict.ssl;
         double rawSL = (structLow > 0.0 && structLow < pEnt) ? (structLow - buf) : (pEnt - atrUse * 1.5);
         pSL = NormalizePriceToTick(MathMax(pEnt - maxR, MathMin(pEnt - minR, rawSL)));
         double rDist = MathMax(0.50, pEnt - pSL);
         pTP1 = (g_ict.equilibrium >= pEnt + rDist * 1.1) ? g_ict.equilibrium : (pEnt + rDist * 1.5);
         pTP2 = (g_ict.bsl >= pTP1 + rDist * 0.5) ? g_ict.bsl : MathMax(pTP1 + rDist * 0.8, pEnt + rDist * 2.2);
      }
      else
      {
         double bidPx = SymbolInfoDouble(g_symbol, SYMBOL_BID);
         if(g_ict.hasBearFvg)      { pEnt = MathMax(bidPx, (g_ict.bearFvgTop + g_ict.bearFvgBot) * 0.5); entLbl = "BEAR FVG CE"; }
         else if(g_ict.hasBearOb)  { pEnt = MathMax(bidPx, (g_ict.bearObTop  + g_ict.bearObBot)  * 0.5); entLbl = "BEAR OB MID"; }
         else                      { pEnt = bidPx; }
         double structHigh = (g_ict.hasBearOb && g_ict.bearObTop > pEnt) ? g_ict.bearObTop : g_ict.bsl;
         double rawSL = (structHigh > pEnt) ? (structHigh + buf) : (pEnt + atrUse * 1.5);
         pSL = NormalizePriceToTick(MathMin(pEnt + maxR, MathMax(pEnt + minR, rawSL)));
         double rDist = MathMax(0.50, pSL - pEnt);
         pTP1 = (g_ict.equilibrium > 0.0 && g_ict.equilibrium <= pEnt - rDist * 1.1) ? g_ict.equilibrium : (pEnt - rDist * 1.5);
         pTP2 = (g_ict.ssl > 0.0 && g_ict.ssl <= pTP1 - rDist * 0.5) ? g_ict.ssl : MathMin(pTP1 - rDist * 0.8, pEnt - rDist * 2.2);
      }
      DrawICTHLine("ICT_PLAN_ENT", NormalizePriceToTick(pEnt), CLR_GOLD, STYLE_SOLID, "ICT Pre-Market ENTRY (" + entLbl + ")");
      DrawICTHLine("ICT_PLAN_SL",  pSL, CLR_RED, STYLE_DASH, "ICT Structural SL");
      DrawICTHLine("ICT_PLAN_TP1", NormalizePriceToTick(pTP1), CLR_GREEN, STYLE_DASH, "ICT Liquidity TP1");
      DrawICTHLine("ICT_PLAN_TP2", NormalizePriceToTick(pTP2), C'16,185,129', STYLE_DOT, "ICT Liquidity TP2");
   }
   else
   {
      ObjectDelete(0, g_objPrefix + "ICT_EQ50");
      ObjectDelete(0, g_objPrefix + "ICT_BSL");
      ObjectDelete(0, g_objPrefix + "ICT_SSL");
      ObjectDelete(0, g_objPrefix + "ICT_BFVG");
      ObjectDelete(0, g_objPrefix + "ICT_SFVG");
      ObjectDelete(0, g_objPrefix + "ICT_BOB");
      ObjectDelete(0, g_objPrefix + "ICT_SOB");
      ObjectDelete(0, g_objPrefix + "ICT_PDH");
      ObjectDelete(0, g_objPrefix + "ICT_PDL");
      ObjectDelete(0, g_objPrefix + "ICT_DOPEN");
      ObjectDelete(0, g_objPrefix + "ICT_PLAN_ENT");
      ObjectDelete(0, g_objPrefix + "ICT_PLAN_SL");
      ObjectDelete(0, g_objPrefix + "ICT_PLAN_TP1");
      ObjectDelete(0, g_objPrefix + "ICT_PLAN_TP2");
   }
}

//+------------------------------------------------------------------+
//| Multi-Timeframe Analysis Engine                                  |
//+------------------------------------------------------------------+
void UpdateMarketAnalysis()
{
   g_bullTFs = 0;
   g_bearTFs = 0;
   int readyCount = 0;

   for(int i = 0; i < TF_COUNT; i++)
   {
      g_tfData[i].dataReady = false;
      g_tfData[i].trend     = TREND_NEUTRAL;
      g_tfData[i].macdState = TREND_NEUTRAL;
      g_tfData[i].signal    = SIGNAL_WAIT;

      if(!SeriesInfoInteger(g_symbol, g_tfData[i].tf, SERIES_SYNCHRONIZED))
      {
         datetime syncTime[];
         CopyTime(g_symbol, g_tfData[i].tf, 0, 1, syncTime);
      }
      if(Bars(g_symbol, g_tfData[i].tf) < InpEMA_Slow + 5)
         continue;

      double closes[], emaF[], emaM[], emaS[], rsi[], macdM[], macdS[], atr[];
      ArraySetAsSeries(closes, true);
      if(CopyClose(g_symbol, g_tfData[i].tf, 1, 1, closes) != 1)
         continue;

      if(!CopyBarValues(g_tfData[i].hEmaFast, 0, 1, 1, emaF) ||
         !CopyBarValues(g_tfData[i].hEmaMid,  0, 1, 1, emaM) ||
         !CopyBarValues(g_tfData[i].hEmaSlow, 0, 1, 1, emaS) ||
         !CopyBarValues(g_tfData[i].hRsi,     0, 1, 1, rsi)  ||
         !CopyBarValues(g_tfData[i].hMacd,    0, 1, 2, macdM)||
         !CopyBarValues(g_tfData[i].hMacd,    1, 1, 2, macdS)||
         !CopyBarValues(g_tfData[i].hAtr,     0, 1, 1, atr))
      {
         continue;
      }

      g_tfData[i].close1    = closes[0];
      g_tfData[i].emaFast1  = emaF[0];
      g_tfData[i].emaMid1   = emaM[0];
      g_tfData[i].emaSlow1  = emaS[0];
      g_tfData[i].rsi1      = rsi[0];
      g_tfData[i].macdMain1 = macdM[0];
      g_tfData[i].macdSig1  = macdS[0];
      g_tfData[i].macdHist1 = macdM[0] - macdS[0];
      g_tfData[i].macdHist2 = macdM[1] - macdS[1];
      g_tfData[i].atr1      = atr[0];
      g_tfData[i].dataReady = true;
      readyCount++;

      // 1. Trend via EMA 20 / 50 / 200
      if(g_tfData[i].close1 > g_tfData[i].emaSlow1 &&
         g_tfData[i].emaFast1 > g_tfData[i].emaMid1 &&
         g_tfData[i].emaMid1 > g_tfData[i].emaSlow1)
      {
         g_tfData[i].trend = TREND_BULLISH;
      }
      else if(g_tfData[i].close1 < g_tfData[i].emaSlow1 &&
              g_tfData[i].emaFast1 < g_tfData[i].emaMid1 &&
              g_tfData[i].emaMid1 < g_tfData[i].emaSlow1)
      {
         g_tfData[i].trend = TREND_BEARISH;
      }

      // 2. MACD 12,26,9 Momentum Confirmation
      if(g_tfData[i].macdMain1 > g_tfData[i].macdSig1 &&
         (g_tfData[i].macdHist1 > 0.0 || g_tfData[i].macdHist1 > g_tfData[i].macdHist2))
      {
         g_tfData[i].macdState = TREND_BULLISH;
      }
      else if(g_tfData[i].macdMain1 < g_tfData[i].macdSig1 &&
              (g_tfData[i].macdHist1 < 0.0 || g_tfData[i].macdHist1 < g_tfData[i].macdHist2))
      {
         g_tfData[i].macdState = TREND_BEARISH;
      }

      // 3. Per-TF Confirmed Signal (EMA + RSI + MACD + ATR > 0)
      bool rsiBull = (g_tfData[i].rsi1 >= InpRSI_BullMin && g_tfData[i].rsi1 <= InpRSI_BullMax);
      bool rsiBear = (g_tfData[i].rsi1 <= InpRSI_BearMax && g_tfData[i].rsi1 >= InpRSI_BearMin);

      if(g_tfData[i].atr1 > 0.0)
      {
         if(g_tfData[i].trend == TREND_BULLISH && g_tfData[i].macdState == TREND_BULLISH && rsiBull)
         {
            g_tfData[i].signal = SIGNAL_BUY;
            g_bullTFs++;
         }
         else if(g_tfData[i].trend == TREND_BEARISH && g_tfData[i].macdState == TREND_BEARISH && rsiBear)
         {
            g_tfData[i].signal = SIGNAL_SELL;
            g_bearTFs++;
         }
      }
   }

   UpdateSupportResistance();
   UpdateICTAnalysis();

   // Overall Market Trend (weighted toward H1/H4 structure)
   int trendScore = 0;
   for(int i = 0; i < TF_COUNT; i++)
   {
      int weight = (i >= 4) ? 2 : 1;
      trendScore += (int)g_tfData[i].trend * weight;
   }

   if(trendScore >= 3)
      g_overallTrend = TREND_BULLISH;
   else if(trendScore <= -3)
      g_overallTrend = TREND_BEARISH;
   else
      g_overallTrend = TREND_NEUTRAL;

   // Overall Trading Signal & Confidence Score (6 Pillars)
   ENUM_SIGNAL_STATE strictSignal = SIGNAL_WAIT;
   bool htfBullOK = (!InpRequireHTFAlign || (g_tfData[4].trend == TREND_BULLISH && g_tfData[5].trend == TREND_BULLISH));
   bool htfBearOK = (!InpRequireHTFAlign || (g_tfData[4].trend == TREND_BEARISH && g_tfData[5].trend == TREND_BEARISH));

   if(readyCount == TF_COUNT)
   {
      if(g_bullTFs >= InpMinTFConfluence && htfBullOK && g_overallTrend == TREND_BULLISH)
         strictSignal = SIGNAL_BUY;
      else if(g_bearTFs >= InpMinTFConfluence && htfBearOK && g_overallTrend == TREND_BEARISH)
         strictSignal = SIGNAL_SELL;
   }

   // Base M1 Scalp Signal + M5 Filter
   ENUM_SIGNAL_STATE scalpSignal = SIGNAL_WAIT;
   bool m1BullEma  = (g_tfData[0].dataReady && g_tfData[0].close1 > g_tfData[0].emaSlow1 && g_tfData[0].emaFast1 > g_tfData[0].emaMid1);
   bool m1BearEma  = (g_tfData[0].dataReady && g_tfData[0].close1 < g_tfData[0].emaSlow1 && g_tfData[0].emaFast1 < g_tfData[0].emaMid1);
   bool m1BullRsi  = (g_tfData[0].dataReady && g_tfData[0].rsi1 >= InpRSI_BullMin && g_tfData[0].rsi1 <= InpRSI_BullMax);
   bool m1BearRsi  = (g_tfData[0].dataReady && g_tfData[0].rsi1 <= InpRSI_BearMax && g_tfData[0].rsi1 >= InpRSI_BearMin);
   bool m1BullMacd = (g_tfData[0].dataReady && g_tfData[0].macdState == TREND_BULLISH);
   bool m1BearMacd = (g_tfData[0].dataReady && g_tfData[0].macdState == TREND_BEARISH);
   bool m5OkBuy    = (g_tfData[1].dataReady && (g_tfData[1].macdState == TREND_BULLISH || g_tfData[1].trend != TREND_BEARISH));
   bool m5OkSell   = (g_tfData[1].dataReady && (g_tfData[1].macdState == TREND_BEARISH || g_tfData[1].trend != TREND_BULLISH));
   bool m15Bull    = (g_tfData[2].dataReady && (g_tfData[2].macdState == TREND_BULLISH || g_tfData[2].trend == TREND_BULLISH));
   bool m15Bear    = (g_tfData[2].dataReady && (g_tfData[2].macdState == TREND_BEARISH || g_tfData[2].trend == TREND_BEARISH));

   if(g_tfData[0].dataReady && g_tfData[1].dataReady)
   {
      if(m1BullEma && m1BullRsi && m1BullMacd && m5OkBuy)
         scalpSignal = SIGNAL_BUY;
      else if(m1BearEma && m1BearRsi && m1BearMacd && m5OkSell)
         scalpSignal = SIGNAL_SELL;
   }

   // ICT / SMC Signal Evaluation
   ENUM_SIGNAL_STATE ictSignal = SIGNAL_WAIT;
   bool ictDiscount   = (g_ict.zone == "DISCOUNT");
   bool ictPremium    = (g_ict.zone == "PREMIUM");
   bool ictBullStruct = (g_ict.mss == "BULLISH_MSS" || g_ict.sweep == "SSL_SWEEP");
   bool ictBearStruct = (g_ict.mss == "BEARISH_MSS" || g_ict.sweep == "BSL_SWEEP");
   bool ictBullPD     = (g_ict.hasBullFvg || g_ict.hasBullOb);
   bool ictBearPD     = (g_ict.hasBearFvg || g_ict.hasBearOb);
   double curPx       = g_tfData[0].dataReady ? g_tfData[0].close1 : 0.0;
   bool nearBullPD    = (g_ict.hasBullFvg && curPx <= g_ict.bullFvgTop + 1.5 && curPx >= g_ict.bullFvgBot - 1.5) ||
                        (g_ict.hasBullOb  && curPx <= g_ict.bullObTop + 1.5  && curPx >= g_ict.bullObBot - 1.5);
   bool nearBearPD    = (g_ict.hasBearFvg && curPx <= g_ict.bearFvgTop + 1.5 && curPx >= g_ict.bearFvgBot - 1.5) ||
                        (g_ict.hasBearOb  && curPx <= g_ict.bearObTop + 1.5  && curPx >= g_ict.bearObBot - 1.5);

   if(ictDiscount && ictBullStruct && (nearBullPD || m1BullMacd))
      ictSignal = SIGNAL_BUY;
   else if(ictPremium && ictBearStruct && (nearBearPD || m1BearMacd))
      ictSignal = SIGNAL_SELL;

   int bullPillars = 0, bearPillars = 0;
   if(g_signalMode == SIGNAL_MODE_ICT_SMC)
   {
      bullPillars = (ictDiscount?1:0) + (g_ict.sweep=="SSL_SWEEP"?1:0) + (g_ict.mss=="BULLISH_MSS"?1:0) +
                    (ictBullPD?1:0) + (g_ict.kzActive?1:0) + (m1BullMacd?1:0);
      bearPillars = (ictPremium?1:0)  + (g_ict.sweep=="BSL_SWEEP"?1:0) + (g_ict.mss=="BEARISH_MSS"?1:0) +
                    (ictBearPD?1:0) + (g_ict.kzActive?1:0) + (m1BearMacd?1:0);
   }
   else
   {
      bullPillars = (m1BullEma?1:0) + (m1BullRsi?1:0) + (m1BullMacd?1:0) + (m5OkBuy?1:0) + (m15Bull?1:0) + (htfBullOK?1:0);
      bearPillars = (m1BearEma?1:0) + (m1BearRsi?1:0) + (m1BearMacd?1:0) + (m5OkSell?1:0) + (m15Bear?1:0) + (htfBearOK?1:0);
   }
   g_signalConfPct = (int)MathRound((MathMax(bullPillars, bearPillars) / 6.0) * 100.0);

   ENUM_SIGNAL_STATE newSignal = scalpSignal;
   if(g_signalMode == SIGNAL_MODE_MTF_STRICT) newSignal = strictSignal;
   else if(g_signalMode == SIGNAL_MODE_ICT_SMC) newSignal = ictSignal;

   if(!g_signalSeeded && readyCount == TF_COUNT)
   {
      g_overallSignal   = newSignal;
      g_lastAlertSignal = newSignal;
      g_signalSeeded    = true;
      if(newSignal != SIGNAL_WAIT)
         g_lastSignalTime = TimeCurrent();
      return;
   }

   if(newSignal != g_overallSignal)
   {
      g_overallSignal = newSignal;
      if(newSignal != SIGNAL_WAIT)
      {
         g_lastSignalTime = TimeCurrent();
         string sigLabel  = (newSignal == SIGNAL_BUY) ? "BUY" : "SELL";
         string modeLbl   = (g_signalMode == SIGNAL_MODE_M1_SCALP) ? "M1 SCALP" : ((g_signalMode == SIGNAL_MODE_MTF_STRICT) ? "MTF STRICT" : "ICT SMC");

         if(g_soundAlertsOn && !MQLInfoInteger(MQL_TESTER))
            PlaySound("alert.wav");
         if(InpPopupAlert && !MQLInfoInteger(MQL_TESTER))
            Alert("LIRUNEX ", g_symbol, " [", modeLbl, "] ", sigLabel, " SIGNAL (", g_signalConfPct, "%)");

         datetime now = TimeCurrent();
         if(InpTG_SignalAlerts && newSignal != g_lastAlertSignal && (now - g_lastTGSignalTime) >= InpSignalCooldownSec)
         {
            int    confCount = (newSignal == SIGNAL_BUY) ? g_bullTFs : g_bearTFs;
            double sigEntry  = (newSignal == SIGNAL_BUY) ? g_preview.ask : g_preview.bid;
            double sigSL     = (newSignal == SIGNAL_BUY) ? g_preview.buySL : g_preview.sellSL;
            double sigTP     = (newSignal == SIGNAL_BUY) ? g_preview.buyTP : g_preview.sellTP;
            double pdh       = iHigh(g_symbol, PERIOD_D1, 1);
            double pdl       = iLow(g_symbol, PERIOD_D1, 1);
            string msg = StringFormat(
               "LIRUNEX %s SIGNAL: %s\nMode: %s (%d%%)\nTF Align: %d/%d | Trend: %s\nICT: %s | %s | %s | Swp:%s\nEntry: %s | SL: %s | TP: %s\nLot (0.5%%): %.2f | Spread: $%.2f\nS/R: %s / %s | PDH/PDL: %s / %s\nATR(%s): %s\nAction: Manual review & confirmation required.",
               g_symbol, sigLabel, modeLbl, g_signalConfPct, confCount, TF_COUNT,
               (g_overallTrend == TREND_BULLISH ? "BULLISH" : (g_overallTrend == TREND_BEARISH ? "BEARISH" : "RANGING")),
               g_ict.killzone, g_ict.zone, g_ict.mss, g_ict.sweep,
               DoubleToString(sigEntry, g_specs.digits),
               DoubleToString(sigSL, g_specs.digits),
               DoubleToString(sigTP, g_specs.digits),
               g_preview.lots, g_preview.spreadUSD,
               DoubleToString(g_supportLevel, g_specs.digits),
               DoubleToString(g_resistanceLevel, g_specs.digits),
               DoubleToString(pdh, g_specs.digits),
               DoubleToString(pdl, g_specs.digits),
               TimeframeToShortStr(InpATRTimeframe),
               DoubleToString(g_preview.atrValue, g_specs.digits)
            );
            SendTelegramMessage(msg);
            g_lastAlertSignal  = newSignal;
            g_lastTGSignalTime = now;
         }
      }
   }
}

//+------------------------------------------------------------------+
//| Helper: Get Active Trading Session (GMT)                         |
//+------------------------------------------------------------------+
string GetCurrentTradingSession()
{
   MqlDateTime gmt;
   TimeGMT(gmt);
   int h = gmt.hour;

   bool sydney  = (h >= 22 || h < 7);
   bool tokyo   = (h >= 0  && h < 9);
   bool london  = (h >= 8  && h < 17);
   bool newyork = (h >= 13 && h < 22);

   if(london && newyork) return "LONDON / NY OVERLAP";
   if(tokyo && london)   return "TOKYO / LONDON OVERLAP";
   if(sydney && tokyo)   return "SYDNEY / TOKYO";
   if(newyork)           return "NEW YORK";
   if(london)            return "LONDON";
   if(tokyo)             return "TOKYO";
   if(sydney)            return "SYDNEY";
   return "OFF-HOURS";
}

//+------------------------------------------------------------------+
//| Helper: Count Open Positions & Floating P/L                      |
//+------------------------------------------------------------------+
void GetPositionStats(int &totalCount, int &buyCount, int &sellCount, double &buyLots, double &sellLots, double &floatingPL)
{
   totalCount = 0;
   buyCount   = 0;
   sellCount  = 0;
   buyLots    = 0.0;
   sellLots   = 0.0;
   floatingPL = 0.0;

   int total = PositionsTotal();
   for(int i = total - 1; i >= 0; i--)
   {
      if(!g_pos.SelectByIndex(i))
         continue;
      if(g_pos.Symbol() != g_symbol)
         continue;
      if(!InpCountAllSymbolPos && g_pos.Magic() != InpMagicNumber)
         continue;

      totalCount++;
      floatingPL += g_pos.Profit() + g_pos.Swap() + g_pos.Commission();
      if(g_pos.PositionType() == POSITION_TYPE_BUY)
      {
         buyCount++;
         buyLots += g_pos.Volume();
      }
      else if(g_pos.PositionType() == POSITION_TYPE_SELL)
      {
         sellCount++;
         sellLots += g_pos.Volume();
      }
   }
}

//+------------------------------------------------------------------+
//| Today Closed Trade Statistics                                    |
//+------------------------------------------------------------------+
void UpdateTodayTradeStats()
{
   ZeroMemory(g_todayStats);

   datetime now = TimeCurrent();
   MqlDateTime dt;
   TimeToStruct(now, dt);
   dt.hour = 0;
   dt.min  = 0;
   dt.sec  = 0;
   datetime dayStart = StructToTime(dt);

   if(!HistorySelect(dayStart, now))
      return;

   CDealInfo deal;
   int total = HistoryDealsTotal();
   for(int i = 0; i < total; i++)
   {
      if(!deal.SelectByIndex(i))
         continue;
      if(deal.Symbol() != g_symbol)
         continue;
      if(!InpCountAllSymbolPos && deal.Magic() != InpMagicNumber)
         continue;

      ENUM_DEAL_ENTRY entry = deal.Entry();
      if(entry != DEAL_ENTRY_OUT && entry != DEAL_ENTRY_INOUT)
         continue;

      double pnl = deal.Profit() + deal.Swap() + deal.Commission();
      g_todayStats.trades++;
      g_todayStats.netProfit += pnl;
      if(pnl >= 0.0) g_todayStats.wins++;
      else           g_todayStats.losses++;
   }

   if(g_todayStats.trades > 0)
      g_todayStats.winRate = ((double)g_todayStats.wins / (double)g_todayStats.trades) * 100.0;
}

//+------------------------------------------------------------------+
//| Helper: Check Trading Permissions                                |
//+------------------------------------------------------------------+
bool CheckTradingPermissions(string &reason)
{
   if(!TerminalInfoInteger(TERMINAL_CONNECTED))
   {
      reason = "Terminal disconnected";
      return false;
   }
   if(!TerminalInfoInteger(TERMINAL_TRADE_ALLOWED))
   {
      reason = "AutoTrading disabled in Terminal";
      return false;
   }
   if(!MQLInfoInteger(MQL_TRADE_ALLOWED))
   {
      reason = "Algo Trading disabled for EA";
      return false;
   }
   if(!AccountInfoInteger(ACCOUNT_TRADE_ALLOWED))
   {
      reason = "Trading disabled on account";
      return false;
   }
   if(!AccountInfoInteger(ACCOUNT_TRADE_EXPERT))
   {
      reason = "Expert Advisors disabled on account";
      return false;
   }
   if(g_specs.tradeMode != SYMBOL_TRADE_MODE_FULL)
   {
      reason = "Symbol trading restricted/closed";
      return false;
   }
   return true;
}

//+------------------------------------------------------------------+
//| Helper: Select ATR Value for Risk Sizing                         |
//+------------------------------------------------------------------+
double GetCurrentATRForSL()
{
   for(int i = 0; i < TF_COUNT; i++)
   {
      if(g_tfData[i].tf == InpATRTimeframe && g_tfData[i].dataReady)
         return g_tfData[i].atr1;
   }
   int hAtr = iATR(g_symbol, InpATRTimeframe, InpATRPeriod);
   if(hAtr == INVALID_HANDLE)
      return 0.0;
   double buf[];
   double val = 0.0;
   if(CopyBarValues(hAtr, 0, 1, 1, buf))
      val = buf[0];
   IndicatorRelease(hAtr);
   return val;
}

//+------------------------------------------------------------------+
//| Risk & Pre-Trade Validation Engine                               |
//+------------------------------------------------------------------+
void UpdateTradePreview()
{
   ZeroMemory(g_preview);
   g_preview.valid = false;

   UpdateDailyProtection();
   RefreshNewsFilter(false);
   UpdateTodayTradeStats();

   if(!RefreshContractSpecs())
   {
      g_preview.rejectReason = "Missing contract specs";
      return;
   }

   MqlTick tick;
   if(!SymbolInfoTick(g_symbol, tick) || tick.bid <= 0.0 || tick.ask <= 0.0)
   {
      g_preview.rejectReason = "Waiting for market quotes";
      return;
   }

   g_preview.bid       = tick.bid;
   g_preview.ask       = tick.ask;
   g_preview.spreadUSD = tick.ask - tick.bid;
   g_preview.spreadPts = g_preview.spreadUSD / g_specs.point;

   if(g_dailyLocked)
   {
      g_preview.rejectReason = StringFormat("Daily loss limit hit (%.2f%% >= %.2f%%)", g_dailyLossPct, InpMaxDailyLossPct);
      return;
   }

   if(g_newsBlocked)
   {
      g_preview.rejectReason = "USD News Filter (" + g_newsStatusText + ")";
      return;
   }

   string permReason = "";
   if(!CheckTradingPermissions(permReason))
   {
      g_preview.rejectReason = permReason;
      return;
   }

   if(g_preview.spreadUSD > InpMaxSpreadUSD)
   {
      g_preview.rejectReason = StringFormat("Spread $%.2f > Max $%.2f", g_preview.spreadUSD, InpMaxSpreadUSD);
      return;
   }

   int posTotal, posBuy, posSell;
   double buyLots, sellLots, floatPL;
   GetPositionStats(posTotal, posBuy, posSell, buyLots, sellLots, floatPL);
   if(posTotal >= InpMaxOpenPositions)
   {
      g_preview.rejectReason = StringFormat("Max positions reached (%d/%d)", posTotal, InpMaxOpenPositions);
      return;
   }

   double atr = GetCurrentATRForSL();
   if(atr <= 0.0)
   {
      g_preview.rejectReason = "Waiting for ATR history";
      return;
   }
   g_preview.atrValue = atr;

   double minStopDist = (double)MathMax(g_specs.stopsLevel, g_specs.freezeLevel) * g_specs.point + g_specs.point;
   double slDist = MathMax(atr * InpATRMultiplierSL, minStopDist);
   slDist = NormalizePriceToTick(slDist);
   double tpDist = NormalizePriceToTick(slDist * InpRiskRewardRatio);

   if(tpDist < minStopDist)
   {
      g_preview.rejectReason = "TP distance below broker stops level";
      return;
   }

   g_preview.slDistance = slDist;
   g_preview.tpDistance = tpDist;

   double balance = g_acc.Balance();
   double equity  = g_acc.Equity();
   double capital = MathMin(balance, equity);
   if(InpCapitalBase == CAPITAL_BALANCE) capital = balance;
   else if(InpCapitalBase == CAPITAL_EQUITY) capital = equity;

   if(capital <= 0.0 || InpRiskPercent <= 0.0)
   {
      g_preview.rejectReason = "Invalid capital or risk %";
      return;
   }

   double maxRiskUSD  = capital * (InpRiskPercent / 100.0);
   double lossPerLot  = (slDist / g_specs.tickSize) * g_specs.tickValueLoss;
   if(lossPerLot <= 0.0)
   {
      g_preview.rejectReason = "Invalid broker tick value";
      return;
   }

   double rawLots = maxRiskUSD / lossPerLot;

   if(rawLots + 1e-9 < g_specs.minLot)
   {
      double minLotRiskPct = ((g_specs.minLot * lossPerLot) / capital) * 100.0;
      g_preview.rejectReason = StringFormat("Risk rejected: MinLot %.2f = %.2f%% > %.2f%%",
                                            g_specs.minLot, minLotRiskPct, InpRiskPercent);
      return;
   }

   int volDigits = VolumeDigits(g_specs.lotStep);
   double steps  = MathFloor((rawLots - g_specs.minLot + 1e-9) / g_specs.lotStep);
   double lots   = g_specs.minLot + steps * g_specs.lotStep;
   lots = MathMin(lots, g_specs.maxLot);
   lots = NormalizeDouble(lots, volDigits);

   double actualRiskUSD = lots * lossPerLot;
   double actualRiskPct = (actualRiskUSD / capital) * 100.0;

   if(actualRiskPct > InpRiskPercent + 0.02)
   {
      g_preview.rejectReason = StringFormat("Calculated risk %.2f%% exceeds limit", actualRiskPct);
      return;
   }

   double reqMarginBuy = 0.0, reqMarginSell = 0.0;
   if(!OrderCalcMargin(ORDER_TYPE_BUY, g_symbol, lots, tick.ask, reqMarginBuy) ||
      !OrderCalcMargin(ORDER_TYPE_SELL, g_symbol, lots, tick.bid, reqMarginSell))
   {
      g_preview.rejectReason = "Margin calculation failed";
      return;
   }
   double reqMargin = MathMax(reqMarginBuy, reqMarginSell);

   double freeMargin = g_acc.FreeMargin();
   if(freeMargin < reqMargin * InpMinFreeMarginBuf)
   {
      g_preview.rejectReason = StringFormat("Low Free Margin ($%.2f < $%.2f)", freeMargin, reqMargin * InpMinFreeMarginBuf);
      return;
   }

   g_preview.lots           = lots;
   g_preview.riskAmount     = actualRiskUSD;
   g_preview.actualRiskPct  = actualRiskPct;
   g_preview.requiredMargin = reqMargin;
   g_preview.buySL          = NormalizePriceToTick(tick.ask - slDist);
   g_preview.buyTP          = NormalizePriceToTick(tick.ask + tpDist);
   g_preview.sellSL         = NormalizePriceToTick(tick.bid + slDist);
   g_preview.sellTP         = NormalizePriceToTick(tick.bid - tpDist);
   g_preview.valid          = true;
}

//+------------------------------------------------------------------+
//| Helper: Validate SL/TP Against Broker Stop Level Right Before Send|
//+------------------------------------------------------------------+
bool ValidateStopsForOrder(const ENUM_ORDER_TYPE type, const double sl, const double tp, string &errMsg)
{
   MqlTick tick;
   if(!SymbolInfoTick(g_symbol, tick))
   {
      errMsg = "No live tick available";
      return false;
   }

   double minStopDist = (double)MathMax(g_specs.stopsLevel, g_specs.freezeLevel) * g_specs.point;
   if(type == ORDER_TYPE_BUY)
   {
      if((tick.bid - sl) < minStopDist || (tp - tick.bid) < minStopDist)
      {
         errMsg = "SL/TP violates broker stop level";
         return false;
      }
   }
   else if(type == ORDER_TYPE_SELL)
   {
      if((sl - tick.ask) < minStopDist || (tick.ask - tp) < minStopDist)
      {
         errMsg = "SL/TP violates broker stop level";
         return false;
      }
   }
   return true;
}

//+------------------------------------------------------------------+
//| Helper: Human-Readable Trade Retcode Description                 |
//+------------------------------------------------------------------+
string DescribeRetcode(const uint retcode)
{
   switch(retcode)
   {
      case TRADE_RETCODE_DONE:            return "Done";
      case TRADE_RETCODE_REQUOTE:         return "Requote";
      case TRADE_RETCODE_REJECT:          return "Request rejected";
      case TRADE_RETCODE_INVALID:         return "Invalid request";
      case TRADE_RETCODE_INVALID_VOLUME:  return "Invalid volume";
      case TRADE_RETCODE_INVALID_PRICE:   return "Invalid price";
      case TRADE_RETCODE_INVALID_STOPS:   return "Invalid SL/TP stops";
      case TRADE_RETCODE_TRADE_DISABLED:  return "Trading disabled";
      case TRADE_RETCODE_MARKET_CLOSED:   return "Market closed";
      case TRADE_RETCODE_NO_MONEY:        return "Insufficient margin";
      case TRADE_RETCODE_PRICE_CHANGED:   return "Price changed";
      case TRADE_RETCODE_TIMEOUT:         return "Request timeout";
      case TRADE_RETCODE_INVALID_FILL:    return "Unsupported filling mode";
      case TRADE_RETCODE_CONNECTION:      return "No broker connection";
      case TRADE_RETCODE_LIMIT_POSITIONS: return "Max positions limit reached";
      default:                            return "Retcode " + IntegerToString(retcode);
   }
}

//+------------------------------------------------------------------+
//| Helper: Set Status Banner & Optional Telegram Reject Alert       |
//+------------------------------------------------------------------+
void SetStatus(const string msg, const color clr, const bool sendRejectAlert = false)
{
   g_lastStatusMsg   = msg;
   g_lastStatusColor = clr;
   if(sendRejectAlert && InpTG_OrderRejected)
      SendTelegramMessage("LIRUNEX " + g_symbol + " ORDER REJECTED:\n" + msg);
}

//+------------------------------------------------------------------+
//| Manual Order Request Staging (Step 1: Confirmation Required)     |
//+------------------------------------------------------------------+
void StageManualAction(const ENUM_PENDING_ACTION action)
{
   if(g_isExecuting)
      return;

   RefreshNewsFilter(true);
   UpdateTradePreview();

   if(action == ACTION_BUY || action == ACTION_SELL)
   {
      if((TimeCurrent() - g_lastOrderTime) < InpOrderCooldownSec)
      {
         SetStatus("Order cooldown active - please wait", CLR_AMBER, false);
         return;
      }

      if(!g_preview.valid)
      {
         SetStatus("REJECTED: " + g_preview.rejectReason, CLR_RED, true);
         return;
      }

      g_pendingAction  = action;
      g_pendingLots    = g_preview.lots;
      g_pendingPrice   = (action == ACTION_BUY) ? g_preview.ask : g_preview.bid;
      g_pendingSL      = (action == ACTION_BUY) ? g_preview.buySL : g_preview.sellSL;
      g_pendingTP      = (action == ACTION_BUY) ? g_preview.buyTP : g_preview.sellTP;
      g_pendingRiskUSD = g_preview.riskAmount;
      g_pendingExpires = TimeCurrent() + InpConfirmTimeoutSec;

      SetStatus("Awaiting manual confirmation...", CLR_AMBER, false);
      return;
   }

   int total, buys, sells;
   double bLots, sLots, fPL;
   GetPositionStats(total, buys, sells, bLots, sLots, fPL);

   if((action == ACTION_CLOSE_ALL && total == 0) ||
      (action == ACTION_CLOSE_BUY && buys == 0)   ||
      (action == ACTION_CLOSE_SELL && sells == 0) ||
      (action == ACTION_PARTIAL_CLOSE && total == 0))
   {
      SetStatus("No matching open positions", CLR_TEXT_MUTED, false);
      return;
   }

   if(!InpConfirmClose)
   {
      ExecutePendingAction(action);
      return;
   }

   g_pendingAction  = action;
   g_pendingExpires = TimeCurrent() + InpConfirmTimeoutSec;
   SetStatus("Confirm position closure below", CLR_AMBER, false);
}

//+------------------------------------------------------------------+
//| Manual Order Execution (Step 2: Only After Explicit Confirm)     |
//+------------------------------------------------------------------+
void ExecutePendingAction(const ENUM_PENDING_ACTION confirmedAction)
{
   if(g_isExecuting || confirmedAction == ACTION_NONE)
      return;

   g_isExecuting = true;

   if(confirmedAction == ACTION_BUY || confirmedAction == ACTION_SELL)
   {
      RefreshNewsFilter(true);
      UpdateTradePreview();
      if(!g_preview.valid)
      {
         SetStatus("REJECTED: " + g_preview.rejectReason, CLR_RED, true);
         g_pendingAction = ACTION_NONE;
         g_isExecuting = false;
         return;
      }

      ENUM_ORDER_TYPE ordType = (confirmedAction == ACTION_BUY) ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
      double execPrice = (confirmedAction == ACTION_BUY) ? g_preview.ask : g_preview.bid;
      double sl        = (confirmedAction == ACTION_BUY) ? g_preview.buySL : g_preview.sellSL;
      double tp        = (confirmedAction == ACTION_BUY) ? g_preview.buyTP : g_preview.sellTP;

      string stopErr = "";
      if(!ValidateStopsForOrder(ordType, sl, tp, stopErr))
      {
         SetStatus("REJECTED: " + stopErr, CLR_RED, true);
         g_pendingAction = ACTION_NONE;
         g_isExecuting = false;
         return;
      }

      g_trade.SetExpertMagicNumber(InpMagicNumber);
      g_trade.SetDeviationInPoints(InpSlippagePoints);
      g_trade.SetTypeFillingBySymbol(g_symbol);

      string comment = (confirmedAction == ACTION_BUY) ? "LirunexProV2_BUY" : "LirunexProV2_SELL";
      bool sent = (confirmedAction == ACTION_BUY)
                  ? g_trade.Buy(g_preview.lots, g_symbol, execPrice, sl, tp, comment)
                  : g_trade.Sell(g_preview.lots, g_symbol, execPrice, sl, tp, comment);

      uint retcode = g_trade.ResultRetcode();
      if(sent && (retcode == TRADE_RETCODE_DONE || retcode == TRADE_RETCODE_PLACED || retcode == TRADE_RETCODE_DONE_PARTIAL))
      {
         g_lastOrderTime = TimeCurrent();
         double fillPrice = g_trade.ResultPrice();
         if(fillPrice <= 0.0) fillPrice = execPrice;
         ulong dealTicket = g_trade.ResultDeal();

         string dirStr = (confirmedAction == ACTION_BUY) ? "BUY" : "SELL";
         string okMsg  = StringFormat("%s %.2f @ %s (SL:%s TP:%s)",
                                      dirStr, g_preview.lots,
                                      DoubleToString(fillPrice, g_specs.digits),
                                      DoubleToString(sl, g_specs.digits),
                                      DoubleToString(tp, g_specs.digits));
         SetStatus("EXECUTED: " + okMsg, CLR_GREEN, false);

         if(InpTG_OrderExecuted)
         {
            string tg = StringFormat(
               "LIRUNEX %s ORDER EXECUTED\nType: %s\nLots: %.2f\nFill: %s\nSL: %s\nTP: %s\nRisk: $%.2f (%.2f%%)\nDeal: #%I64u",
               g_symbol, dirStr, g_preview.lots,
               DoubleToString(fillPrice, g_specs.digits),
               DoubleToString(sl, g_specs.digits),
               DoubleToString(tp, g_specs.digits),
               g_preview.riskAmount, g_preview.actualRiskPct, dealTicket
            );
            SendTelegramMessage(tg);
         }
      }
      else
      {
         string errDesc = DescribeRetcode(retcode);
         SetStatus("FAILED: " + errDesc, CLR_RED, true);
         Print("OrderSend failed. Retcode=", retcode, " (", errDesc, ") ", g_trade.ResultRetcodeDescription());
      }
   }
   else if(confirmedAction == ACTION_PARTIAL_CLOSE)
   {
      PartialClosePositions();
   }
   else
   {
      ClosePositionsByFilter(confirmedAction);
   }

   g_pendingAction = ACTION_NONE;
   g_isExecuting   = false;
}

//+------------------------------------------------------------------+
//| Position Management PRO: BreakEven, Partial Close, ATR Trailing  |
//+------------------------------------------------------------------+
void MovePositionsToBreakEven()
{
   int moved = 0;
   double bid = SymbolInfoDouble(g_symbol, SYMBOL_BID);
   double ask = SymbolInfoDouble(g_symbol, SYMBOL_ASK);
   double minStopDist = (double)g_specs.stopsLevel * g_specs.point;

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      if(!g_pos.SelectByIndex(i)) continue;
      if(g_pos.Symbol() != g_symbol) continue;
      if(!InpCountAllSymbolPos && g_pos.Magic() != InpMagicNumber) continue;

      ENUM_POSITION_TYPE pType = g_pos.PositionType();
      double openPx = g_pos.PriceOpen();
      double curSL  = g_pos.StopLoss();
      double curTP  = g_pos.TakeProfit();
      double targetSL = (pType == POSITION_TYPE_BUY)
                        ? NormalizePriceToTick(openPx + InpBreakEvenPlusUSD)
                        : NormalizePriceToTick(openPx - InpBreakEvenPlusUSD);

      if(pType == POSITION_TYPE_BUY)
      {
         if(bid - targetSL >= minStopDist && (curSL == 0.0 || targetSL > curSL + g_specs.point))
            if(g_trade.PositionModify(g_pos.Ticket(), targetSL, curTP)) moved++;
      }
      else
      {
         if(targetSL - ask >= minStopDist && (curSL == 0.0 || targetSL < curSL - g_specs.point))
            if(g_trade.PositionModify(g_pos.Ticket(), targetSL, curTP)) moved++;
      }
   }

   SetStatus(moved > 0 ? StringFormat("Moved %d pos SL to Breakeven", moved) : "No pos ready for Breakeven",
             moved > 0 ? CLR_GREEN : CLR_AMBER, false);
}

void PartialClosePositions()
{
   g_trade.SetExpertMagicNumber(InpMagicNumber);
   g_trade.SetDeviationInPoints(InpSlippagePoints);
   g_trade.SetTypeFillingBySymbol(g_symbol);

   int closed = 0;
   double ratio = MathMax(0.10, MathMin(0.90, InpPartialClosePct / 100.0));
   int vDigits = VolumeDigits(g_specs.lotStep);

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      if(!g_pos.SelectByIndex(i)) continue;
      if(g_pos.Symbol() != g_symbol) continue;
      if(!InpCountAllSymbolPos && g_pos.Magic() != InpMagicNumber) continue;

      double vol = g_pos.Volume();
      double partVol = NormalizeDouble(MathFloor((vol * ratio) / g_specs.lotStep) * g_specs.lotStep, vDigits);
      if(partVol < g_specs.minLot || (vol - partVol) < g_specs.minLot)
         continue;

      if(g_trade.PositionClosePartial(g_pos.Ticket(), partVol))
         closed++;
   }

   SetStatus(closed > 0 ? StringFormat("Partial closed %d pos (%.0f%%)", closed, InpPartialClosePct) : "Lot too small for partial close",
             closed > 0 ? CLR_GREEN : CLR_AMBER, false);
}

void UpdateTrailingStop()
{
   if(!g_trailingOn || g_preview.atrValue <= 0.0)
      return;

   double bid = SymbolInfoDouble(g_symbol, SYMBOL_BID);
   double ask = SymbolInfoDouble(g_symbol, SYMBOL_ASK);
   double startDist = g_preview.atrValue * InpTrailStartATR;
   double trailDist = g_preview.atrValue * InpTrailDistATR;
   double minStopDist = (double)g_specs.stopsLevel * g_specs.point;

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      if(!g_pos.SelectByIndex(i)) continue;
      if(g_pos.Symbol() != g_symbol) continue;
      if(!InpCountAllSymbolPos && g_pos.Magic() != InpMagicNumber) continue;

      ENUM_POSITION_TYPE pType = g_pos.PositionType();
      double openPx = g_pos.PriceOpen();
      double curSL  = g_pos.StopLoss();
      double curTP  = g_pos.TakeProfit();

      if(pType == POSITION_TYPE_BUY && (bid - openPx) >= startDist)
      {
         double newSL = NormalizePriceToTick(bid - trailDist);
         if((bid - newSL) >= minStopDist && (curSL == 0.0 || newSL > curSL + g_specs.tickSize))
            g_trade.PositionModify(g_pos.Ticket(), newSL, curTP);
      }
      else if(pType == POSITION_TYPE_SELL && (openPx - ask) >= startDist)
      {
         double newSL = NormalizePriceToTick(ask + trailDist);
         if((newSL - ask) >= minStopDist && (curSL == 0.0 || newSL < curSL - g_specs.tickSize))
            g_trade.PositionModify(g_pos.Ticket(), newSL, curTP);
      }
   }
}

//+------------------------------------------------------------------+
//| Close Positions Helper                                           |
//+------------------------------------------------------------------+
void ClosePositionsByFilter(const ENUM_PENDING_ACTION closeAction)
{
   g_trade.SetExpertMagicNumber(InpMagicNumber);
   g_trade.SetDeviationInPoints(InpSlippagePoints);
   g_trade.SetTypeFillingBySymbol(g_symbol);

   int closedCount = 0;
   int failedCount = 0;

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      if(!g_pos.SelectByIndex(i))
         continue;
      if(g_pos.Symbol() != g_symbol)
         continue;
      if(!InpCountAllSymbolPos && g_pos.Magic() != InpMagicNumber)
         continue;

      ENUM_POSITION_TYPE pType = g_pos.PositionType();
      if(closeAction == ACTION_CLOSE_BUY && pType != POSITION_TYPE_BUY)
         continue;
      if(closeAction == ACTION_CLOSE_SELL && pType != POSITION_TYPE_SELL)
         continue;

      ulong ticket = g_pos.Ticket();
      if(g_trade.PositionClose(ticket))
         closedCount++;
      else
         failedCount++;
   }

   if(failedCount > 0)
      SetStatus(StringFormat("Closed %d, Failed %d", closedCount, failedCount), CLR_RED, true);
   else if(closedCount > 0)
      SetStatus(StringFormat("Closed %d position(s)", closedCount), CLR_GREEN, false);
   else
      SetStatus("No matching positions closed", CLR_TEXT_MUTED, false);
}

//+------------------------------------------------------------------+
//| UI Creation Helpers                                              |
//+------------------------------------------------------------------+
void CreateRect(const string name, const int x, const int y, const int w, const int h,
                const color bg, const color border, const int borderWidth = 1)
{
   string full = g_objPrefix + name;
   if(ObjectFind(0, full) < 0)
      ObjectCreate(0, full, OBJ_RECTANGLE_LABEL, 0, 0, 0);

   ObjectSetInteger(0, full, OBJPROP_CORNER, CORNER_LEFT_UPPER);
   ObjectSetInteger(0, full, OBJPROP_XDISTANCE, x);
   ObjectSetInteger(0, full, OBJPROP_YDISTANCE, y);
   ObjectSetInteger(0, full, OBJPROP_XSIZE, w);
   ObjectSetInteger(0, full, OBJPROP_YSIZE, h);
   ObjectSetInteger(0, full, OBJPROP_BGCOLOR, bg);
   ObjectSetInteger(0, full, OBJPROP_COLOR, border);
   ObjectSetInteger(0, full, OBJPROP_BORDER_TYPE, BORDER_FLAT);
   ObjectSetInteger(0, full, OBJPROP_WIDTH, borderWidth);
   ObjectSetInteger(0, full, OBJPROP_BACK, false);
   ObjectSetInteger(0, full, OBJPROP_SELECTABLE, false);
   ObjectSetInteger(0, full, OBJPROP_HIDDEN, true);
}

void CreateLabel(const string name, const int x, const int y, const string text,
                 const color clr, const int fontSize, const string fontName = "Segoe UI",
                 const ENUM_ANCHOR_POINT anchor = ANCHOR_LEFT_UPPER)
{
   string full = g_objPrefix + name;
   if(ObjectFind(0, full) < 0)
      ObjectCreate(0, full, OBJ_LABEL, 0, 0, 0);

   ObjectSetInteger(0, full, OBJPROP_CORNER, CORNER_LEFT_UPPER);
   ObjectSetInteger(0, full, OBJPROP_ANCHOR, anchor);
   ObjectSetInteger(0, full, OBJPROP_XDISTANCE, x);
   ObjectSetInteger(0, full, OBJPROP_YDISTANCE, y);
   ObjectSetString(0, full, OBJPROP_TEXT, text);
   ObjectSetString(0, full, OBJPROP_FONT, fontName);
   ObjectSetInteger(0, full, OBJPROP_FONTSIZE, fontSize);
   ObjectSetInteger(0, full, OBJPROP_COLOR, clr);
   ObjectSetInteger(0, full, OBJPROP_SELECTABLE, false);
   ObjectSetInteger(0, full, OBJPROP_HIDDEN, true);
}

void CreateButton(const string name, const int x, const int y, const int w, const int h,
                  const string text, const color bg, const color fg, const int fontSize)
{
   string full = g_objPrefix + name;
   if(ObjectFind(0, full) < 0)
      ObjectCreate(0, full, OBJ_BUTTON, 0, 0, 0);

   ObjectSetInteger(0, full, OBJPROP_CORNER, CORNER_LEFT_UPPER);
   ObjectSetInteger(0, full, OBJPROP_XDISTANCE, x);
   ObjectSetInteger(0, full, OBJPROP_YDISTANCE, y);
   ObjectSetInteger(0, full, OBJPROP_XSIZE, w);
   ObjectSetInteger(0, full, OBJPROP_YSIZE, h);
   ObjectSetString(0, full, OBJPROP_TEXT, text);
   ObjectSetString(0, full, OBJPROP_FONT, "Segoe UI Bold");
   ObjectSetInteger(0, full, OBJPROP_FONTSIZE, fontSize);
   ObjectSetInteger(0, full, OBJPROP_BGCOLOR, bg);
   ObjectSetInteger(0, full, OBJPROP_COLOR, fg);
   ObjectSetInteger(0, full, OBJPROP_BORDER_COLOR, CLR_BORDER);
   ObjectSetInteger(0, full, OBJPROP_STATE, false);
   ObjectSetInteger(0, full, OBJPROP_SELECTABLE, false);
   ObjectSetInteger(0, full, OBJPROP_HIDDEN, true);
}

void SetObjVisible(const string name, const bool visible)
{
   string full = g_objPrefix + name;
   if(ObjectFind(0, full) >= 0)
      ObjectSetInteger(0, full, OBJPROP_TIMEFRAMES, visible ? OBJ_ALL_PERIODS : OBJ_NO_PERIODS);
}

//+------------------------------------------------------------------+
//| Build & Render Complete Dashboard UI                             |
//+------------------------------------------------------------------+
void BuildDashboardLayout()
{
   ObjectsDeleteAll(0, g_objPrefix);

   int x0 = InpPanelX;
   int y0 = InpPanelY;
   int W  = S(416);
   int pad = S(10);
   int cardW = W - 2 * pad;
   int fBase = InpFontSizeBase;

   // Outer frame (height adjusted dynamically in RefreshDashboard)
   CreateRect("BG_MAIN", x0, y0, W, S(600), CLR_BG_PANEL, CLR_BORDER, 1);
   CreateRect("ACCENT_TOP", x0, y0, W, S(3), CLR_GOLD, CLR_GOLD, 0);

   // Header
   CreateRect("HDR_BG", x0 + 1, y0 + S(3), W - 2, S(34), CLR_BG_HEADER, CLR_BG_HEADER, 0);
   CreateLabel("HDR_TITLE", x0 + pad, y0 + S(10), "LIRUNEX XAUUSD PRO V2", CLR_GOLD, fBase + 2, "Segoe UI Bold");
   CreateLabel("HDR_SUB", x0 + S(192), y0 + S(12), "MANUAL", CLR_TEXT_MUTED, fBase - 1, "Segoe UI");
   CreateButton("BTN_SCAN_TOG", x0 + W - S(142), y0 + S(8), S(32), S(22), "SCN", g_scannerVisible ? CLR_AMBER : CLR_SLATE_BTN, g_scannerVisible ? C'18,22,30' : CLR_TEXT_MAIN, fBase - 1);
   CreateButton("BTN_ICT_TOG",  x0 + W - S(106), y0 + S(8), S(32), S(22), "ICT", g_ictOverlaysOn ? CLR_GREEN_BTN : CLR_SLATE_BTN, CLR_TEXT_MAIN, fBase - 1);
   CreateButton("BTN_SND_TOG",  x0 + W - S(70),  y0 + S(8), S(32), S(22), "SND", g_soundAlertsOn ? CLR_BLUE_ACCENT : CLR_SLATE_BTN, CLR_TEXT_MAIN, fBase - 1);
   CreateButton("BTN_MINIMIZE", x0 + W - S(34),  y0 + S(8), S(24), S(22), g_panelMinimized ? "+" : "-", CLR_SLATE_BTN, CLR_TEXT_MAIN, fBase + 1);

   int cy = y0 + S(44);

   // Card 1: Market & Contract Specs
   int c1H = S(80);
   CreateRect("CARD_MKT", x0 + pad, cy, cardW, c1H, CLR_BG_CARD, CLR_BORDER, 1);
   CreateLabel("MKT_SYM",     x0 + pad + S(8),   cy + S(6),  "SYMBOL: ...", CLR_TEXT_MAIN, fBase, "Segoe UI Bold");
   CreateLabel("MKT_SPECS",   x0 + pad + S(8),   cy + S(22), "Specs: ...", CLR_TEXT_MUTED, fBase - 1, "Consolas");
   CreateLabel("MKT_BID",     x0 + pad + S(8),   cy + S(39), "BID: ---", CLR_RED, fBase + 3, "Consolas");
   CreateLabel("MKT_ASK",     x0 + pad + S(162), cy + S(39), "ASK: ---", CLR_GREEN, fBase + 3, "Consolas");
   CreateLabel("MKT_SPREAD",  x0 + pad + S(8),   cy + S(60), "Spread: ---", CLR_TEXT_MUTED, fBase - 1, "Segoe UI");
   CreateLabel("MKT_SESSION", x0 + pad + S(188), cy + S(60), "Session: ---", CLR_BLUE_ACCENT, fBase - 1, "Segoe UI Bold");
   cy += c1H + S(6);

   // Card 2: Account, Exposure, Today Stats & Daily Protection
   int c2H = S(98);
   CreateRect("CARD_ACC", x0 + pad, cy, cardW, c2H, CLR_BG_CARD, CLR_BORDER, 1);
   CreateLabel("ACC_BAL",   x0 + pad + S(8),   cy + S(6),  "Balance: ---", CLR_TEXT_MAIN, fBase, "Consolas");
   CreateLabel("ACC_EQ",    x0 + pad + S(200), cy + S(6),  "Equity: ---", CLR_TEXT_MAIN, fBase, "Consolas");
   CreateLabel("ACC_FM",    x0 + pad + S(8),   cy + S(24), "Free Mgn: ---", CLR_TEXT_MUTED, fBase, "Consolas");
   CreateLabel("ACC_PL",    x0 + pad + S(200), cy + S(24), "Float P/L: ---", CLR_TEXT_MAIN, fBase, "Consolas");
   CreateLabel("ACC_POS",   x0 + pad + S(8),   cy + S(42), "Open Pos: 0 / 1", CLR_TEXT_MAIN, fBase, "Segoe UI Bold");
   CreateLabel("ACC_TG",    x0 + pad + S(245), cy + S(42), "TG: OFF", CLR_TEXT_MUTED, fBase - 1, "Segoe UI");
   CreateLabel("ACC_STATS", x0 + pad + S(8),   cy + S(60), "Today: 0T (0W/0L) WR: 0.0% | Net: $0.00", CLR_TEXT_MUTED, fBase - 1, "Consolas");
   CreateLabel("ACC_DAILY", x0 + pad + S(8),   cy + S(77), "Daily Loss: 0.00% / 2.00%", CLR_TEXT_MAIN, fBase - 1, "Consolas");
   CreateLabel("ACC_PROT",  x0 + pad + S(245), cy + S(77), "Prot: ACTIVE", CLR_GREEN, fBase - 1, "Segoe UI Bold");
   cy += c2H + S(6);

   // Card 3: Multi-Timeframe Analysis Matrix, S/R & ICT SMC
   int c3H = S(224);
   CreateRect("CARD_MTF", x0 + pad, cy, cardW, c3H, CLR_BG_CARD, CLR_BORDER, 1);
   CreateLabel("MTF_HDR_TF",   x0 + pad + S(8),   cy + S(6), "TF",     CLR_TEXT_MUTED, fBase - 1, "Segoe UI Bold");
   CreateLabel("MTF_HDR_TRD",  x0 + pad + S(58),  cy + S(6), "EMA",    CLR_TEXT_MUTED, fBase - 1, "Segoe UI Bold");
   CreateLabel("MTF_HDR_RSI",  x0 + pad + S(130), cy + S(6), "RSI14",  CLR_TEXT_MUTED, fBase - 1, "Segoe UI Bold");
   CreateLabel("MTF_HDR_MACD", x0 + pad + S(198), cy + S(6), "MACD",   CLR_TEXT_MUTED, fBase - 1, "Segoe UI Bold");
   CreateLabel("MTF_HDR_SIG",  x0 + pad + S(278), cy + S(6), "SIGNAL", CLR_TEXT_MUTED, fBase - 1, "Segoe UI Bold");

   for(int i = 0; i < TF_COUNT; i++)
   {
      int ry = cy + S(23) + i * S(17);
      string idx = IntegerToString(i);
      CreateLabel("MTF_TF_" + idx,   x0 + pad + S(8),   ry, g_tfLabels[i], CLR_TEXT_MAIN, fBase - 1, "Consolas");
      CreateLabel("MTF_TRD_" + idx,  x0 + pad + S(58),  ry, "---", CLR_TEXT_MUTED, fBase - 1, "Consolas");
      CreateLabel("MTF_RSI_" + idx,  x0 + pad + S(130), ry, "---", CLR_TEXT_MUTED, fBase - 1, "Consolas");
      CreateLabel("MTF_MACD_" + idx, x0 + pad + S(198), ry, "---", CLR_TEXT_MUTED, fBase - 1, "Consolas");
      CreateLabel("MTF_SIG_" + idx,  x0 + pad + S(278), ry, "WAIT", CLR_AMBER, fBase - 1, "Segoe UI Bold");
   }

   CreateLabel("MTF_OVERALL_TRD", x0 + pad + S(8),   cy + S(129), "Trend: NEUTRAL", CLR_TEXT_MAIN, fBase, "Segoe UI Bold");
   CreateLabel("MTF_OVERALL_SIG", x0 + pad + S(225), cy + S(129), "Signal: WAIT", CLR_AMBER, fBase, "Segoe UI Bold");
   CreateLabel("MTF_LAST_SIG",    x0 + pad + S(8),   cy + S(148), "Last Sig: None", CLR_TEXT_MUTED, fBase - 1, "Segoe UI");
   CreateLabel("MTF_ATR_INFO",    x0 + pad + S(225), cy + S(148), "ATR: ---", CLR_TEXT_MUTED, fBase - 1, "Consolas");
   CreateLabel("MTF_SUP",         x0 + pad + S(8),   cy + S(166), "Support: ---", CLR_GREEN, fBase - 1, "Consolas");
   CreateLabel("MTF_RES",         x0 + pad + S(200), cy + S(166), "Resist: ---", CLR_RED, fBase - 1, "Consolas");
   CreateLabel("MTF_ICT1",        x0 + pad + S(8),   cy + S(184), "ICT: KZ --- | Zone --- | MSS ---", CLR_GOLD, fBase - 1, "Consolas");
   CreateLabel("MTF_ICT2",        x0 + pad + S(8),   cy + S(202), "Swp: NONE | FVG: ---", CLR_TEXT_MUTED, fBase - 1, "Consolas");
   cy += c3H + S(6);

   // Card 4: Risk Management, News Filter & Status
   int c4H = S(80);
   CreateRect("CARD_RISK", x0 + pad, cy, cardW, c4H, CLR_BG_CARD, CLR_BORDER, 1);
   CreateLabel("RSK_LINE1",  x0 + pad + S(8), cy + S(6),  "Risk: 0.50% | Lot: --- | RR 1:2.0", CLR_TEXT_MAIN, fBase - 1, "Consolas");
   CreateLabel("RSK_LINE2",  x0 + pad + S(8), cy + S(24), "SL Dist: --- | TP Dist: --- | Margin: ---", CLR_TEXT_MUTED, fBase - 1, "Consolas");
   CreateLabel("RSK_NEWS",   x0 + pad + S(8), cy + S(42), "USD News Filter: CLEAR", CLR_GREEN, fBase - 1, "Segoe UI Bold");
   CreateLabel("RSK_STATUS", x0 + pad + S(8), cy + S(60), g_lastStatusMsg, g_lastStatusColor, fBase - 1, "Segoe UI Bold");
   cy += c4H + S(6);

   // Card 4b: Multi-Pair Market Scanner PRO
   int cScanH = S(112);
   CreateRect("CARD_SCAN", x0 + pad, cy, cardW, cScanH, CLR_BG_CARD, CLR_BORDER, 1);
   CreateLabel("SCAN_HDR_SYM", x0 + pad + S(8),   cy + S(5), "SCANNER PRO (" + TimeframeToShortStr(InpScannerTF) + ")", CLR_GOLD, fBase - 1, "Segoe UI Bold");
   CreateLabel("SCAN_HDR_RSI", x0 + pad + S(138), cy + S(5), "RSI",  CLR_TEXT_MUTED, fBase - 1, "Segoe UI Bold");
   CreateLabel("SCAN_HDR_H1",  x0 + pad + S(188), cy + S(5), "H1",   CLR_TEXT_MUTED, fBase - 1, "Segoe UI Bold");
   CreateLabel("SCAN_HDR_SIG", x0 + pad + S(236), cy + S(5), "SIG",  CLR_TEXT_MUTED, fBase - 1, "Segoe UI Bold");
   for(int i = 0; i < SCAN_MAX; i++)
   {
      int sy = cy + S(22) + i * S(17);
      string sidx = IntegerToString(i);
      CreateLabel("SCAN_SYM_" + sidx, x0 + pad + S(8),   sy, "---",   CLR_TEXT_MAIN,  fBase - 1, "Consolas");
      CreateLabel("SCAN_RSI_" + sidx, x0 + pad + S(138), sy, "--.-",  CLR_TEXT_MUTED, fBase - 1, "Consolas");
      CreateLabel("SCAN_H1_" + sidx,  x0 + pad + S(188), sy, "FLAT",  CLR_TEXT_MUTED, fBase - 1, "Consolas");
      CreateLabel("SCAN_SIG_" + sidx, x0 + pad + S(236), sy, "WAIT",  CLR_AMBER,      fBase - 1, "Segoe UI Bold");
      CreateButton("BTN_SCAN_GO_" + sidx, x0 + pad + cardW - S(42), sy - S(1), S(34), S(15), "GO", CLR_SLATE_BTN, CLR_TEXT_MAIN, fBase - 2);
   }
   if(g_scannerVisible)
      cy += cScanH + S(6);

   // Card 5: Signal Trading & Manual Execution Buttons
   int c5H = S(132);
   CreateRect("CARD_CTRL", x0 + pad, cy, cardW, c5H, CLR_BG_CARD, CLR_BORDER, 1);
   int halfW = (cardW - S(24)) / 2;
   int modeW = S(128);
   int sigBtnW = cardW - S(24) - modeW;
   CreateButton("BTN_SIG_MODE",  x0 + pad + S(8),           cy + S(7), modeW,   S(24), "MODE: M1 SCALP", CLR_SLATE_BTN, CLR_GOLD,      fBase - 1);
   CreateButton("BTN_SIG_TRADE", x0 + pad + S(16) + modeW,  cy + S(7), sigBtnW, S(24), "SIGNAL: WAIT",   CLR_SLATE_BTN, CLR_TEXT_MUTED, fBase - 1);

   CreateButton("BTN_BUY",  x0 + pad + S(8),            cy + S(37), halfW, S(28), "BUY " + g_symbol,  CLR_GREEN_BTN, CLR_TEXT_MAIN, fBase + 1);
   CreateButton("BTN_SELL", x0 + pad + S(16) + halfW,   cy + S(37), halfW, S(28), "SELL " + g_symbol, CLR_RED_BTN,   CLR_TEXT_MAIN, fBase + 1);

   int thirdW = (cardW - S(28)) / 3;
   CreateButton("BTN_CLOSE_ALL",  x0 + pad + S(8),                 cy + S(72), thirdW, S(24), "CLOSE ALL",  CLR_SLATE_BTN, CLR_TEXT_MAIN, fBase - 1);
   CreateButton("BTN_CLOSE_BUY",  x0 + pad + S(14) + thirdW,       cy + S(72), thirdW, S(24), "CLOSE BUY",  CLR_SLATE_BTN, CLR_GREEN,     fBase - 1);
   CreateButton("BTN_CLOSE_SELL", x0 + pad + S(20) + thirdW * 2,   cy + S(72), thirdW, S(24), "CLOSE SELL", CLR_SLATE_BTN, CLR_RED,       fBase - 1);

   CreateButton("BTN_MOVE_BE",   x0 + pad + S(8),                 cy + S(101), thirdW, S(23), "MOVE BE",   CLR_SLATE_BTN, CLR_GOLD,     fBase - 1);
   CreateButton("BTN_PARTIAL",   x0 + pad + S(14) + thirdW,       cy + S(101), thirdW, S(23), StringFormat("PART %.0f%%", InpPartialClosePct), CLR_SLATE_BTN, CLR_TEXT_MAIN, fBase - 1);
   CreateButton("BTN_TRAIL_TOG", x0 + pad + S(20) + thirdW * 2,   cy + S(101), thirdW, S(23), g_trailingOn ? "TRAIL: ON" : "TRAIL: OFF", g_trailingOn ? CLR_GREEN_BTN : CLR_SLATE_BTN, CLR_TEXT_MAIN, fBase - 1);
   cy += c5H + S(6);

   // Card 6: Dynamic Confirmation Dialog
   int c6H = S(64);
   CreateRect("CARD_CONF", x0 + pad, cy, cardW, c6H, C'38,32,20', CLR_AMBER, 1);
   CreateLabel("CONF_TEXT1", x0 + pad + S(8), cy + S(6),  "CONFIRM ACTION", CLR_GOLD, fBase, "Segoe UI Bold");
   CreateLabel("CONF_TEXT2", x0 + pad + S(8), cy + S(22), "Details...", CLR_TEXT_MAIN, fBase - 1, "Consolas");
   CreateButton("BTN_CONF_YES", x0 + pad + S(8),           cy + S(37), halfW, S(21), "CONFIRM ORDER", CLR_GREEN_BTN, CLR_TEXT_MAIN, fBase - 1);
   CreateButton("BTN_CONF_NO",  x0 + pad + S(16) + halfW,  cy + S(37), halfW, S(21), "CANCEL",        CLR_SLATE_BTN, CLR_TEXT_MAIN, fBase - 1);
}

//+------------------------------------------------------------------+
//| Refresh Live Dashboard Values & Visibility                       |
//+------------------------------------------------------------------+
void RefreshDashboard()
{
   bool showBody = !g_panelMinimized;
   bool showScan = (showBody && g_scannerVisible);
   bool showConf = (showBody && g_pendingAction != ACTION_NONE);

   int scanExtra = g_scannerVisible ? S(118) : 0;
   int totalH = S(42);
   if(showBody)
      totalH = (showConf ? S(762) : S(692)) + scanExtra;

   ObjectSetInteger(0, g_objPrefix + "BG_MAIN", OBJPROP_YSIZE, totalH);
   ObjectSetString(0,  g_objPrefix + "BTN_MINIMIZE", OBJPROP_TEXT, g_panelMinimized ? "+" : "-");
   ObjectSetInteger(0, g_objPrefix + "BTN_SCAN_TOG", OBJPROP_BGCOLOR, g_scannerVisible ? CLR_AMBER : CLR_SLATE_BTN);
   ObjectSetInteger(0, g_objPrefix + "BTN_SCAN_TOG", OBJPROP_COLOR,   g_scannerVisible ? C'18,22,30' : CLR_TEXT_MAIN);
   ObjectSetInteger(0, g_objPrefix + "BTN_ICT_TOG", OBJPROP_BGCOLOR, g_ictOverlaysOn ? CLR_GREEN_BTN : CLR_SLATE_BTN);
   ObjectSetInteger(0, g_objPrefix + "BTN_SND_TOG", OBJPROP_BGCOLOR, g_soundAlertsOn ? CLR_BLUE_ACCENT : CLR_SLATE_BTN);
   ObjectSetString(0,  g_objPrefix + "BTN_TRAIL_TOG", OBJPROP_TEXT,   g_trailingOn ? "TRAIL: ON" : "TRAIL: OFF");
   ObjectSetInteger(0, g_objPrefix + "BTN_TRAIL_TOG", OBJPROP_BGCOLOR, g_trailingOn ? CLR_GREEN_BTN : CLR_SLATE_BTN);

   string bodyObjs[] = {
      "CARD_MKT", "MKT_SYM", "MKT_SPECS", "MKT_BID", "MKT_ASK", "MKT_SPREAD", "MKT_SESSION",
      "CARD_ACC", "ACC_BAL", "ACC_EQ", "ACC_FM", "ACC_PL", "ACC_POS", "ACC_TG", "ACC_STATS", "ACC_DAILY", "ACC_PROT",
      "CARD_MTF", "MTF_HDR_TF", "MTF_HDR_TRD", "MTF_HDR_RSI", "MTF_HDR_MACD", "MTF_HDR_SIG",
      "MTF_OVERALL_TRD", "MTF_OVERALL_SIG", "MTF_LAST_SIG", "MTF_ATR_INFO", "MTF_SUP", "MTF_RES", "MTF_ICT1", "MTF_ICT2",
      "CARD_RISK", "RSK_LINE1", "RSK_LINE2", "RSK_NEWS", "RSK_STATUS",
      "CARD_CTRL", "BTN_SIG_MODE", "BTN_SIG_TRADE", "BTN_BUY", "BTN_SELL",
      "BTN_CLOSE_ALL", "BTN_CLOSE_BUY", "BTN_CLOSE_SELL", "BTN_MOVE_BE", "BTN_PARTIAL", "BTN_TRAIL_TOG"
   };
   for(int i = 0; i < ArraySize(bodyObjs); i++)
      SetObjVisible(bodyObjs[i], showBody);

   for(int i = 0; i < TF_COUNT; i++)
   {
      string idx = IntegerToString(i);
      SetObjVisible("MTF_TF_" + idx,   showBody);
      SetObjVisible("MTF_TRD_" + idx,  showBody);
      SetObjVisible("MTF_RSI_" + idx,  showBody);
      SetObjVisible("MTF_MACD_" + idx, showBody);
      SetObjVisible("MTF_SIG_" + idx,  showBody);
   }

   string confObjs[] = {"CARD_CONF", "CONF_TEXT1", "CONF_TEXT2", "BTN_CONF_YES", "BTN_CONF_NO"};
   for(int i = 0; i < ArraySize(confObjs); i++)
      SetObjVisible(confObjs[i], showConf);

   string scanHdrs[] = {"CARD_SCAN", "SCAN_HDR_SYM", "SCAN_HDR_RSI", "SCAN_HDR_H1", "SCAN_HDR_SIG"};
   for(int i = 0; i < ArraySize(scanHdrs); i++)
      SetObjVisible(scanHdrs[i], showScan);
   for(int i = 0; i < SCAN_MAX; i++)
   {
      bool rowVis = (showScan && i < g_scanCount);
      string sidx = IntegerToString(i);
      SetObjVisible("SCAN_SYM_" + sidx, rowVis);
      SetObjVisible("SCAN_RSI_" + sidx, rowVis);
      SetObjVisible("SCAN_H1_" + sidx,  rowVis);
      SetObjVisible("SCAN_SIG_" + sidx, rowVis);
      SetObjVisible("BTN_SCAN_GO_" + sidx, rowVis);
   }

   if(!showBody)
   {
      ChartRedraw(0);
      return;
   }

   // Scanner Rows Update
   if(showScan)
   {
      for(int i = 0; i < g_scanCount; i++)
      {
         string sidx = IntegerToString(i);
         string pxStr = g_scan[i].available ? DoubleToString(g_scan[i].bid, g_scan[i].digits) : "N/A";
         ObjectSetString(0, g_objPrefix + "SCAN_SYM_" + sidx, OBJPROP_TEXT,
                         StringFormat("%-7s %s", g_scan[i].baseName, pxStr));
         ObjectSetString(0, g_objPrefix + "SCAN_RSI_" + sidx, OBJPROP_TEXT,
                         DoubleToString(g_scan[i].rsi, 1));
         string h1Txt = (g_scan[i].trendH1 == TREND_BULLISH) ? "BULL" : ((g_scan[i].trendH1 == TREND_BEARISH) ? "BEAR" : "FLAT");
         color  h1Clr = (g_scan[i].trendH1 == TREND_BULLISH) ? CLR_GREEN : ((g_scan[i].trendH1 == TREND_BEARISH) ? CLR_RED : CLR_TEXT_MUTED);
         ObjectSetString(0, g_objPrefix + "SCAN_H1_" + sidx, OBJPROP_TEXT, h1Txt);
         ObjectSetInteger(0, g_objPrefix + "SCAN_H1_" + sidx, OBJPROP_COLOR, h1Clr);

         string sigTxt = (g_scan[i].signal == SIGNAL_BUY) ? StringFormat("BUY %d%%", g_scan[i].confPct) :
                         ((g_scan[i].signal == SIGNAL_SELL) ? StringFormat("SELL %d%%", g_scan[i].confPct) :
                          StringFormat("WAIT %d%%", g_scan[i].confPct));
         color  sigClr = (g_scan[i].signal == SIGNAL_BUY) ? CLR_GREEN : ((g_scan[i].signal == SIGNAL_SELL) ? CLR_RED : CLR_AMBER);
         ObjectSetString(0, g_objPrefix + "SCAN_SIG_" + sidx, OBJPROP_TEXT, sigTxt);
         ObjectSetInteger(0, g_objPrefix + "SCAN_SIG_" + sidx, OBJPROP_COLOR, sigClr);
         ObjectSetInteger(0, g_objPrefix + "BTN_SCAN_GO_" + sidx, OBJPROP_BGCOLOR,
                          (g_scan[i].resolvedSymbol == g_symbol) ? CLR_BLUE_ACCENT : CLR_SLATE_BTN);
      }
   }

   // Card 1: Market & Specs
   string brokerName = AccountInfoString(ACCOUNT_COMPANY);
   if(StringLen(brokerName) > 18) brokerName = StringSubstr(brokerName, 0, 18);
   ObjectSetString(0, g_objPrefix + "MKT_SYM", OBJPROP_TEXT,
                   StringFormat("%s | %s | Contr: %.0f", g_symbol, brokerName, g_specs.contractSize));
   ObjectSetString(0, g_objPrefix + "MKT_SPECS", OBJPROP_TEXT,
                   StringFormat("Lot %.2f-%.2f (%.2f) | Tick %.2f=$%.2f",
                                g_specs.minLot, g_specs.maxLot, g_specs.lotStep,
                                g_specs.tickSize, g_specs.tickValueLoss));

   ObjectSetString(0, g_objPrefix + "MKT_BID", OBJPROP_TEXT, "BID: " + DoubleToString(g_preview.bid, g_specs.digits));
   ObjectSetString(0, g_objPrefix + "MKT_ASK", OBJPROP_TEXT, "ASK: " + DoubleToString(g_preview.ask, g_specs.digits));

   bool spreadOK = (g_preview.spreadUSD <= InpMaxSpreadUSD && g_preview.spreadUSD > 0.0);
   ObjectSetString(0, g_objPrefix + "MKT_SPREAD", OBJPROP_TEXT,
                   StringFormat("Spread: %.0f pts ($%.2f)", g_preview.spreadPts, g_preview.spreadUSD));
   ObjectSetInteger(0, g_objPrefix + "MKT_SPREAD", OBJPROP_COLOR, spreadOK ? CLR_GREEN : CLR_RED);
   int barSecLeft = MathMax(0, PeriodSeconds(_Period) - (int)(TimeCurrent() - iTime(g_symbol, _Period, 0)));
   ObjectSetString(0, g_objPrefix + "MKT_SESSION", OBJPROP_TEXT,
                   StringFormat("%s (%02d:%02d)", GetCurrentTradingSession(), barSecLeft / 60, barSecLeft % 60));

   // Card 2: Account, Today Stats & Daily Protection
   double balance = g_acc.Balance();
   double equity  = g_acc.Equity();
   double freeMgn = g_acc.FreeMargin();
   string ccy     = g_acc.Currency();

   int totalPos, buyPos, sellPos;
   double buyLots, sellLots, floatPL;
   GetPositionStats(totalPos, buyPos, sellPos, buyLots, sellLots, floatPL);

   ObjectSetString(0, g_objPrefix + "ACC_BAL", OBJPROP_TEXT, StringFormat("Bal: %.2f %s", balance, ccy));
   ObjectSetString(0, g_objPrefix + "ACC_EQ",  OBJPROP_TEXT, StringFormat("Eq: %.2f %s", equity, ccy));
   ObjectSetString(0, g_objPrefix + "ACC_FM",  OBJPROP_TEXT, StringFormat("FreeMgn: %.2f", freeMgn));
   ObjectSetString(0, g_objPrefix + "ACC_PL",  OBJPROP_TEXT, StringFormat("Float: %s%.2f", (floatPL >= 0.0 ? "+" : ""), floatPL));
   ObjectSetInteger(0, g_objPrefix + "ACC_PL", OBJPROP_COLOR, (floatPL > 0.0) ? CLR_GREEN : ((floatPL < 0.0) ? CLR_RED : CLR_TEXT_MAIN));

   string posText = StringFormat("Open Pos: %d / %d Max", totalPos, InpMaxOpenPositions);
   if(buyPos > 0 || sellPos > 0)
      posText += StringFormat(" (B:%d S:%d)", buyPos, sellPos);
   ObjectSetString(0, g_objPrefix + "ACC_POS", OBJPROP_TEXT, posText);

   string tgState = InpEnableTelegram ? (g_tgConfigured ? "TG: ON" : "TG: NO CFG") : "TG: OFF";
   color  tgClr   = InpEnableTelegram ? (g_tgConfigured ? CLR_GREEN : CLR_AMBER) : CLR_TEXT_MUTED;
   ObjectSetString(0, g_objPrefix + "ACC_TG", OBJPROP_TEXT, tgState);
   ObjectSetInteger(0, g_objPrefix + "ACC_TG", OBJPROP_COLOR, tgClr);

   ObjectSetString(0, g_objPrefix + "ACC_STATS", OBJPROP_TEXT,
                   StringFormat("Today: %dT (%dW/%dL) WR:%.0f%% | Net:%s$%.2f",
                                g_todayStats.trades, g_todayStats.wins, g_todayStats.losses,
                                g_todayStats.winRate, (g_todayStats.netProfit >= 0.0 ? "+" : ""), g_todayStats.netProfit));
   ObjectSetInteger(0, g_objPrefix + "ACC_STATS", OBJPROP_COLOR,
                    (g_todayStats.netProfit > 0.0) ? CLR_GREEN : ((g_todayStats.netProfit < 0.0) ? CLR_RED : CLR_TEXT_MUTED));

   ObjectSetString(0, g_objPrefix + "ACC_DAILY", OBJPROP_TEXT,
                   StringFormat("Daily Loss: %.2f%% / %.2f%%", g_dailyLossPct, InpMaxDailyLossPct));
   ObjectSetInteger(0, g_objPrefix + "ACC_DAILY", OBJPROP_COLOR, g_dailyLocked ? CLR_RED : CLR_TEXT_MAIN);

   string protStr = InpEnableDailyProt ? (g_dailyLocked ? "Prot: LOCKED" : "Prot: ACTIVE") : "Prot: OFF";
   color  protClr = InpEnableDailyProt ? (g_dailyLocked ? CLR_RED : CLR_GREEN) : CLR_TEXT_MUTED;
   ObjectSetString(0, g_objPrefix + "ACC_PROT", OBJPROP_TEXT, protStr);
   ObjectSetInteger(0, g_objPrefix + "ACC_PROT", OBJPROP_COLOR, protClr);

   // Card 3: Multi-Timeframe Matrix & S/R
   for(int i = 0; i < TF_COUNT; i++)
   {
      string idx = IntegerToString(i);
      if(!g_tfData[i].dataReady)
      {
         ObjectSetString(0, g_objPrefix + "MTF_TRD_" + idx, OBJPROP_TEXT, "LOAD");
         ObjectSetString(0, g_objPrefix + "MTF_RSI_" + idx, OBJPROP_TEXT, "--.-");
         ObjectSetString(0, g_objPrefix + "MTF_MACD_" + idx, OBJPROP_TEXT, "LOAD");
         ObjectSetString(0, g_objPrefix + "MTF_SIG_" + idx, OBJPROP_TEXT, "WAIT");
         continue;
      }

      string trdStr = (g_tfData[i].trend == TREND_BULLISH) ? "BULL" : ((g_tfData[i].trend == TREND_BEARISH) ? "BEAR" : "FLAT");
      color  trdClr = (g_tfData[i].trend == TREND_BULLISH) ? CLR_GREEN : ((g_tfData[i].trend == TREND_BEARISH) ? CLR_RED : CLR_TEXT_MUTED);
      ObjectSetString(0, g_objPrefix + "MTF_TRD_" + idx, OBJPROP_TEXT, trdStr);
      ObjectSetInteger(0, g_objPrefix + "MTF_TRD_" + idx, OBJPROP_COLOR, trdClr);

      color rsiClr = CLR_TEXT_MAIN;
      if(g_tfData[i].rsi1 > InpRSI_BullMax || g_tfData[i].rsi1 < InpRSI_BearMin) rsiClr = CLR_AMBER;
      ObjectSetString(0, g_objPrefix + "MTF_RSI_" + idx, OBJPROP_TEXT, DoubleToString(g_tfData[i].rsi1, 1));
      ObjectSetInteger(0, g_objPrefix + "MTF_RSI_" + idx, OBJPROP_COLOR, rsiClr);

      string macdStr = (g_tfData[i].macdState == TREND_BULLISH) ? "BULL" : ((g_tfData[i].macdState == TREND_BEARISH) ? "BEAR" : "FLAT");
      color  macdClr = (g_tfData[i].macdState == TREND_BULLISH) ? CLR_GREEN : ((g_tfData[i].macdState == TREND_BEARISH) ? CLR_RED : CLR_TEXT_MUTED);
      ObjectSetString(0, g_objPrefix + "MTF_MACD_" + idx, OBJPROP_TEXT, macdStr);
      ObjectSetInteger(0, g_objPrefix + "MTF_MACD_" + idx, OBJPROP_COLOR, macdClr);

      string sigStr = (g_tfData[i].signal == SIGNAL_BUY) ? "BUY" : ((g_tfData[i].signal == SIGNAL_SELL) ? "SELL" : "WAIT");
      color  sigClr = (g_tfData[i].signal == SIGNAL_BUY) ? CLR_GREEN : ((g_tfData[i].signal == SIGNAL_SELL) ? CLR_RED : CLR_AMBER);
      ObjectSetString(0, g_objPrefix + "MTF_SIG_" + idx, OBJPROP_TEXT, sigStr);
      ObjectSetInteger(0, g_objPrefix + "MTF_SIG_" + idx, OBJPROP_COLOR, sigClr);
   }

   string oTrdStr = (g_overallTrend == TREND_BULLISH) ? "BULLISH" : ((g_overallTrend == TREND_BEARISH) ? "BEARISH" : "RANGING");
   color  oTrdClr = (g_overallTrend == TREND_BULLISH) ? CLR_GREEN : ((g_overallTrend == TREND_BEARISH) ? CLR_RED : CLR_TEXT_MUTED);
   ObjectSetString(0, g_objPrefix + "MTF_OVERALL_TRD", OBJPROP_TEXT, "Trend: " + oTrdStr);
   ObjectSetInteger(0, g_objPrefix + "MTF_OVERALL_TRD", OBJPROP_COLOR, oTrdClr);

   string oSigStr = "WAIT";
   color  oSigClr = CLR_AMBER;
   if(g_overallSignal == SIGNAL_BUY)
   {
      oSigStr = StringFormat("BUY (%d%%)", g_signalConfPct);
      oSigClr = CLR_GREEN;
   }
   else if(g_overallSignal == SIGNAL_SELL)
   {
      oSigStr = StringFormat("SELL (%d%%)", g_signalConfPct);
      oSigClr = CLR_RED;
   }
   else
   {
      oSigStr = StringFormat("WAIT (%d%%)", g_signalConfPct);
   }
   ObjectSetString(0, g_objPrefix + "MTF_OVERALL_SIG", OBJPROP_TEXT, "Signal: " + oSigStr);
   ObjectSetInteger(0, g_objPrefix + "MTF_OVERALL_SIG", OBJPROP_COLOR, oSigClr);

   // Update Signal Trading Controls
   string modeTxt = "MODE: M1 SCALP";
   if(g_signalMode == SIGNAL_MODE_MTF_STRICT) modeTxt = "MODE: MTF STRICT";
   else if(g_signalMode == SIGNAL_MODE_ICT_SMC) modeTxt = "MODE: ICT SMC";
   ObjectSetString(0, g_objPrefix + "BTN_SIG_MODE", OBJPROP_TEXT, modeTxt);

   if(g_overallSignal == SIGNAL_BUY)
   {
      ObjectSetString(0, g_objPrefix + "BTN_SIG_TRADE", OBJPROP_TEXT, StringFormat("TRADE BUY SIGNAL (%d%%)", g_signalConfPct));
      ObjectSetInteger(0, g_objPrefix + "BTN_SIG_TRADE", OBJPROP_BGCOLOR, CLR_GREEN_BTN);
      ObjectSetInteger(0, g_objPrefix + "BTN_SIG_TRADE", OBJPROP_COLOR, CLR_TEXT_MAIN);
   }
   else if(g_overallSignal == SIGNAL_SELL)
   {
      ObjectSetString(0, g_objPrefix + "BTN_SIG_TRADE", OBJPROP_TEXT, StringFormat("TRADE SELL SIGNAL (%d%%)", g_signalConfPct));
      ObjectSetInteger(0, g_objPrefix + "BTN_SIG_TRADE", OBJPROP_BGCOLOR, CLR_RED_BTN);
      ObjectSetInteger(0, g_objPrefix + "BTN_SIG_TRADE", OBJPROP_COLOR, CLR_TEXT_MAIN);
   }
   else
   {
      ObjectSetString(0, g_objPrefix + "BTN_SIG_TRADE", OBJPROP_TEXT, StringFormat("SIGNAL: WAIT (%d%%)", g_signalConfPct));
      ObjectSetInteger(0, g_objPrefix + "BTN_SIG_TRADE", OBJPROP_BGCOLOR, CLR_SLATE_BTN);
      ObjectSetInteger(0, g_objPrefix + "BTN_SIG_TRADE", OBJPROP_COLOR, CLR_TEXT_MUTED);
   }

   string lastSigStr = (g_lastSignalTime > 0) ? TimeToString(g_lastSignalTime, TIME_DATE | TIME_MINUTES) : "None yet";
   ObjectSetString(0, g_objPrefix + "MTF_LAST_SIG", OBJPROP_TEXT, "Last Sig: " + lastSigStr);
   ObjectSetString(0, g_objPrefix + "MTF_ATR_INFO", OBJPROP_TEXT,
                   StringFormat("ATR(%s): $%.2f", TimeframeToShortStr(InpATRTimeframe), g_preview.atrValue));

   string srTF = TimeframeToShortStr(InpSRTimeframe);
   ObjectSetString(0, g_objPrefix + "MTF_SUP", OBJPROP_TEXT,
                   StringFormat("Sup(%s): %s", srTF, g_supportLevel > 0.0 ? DoubleToString(g_supportLevel, g_specs.digits) : "---"));
   ObjectSetString(0, g_objPrefix + "MTF_RES", OBJPROP_TEXT,
                   StringFormat("Res(%s): %s", srTF, g_resistanceLevel > 0.0 ? DoubleToString(g_resistanceLevel, g_specs.digits) : "---"));

   string mssShort = (g_ict.mss == "BULLISH_MSS") ? "BULL MSS" : ((g_ict.mss == "BEARISH_MSS") ? "BEAR MSS" : "NEUTRAL");
   ObjectSetString(0, g_objPrefix + "MTF_ICT1", OBJPROP_TEXT,
                   StringFormat("ICT: %s | %s (%.0f%%) | %s", g_ict.killzone, g_ict.zone, g_ict.pctInRange, mssShort));
   ObjectSetInteger(0, g_objPrefix + "MTF_ICT1", OBJPROP_COLOR,
                    g_ict.zone == "DISCOUNT" ? CLR_GREEN : (g_ict.zone == "PREMIUM" ? CLR_RED : CLR_GOLD));

   string fvgTxt = "FVG:None";
   if(g_ict.hasBullFvg && g_ict.zone == "DISCOUNT")
      fvgTxt = StringFormat("B-FVG:%.2f-%.2f", g_ict.bullFvgBot, g_ict.bullFvgTop);
   else if(g_ict.hasBearFvg && g_ict.zone == "PREMIUM")
      fvgTxt = StringFormat("S-FVG:%.2f-%.2f", g_ict.bearFvgBot, g_ict.bearFvgTop);
   else if(g_ict.hasBullFvg)
      fvgTxt = StringFormat("B-FVG:%.2f", g_ict.bullFvgBot);
   else if(g_ict.hasBearFvg)
      fvgTxt = StringFormat("S-FVG:%.2f", g_ict.bearFvgTop);
   ObjectSetString(0, g_objPrefix + "MTF_ICT2", OBJPROP_TEXT,
                   StringFormat("Swp:%s | %s | EQ:%.2f", g_ict.sweep, fvgTxt, g_ict.equilibrium));
   ObjectSetInteger(0, g_objPrefix + "MTF_ICT2", OBJPROP_COLOR,
                    g_ict.sweep == "SSL_SWEEP" ? CLR_GREEN : (g_ict.sweep == "BSL_SWEEP" ? CLR_RED : CLR_TEXT_MUTED));

   // Card 4: Risk, News Filter & Status
   if(g_preview.valid)
   {
      ObjectSetString(0, g_objPrefix + "RSK_LINE1", OBJPROP_TEXT,
                      StringFormat("Risk: %.2f%% ($%.2f) | Lot: %.2f | RR 1:%.1f",
                                   g_preview.actualRiskPct, g_preview.riskAmount, g_preview.lots, InpRiskRewardRatio));
      double planSL = (g_overallTrend == TREND_BEARISH) ? g_preview.sellSL : g_preview.buySL;
      double planTP = (g_overallTrend == TREND_BEARISH) ? g_preview.sellTP : g_preview.buyTP;
      ObjectSetString(0, g_objPrefix + "RSK_LINE2", OBJPROP_TEXT,
                      StringFormat("Plan SL: %s | TP: %s | Mgn: $%.0f",
                                   DoubleToString(planSL, g_specs.digits),
                                   DoubleToString(planTP, g_specs.digits),
                                   g_preview.requiredMargin));
   }
   else
   {
      ObjectSetString(0, g_objPrefix + "RSK_LINE1", OBJPROP_TEXT,
                      StringFormat("Target Risk: %.2f%% | RR 1:%.1f | MaxPos: %d",
                                   InpRiskPercent, InpRiskRewardRatio, InpMaxOpenPositions));
      ObjectSetString(0, g_objPrefix + "RSK_LINE2", OBJPROP_TEXT,
                      "Pre-Check Blocked: " + g_preview.rejectReason);
   }

   ObjectSetString(0, g_objPrefix + "RSK_NEWS", OBJPROP_TEXT, "USD News Filter: " + g_newsStatusText);
   ObjectSetInteger(0, g_objPrefix + "RSK_NEWS", OBJPROP_COLOR,
                    g_newsBlocked ? CLR_RED : (InpEnableNewsFilter ? CLR_GREEN : CLR_TEXT_MUTED));

   ObjectSetString(0, g_objPrefix + "RSK_STATUS", OBJPROP_TEXT, g_lastStatusMsg);
   ObjectSetInteger(0, g_objPrefix + "RSK_STATUS", OBJPROP_COLOR, g_lastStatusColor);

   // Confirmation Card
   if(showConf)
   {
      int secsLeft = (int)MathMax(0, g_pendingExpires - TimeCurrent());
      if(g_pendingAction == ACTION_BUY || g_pendingAction == ACTION_SELL)
      {
         string dir = (g_pendingAction == ACTION_BUY) ? "BUY" : "SELL";
         ObjectSetString(0, g_objPrefix + "CONF_TEXT1", OBJPROP_TEXT,
                         StringFormat("CONFIRM %s %.2f %s @ %s (%ds)",
                                      dir, g_pendingLots, g_symbol,
                                      DoubleToString(g_pendingPrice, g_specs.digits), secsLeft));
         ObjectSetString(0, g_objPrefix + "CONF_TEXT2", OBJPROP_TEXT,
                         StringFormat("SL:%s TP:%s | Risk:$%.2f",
                                      DoubleToString(g_pendingSL, g_specs.digits),
                                      DoubleToString(g_pendingTP, g_specs.digits),
                                      g_pendingRiskUSD));
         ObjectSetString(0, g_objPrefix + "BTN_CONF_YES", OBJPROP_TEXT, "CONFIRM " + dir);
         ObjectSetInteger(0, g_objPrefix + "BTN_CONF_YES", OBJPROP_BGCOLOR, (g_pendingAction == ACTION_BUY) ? CLR_GREEN_BTN : CLR_RED_BTN);
      }
      else
      {
         string closeDesc = "CLOSE ALL";
         if(g_pendingAction == ACTION_CLOSE_BUY)     closeDesc = "CLOSE BUY";
         if(g_pendingAction == ACTION_CLOSE_SELL)    closeDesc = "CLOSE SELL";
         if(g_pendingAction == ACTION_PARTIAL_CLOSE) closeDesc = StringFormat("PARTIAL CLOSE %.0f%%", InpPartialClosePct);
         ObjectSetString(0, g_objPrefix + "CONF_TEXT1", OBJPROP_TEXT,
                         StringFormat("CONFIRM %s ON %s (%ds)", closeDesc, g_symbol, secsLeft));
         ObjectSetString(0, g_objPrefix + "CONF_TEXT2", OBJPROP_TEXT, "Click CONFIRM to close matching open positions.");
         ObjectSetString(0, g_objPrefix + "BTN_CONF_YES", OBJPROP_TEXT, "CONFIRM CLOSE");
         ObjectSetInteger(0, g_objPrefix + "BTN_CONF_YES", OBJPROP_BGCOLOR, CLR_AMBER);
      }
   }

   ChartRedraw(0);
}

//+------------------------------------------------------------------+
//| Daily Summary Telegram Check (GMT)                               |
//+------------------------------------------------------------------+
void CheckDailySummary()
{
   if(!InpEnableTelegram || !g_tgConfigured || !InpTG_DailySummary)
      return;
   if(MQLInfoInteger(MQL_TESTER))
      return;

   MqlDateTime gmt;
   TimeGMT(gmt);
   int dayKey = gmt.year * 1000 + gmt.day_of_year;

   if(gmt.hour != InpDailySummaryHourGMT || dayKey == g_lastSummaryDay)
      return;

   g_lastSummaryDay = dayKey;
   UpdateTodayTradeStats();

   int posTotal, posBuy, posSell;
   double bLots, sLots, floatPL;
   GetPositionStats(posTotal, posBuy, posSell, bLots, sLots, floatPL);

   string summary = StringFormat(
      "LIRUNEX %s DAILY SUMMARY\nClosed Trades: %d (W:%d / L:%d | WR:%.1f%%)\nRealized P/L: %s$%.2f\nFloating P/L: %s$%.2f\nDaily Loss: %.2f%% / %.2f%%\nBalance: $%.2f\nEquity: $%.2f",
      g_symbol, g_todayStats.trades, g_todayStats.wins, g_todayStats.losses, g_todayStats.winRate,
      (g_todayStats.netProfit >= 0.0 ? "+" : ""), g_todayStats.netProfit,
      (floatPL >= 0.0 ? "+" : ""), floatPL,
      g_dailyLossPct, InpMaxDailyLossPct,
      g_acc.Balance(), g_acc.Equity()
   );
   SendTelegramMessage(summary);
}

//+------------------------------------------------------------------+
//| Helper: Atomic JSON Write in MQL5\Files\                         |
//+------------------------------------------------------------------+
void WriteJsonFileAtomic(const string targetFile, const string &content)
{
   string tmpFile = targetFile + ".tmp";
   int handle = FileOpen(tmpFile, FILE_WRITE | FILE_TXT | FILE_ANSI);
   if(handle == INVALID_HANDLE)
      return;
   FileWriteString(handle, content);
   FileClose(handle);
   FileMove(tmpFile, 0, targetFile, FILE_REWRITE);
}

//+------------------------------------------------------------------+
//| Optional Local Web Bridge JSON Export (MQL5\Files\)              |
//+------------------------------------------------------------------+
void ExportWebBridgeSnapshot(const bool forceExport = false)
{
   if(!InpEnableWebBridge || MQLInfoInteger(MQL_TESTER))
      return;

   datetime now = TimeLocal();
   ulong nowMs = GetTickCount64();
   if(!forceExport && g_lastBridgeMs > 0 && (nowMs - g_lastBridgeMs) < 450)
      return;
   g_lastBridgeExport = now;
   g_lastBridgeMs = nowMs;

   int posTotal, posBuy, posSell;
   double bLots, sLots, floatPL;
   GetPositionStats(posTotal, posBuy, posSell, bLots, sLots, floatPL);

   string sigStr  = (g_overallSignal == SIGNAL_BUY) ? "BUY" : ((g_overallSignal == SIGNAL_SELL) ? "SELL" : "WAIT");
   string trdStr  = (g_overallTrend == TREND_BULLISH) ? "BULLISH" : ((g_overallTrend == TREND_BEARISH) ? "BEARISH" : "RANGING");
   string modeStr = (g_signalMode == SIGNAL_MODE_M1_SCALP) ? "M1_SCALP" : ((g_signalMode == SIGNAL_MODE_MTF_STRICT) ? "MTF_STRICT" : "ICT_SMC");

   // 1. Matrix JSON
   string matrixJson = "[";
   for(int i = 0; i < TF_COUNT; i++)
   {
      if(i > 0) matrixJson += ",";
      string tStr = (g_tfData[i].trend == TREND_BULLISH) ? "BULL" : ((g_tfData[i].trend == TREND_BEARISH) ? "BEAR" : "FLAT");
      string mStr = (g_tfData[i].macdState == TREND_BULLISH) ? "BULL" : ((g_tfData[i].macdState == TREND_BEARISH) ? "BEAR" : "FLAT");
      string sStr = (g_tfData[i].signal == SIGNAL_BUY) ? "BUY" : ((g_tfData[i].signal == SIGNAL_SELL) ? "SELL" : "WAIT");
      matrixJson += StringFormat(
         "{\"tf\":\"%s\",\"ready\":%s,\"trend\":\"%s\",\"rsi\":%s,\"macd\":\"%s\",\"signal\":\"%s\",\"atr\":%s}",
         g_tfData[i].label,
         (g_tfData[i].dataReady ? "true" : "false"),
         tStr,
         (g_tfData[i].dataReady ? DoubleToString(g_tfData[i].rsi1, 1) : "null"),
         mStr, sStr,
         (g_tfData[i].dataReady ? DoubleToString(g_tfData[i].atr1, 2) : "null")
      );
   }
   matrixJson += "]";

   // 2. Open Positions JSON
   string posJson = "[";
   int pCount = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      if(!g_pos.SelectByIndex(i)) continue;
      if(g_pos.Symbol() != g_symbol) continue;
      if(!InpCountAllSymbolPos && g_pos.Magic() != InpMagicNumber) continue;
      if(pCount > 0) posJson += ",";
      double pnl = g_pos.Profit() + g_pos.Swap() + g_pos.Commission();
      posJson += StringFormat(
         "{\"ticket\":%I64u,\"side\":\"%s\",\"lots\":%.2f,\"entry\":%.2f,\"sl\":%.2f,\"tp\":%.2f,\"livePL\":%.2f}",
         g_pos.Ticket(),
         (g_pos.PositionType() == POSITION_TYPE_BUY ? "BUY" : "SELL"),
         g_pos.Volume(), g_pos.PriceOpen(), g_pos.StopLoss(), g_pos.TakeProfit(), pnl
      );
      pCount++;
   }
   posJson += "]";

   // 3. Today's Closed Deals JSON (latest 20)
   string histJson = "[";
   datetime curNow = TimeCurrent();
   MqlDateTime dt;
   TimeToStruct(curNow, dt);
   dt.hour = 0; dt.min = 0; dt.sec = 0;
   if(HistorySelect(StructToTime(dt), curNow))
   {
      CDealInfo deal;
      int added = 0;
      for(int i = HistoryDealsTotal() - 1; i >= 0 && added < 20; i--)
      {
         if(!deal.SelectByIndex(i)) continue;
         if(deal.Symbol() != g_symbol) continue;
         if(!InpCountAllSymbolPos && deal.Magic() != InpMagicNumber) continue;
         ENUM_DEAL_ENTRY entry = deal.Entry();
         if(entry != DEAL_ENTRY_OUT && entry != DEAL_ENTRY_INOUT) continue;
         if(added > 0) histJson += ",";
         double pnl = deal.Profit() + deal.Swap() + deal.Commission();
         ENUM_DEAL_REASON rsn = (ENUM_DEAL_REASON)HistoryDealGetInteger(deal.Ticket(), DEAL_REASON);
         string rsnStr = (rsn == DEAL_REASON_SL) ? "SL Hit" : ((rsn == DEAL_REASON_TP) ? "TP Hit" : "Closed");
         histJson += StringFormat(
            "{\"time\":\"%s\",\"side\":\"%s\",\"lots\":%.2f,\"close\":%.2f,\"reason\":\"%s\",\"pnl\":%.2f}",
            TimeToString(deal.Time(), TIME_MINUTES | TIME_SECONDS),
            (deal.DealType() == DEAL_TYPE_SELL ? "BUY" : "SELL"),
            deal.Volume(), deal.Price(), rsnStr, pnl
         );
         added++;
      }
   }
   histJson += "]";

   // 3b. Current Calendar Month Closed Deals JSON (latest 80 + full monthly totals)
   string monthHistJson = "[";
   int mTrades = 0, mWins = 0, mLosses = 0;
   double mNet = 0.0;
   MqlDateTime mdt;
   TimeToStruct(curNow, mdt);
   mdt.day = 1; mdt.hour = 0; mdt.min = 0; mdt.sec = 0;
   if(HistorySelect(StructToTime(mdt), curNow))
   {
      CDealInfo mdeal;
      int mTotal = HistoryDealsTotal();
      int mAdded = 0;
      for(int i = mTotal - 1; i >= 0; i--)
      {
         if(!mdeal.SelectByIndex(i)) continue;
         string dsym = mdeal.Symbol();
         if(dsym != g_symbol && !(InpCountAllSymbolPos && StringFind(dsym, "XAU") >= 0)) continue;
         if(!InpCountAllSymbolPos && mdeal.Magic() != InpMagicNumber) continue;
         ENUM_DEAL_ENTRY mentry = mdeal.Entry();
         if(mentry != DEAL_ENTRY_OUT && mentry != DEAL_ENTRY_INOUT) continue;

         double mpnl = mdeal.Profit() + mdeal.Swap() + mdeal.Commission();
         mTrades++;
         mNet += mpnl;
         if(mpnl >= 0.0) mWins++;
         else            mLosses++;

         if(mAdded < 80)
         {
            if(mAdded > 0) monthHistJson += ",";
            ENUM_DEAL_REASON mrsn = (ENUM_DEAL_REASON)HistoryDealGetInteger(mdeal.Ticket(), DEAL_REASON);
            string mrsnStr = (mrsn == DEAL_REASON_SL) ? "SL Hit" : ((mrsn == DEAL_REASON_TP) ? "TP Hit" : "Closed");
            monthHistJson += StringFormat(
               "{\"time\":\"%s\",\"symbol\":\"%s\",\"side\":\"%s\",\"lots\":%.2f,\"close\":%.2f,\"reason\":\"%s\",\"pnl\":%.2f}",
               TimeToString(mdeal.Time(), TIME_DATE | TIME_MINUTES),
               EscapeJson(dsym),
               (mdeal.DealType() == DEAL_TYPE_SELL ? "BUY" : "SELL"),
               mdeal.Volume(), mdeal.Price(), mrsnStr, mpnl
            );
            mAdded++;
         }
      }
   }
   monthHistJson += "]";
   double mWinRate = (mTrades > 0) ? (((double)mWins / (double)mTrades) * 100.0) : 0.0;
   string monthSummaryJson = StringFormat(
      "{\"trades\":%d,\"wins\":%d,\"losses\":%d,\"winRate\":%.1f,\"netProfit\":%.2f}",
      mTrades, mWins, mLosses, mWinRate, mNet
   );

   // 4. ICT JSON
   string bullFvgJson = g_ict.hasBullFvg ? StringFormat("{\"side\":\"BULL\",\"top\":%.2f,\"bottom\":%.2f,\"ce\":%.2f}", g_ict.bullFvgTop, g_ict.bullFvgBot, (g_ict.bullFvgTop + g_ict.bullFvgBot) * 0.5) : "null";
   string bearFvgJson = g_ict.hasBearFvg ? StringFormat("{\"side\":\"BEAR\",\"top\":%.2f,\"bottom\":%.2f,\"ce\":%.2f}", g_ict.bearFvgTop, g_ict.bearFvgBot, (g_ict.bearFvgTop + g_ict.bearFvgBot) * 0.5) : "null";
   string bullObJson  = g_ict.hasBullOb  ? StringFormat("{\"side\":\"BULL\",\"top\":%.2f,\"bottom\":%.2f}", g_ict.bullObTop, g_ict.bullObBot) : "null";
   string bearObJson  = g_ict.hasBearOb  ? StringFormat("{\"side\":\"BEAR\",\"top\":%.2f,\"bottom\":%.2f}", g_ict.bearObTop, g_ict.bearObBot) : "null";

   string ictJson = StringFormat(
      "{\"killzone\":{\"name\":\"%s\",\"active\":%s},\"zone\":\"%s\",\"pctInRange\":%.1f,\"equilibrium\":%.2f,\"bsl\":%.2f,\"ssl\":%.2f,\"sweep\":\"%s\",\"mss\":\"%s\",\"bullFvg\":%s,\"bearFvg\":%s,\"bullOb\":%s,\"bearOb\":%s}",
      EscapeJson(g_ict.killzone), (g_ict.kzActive ? "true" : "false"),
      g_ict.zone, g_ict.pctInRange, g_ict.equilibrium, g_ict.bsl, g_ict.ssl,
      g_ict.sweep, g_ict.mss, bullFvgJson, bearFvgJson, bullObJson, bearObJson
   );

   // 4b. Multi-Pair Scanner JSON
   string scanJson = "[";
   for(int i = 0; i < g_scanCount; i++)
   {
      if(i > 0) scanJson += ",";
      string sSig = (g_scan[i].signal == SIGNAL_BUY) ? "BUY" : ((g_scan[i].signal == SIGNAL_SELL) ? "SELL" : "WAIT");
      scanJson += StringFormat(
         "{\"base\":\"%s\",\"symbol\":\"%s\",\"bid\":%.5f,\"spreadPts\":%.0f,\"rsi\":%.1f,\"signal\":\"%s\",\"conf\":%d}",
         EscapeJson(g_scan[i].baseName), EscapeJson(g_scan[i].resolvedSymbol),
         g_scan[i].bid, g_scan[i].spreadPts, g_scan[i].rsi, sSig, g_scan[i].confPct
      );
   }
   scanJson += "]";

   string optJson = StringFormat(
      "{\"trailingOn\":%s,\"riskPct\":%.2f,\"rr\":%.2f,\"atrMultSL\":%.2f,\"maxPos\":%d,\"minConf\":%d,\"reqHtf\":%s}",
      (g_trailingOn ? "true" : "false"), InpRiskPercent, InpRiskRewardRatio, InpATRMultiplierSL,
      InpMaxOpenPositions, InpMinTFConfluence, (InpRequireHTFAlign ? "true" : "false")
   );

   double klPdh = iHigh(g_symbol, PERIOD_D1, 1);
   double klPdl = iLow(g_symbol, PERIOD_D1, 1);
   double klOpen = iOpen(g_symbol, PERIOD_D1, 0);
   string keyJson = StringFormat("{\"pdh\":%.2f,\"pdl\":%.2f,\"dailyOpen\":%.2f}", klPdh, klPdl, klOpen);

   long utcNow = (long)TimeGMT();
   long srvNow = (long)TimeTradeServer();
   long brokerOffsetSec = (long)MathRound((double)(srvNow - utcNow) / 900.0) * 900;
   long ofTotal = g_ofBuyTicks + g_ofSellTicks;
   double ofBuyPct = (ofTotal > 0) ? ((double)g_ofBuyTicks / (double)ofTotal) * 100.0 : 50.0;
   string ofJson = StringFormat(
      "{\"buyTicks\":%I64d,\"sellTicks\":%I64d,\"delta\":%I64d,\"cvd\":%I64d,\"buyPct\":%.1f}",
      g_ofBuyTicks, g_ofSellTicks, (g_ofBuyTicks - g_ofSellTicks), g_ofCvd, ofBuyPct
   );

   string json = StringFormat(
      "{\"symbol\":\"%s\",\"broker\":\"%s\",\"currency\":\"%s\",\"login\":%I64d,\"utcEpoch\":%I64d,\"serverEpoch\":%I64d,\"brokerOffsetSec\":%I64d,\"session\":\"%s\",\"bid\":%.2f,\"ask\":%.2f,\"spreadUSD\":%.2f,\"spreadPts\":%.0f,\"specs\":{\"contractSize\":%.0f,\"minLot\":%.2f,\"maxLot\":%.2f,\"lotStep\":%.2f,\"tickSize\":%.4f,\"tickValue\":%.2f,\"digits\":%d},\"balance\":%.2f,\"equity\":%.2f,\"freeMargin\":%.2f,\"floatingPL\":%.2f,\"openPositions\":%d,\"dailyLossPct\":%.2f,\"maxDailyLossPct\":%.2f,\"dailyLocked\":%s,\"newsBlocked\":%s,\"newsStatus\":\"%s\",\"today\":{\"trades\":%d,\"wins\":%d,\"losses\":%d,\"winRate\":%.1f,\"netProfit\":%.2f},\"month\":%s,\"mode\":\"%s\",\"signal\":\"%s\",\"trend\":\"%s\",\"confidencePct\":%d,\"lastSignalTime\":\"%s\",\"atrSL\":%.2f,\"support\":%.2f,\"resistance\":%.2f,\"srTF\":\"%s\",\"atrTF\":\"%s\",\"preview\":{\"valid\":%s,\"rejectReason\":\"%s\",\"lots\":%.2f,\"riskAmount\":%.2f,\"actualRiskPct\":%.2f,\"slDistance\":%.2f,\"tpDistance\":%.2f,\"requiredMargin\":%.2f},\"statusMsg\":\"%s\",\"matrix\":%s,\"ict\":%s,\"positions\":%s,\"closedToday\":%s,\"closedMonth\":%s,\"scanner\":%s,\"options\":%s,\"keyLevels\":%s,\"orderFlow\":%s}",
      EscapeJson(g_symbol), EscapeJson(AccountInfoString(ACCOUNT_COMPANY)), EscapeJson(g_acc.Currency()), AccountInfoInteger(ACCOUNT_LOGIN),
      utcNow, srvNow, brokerOffsetSec,
      EscapeJson(GetCurrentTradingSession()),
      g_preview.bid, g_preview.ask, g_preview.spreadUSD, g_preview.spreadPts,
      g_specs.contractSize, g_specs.minLot, g_specs.maxLot, g_specs.lotStep, g_specs.tickSize, g_specs.tickValueLoss, g_specs.digits,
      g_acc.Balance(), g_acc.Equity(), g_acc.FreeMargin(), floatPL, posTotal,
      g_dailyLossPct, InpMaxDailyLossPct, (g_dailyLocked ? "true" : "false"), (g_newsBlocked ? "true" : "false"), EscapeJson(g_newsStatusText),
      g_todayStats.trades, g_todayStats.wins, g_todayStats.losses, g_todayStats.winRate, g_todayStats.netProfit,
      monthSummaryJson,
      modeStr, sigStr, trdStr, g_signalConfPct,
      (g_lastSignalTime > 0 ? TimeToString(g_lastSignalTime, TIME_DATE | TIME_MINUTES) : "None"),
      g_preview.atrValue, g_supportLevel, g_resistanceLevel,
      TimeframeToShortStr(InpSRTimeframe), TimeframeToShortStr(InpATRTimeframe),
      (g_preview.valid ? "true" : "false"), EscapeJson(g_preview.rejectReason),
      g_preview.lots, g_preview.riskAmount, g_preview.actualRiskPct, g_preview.slDistance, g_preview.tpDistance, g_preview.requiredMargin,
      EscapeJson(g_lastStatusMsg),
      matrixJson, ictJson, posJson, histJson, monthHistJson, scanJson, optJson, keyJson, ofJson
   );

   WriteJsonFileAtomic("lirunex_dashboard_state.json", json);

   // 5. Export MT5 Candlesticks across M1..H4 every ~950ms (normalized to UTC epoch for exact Web/PC sync)
   if(forceExport || g_lastCandlesMs == 0 || (nowMs - g_lastCandlesMs) >= 950)
   {
      g_lastCandlesExport = now;
      g_lastCandlesMs = nowMs;
      string cJson = StringFormat("{\"utcEpoch\":%I64d,\"brokerOffsetSec\":%I64d,", utcNow, brokerOffsetSec);
      for(int t = 0; t < TF_COUNT; t++)
      {
         if(t > 0) cJson += ",";
         cJson += "\"" + g_tfLabels[t] + "\":[";
         MqlRates r[];
         ArraySetAsSeries(r, false); // chronological order
         int copied = CopyRates(g_symbol, g_timeframes[t], 0, 260, r);
         for(int k = 0; k < copied; k++)
         {
            if(k > 0) cJson += ",";
            long barUtc = (long)r[k].time - brokerOffsetSec;
            cJson += StringFormat("[%I64d,%.2f,%.2f,%.2f,%.2f,%I64d]",
                                  barUtc, r[k].open, r[k].high, r[k].low, r[k].close, (long)r[k].tick_volume);
         }
         cJson += "]";
      }
      cJson += "}";
      WriteJsonFileAtomic("lirunex_mt5_candles.json", cJson);
   }
}

//+------------------------------------------------------------------+
//| Expert Initialization Function                                   |
//+------------------------------------------------------------------+
int OnInit()
{
   g_symbol = ResolveTargetSymbol();
   if(!RefreshContractSpecs())
   {
      Alert("Failed to load contract specifications for ", g_symbol);
      return INIT_FAILED;
   }

   double dpi = (double)TerminalInfoInteger(TERMINAL_SCREEN_DPI);
   if(dpi <= 0.0) dpi = 96.0;
   g_scale = MathMax(1.0, MathMin(2.0, dpi / 96.0));

   if(!InitIndicators())
      return INIT_FAILED;

   LoadTelegramConfig();
   g_signalMode     = InpSignalMode;
   g_ictOverlaysOn  = InpICTDrawOverlays;
   g_soundAlertsOn  = InpSoundAlert;
   g_scannerVisible = InpEnableScanner;
   g_trailingOn     = InpEnableTrailingStop;
   InitScanner();
   UpdateDailyProtection();
   RefreshNewsFilter(true);

   g_trade.SetExpertMagicNumber(InpMagicNumber);
   g_trade.SetDeviationInPoints(InpSlippagePoints);
   g_trade.SetTypeFillingBySymbol(g_symbol);

   BuildDashboardLayout();
   UpdateMarketAnalysis();
   UpdateScanner(true);
   UpdateTradePreview();
   ExportWebBridgeSnapshot(true);
   RefreshDashboard();

   EventSetMillisecondTimer(500);
   Print("Lirunex XAUUSD Trading Dashboard Pro V2 initialized on ", g_symbol, " (Manual Mode Only, 500ms Fast UI).");
   return INIT_SUCCEEDED;
}

//+------------------------------------------------------------------+
//| Expert Deinitialization Function                                 |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   EventKillTimer();
   ReleaseIndicators();
   ReleaseScanner();
   ObjectsDeleteAll(0, g_objPrefix);
   ChartRedraw(0);
}

//+------------------------------------------------------------------+
//| Expert Tick Function (ANALYSIS & UI ONLY - NEVER OPENS TRADES)   |
//+------------------------------------------------------------------+
void UpdateOrderFlowTick()
{
   datetime barT = iTime(g_symbol, PERIOD_M1, 0);
   if(barT != g_ofBarTime)
   {
      g_ofBarTime = barT;
      g_ofBuyTicks = 0;
      g_ofSellTicks = 0;
   }
   double bidNow = SymbolInfoDouble(g_symbol, SYMBOL_BID);
   if(bidNow <= 0.0) return;
   if(g_ofPrevBid > 0.0)
   {
      if(bidNow > g_ofPrevBid)      { g_ofBuyTicks++;  g_ofCvd++; }
      else if(bidNow < g_ofPrevBid) { g_ofSellTicks++; g_ofCvd--; }
   }
   g_ofPrevBid = bidNow;
}

void OnTick()
{
   // STRICT SAFETY GUARANTEE: OnTick NEVER executes orders automatically.
   UpdateOrderFlowTick();
   UpdateMarketAnalysis();
   UpdateTradePreview();
   UpdateTrailingStop();
   ExportWebBridgeSnapshot(false);
   RefreshDashboard();
}

//+------------------------------------------------------------------+
//| Timer Function (1-Second UI & Confirmation Expiry Refresh)       |
//+------------------------------------------------------------------+
void OnTimer()
{
   if(g_pendingAction != ACTION_NONE && TimeCurrent() >= g_pendingExpires)
   {
      g_pendingAction = ACTION_NONE;
      SetStatus("Confirmation timed out - order not sent", CLR_TEXT_MUTED, false);
   }

   UpdateMarketAnalysis();
   UpdateScanner(false);
   UpdateTradePreview();
   UpdateTrailingStop();
   CheckDailySummary();
   ExportWebBridgeSnapshot();
   RefreshDashboard();
}

//+------------------------------------------------------------------+
//| Chart Event Handler (Only Place Orders Can Be Triggered)         |
//+------------------------------------------------------------------+
void OnChartEvent(const int id, const long &lparam, const double &dparam, const string &sparam)
{
   if(id != CHARTEVENT_OBJECT_CLICK)
      return;

   if(StringFind(sparam, g_objPrefix) != 0)
      return;

   ObjectSetInteger(0, sparam, OBJPROP_STATE, false);
   string btn = StringSubstr(sparam, StringLen(g_objPrefix));

   if(btn == "BTN_MINIMIZE")
   {
      g_panelMinimized = !g_panelMinimized;
      RefreshDashboard();
   }
   else if(btn == "BTN_SCAN_TOG")
   {
      g_scannerVisible = !g_scannerVisible;
      BuildDashboardLayout();
      if(g_scannerVisible) UpdateScanner(true);
      SetStatus(g_scannerVisible ? "Market Scanner PRO ON" : "Market Scanner PRO OFF", CLR_BLUE_ACCENT, false);
      RefreshDashboard();
   }
   else if(StringFind(btn, "BTN_SCAN_GO_") == 0)
   {
      int idx = (int)StringToInteger(StringSubstr(btn, 12));
      if(idx >= 0 && idx < g_scanCount && g_scan[idx].available)
      {
         long cid = ChartOpen(g_scan[idx].resolvedSymbol, InpScannerTF);
         if(cid > 0)
         {
            ChartSetInteger(cid, CHART_BRING_TO_TOP, true);
            SetStatus("Opened chart: " + g_scan[idx].resolvedSymbol + " (" + TimeframeToShortStr(InpScannerTF) + ")", CLR_BLUE_ACCENT, false);
         }
         else
         {
            SetStatus("Failed to open chart: " + g_scan[idx].resolvedSymbol, CLR_RED, false);
         }
      }
      RefreshDashboard();
   }
   else if(btn == "BTN_ICT_TOG")
   {
      g_ictOverlaysOn = !g_ictOverlaysOn;
      UpdateICTAnalysis();
      SetStatus(g_ictOverlaysOn ? "ICT chart overlays ON" : "ICT chart overlays OFF", CLR_BLUE_ACCENT, false);
      RefreshDashboard();
   }
   else if(btn == "BTN_SND_TOG")
   {
      g_soundAlertsOn = !g_soundAlertsOn;
      SetStatus(g_soundAlertsOn ? "Local signal sound ON" : "Local signal sound OFF", CLR_BLUE_ACCENT, false);
      RefreshDashboard();
   }
   else if(btn == "BTN_SIG_MODE")
   {
      if(g_signalMode == SIGNAL_MODE_M1_SCALP)       g_signalMode = SIGNAL_MODE_MTF_STRICT;
      else if(g_signalMode == SIGNAL_MODE_MTF_STRICT) g_signalMode = SIGNAL_MODE_ICT_SMC;
      else                                            g_signalMode = SIGNAL_MODE_M1_SCALP;

      g_signalSeeded = false;
      UpdateMarketAnalysis();
      string mLabel = (g_signalMode == SIGNAL_MODE_M1_SCALP) ? "M1 SCALP" : ((g_signalMode == SIGNAL_MODE_MTF_STRICT) ? "MTF STRICT" : "ICT SMC");
      SetStatus("Signal mode switched to " + mLabel, CLR_BLUE_ACCENT, false);
      RefreshDashboard();
   }
   else if(btn == "BTN_SIG_TRADE")
   {
      if(g_overallSignal == SIGNAL_BUY)
         StageManualAction(ACTION_BUY);
      else if(g_overallSignal == SIGNAL_SELL)
         StageManualAction(ACTION_SELL);
      else
         SetStatus("Signal is WAIT - no confirmed setup to stage", CLR_AMBER, false);
      RefreshDashboard();
   }
   else if(btn == "BTN_BUY")
   {
      StageManualAction(ACTION_BUY);
      RefreshDashboard();
   }
   else if(btn == "BTN_SELL")
   {
      StageManualAction(ACTION_SELL);
      RefreshDashboard();
   }
   else if(btn == "BTN_CLOSE_ALL")
   {
      StageManualAction(ACTION_CLOSE_ALL);
      RefreshDashboard();
   }
   else if(btn == "BTN_CLOSE_BUY")
   {
      StageManualAction(ACTION_CLOSE_BUY);
      RefreshDashboard();
   }
   else if(btn == "BTN_CLOSE_SELL")
   {
      StageManualAction(ACTION_CLOSE_SELL);
      RefreshDashboard();
   }
   else if(btn == "BTN_MOVE_BE")
   {
      MovePositionsToBreakEven();
      RefreshDashboard();
   }
   else if(btn == "BTN_PARTIAL")
   {
      StageManualAction(ACTION_PARTIAL_CLOSE);
      RefreshDashboard();
   }
   else if(btn == "BTN_TRAIL_TOG")
   {
      g_trailingOn = !g_trailingOn;
      SetStatus(g_trailingOn ? "ATR Trailing Stop ON (Open Trades Only)" : "ATR Trailing Stop OFF", CLR_BLUE_ACCENT, false);
      RefreshDashboard();
   }
   else if(btn == "BTN_CONF_YES")
   {
      if(g_pendingAction != ACTION_NONE && TimeCurrent() <= g_pendingExpires)
         ExecutePendingAction(g_pendingAction);
      else
      {
         g_pendingAction = ACTION_NONE;
         SetStatus("Confirmation expired - please retry", CLR_AMBER, false);
      }
      UpdateTradePreview();
      RefreshDashboard();
   }
   else if(btn == "BTN_CONF_NO")
   {
      g_pendingAction = ACTION_NONE;
      SetStatus("Action cancelled by user", CLR_TEXT_MUTED, false);
      RefreshDashboard();
   }
}

//+------------------------------------------------------------------+
//| Trade Transaction Listener (Detect SL / TP Hits for Alerts)      |
//+------------------------------------------------------------------+
void OnTradeTransaction(const MqlTradeTransaction &trans,
                        const MqlTradeRequest &request,
                        const MqlTradeResult &result)
{
   if(trans.type != TRADE_TRANSACTION_DEAL_ADD)
      return;

   if(!InpEnableTelegram || !g_tgConfigured || !InpTG_SL_TP_Hit)
      return;

   if(trans.deal == 0 || !HistoryDealSelect(trans.deal))
      return;

   CDealInfo deal;
   deal.Ticket(trans.deal);
   if(deal.Symbol() != g_symbol)
      return;
   if(!InpCountAllSymbolPos && deal.Magic() != InpMagicNumber)
      return;

   ENUM_DEAL_ENTRY entry = deal.Entry();
   if(entry != DEAL_ENTRY_OUT && entry != DEAL_ENTRY_INOUT)
      return;

   ENUM_DEAL_REASON reason = (ENUM_DEAL_REASON)HistoryDealGetInteger(trans.deal, DEAL_REASON);
   if(reason != DEAL_REASON_SL && reason != DEAL_REASON_TP)
      return;

   double netPnl = deal.Profit() + deal.Swap() + deal.Commission();
   string hitType = (reason == DEAL_REASON_SL) ? "STOP LOSS HIT" : "TAKE PROFIT HIT";

   string msg = StringFormat(
      "LIRUNEX %s %s\nDeal: #%I64u\nVolume: %.2f\nClose Price: %s\nNet P/L: %s$%.2f\nNew Balance: $%.2f",
      g_symbol, hitType, trans.deal, deal.Volume(),
      DoubleToString(deal.Price(), g_specs.digits),
      (netPnl >= 0.0 ? "+" : ""), netPnl,
      g_acc.Balance()
   );
   SendTelegramMessage(msg);
}
//+------------------------------------------------------------------+
