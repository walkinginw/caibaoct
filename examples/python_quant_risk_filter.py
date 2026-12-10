#!/usr/bin/env python3
"""
财报CT (https://caibaoct.com) — 零依赖 Python 量化基本面排雷滤网 & MCP 直连示例
=================================================================================
无需注册、免 API Key、仅用 Python 标准库 `urllib` 即可在聚宽 / 掘金 / VN.PY / 本地策略中：
  1. 批量拉取候选股票池的公开法定财报硬红线、TTM 现金流同业校准状态与排雷评级（用作量化选股负向剔除滤网）；
  2. 拉取 31 个申万行业风险分布与九大商品期货双口径（当季累计均价 vs 近 20 日即期边际）加工价差雷达；
  3. 直接通过无状态 Streamable HTTP 调用远程 MCP Server (`https://caibaoct.com/mcp`)。

合规声明：本接口仅提供基于公开法定定期报告的客观统计排雷数据，不预测短期涨跌，不构成任何证券买卖建议。
"""
from __future__ import annotations

import json
import os
import urllib.parse
import urllib.request
from typing import Any

BASE_URL = "https://caibaoct.com"
OPTIONAL_PLUGIN_KEY = os.environ.get("CAIBAOCT_PLUGIN_KEY", "").strip()


def _headers(extra: dict[str, str] | None = None) -> dict[str, str]:
    hdrs = {
        "User-Agent": "CaibaoCT-Quant-Example/9.0 (+https://caibaoct.com)",
        "Accept": "application/json",
    }
    if OPTIONAL_PLUGIN_KEY:
        hdrs["X-Plugin-Key"] = OPTIONAL_PLUGIN_KEY
    if extra:
        hdrs.update(extra)
    return hdrs


def fetch_stock_risk_batch(codes: list[str]) -> list[dict[str, Any]]:
    """
    批量查询 A 股财报 CT 排雷结论（自动遵循 remaining_codes 分批续查协议）。
    匿名免 Key 单次返回最多 5 只，配置 X-Plugin-Key 单次返回最多 10 只完整拆解。
    """
    pending = [c.strip() for c in codes if c.strip()]
    results: list[dict[str, Any]] = []

    while pending:
        query = urllib.parse.urlencode({"codes": ",".join(pending)})
        url = f"{BASE_URL}/api/v1/stock/batch?{query}"
        req = urllib.request.Request(url, headers=_headers())
        with urllib.request.urlopen(req, timeout=15) as resp:
            payload = json.loads(resp.read().decode("utf-8"))

        results.extend(payload.get("items") or [])
        if payload.get("has_more") and payload.get("remaining_codes"):
            pending = payload["remaining_codes"]
        else:
            break

    return results


def filter_quant_candidate_pool(candidate_codes: list[str]) -> dict[str, list[str]]:
    """
    典型量化策略用法：在因子选股生成买入候选池后，剔除触发法定财报硬红线 (`danger`) 的高危标的。
    """
    items = fetch_stock_risk_batch(candidate_codes)
    passed: list[str] = []
    watch_list: list[str] = []
    vetoed_redlines: list[str] = []

    for it in items:
        code = it.get("symbol", "")
        name = it.get("name", "")
        level = it.get("signal_level", "")
        label = it.get("signal_label", "")
        conclusion = it.get("primary_conclusion", "")
        tag = f"{code} {name} [{label}] — {conclusion}"

        if level == "danger":
            vetoed_redlines.append(tag)
        elif level == "watch":
            watch_list.append(tag)
            passed.append(code)
        else:
            passed.append(code)

    return {
        "passed_codes": passed,
        "watch_notes": watch_list,
        "vetoed_danger": vetoed_redlines,
    }


def call_remote_mcp_tool(tool_name: str, arguments: dict[str, Any]) -> dict[str, Any]:
    """
    零 SDK 直接通过 Streamable HTTP (JSON-RPC 2.0) 调用远程 MCP Server (`https://caibaoct.com/mcp`)。
    可用工具：
      - get_stock_ct({"code_or_name": "600519,002594,601899"})
      - screen_stocks({"pool_type": "redline", "sector": "ALL"})
      - get_sector_commodity_radar({"sector_or_chain": "基础化工"})
    """
    rpc_body = json.dumps(
        {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "tools/call",
            "params": {"name": tool_name, "arguments": arguments},
        },
        ensure_ascii=False,
    ).encode("utf-8")

    req = urllib.request.Request(
        f"{BASE_URL}/mcp",
        data=rpc_body,
        method="POST",
        headers=_headers(
            {
                "Content-Type": "application/json",
                "Accept": "application/json, text/event-stream",
            }
        ),
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


if __name__ == "__main__":
    sample_pool = ["600519", "002594", "601899", "300750"]
    print("1) 批量财报排雷滤网测试:", sample_pool)
    report = filter_quant_candidate_pool(sample_pool)
    print("   通过候选代码:", report["passed_codes"])
    if report["vetoed_danger"]:
        print("   硬红线一票否决:", report["vetoed_danger"])
    if report["watch_notes"]:
        print("   观察项提示:", report["watch_notes"])

    print("\n2) Streamable HTTP 远程 MCP 直连测试 (get_sector_commodity_radar):")
    mcp_res = call_remote_mcp_tool("get_sector_commodity_radar", {"sector_or_chain": "有色金属"})
    content_blocks = mcp_res.get("result", {}).get("content", [])
    if content_blocks:
        snippet = content_blocks[0].get("text", "")[:320].replace("\n", " ")
        print(f"   MCP 返回摘要: {snippet}...")
