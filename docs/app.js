(() => {
  "use strict";

  // =========================================================
  // 1. FALLBACK DATA (file://直開きでfetch不可時のデモデータ)
  // =========================================================
  const FALLBACK_DATA = {
    updated_at: "2026-11-28 07:05 JST",
    market_condition: {
      score: 38,
      label: "FEAR",
      level: "warn",
      rpg_message: "VIXが 20を こえた！ 市場に 警戒感が ひろがっている。守りを かためよう！",
      matrix_message: "[SYS_WARN] VOLATILITY ELEVATED (VIX > 20). DEFENSIVE POSITIONING DETECTED."
    },
    cards: [
      { id: "vix", label: "VIX (恐怖指数)", value: 21.45, unit: "", change: 1.82, change_unit: "", alert: "warn", status: "ok", note: "20超で警戒 / 30超で危険", history: [15.8, 16.2, 16.0, 16.9, 17.4, 17.1, 18.0, 18.6, 18.2, 19.1, 19.5, 19.8, 19.63, 21.45] },
      { id: "us10y", label: "US 10Y 利回り", value: 4.32, unit: "%", change: 0.04, change_unit: "%", alert: "normal", status: "ok", note: "米長期金利の指標", history: [4.12, 4.15, 4.18, 4.16, 4.20, 4.22, 4.21, 4.25, 4.24, 4.27, 4.29, 4.26, 4.28, 4.32] },
      { id: "usdjpy", label: "USD / JPY", value: 152.40, unit: "円", change: -0.35, change_unit: "", alert: "normal", status: "ok", note: "円安=輸出株追い風", history: [154.1, 153.8, 154.0, 153.5, 153.9, 153.2, 153.0, 152.9, 153.4, 153.1, 152.8, 152.9, 152.75, 152.40] },
      { id: "nikkei", label: "日経平均 (N225)", value: 38420, unit: "", change: -210, change_unit: "", alert: "normal", status: "ok", note: "東京市場ベンチマーク", history: [39100, 39250, 39080, 38900, 39120, 38850, 38790, 38920, 38800, 38710, 38680, 38590, 38630, 38420] },
      { id: "fear_greed", label: "FEAR & GREED", value: 38, unit: "/100", change: -6, change_unit: "", alert: "warn", status: "ok", note: "25以下:極度恐怖 / 75以上:強欲", history: [58, 56, 55, 52, 50, 51, 48, 46, 47, 45, 43, 44, 44, 38] },
      { id: "slot_sentiment_extra", label: "PUT/CALL RATIO", value: 1.05, unit: "", change: 0.08, change_unit: "", alert: "warn", status: "stale", note: "1.0超えで弱気ヘッジ増", history: [0.82, 0.84, 0.81, 0.86, 0.88, 0.85, 0.90, 0.92, 0.91, 0.94, 0.96, 0.95, 0.97, 1.05] }
    ],
    news_summary: {
      us: { bullish: 3, neutral: 2, bearish: 4 },
      jp: { bullish: 2, neutral: 2, bearish: 3 }
    },
    news: [
      { region: "US", title: "Fed officials signal caution on rate cuts as inflation remains sticky", url: "https://finance.yahoo.com/", sentiment: "bearish", score: 0.91, published: "11/28 06:15" },
      { region: "JP", title: "日経平均は反落、米長期金利の上昇を嫌気し半導体関連に売り", url: "https://finance.yahoo.co.jp/", sentiment: "bearish", score: 0.87, published: "11/28 06:00" },
      { region: "US", title: "AI infrastructure demand drives strong cloud revenue outlook for major tech firms", url: "https://finance.yahoo.com/", sentiment: "bullish", score: 0.89, published: "11/28 05:40" },
      { region: "JP", title: "国内大手商社、自社株買いと増配を発表 株主還元強化を好感", url: "https://finance.yahoo.co.jp/", sentiment: "bullish", score: 0.85, published: "11/28 05:10" },
      { region: "US", title: "Treasury yields edge higher ahead of key labor market data release", url: "https://finance.yahoo.com/", sentiment: "neutral", score: 0.72, published: "11/28 04:30" },
      { region: "JP", title: "円相場は152円台半ばで小動き、日米金融政策の行方を見極め", url: "https://finance.yahoo.co.jp/", sentiment: "neutral", score: 0.78, published: "11/28 03:50" },
      { region: "US", title: "Semiconductor index slips on export restriction concerns", url: "https://finance.yahoo.com/", sentiment: "bearish", score: 0.84, published: "11/28 02:20" }
    ]
  };

  // =========================================================
  // 2. APP STATE
  // =========================================================
  const state = {
    theme: localStorage.getItem("mc_theme") || "8bit",       // "8bit" | "matrix"
    fx: localStorage.getItem("mc_fx") !== "off",             // true | false
    crt: localStorage.getItem("mc_crt") !== "off",           // true | false
    regionFilter: "ALL",                                     // "ALL" | "US" | "JP"
    sentFilter: "ALL",                                       // "ALL" | "bullish" | "bearish"
    data: null,
    typingTimer: null
  };

  // DOM要素キャッシュ
  const els = {
    body: document.body,
    updatedAt: document.getElementById("updated-at"),
    sourceBadge: document.getElementById("data-source-badge"),
    btnTheme: document.getElementById("btn-theme"),
    btnFx: document.getElementById("btn-fx"),
    btnCrt: document.getElementById("btn-crt"),
    condBadge: document.getElementById("condition-badge"),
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
    newsList: document.getElementById("news-list"),
    canvas: document.getElementById("matrix-canvas")
  };

  // =========================================================
  // 3. MATRIX DIGITAL RAIN ENGINE (省電力制御つき)
  // =========================================================
  const matrixRain = (() => {
    const ctx = els.canvas.getContext("2d");
    const chars = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉ0123456789$¥%▲▼";
    let fontSize = 14;
    let columns = 0;
    let drops = [];
    let rafId = null;
    let lastTime = 0;

    function resize() {
      els.canvas.width = window.innerWidth;
      els.canvas.height = window.innerHeight;
      columns = Math.floor(els.canvas.width / fontSize);
      drops = Array.from({ length: columns }, () => Math.floor(Math.random() * -30));
    }

    function draw(timestamp) {
      rafId = requestAnimationFrame(draw);
      if (timestamp - lastTime < 55) return; // 約18fpsでCPU負荷抑制
      lastTime = timestamp;

      ctx.fillStyle = "rgba(2, 8, 4, 0.09)";
      ctx.fillRect(0, 0, els.canvas.width, els.canvas.height);

      ctx.fillStyle = "#00ff41";
      ctx.font = `${fontSize}px monospace`;

      for (let i = 0; i < drops.length; i++) {
        const text = chars[Math.floor(Math.random() * chars.length)];
        ctx.fillText(text, i * fontSize, drops[i] * fontSize);
        if (drops[i] * fontSize > els.canvas.height && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i]++;
      }
    }

    function sync() {
      const shouldRun = state.theme === "matrix" && state.fx && document.visibilityState === "visible";
      if (shouldRun && !rafId) {
        resize();
        rafId = requestAnimationFrame(draw);
      } else if (!shouldRun && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
        ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
      }
    }

    window.addEventListener("resize", () => {
      if (rafId) resize();
    });
    document.addEventListener("visibilitychange", sync);

    return { sync };
  })();

  // =========================================================
  // 4. UTILITIES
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

  function formatChange(val, unit = "") {
    if (typeof val !== "number" || Number.isNaN(val)) return { text: "--", cls: "change-flat" };
    if (val > 0) return { text: `+${formatNumber(val)}${unit} ▲`, cls: "change-up" };
    if (val < 0) return { text: `${formatNumber(val)}${unit} ▼`, cls: "change-down" };
    return { text: `0.00${unit} ─`, cls: "change-flat" };
  }

  // SVGミニチャート描画 (8-BIT: 階段ステップ / MATRIX: レーザー折れ線)
  function buildSparklineSVG(history, cardId) {
    if (!Array.isArray(history) || history.length < 2) {
      return `<svg viewBox="0 0 160 44"><line x1="0" y1="22" x2="160" y2="22" stroke="currentColor" stroke-dasharray="4 4" opacity="0.4"/></svg>`;
    }

    const w = 160;
    const h = 44;
    const padX = 4;
    const padY = 6;
    const min = Math.min(...history);
    const max = Math.max(...history);
    const range = max - min || 1;

    const points = history.map((v, idx) => {
      const x = padX + (idx / (history.length - 1)) * (w - padX * 2);
      const y = h - padY - ((v - min) / range) * (h - padY * 2);
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), v };
    });

    const last = points[points.length - 1];
    const peak = points.reduce((a, b) => (b.v > a.v ? b : a), points[0]);

    if (state.theme === "8bit") {
      // 階段状ステップパス
      let d = `M ${points[0].x} ${points[0].y}`;
      for (let i = 1; i < points.length; i++) {
        d += ` H ${points[i].x} V ${points[i].y}`;
      }
      const dots = points
        .map((p, idx) => {
          const isLast = idx === points.length - 1;
          const size = isLast ? 4 : 2;
          const fill = isLast ? "var(--accent)" : "var(--chart-stroke)";
          return `<rect x="${p.x - size / 2}" y="${p.y - size / 2}" width="${size}" height="${size}" fill="${fill}"/>`;
        })
        .join("");

      return `
        <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
          <path d="${d}" fill="none" stroke="var(--chart-stroke)" stroke-width="2" shape-rendering="crispEdges"/>
          ${dots}
        </svg>`;
    } else {
      // MATRIX レーザーライン＋グラデーション塗りつぶし＋ピークマーカー
      const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
      const areaPath = `${linePath} L ${last.x} ${h} L ${points[0].x} ${h} Z`;
      const gradId = `grad-${cardId}`;

      return `
        <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#00ff41" stop-opacity="0.35"/>
              <stop offset="100%" stop-color="#00ff41" stop-opacity="0.0"/>
            </linearGradient>
          </defs>
          <path d="${areaPath}" fill="url(#${gradId})"/>
          <path d="${linePath}" fill="none" stroke="var(--chart-stroke)" stroke-width="1.8"/>
          <circle cx="${peak.x}" cy="${peak.y}" r="2.2" fill="#ffb000"/>
          <circle cx="${last.x}" cy="${last.y}" r="3" fill="#a6ffcb"/>
        </svg>`;
    }
  }

  // =========================================================
  // 5. RENDERING
  // =========================================================
  function applyUiToggles() {
    els.body.classList.toggle("theme-8bit", state.theme === "8bit");
    els.body.classList.toggle("theme-matrix", state.theme === "matrix");
    els.body.classList.toggle("fx-on", state.fx);
    els.body.classList.toggle("crt-on", state.crt);

    els.btnTheme.textContent = state.theme === "8bit" ? "MODE: 8-BIT" : "MODE: MATRIX";
    els.btnFx.textContent = state.fx ? "FX: ON" : "FX: OFF";
    els.btnCrt.textContent = state.crt ? "CRT: ON" : "CRT: OFF";

    matrixRain.sync();
  }

  function renderCondition(cond) {
    const score = Math.max(0, Math.min(100, Number(cond.score) || 0));
    const level = cond.level || "normal"; // normal | warn | danger

    els.body.classList.remove("state-normal", "state-warn", "state-danger");
    els.body.classList.add(`state-${level}`);

    const levelTextMap = {
      normal: "NORMAL / 安定",
      warn: "CAUTION / 警戒",
      danger: "DANGER / 危険"
    };

    els.condBadge.textContent = levelTextMap[level] || level.toUpperCase();
    els.condBadge.className = `level-badge level-${level}`;
    els.condScore.textContent = String(score);
    els.condLabel.textContent = `(${cond.label || "--"})`;

    // ゲージ色と幅
    els.gaugeTrack.setAttribute("aria-valuenow", String(score));
    els.gaugeFill.style.width = `${score}%`;
    if (score <= 25) {
      els.gaugeFill.style.backgroundColor = "var(--danger)";
    } else if (score <= 45) {
      els.gaugeFill.style.backgroundColor = "var(--warn)";
    } else {
      els.gaugeFill.style.backgroundColor = "var(--ok)";
    }

    // MATRIX用 ASCIIプログレスバー
    const totalBlocks = 24;
    const filledBlocks = Math.round((score / 100) * totalBlocks);
    const barStr = "|".repeat(filledBlocks) + ".".repeat(totalBlocks - filledBlocks);
    els.asciiBar.textContent = `F&G_METER [${barStr}] ${score}/100`;

    // メッセージ表示（8-BITはRPG風、MATRIXはタイピング風）
    if (state.typingTimer) {
      clearInterval(state.typingTimer);
      state.typingTimer = null;
    }

    if (state.theme === "8bit") {
      els.msgPrefix.textContent = "▶";
      els.msgCursor.textContent = "▼";
      els.condMessage.textContent = cond.rpg_message || "市場は おだやかだ。";
    } else {
      els.msgPrefix.textContent = ">_";
      els.msgCursor.textContent = "█";
      const fullText = cond.matrix_message || "[SYS_OK] MARKET NOMINAL.";
      if (!state.fx) {
        els.condMessage.textContent = fullText;
      } else {
        els.condMessage.textContent = "";
        let idx = 0;
        state.typingTimer = setInterval(() => {
          idx++;
          els.condMessage.textContent = fullText.slice(0, idx);
          if (idx >= fullText.length) {
            clearInterval(state.typingTimer);
            state.typingTimer = null;
          }
        }, 18);
      }
    }
  }

  function renderCards(cards) {
    els.cardsGrid.innerHTML = "";
    (cards || []).forEach((card) => {
      const article = document.createElement("article");
      const alertCls = card.alert && card.alert !== "normal" ? `alert-${card.alert}` : "";
      article.className = `indicator-card ${alertCls}`;

      const chg = formatChange(card.change, card.change_unit || "");

      // バッジ生成
      const badges = [];
      if (card.alert === "warn") badges.push(`<span class="mini-badge warn">警戒</span>`);
      if (card.alert === "danger") badges.push(`<span class="mini-badge danger">危険</span>`);
      if (card.status === "stale") badges.push(`<span class="mini-badge stale" title="最新取得失敗・前回値保持">STALE</span>`);

      article.innerHTML = `
        <div class="card-top">
          <div class="card-label"></div>
          <div class="card-badges">${badges.join("")}</div>
        </div>
        <div class="card-main">
          <div>
            <span class="card-value"></span><span class="card-unit"></span>
          </div>
          <div class="card-change ${chg.cls}"></div>
        </div>
        <div class="card-chart">${buildSparklineSVG(card.history, card.id)}</div>
        <div class="card-note"></div>
      `;

      article.querySelector(".card-label").textContent = card.label || card.id;
      article.querySelector(".card-value").textContent = formatNumber(card.value);
      article.querySelector(".card-unit").textContent = card.unit || "";
      article.querySelector(".card-change").textContent = chg.text;
      article.querySelector(".card-note").textContent = card.note || "";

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
    const filtered = (newsItems || []).filter((item) => {
      const okRegion = state.regionFilter === "ALL" || item.region === state.regionFilter;
      const okSent = state.sentFilter === "ALL" || item.sentiment === state.sentFilter;
      return okRegion && okSent;
    });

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
    renderCondition(state.data.market_condition || {});
    renderCards(state.data.cards || []);
    renderSentimentBar(state.data.news_summary?.us, els.usSummaryText, els.usStackedBar);
    renderSentimentBar(state.data.news_summary?.jp, els.jpSummaryText, els.jpStackedBar);
    renderNews(state.data.news || []);
  }

  // =========================================================
  // 6. EVENTS & DATA FETCH
  // =========================================================
  function bindEvents() {
    els.btnTheme.addEventListener("click", () => {
      state.theme = state.theme === "8bit" ? "matrix" : "8bit";
      localStorage.setItem("mc_theme", state.theme);
      applyUiToggles();
      renderAll(); // SVGチャートとメッセージ表現をテーマに合わせて再描画
    });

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

    // 地域フィルタ
    document.querySelectorAll("[data-filter-region]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-filter-region]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.regionFilter = btn.dataset.filterRegion;
        renderNews(state.data?.news || []);
      });
    });

    // 感情フィルタ
    document.querySelectorAll("[data-filter-sent]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-filter-sent]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.sentFilter = btn.dataset.filterSent;
        renderNews(state.data?.news || []);
      });
    });

    // フェーズ1 演出テスト用ボタン
    document.querySelectorAll("[data-sim]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!state.data) return;
        const mode = btn.dataset.sim;
        const presets = {
          normal: {
            score: 62,
            label: "GREED",
            level: "normal",
            rpg_message: "市場は 安定している！ 順調に 推移しているようだ。",
            matrix_message: "[SYS_OK] VOLATILITY LOW. RISK-ON ENVIRONMENT CONFIRMED."
          },
          warn: {
            score: 38,
            label: "FEAR",
            level: "warn",
            rpg_message: "VIXが 20を こえた！ 市場に 警戒感が ひろがっている。守りを かためよう！",
            matrix_message: "[SYS_WARN] VOLATILITY ELEVATED (VIX > 20). DEFENSIVE POSITIONING DETECTED."
          },
          danger: {
            score: 16,
            label: "EXTREME FEAR",
            level: "danger",
            rpg_message: "きけん！ VIXが 急騰している！ パニック売りに 巻き込まれるな！",
            matrix_message: "[CRITICAL_ALERT] EXTREME FEAR DETECTED (SCORE 16). MARGIN & RISK CHECK REQUIRED."
          }
        };
        state.data.market_condition = presets[mode];
        renderCondition(state.data.market_condition);
      });
    });
  }

  async function init() {
    applyUiToggles();
    bindEvents();

    try {
      const res = await fetch(`./data/market.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.data = await res.json();
      els.sourceBadge.classList.add("hidden");
    } catch (err) {
      // file:// 直開き等でfetchが弾かれた場合は内蔵デモデータで動作継続
      console.warn("market.json fetch failed, using fallback data:", err);
      state.data = structuredClone(FALLBACK_DATA);
      els.sourceBadge.textContent = "LOCAL FALLBACK DEMO";
      els.sourceBadge.classList.remove("hidden");
    }

    renderAll();
  }

  init();
})();