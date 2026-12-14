"""
Command-line & MCP `stdio` bridge entrypoints for `caibaoct` (`uvx --from git+https://github.com/walkinginw/caibaoct caibaoct-mcp`).
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.request

from .client import CaibaoCTClient, DEFAULT_MCP_URL, VERSION


def run_stdio_mcp_bridge(endpoint: str | None = None, plugin_key: str | None = None) -> int:
    mcp_url = (endpoint or os.environ.get("CAIBAOCT_MCP_URL") or DEFAULT_MCP_URL).strip()
    key = (
        plugin_key
        if plugin_key is not None
        else (os.environ.get("CAIBAOCT_PLUGIN_KEY") or os.environ.get("X_PLUGIN_KEY") or "")
    ).strip()
    session_id = ""

    for raw_line in sys.stdin:
        trimmed = raw_line.strip()
        if not trimmed:
            continue
        try:
            parsed = json.loads(trimmed)
        except Exception:
            sys.stdout.write(
                json.dumps({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}})
                + "\n"
            )
            sys.stdout.flush()
            continue

        is_notification = isinstance(parsed, dict) and ("id" not in parsed)
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json, text/event-stream",
            "User-Agent": f"caibaoct-python-mcp-bridge/{VERSION} (+https://caibaoct.com)",
        }
        if key:
            headers["X-Plugin-Key"] = key
        if session_id:
            headers["Mcp-Session-Id"] = session_id

        req = urllib.request.Request(
            mcp_url,
            data=json.dumps(parsed).encode("utf-8"),
            headers=headers,
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=25) as resp:
                sid = resp.headers.get("Mcp-Session-Id")
                if sid:
                    session_id = sid
                if resp.status in (202, 204) or is_notification:
                    continue
                body_text = resp.read().decode("utf-8", errors="replace")
                if not body_text.strip():
                    continue
                ct = (resp.headers.get("Content-Type") or "").lower()
                if "text/event-stream" in ct:
                    for line in body_text.splitlines():
                        if line.startswith("data:"):
                            payload = line[5:].strip()
                            if payload:
                                sys.stdout.write(payload + "\n")
                                sys.stdout.flush()
                    continue
                one_line = json.dumps(json.loads(body_text), ensure_ascii=False)
                sys.stdout.write(one_line + "\n")
                sys.stdout.flush()
        except Exception as exc:
            if not is_notification:
                req_id = parsed.get("id") if isinstance(parsed, dict) else None
                sys.stdout.write(
                    json.dumps(
                        {
                            "jsonrpc": "2.0",
                            "id": req_id,
                            "error": {"code": -32603, "message": f"Failed to reach {mcp_url}: {exc}"},
                        },
                        ensure_ascii=False,
                    )
                    + "\n"
                )
                sys.stdout.flush()
    return 0


def main_mcp(argv: list[str] | None = None) -> int:
    args = list(sys.argv[1:] if argv is None else argv)
    if "--version" in args or "-v" in args or "-V" in args:
        sys.stdout.write(f"{VERSION}\n")
        return 0
    if "--help" in args or "-h" in args:
        sys.stdout.write(
            f"caibaoct-mcp v{VERSION} (Python Zero-Dependency Stdio -> Streamable HTTP MCP Bridge)\n"
            "Official MCP Registry ID: com.caibaoct/ashare-ct | Endpoint: https://caibaoct.com/mcp\n\n"
            "Usage:\n"
            "  uvx --from git+https://github.com/walkinginw/caibaoct caibaoct-mcp\n"
            "  caibaoct-mcp --version\n"
            "  caibaoct-mcp --filter 600519,002594,002031\n"
        )
        return 0
    if len(args) >= 2 and args[0] == "--filter":
        client = CaibaoCTClient()
        passed, vetoed = client.filter_candidate_pool(args[1:])
        sys.stdout.write(
            json.dumps({"passed": passed, "vetoed": vetoed, "source": "https://caibaoct.com"}, ensure_ascii=False, indent=2)
            + "\n"
        )
        return 0
    return run_stdio_mcp_bridge()


def main_cli(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="caibaoct",
        description="财报CT (caibaoct.com) — A股公开法定财报排雷体检与量化硬红线剔除 CLI",
    )
    parser.add_argument("--version", "-v", action="version", version=VERSION)
    sub = parser.add_subparsers(dest="cmd")

    p_filter = sub.add_parser("filter", help="对量化候选股票池执行法定硬红线负向剔除 (Negative Filter)")
    p_filter.add_argument("codes", nargs="+", help="股票代码或简称列表 (支持 600519 / 600519.XSHG / 贵州茅台)")
    p_filter.add_argument("--reject-watch", action="store_true", help="同时剔除观察档标的（默认仅剔除硬红线高危档）")

    p_stock = sub.add_parser("stock", help="批量查询单只或多只 A 股财报CT排雷摘要")
    p_stock.add_argument("codes", nargs="+", help="股票代码或简称")

    p_radar = sub.add_parser("radar", help="查询申万31行业风险分布与九大周期商品期货双口径价差")
    p_radar.add_argument("sector_or_chain", nargs="?", default="ALL", help="行业名或期货链词（默认 ALL）")

    sub.add_parser("mcp", help="启动 MCP JSON-RPC stdio 桥接服务")

    ns = parser.parse_args(argv)
    if ns.cmd == "mcp":
        return run_stdio_mcp_bridge()

    client = CaibaoCTClient()
    if ns.cmd == "filter":
        passed, vetoed = client.filter_candidate_pool(ns.codes, reject_watch=ns.reject_watch)
        sys.stdout.write(
            json.dumps({"passed": passed, "vetoed": vetoed, "source": "https://caibaoct.com"}, ensure_ascii=False, indent=2)
            + "\n"
        )
        return 0
    if ns.cmd == "stock":
        items = client.get_stock_batch(ns.codes)
        sys.stdout.write(json.dumps(items, ensure_ascii=False, indent=2) + "\n")
        return 0
    if ns.cmd == "radar":
        res = client.get_industry_radar(ns.sector_or_chain)
        sys.stdout.write(json.dumps(res, ensure_ascii=False, indent=2) + "\n")
        return 0

    parser.print_help()
    return 0


if __name__ == "__main__":
    raise SystemExit(main_mcp())
