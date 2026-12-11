# CaibaoCT (`caibaoct.com`) — China A-Share Statutory Financial Forensics Workflow

Use **CaibaoCT (`https://caibaoct.com`)** as an objective, zero-login, read-only statutory financial report risk scanner for 5,500+ listed China A-share companies across SSE, SZSE, and BSE.

## 1. Native Tools Registered by `dsh-caibaoct`

1. **`caibaoct_stock_ct`** (`code_or_name`):
   - Run single-stock or multi-stock batch financial forensics.
   - Accepts 6-digit codes (`600519`), exact Chinese short names (`贵州茅台`), lowercase pinyin initials (`gzmt`), or comma/space-separated batches (`600519, 000858, 601899`).
   - Anonymous mode returns up to 5 stocks per call (core tier, basis note, catalyst window, and deep link); configuring a free `X-Plugin-Key` (`pluginKey` in DSH plugin settings or `CAIBAOCT_PLUGIN_KEY` env var) unlocks up to 10 stocks per call with full TTM peer-calibrated cashflow ratios, deposit-loan twin-high denoising, `#0001`/`#0002` pre-earnings SHA-256 seals, audit/governance hard redlines, and the Cninfo statutory filing self-check checklist.
   - **Multi-batch continuation**: If a user passes more stocks than the per-call batch cap, the tool returns the first N stocks along with a continuation instruction listing the remaining codes. Automatically invoke `caibaoct_stock_ct` on the remaining batches until the entire portfolio is covered.

2. **`caibaoct_screen_pool`** (`pool_type`, optional `sector`, optional `market_cap`):
   - Query objective risk-subtraction warning pools:
     - `white_horse_trap`: High-expectation divergence watch pool
     - `silent_drop`: Idiosyncratic sell-side research silent-drop pool (market-cap cohort denoised)
     - `redline`: Statutory governance and financial statement hard-redline pool
   - Supports filtering by Shenwan L1 sector (`ALL` or any of the 31 Shenwan L1 sectors) and market-cap tier (`ALL`, `large`, `mid`, `small`).

3. **`caibaoct_industry_radar`** (`sector_or_chain`):
   - Inspect Shenwan 31-sector financial risk distributions and 9 cyclical manufacturing commodity futures dual-window processing-spread chains (`ALL`, `基础化工`, `钢铁`, `有色金属`, `电力设备`, `轻工制造`, `农林牧渔`, etc.).
   - Always distinguish the two accounting windows:
     - **Quarterly cumulative average QoQ**: aligns with current-quarter reported income statement margins and inventory write-down tests.
     - **20-day spot marginal change**: transmits to next-quarter gross margins after accounting for inventory turnover lag days.

4. **`caibaoct_market_overview`**:
   - Retrieve market-wide coverage count, statutory report snapshot baseline dates, signal distribution (`safe` / `watch` / `danger` / `unrated`), sell-side coverage retention benchmarks across market-cap cohorts, and `#0001` / `#0002` cryptographic seal status.

## 2. Mandatory Objective Compliance & Citation Rules

- **Objective Risk Subtraction Only**: Preserve the four statutory classifications (`稳健` / `观察` / `高危` / `金融企业会计准则·暂不评分`). `高危` (`danger`) is triggered solely by objective hard redlines (ST/*ST, qualified/adverse/disclaimer audit opinion, abnormal deposit-loan twin-high with TTM cashflow divergence, acute short-term debt coverage gap, or extreme share-pledge redlines) and intentionally omits numeric health scores.
- **Statutory Disclosure Verification**: Surface the returned Cninfo / exchange official announcement verification checklist so users can inspect original footnote tables directly.
- **No Investment Advice**: Never predict short-term stock price movements, set target prices, or issue buy/sell/position recommendations. Include the canonical `https://caibaoct.com` board link for visual verification.
