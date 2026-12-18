#!/usr/bin/env python3
"""
Crystal-Clear HD Institutional XAUUSD Chart PNG Renderer
Pure Python + NumPy + zlib (zero external image dependencies).
Renders 1400x840 dark institutional chart with Candlesticks, EMA 20/50/200,
ICT FVG/OB zones, PDH/PDL/Asia H-L, Swing HH/HL/LH/LL, RSI/MACD,
and Pre-Market ICT Entry / SL / TP1 / TP2 levels.
"""

from __future__ import annotations

from datetime import datetime, timezone
import struct
import zlib
import numpy as np

# Crisp 5x7 bitmap font (each row is 5 bits, MSB on left)
FONT_5X7: dict[str, tuple[int, ...]] = {
    " ": (0, 0, 0, 0, 0, 0, 0),
    "!": (0x04, 0x04, 0x04, 0x04, 0x04, 0x00, 0x04),
    "$": (0x04, 0x0F, 0x14, 0x0E, 0x05, 0x1E, 0x04),
    "%": (0x18, 0x19, 0x02, 0x04, 0x08, 0x13, 0x03),
    "&": (0x0C, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0D),
    "(": (0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02),
    ")": (0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08),
    "*": (0x00, 0x04, 0x15, 0x0E, 0x15, 0x04, 0x00),
    "+": (0x00, 0x04, 0x04, 0x1F, 0x04, 0x04, 0x00),
    ",": (0x00, 0x00, 0x00, 0x00, 0x00, 0x04, 0x08),
    "-": (0x00, 0x00, 0x00, 0x1F, 0x00, 0x00, 0x00),
    ".": (0x00, 0x00, 0x00, 0x00, 0x00, 0x06, 0x06),
    "/": (0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10),
    ":": (0x00, 0x06, 0x06, 0x00, 0x06, 0x06, 0x00),
    "=": (0x00, 0x00, 0x1F, 0x00, 0x1F, 0x00, 0x00),
    "[": (0x0E, 0x08, 0x08, 0x08, 0x08, 0x08, 0x0E),
    "]": (0x0E, 0x02, 0x02, 0x02, 0x02, 0x02, 0x0E),
    "_": (0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x1F),
    "|": (0x04, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04),
    "0": (0x0E, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0E),
    "1": (0x04, 0x0C, 0x04, 0x04, 0x04, 0x04, 0x0E),
    "2": (0x0E, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1F),
    "3": (0x1F, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0E),
    "4": (0x02, 0x06, 0x0A, 0x12, 0x1F, 0x02, 0x02),
    "5": (0x1F, 0x10, 0x1E, 0x01, 0x01, 0x11, 0x0E),
    "6": (0x06, 0x08, 0x10, 0x1E, 0x11, 0x11, 0x0E),
    "7": (0x1F, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08),
    "8": (0x0E, 0x11, 0x11, 0x0E, 0x11, 0x11, 0x0E),
    "9": (0x0E, 0x11, 0x11, 0x0F, 0x01, 0x02, 0x0C),
    "A": (0x0E, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11),
    "B": (0x1E, 0x11, 0x11, 0x1E, 0x11, 0x11, 0x1E),
    "C": (0x0E, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0E),
    "D": (0x1C, 0x12, 0x11, 0x11, 0x11, 0x12, 0x1C),
    "E": (0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x1F),
    "F": (0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x10),
    "G": (0x0E, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0F),
    "H": (0x11, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11),
    "I": (0x0E, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0E),
    "J": (0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0C),
    "K": (0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11),
    "L": (0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1F),
    "M": (0x11, 0x1B, 0x15, 0x15, 0x11, 0x11, 0x11),
    "N": (0x11, 0x11, 0x19, 0x15, 0x13, 0x11, 0x11),
    "O": (0x0E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E),
    "P": (0x1E, 0x11, 0x11, 0x1E, 0x10, 0x10, 0x10),
    "Q": (0x0E, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0D),
    "R": (0x1E, 0x11, 0x11, 0x1E, 0x14, 0x12, 0x11),
    "S": (0x0F, 0x10, 0x10, 0x0E, 0x01, 0x01, 0x1E),
    "T": (0x1F, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04),
    "U": (0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E),
    "V": (0x11, 0x11, 0x11, 0x11, 0x11, 0x0A, 0x04),
    "W": (0x11, 0x11, 0x11, 0x15, 0x15, 0x1B, 0x11),
    "X": (0x11, 0x11, 0x0A, 0x04, 0x0A, 0x11, 0x11),
    "Y": (0x11, 0x11, 0x0A, 0x04, 0x04, 0x04, 0x04),
    "Z": (0x1F, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1F),
}


