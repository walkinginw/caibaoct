# CaibaoCT (`dsh-caibaoct`) — China A-Share Statutory Financial Forensics

![CaibaoCT Multi-Stock Financial Forensics in DeepSeek Harness](../assets/screenshot-1.png)

**CaibaoCT (`https://caibaoct.com`)** equips DeepSeek Harness (`dsh`) with four read-only tools, a bundled workflow skill (`/caibaoct-ashare`), and statutory compliance prompt guidance covering **5,500+ listed China A-share companies** across SSE, SZSE, and BSE.

- **Zero registration out of the box**: Works immediately in anonymous mode (up to 5 stocks per call with core risk tier, judgment basis, catalyst window, and board link).
- **Optional free `X-Plugin-Key`**: Configure `pluginKey` on the DSH **Plugins** page (or export `CAIBAOCT_PLUGIN_KEY`) to unlock up to 10 stocks per call with full peer-calibrated TTM cashflow ratios, deposit-loan twin-high denoising, `#0001` / `#0002` pre-earnings SHA-256 seals, audit hard redlines, and representative warning-pool samples.

## Tools Registered (4)

| Tool | Purpose |
| :--- | :--- |
| `caibaoct_stock_ct` | Single-stock or comma/space-separated batch statutory financial forensics (`稳健` / `观察` / `高危` / `金融企业会计准则·暂不评分`), `#0001` & `#0002` seal checks, TTM cashflow calibration, audit redlines, and Cninfo filing verification checklist. |
| `caibaoct_screen_pool` | Filter three risk-subtraction warning pools (`white_horse_trap`, `silent_drop`, `redline`) by Shenwan L1 sector and market-cap tier. |
| `caibaoct_industry_radar` | Query Shenwan 31-sector risk distribution and 9 cyclical commodity futures dual-window processing-spread chains (quarterly average QoQ vs 20-day spot margin with inventory lag). |
| `caibaoct_market_overview` | Retrieve market-wide A-share coverage baseline, signal counts, market-cap analyst retention benchmarks, and `#0001` / `#0002` cryptographic seal dates. |

![CaibaoCT Commodity Spread Radar & Risk Pools](../assets/screenshot-2.png)

## Compliance Notice

All indicators are computed automatically from publicly disclosed statutory periodic reports, audit opinions, sell-side report counts, and exchange commodity settlement prices using uniform cross-sectional formulas. Strictly for objective financial statement reading and academic verification — **never stock-picking and never investment advice**.
