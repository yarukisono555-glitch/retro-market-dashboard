(() => {
  "use strict";

  const VALID_THEMES = ["8bit", "matrix", "wafu", "steampunk", "chillout"];
  const TF_ORDER = ["1D", "1W", "1M", "1Y"];
  const TF_LABELS = { "1D": "1日", "1W": "1週間", "1M": "1ヶ月", "1Y": "1年" };
  const THEME_COLORS = {
    "8bit": "#050508",
    "matrix": "#020804",
    "wafu": "#12100e",
    "steampunk": "#17110c",
    "chillout": "#0f172a"
  };

  // =========================================================
  // 1. FALLBACK DATA
  // =========================================================
  const FALLBACK_DATA = {
    updated_at: "2026-12-23 07:17 JST",
    updated_at_iso: new Date().toISOString(),
    market_condition: {
      score: 38,
      label: "FEAR",
      level: "warn",
      news_bias: "bearish",
      news_net: -0.3,
      rpg_message: "ちゅうい！ VIX 21.45・きょうふ指数 38（ニュース弱気優勢）。警戒感が ひろがっているぞ！",
      matrix_message: "[SYS_WARN] VIX=21.45 / F&G=38 / NEWS:BEARISH. DEFENSIVE STANCE ADVISED."
    },
    cards: [
      {
        id: "sp500",
        label: "S&P 500 (^GSPC)",
        value: 5985.40,
        unit: "",
        change: 28.60,
        change_pct: 0.48,
        change_unit: "",
        alert: "normal",
        status: "ok",
        note: "米国株式市場ベンチマーク // タップで 1日・1週間・1ヶ月・1年 を切替",
        wide: true,
        default_tf: "1D",
        history: [5860, 5880, 5875, 5900, 5915, 5905, 5920, 5940, 5935, 5955, 5960, 5950, 5956.8, 5985.4],
        timeframes: {
          "1D": { label: "1日", history: [5958, 5962, 5960, 5968, 5972, 5970, 5976, 5981, 5978, 5985.4], change: 28.60, change_pct: 0.48 },
          "1W": { label: "1週間", history: [5910, 5925, 5918, 5942, 5950, 5946, 5965, 5972, 5985.4], change: 75.40, change_pct: 1.28 },
          "1M": { label: "1ヶ月", history: [5810, 5835, 5820, 5860, 5885, 5870, 5910, 5930, 5950, 5985.4], change: 175.40, change_pct: 3.02 },
          "1Y": { label: "1年", history: [4980, 5120, 5240, 5190, 5360, 5480, 5550, 5620, 5740, 5830, 5920, 5985.4], change: 1005.40, change_pct: 20.19 }
        }
      },
      { id: "vix", label: "VIX (恐怖指数)", value: 21.45, unit: "", change: 1.82, change_unit: "", alert: "warn", status: "ok", note: "20超で警戒 / 30超で危険", history: [15.8, 16.2, 16.0, 16.9, 17.4, 17.1, 18.0, 18.6, 18.2, 19.1, 19.5, 19.8, 19.63, 21.45] },
      { id: "us10y", label: "US 10Y 利回り", value: 4.32, unit: "%", change: 0.04, change_unit: "%", alert: "normal", status: "ok", note: "米長期金利の指標", history: [4.12, 4.15, 4.18, 4.16, 4.20, 4.22, 4.21, 4.25, 4.24, 4.27, 4.29, 4.26, 4.28, 4.32] },
      { id: "usdjpy", label: "USD / JPY", value: 159.54, unit: "円", change: 0.12, change_unit: "", alert: "normal", status: "ok", note: "円安=輸出株追い風", history: [157.8, 158.1, 158.0, 158.5, 158.9, 158.6, 158.4, 158.9, 159.1, 159.0, 159.2, 159.3, 159.42, 159.54] },
      { id: "nikkei", label: "日経平均 (N225)", value: 57499, unit: "", change: 487, change_unit: "", alert: "normal", status: "ok", note: "東京市場ベンチマーク", history: [56100, 56250, 56080, 56300, 56520, 56450, 56690, 56820, 56700, 56910, 57080, 56990, 57012, 57499] },
      { id: "fear_greed", label: "FEAR & GREED", value: 38, unit: "/100", change: -6, change_unit: "", alert: "warn", status: "ok", note: "25以下:極度恐怖 / 75以上:強欲", history: [58, 56, 55, 52, 50, 51, 48, 46, 47, 45, 43, 44, 44, 38] },
      { id: "slot_sentiment_extra", label: "PUT/CALL RATIO", value: 1.05, unit: "", change: -0.12, change_unit: "", alert: "warn", status: "ok", note: "1.0超えで弱気ヘッジ増", history: [0.82, 0.84, 0.81, 0.86, 0.88, 0.85, 0.90, 0.92, 0.91, 0.94, 0.96, 1.18, 1.17, 1.05] }
    ],
    news_summary: {
      us: { bullish: 2, neutral: 1, bearish: 2 },
      jp: { bullish: 1, neutral: 1, bearish: 3 }
    },
    news: [
      { region: "US", title: "Fed officials signal caution on rate cuts as inflation remains sticky", url: "https://finance.yahoo.com/", sentiment: "bearish", score: 0.91, published: "12/23 06:15" },
      { region: "JP", title: "日経平均は反発、輸出関連や半導体主力株に買い戻しの動き", url: "https://finance.yahoo.co.jp/", sentiment: "bullish", score: 0.87, published: "12/23 06:00" }
    ]
  };

  // =========================================================
  // 2. APP STATE
  // =========================================================
  const savedTheme = localStorage.getItem("mc_theme");
  const state = {
    theme: VALID_THEMES.includes(savedTheme) ? savedTheme : "8bit",
    fx: localStorage.getItem("mc_fx") !== "off",
    crt: localStorage.getItem("mc_crt") !== "off",
    regionFilter: "ALL",
    sentFilter: "ALL",
    cardTimeframes: {},
    data: null,
    originalCondition: null,
    typingTimer: null
  };

  const els = {
    body: document.body,
    metaThemeColor: document.getElementById("meta-theme-color"),
    updatedAt: document.getElementById("updated-at"),
    freshnessBadge: document.getElementById("freshness-badge"),
    sourceBadge: document.getElementById("data-source-badge"),
    selectTheme: document.getElementById("select-theme"),
    btnRefresh: document.getElementById("btn-refresh"),
    btnFx: document.getElementById("btn-fx"),
    btnCrt: document.getElementById("btn-crt"),
    condBadge: document.getElementById("condition-badge"),
    newsBiasBadge: document.getElementById("news-bias-badge"),
    condScore: document.getElementById("condition-score"),
    condLabel: document.getElementById("condition-label"),
    gaugeTrack: document.getElementById("gauge-track"),
    gaugeFill: document.getElementById("gauge-fill"),
    asciiBar: document.getElementById("ascii-bar"),
    msgPrefix: document.getElementById("msg-prefix"),
    condMessage: document.getElementById("condition-message"),
    msgCursor: document.getElementById("msg-cursor"),
    cardsGrid: document.getElementById("cards-grid"),
    usSummaryText: document.getElementById("us-summary-text"),
    jpSummaryText: document.getElementById("jp-summary-text"),
    usStackedBar: document.getElementById("us-stacked-bar"),
    jpStackedBar: document.getElementById("jp-stacked-bar"),
    newsCount: document.getElementById("news-count"),
    newsList: document.getElementById("news-list"),
    canvas: document.getElementById("bg-canvas")
  };

  // =========================================================
  // 3. MULTI-THEME BACKGROUND CANVAS ENGINE
  // =========================================================
  const bgEngine = (() => {
    const ctx = els.canvas.getContext("2d");
    const matrixChars = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉ0123456789$¥%▲▼";
    let w = 0, h = 0, rafId = null, lastTime = 0, activeMode = null;
    let drops = [], petals = [], steams = [], gears = [], orbs = [];

    function initParticles(mode) {
      w = els.canvas.width = window.innerWidth;
      h = els.canvas.height = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      if (mode === "matrix") {
        const cols = Math.floor(w / 14);
        drops = Array.from({ length: cols }, () => Math.floor(Math.random() * -30));
      } else if (mode === "wafu") {
        petals = Array.from({ length: 34 }, () => ({
          x: Math.random() * w, y: Math.random() * h,
          vx: -0.35 - Math.random() * 0.45, vy: 0.45 + Math.random() * 0.65,
          size: 3 + Math.random() * 5, angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.04, isGold: Math.random() > 0.45
        }));
      } else if (mode === "steampunk") {
        steams = Array.from({ length: 24 }, () => ({
          x: Math.random() * w, y: Math.random() * h, r: 22 + Math.random() * 48,
          vy: -0.35 - Math.random() * 0.45, vx: (Math.random() - 0.5) * 0.3,
          alpha: 0.04 + Math.random() * 0.07
        }));
        gears = [
          { x: w * 0.12, y: h * 0.22, r: 78, teeth: 14, angle: 0, speed: 0.004 },
          { x: w * 0.88, y: h * 0.78, r: 96, teeth: 18, angle: 0.4, speed: -0.003 },
          { x: w * 0.78, y: h * 0.16, r: 54, teeth: 10, angle: 1.1, speed: 0.006 }
        ];
      } else if (mode === "chillout") {
        const colors = [
          "rgba(125, 211, 252, 0.22)",
          "rgba(196, 181, 253, 0.20)",
          "rgba(249, 168, 212, 0.16)",
          "rgba(110, 231, 183, 0.16)"
        ];
        orbs = Array.from({ length: 14 }, (_, i) => ({
          x: Math.random() * w, y: Math.random() * h, r: 55 + Math.random() * 110,
          vx: (Math.random() - 0.5) * 0.28, vy: (Math.random() - 0.5) * 0.28,
          color: colors[i % colors.length]
        }));
      }
    }

    function drawGear(g) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      ctx.strokeStyle = "rgba(198, 146, 63, 0.22)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < g.teeth; i++) {
        const a1 = (i / g.teeth) * Math.PI * 2;
        const a2 = ((i + 0.35) / g.teeth) * Math.PI * 2;
        const a3 = ((i + 0.5) / g.teeth) * Math.PI * 2;
        const a4 = ((i + 0.85) / g.teeth) * Math.PI * 2;
        const rIn = g.r - 8, rOut = g.r + 6;
        if (i === 0) ctx.moveTo(Math.cos(a1) * rIn, Math.sin(a1) * rIn);
        else ctx.lineTo(Math.cos(a1) * rIn, Math.sin(a1) * rIn);
        ctx.lineTo(Math.cos(a2) * rOut, Math.sin(a2) * rOut);
        ctx.lineTo(Math.cos(a3) * rOut, Math.sin(a3) * rOut);
        ctx.lineTo(Math.cos(a4) * rIn, Math.sin(a4) * rIn);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, g.r * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    function tick(timestamp) {
      rafId = requestAnimationFrame(tick);
      if (timestamp - lastTime < 45) return;
      lastTime = timestamp;

      if (activeMode === "matrix") {
        ctx.fillStyle = "rgba(2, 8, 4, 0.09)";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#00ff41";
        ctx.font = "14px monospace";
        for (let i = 0; i < drops.length; i++) {
          const ch = matrixChars[Math.floor(Math.random() * matrixChars.length)];
          ctx.fillText(ch, i * 14, drops[i] * 14);
          if (drops[i] * 14 > h && Math.random() > 0.975) drops[i] = 0;
          drops[i]++;
        }
      } else if (activeMode === "wafu") {
        ctx.clearRect(0, 0, w, h);
        petals.forEach((p) => {
          p.x += p.vx + Math.sin(p.angle) * 0.25;
          p.y += p.vy;
          p.angle += p.spin;
          if (p.y > h + 15) { p.y = -12; p.x = Math.random() * w; }
          if (p.x < -15) p.x = w + 12;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          if (p.isGold) {
            ctx.fillStyle = "rgba(224, 185, 107, 0.55)";
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.75);
          } else {
            ctx.fillStyle = "rgba(225, 120, 125, 0.45)";
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });
      } else if (activeMode === "steampunk") {
        ctx.clearRect(0, 0, w, h);
        gears.forEach((g) => { g.angle += g.speed; drawGear(g); });
        steams.forEach((s) => {
          s.x += s.vx; s.y += s.vy;
          if (s.y < -s.r * 2) { s.y = h + s.r; s.x = Math.random() * w; }
          const grad = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.r);
          grad.addColorStop(0, `rgba(240, 210, 165, ${s.alpha})`);
          grad.addColorStop(1, "rgba(240, 210, 165, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (activeMode === "chillout") {
        ctx.clearRect(0, 0, w, h);
        orbs.forEach((o) => {
          o.x += o.vx; o.y += o.vy;
          if (o.x < -o.r) o.x = w + o.r;
          if (o.x > w + o.r) o.x = -o.r;
          if (o.y < -o.r) o.y = h + o.r;
          if (o.y > h + o.r) o.y = -o.r;
          const grad = ctx.createRadialGradient(o.x, o.y, 4, o.x, o.y, o.r);
          grad.addColorStop(0, o.color);
          grad.addColorStop(1, "rgba(15, 23, 42, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    }

    function sync() {
      const animatedThemes = ["matrix", "wafu", "steampunk", "chillout"];
      const shouldRun = animatedThemes.includes(state.theme) && state.fx && document.visibilityState === "visible";
      if (shouldRun) {
        if (activeMode !== state.theme || !rafId) {
          activeMode = state.theme;
          initParticles(activeMode);
          if (!rafId) rafId = requestAnimationFrame(tick);
        }
      } else {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        activeMode = null;
        ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
      }
    }

    window.addEventListener("resize", () => { if (rafId && activeMode) initParticles(activeMode); });
    document.addEventListener("visibilitychange", sync);
    return { sync };
  })();

  // =========================================================
  // 4. UTILITIES, FRESHNESS & THEME FORMATTERS
  // =========================================================
  function safeUrl(url) {
    if (typeof url !== "string") return "#";
    const trimmed = url.trim();
    return /^https?:\/\//i.test(trimmed) ? trimmed : "#";
  }

  function formatNumber(val) {
    if (typeof val !== "number" || Number.isNaN(val)) return "--";
    if (Math.abs(val) >= 1000) return val.toLocaleString("en-US", { maximumFractionDigits: 2 });
    return Number.isInteger(val) ? String(val) : val.toFixed(2);
  }

  function formatChange(val, unit = "", pct = null) {
    if (typeof val !== "number" || Number.isNaN(val)) return { text: "--", cls: "change-flat" };
    const pctPart = typeof pct === "number" && !Number.isNaN(pct)
      ? ` (${pct > 0 ? "+" : ""}${pct.toFixed(2)}%)`
      : "";
    if (val > 0) return { text: `+${formatNumber(val)}${unit}${pctPart} ▲`, cls: "change-up" };
    if (val < 0) return { text: `${formatNumber(val)}${unit}${pctPart} ▼`, cls: "change-down" };
    return { text: `0.00${unit}${pctPart} ─`, cls: "change-flat" };
  }

  function renderFreshness(isoStr) {
    if (!isoStr) { els.freshnessBadge.classList.add("hidden"); return; }
    const ts = Date.parse(isoStr);
    if (Number.isNaN(ts)) { els.freshnessBadge.classList.add("hidden"); return; }

    const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
    const diffHr = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHr / 24);

    let label = "";
    if (diffMin < 60) label = `${diffMin}分前`;
    else if (diffHr < 48) label = `${diffHr}時間前`;
    else label = `${diffDay}日前`;

    const isDelayed = diffHr >= 72;
    els.freshnessBadge.textContent = isDelayed ? `DELAYED (${label})` : `FRESH (${label})`;
    els.freshnessBadge.classList.toggle("is-delayed", isDelayed);
    els.freshnessBadge.classList.remove("hidden");
  }

  function getVixValue() {
    const vixCard = (state.data?.cards || []).find((c) => c.id === "vix");
    return vixCard && typeof vixCard.value === "number" ? vixCard.value : "--";
  }

  function buildThemeMessage(cond, score, level) {
    const vix = getVixValue();
    const biasMapJp = { bullish: "ニュース強気", neutral: "ニュース中立", bearish: "ニュース弱気" };
    const biasJp = biasMapJp[cond.news_bias] || "ニュース中立";

    if (state.theme === "8bit") {
      return { prefix: "▶", cursor: "▼", text: cond.rpg_message || "市場は おだやかだ。", typing: false };
    }
    if (state.theme === "matrix") {
      return { prefix: ">_", cursor: "█", text: cond.matrix_message || "[SYS_OK] MARKET NOMINAL.", typing: true };
    }
    if (state.theme === "wafu") {
      const map = {
        danger: `荒波の兆し（恐怖指数 ${score} / VIX ${vix} / ${biasJp}）。慌てず守りを固め、機を待つべし。`,
        warn: `相場の風に乱れあり（恐怖指数 ${score} / VIX ${vix} / ${biasJp}）。足元を確かめ慎重に見極める時なり。`,
        normal: `相場は凪の様相（恐怖指数 ${score} / VIX ${vix} / ${biasJp}）。焦らず大局の流れを静かに観るべし。`
      };
      return { prefix: "【見立て】", cursor: "印", text: map[level] || map.normal, typing: false };
    }
    if (state.theme === "steampunk") {
      const map = {
        danger: `PRESSURE CRITICAL // VIX=${vix}, F&G=${score} (${biasJp}). 蒸気圧が危険域へ到達。安全弁を確認せよ。`,
        warn: `PRESSURE ELEVATED // VIX=${vix}, F&G=${score} (${biasJp}). ボイラー負荷上昇中。計器の振れを注視せよ。`,
        normal: `PRESSURE NOMINAL // VIX=${vix}, F&G=${score} (${biasJp}). 各計器は安定稼働中。巡航速度を維持。`
      };
      return { prefix: "⚙ LOG:", cursor: "◈", text: map[level] || map.normal, typing: true };
    }
    const map = {
      danger: `少し相場が荒れ気味（F&G ${score} / VIX ${vix} / ${biasJp}）。深呼吸して、自分のペースでリスク管理を。`,
      warn: `やや警戒ムード（F&G ${score} / VIX ${vix} / ${biasJp}）。無理に追いかけず、落ち着いて流れを眺めよう。`,
      normal: `穏やかなマーケット（F&G ${score} / VIX ${vix} / ${biasJp}）。コーヒー片手に、ゆったり次のシナリオを描こう。`
    };
    return { prefix: "✦", cursor: "◦", text: map[level] || map.normal, typing: false };
  }

  function buildSparklineSVG(history, cardId, isWide = false) {
    const w = isWide ? 360 : 160;
    const h = isWide ? 64 : 44;

    if (!Array.isArray(history) || history.length < 2) {
      return `<svg viewBox="0 0 ${w} ${h}"><line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="currentColor" stroke-dasharray="4 4" opacity="0.4"/></svg>`;
    }

    const padX = 4, padY = 6;
    const min = Math.min(...history), max = Math.max(...history);
    const range = max - min || 1;

    const points = history.map((v, idx) => ({
      x: Number((padX + (idx / (history.length - 1)) * (w - padX * 2)).toFixed(1)),
      y: Number((h - padY - ((v - min) / range) * (h - padY * 2)).toFixed(1)),
      v
    }));

    const last = points[points.length - 1];
    const peak = points.reduce((a, b) => (b.v > a.v ? b : a), points[0]);
    const gradId = `grad-${state.theme}-${cardId}`;

    if (state.theme === "8bit") {
      let d = `M ${points[0].x} ${points[0].y}`;
      for (let i = 1; i < points.length; i++) d += ` H ${points[i].x} V ${points[i].y}`;

      const showAllDots = points.length <= 40;
      const dots = showAllDots
        ? points.map((p, idx) => {
            const isLast = idx === points.length - 1;
            const size = isLast ? 4 : 2;
            const fill = isLast ? "var(--accent)" : "var(--chart-stroke)";
            return `<rect x="${p.x - size / 2}" y="${p.y - size / 2}" width="${size}" height="${size}" fill="${fill}"/>`;
          }).join("")
        : `<rect x="${last.x - 2.5}" y="${last.y - 2.5}" width="5" height="5" fill="var(--accent)"/>`;

      return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--chart-stroke)" stroke-width="2" shape-rendering="crispEdges"/>${dots}</svg>`;
    }

    const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
    const areaPath = `${linePath} L ${last.x} ${h} L ${points[0].x} ${h} Z`;

    if (state.theme === "wafu") {
      return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e0b96b" stop-opacity="0.28"/><stop offset="100%" stop-color="#e0b96b" stop-opacity="0"/></linearGradient></defs><path d="${areaPath}" fill="url(#${gradId})"/><path d="${linePath}" fill="none" stroke="var(--chart-stroke)" stroke-width="1.9" stroke-linejoin="round"/><circle cx="${last.x}" cy="${last.y}" r="3.4" fill="#d93829" stroke="#f2eadf" stroke-width="0.9"/></svg>`;
    }
    if (state.theme === "steampunk") {
      return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f0b85a" stop-opacity="0.3"/><stop offset="100%" stop-color="#f0b85a" stop-opacity="0"/></linearGradient></defs><line x1="0" y1="${h * 0.25}" x2="${w}" y2="${h * 0.25}" stroke="rgba(240,184,90,0.16)" stroke-dasharray="2 3"/><line x1="0" y1="${h * 0.5}" x2="${w}" y2="${h * 0.5}" stroke="rgba(240,184,90,0.22)" stroke-dasharray="2 3"/><line x1="0" y1="${h * 0.75}" x2="${w}" y2="${h * 0.75}" stroke="rgba(240,184,90,0.16)" stroke-dasharray="2 3"/><path d="${areaPath}" fill="url(#${gradId})"/><path d="${linePath}" fill="none" stroke="var(--chart-stroke)" stroke-width="2"/><circle cx="${last.x}" cy="${last.y}" r="3.2" fill="#f3e0c2" stroke="#9d6d2b" stroke-width="1.2"/></svg>`;
    }
    if (state.theme === "chillout") {
      return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#7dd3fc" stop-opacity="0.38"/><stop offset="100%" stop-color="#c4b5fd" stop-opacity="0.02"/></linearGradient></defs><path d="${areaPath}" fill="url(#${gradId})"/><path d="${linePath}" fill="none" stroke="var(--chart-stroke)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${last.x}" cy="${last.y}" r="3.4" fill="#f9a8d4"/></svg>`;
    }
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#00ff41" stop-opacity="0.35"/><stop offset="100%" stop-color="#00ff41" stop-opacity="0"/></linearGradient></defs><path d="${areaPath}" fill="url(#${gradId})"/><path d="${linePath}" fill="none" stroke="var(--chart-stroke)" stroke-width="1.8"/><circle cx="${peak.x}" cy="${peak.y}" r="2.2" fill="#ffb000"/><circle cx="${last.x}" cy="${last.y}" r="3" fill="#a6ffcb"/></svg>`;
  }

  // =========================================================
  // 5. RENDERING
  // =========================================================
  function applyUiToggles() {
    VALID_THEMES.forEach((t) => els.body.classList.remove(`theme-${t}`));
    els.body.classList.add(`theme-${state.theme}`);
    els.body.classList.toggle("fx-on", state.fx);
    els.body.classList.toggle("crt-on", state.crt);

    if (els.metaThemeColor && THEME_COLORS[state.theme]) {
      els.metaThemeColor.setAttribute("content", THEME_COLORS[state.theme]);
    }

    els.selectTheme.value = state.theme;
    els.btnFx.textContent = state.fx ? "FX: ON" : "FX: OFF";
    els.btnCrt.textContent = state.crt ? "TEX: ON" : "TEX: OFF";
    bgEngine.sync();
  }

  function renderCondition(cond) {
    const score = Math.max(0, Math.min(100, Number(cond.score) || 0));
    const level = cond.level || "normal";

    els.body.classList.remove("state-normal", "state-warn", "state-danger");
    els.body.classList.add(`state-${level}`);

    const levelTextMap = { normal: "NORMAL / 安定", warn: "CAUTION / 警戒", danger: "DANGER / 危険" };
    els.condBadge.textContent = levelTextMap[level] || level.toUpperCase();
    els.condBadge.className = `level-badge level-${level}`;

    if (cond.news_bias) {
      const biasLabelMap = { bullish: "AI NEWS: BULL 強気", neutral: "AI NEWS: NEUT 中立", bearish: "AI NEWS: BEAR 弱気" };
      els.newsBiasBadge.textContent = biasLabelMap[cond.news_bias] || "AI NEWS: --";
      els.newsBiasBadge.className = `news-bias-badge bias-${cond.news_bias}`;
    } else {
      els.newsBiasBadge.classList.add("hidden");
    }

    els.condScore.textContent = String(score);
    els.condLabel.textContent = `(${cond.label || "--"})`;

    els.gaugeTrack.setAttribute("aria-valuenow", String(score));
    els.gaugeFill.style.width = `${score}%`;
    if (score <= 25) els.gaugeFill.style.backgroundColor = "var(--danger)";
    else if (score <= 45) els.gaugeFill.style.backgroundColor = "var(--warn)";
    else els.gaugeFill.style.backgroundColor = "var(--ok)";

    const totalBlocks = 24;
    const filledBlocks = Math.round((score / 100) * totalBlocks);
    els.asciiBar.textContent = `F&G_METER [${"|".repeat(filledBlocks)}${".".repeat(totalBlocks - filledBlocks)}] ${score}/100`;

    if (state.typingTimer) { clearInterval(state.typingTimer); state.typingTimer = null; }

    const msgObj = buildThemeMessage(cond, score, level);
    els.msgPrefix.textContent = msgObj.prefix;
    els.msgCursor.textContent = msgObj.cursor;

    if (msgObj.typing && state.fx) {
      els.condMessage.textContent = "";
      let idx = 0;
      state.typingTimer = setInterval(() => {
        idx++;
        els.condMessage.textContent = msgObj.text.slice(0, idx);
        if (idx >= msgObj.text.length) { clearInterval(state.typingTimer); state.typingTimer = null; }
      }, 16);
    } else {
      els.condMessage.textContent = msgObj.text;
    }
  }

  function renderCards(cards) {
    els.cardsGrid.innerHTML = "";
    (cards || []).forEach((card) => {
      const article = document.createElement("article");
      const hasTf = Boolean(card.timeframes && Object.keys(card.timeframes).length > 0);
      const availTfs = hasTf ? TF_ORDER.filter((k) => card.timeframes[k]) : [];
      const activeTf = hasTf
        ? (availTfs.includes(state.cardTimeframes[card.id])
            ? state.cardTimeframes[card.id]
            : (availTfs.includes(card.default_tf) ? card.default_tf : availTfs[0]))
        : null;

      const tfObj = activeTf ? card.timeframes[activeTf] : null;
      const hist = tfObj ? (tfObj.history || []) : (Array.isArray(card.history) ? card.history : []);
      const chgVal = tfObj ? tfObj.change : card.change;
      const chgPct = tfObj ? tfObj.change_pct : (typeof card.change_pct === "number" ? card.change_pct : null);
      const rangePrefix = tfObj ? (tfObj.label || TF_LABELS[activeTf] || activeTf) : "14D";

      const clsList = ["indicator-card"];
      if (card.wide) clsList.push("card-wide");
      if (hasTf) clsList.push("has-timeframes");
      if (card.alert && card.alert !== "normal") clsList.push(`alert-${card.alert}`);
      article.className = clsList.join(" ");

      const chg = formatChange(chgVal, card.change_unit || "", chgPct);
      const badges = [];
      if (card.alert === "warn") badges.push(`<span class="mini-badge warn">警戒</span>`);
      if (card.alert === "danger") badges.push(`<span class="mini-badge danger">危険</span>`);
      if (card.status === "stale") badges.push(`<span class="mini-badge stale" title="最新取得失敗・前回値保持">STALE</span>`);

      const tfButtonsHtml = hasTf
        ? `<div class="tf-pills" role="group" aria-label="表示期間切替">${availTfs.map((k) => {
            const lbl = card.timeframes[k].label || TF_LABELS[k] || k;
            const act = k === activeTf ? " active" : "";
            return `<button type="button" class="tf-pill${act}" data-tf-key="${k}">${lbl}</button>`;
          }).join("")}</div>`
        : "";

      const rangeLo = hist.length >= 2 ? formatNumber(Math.min(...hist)) : "--";
      const rangeHi = hist.length >= 2 ? formatNumber(Math.max(...hist)) : "--";

      article.innerHTML = `
        <div class="card-top">
          <div class="card-label"></div>
          <div class="card-badges">${tfButtonsHtml}${badges.join("")}</div>
        </div>
        <div class="card-main">
          <div><span class="card-value"></span><span class="card-unit"></span></div>
          <div class="card-change ${chg.cls}"></div>
        </div>
        <div class="card-chart">${buildSparklineSVG(hist, `${card.id}-${activeTf || "14d"}`, Boolean(card.wide))}</div>
        <div class="card-range">
          <span>${rangePrefix} L: ${rangeLo}</span>
          <span>H: ${rangeHi}</span>
        </div>
        <div class="card-note"></div>
      `;

      article.querySelector(".card-label").textContent = card.label || card.id;
      article.querySelector(".card-value").textContent = formatNumber(card.value);
      article.querySelector(".card-unit").textContent = card.unit || "";
      article.querySelector(".card-change").textContent = chg.text;
      article.querySelector(".card-note").textContent = card.note || "";

      if (hasTf && availTfs.length > 1) {
        // 期間ボタン直接タップ
        article.querySelectorAll(".tf-pill").forEach((btn) => {
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            state.cardTimeframes[card.id] = btn.dataset.tfKey;
            renderCards(state.data?.cards || []);
          });
        });

        // カード全体のタップで 1日 -> 1週間 -> 1ヶ月 -> 1年 を循環切替
        article.addEventListener("click", () => {
          const curIdx = availTfs.indexOf(activeTf);
          const nextKey = availTfs[(curIdx + 1) % availTfs.length];
          state.cardTimeframes[card.id] = nextKey;
          renderCards(state.data?.cards || []);
        });
      }

      els.cardsGrid.appendChild(article);
    });
  }

  function renderSentimentBar(summaryObj, textEl, barEl) {
    const bull = Number(summaryObj?.bullish) || 0;
    const neut = Number(summaryObj?.neutral) || 0;
    const bear = Number(summaryObj?.bearish) || 0;
    const total = bull + neut + bear || 1;
    const pBull = Math.round((bull / total) * 100);
    const pBear = Math.round((bear / total) * 100);
    const pNeut = Math.max(0, 100 - pBull - pBear);

    textEl.textContent = `強 ${pBull}% / 中 ${pNeut}% / 弱 ${pBear}%`;
    barEl.querySelector(".bar-bull").style.width = `${pBull}%`;
    barEl.querySelector(".bar-neut").style.width = `${pNeut}%`;
    barEl.querySelector(".bar-bear").style.width = `${pBear}%`;
  }

  function renderNews(newsItems) {
    els.newsList.innerHTML = "";
    const allItems = newsItems || [];
    const filtered = allItems.filter((item) => {
      const okRegion = state.regionFilter === "ALL" || item.region === state.regionFilter;
      const okSent = state.sentFilter === "ALL" || item.sentiment === state.sentFilter;
      return okRegion && okSent;
    });

    els.newsCount.textContent = `SHOWING ${filtered.length} / ${allItems.length} ARTICLES`;

    if (filtered.length === 0) {
      const li = document.createElement("li");
      li.className = "news-empty";
      li.textContent = "条件に一致するニュースはありません。";
      els.newsList.appendChild(li);
      return;
    }

    const sentLabelMap = { bullish: "BULL", neutral: "NEUT", bearish: "BEAR" };
    filtered.forEach((item) => {
      const li = document.createElement("li");
      const sent = ["bullish", "neutral", "bearish"].includes(item.sentiment) ? item.sentiment : "neutral";
      li.className = `news-item sent-${sent}`;

      const scoreText = typeof item.score === "number" && item.score > 0 ? ` ${item.score.toFixed(2)}` : "";
      const meta = document.createElement("div");
      meta.className = "news-meta";

      const regSpan = document.createElement("span");
      regSpan.className = "tag-region";
      regSpan.textContent = item.region || "--";

      const sentSpan = document.createElement("span");
      sentSpan.className = `tag-sent ${sent}`;
      sentSpan.textContent = `${sentLabelMap[sent]}${scoreText}`;

      const timeSpan = document.createElement("span");
      timeSpan.className = "news-time";
      timeSpan.textContent = item.published || "";

      meta.append(regSpan, sentSpan, timeSpan);

      const link = document.createElement("a");
      link.className = "news-link";
      link.href = safeUrl(item.url);
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = item.title || "(No Title)";

      li.append(meta, link);
      els.newsList.appendChild(li);
    });
  }

  function renderAll() {
    if (!state.data) return;
    els.updatedAt.textContent = `UPDATED: ${state.data.updated_at || "--"}`;
    renderFreshness(state.data.updated_at_iso);
    renderCondition(state.data.market_condition || {});
    renderCards(state.data.cards || []);
    renderSentimentBar(state.data.news_summary?.us, els.usSummaryText, els.usStackedBar);
    renderSentimentBar(state.data.news_summary?.jp, els.jpSummaryText, els.jpStackedBar);
    renderNews(state.data.news || []);
  }

  // =========================================================
  // 6. DATA FETCH & EVENTS
  // =========================================================
  async function loadMarketData() {
    els.btnRefresh.classList.add("is-loading");
    els.btnRefresh.textContent = "↻ 読込中";
    try {
      const res = await fetch(`./data/market.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.data = await res.json();
      state.originalCondition = structuredClone(state.data.market_condition || {});
      els.sourceBadge.classList.add("hidden");
    } catch (err) {
      console.warn("market.json fetch failed, using fallback data:", err);
      state.data = structuredClone(FALLBACK_DATA);
      state.originalCondition = structuredClone(state.data.market_condition);
      els.sourceBadge.textContent = "LOCAL FALLBACK DEMO";
      els.sourceBadge.classList.remove("hidden");
    } finally {
      els.btnRefresh.classList.remove("is-loading");
      els.btnRefresh.textContent = "↻ 更新";
    }
    renderAll();
  }

  function bindEvents() {
    els.selectTheme.addEventListener("change", (e) => {
      const next = e.target.value;
      if (!VALID_THEMES.includes(next)) return;
      state.theme = next;
      localStorage.setItem("mc_theme", state.theme);
      applyUiToggles();
      renderAll();
    });

    els.btnRefresh.addEventListener("click", loadMarketData);

    els.btnFx.addEventListener("click", () => {
      state.fx = !state.fx;
      localStorage.setItem("mc_fx", state.fx ? "on" : "off");
      applyUiToggles();
    });

    els.btnCrt.addEventListener("click", () => {
      state.crt = !state.crt;
      localStorage.setItem("mc_crt", state.crt ? "on" : "off");
      applyUiToggles();
    });

    document.querySelectorAll("[data-filter-region]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-filter-region]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.regionFilter = btn.dataset.filterRegion;
        renderNews(state.data?.news || []);
      });
    });

    document.querySelectorAll("[data-filter-sent]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-filter-sent]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.sentFilter = btn.dataset.filterSent;
        renderNews(state.data?.news || []);
      });
    });

    document.querySelectorAll("[data-sim]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!state.data) return;
        const mode = btn.dataset.sim;
        if (mode === "reset" && state.originalCondition) {
          state.data.market_condition = structuredClone(state.originalCondition);
          renderCondition(state.data.market_condition);
          return;
        }
        const presets = {
          normal: {
            score: 64, label: "GREED", level: "normal", news_bias: "bullish", news_net: 0.4,
            rpg_message: "VIX 15.2 で 安定している（ニュース強気優勢）！ 落ち着いて 相場を 観察しよう。",
            matrix_message: "[SYS_OK] VIX=15.2 / F&G=64 / NEWS:BULLISH. CONDITIONS NOMINAL."
          },
          warn: {
            score: 38, label: "FEAR", level: "warn", news_bias: "neutral", news_net: 0.0,
            rpg_message: "ちゅうい！ VIX 21.4・きょうふ指数 38（ニュース中立圏）。警戒感が ひろがっているぞ！",
            matrix_message: "[SYS_WARN] VIX=21.4 / F&G=38 / NEWS:NEUTRAL. DEFENSIVE STANCE ADVISED."
          },
          danger: {
            score: 16, label: "EXTREME FEAR", level: "danger", news_bias: "bearish", news_net: -0.6,
            rpg_message: "きけん！ VIX 32.5・きょうふ指数 16（ニュース弱気優勢）だ！ パニック売りに まきこまれるな！",
            matrix_message: "[CRITICAL_ALERT] VIX=32.5 / F&G=16 / NEWS:BEARISH. EXTREME VOLATILITY."
          }
        };
        if (presets[mode]) {
          state.data.market_condition = presets[mode];
          renderCondition(state.data.market_condition);
        }
      });
    });
  }

  applyUiToggles();
  bindEvents();
  loadMarketData();
})();