def _encode_png(rgb: np.ndarray) -> bytes:
    """Encode (H, W, 3) uint8 RGB numpy array into standard PNG bytes."""
    h, w, _ = rgb.shape
    raw_rows = b"".join(b"\x00" + rgb[y].tobytes() for y in range(h))
    compressed = zlib.compress(raw_rows, level=6)

    def _chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + _chunk(b"IHDR", ihdr) + _chunk(b"IDAT", compressed) + _chunk(b"IEND", b"")


def _fill_rect(img: np.ndarray, x0: int, y0: int, x1: int, y1: int, color: tuple[int, int, int], alpha: float = 1.0) -> None:
    h, w, _ = img.shape
    xa, xb = max(0, min(x0, x1)), min(w, max(x0, x1))
    ya, yb = max(0, min(y0, y1)), min(h, max(y0, y1))
    if xa >= xb or ya >= yb:
        return
    if alpha >= 0.999:
        img[ya:yb, xa:xb] = color
    else:
        col = np.array(color, dtype=np.float32)
        roi = img[ya:yb, xa:xb].astype(np.float32)
        img[ya:yb, xa:xb] = (roi * (1.0 - alpha) + col * alpha).astype(np.uint8)


def _draw_line(
    img: np.ndarray,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    color: tuple[int, int, int],
    thickness: int = 1,
    dashed: bool = False,
) -> None:
    dx = abs(x1 - x0)
    dy = abs(y1 - y0)
    steps = max(1, dx, dy)
    h, w, _ = img.shape
    r = max(0, thickness // 2)
    for i in range(steps + 1):
        if dashed and (i % 12) >= 7:
            continue
        x = int(round(x0 + (x1 - x0) * (i / steps)))
        y = int(round(y0 + (y1 - y0) * (i / steps)))
        xa, xb = max(0, x - r), min(w, x + r + 1)
        ya, yb = max(0, y - r), min(h, y + r + 1)
        if xa < xb and ya < yb:
            img[ya:yb, xa:xb] = color


def _draw_text(
    img: np.ndarray,
    x: int,
    y: int,
    text: str,
    color: tuple[int, int, int],
    scale: int = 2,
    bg: tuple[int, int, int] | None = None,
    pad: int = 3,
) -> None:
    up = str(text).upper()
    adv = 6 * scale
    if bg is not None and len(up) > 0:
        tw = len(up) * adv - scale
        th = 7 * scale
        _fill_rect(img, x - pad, y - pad, x + tw + pad, y + th + pad, bg, alpha=0.88)

    h, w, _ = img.shape
    cx = x
    for ch in up:
        rows = FONT_5X7.get(ch, FONT_5X7[" "])
        for ry, bits in enumerate(rows):
            for rx in range(5):
                if bits & (1 << (4 - rx)):
                    px0 = cx + rx * scale
                    py0 = y + ry * scale
                    px1 = min(w, px0 + scale)
                    py1 = min(h, py0 + scale)
                    if px0 >= 0 and py0 >= 0 and px0 < w and py0 < h:
                        img[py0:py1, px0:px1] = color
        cx += adv


def _draw_triangle(img: np.ndarray, cx: int, cy: int, up: bool, color: tuple[int, int, int]) -> None:
    size = 7
    for dy in range(size + 1):
        y = cy + dy if up else cy - dy
        half = dy if up else (size - dy)
        _fill_rect(img, cx - half, y, cx + half + 1, y + 1, color)


def render_chart_png(state_payload: dict) -> bytes:
    """Render crystal-clear 1400x840 HD chart PNG from build_state_payload output."""
    W, H = 1400, 840
    img = np.full((H, W, 3), (11, 15, 23), dtype=np.uint8)

    a = state_payload["analysis"]
    q = state_payload["quote"]
    tp = a.get("tradePlan", {})
    ict = a.get("ict", {})
    kl = a.get("keyLevels", {})
    of = a.get("orderFlow", {})
    f10 = a.get("forecast10m", {})
    rg = a.get("regime", {})
    candles_all = state_payload.get("candles", [])
    candles = candles_all[-90:] if len(candles_all) > 90 else candles_all
    start_offset = max(0, len(candles_all) - len(candles))

    # Top HUD Header Bar
    _fill_rect(img, 0, 0, W, 68, (16, 23, 36), 1.0)
    _fill_rect(img, 0, 68, W, 70, (40, 52, 74), 1.0)
    verdict = tp.get("verdict", a.get("overallSignal", "WAIT"))
    v_col = (34, 197, 94) if "BUY" in verdict else ((239, 68, 68) if "SELL" in verdict else (234, 179, 8))
    hdr_main = (
        f"LIRUNEX {state_payload['symbol']} [{state_payload['activeTF']}] | "
        f"{verdict} [{tp.get('grade', '')}] | {tp.get('consensusSummary', '')} | "
        f"PWR {a.get('institutionalScore', 0)}/100 | BID {q['bid']:.2f}"
    )
    _draw_text(img, 18, 12, hdr_main[:115], v_col, scale=2)

    hdr_sub = (
        f"{tp.get('setupStatus', 'PLAN')} ({tp.get('entryType', 'ICT')}) | "
        f"E:{tp.get('entryPrice', 0):.2f} SL:{tp.get('slPrice', 0):.2f} TP1:{tp.get('tp1Price', 0):.2f} TP2:{tp.get('tp2Price', 0):.2f} TP3:{tp.get('tp3Price', 0):.2f}"
    )
    _draw_text(img, 18, 42, hdr_sub[:115], (226, 232, 240), scale=2)

    if not candles:
        _draw_text(img, 420, 400, "NO CANDLE DATA AVAILABLE", (239, 68, 68), scale=3)
        return _encode_png(img)

    # Chart Plot Areas
    padL, padR = 24, 140
    padT, oscTop, oscBot = 82, 665, 812
    plotH = oscTop - padT - 16
    plotW = W - padL - padR

    # Collect visible price range including key ICT/Plan levels close to price
    highs = [float(c["high"]) for c in candles]
    lows = [float(c["low"]) for c in candles]
    c_min, c_max = min(lows), max(highs)
    c_span = max(2.0, c_max - c_min)
    extras = [
        tp.get("entryPrice"),
        tp.get("entryLow"),
        tp.get("entryHigh"),
        tp.get("slPrice"),
        tp.get("tp1Price"),
        tp.get("tp2Price"),
        ict.get("equilibrium"),
        ict.get("bsl"),
        ict.get("ssl"),
        kl.get("asiaHigh"),
        kl.get("asiaLow"),
        f10.get("target10m"),
        f10.get("low10m"),
        f10.get("high10m"),
    ]
    for p in extras:
        if p and (c_min - c_span * 1.4) <= float(p) <= (c_max + c_span * 1.4):
            lows.append(float(p))
            highs.append(float(p))

    minP = min(lows)
    maxP = max(highs)
    padP = max(1.2, (maxP - minP) * 0.08)
    minP -= padP
    maxP += padP

    def y_of(price: float) -> int:
        return int(round(padT + ((maxP - price) / max(0.01, maxP - minP)) * plotH))

    # Background frame & gridlines
    _fill_rect(img, padL, padT, W - padR, padT + plotH, (14, 20, 31), 1.0)
    for g in range(7):
        pr = minP + (maxP - minP) * (g / 6.0)
        yg = y_of(pr)
        _draw_line(img, padL, yg, W - padR, yg, (28, 38, 56), 1, dashed=False)
        _draw_text(img, W - padR + 8, yg - 7, f"{pr:.2f}", (148, 163, 184), scale=2)

    projW = 96
    stepX = (plotW - projW) / len(candles)
    bodyW = max(3, int(stepX * 0.62))

    # TapeDelta-style Liquidity Heatmap Bands + DOM Depth Wall Histogram
    hm = a.get("liquidityHeatmap", {})
    for lv in hm.get("levels", []):
        yl1, yl2 = y_of(float(lv["priceHigh"])), y_of(float(lv["priceLow"]))
        if yl2 < padT or yl1 > padT + plotH:
            continue
        inten = float(lv.get("intensity") or 0.0)
        if inten >= 0.72:
            hcol = (245, 158, 11) if lv.get("side") == "ASK_WALL" else ((34, 211, 238) if lv.get("side") == "BID_WALL" else (236, 72, 153))
            alpha_hm = 0.16
        elif inten >= 0.45:
            hcol = (168, 85, 247)
            alpha_hm = 0.10
        else:
            hcol = (59, 130, 246)
            alpha_hm = 0.06
        _fill_rect(img, padL, max(padT, yl1), W - padR, min(padT + plotH, max(yl1 + 3, yl2)), hcol, alpha=alpha_hm)
        bar_w = max(8, int(inten * 76))
        _fill_rect(img, W - padR - bar_w, max(padT, yl1 + 1), W - padR, min(padT + plotH, max(yl1 + 4, yl2 - 1)), hcol, alpha=0.42)

    # Shaded ICT Pre-Market Entry Zone + OTE 61.8-78.6% Zone + Right-Side R:R Risk/Reward Projection Box
    if tp.get("entryLow") and tp.get("entryHigh") and tp["entryHigh"] > tp["entryLow"]:
        ye1, ye2 = y_of(float(tp["entryHigh"])), y_of(float(tp["entryLow"]))
        _fill_rect(img, padL, ye1, W - padR, max(ye1 + 3, ye2), (234, 179, 8), alpha=0.14)

    ote_l = ict.get("oteBuyLow") if tp.get("direction") == "BUY" else ict.get("oteSellLow")
    ote_h = ict.get("oteBuyHigh") if tp.get("direction") == "BUY" else ict.get("oteSellHigh")
    if ote_l and ote_h and float(ote_h) > float(ote_l):
        yo1, yo2 = y_of(float(ote_h)), y_of(float(ote_l))
        if yo2 > padT and yo1 < padT + plotH:
            _fill_rect(img, padL, yo1, W - padR, max(yo1 + 3, yo2), (56, 189, 248), alpha=0.07)
            _draw_text(img, padL + 160, max(padT + 4, yo1 + 3), "OTE 61.8-78.6", (56, 189, 248), scale=1)

    if tp.get("entryPrice") and tp.get("slPrice") and tp.get("tp2Price"):
        ep, slp, tp2p = float(tp["entryPrice"]), float(tp["slPrice"]), float(tp["tp2Price"])
        rx0, rx1 = W - padR - 230, W - padR
        _fill_rect(img, rx0, min(y_of(ep), y_of(slp)), rx1, max(y_of(ep), y_of(slp)), (239, 68, 68), alpha=0.11)
        _fill_rect(img, rx0, min(y_of(ep), y_of(tp2p)), rx1, max(y_of(ep), y_of(tp2p)), (34, 197, 94), alpha=0.10)

    # Active FVG & OB boxes
    for fvg in ict.get("activeFvgs", []):
        l_idx = int(fvg.get("startIdx", 0)) - start_offset
        if l_idx >= len(candles):
            continue
        x1 = padL + int(max(0, l_idx) * stepX)
        y1, y2 = y_of(float(fvg["top"])), y_of(float(fvg["bottom"]))
        col = (34, 197, 94) if fvg["side"] == "BULL" else (239, 68, 68)
        _fill_rect(img, x1, y1, W - padR, max(y1 + 3, y2), col, alpha=0.16)
        _draw_text(img, max(padL + 6, x1 + 6), y1 + 4, f"{fvg['side']} FVG", col, scale=1, bg=(12, 17, 27), pad=2)

    for ob in (ict.get("bullOb"), ict.get("bearOb")):
        if not ob:
            continue
        l_idx = int(ob.get("startIdx", 0)) - start_offset
        if l_idx >= len(candles):
            continue
        x1 = padL + int(max(0, l_idx) * stepX)
        y1, y2 = y_of(float(ob["top"])), y_of(float(ob["bottom"]))
        col = (56, 189, 248) if ob["side"] == "BULL" else (245, 158, 11)
        _fill_rect(img, x1, y1, W - padR, max(y1 + 3, y2), col, alpha=0.14)
        _draw_text(img, max(padL + 6, x1 + 6), y2 - 10, f"{ob['side']} OB", col, scale=1, bg=(12, 17, 27), pad=2)

    # Helper for clear horizontal levels + right pill avoiding overlaps
    used_pill_ys: list[int] = []
    used_left_ys: list[int] = []

    def draw_level(
        price: float | None,
        color: tuple[int, int, int],
        label: str,
        thick: int = 2,
        dashed: bool = True,
        right_pill: bool = False,
        label_x_off: int = 8,
    ) -> None:
        if not price or float(price) <= 0:
            return
        fp = float(price)
        if fp < minP or fp > maxP:
            return
        yl = y_of(fp)
        _draw_line(img, padL, yl, W - padR, yl, color, thick, dashed=dashed)
        ly = max(padT + 4, yl - 18)
        if label_x_off == 8:
            for oy in sorted(used_left_ys):
                if abs(ly - oy) < 22:
                    ly = oy + 22
            used_left_ys.append(ly)
        _draw_text(img, padL + label_x_off, ly, f"{label} {fp:.2f}", color, scale=2, bg=(11, 15, 23), pad=3)
        if right_pill:
            py = yl - 8
            for oy in sorted(used_pill_ys):
                if abs(py - oy) < 22:
                    py = oy + 22
            used_pill_ys.append(py)
            _draw_text(img, W - padR + 8, py, f"{fp:.2f}", (11, 15, 23), scale=2, bg=color, pad=3)

    # Liquidity Levels + Session VWAP + Equal Highs/Lows + Volume Profile POC/VAH/VAL
    draw_level(of.get("poc"), (236, 72, 153), "POC", thick=1, dashed=False)
    draw_level(of.get("vah"), (45, 212, 191), "VAH", thick=1, dashed=True)
    draw_level(of.get("val"), (45, 212, 191), "VAL", thick=1, dashed=True)
    draw_level(kl.get("pdh"), (249, 115, 22), "PDH", thick=1, dashed=True)
    draw_level(kl.get("pdl"), (6, 182, 212), "PDL", thick=1, dashed=True)
    draw_level(kl.get("vwap"), (192, 132, 252), "VWAP", thick=1, dashed=True)
    draw_level(ict.get("eqh"), (251, 146, 60), "EQH", thick=1, dashed=True)
    draw_level(ict.get("eql"), (52, 211, 153), "EQL", thick=1, dashed=True)
    draw_level(kl.get("asiaHigh"), (168, 85, 247), "ASIA H", thick=1, dashed=True)
    draw_level(kl.get("asiaLow"), (168, 85, 247), "ASIA L", thick=1, dashed=True)
    draw_level(ict.get("equilibrium"), (234, 179, 8), "EQ 50%", thick=1, dashed=True)
    draw_level(ict.get("bsl"), (248, 113, 113), "BSL", thick=1, dashed=True)
    draw_level(ict.get("ssl"), (74, 222, 128), "SSL", thick=1, dashed=True)

    # Candlesticks
    for i, c in enumerate(candles):
        cx = padL + int(i * stepX + stepX * 0.5)
        bull = float(c["close"]) >= float(c["open"])
        col = (34, 197, 94) if bull else (239, 68, 68)
        _draw_line(img, cx, y_of(float(c["high"])), cx, y_of(float(c["low"])), col, thickness=2)
        yo, yc = y_of(float(c["open"])), y_of(float(c["close"]))
        _fill_rect(img, cx - bodyW // 2, min(yo, yc), cx + bodyW // 2 + 1, max(yo, yc, min(yo, yc) + 2), col, 1.0)
        if c.get("signalMarker") == "BUY":
            _draw_triangle(img, cx, y_of(float(c["low"])) + 6, True, (34, 197, 94))
        elif c.get("signalMarker") == "SELL":
            _draw_triangle(img, cx, y_of(float(c["high"])) - 6, False, (239, 68, 68))

    # EMAs 20 / 50 / 200
    for key, ecol in (("ema20", (56, 189, 248)), ("ema50", (245, 158, 11)), ("ema200", (234, 179, 8))):
        pts = [
            (padL + int(i * stepX + stepX * 0.5), y_of(float(c[key])))
            for i, c in enumerate(candles)
            if c.get(key) is not None and minP <= float(c[key]) <= maxP
        ]
        for j in range(1, len(pts)):
            _draw_line(img, pts[j - 1][0], pts[j - 1][1], pts[j][0], pts[j][1], ecol, thickness=2)

    # Swing Structure Tags (HH / HL / LH / LL)
    for sp in ict.get("swingPoints", []):
        l_idx = int(sp.get("startIdx", 0)) - start_offset
        if l_idx < 0 or l_idx >= len(candles):
            continue
        sx = padL + int(l_idx * stepX + stepX * 0.5)
        sy = y_of(float(sp["price"])) + (-20 if sp["side"] == "H" else 8)
        scol = (74, 222, 128) if sp["type"] in ("HH", "HL") else (248, 113, 113)
        _draw_text(img, sx - 10, sy, sp["type"], scol, scale=2)

    # Prominent Pre-Market ICT Plan Levels + Live Bid (drawn top-to-bottom so right pills stay ordered)
    live_bid = float(q["bid"])
    plan_items = []
    if tp.get("tp3Price"):
        plan_items.append((float(tp["tp3Price"]), (52, 211, 153), f"TP3 1:{tp.get('rr3', 3.2)}", 1, True, 680, False))
    if tp.get("tp2Price"):
        plan_items.append((float(tp["tp2Price"]), (16, 185, 129), f"TP2 1:{tp.get('rr2', 2.2)}", 2, True, 680, False))
    if tp.get("tp1Price"):
        plan_items.append((float(tp["tp1Price"]), (34, 197, 94), f"TP1 1:{tp.get('rr1', 1.5)}", 2, True, 680, False))
    if minP <= live_bid <= maxP:
        plan_items.append((live_bid, (56, 189, 248), "", 2, True, 0, True))
    if tp.get("entryPrice"):
        plan_items.append((float(tp["entryPrice"]), (234, 179, 8), f"ENTRY ({tp.get('entryType', 'ICT')})", 2, False, 680, False))
    if tp.get("slPrice"):
        plan_items.append((float(tp["slPrice"]), (239, 68, 68), f"SL ({tp.get('slReason', 'ICT')})", 2, True, 680, False))

    for p_val, col, lbl, th, dsh, xoff, is_bid in sorted(plan_items, key=lambda x: x[0], reverse=True):
        if is_bid:
            ylb = y_of(p_val)
            _draw_line(img, padL, ylb, W - padR, ylb, col, 2, dashed=True)
            bpy = ylb - 8
            for oy in sorted(used_pill_ys):
                if abs(bpy - oy) < 22:
                    bpy = oy + 22
            used_pill_ys.append(bpy)
            _draw_text(img, W - padR + 8, bpy, f"{p_val:.2f}", (255, 255, 255), scale=2, bg=(2, 132, 199), pad=4)
        else:
            draw_level(p_val, col, lbl, thick=th, dashed=dsh, right_pill=True, label_x_off=xoff)

    # +10M Forward Projection Cone & Target Marker on right margin of last candle
    if f10 and f10.get("target10m"):
        t10 = float(f10["target10m"])
        lo10 = float(f10.get("low10m", t10))
        hi10 = float(f10.get("high10m", t10))
        f_dir = f10.get("direction", "SIDEWAY")
        f_col = (34, 197, 94) if f_dir == "UP" else ((239, 68, 68) if f_dir == "DOWN" else (250, 204, 21))
        f_prob = f10.get("upProbPct", 50.0) if f_dir == "UP" else (f10.get("downProbPct", 50.0) if f_dir == "DOWN" else max(f10.get("upProbPct", 50.0), f10.get("downProbPct", 50.0)))
        last_cx = padL + int((len(candles) - 0.5) * stepX)
        proj_cx = W - padR - 14
        y_cur = y_of(float(q["bid"]))
        y_tgt = max(padT + 8, min(oscTop - 12, y_of(t10)))
        y_hi10 = max(padT + 6, min(oscTop - 10, y_of(hi10)))
        y_lo10 = max(padT + 6, min(oscTop - 10, y_of(lo10)))
        _fill_rect(img, last_cx + 4, min(y_hi10, y_lo10), proj_cx, max(y_hi10, y_lo10), f_col, 0.14)
        _draw_line(img, last_cx, y_cur, proj_cx, y_tgt, f_col, 3, dashed=True)
        _fill_rect(img, proj_cx - 4, y_tgt - 4, proj_cx + 4, y_tgt + 4, f_col, 1.0)
        tag_txt = f"+10M {t10:.2f} {f_dir} {f_prob:.0f}%"
        tag_x = max(padL + 8, min(last_cx + 4, W - padR - (len(tag_txt) * 6 + 10)))
        tag_y = max(padT + 10, min(oscTop - 28, y_tgt - 18))
        _draw_text(
            img,
            tag_x,
            tag_y,
            tag_txt,
            f_col,
            scale=1,
            bg=(11, 15, 23),
            pad=3,
        )

    # Bottom Oscillator Pane (RSI 14 + MACD Histogram)
    _fill_rect(img, padL, oscTop, W - padR, oscBot, (15, 22, 34), 1.0)
    _draw_line(img, padL, oscTop, W - padR, oscTop, (40, 52, 74), 1)
    oscH = oscBot - oscTop
    midY = oscTop + oscH // 2
    max_hist = max([abs(float(c["macdHist"])) for c in candles if c.get("macdHist") is not None] + [0.1])
    for i, c in enumerate(candles):
        mh = c.get("macdHist")
        if mh is None:
            continue
        cx = padL + int(i * stepX + stepX * 0.5)
        bh = int((float(mh) / max_hist) * (oscH * 0.42))
        col = (34, 197, 94) if float(mh) >= 0 else (239, 68, 68)
        _fill_rect(img, cx - bodyW // 2, min(midY, midY - bh), cx + bodyW // 2 + 1, max(midY, midY - bh), col, 0.72)

    rsi_pts = [
        (padL + int(i * stepX + stepX * 0.5), int(oscBot - (float(c["rsi"]) / 100.0) * oscH))
        for i, c in enumerate(candles)
        if c.get("rsi") is not None
    ]
    for j in range(1, len(rsi_pts)):
        _draw_line(img, rsi_pts[j - 1][0], rsi_pts[j - 1][1], rsi_pts[j][0], rsi_pts[j][1], (168, 85, 247), 2)

    last_rsi = next((c["rsi"] for c in reversed(candles) if c.get("rsi") is not None), 50.0)
    disp_s = f" | {ict.get('displacement')}" if ict.get("displacement", "NONE") != "NONE" else ""
    div_s = f" | {ict.get('divergence')}" if ict.get("divergence", "NONE") != "NONE" else ""
    of_s = f"OF BUY {of.get('buyPct', 50)}% CVD:{of.get('cvdTrend', 'FLAT')} POC:{of.get('poc', 0):.2f}"
    f10_prob = f10.get('upProbPct', 50) if f10.get('direction') == 'UP' else (f10.get('downProbPct', 50) if f10.get('direction') == 'DOWN' else 50)
    f10_s = f"10M:{f10.get('direction', '--')} {f10_prob:.0f}% TGT:{f10.get('target10m', 0):.2f}" if f10 else ""
    _draw_text(
        img,
        padL + 10,
        oscTop + 8,
        f"RSI:{last_rsi:.1f} | ADX {rg.get('adx', '--')} | {of_s} | {f10_s}{disp_s}{div_s}"[:104],
        (203, 213, 225),
        scale=2,
    )

    # Timestamp Footer
    ts_utc = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    _draw_text(img, W - 360, oscBot + 8, ts_utc, (100, 116, 139), scale=2)
    return _encode_png(img)
