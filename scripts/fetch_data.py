<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="apple-mobile-web-app-title" content="COCKPIT">
  <meta name="theme-color" content="#050508" id="meta-theme-color">
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%230a0a14' stroke='%2300ff41' stroke-width='4'/%3E%3Cpolyline points='10,44 22,30 34,36 52,16' fill='none' stroke='%2300ff41' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'/%3E%3Ccircle cx='52' cy='16' r='4' fill='%23ffe600'/%3E%3C/svg%3E">
  <title>MARKET COCKPIT // Multi-Theme Sentiment Dashboard</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=DotGothic16&family=M+PLUS+Rounded+1c:wght@400;700&family=Noto+Sans+JP:wght@400;700&family=Share+Tech+Mono&family=Shippori+Mincho:wght@500;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="./style.css">
</head>
<body class="theme-8bit fx-on crt-on">
  <canvas id="bg-canvas" aria-hidden="true"></canvas>

  <div id="app-shell" class="app-shell">
    <!-- HEADER -->
    <header class="cockpit-header panel">
      <div class="header-left">
        <div class="brand-row">
          <span id="live-dot" class="live-dot" aria-hidden="true">●</span>
          <h1 class="brand-title">MARKET COCKPIT <span class="version">v3.0</span></h1>
        </div>
        <div class="meta-row">
          <span id="updated-at">UPDATED: --</span>
          <span id="freshness-badge" class="freshness-badge hidden"></span>
          <span id="data-source-badge" class="source-badge hidden"></span>
        </div>
      </div>

      <div class="header-controls">
        <select id="select-theme" class="ctrl-select" aria-label="デザインテーマ切替" title="デザインテーマ切替">
          <option value="8bit">THEME: 8-BIT</option>
          <option value="matrix">THEME: MATRIX</option>
          <option value="wafu">THEME: 和風 (WA)</option>
          <option value="steampunk">THEME: STEAMPUNK</option>
          <option value="chillout">THEME: CHILLOUT</option>
        </select>
        <button id="btn-refresh" class="ctrl-btn" type="button" title="最新JSONを再読み込み">
          ↻ 更新
        </button>
        <button id="btn-fx" class="ctrl-btn" type="button" title="背景・アニメーション演出のON/OFF">
          FX: ON
        </button>
        <button id="btn-crt" class="ctrl-btn" type="button" title="走査線・質感オーバーレイのON/OFF">
          TEX: ON
        </button>
      </div>
    </header>

    <!-- ZONE 1: 総合センチメント＆コマンドメッセージ -->
    <section id="zone-condition" class="panel condition-panel" aria-label="総合相場コンディション">
      <div class="condition-top">
        <div class="condition-status">
          <span class="section-tag">CONDITION</span>
          <span id="condition-badge" class="level-badge level-normal">LOADING</span>
          <span id="news-bias-badge" class="news-bias-badge hidden">AI NEWS: --</span>
        </div>
        <div class="condition-score-wrap">
          <span class="score-label">FEAR &amp; GREED:</span>
          <strong id="condition-score" class="score-value">--</strong>
          <span id="condition-label" class="score-text">(--)</span>
        </div>
      </div>

      <div class="gauge-container">
        <div class="gauge-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="gauge-track">
          <div id="gauge-fill" class="gauge-fill"></div>
          <div class="gauge-segments" aria-hidden="true"></div>
        </div>
        <div id="ascii-bar" class="ascii-bar" aria-hidden="true"></div>
        <div class="gauge-ticks">
          <span>0 EXTREME FEAR</span>
          <span>50 NEUTRAL</span>
          <span>100 GREED</span>
        </div>
      </div>

      <div class="message-box">
        <span id="msg-prefix" class="msg-prefix">▶</span>
        <p id="condition-message" class="msg-text">データを よみこんでいます...</p>
        <span id="msg-cursor" class="msg-cursor" aria-hidden="true">▼</span>
      </div>
    </section>

    <!-- ZONE 2: 6指標テレメトリ・グリッド -->
    <section class="zone-cards" aria-label="主要マーケット指標">
      <div class="zone-header">
        <h2 class="zone-title">TELEMETRY // INDICATORS (14D)</h2>
        <span class="zone-sub">AUTO FALLBACK &amp; 14D RANGE</span>
      </div>
      <div id="cards-grid" class="cards-grid"></div>
    </section>

    <!-- ZONE 3: 日米AIニュース・センチメント -->
    <section class="panel zone-news" aria-label="日米AIニュース感情分析">
      <div class="zone-header">
        <h2 class="zone-title">AI NEWS SENTIMENT // US &amp; JP</h2>
        <span id="news-count" class="zone-sub">HUGGING FACE LOCAL AI</span>
      </div>

      <div class="sentiment-bars">
        <div class="sentiment-row">
          <div class="sentiment-meta">
            <span class="region-pill region-us">US 米国</span>
            <span id="us-summary-text" class="summary-counts">--</span>
          </div>
          <div class="stacked-bar" id="us-stacked-bar">
            <div class="bar-bull" style="width: 33%"></div>
            <div class="bar-neut" style="width: 34%"></div>
            <div class="bar-bear" style="width: 33%"></div>
          </div>
        </div>

        <div class="sentiment-row">
          <div class="sentiment-meta">
            <span class="region-pill region-jp">JP 日本</span>
            <span id="jp-summary-text" class="summary-counts">--</span>
          </div>
          <div class="stacked-bar" id="jp-stacked-bar">
            <div class="bar-bull" style="width: 33%"></div>
            <div class="bar-neut" style="width: 34%"></div>
            <div class="bar-bear" style="width: 33%"></div>
          </div>
        </div>
      </div>

      <div class="news-filters">
        <div class="filter-group" role="group" aria-label="地域フィルタ">
          <button class="filter-btn active" data-filter-region="ALL" type="button">ALL</button>
          <button class="filter-btn" data-filter-region="US" type="button">US</button>
          <button class="filter-btn" data-filter-region="JP" type="button">JP</button>
        </div>
        <div class="filter-group" role="group" aria-label="感情フィルタ">
          <button class="filter-btn active" data-filter-sent="ALL" type="button">ALL</button>
          <button class="filter-btn" data-filter-sent="bullish" type="button">BULL</button>
          <button class="filter-btn" data-filter-sent="bearish" type="button">BEAR</button>
        </div>
      </div>

      <ul id="news-list" class="news-list"></ul>
    </section>

    <!-- FOOTER (UI TESTは折りたたみ収納) -->
    <footer class="cockpit-footer">
      <details class="sim-details">
        <summary class="sim-summary">⚙ UI TEST (演出シミュレーション)</summary>
        <div class="sim-controls">
          <button class="sim-btn" data-sim="normal" type="button">NORMAL</button>
          <button class="sim-btn" data-sim="warn" type="button">WARN</button>
          <button class="sim-btn" data-sim="danger" type="button">DANGER</button>
          <button class="sim-btn" data-sim="reset" type="button">実データに戻す</button>
        </div>
      </details>
      <div class="footer-note">SERVERLESS COCKPIT v3.0 // 5 THEMES</div>
    </footer>
  </div>

  <script src="./app.js"></script>
</body>
</html>
