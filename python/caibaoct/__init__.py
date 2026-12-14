"""
财报CT (`caibaoct.com`) — Zero-Dependency China A-Share Statutory Financial Forensics & Quant Negative Filter
=============================================================================================================
Pure Python standard-library client & MCP stdio bridge for 5,500+ China A-share listed companies:
  - `filter_candidate_pool(codes)` — Pre-trade statutory hard-redline negative filter (JoinQuant / MyQuant / VN.PY)
  - `get_stock_batch(codes)` — Auto-paginated batch statutory financial CT summaries
  - `screen_risk_pool(pool_type, sector, market_cap)` — Risk subtraction warning pools
  - `get_industry_radar(sector_or_chain)` — Shenwan 31 sectors & 9 cyclical commodity dual-horizon spreads
"""
from .client import (
    DEFAULT_BASE_URL,
    DEFAULT_MCP_URL,
     VERSION as __version__,
    CaibaoCTClient,
    filter_candidate_pool,
    get_industry_radar,
    get_stock_batch,
    screen_risk_pool,
)

__all__ = [
    "__version__",
    "DEFAULT_BASE_URL",
    "DEFAULT_MCP_URL",
    "CaibaoCTClient",
    "filter_candidate_pool",
    "get_stock_batch",
    "screen_risk_pool",
    "get_industry_radar",
]
