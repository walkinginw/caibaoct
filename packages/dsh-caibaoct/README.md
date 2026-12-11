# `dsh-caibaoct` — China A-Share Statutory Financial Forensics Plugin for DeepSeek Harness (`dsh`)

English | [中文](README.zh.md)

[![Website](https://img.shields.io/badge/Website-caibaoct.com-0F4C81)](https://caibaoct.com)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek_Harness-dsh_plugin-0284C7)](https://github.com/deepseek-ai/deepseek-harness)
[![Auth](https://img.shields.io/badge/Auth-Free_%26_Zero_Signup-16A34A)](https://caibaoct.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Native [DeepSeek Harness (`dsh`)](https://github.com/deepseek-ai/deepseek-harness) plugin bundle for **CaibaoCT ([https://caibaoct.com](https://caibaoct.com))** — objective China A-share (5,500+ SSE/SZSE/BSE listed companies) statutory financial report forensics, peer-calibrated TTM cashflow diagnostics, deposit-loan twin-high denoising, audit/governance hard-redline screening, pre-earnings `#0001` / `#0002` SHA-256 electronic seal verification, and Shenwan cyclical commodity futures dual-window processing-spread radar.

![CaibaoCT in DeepSeek Harness](assets/screenshot-1.png)

---

## Install

### Option 1: Install from npm (once published) or DSH Plugins UI

```bash
dsh plugin --profile web add dsh-caibaoct
```

### Option 2: Install directly from GitHub (zero build scripts required)

`dsh-caibaoct` ships precompiled pure ESM (`lib/index.js`) with zero third-party runtime dependencies and zero native build scripts, so `dsh plugin add` installs cleanly without `allowBuilds`:

```bash
dsh plugin --profile web add "github:walkinginw/caibaoct#path:/packages/dsh-caibaoct"
```

*(Replace `web` with your target DSH profile name if using a custom or headless profile.)*

---

## What It Contributes

### 1. Four Read-Only Model Tools (`ctx.tools`)

1. **`caibaoct_stock_ct`** (`code_or_name`):
   - Single-stock or comma/space-separated multi-stock statutory financial report forensics (accepts 6-digit codes like `600519`, Chinese short names like `贵州茅台`, or lowercase pinyin initials like `gzmt`).
   - Outputs objective four-tier classification (`稳健` / `观察` / `高危` / `金融企业会计准则·暂不评分`), `#0001` & `#0002` pre-earnings cryptographic seal status, peer-calibrated TTM cashflow ratios, deposit-loan denoising, audit hard redlines, and a Cninfo statutory disclosure self-check guide.
   - Automatically emits batch continuation instructions when a portfolio query exceeds the per-call batch cap (5 stocks/call anonymous; 10 stocks/call with free `X-Plugin-Key`).
2. **`caibaoct_screen_pool`** (`pool_type`, optional `sector`, optional `market_cap`):
   - Screens three risk-subtraction warning pools: `white_horse_trap` (high-expectation divergence watch pool), `silent_drop` (market-cap cohort denoised sell-side silent-drop pool), and `redline` (statutory governance & audit hard-redline pool).
3. **`caibaoct_industry_radar`** (`sector_or_chain`):
   - Queries Shenwan 31-sector financial risk distributions and 9 cyclical manufacturing commodity futures dual-window processing-spread chains (quarterly cumulative average QoQ aligned to current income statements vs 20-day spot marginal changes with inventory turnover lag days).
4. **`caibaoct_market_overview`**:
   - Retrieves the market-wide A-share statutory financial baseline (total covered companies, tier counts, sell-side coverage retention benchmarks by market-cap tier, and `#0001` / `#0002` SHA-256 seal timestamps).

### 2. Bundled Workflow Skill (`ctx.skills`)

- **`caibaoct-ashare`** (both model-invocable and user-invocable via `/caibaoct-ashare`): guides multi-batch portfolio screening, Cninfo statutory footnote cross-checking, and dual-window commodity spread interpretation.

### 3. Scope-Aware Compliance Guidance & Settings (`Config`)

- **`tool:caibaoct`** system-prompt section (emitted only in agent scopes where `caibaoct_*` tools are admitted).
- Configurable on the DSH **Plugins** page:
  - `apiBaseUrl` (default `https://caibaoct.com`)
  - `pluginKey` (optional secret `X-Plugin-Key`; falls back to `CAIBAOCT_PLUGIN_KEY` / `X_PLUGIN_KEY` env vars, or runs zero-key anonymous mode)
  - `timeoutMs` (default `20000` ms)
  - `enableSkill` (default `true`)
  - `enableSystemPrompt` (default `true`)

![CaibaoCT Commodity Spread Radar](assets/screenshot-2.png)

---

## Disclaimer

All indicators are computed automatically from publicly disclosed statutory periodic financial reports, audit opinions, sell-side coverage counts, and public commodity futures settlement prices using uniform statistical formulas. Provided strictly for objective financial reading and academic research — **never stock-picking, never price prediction, and never investment advice**.
