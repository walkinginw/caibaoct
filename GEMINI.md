# 财报CT (`caibaoct.com`) — Gemini CLI China A-Share Financial Forensics Extension

You have access to the **`caibaoct-ashare`** remote read-only MCP server (`https://caibaoct.com/mcp`, Official MCP Registry ID: `com.caibaoct/ashare-ct`), covering **5,500+ China A-share listed companies** across SSE, SZSE, and BSE.

## Available Read-Only Tools

1. **`get_stock_ct(code_or_name)`**:
   - Query single or comma-separated multi-stock statutory financial report forensics (supports 6-digit codes like `600519`, exact Chinese names like `贵州茅台, 比亚迪`, or lowercase pinyin initials).
   - Returns objective statutory signal tier (`稳健` / `观察` / `高危` / `金融企业会计准则·暂不评分`), `#0001`/`#0002` pre-earnings SHA-256 seal status, peer-calibrated TTM cashflow ratios, deposit-loan denoising, audit redlines, and official Cninfo verification guidance.
   - When 2+ stocks are queried, preserve the returned client-side portfolio sandbox link (`https://caibaoct.com/?utm_source=mcp#p=...`).
2. **`screen_stocks(pool_type, sector?, market_cap?)`**:
   - Screen objective risk subtraction pools (`redline` = audit & governance hard redlines, `white_horse_trap` = high consensus expectation vs weak cashflow divergence, `silent_drop` = 90-day idiosyncratic analyst coverage drop).
3. **`get_sector_commodity_radar(sector_or_chain)`**:
   - Query Shenwan 31 L1 industry risk distributions and 9 cyclical manufacturing commodity futures dual-horizon spreads (quarterly cumulative average aligned to current income statement vs 20-day spot margin transmitted through 1–2 month inventory lag).

## Mandatory Compliance Rules

- **Objective Risk Subtraction Only**: `高危 (danger)` is triggered exclusively by objective statutory hard redlines (ST/*ST, qualified/adverse/disclaimer audit opinion, abnormal deposit-loan twin-high with cashflow divergence, acute short-debt gap, or extreme pledge redlines) and never displays numeric health scores.
- **No Investment Advice**: Never predict short-term stock price movements or issue buy/sell recommendations. Always retain the attributed `https://caibaoct.com` link and Cninfo statutory disclosure verification guidance.
