#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Market Cockpit Data Engine v3.1
- Adds S&P 500 (^GSPC) with multi-timeframe history (1D / 1W / 1M / 1Y)
- 6 market indicators with automatic fallbacks & date-aware intraday override for USD/JPY
- US/JP RSS news with deduplication
- Free local CPU Hugging Face inference + JP financial keyword hybrid correction
- Integrated Market Condition (Indicators + AI News Bias) & ISO timestamp for freshness monitoring
"""

import json
import math
import os
import re
from datetime import datetime, timezone, timedelta
from pathlib import Path

import feedparser
import requests
import yfinance as yf

# =========================================================
# CONFIG
# =========================================================
JST = timezone(timedelta(hours=9))
ROOT_DIR = Path(__file__).resolve().parent.parent
OUTPUT_PATH = ROOT_DIR / "docs" / "data" / "market.json"

HTTP_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/128.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/plain, */*",
}

HF_MODEL_US = os.getenv("HF_MODEL_US", "ProsusAI/finbert")
HF_MODEL_JP = os.getenv(
    "HF_MODEL_JP",
    "lxyuan/distilbert-base-multilingual-cased-sentiments-student",
)

US_RSS_URLS = [
    "https://feeds.finance.yahoo.com/rss/2.0/headline?s=%5EGSPC&region=US&lang=en-US",
    "https://feeds.content.dowjones.io/public/rss/mw_topstories",
]
JP_RSS_URLS = [
    "https://news.yahoo.co.jp/rss/topics/business.xml",
    "https://www.nhk.or.jp/rss/news/cat5.xml",
]
MAX_NEWS_PER_REGION = 5

JP_BULL_WORDS = (
    "最高値", "上場来高値", "年初来高値", "大幅高", "急伸", "続伸", "反発",
    "上方修正", "増益", "黒字転換", "好決算", "過去最高益", "増配", "自社株買い",
    "買い優勢", "堅調", "上振れ", "利下げ期待",
)
JP_BEAR_WORDS = (
    "暴落", "急落", "大幅安", "続落", "反落", "年初来安値", "全面安",
    "下方修正", "減益", "赤字", "減配", "売り優勢", "軟調", "下振れ",
    "破綻", "デフォルト", "景気後退", "リセッション", "ショック", "インフレ再燃",
)


# =========================================================
# UTILITIES
# =========================================================
def load_previous_data(path: Path) -> dict:
    if not path.exists():
        return {}
    try:
        with path.open("r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def get_prev_card(prev_data: dict, card_id: str) -> dict | None:
    for card in prev_data.get("cards", []):
        if card.get("id") == card_id:
            cloned = dict(card)
            cloned["status"] = "stale"
            return cloned
    return None


def _to_utc_date(ts):
    try:
        if getattr(ts, "tzinfo", None) is not None:
            return ts.tz_convert("UTC").date()
        return ts.date()
    except Exception:
        return None


def _to_native_date(ts):
    try:
        return ts.date()
    except Exception:
        return None


def fetch_yf_series(symbol: str, period: str = "1mo", interval: str = "1d") -> tuple[list, list[float]]:
    ticker = yf.Ticker(symbol)
    hist = ticker.history(period=period, interval=interval, auto_adjust=False)
    if hist is None or hist.empty or "Close" not in hist.columns:
        raise ValueError(f"Empty history for {symbol} ({period}/{interval})")

    dates = []
    closes = []
    for idx, val in hist["Close"].items():
        if val is None:
            continue
        fval = float(val)
        if not math.isnan(fval):
            dates.append(_to_native_date(idx))
            closes.append(fval)

    if len(closes) < 2:
        raise ValueError(f"Insufficient data points for {symbol} ({period}/{interval})")
    return dates, closes


def fetch_yf_closes(symbol: str, period: str = "1mo") -> list[float]:
    _, closes = fetch_yf_series(symbol, period=period, interval="1d")
    return closes


def calc_rsi(closes: list[float], period: int = 14) -> float:
    if len(closes) < period + 1:
        raise ValueError("Not enough data for RSI")
    deltas = [closes[i] - closes[i - 1] for i in range(1, len(closes))]
    recent = deltas[-period:]
    gains = [d for d in recent if d > 0]
    losses = [-d for d in recent if d < 0]
    avg_gain = sum(gains) / period
    avg_loss = sum(losses) / period
    if avg_loss == 0:
        return 100.0
    rs = avg_gain / avg_loss
    return round(100.0 - (100.0 / (1.0 + rs)), 2)


def clamp(val: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, val))


def fg_label_from_score(score: int) -> str:
    if score <= 25:
        return "EXTREME FEAR"
    if score <= 45:
        return "FEAR"
    if score <= 55:
        return "NEUTRAL"
    if score <= 75:
        return "GREED"
    return "EXTREME GREED"


def calc_change_pair(latest: float, base: float, round_digits: int = 2) -> tuple[float, float]:
    chg = round(latest - base, round_digits)
    pct = round(((latest - base) / base) * 100.0, 2) if base else 0.0
    return chg, pct


# =========================================================
# 0. MULTI-TIMEFRAME CARD (S&P 500: 1D / 1W / 1M / 1Y)
# =========================================================
def build_sp500_card(prev_data: dict) -> dict:
    symbol = "^GSPC"
    round_digits = 2
    try:
        daily_dates, daily_closes = fetch_yf_series(symbol, period="1y", interval="1d")
        daily_rounded = [round(c, round_digits) for c in daily_closes]

        # 1D: 直近営業日の15分足
        hist_1d = daily_rounded[-2:]
        base_1d = daily_rounded[-2]
        try:
            d15, c15 = fetch_yf_series(symbol, period="5d", interval="15m")
            latest_d = d15[-1]
            same_day = [round(c, round_digits) for d, c in zip(d15, c15) if d == latest_d]
            if len(same_day) >= 2:
                hist_1d = same_day
            else:
                hist_1d = [round(c, round_digits) for c in c15[-26:]]

            # 前営業日終値を基準に前日比を算出
            prev_daily = [c for d, c in zip(daily_dates, daily_rounded) if d and latest_d and d < latest_d]
            if prev_daily:
                base_1d = prev_daily[-1]
            else:
                base_1d = hist_1d[0]
        except Exception as e1d:
            print(f"  [WARN] {'sp500':20s} 1D(15m)取得失敗 -> 日足フォールバック ({e1d})")

        latest = hist_1d[-1] if hist_1d else daily_rounded[-1]

        # 1W: 直近5営業日の1時間足
        hist_1w = daily_rounded[-6:]
        try:
            d1h, c1h = fetch_yf_series(symbol, period="1mo", interval="1h")
            uniq_dates = []
            for d in d1h:
                if d and (not uniq_dates or uniq_dates[-1] != d):
                    uniq_dates.append(d)
            last_5 = set(uniq_dates[-5:])
            week_pts = [round(c, round_digits) for d, c in zip(d1h, c1h) if d in last_5]
            if len(week_pts) >= 2:
                hist_1w = week_pts
        except Exception as e1w:
            print(f"  [WARN] {'sp500':20s} 1W(1h)取得失敗 -> 日足フォールバック ({e1w})")

        # 1M: 直近22営業日の日足
        hist_1m = list(daily_rounded[-22:])
        if hist_1m:
            hist_1m[-1] = latest

        # 1Y: 直近約1年（最大252営業日）の日足
        hist_1y = list(daily_rounded[-252:])
        if hist_1y:
            hist_1y[-1] = latest

        c_1d, p_1d = calc_change_pair(hist_1d[-1], base_1d, round_digits)
        c_1w, p_1w = calc_change_pair(hist_1w[-1], hist_1w[0], round_digits)
        c_1m, p_1m = calc_change_pair(hist_1m[-1], hist_1m[0], round_digits)
        c_1y, p_1y = calc_change_pair(hist_1y[-1], hist_1y[0], round_digits)

        alert = "danger" if p_1d <= -2.5 else ("warn" if p_1d <= -1.2 else "normal")
        print(f"  [OK]   {'sp500':20s} (^GSPC): {latest} (1D:{p_1d:+.2f}% / 1W:{p_1w:+.2f}% / 1M:{p_1m:+.2f}% / 1Y:{p_1y:+.2f}%)")

        return {
            "id": "sp500",
            "label": "S&P 500 (^GSPC)",
            "value": latest,
            "unit": "",
            "change": c_1d,
            "change_pct": p_1d,
            "change_unit": "",
            "alert": alert,
            "status": "ok",
            "note": "米国株式市場ベンチマーク // タップで 1日・1週間・1ヶ月・1年 を切替",
            "wide": True,
            "default_tf": "1D",
            "history": hist_1m[-14:],
            "timeframes": {
                "1D": {"label": "1日", "history": hist_1d, "change": c_1d, "change_pct": p_1d},
                "1W": {"label": "1週間", "history": hist_1w, "change": c_1w, "change_pct": p_1w},
                "1M": {"label": "1ヶ月", "history": hist_1m, "change": c_1m, "change_pct": p_1m},
                "1Y": {"label": "1年", "history": hist_1y, "change": c_1y, "change_pct": p_1y},
            },
        }
    except Exception as e:
        print(f"  [FAIL] {'sp500':20s} ({symbol}): {e}")
        fallback = get_prev_card(prev_data, "sp500")
        if fallback:
            print("         -> 前回値を保持 (status=stale)")
            return fallback
        return {
            "id": "sp500",
            "label": "S&P 500 (^GSPC)",
            "value": 0,
            "unit": "",
            "change": 0,
            "change_unit": "",
            "alert": "normal",
            "status": "stale",
            "note": "取得失敗: 米国株式市場ベンチマーク",
            "wide": True,
            "history": [],
        }


# =========================================================
# 1. STABLE 4 INDICATORS (yfinance)
# =========================================================
def build_yf_card(
    card_id: str,
    label: str,
    symbol: str,
    unit: str,
    change_unit: str,
    note: str,
    prev_data: dict,
    alert_fn=None,
    round_digits: int = 2,
    tnx_guard: bool = False,
    use_intraday_latest: bool = False,
) -> dict:
    try:
        ticker = yf.Ticker(symbol)
        hist = ticker.history(period="1mo", auto_adjust=False)
        if hist is None or hist.empty or "Close" not in hist.columns:
            raise ValueError(f"Empty history for {symbol}")

        dates = []
        closes = []
        for idx, val in hist["Close"].items():
            if val is None:
                continue
            fval = float(val)
            if not math.isnan(fval):
                dates.append(_to_utc_date(idx))
                closes.append(fval)

        if len(closes) < 2:
            raise ValueError(f"Insufficient data points for {symbol}")

        if tnx_guard and closes[-1] > 20:
            closes = [c / 10.0 for c in closes]

        history = [round(c, round_digits) for c in closes[-14:]]
        last_daily_date = dates[-1] if dates else None

        if use_intraday_latest:
            try:
                intra = yf.Ticker(symbol).history(period="5d", interval="1h", auto_adjust=False)
                if intra is not None and not intra.empty and "Close" in intra.columns:
                    intra_valid = [
                        (_to_utc_date(idx), float(v))
                        for idx, v in intra["Close"].items()
                        if v is not None and not math.isnan(float(v))
                    ]
                    if intra_valid:
                        intra_date, intra_val = intra_valid[-1]
                        rounded_intra = round(intra_val, round_digits)
                        if last_daily_date and intra_date and intra_date > last_daily_date:
                            history = (history + [rounded_intra])[-14:]
                        else:
                            history[-1] = rounded_intra
            except Exception as intra_err:
                print(f"  [WARN] {card_id:20s} 1時間足取得失敗（日足終値を使用）: {intra_err}")

        latest = history[-1]
        prev = history[-2]
        change = round(latest - prev, round_digits)
        alert = alert_fn(latest) if alert_fn else "normal"
        print(f"  [OK]   {card_id:20s} ({symbol}): {latest}{unit} ({change:+.2f})")
        return {
            "id": card_id,
            "label": label,
            "value": latest,
            "unit": unit,
            "change": change,
            "change_unit": change_unit,
            "alert": alert,
            "status": "ok",
            "note": note,
            "history": history,
        }
    except Exception as e:
        print(f"  [FAIL] {card_id:20s} ({symbol}): {e}")
        fallback = get_prev_card(prev_data, card_id)
        if fallback:
            print("         -> 前回値を保持 (status=stale)")
            return fallback
        return {
            "id": card_id,
            "label": label,
            "value": 0,
            "unit": unit,
            "change": 0,
            "change_unit": change_unit,
            "alert": "normal",
            "status": "stale",
            "note": f"取得失敗: {note}",
            "history": [],
        }


# =========================================================
# 2. FEAR & GREED (CNN -> Synthetic yfinance Fallback)
# =========================================================
def fetch_fear_greed_card(prev_data: dict) -> dict:
    cnn_url = "https://production.dataviz.cnn.io/index/fearandgreed/graphdata"
    try:
        resp = requests.get(cnn_url, headers=HTTP_HEADERS, timeout=12)
        resp.raise_for_status()
        payload = resp.json()
        fg = payload.get("fear_and_greed", {})
        score = round(float(fg["score"]))
        prev_close = round(float(fg.get("previous_close", score)))
        change = score - prev_close

        hist_raw = payload.get("fear_and_greed_historical", {}).get("data", [])
        history = [round(float(item["y"])) for item in hist_raw[-14:] if "y" in item]
        if not history:
            history = [prev_close, score]

        alert = "danger" if score <= 25 else ("warn" if score <= 40 or score >= 80 else "normal")
        print(f"  [OK]   {'fear_greed':20s} (CNN): {score}/100 ({change:+d})")
        return {
            "id": "fear_greed",
            "label": "FEAR & GREED (CNN)",
            "value": score,
            "unit": "/100",
            "change": change,
            "change_unit": "",
            "alert": alert,
            "status": "ok",
            "note": "25以下:極度恐怖 / 75以上:強欲",
            "history": history,
        }
    except Exception as e:
        print(f"  [WARN] {'fear_greed':20s} CNN取得失敗 -> 自前合成スコアへ切替 ({e})")

    try:
        sp = fetch_yf_closes("^GSPC", period="9mo")
        vix = fetch_yf_closes("^VIX", period="1mo")
        hyg = fetch_yf_closes("HYG", period="3mo")
        ief = fetch_yf_closes("IEF", period="3mo")

        ma125 = sum(sp[-125:]) / min(len(sp), 125)
        ma_dev_pct = ((sp[-1] - ma125) / ma125) * 100.0
        s_momentum = clamp(50.0 + ma_dev_pct * 5.0)
        s_rsi = clamp(calc_rsi(sp, 14))
        s_vix = clamp(100.0 - ((vix[-1] - 12.0) / 23.0) * 100.0)

        ratio_now = hyg[-1] / ief[-1]
        ratio_prev = hyg[-20] / ief[-20] if len(hyg) >= 20 and len(ief) >= 20 else hyg[0] / ief[0]
        s_credit = clamp(50.0 + ((ratio_now - ratio_prev) / ratio_prev) * 500.0)

        score = round((s_momentum + s_rsi + s_vix + s_credit) / 4.0)
        prev_card = get_prev_card(prev_data, "fear_greed")
        prev_val = prev_card["value"] if prev_card and isinstance(prev_card.get("value"), (int, float)) else score
        change = round(score - prev_val)
        history = (prev_card.get("history", [])[-13:] if prev_card else []) + [score]
        alert = "danger" if score <= 25 else ("warn" if score <= 40 or score >= 80 else "normal")
        print(f"  [OK]   {'fear_greed':20s} (自前合成): {score}/100")
        return {
            "id": "fear_greed",
            "label": "FEAR & GREED (自前)",
            "value": score,
            "unit": "/100",
            "change": change,
            "change_unit": "",
            "alert": alert,
            "status": "ok",
            "note": "S&P500乖離/RSI/VIX/社債比率から合成",
            "history": history,
        }
    except Exception as e:
        print(f"  [FAIL] {'fear_greed':20s} 自前合成も失敗: {e}")
        return get_prev_card(prev_data, "fear_greed") or {
            "id": "fear_greed",
            "label": "FEAR & GREED",
            "value": 50,
            "unit": "/100",
            "change": 0,
            "change_unit": "",
            "alert": "normal",
            "status": "stale",
            "note": "データ取得エラー",
            "history": [],
        }


# =========================================================
# 3. PUT/CALL RATIO -> VIX/VIX3M -> S&P500 RSI(14) FALLBACK
# =========================================================
def fetch_extra_sentiment_card(prev_data: dict) -> dict:
    cboe_url = "https://cdn.cboe.com/resources/options/volume_and_call_put_ratios/totalpc.csv"
    try:
        resp = requests.get(cboe_url, headers=HTTP_HEADERS, timeout=10)
        resp.raise_for_status()
        lines = [ln.strip() for ln in resp.text.splitlines() if ln.strip()]
        ratios = []
        for ln in lines:
            parts = ln.split(",")
            if len(parts) >= 5:
                try:
                    ratios.append(round(float(parts[-1]), 2))
                except ValueError:
                    continue
        if len(ratios) >= 2:
            history = ratios[-14:]
            latest = history[-1]
            change = round(latest - history[-2], 2)
            alert = "danger" if latest >= 1.15 else ("warn" if latest >= 1.0 else "normal")
            print(f"  [OK]   {'slot_sentiment_extra':20s} (CBOE Put/Call): {latest} ({change:+.2f})")
            return {
                "id": "slot_sentiment_extra",
                "label": "PUT/CALL RATIO",
                "value": latest,
                "unit": "",
                "change": change,
                "change_unit": "",
                "alert": alert,
                "status": "ok",
                "note": "1.0超えで弱気ヘッジ増",
                "history": history,
            }
        raise ValueError("Parsed CSV contained no valid ratios")
    except Exception as e:
        print(f"  [WARN] {'slot_sentiment_extra':20s} Put/Call取得失敗 -> VIX/VIX3M比率へ切替 ({e})")

    try:
        vix = fetch_yf_closes("^VIX", period="1mo")
        vix3m = fetch_yf_closes("^VIX3M", period="1mo")
        n = min(len(vix), len(vix3m), 14)
        history = [round(vix[-n + i] / vix3m[-n + i], 2) for i in range(n)]
        latest = history[-1]
        change = round(latest - history[-2], 2)
        alert = "danger" if latest >= 1.05 else ("warn" if latest >= 0.95 else "normal")
        print(f"  [OK]   {'slot_sentiment_extra':20s} (代替: VIX/VIX3M): {latest}x ({change:+.2f})")
        return {
            "id": "slot_sentiment_extra",
            "label": "VIX / VIX3M 比率",
            "value": latest,
            "unit": "x",
            "change": change,
            "change_unit": "",
            "alert": alert,
            "status": "ok",
            "note": "1.0超で目先パニック(逆ザヤ)警戒",
            "history": history,
        }
    except Exception as e:
        print(f"  [WARN] {'slot_sentiment_extra':20s} VIX/VIX3M失敗 -> S&P500 RSI(14)へ切替 ({e})")

    try:
        sp = fetch_yf_closes("^GSPC", period="3mo")
        rsi_hist = [calc_rsi(sp[: idx + 1], 14) for idx in range(len(sp) - 14, len(sp))]
        latest = rsi_hist[-1]
        change = round(latest - rsi_hist[-2], 2)
        alert = "danger" if latest <= 30 else ("warn" if latest <= 38 or latest >= 72 else "normal")
        print(f"  [OK]   {'slot_sentiment_extra':20s} (代替: S&P500 RSI14): {latest} ({change:+.2f})")
        return {
            "id": "slot_sentiment_extra",
            "label": "S&P500 RSI (14)",
            "value": latest,
            "unit": "",
            "change": change,
            "change_unit": "",
            "alert": alert,
            "status": "ok",
            "note": "30未満:売られすぎ / 70超:過熱",
            "history": rsi_hist,
        }
    except Exception as e:
        print(f"  [FAIL] {'slot_sentiment_extra':20s} 全代替ルート失敗: {e}")
        return get_prev_card(prev_data, "slot_sentiment_extra") or {
            "id": "slot_sentiment_extra",
            "label": "SENTIMENT EXTRA",
            "value": 0,
            "unit": "",
            "change": 0,
            "change_unit": "",
            "alert": "normal",
            "status": "stale",
            "note": "取得エラー",
            "history": [],
        }


# =========================================================
# 4. RSS NEWS (DEDUP) + HYBRID LOCAL AI SENTIMENT
# =========================================================
def normalize_title(title: str) -> str:
    return re.sub(r"\s+", "", title).lower()[:40]


def fetch_rss_items(urls: list[str], region: str, limit: int) -> list[dict]:
    for url in urls:
        try:
            resp = requests.get(url, headers=HTTP_HEADERS, timeout=12)
            resp.raise_for_status()
            feed = feedparser.parse(resp.content)
            items = []
            seen = set()
            for entry in feed.entries:
                if len(items) >= limit:
                    break
                title = (entry.get("title") or "").strip()
                link = (entry.get("link") or "").strip()
                if not title or not link:
                    continue
                key = normalize_title(title)
                if key in seen:
                    continue
                seen.add(key)

                pub_str = ""
                if entry.get("published_parsed"):
                    dt = datetime(*entry.published_parsed[:6], tzinfo=timezone.utc).astimezone(JST)
                    pub_str = dt.strftime("%m/%d %H:%M")
                items.append(
                    {
                        "region": region,
                        "title": title,
                        "url": link,
                        "sentiment": "neutral",
                        "score": 0.0,
                        "published": pub_str,
                    }
                )
            if items:
                print(f"  [OK]   RSS ({region}): {len(items)}件取得 ({url})")
                return items
        except Exception as e:
            print(f"  [WARN] RSS ({region}) 取得失敗 ({url}): {e}")
    print(f"  [FAIL] RSS ({region}): すべての候補URLが失敗しました")
    return []


def map_hf_label(raw_label: str) -> str:
    low = raw_label.lower()
    if any(k in low for k in ("pos", "bull", "label_2")):
        return "bullish"
    if any(k in low for k in ("neg", "bear", "label_0")):
        return "bearish"
    return "neutral"


def apply_jp_finance_hybrid(title: str, sent: str, score: float) -> tuple[str, float]:
    bull_hits = sum(1 for w in JP_BULL_WORDS if w in title)
    bear_hits = sum(1 for w in JP_BEAR_WORDS if w in title)
    if bull_hits > bear_hits:
        if sent != "bullish":
            return "bullish", round(max(0.72, min(0.88, 0.70 + bull_hits * 0.08)), 2)
        return "bullish", round(min(0.99, score + 0.08), 2)
    if bear_hits > bull_hits:
        if sent != "bearish":
            return "bearish", round(max(0.72, min(0.88, 0.70 + bear_hits * 0.08)), 2)
        return "bearish", round(min(0.99, score + 0.08), 2)
    return sent, score


def run_local_sentiment(items: list[dict], model_id: str, region_tag: str) -> None:
    if not items:
        return
    try:
        from transformers import pipeline
    except ImportError as e:
        print(f"  [SKIP] transformers 未導入のため {region_tag} のAI判定をスキップ: {e}")
        return

    print(f"  [LOAD] {region_tag}モデル読込中 ({model_id})...")
    try:
        clf = pipeline("text-classification", model=model_id, device="cpu")
        titles = [item["title"][:300] for item in items]
        outputs = clf(titles, truncation=True, max_length=512)

        for item, out in zip(items, outputs):
            if isinstance(out, list) and out:
                out = max(out, key=lambda x: float(x.get("score", 0.0)))
            sent = map_hf_label(str(out.get("label", "")))
            score = round(float(out.get("score", 0.0)), 2)
            if region_tag == "JP":
                sent, score = apply_jp_finance_hybrid(item["title"], sent, score)
            item["sentiment"] = sent
            item["score"] = score
            print(f"  [AI]   [{region_tag}] {sent:7s} ({score:.2f}) | {item['title'][:45]}")
    except Exception as e:
        print(f"  [WARN] {region_tag} ローカル推論エラー ({model_id}): {e}")


# =========================================================
# 5. INTEGRATED MARKET CONDITION (INDICATORS + AI NEWS)
# =========================================================
def build_market_condition(cards: list[dict], summary: dict) -> dict:
    card_map = {c["id"]: c for c in cards}
    fg_score = int(round(card_map.get("fear_greed", {}).get("value", 50)))
    vix_val = float(card_map.get("vix", {}).get("value", 15.0))

    total_bull = summary["us"]["bullish"] + summary["jp"]["bullish"]
    total_bear = summary["us"]["bearish"] + summary["jp"]["bearish"]
    total_cnt = max(
        1,
        total_bull + total_bear + summary["us"]["neutral"] + summary["jp"]["neutral"],
    )
    news_net = round((total_bull - total_bear) / total_cnt, 2)

    if news_net >= 0.2:
        news_bias = "bullish"
        news_jp = "ニュース強気優勢"
        news_en = "NEWS:BULLISH"
    elif news_net <= -0.2:
        news_bias = "bearish"
        news_jp = "ニュース弱気優勢"
        news_en = "NEWS:BEARISH"
    else:
        news_bias = "neutral"
        news_jp = "ニュース中立圏"
        news_en = "NEWS:NEUTRAL"

    if fg_score <= 25 or vix_val >= 30:
        level = "danger"
        rpg_msg = f"きけん！ VIX {vix_val}・きょうふ指数 {fg_score}（{news_jp}）だ！ パニック売りに まきこまれるな！"
        mat_msg = f"[CRITICAL_ALERT] VIX={vix_val} / F&G={fg_score} / {news_en}. EXTREME VOLATILITY."
    elif fg_score <= 42 or vix_val >= 20 or (news_bias == "bearish" and fg_score <= 52):
        level = "warn"
        rpg_msg = f"ちゅうい！ VIX {vix_val}・きょうふ指数 {fg_score}（{news_jp}）。警戒感が ひろがっているぞ！"
        mat_msg = f"[SYS_WARN] VIX={vix_val} / F&G={fg_score} / {news_en}. DEFENSIVE STANCE ADVISED."
    else:
        level = "normal"
        rpg_msg = f"VIX {vix_val} で 安定している（{news_jp}）！ 落ち着いて 相場を 観察しよう。"
        mat_msg = f"[SYS_OK] VIX={vix_val} / F&G={fg_score} / {news_en}. CONDITIONS NOMINAL."

    return {
        "score": fg_score,
        "label": fg_label_from_score(fg_score),
        "level": level,
        "news_bias": news_bias,
        "news_net": news_net,
        "rpg_message": rpg_msg,
        "matrix_message": mat_msg,
    }


# =========================================================
# MAIN
# =========================================================
def main() -> None:
    now_dt = datetime.now(JST)
    now_str = now_dt.strftime("%Y-%m-%d %H:%M JST")
    now_iso = now_dt.isoformat(timespec="seconds")
    print(f"=== MARKET COCKPIT DATA FETCH v3.1 ({now_str}) ===")
    prev_data = load_previous_data(OUTPUT_PATH)

    print("\n[1/3] マーケット指標を取得中...")
    cards = [
        build_sp500_card(prev_data),
        build_yf_card(
            "vix", "VIX (恐怖指数)", "^VIX", "", "", "20超で警戒 / 30超で危険",
            prev_data,
            alert_fn=lambda v: "danger" if v >= 30 else ("warn" if v >= 20 else "normal"),
        ),
        build_yf_card(
            "us10y", "US 10Y 利回り", "^TNX", "%", "%", "米長期金利の指標",
            prev_data,
            alert_fn=lambda v: "warn" if v >= 4.5 else "normal",
            tnx_guard=True,
        ),
        build_yf_card(
            "usdjpy", "USD / JPY", "USDJPY=X", "円", "", "円安=輸出株追い風",
            prev_data,
            use_intraday_latest=True,
        ),
        build_yf_card(
            "nikkei", "日経平均 (N225)", "^N225", "", "", "東京市場ベンチマーク",
            prev_data,
            round_digits=0,
        ),
        fetch_fear_greed_card(prev_data),
        fetch_extra_sentiment_card(prev_data),
    ]

    print("\n[2/3] 日米RSSニュースを取得中...")
    us_news = fetch_rss_items(US_RSS_URLS, "US", MAX_NEWS_PER_REGION)
    jp_news = fetch_rss_items(JP_RSS_URLS, "JP", MAX_NEWS_PER_REGION)

    print("\n[3/3] Hugging Face ローカルモデル + 金融ハイブリッド補正を実行中...")
    run_local_sentiment(us_news, HF_MODEL_US, "US")
    run_local_sentiment(jp_news, HF_MODEL_JP, "JP")
    all_news = us_news + jp_news

    summary = {
        "us": {"bullish": 0, "neutral": 0, "bearish": 0},
        "jp": {"bullish": 0, "neutral": 0, "bearish": 0},
    }
    for item in all_news:
        key = "us" if item["region"] == "US" else "jp"
        summary[key][item["sentiment"]] += 1

    result = {
        "updated_at": now_str,
        "updated_at_iso": now_iso,
        "market_condition": build_market_condition(cards, summary),
        "cards": cards,
        "news_summary": summary,
        "news": all_news,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_PATH.open("w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)

    print(f"\n=== 完了: {OUTPUT_PATH} を更新しました ===")


if __name__ == "__main__":
    main()
